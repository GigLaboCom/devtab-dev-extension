// The stage of a manual film: the released companion, for real, in a temporary home with the demo world in it
// (world.yaml), and the released extension in Chrome for Testing without a window, connected to it over Native Messaging
// as a person's is. The capture (capture.mjs) gets the page and the hands of the stage; everything is taken down after.
//
// A film about the beginning starts with less. `world.asks`: the companion runs and the extension has no permission yet —
// the page asks for it, and Chrome grants it for real (`open`). `world.companion: none`: the companion is installed in
// the film, or in its `before`, by the released installer; its downloads come from `release`, and launchd is
// launchd.mjs. `world.extension: none`:
// the film installs the extension — the site is the real one, the store's page is drawn (kit/store.html).
//
// Nothing of the person whose computer this is takes part. `devtabd` runs in a sandbox (`sandbox-exec`): it writes nothing
// in their home, reads nothing of their own companion, starts neither `launchctl` nor `open`, registers nothing with
// Launch Services and reaches no address but this computer's. The relay and `devtab` cannot be in one — the companion
// refuses a sandboxed caller — but they only talk to the socket in the temporary home, and the relay, which would ask
// launchd for a companion it does not reach, finds that it has just asked (`kickstart.stamp`). The companion's programs
// are copies. Only what was started here is stopped, by its process id.

/* global document, window, chrome -- the init script and page.evaluate callbacks run in the pages */

import { spawn, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { homedir, hostname, tmpdir, userInfo } from 'node:os';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';
import { recordRuntimeGrant } from '../e2e-projects/grantConnect.mjs';
import { loadGranted } from '../e2e-terminal/section.mjs';
import { loadPlaywright } from '../e2e-tours.mjs';
import { sleep, until } from '../promo/studio/stage.mjs';
import { ROOT } from '../tool-docs/lib.mjs';
import { openLaunchd } from './launchd.mjs';
import { DPR, PAGE } from './timeline.mjs';
import { storePage } from './store-page.mjs';
import { serveKit, STORE, WORDS } from './windows.mjs';
import { WORLD } from './world.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const HOST = 'dev.devtab.companion';
/** The bars of Chrome for Testing without a window, which nobody sees. */
const BROWSER_BARS = 87;
/** Chrome's own footer («DevTab.Dev …») under a new tab page would take a strip of it, there and on no other page. */
const PREFERENCES = { ntp_footer: { settings: { extension_attribution: false } } };
/** The one window that must not be missed: launchd's own list, only read. */
const LAUNCHCTL = '/bin/launchctl';
const AGENTS = { companion: HOST, menuBar: 'dev.devtab.menubar' };
const SITES = ['devtab.dev', 'media.devtab.dev'];

const sandbox = `(version 1)
(allow default)
(deny process-exec (literal "/bin/launchctl") (literal "/usr/bin/open"))
(deny mach-lookup (global-name "com.apple.lsd.modifydb"))
(deny network-outbound (remote ip "*:*"))
(allow network-outbound (remote ip "localhost:*"))
(deny file-write* (subpath ${JSON.stringify(homedir())}))
(deny file-read* (subpath ${JSON.stringify(join(homedir(), 'Library/Application Support/DevTab.Dev'))}))
`;

/**
 * What must never stand in a frame: the home folder and the names of the person and the computer that film, and the
 * temporary home (a person's would be /Users/<name>, the page shows ~).
 */
export const privateWords = scratch => {
  const fullName = spawnSync('/usr/bin/id', ['-F'], { encoding: 'utf8' }).stdout ?? '';
  const words = [homedir(), userInfo().username, ...fullName.split(/\s+/), hostname().replace(/\.local$/, ''), scratch];
  return [...new Set(words.filter(w => w.length > 2))];
};

/** The private words a text has, as whole words without case. */
export const privateIn = (text, words) =>
  words.filter(w =>
    new RegExp(`(^|[^\\p{L}\\p{N}])${w.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')}($|[^\\p{L}\\p{N}])`, 'iu').test(text),
  );

/**
 * Runs in every page before its own scripts: what a browser without a window cannot give.
 *   - Chrome for Testing names itself Chromium; a person's Chrome says Chrome.
 *   - What is copied stays in the page (the drawn terminal pastes it): the clipboard of the computer is somebody's.
 *   - A permission not given yet is asked for in the drawn question: Chrome's own is not on a picture of the page, and
 *     nobody could answer it. After «Allow» the page's own request goes to Chrome (`__filmGrant`), which grants it.
 *   - The site's cookies are chosen (none but the needed ones) and its headline is the first of those it tries.
 */
const asPersonal = () => {
  const brands = navigator.userAgentData?.brands;
  if (brands)
    Object.defineProperty(Object.getPrototypeOf(navigator.userAgentData), 'brands', {
      get: () => [
        ...brands.filter(b => b.brand !== 'Google Chrome'),
        { brand: 'Google Chrome', version: brands[0].version },
      ],
    });
  if (navigator.clipboard)
    navigator.clipboard.writeText = async text => {
      // The page inside the page copies too: both are the extension's.
      window.top.__filmClipboard = text;
    };
  const permissions = globalThis.chrome?.permissions;
  if (permissions?.request && window.__filmAsks) {
    const request = permissions.request.bind(permissions);
    permissions.request = async wanted => {
      if (await permissions.contains(wanted)) return true;
      window.__filmGrant = () => request(wanted);
      return window.__filmAsks(wanted.permissions ?? []);
    };
  }
  if (window.location.host === 'devtab.dev') {
    const categories = { essential: true, analytics: false, marketing: false, personalization: false };
    localStorage.setItem('devtab-consent', JSON.stringify({ categories, timestamp: Date.now(), version: 1 }));
    localStorage.setItem('devtab-hero', 'projects-git-terminal');
  }
};

/**
 * A shell in the home of the film: `shell(line, hear)` runs a line and gives `hear` what it says, line by line, as a
 * terminal prints it; the folder is kept from line to line.
 */
const shellIn = (home, env) => {
  let folder = home;
  // The home of a person named Dev, as their terminal would name it.
  const plain = text => stripVTControlCharacters(text.replaceAll(home, '/Users/dev'));
  const shell = (line, hear) =>
    new Promise((ok, fail) => {
      const zsh = spawn('/bin/zsh', ['-f', '-c', `exec 2>&1\n${line}\nprint -rn -- $'\\x1e'"$PWD"`], {
        env: { ...env, NO_COLOR: '1', TERM: 'xterm-256color' },
        cwd: folder,
        stdio: ['ignore', 'pipe', 'ignore'],
        timeout: 60_000,
      });
      let kept = '';
      zsh.stdout.setEncoding('utf8').on('data', text => {
        kept += text;
        const end = kept.lastIndexOf('\n') + 1;
        if (end) hear(plain(kept.slice(0, end)));
        kept = kept.slice(end);
      });
      zsh.on('error', fail).on('close', () => {
        const [text, where] = kept.split('\x1e');
        if (where) folder = where;
        if (text) hear(plain(text));
        ok();
      });
    });
  shell.prompt = () => `dev@mac ${folder === home ? '~' : folder.split('/').at(-1)} % `;
  return shell;
};

/** The demo world's folders and repositories, written into `home`. */
const makeWorld = (home, run) => {
  for (const name of WORLD.home) mkdirSync(join(home, name), { recursive: true });
  for (const [name, files] of Object.entries(WORLD.repositories)) {
    const root = join(home, 'code', name);
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), text);
    }
    const git = (...args) => run('/usr/bin/git', args, root);
    git('init', '-q', '--template=');
    git('symbolic-ref', 'HEAD', 'refs/heads/main');
    git('config', 'user.name', WORLD.author.name);
    git('config', 'user.email', WORLD.author.email);
    git('config', 'commit.gpgsign', 'false');
    git('add', '-A');
    git('commit', '-q', '-m', `Start ${name}`);
  }
};

/** A program for the film's PATH: a script of the shell. */
const standIn = (file, text) => writeFileSync(file, `#!/bin/sh\n${text}\n`, { mode: 0o755 });
const quoted = text => `'${text.replaceAll("'", `'\\''`)}'`;

/** The installer's two downloads, from a folder that has them: `curl` as install.sh calls it, and as people type it. */
const curlFrom = release => `for url; do :; done
to=
while [ $# -gt 0 ]; do
  [ "$1" = -o ] && to="$2"
  shift
done
case "$url" in
  https://devtab.dev/install.sh | https://github.com/*.tar.gz) from=${quoted(release)}/"\${url##*/}" ;;
  *) echo "curl: (6) not in this film: $url" >&2; exit 6 ;;
esac
if [ -n "$to" ]; then cp "$from" "$to"; else cat "$from"; fi`;

/**
 * Runs `film({ page, context, home, profile, extensionName, shell, menuBar, icon, windows, isNewTab, openTab, hidden })` on
 * a stage of its own for the scenario's `world` in the language `code`. `windows.asked` is called when the companion or the
 * page asks for a window of the system, with what it says and a function that answers. `shell(line, hear)`: a terminal's
 * line in the film's home. `menuBar(request)`: what the companion's menu bar program asks it; `icon()`: whether that
 * program runs. `openTab()`: a new tab, as ⌘T opens it; `isNewTab(page)`: is it one. `hidden`: the words no frame may
 * show. `release`: the folder with the released installer and what it downloads, for a film that installs it.
 */
export const onStage = async ({ world, code, extension, companion, release }, film) => {
  const { chromium } = loadPlaywright();
  const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'devtab-manual-')));
  const home = join(scratch, 'home');
  const data = join(home, 'Library/Application Support/DevTab.Dev');
  const programs = join(scratch, 'bin');
  const installed = world.companion !== 'none';
  for (const dir of [home, programs, join(scratch, 'Applications')]) mkdirSync(dir, { recursive: true });
  writeFileSync(join(scratch, 'sandbox.sb'), sandbox);
  const env = {
    HOME: home,
    PATH: installed ? `${programs}:/usr/bin:/bin` : `${programs}:/usr/bin:/bin:/usr/sbin:/sbin`,
    SHELL: world.terminal ? '/bin/zsh' : '/bin/sh',
    LANG: 'C.UTF-8',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_DATE: WORLD.date,
    GIT_COMMITTER_DATE: WORLD.date,
    // A debug build reads these besides: nothing is asked of launchd, no applications are looked at.
    DEVTAB_LAUNCHCTL: '/usr/bin/false',
    DEVTAB_APPLICATIONS: join(scratch, 'Applications'),
  };
  /** A command in the temporary home; it must succeed. */
  const run = (command, args, cwd = home) => {
    const r = spawnSync(command, args, { env, cwd, encoding: 'utf8', timeout: 60_000 });
    if (r.status !== 0)
      throw new Error(`${command.split('/').at(-1)} ${args.join(' ')}: ${r.stdout}${r.stderr}${r.error ?? ''}`);
    return r.stdout;
  };
  /** The same while the stage goes on: for what asks its launchd. */
  const runLater = (command, args, more) =>
    new Promise((ok, fail) => {
      const program = spawn(command, args, { env: { ...env, ...more }, cwd: home, timeout: 60_000 });
      let text = '';
      for (const stream of [program.stdout, program.stderr]) stream.on('data', part => (text += part));
      program.on('error', fail);
      program.on('close', status => (status === 0 ? ok(text) : fail(new Error(`${args.join(' ')}: ${text}`))));
    });
  const devtab = (args, cwd) => run(join(programs, 'devtab'), args, cwd);
  const state = join(ROOT, '.state/manual-films');
  const contexts = [];
  const profiles = [];
  const windows = { asked: null };
  const ask = what => new Promise(answer => windows.asked?.(what, answer));
  let over = false;
  let bar = null;
  let daemon = null;
  let launchd = null;
  try {
    makeWorld(home, run);
    // The system's prompt has the account's name and the computer's: this one is the drawn terminal's.
    if (world.terminal) writeFileSync(join(home, '.zshrc'), "PROMPT='dev@mac %1~ %# '\n");

    // ---- the companion ----------------------------------------------------------------------------------------------
    const startCompanion = async program => {
      daemon = spawn('/usr/bin/sandbox-exec', ['-f', join(scratch, 'sandbox.sb'), program], {
        env,
        cwd: home,
        stdio: 'ignore',
      });
      await until('devtabd', () => existsSync(join(data, 'run/admin.sock')));
      // The relay is not to ask launchd for a companion it does not reach: it finds that it has just asked.
      writeFileSync(join(data, 'run/kickstart.stamp'), String(Date.parse('2100-01-01') / 1000));
    };
    let menuBar = async () => {
      throw new Error('the companion’s menu bar program does not run (menuBar: false, or not installed yet)');
    };
    let icon = false;
    const startMenuBar = async () => {
      bar = spawn(process.execPath, [join(HERE, 'menubar.mjs')], {
        cwd: join(data, 'run'),
        stdio: ['pipe', 'pipe', 'inherit'],
      });
      const lines = createInterface({ input: bar.stdout });
      const send = value => bar.stdin.write(`${JSON.stringify(value)}\n`);
      const waiting = [];
      menuBar = request =>
        new Promise(answered => {
          waiting.push(answered);
          send({ request });
        });
      await new Promise((ok, fail) => {
        lines.on('line', line => {
          const said = JSON.parse(line);
          if (said.ready?.outcome === 'ok') ok();
          else if (said.ready || said.failed) fail(new Error(`the companion refused the menu bar: ${line}`));
          else if (said.answered) waiting.shift()?.(said.answered.result ?? said.answered);
          else if (said.asked) ask({ window: 'folder-window', ...said.asked }).then(window => send({ window }));
        });
      });
      icon = true;
    };
    if (installed) {
      for (const program of ['devtab', 'devtabd', 'devtab-host'])
        copyFileSync(join(companion, program), join(programs, program));
      // The server's git, by its second name, as an installed companion has it.
      symlinkSync('devtab', join(programs, 'devtab-git'));
      // Nothing is asked about updates.
      mkdirSync(data, { recursive: true });
      writeFileSync(join(data, 'config.toml'), 'version = 1\n\n[update]\nmode = "off"\n');
      await startCompanion(join(programs, 'devtabd'));
      await until('its server', () => devtab(['profile', 'list']) !== null);
    } else {
      // The installer asks launchd by its full path whether the menu bar program was turned off there, and would start
      // the real one then, on the screen of whoever films.
      const off = spawnSync(LAUNCHCTL, ['print-disabled', `gui/${userInfo().uid}`], { encoding: 'utf8' });
      if (off.status !== 0 || new RegExp(`"${AGENTS.menuBar}"\\s*=>\\s*(disabled|true)`).test(off.stdout))
        throw new Error(
          `launchd has ${AGENTS.menuBar} turned off here: the installer cannot be filmed on this account`,
        );
      const socket = join(scratch, 'launchd.sock');
      launchd = await openLaunchd(socket, {
        [AGENTS.companion]: startCompanion,
        [AGENTS.menuBar]: startMenuBar,
      });
      const [node, script] = [process.execPath, join(HERE, 'launchd.mjs')].map(quoted);
      standIn(join(programs, 'launchctl'), `exec ${node} ${script} ${quoted(socket)} "$@"`);
      standIn(join(programs, 'curl'), curlFrom(release));
      // The browser it is to let in.
      mkdirSync(join(home, 'Library/Application Support/Google/Chrome'), { recursive: true });
      // A film that begins after that has it installed in `before`, the same way.
      for (const line of world.before ?? []) await runLater('/bin/sh', ['-c', line], { SHELL: '/bin/zsh' });
    }
    /** Where the companion's programs are, once there are any. */
    const bin = installed ? programs : join(data, 'bin');

    // ---- the browsers -----------------------------------------------------------------------------------------------
    // The extension as people have it, a copy.
    const ext = join(scratch, 'extension');
    cpSync(extension, ext, { recursive: true });
    // With the store item's public half the copy has the store's id, which the page and the companion know people by.
    const manifest = JSON.parse(readFileSync(join(ext, 'manifest.json'), 'utf8'));
    const key = readFileSync(join(HERE, 'store-id.txt'), 'utf8').trim();
    writeFileSync(join(ext, 'manifest.json'), JSON.stringify({ ...manifest, key }));
    const said = JSON.parse(readFileSync(join(ext, '_locales', code, 'messages.json'), 'utf8'));
    const wrapper = join(scratch, 'host.sh');
    standIn(
      wrapper,
      `HOME=${quoted(home)} DEVTAB_LAUNCHCTL=/usr/bin/false exec ${quoted(join(bin, 'devtab-host'))} "$@"`,
    );
    mkdirSync(state, { recursive: true });
    const locale = code === 'en' ? 'en-US' : code.replace(/_/g, '-');
    const launch = async (profile, args = []) => {
      const context = await chromium.launchPersistentContext(profile, {
        channel: 'chromium',
        headless: true,
        ignoreDefaultArgs: ['--disable-extensions'],
        args: [
          '--enable-unsafe-extension-debugging',
          `--lang=${locale}`,
          '--force-color-profile=srgb',
          '--hide-scrollbars',
          // ×2 as a Retina screen gives it, not Playwright's emulation: under that the editor and the terminal, wasm in
          // frames of their own, draw their text twice too large. The window is the page and the browser's own bars.
          `--force-device-scale-factor=${DPR}`,
          `--window-size=${PAGE.width},${PAGE.height + BROWSER_BARS}`,
          ...args,
        ],
        viewport: null,
        locale,
        timezoneId: 'UTC',
        colorScheme: 'light',
      });
      contexts.push(context);
      return context;
    };
    /** The first profile is called by its browser's name, and Chrome for Testing's is Chromium: a person's is Chrome. */
    const nameOnce = async () => {
      for (; !over; await sleep(150)) {
        const list = await runLater(join(bin, 'devtab'), ['profile', 'list']).catch(() => '');
        const id = /\bb_\w+/.exec(list)?.[0];
        if (id) return runLater(join(bin, 'devtab'), ['profile', 'rename', id, 'Chrome']);
      }
    };
    /** The person's own press is behind the page's request: Chrome grants it, or says it does not. */
    const grant = async page => {
      const session = await page.context().newCDPSession(page);
      const { result } = await session.send('Runtime.evaluate', {
        expression: 'window.__filmGrant()',
        userGesture: true,
        awaitPromise: true,
        returnByValue: true,
      });
      return result.value === true;
    };
    /** A folder for a browser's profile, with the companion's host in it for the extension `id`. */
    const newProfile = () => {
      const profile = mkdtempSync(join(state, 'profile-'));
      profiles.push(profile);
      mkdirSync(join(profile, 'Default'));
      writeFileSync(join(profile, 'Default/Preferences'), JSON.stringify(PREFERENCES));
      return profile;
    };
    const letIn = (profile, id) => {
      const origin = `chrome-extension://${id}/`;
      if (!daemon) return origin;
      // The installer has let the store's extension in itself.
      if (installed) writeFileSync(join(data, 'host.toml'), `allowed_origins = ["${origin}"]\nmanifests = []\n`);
      mkdirSync(join(profile, 'NativeMessagingHosts'), { recursive: true });
      writeFileSync(
        join(profile, 'NativeMessagingHosts', `${HOST}.json`),
        JSON.stringify({
          name: HOST,
          description: 'the companion of the film, in a temporary home',
          path: wrapper,
          type: 'stdio',
          allowed_origins: [origin],
        }),
      );
      return origin;
    };
    const load = async context =>
      (await (await context.browser().newBrowserCDPSession()).send('Extensions.loadUnpacked', { path: ext })).id;
    /**
     * A browser with the extension in it, `nativeMessaging` granted by installing it once with it required. When it is
     * to be asked for in the film (`world.asks`), the profile has it recorded as granted before instead: Chrome then
     * grants the page's request without its own question, which nobody could answer here (grantConnect.mjs says how).
     * The extension is loaded as the browser starts then, so that it is still there after it restarted itself.
     */
    const open = async () => {
      const profile = newProfile();
      let context;
      let id = null;
      if (world.asks) {
        const args = [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`];
        const before = await launch(profile, args);
        const worker = before.serviceWorkers()[0] ?? (await before.waitForEvent('serviceworker'));
        id = new URL(worker.url()).host;
        const page = await before.newPage();
        await page.goto('chrome://extensions/');
        await page.evaluate(() => chrome.developerPrivate.updateProfileConfiguration({ inDeveloperMode: true }));
        await contexts.pop().close();
        recordRuntimeGrant(profile, id);
        context = await launch(profile, args);
      } else context = await launch(profile);
      await context.exposeBinding('__filmAsks', async ({ page }, permissions) => {
        if (!(await ask({ window: 'chrome-permission', permissions }))) return false;
        nameOnce().catch(() => {});
        return grant(page);
      });
      await context.addInitScript(asPersonal);
      if (world.extension === 'none') return { context, base: null };
      id ??= installed ? await loadGranted(await context.browser().newBrowserCDPSession(), ext) : await load(context);
      return { context, base: `${letIn(profile, id)}src/app/index.html` };
    };
    /** The ids of the browser profiles the companion knows. */
    const known = () => devtab(['profile', 'list']).match(/b_\w+/g) ?? [];
    /** The first visit's introductions, closed as a person closes them. */
    const settle = async page => {
      for (let quiet = 0; quiet < 4;) {
        await sleep(250);
        const introduced = await page.locator('[role="dialog"][data-onboarding]').count();
        quiet = introduced ? 0 : quiet + 1;
        if (introduced) await page.keyboard.press('Escape');
      }
    };

    // The film's browser, and one more for a moment when the world has a second profile: only a browser makes one.
    const names = [world.profile, ...(world.otherProfiles ?? [])];
    const ids = {};
    let filmed = null;
    // Before the companion and the extension know each other there is nothing to prepare.
    const apart = !installed || world.asks || world.extension === 'none';
    for (const [i, name] of names.entries()) {
      const browser = await open();
      const page = browser.context.pages()[0] ?? (await browser.context.newPage());
      if (apart) {
        filmed = { ...browser, page };
        break;
      }
      await page.goto(`${browser.base}#/projects`);
      await settle(page);
      if (i > 0) {
        await page.locator('[data-profile-new]').click();
        await page.locator('[data-profile-choice]').waitFor({ state: 'detached' });
      }
      const id = await until(`the profile ${name}`, () => known().find(k => !Object.values(ids).includes(k)));
      ids[name] = id;
      devtab(['profile', 'rename', id, name]);
      if (i === 0) filmed = { ...browser, page };
      else await contexts.pop().close();
    }
    for (const [name, { in: where, writable }] of Object.entries(world.projects ?? {}))
      devtab(
        ['add', ...(writable ? ['--write'] : []), ...where.flatMap(p => ['--profile', ids[p]])],
        join(home, 'code', name),
      );
    if (world.terminal === 'allow') devtab(['terminal', 'allow']);
    if (installed) for (const line of world.before ?? []) run('/bin/sh', ['-c', line], join(home, 'code'));
    if (installed && world.menuBar !== false) await startMenuBar();

    // ---- the page ---------------------------------------------------------------------------------------------------
    const { page, context, base } = filmed;
    const newTabs = new Set();
    let asksOfNewTab = false;
    let store = null;
    const openTab = async () => {
      const tab = await context.newPage();
      newTabs.add(tab);
      await tab.goto('chrome://newtab/');
      // The first new tab after the extension took it over: Chrome asks whether that is wanted.
      if (asksOfNewTab)
        ask({ window: 'chrome-newtab' }).then(({ kept }) => {
          if (!kept) throw new Error('giving the new tab page back is not done here yet');
        });
      asksOfNewTab = false;
    };
    if (base === null) {
      // The site is the real one, only read: nothing is counted, sent or asked of anybody else. The store is drawn, and
      // what is pressed there puts the extension into this browser for real.
      await context.exposeBinding('__filmInstalls', async () => {
        if (!(await ask({ window: 'chrome-install' })).added) return false;
        await load(context);
        asksOfNewTab = true;
        ask({ window: 'chrome-added' });
        return true;
      });
      const { remove } = WORDS[code].store ?? {};
      if (!remove) throw new Error(`kit/words.yaml has no word of the store for its button (${code})`);
      await context.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.host === STORE.drawn)
          return url.pathname === '/store-page.png'
            ? route.fulfill({ path: store.file })
            : serveKit(route, 'store.html', { ...store, file: null, remove });
        if (route.request().method() === 'GET' && SITES.includes(url.host) && !url.pathname.startsWith('/api'))
          return route.continue();
        return url.protocol === 'https:' ? route.abort() : route.continue();
      });
      await page.goto(world.starts, { waitUntil: 'networkidle' });
      // The page has come in, and its links to the store lead to the drawn one.
      await page.waitForFunction(() =>
        document
          .getAnimations()
          .every(a => a.playState === 'finished' || a.effect?.getComputedTiming().endTime === Infinity),
      );
      const link = await page.evaluate(({ host, drawn }) => {
        const links = [...document.querySelectorAll(`a[href*="//${host}/"]`)];
        const { origin, pathname } = new URL(links[0].href);
        for (const link of links) link.href = link.href.replace(host, drawn);
        return origin + pathname;
      }, STORE);
      store = await storePage({ chromium, state, url: link, code, name: said.extensionName.message });
    } else {
      await page.goto(`${base}#/`);
      await settle(page);
      if (!apart) {
        // The projects' marks: their colour comes from an id made anew each time, so the world's are chosen, as a person
        // chooses them in the project's settings.
        const marks = {};
        for (const line of devtab(['list']).split('\n')) {
          const id = /\bp_\w+/.exec(line)?.[0];
          const name = Object.keys(WORLD.marks).find(n => line.split(/[\s/]+/).includes(n));
          if (id && name) marks[`projects.mark.${id}`] = { version: 1, colour: WORLD.marks[name] };
        }
        await page.evaluate(m => chrome.storage.local.set(m), marks);
      }
      await page.goto(`${base}${world.starts}`);
      if (!world.introduces) await settle(page);
    }
    const size = await page.evaluate(() => [window.innerWidth, window.innerHeight, window.devicePixelRatio]);
    if (size.join() !== [PAGE.width, PAGE.height, DPR].join())
      throw new Error(
        `the page is ${size.join('×')}, not ${PAGE.width}×${PAGE.height}×${DPR}: another bar in this browser?`,
      );
    await film({
      page,
      context,
      home,
      profile: world.profile,
      store,
      extensionName: said.extensionName.message,
      shell: shellIn(home, { ...env, SHELL: '/bin/zsh', ...(!installed && { DEVTAB_LAUNCHCTL: '' }) }),
      menuBar: request => menuBar(request),
      icon: () => icon,
      windows,
      openTab,
      isNewTab: tab => newTabs.has(tab) || tab.url().startsWith('chrome://new'),
      hidden: privateWords(scratch),
    });
  } finally {
    over = true;
    for (const context of contexts) await context.close().catch(() => {});
    bar?.kill();
    daemon?.kill();
    launchd?.close();
    await sleep(300);
    for (const profile of profiles) rmSync(profile, { recursive: true, force: true });
    rmSync(scratch, { recursive: true, force: true });
  }
};
