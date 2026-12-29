// The stage of the terminal films: the built extension in Chrome for Testing without a window at the browser's own ×2,
// against the REAL companion (the companion tree's target/debug) in a temporary home, as ../../e2e-terminal/real.mjs runs
// it, with the sample project `ledger` of the docs repository (video/terminal-paths/prepare.sh) in that home. The person's
// companion, home and clipboard are never touched: the clipboard is a stand-in of the pages that gives back what they
// wrote. A take is recorded by CDP `Page.startScreencast`; the pointer and the marks go to cues.json on the same clock (ms).

/* global document, window, chrome -- page.evaluate callbacks run in the pages */

import { loadGranted } from '../../e2e-terminal/section.mjs';
import { loadPlaywright } from '../../e2e-tours.mjs';
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
export const sleep = ms => new Promise(done => setTimeout(done, ms));
export const until = async (what, test, ms = 30_000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const got = await Promise.resolve()
      .then(test)
      .catch(() => false);
    if (got) return got;
    await sleep(40);
  }
  throw new Error(`gave up waiting: ${what}`);
};
/** The page of a take, css px. */
export const W = 1440;
export const H = 810;

/**
 * Runs `film` on a stage of its own and takes everything down after it. `folder` is where in the home the sample projects
 * are made, `args` what their script is told, `projects` the folders the companion is given, writable, `granted` the permissions
 * given at the start.
 */
export const onStage = async (
  { dist, tree, prepare, out, name, storage = {}, folder = 'video', args, projects = ['ledger'], granted },
  film,
) => {
  // Not as the file is read: the films' tests take `until` and `sleep` from here, where there is no browser.
  const { chromium } = loadPlaywright();
  mkdirSync(out, { recursive: true });
  const bin = join(resolve(tree), 'target/debug');
  const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'devtab-film-')));
  const home = join(scratch, 'home');
  const data = join(home, 'Library/Application Support/DevTab.Dev');
  for (const dir of [data, join(scratch, 'Applications')]) mkdirSync(dir, { recursive: true });
  writeFileSync(join(data, 'config.toml'), 'version = 1\n');
  writeFileSync(join(scratch, 'clock'), '');
  const env = {
    HOME: home,
    PATH: '/usr/bin:/bin',
    SHELL: '/bin/sh',
    LANG: 'C.UTF-8',
    DEVTAB_TEST_CLOCK: join(scratch, 'clock'),
    DEVTAB_APPLICATIONS: join(scratch, 'Applications'),
    DEVTAB_LAUNCHCTL: '/usr/bin/false',
  };
  const run = (command, args, cwd = home) => {
    const r = spawnSync(command, args, { env, cwd, encoding: 'utf8', timeout: 30_000 });
    if (r.status !== 0) throw new Error(`${command} ${args.join(' ')}: ${r.stdout}${r.stderr}`);
    return r.stdout;
  };
  const video = join(home, folder);
  if (prepare) run('/bin/bash', [resolve(prepare), ...(args ?? ['--root', video])]);
  const devtab = (...args) =>
    spawnSync(join(bin, 'devtab'), args, { env, cwd: home, encoding: 'utf8', timeout: 20_000 });
  const daemon = spawn(join(bin, 'devtabd'), [], { env, cwd: home, stdio: 'ignore' });
  let ctx;
  let profile;
  try {
    await until('devtabd', () => /server\s+running/.test(devtab('status').stdout));
    if (devtab('terminal', 'allow').status !== 0) throw new Error('devtab terminal allow failed');
    // Writable, as a person's own project is: the companion asks for it on a terminal, so one is made for the answer.
    for (const project of projects)
      run('/usr/bin/expect', [
        '-c',
        `spawn ${join(bin, 'devtab')} add --write ${join(video, project)}; expect "to confirm" { send "${project}\\r" } eof { exit 1 }; expect eof`,
      ]);
    if (process.env.PROMO_LOOK) console.log(devtab('list').stdout.trim());

    // ---- the browser ------------------------------------------------------------------------------------------------
    const state = join(ROOT, '.state/promo');
    mkdirSync(state, { recursive: true });
    const ext = join(state, `${name}-ext`);
    rmSync(ext, { recursive: true, force: true });
    cpSync(dist, ext, { recursive: true });
    profile = mkdtempSync(join(state, `${name}-profile-`));
    ctx = await chromium.launchPersistentContext(profile, {
      channel: 'chromium',
      headless: true,
      ignoreDefaultArgs: ['--disable-extensions'],
      args: [
        '--enable-unsafe-extension-debugging',
        '--lang=en-US',
        '--hide-scrollbars',
        '--force-device-scale-factor=2',
        `--window-size=${W},${H + 144}`,
      ],
      viewport: null,
      colorScheme: 'dark',
      locale: 'en-US',
    });
    await ctx.addInitScript(() => {
      window.__copied = [];
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: text => (window.__copied.push(text), Promise.resolve()),
          readText: () => Promise.resolve(window.__copied.at(-1) ?? ''),
          write: () => Promise.resolve(),
          read: () => Promise.resolve([]),
        },
      });
    });
    const browser = await ctx.browser().newBrowserCDPSession();
    const id = await loadGranted(browser, ext, granted);
    const origin = `chrome-extension://${id}/`;
    writeFileSync(join(data, 'host.toml'), `allowed_origins = ["${origin}"]\nmanifests = []\n`);
    const wrapper = join(scratch, 'host.sh');
    writeFileSync(
      wrapper,
      `#!/bin/sh\nHOME='${home}' DEVTAB_TEST_CLOCK='${env.DEVTAB_TEST_CLOCK}' DEVTAB_LAUNCHCTL=/usr/bin/false exec '${join(bin, 'devtab-host')}' "$@"\n`,
      { mode: 0o755 },
    );
    mkdirSync(join(profile, 'NativeMessagingHosts'), { recursive: true });
    writeFileSync(
      join(profile, 'NativeMessagingHosts/dev.devtab.companion.json'),
      JSON.stringify({
        name: 'dev.devtab.companion',
        description: 'the companion of the film, in a temporary home',
        path: wrapper,
        type: 'stdio',
        allowed_origins: [origin],
      }),
    );
    // Reading the clipboard is allowed (it is the stand-in that is read): the right button pastes on the input line.
    await browser.send('Browser.setPermission', {
      permission: { name: 'clipboard-read' },
      setting: 'granted',
      origin: origin.slice(0, -1),
    });
    const base = `${origin}src/app/index.html`;
    const page = ctx.pages()[0] ?? (await ctx.newPage());
    await page.goto(`${base}#/`);
    await page.evaluate(kept => chrome.storage.local.set(kept), {
      terminalToldHelp: true,
      terminalToldLifetime: true,
      ...storage,
    });

    // ---- the terminal of the page -----------------------------------------------------------------------------------
    const iframe = page.locator('iframe[src*="/src/terminal/index.html"]');
    const frame = () => page.frames().find(f => f.url().includes('/src/terminal/index.html'));
    /** The first visit's introductions, closed as a person closes them. */
    const settle = async () => {
      await sleep(1200);
      for (const label of ['Skip', 'Close', 'Not now', 'Done', 'Got it']) {
        const b = page.getByRole('button', { name: label, exact: true });
        if (await b.count())
          await b
            .first()
            .click({ timeout: 2000 })
            .catch(() => {});
      }
    };
    /** The terminal's own module (its text, its grid), once its workspace is up. */
    const terminal = async () => {
      await until('the terminal module', () =>
        frame().evaluate(() => document.querySelector('body[data-workspace] #placeholder[hidden]') !== null),
      );
      await frame().evaluate(async () => {
        const queue = [...document.querySelectorAll('script[src]')].map(script => script.src);
        const seen = new Set();
        while (queue.length > 0 && seen.size < 500) {
          const url = queue.shift();
          if (seen.has(url)) continue;
          seen.add(url);
          const text = await (await fetch(url)).text();
          if (text.includes('__wbindgen') && text.includes('pane_feed')) {
            globalThis.__term = await import(url);
            return;
          }
          for (const [, path] of text.matchAll(/["'`](\.{1,2}\/[\w./-]+?\.js)["'`]/g))
            queue.push(new URL(path, url).href);
        }
        throw new Error('no terminal module');
      });
      const pane = await frame().evaluate(() => JSON.parse(globalThis.__term.state()).focusedPane);
      const lines = async () =>
        (await frame().evaluate(p => globalThis.__term.pane_text(p), pane)).split('\n').map(line => line.trimEnd());
      const last = async () => (await lines()).filter(Boolean).at(-1) ?? '';
      await until('the shell', async () => /\$$/.test(await last()));
      const box = await iframe.boundingBox();
      const grid = await frame().evaluate(() => JSON.parse(globalThis.__term.stats()).grid);
      /** The middle of a cell, page px (the tab strip of 30 px over the panes, 4 px around the text). */
      const cell = (column, row, dx = 0.5) => ({
        x: box.x + 4 + (column + dx) * grid.cell,
        y: box.y + 34 + (row + 0.5) * grid.line,
      });
      const focus = () => page.mouse.click(box.x + box.width * 0.7, box.y + box.height * 0.8);
      /** The clean shell of the sample project, its screen empty. */
      const shell = async () => {
        await focus();
        await page.keyboard.type(`exec bash ${home === video ? '.' : '~/video'}/shell/start\n`);
        await until('the clean shell', async () => /ledger %$/.test(await last()));
        await page.keyboard.type('clear\n');
        await until('an empty screen', async () => (await lines()).filter(Boolean).length === 1);
      };
      return { lines, last, box, grid, cell, focus, shell };
    };
    const copied = () => frame().evaluate(() => window.__copied.at(-1) ?? null);

    // ---- a take -----------------------------------------------------------------------------------------------------
    const cdp = await ctx.newCDPSession(page);
    const look = async label => {
      if (process.env.PROMO_LOOK) await page.screenshot({ path: join(out, `look-${label}.png`) });
    };
    const record = async (pointer, act) => {
      const frames = [];
      const cues = [];
      let start = 0;
      await page.mouse.move(pointer.x, pointer.y);
      cdp.on('Page.screencastFrame', ({ data: jpeg, metadata, sessionId }) => {
        cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
        const at = metadata.timestamp * 1000;
        if (!start) start = at;
        const file = `f${String(frames.length).padStart(5, '0')}.jpg`;
        writeFileSync(join(out, file), Buffer.from(jpeg, 'base64'));
        frames.push({ t: Math.round(at - start), file });
      });
      const now = () => Math.round(Date.now() - start);
      const cue = (kind, more = {}) => cues.push({ t: now(), kind, ...more });
      const glide = async (to, ms) => {
        cue('move', { from: pointer, to, ms });
        const from = pointer;
        const began = Date.now();
        for (let u = 0; u < 1;) {
          u = Math.min(1, (Date.now() - began) / ms);
          const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
          await page.mouse.move(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
          await sleep(12);
        }
        pointer = to;
      };
      const click = async (kind, options) => {
        cue(kind, { at: pointer });
        await page.mouse.click(pointer.x, pointer.y, options);
      };
      const type = async (kind, text, delay = 55) => {
        cue(kind, { text });
        for (const c of text) {
          await page.keyboard.type(c);
          await sleep(delay);
        }
        cue(`${kind}-end`);
      };
      const enter = async kind => {
        cue(kind);
        await page.keyboard.press('Enter');
      };
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
      await until('the first frame', () => start > 0);
      cue('pointer', { at: pointer });
      const more = await act({ cue, glide, click, type, enter, now });
      await cdp.send('Page.stopScreencast');
      writeFileSync(
        join(out, 'cues.json'),
        JSON.stringify({ width: W, height: H, scale: 2, duration: now(), ...more, frames, cues }, null, 1),
      );
      console.log(`✓ ${frames.length} frames, ${(now() / 1000).toFixed(1)} s in ${out}`);
    };
    await film({ ctx, page, base, video, home, iframe, frame, settle, terminal, copied, look, record });
  } finally {
    await ctx?.close().catch(() => {});
    devtab('stop');
    await sleep(300);
    daemon.kill();
    if (profile) rmSync(profile, { recursive: true, force: true });
    rmSync(scratch, { recursive: true, force: true });
  }
};
