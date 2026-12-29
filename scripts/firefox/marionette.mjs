/**
 * A Firefox of the checks' own, driven over Marionette — the protocol Firefox itself carries for tests
 * (https://firefox-source-docs.mozilla.org/testing/marionette/): a TCP socket, messages `<length>:<JSON>`, the WebDriver
 * commands and, unlike WebDriver, the browser's own context. The check needs that context: it installs a temporary
 * add-on, learns the random host of its pages, reads the browser console and answers the permission prompt. Playwright
 * loads no add-on into Firefox, and geckodriver only puts HTTP in front of this same socket.
 *
 * The profile is a new folder under .state/, never a person's: every run starts from nothing. So is the home folder it
 * is given (`HOME`, and `CFFIXED_USER_HOME`, which macOS asks for it): Firefox reads the programs an extension may start
 * from the home folder, and must not find the companion of the person at the machine. The network is closed (a proxy
 * nobody listens to), so nothing leaves the machine whatever a page asks for.
 */

/* global WebExtensionPolicy -- in the function given to browser(), which runs in Firefox */

import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createConnection, createServer } from 'node:net';
import { join } from 'node:path';

const sleep = ms => new Promise(done => setTimeout(done, ms));

const freePort = () =>
  new Promise((done, failed) => {
    const server = createServer();
    server.once('error', failed);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => done(port));
    });
  });

/** What a new profile is told: no first-run pages, no updates, no reports, no network. */
const PREFS = {
  'browser.shell.checkDefaultBrowser': false,
  'browser.startup.page': 0,
  'browser.startup.homepage_override.mstone': 'ignore',
  'browser.aboutwelcome.enabled': false,
  'browser.tabs.warnOnClose': false,
  'browser.sessionstore.resume_from_crash': false,
  'app.update.auto': false,
  'app.update.enabled': false,
  'app.normandy.enabled': false,
  'datareporting.policy.dataSubmissionEnabled': false,
  'datareporting.healthreport.uploadEnabled': false,
  'toolkit.telemetry.enabled': false,
  'toolkit.telemetry.unified': false,
  'browser.safebrowsing.downloads.remote.enabled': false,
  'extensions.update.enabled': false,
  'extensions.getAddons.cache.enabled': false,
  'extensions.installDistroAddons': false,
  'network.captive-portal-service.enabled': false,
  'network.connectivity-service.enabled': false,
  // Every address goes to a proxy that is not there, the loopback too.
  'network.proxy.type': 1,
  'network.proxy.http': '127.0.0.1',
  'network.proxy.http_port': 9,
  'network.proxy.ssl': '127.0.0.1',
  'network.proxy.ssl_port': 9,
  'network.proxy.no_proxies_on': '',
  'network.proxy.allow_hijacking_localhost': true,
  'intl.accept_languages': 'en-US',
  'intl.locale.requested': 'en-US',
};

class Socket {
  #socket;
  #buffer = Buffer.alloc(0);
  #waiting = new Map();
  #hello;
  #next = 1;
  ready;

  constructor(port) {
    this.ready = new Promise((done, failed) => {
      this.#hello = done;
      this.#socket = createConnection({ port, host: '127.0.0.1' });
      this.#socket.once('error', failed);
      this.#socket.on('data', chunk => this.#read(chunk));
      this.#socket.once('close', () => {
        failed(new Error('Firefox closed the connection'));
        for (const { failed: fail, name } of this.#waiting.values())
          fail(new Error(`${name}: Firefox closed the connection`));
        this.#waiting.clear();
      });
    });
  }

  #read(chunk) {
    this.#buffer = Buffer.concat([this.#buffer, chunk]);
    for (;;) {
      const colon = this.#buffer.indexOf(58);
      if (colon < 0) return;
      const length = Number(this.#buffer.subarray(0, colon).toString());
      if (this.#buffer.length < colon + 1 + length) return;
      const message = JSON.parse(this.#buffer.subarray(colon + 1, colon + 1 + length).toString());
      this.#buffer = this.#buffer.subarray(colon + 1 + length);
      if (!Array.isArray(message)) {
        this.#hello(message);
        continue;
      }
      const [, id, error, result] = message;
      const waiting = this.#waiting.get(id);
      this.#waiting.delete(id);
      if (error) waiting?.failed(Object.assign(new Error(`${waiting.name}: ${error.error}: ${error.message}`), error));
      else waiting?.done(result && 'value' in result ? result.value : result);
    }
  }

  send(name, params = {}) {
    const id = this.#next++;
    const text = JSON.stringify([0, id, name, params]);
    return new Promise((done, failed) => {
      this.#waiting.set(id, { done, failed, name });
      this.#socket.write(`${Buffer.byteLength(text)}:${text}`);
    });
  }

  close() {
    this.#socket.destroy();
  }
}

const ELEMENT = 'element-6066-11e4-a52e-4f735466cecf';

export class Firefox {
  #child;
  #socket;
  #context = 'content';
  profile;
  output = '';

  /**
   * @param {{ binary: string, state: string, profile?: string, home?: string, headless?: boolean, prefs?: object,
   *   width?: number, height?: number }} options `state` is the folder new profiles are made in; `profile` is one of an
   *   earlier run; `home` is the home folder Firefox is given.
   */
  static async start({
    binary,
    state,
    profile,
    home = join(state, 'home'),
    headless = true,
    prefs = {},
    width = 1440,
    height = 900,
  }) {
    const firefox = new Firefox();
    mkdirSync(home, { recursive: true });
    firefox.profile = profile ?? mkdtempSync(join(state, 'profile-'));
    const port = await freePort();
    const all = { ...PREFS, 'marionette.port': port, ...prefs };
    writeFileSync(
      join(firefox.profile, 'user.js'),
      Object.entries(all)
        .map(([name, value]) => `user_pref(${JSON.stringify(name)}, ${JSON.stringify(value)});\n`)
        .join(''),
    );
    firefox.#child = spawn(
      binary,
      [
        '--marionette',
        '--remote-allow-system-access',
        '--no-remote',
        '--new-instance',
        ...(headless ? ['--headless'] : []),
        '--width',
        String(width),
        '--height',
        String(height),
        '--profile',
        firefox.profile,
        'about:blank',
      ],
      {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          ...process.env,
          HOME: home,
          CFFIXED_USER_HOME: home,
          MOZ_CRASHREPORTER_DISABLE: '1',
          // The browser's own context: the flag before 162, the variable since.
          MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1',
          MOZ_HEADLESS_WIDTH: String(width),
          MOZ_HEADLESS_HEIGHT: String(height),
        },
      },
    );
    const keep = chunk => (firefox.output = (firefox.output + chunk).slice(-200_000));
    firefox.#child.stdout.on('data', keep);
    firefox.#child.stderr.on('data', keep);
    let ended;
    firefox.#child.once('exit', (code, signal) => (ended = signal ?? code ?? 0));
    // Only against a hang: a loaded machine starts Firefox slowly.
    for (let attempt = 0; attempt < 240 && ended === undefined; attempt++) {
      try {
        firefox.#socket = new Socket(port);
        await firefox.#socket.ready;
        break;
      } catch {
        firefox.#socket = undefined;
        await sleep(500);
      }
    }
    if (!firefox.#socket) {
      await firefox.stop();
      throw new Error(`Firefox did not start (${ended ?? 'no answer'})\n${firefox.output.slice(-4000)}`);
    }
    await firefox.send('WebDriver:NewSession', {
      capabilities: { alwaysMatch: { 'moz:firefoxOptions': undefined, unhandledPromptBehavior: 'ignore' } },
    });
    await firefox.send('WebDriver:SetTimeouts', { script: 120_000, pageLoad: 120_000, implicit: 0 });
    return firefox;
  }

  send(name, params) {
    return this.#socket.send(name, params);
  }

  async #in(context) {
    if (this.#context === context) return;
    await this.send('Marionette:SetContext', { value: context });
    this.#context = context;
  }

  async #run(context, script, args) {
    await this.#in(context);
    const source = typeof script === 'function' ? `(${script})` : `(async (...args) => {${script}})`;
    // Its own errors come back as data: Marionette drops the stack of a rejected promise.
    const answer = await this.send('WebDriver:ExecuteAsyncScript', {
      script: `const done = arguments[arguments.length - 1];
        Promise.resolve().then(() => ${source}(...Array.prototype.slice.call(arguments, 0, -1)))
          .then(value => done({ value }), error => done({ error: String(error), stack: String(error?.stack ?? '') }));`,
      args,
      newSandbox: true,
      ...(context === 'content' ? { sandbox: null } : {}),
    });
    if (answer?.error) throw new Error(`${answer.error}\n${answer.stack}`);
    return answer?.value;
  }

  /** Runs a function in the page itself (its own globals, its own promises) and gives what it returns. */
  page(script, ...args) {
    return this.#run('content', script, args);
  }

  /** Runs a function in the browser's own context (Services, gBrowser, WebExtensionPolicy). */
  browser(script, ...args) {
    return this.#run('chrome', script, args);
  }

  async goto(url) {
    await this.#in('content');
    await this.send('WebDriver:Navigate', { url });
  }

  /** A new tab, brought to the front; gives its handle. */
  async newTab(url) {
    await this.#in('content');
    const { handle } = await this.send('WebDriver:NewWindow', { type: 'tab', focus: true });
    await this.use(handle);
    if (url) await this.goto(url);
    return handle;
  }

  async handles() {
    await this.#in('content');
    return this.send('WebDriver:GetWindowHandles');
  }

  async use(handle) {
    await this.#in('content');
    await this.send('WebDriver:SwitchToWindow', { handle, focus: true });
  }

  async frame(selector) {
    await this.#in('content');
    if (selector === null) return this.send('WebDriver:SwitchToFrame', { id: null });
    const element = await this.find(selector);
    return this.send('WebDriver:SwitchToFrame', { element: element[ELEMENT] });
  }

  async find(selector) {
    await this.#in('content');
    return this.send('WebDriver:FindElement', { using: 'css selector', value: selector });
  }

  async click(selector) {
    const element = typeof selector === 'string' ? await this.find(selector) : selector;
    await this.send('WebDriver:ElementClick', { id: element[ELEMENT] });
  }

  async type(selector, text) {
    const element = typeof selector === 'string' ? await this.find(selector) : selector;
    await this.send('WebDriver:ElementSendKeys', { id: element[ELEMENT], text });
  }

  /** Keys as a keyboard sends them, to whatever has the focus: `['Meta', 'v']` is ⌘V. */
  async keys(...combination) {
    await this.#in('content');
    const named = {
      Meta: '\uE03D',
      Control: '\uE009',
      Shift: '\uE008',
      Alt: '\uE00A',
      Enter: '\uE007',
      Escape: '\uE00C',
      ArrowDown: '\uE015',
      Tab: '\uE004',
    };
    const values = combination.map(key => named[key] ?? key);
    await this.send('WebDriver:PerformActions', {
      actions: [
        {
          type: 'key',
          id: 'keyboard',
          actions: [
            ...values.map(value => ({ type: 'keyDown', value })),
            ...values.toReversed().map(value => ({ type: 'keyUp', value })),
          ],
        },
      ],
    });
  }

  /** A click at a point of the page, by its own coordinates. */
  async clickAt(x, y) {
    await this.#in('content');
    await this.send('WebDriver:PerformActions', {
      actions: [
        {
          type: 'pointer',
          id: 'mouse',
          parameters: { pointerType: 'mouse' },
          actions: [
            { type: 'pointerMove', x: Math.round(x), y: Math.round(y), duration: 0, origin: 'viewport' },
            { type: 'pointerDown', button: 0 },
            { type: 'pointerUp', button: 0 },
          ],
        },
      ],
    });
  }

  /** The window's picture as a PNG buffer (the page's part of it). */
  async screenshot(file) {
    await this.#in('content');
    const data = await this.send('WebDriver:TakeScreenshot', { full: false, hash: false, scroll: false });
    const png = Buffer.from(data, 'base64');
    if (file) writeFileSync(file, png);
    return png;
  }

  /** Installs an unpacked or zipped add-on for this run; gives its id and the host of its pages. */
  async install(path) {
    const id = await this.send('Addon:Install', { path, temporary: true });
    const host = await this.browser(add => WebExtensionPolicy.getByID(add).mozExtensionHostname, id);
    return { id, origin: `moz-extension://${host}` };
  }

  /** Waits until `script` gives a truthy value in the page; counts tries, the limit is only against a hang. */
  async until(what, script, ...args) {
    let last;
    for (let attempt = 0; attempt < 300; attempt++) {
      try {
        const value = await this.page(script, ...args);
        if (value) return value;
      } catch (error) {
        last = error;
      }
      await sleep(200);
    }
    throw new Error(`${what}: never came${last ? ` (${last.message})` : ''}`);
  }

  /** Ends this Firefox (only the one started here). `keep` leaves the profile for a second start. */
  async stop({ keep = false } = {}) {
    const child = this.#child;
    const gone = child && new Promise(done => (child.exitCode !== null ? done() : child.once('exit', done)));
    if (this.#socket)
      await Promise.race([this.send('Marionette:Quit', { flags: ['eAttemptQuit'] }), gone]).catch(() => {});
    await Promise.race([gone, sleep(20_000)]);
    if (child && child.exitCode === null && child.signalCode === null) {
      child.kill('SIGKILL');
      await gone;
    }
    this.#socket?.close();
    if (!keep) rmSync(this.profile, { recursive: true, force: true });
  }

  /** The profile's file, for a look at what Firefox wrote there. */
  read(name) {
    return readFileSync(join(this.profile, name));
  }
}

export { sleep };
