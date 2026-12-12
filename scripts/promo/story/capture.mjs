// Live captures for the story film (docs: store/promo-assets.md §11 in the docs repository): "your coding agent just
// finished" — you check its changes, fix a line, run the tests and commit, in a Chrome tab. The built extension in
// Chrome for Testing without a window at the browser's own ×2, each scene recorded with CDP `Page.startScreencast`
// while the script plays it, as ../film.mjs does (cues.json: pointer, clicks, keys, captions by id, points of focus).
// Four scenes:
//   open     — the demo build (D36): a new tab opens on Projects (Settings → "A new tab opens": last opened), ledger-api;
//   review   — the Commit view, src/server.ts against HEAD, ↓ ↓ through the changes, the agent's unused import deleted on
//              the right side of the diff;
//   terminal — the companion's terminal in the project's bottom panel: the scripted companion (./host.mjs dresses its
//              fixture project as ledger-api), `npm test` typed and passing;
//   commit   — back in the demo: package.json left out, the message typed, Commit, Push.
// The demo's «Example» notice and its «Connect the companion» are hidden, as in ../capture.mjs.
// Usage: PLAYWRIGHT_DIR=<dir> node scripts/promo/story/capture.mjs <demo dist> <plain dist> <out dir> [scene,…]

/* global document, chrome -- page.evaluate callbacks run in the pages */

import { createRequire } from 'node:module';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGranted } from '../../e2e-terminal/section.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../../..');
const { chromium } = createRequire(join(process.env.PLAYWRIGHT_DIR ?? join(ROOT, '.state/e2e/node'), 'package.json'))(
  'playwright',
);
const [demoDist, plainDist, out, only] = process.argv.slice(2);
if (!demoDist || !plainDist || !out) throw new Error('usage: capture.mjs <demo dist> <plain dist> <out> [scenes]');
const want = name => !only || only.split(',').includes(name);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const state = join(ROOT, '.state/promo');
mkdirSync(state, { recursive: true });
const ESC = '\x1b[';
const c = (code, s) => `${ESC}${code}m${s}${ESC}0m`;
const W = 1440;
const H = 900;

const launch = async () => {
  const profile = mkdtempSync(join(state, 'story-profile-'));
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: [
      '--enable-unsafe-extension-debugging',
      '--lang=en-US',
      '--hide-scrollbars',
      '--force-device-scale-factor=2',
      '--window-size=1440,1044',
    ],
    viewport: null,
    colorScheme: 'dark',
    timezoneId: 'UTC',
    locale: 'en-US',
  });
  return { ctx, profile, cdp: await ctx.browser().newBrowserCDPSession() };
};
const copyOf = (dist, name) => {
  const ext = join(state, name);
  rmSync(ext, { recursive: true, force: true });
  cpSync(dist, ext, { recursive: true });
  return ext;
};

/** A scene's recorder: the screencast's frames and the cues, by the same clock (ms since the scene started). */
const recorder = async (page, name) => {
  const dir = join(out, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  const cues = [];
  let start = 0;
  let pointer = { x: W / 2, y: H / 2 };
  let recording = false;
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    if (!recording) return;
    const at = metadata.timestamp * 1000;
    if (!start) start = at;
    const file = `f${String(frames.length).padStart(5, '0')}.jpg`;
    writeFileSync(join(dir, file), Buffer.from(data, 'base64'));
    frames.push({ t: Math.round(at - start), file });
  });
  const now = () => (start ? Date.now() - start : 0);
  return {
    async start(from = pointer) {
      pointer = from;
      recording = true;
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, everyNthFrame: 1 });
      for (let i = 0; i < 100 && !start; i++) await sleep(20);
      start = Date.now() - (frames.at(-1)?.t ?? 0);
      cues.push({ t: 0, kind: 'pointer', at: pointer });
    },
    cue: (kind, more = {}) => cues.push({ t: now(), kind, ...more }),
    /** Where the camera should look from now on (css px), when it is not where the pointer clicked. */
    focus: (x, y) => cues.push({ t: now(), kind: 'focus', at: { x, y } }),
    /** The pointer glides to (x, y) css px in `ms`, eased both ways; the composition draws it from these cues. */
    async move(x, y, ms = 600) {
      cues.push({ t: now(), kind: 'move', from: pointer, to: { x, y }, ms });
      const steps = Math.max(1, Math.round(ms / 25));
      for (let i = 1; i <= steps; i++) {
        const u = i / steps;
        const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
        await page.mouse.move(pointer.x + (x - pointer.x) * e, pointer.y + (y - pointer.y) * e);
        await sleep(ms / steps);
      }
      pointer = { x, y };
    },
    async click(x, y, ms) {
      await this.move(x, y, ms);
      cues.push({ t: now(), kind: 'click', at: { x, y } });
      await page.mouse.click(x, y);
    },
    async clickOn(locator, ms, dx = 0.5) {
      const b = await locator.boundingBox();
      await this.click(b.x + b.width * dx, b.y + b.height / 2, ms);
    },
    async stop() {
      await sleep(300);
      await cdp.send('Page.stopScreencast');
      recording = false;
      writeFileSync(
        join(dir, 'cues.json'),
        JSON.stringify({ scale: 2, width: W, height: H, duration: now(), frames, cues }, null, 1),
      );
      console.log(`✓ ${name}: ${frames.length} frames, ${(now() / 1000).toFixed(1)} s`);
    },
  };
};

// ---- the terminal: the scripted companion, its project dressed as ledger-api -------------------------------------------
if (want('terminal')) {
  const host = join(state, 'story-host');
  rmSync(host, { recursive: true, force: true });
  mkdirSync(host, { recursive: true });
  writeFileSync(join(host, 'mode.json'), JSON.stringify({ mode: 'normal', terminal: 'allow', terminalShell: 'quiet' }));
  let n = 0;
  const command = cmd => writeFileSync(join(host, `cmd-${String(++n).padStart(5, '0')}.json`), JSON.stringify(cmd));
  const sessions = () =>
    existsSync(join(host, 'log.jsonl'))
      ? readFileSync(join(host, 'log.jsonl'), 'utf8')
          .split('\n')
          .filter(Boolean)
          .map(l => JSON.parse(l))
          .filter(r => r.event === 'terminal-open')
          .map(r => r.session)
      : [];
  const wrapper = join(host, 'host.sh');
  writeFileSync(
    wrapper,
    `#!/bin/sh\nDEVTAB_FAKE_HOST_DIR='${host}' exec '${process.execPath}' '${join(HERE, 'host.mjs')}' "$@"\n`,
    { mode: 0o755 },
  );
  const { ctx, cdp, profile } = await launch();
  const id = await loadGranted(cdp, copyOf(plainDist, 'story-ext-terminal'));
  mkdirSync(join(profile, 'NativeMessagingHosts'), { recursive: true });
  writeFileSync(
    join(profile, 'NativeMessagingHosts', 'dev.devtab.companion.json'),
    JSON.stringify({
      name: 'dev.devtab.companion',
      description: 'promo',
      path: wrapper,
      type: 'stdio',
      allowed_origins: [`chrome-extension://${id}/`],
    }),
  );
  const base = `chrome-extension://${id}/src/app/index.html`;
  const page = (await ctx.pages())[0] ?? (await ctx.newPage());
  await page.goto(`${base}#/`);
  await page.evaluate(() => chrome.storage.local.set({ terminalToldHelp: true }));
  await page.goto(`${base}#/projects/p_abcdefgh23`);
  await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
  await sleep(2500);
  // The side panel folded away (its tree is the contract's fixture), the terminal opened once and sized, its notice gone.
  await page.getByRole('group', { name: 'Side panel' }).getByRole('button', { name: 'Files', exact: true }).click();
  await sleep(500);
  const bottomSwitch = name =>
    page.getByRole('group', { name: 'Bottom panel' }).getByRole('button', { name, exact: true });
  await bottomSwitch('Terminal').click();
  const termFrame = page.locator('iframe.kit-projects-terminal-frame');
  await termFrame.waitFor({ timeout: 15_000 });
  for (let i = 0; i < 60 && sessions().length < 1; i++) await sleep(250);
  await sleep(1500);
  for (const b of await termFrame.contentFrame().getByRole('button', { name: 'Dismiss' }).all())
    await b.click().catch(() => {});
  const sep = await page.getByRole('separator', { name: 'Resize the bottom panel' }).boundingBox();
  await page.mouse.move(sep.x + sep.width / 2, sep.y + 1);
  await page.mouse.down();
  await page.mouse.move(sep.x + sep.width / 2, 250, { steps: 12 });
  await page.mouse.up();
  await sleep(600);
  const [session] = sessions();
  const proj = '~/work/ledger-api';
  const P = `${c('1;32', 'dana@mbp')} ${c('1;34', proj)} ${c('0;33', '$')} `;
  const write = text => command({ terminalOutput: { session, text } });
  write(P);
  await sleep(800);
  // The panel folded: the scene opens it with its switch.
  await bottomSwitch('Terminal').click();
  await sleep(1200);
  await page.mouse.move(760, 700);

  const rec = await recorder(page, 'terminal');
  await rec.start({ x: 760, y: 700 });
  rec.cue('caption', { id: 'tests' });
  await sleep(300);
  await rec.clickOn(bottomSwitch('Terminal'), 700);
  await sleep(900);
  const box = await termFrame.boundingBox();
  await rec.click(box.x + 420, box.y + 75, 500);
  rec.focus(box.x + 320, box.y + 150);
  await sleep(300);
  for (const ch of 'npm test') {
    write(ch);
    await sleep(70 + (ch === ' ' ? 40 : 0));
  }
  write('\r\n');
  await sleep(500);
  for (const l of [
    '',
    `${c('2', '>')} ledger-api@0.4.0 test`,
    `${c('2', '>')} node --test`,
    '',
    `${c('32', '✔')} formats cents ${c('2', '(0.6ms)')}`,
    `${c('32', '✔')} lists the open invoices ${c('2', '(1.9ms)')}`,
    `${c('32', '✔')} answers 404 for an unknown route ${c('2', '(0.8ms)')}`,
    `${c('34', 'ℹ')} tests 3`,
    `${c('34', 'ℹ')} pass ${c('1;32', '3')}`,
    `${c('34', 'ℹ')} fail 0`,
    `${c('34', 'ℹ')} duration_ms 212.4`,
  ]) {
    write(`${l}\r\n`);
    await sleep(l ? 140 : 60);
  }
  write(P);
  await sleep(1800);
  await rec.stop();
  await ctx.close();
}

// ---- open, review, commit: the demo ---------------------------------------------------------------------------------------
if (want('open') || want('review') || want('commit')) {
  const { ctx, cdp } = await launch();
  const id = (await cdp.send('Extensions.loadUnpacked', { path: copyOf(demoDist, 'story-ext-demo') })).id;
  const base = `chrome-extension://${id}/src/app/index.html`;
  const page = (await ctx.pages())[0] ?? (await ctx.newPage());
  const hideDemo = () =>
    page.evaluate(() => {
      for (const el of document.querySelectorAll('.kit-projects-demo, [role=group][aria-label="Companion"]'))
        el.style.setProperty('display', 'none', 'important');
    });
  const keepHidden = setInterval(() => hideDemo().catch(() => {}), 40);
  const side = name =>
    page.getByRole('group', { name: 'Side panel' }).getByRole('button', { name }).and(page.locator('[aria-pressed]'));
  const editor = page.locator('iframe.kit-projects-frame');
  // Settings → General → "A new tab opens": the last opened section; then ledger-api once, its server.ts in the editor
  // (the editor's module loaded before the film looks at it).
  await page.goto(`${base}#/settings`);
  await page.getByRole('radio', { name: 'Last opened tool' }).click();
  await sleep(400);
  await page.goto(`${base}#/projects`);
  await page.getByRole('link', { name: /ledger-api/ }).click();
  const tree = page.getByRole('tree', { name: 'Files' });
  await tree.locator('[data-path="src"]').click();
  await tree.locator('[data-path="src/server.ts"]').click();
  await editor.and(page.locator('[data-ready]')).waitFor({ timeout: 45_000 });
  await sleep(800);
  // A new tab: the page with no route opens where the person was last — Projects.
  await page.goto(base);
  await page.getByRole('link', { name: /ledger-api/ }).waitFor({ timeout: 15_000 });
  await hideDemo();
  await sleep(900);

  const open = await recorder(page, 'open');
  await open.start({ x: 700, y: 430 });
  open.cue('caption', { id: 'newTab' });
  await sleep(700);
  const link = await page.getByRole('link', { name: /ledger-api/ }).boundingBox();
  const linkAt = { x: link.x + link.width * 0.25, y: link.y + link.height / 2 };
  await open.click(linkAt.x, linkAt.y, 900);
  await side(/^Files/).waitFor({ timeout: 10_000 });
  await editor.and(page.locator('[data-ready]')).waitFor({ timeout: 45_000 });
  await sleep(1300);
  await open.stop();

  const review = await recorder(page, 'review');
  await review.start(linkAt);
  review.cue('caption', { id: 'step' });
  await sleep(200);
  await review.clickOn(side(/^Commit/), 600);
  const commit = page.getByRole('region', { name: 'Commit' });
  await commit.getByRole('checkbox', { name: 'README.md' }).waitFor({ timeout: 10_000 });
  await sleep(400);
  await review.clickOn(commit.getByRole('button', { name: /^src\/server\.ts/ }), 600);
  await page.getByRole('button', { name: /^Next change/ }).waitFor({ timeout: 10_000 });
  await sleep(900);
  const next = page.getByRole('button', { name: /^Next change/ });
  await review.clickOn(next, 600);
  review.focus(1240, 620);
  await sleep(900);
  await review.clickOn(next, 350);
  review.focus(1240, 700);
  await sleep(1000);
  // The fix: line 4 on the right — the agent's import of formatAmount, which nothing uses any more.
  review.cue('caption', { id: 'fix' });
  const frameBox = await editor.boundingBox();
  const lineY = 321 - 243 + frameBox.y;
  await review.click(frameBox.x + frameBox.width - 40, lineY, 800);
  review.focus(1240, 330);
  await sleep(300);
  await page.keyboard.press('Home');
  await sleep(120);
  await page.keyboard.press('Shift+ArrowDown');
  await sleep(700);
  review.cue('keys', { text: '⌫' });
  await page.keyboard.press('Backspace');
  await sleep(2200);
  await review.stop();

  const done = await recorder(page, 'commit');
  await done.start({ x: frameBox.x + frameBox.width - 40, y: lineY });
  done.cue('caption', { id: 'commit' });
  await sleep(200);
  await done.clickOn(commit.getByRole('checkbox', { name: 'package.json' }), 700);
  await sleep(500);
  const message = commit.getByPlaceholder('Commit message');
  await done.clickOn(message, 500, 0.3);
  await page.keyboard.type('Add the /invoices endpoint', { delay: 40 });
  await sleep(400);
  await done.clickOn(commit.locator('[data-commit]'), 500);
  await message.and(page.locator(':placeholder-shown')).waitFor({ timeout: 15_000 });
  await sleep(700);
  done.cue('caption', { id: 'push' });
  await done.clickOn(commit.getByRole('button', { name: 'Push', exact: true }), 600);
  await commit.getByText(/^Pushed \d+ commits?/).waitFor({ timeout: 15_000 });
  await sleep(1800);
  await done.stop();
  clearInterval(keepHidden);
  await ctx.close();
}
