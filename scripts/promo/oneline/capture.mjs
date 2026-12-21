// The live capture of the film «Copy as one line» (docs repository: video/one-line/README.md): the built extension in
// Chrome for Testing without a window at the browser's own ×2, its Terminal section against the REAL companion (the
// companion tree's target/debug) in a temporary home, as ../../e2e-terminal/real.mjs runs it: the person's companion,
// home and clipboard are never touched. In the pane runs the film's own `simulate.sh stage` (a real zsh whose PATH holds
// stubs only). The take: select the wrapped command, Shift + right button → Copy as one line, paste, Enter. The settings
// are the defaults, but for the size of the text. Frames by CDP `Page.startScreencast`, the pointer and the marks in
// cues.json, both on one clock (ms). The paste is a paste event of the page with what Copy as one line has written.
// Usage: PLAYWRIGHT_BROWSERS_PATH=.state/extension-e2e/browsers node scripts/promo/oneline/capture.mjs <dist>
//        <companion tree> <docs>/video/one-line/simulate.sh <out dir>

/* global document, window, chrome, ClipboardEvent, DataTransfer -- page.evaluate callbacks run in the pages */

import { loadGranted } from '../../e2e-terminal/section.mjs';
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const { chromium } = createRequire(join(process.env.PLAYWRIGHT_DIR ?? join(ROOT, '.state/e2e/node'), 'package.json'))(
  'playwright',
);
const [dist, tree, simulate, out] = process.argv.slice(2);
if (!dist || !tree || !simulate || !out)
  throw new Error('usage: capture.mjs <dist> <companion tree> <simulate.sh> <out dir>');
const bin = join(resolve(tree), 'target/debug');
const sleep = ms => new Promise(done => setTimeout(done, ms));
const until = async (what, test, ms = 30_000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (
      await Promise.resolve()
        .then(test)
        .catch(() => false)
    )
      return;
    await sleep(50);
  }
  throw new Error(`gave up waiting: ${what}`);
};
const W = 1440;
const H = 810;
const FONT = 18;

// ---- the companion in a home of its own -----------------------------------------------------------------------------
const scratch = mkdtempSync(join(tmpdir(), 'devtab-oneline-'));
const home = join(scratch, 'home');
const data = join(home, 'Library/Application Support/DevTab.Dev');
for (const dir of [data, join(scratch, 'Applications')]) mkdirSync(dir, { recursive: true });
writeFileSync(join(data, 'config.toml'), 'version = 1\n');
writeFileSync(join(scratch, 'clock'), '');
copyFileSync(simulate, join(home, 's.sh'));
const env = {
  HOME: home,
  PATH: '/usr/bin:/bin',
  SHELL: '/bin/sh',
  LANG: 'C.UTF-8',
  DEVTAB_TEST_CLOCK: join(scratch, 'clock'),
  DEVTAB_APPLICATIONS: join(scratch, 'Applications'),
  DEVTAB_LAUNCHCTL: '/usr/bin/false',
};
const devtab = (...args) => spawnSync(join(bin, 'devtab'), args, { env, encoding: 'utf8', timeout: 20_000 });
const daemon = spawn(join(bin, 'devtabd'), [], { env, cwd: home, stdio: 'ignore' });
let ctx;
let profile;
try {
  await until('devtabd', () => /server\s+running/.test(devtab('status').stdout));
  if (devtab('terminal', 'allow').status !== 0) throw new Error('devtab terminal allow failed');

  // ---- the browser --------------------------------------------------------------------------------------------------
  const state = join(ROOT, '.state/promo');
  mkdirSync(state, { recursive: true });
  const ext = join(state, 'oneline-ext');
  rmSync(ext, { recursive: true, force: true });
  cpSync(dist, ext, { recursive: true });
  profile = mkdtempSync(join(state, 'oneline-profile-'));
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
        readText: () => Promise.resolve(''),
        write: () => Promise.resolve(),
        read: () => Promise.resolve([]),
      },
    });
  });
  const id = await loadGranted(await ctx.browser().newBrowserCDPSession(), ext);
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
  const base = `${origin}src/app/index.html`;
  const page = ctx.pages()[0] ?? (await ctx.newPage());
  await page.goto(`${base}#/`);
  await page.evaluate(
    font =>
      chrome.storage.local.set({
        terminalToldHelp: true,
        terminalToldLifetime: true,
        terminalSettings: { version: 1, fontSize: font },
      }),
    FONT,
  );
  await page.goto(`${base}#/terminal`);
  const iframe = page.locator('iframe[src*="/src/terminal/index.html"]');
  await iframe.waitFor({ timeout: 20_000 });
  const frame = () => page.frames().find(f => f.url().includes('/src/terminal/index.html'));
  await sleep(1500);
  if (process.env.PROMO_LOOK) await page.screenshot({ path: join(out, 'look-0.png') });
  // The introduction of the first visit, closed as a person closes it.
  for (const name of ['Skip', 'Close', 'Not now', 'Done', 'Got it']) {
    const b = page.getByRole('button', { name, exact: true });
    if (await b.count()) await b.first().click();
  }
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
      for (const [, path] of text.matchAll(/["'`](\.{1,2}\/[\w./-]+?\.js)["'`]/g)) queue.push(new URL(path, url).href);
    }
    throw new Error('no terminal module');
  });
  const pane = await frame().evaluate(() => JSON.parse(globalThis.__term.state()).focusedPane);
  const lines = async () =>
    (await frame().evaluate(p => globalThis.__term.pane_text(p), pane)).split('\n').map(line => line.trimEnd());
  const last = async () => (await lines()).filter(Boolean).at(-1) ?? '';
  await until('the shell', async () => /\$$/.test(await last()));
  // The left panel folded away: the command and its prompt fit one line of the pane.
  await page
    .getByRole('button', { name: /sidebar/i })
    .first()
    .click();
  await sleep(700);
  const box = await iframe.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.keyboard.type('exec bash ./s.sh stage --shell zsh kubectl\n');
  await until('the stage', async () => /demo %$/.test(await last()));
  await sleep(1200);
  mkdirSync(out, { recursive: true });
  const text = await lines();
  const grid = await frame().evaluate(() => JSON.parse(globalThis.__term.stats()).grid);
  console.log(`grid ${JSON.stringify(grid)}; frame ${JSON.stringify(box)}\n${text.filter(Boolean).join('\n')}`);
  if (process.env.PROMO_LOOK) {
    await page.screenshot({ path: join(out, 'look-1.png') });
    if (process.env.PROMO_LOOK === 'stop') throw new Error('looked, stopping');
  }
  /** The middle of a cell, page px (the tab strip of 30 px over the panes, 4 px around the text). */
  const cell = (column, row, dx = 0.5) => ({
    x: box.x + 4 + (column + dx) * grid.cell,
    y: box.y + 30 + 4 + (row + 0.5) * grid.line,
  });
  const top = text.findIndex(line => line.startsWith('kubectl rollout'));

  // ---- the take -----------------------------------------------------------------------------------------------------
  const cdp = await ctx.newCDPSession(page);
  const frames = [];
  const cues = [];
  let start = 0;
  let pointer = { x: box.x + 620, y: box.y + 430 };
  await page.mouse.move(pointer.x, pointer.y);
  cdp.on('Page.screencastFrame', ({ data: jpeg, metadata, sessionId }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    const at = metadata.timestamp * 1000;
    if (!start) start = at;
    const file = `f${String(frames.length).padStart(5, '0')}.jpg`;
    writeFileSync(join(out, file), Buffer.from(jpeg, 'base64'));
    frames.push({ t: Math.round(at - start), file });
  });
  const now = () => Date.now() - start;
  const cue = (kind, more = {}) => cues.push({ t: Math.round(now()), kind, ...more });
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
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
  await until('the first frame', () => start > 0);
  cue('pointer', { at: pointer });
  await sleep(900);
  await glide(cell(0, top, 0.1), 750);
  await sleep(200);
  cue('select');
  await page.mouse.down();
  await glide(cell(text[top + 1].length - 1, top + 1, 0.95), 1100);
  await page.mouse.up();
  cue('selected');
  await sleep(500);
  await glide(cell(text[top + 1].length + 3, top + 1), 450);
  await sleep(150);
  cue('menu', { at: pointer });
  await page.keyboard.down('Shift');
  await page.mouse.click(pointer.x, pointer.y, { button: 'right' });
  await page.keyboard.up('Shift');
  await sleep(700);
  if (process.env.PROMO_LOOK) await page.screenshot({ path: join(out, 'look-2.png') });
  // «Copy as one line» is the menu's second item (rows of 31 px).
  await glide({ x: pointer.x + 110, y: pointer.y + 4 + 1.6 * 31 }, 550);
  await sleep(650);
  if (process.env.PROMO_LOOK) await page.screenshot({ path: join(out, 'look-3.png') });
  cue('click', { at: pointer });
  await page.mouse.click(pointer.x, pointer.y);
  await until('the copy', () => frame().evaluate(() => window.__copied.length > 0), 5000);
  const copied = await frame().evaluate(() => window.__copied.at(-1));
  console.log(`copied: ${JSON.stringify(copied)}`);
  await sleep(700);
  await glide({ x: box.x + 760, y: box.y + 470 }, 500);
  await sleep(200);
  cue('paste');
  await frame().evaluate(pasted => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', pasted);
    (document.activeElement ?? document.body).dispatchEvent(
      new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }),
    );
  }, copied);
  await until('the pasted line', async () => (await last()).startsWith('dev@devbox demo % kubectl'), 5000);
  await sleep(1900);
  cue('enter');
  await page.keyboard.press('Enter');
  await until('the answer', async () => (await lines()).some(l => l.endsWith('restarted')), 5000);
  cue('answer');
  await sleep(3200);
  await cdp.send('Page.stopScreencast');
  const after = await lines();
  console.log(after.filter(Boolean).join('\n'));
  writeFileSync(
    join(out, 'cues.json'),
    JSON.stringify(
      {
        width: W,
        height: H,
        scale: 2,
        duration: Math.round(now()),
        grid,
        frame: box,
        top,
        text: after,
        copied,
        frames,
        cues,
      },
      null,
      1,
    ),
  );
  console.log(`✓ ${frames.length} frames, ${(now() / 1000).toFixed(1)} s`);
} finally {
  await ctx?.close().catch(() => {});
  devtab('stop');
  await sleep(300);
  daemon.kill();
  if (profile) rmSync(profile, { recursive: true, force: true });
  rmSync(scratch, { recursive: true, force: true });
}
