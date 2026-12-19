// Live captures for the promo video (docs: store/promo-assets.md in the docs repository): the built extension in Chrome
// for Testing without a window at the browser's own ×2 (--force-device-scale-factor), each scene recorded with CDP
// `Page.startScreencast` (JPEG frames with their time) while the script plays it: what is typed, where the pointer
// goes and when it clicks (`cues.json`; headless Chrome draws no pointer, the composition does). Three scenes:
//   terminal — the scripted companion (../e2e-projects/fake-host.mjs): a command typed out, its output, a split (⌘D)
//              with the dev server's log;
//   projects — the demo's ledger-api: the list, the project, the Commit view, a changed file's diff, the message typed,
//              Commit, then the Git log and Blame;
//   tools    — Shift Shift over the terminal, a JWT pasted (the JWT tool opens with it), then Tools → JSON with a
//              messy JSON pasted.
// The page's language: PROMO_LANG (./ui.mjs). Captions are recorded as ids; their words, ./words/<lang>.json's
// film.captions, are put in by ./film-render.mjs.
// The build: ./capture.mjs's (the introductions only on request, ./ui.mjs sectionsOnly).
// Usage: [PROMO_LANG=de] PLAYWRIGHT_DIR=<dir> node scripts/promo/film.mjs <dist> <out dir> [scene,…]

/* global document, chrome, DataTransfer, ClipboardEvent -- page.evaluate callbacks run in the pages */

import { createHmac } from 'node:crypto';
import { createRequire } from 'node:module';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGranted } from '../e2e-terminal/section.mjs';
import { T, TAG, sectionsOnly, setLanguage } from './ui.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const { chromium } = createRequire(join(process.env.PLAYWRIGHT_DIR ?? join(ROOT, '.state/e2e/node'), 'package.json'))(
  'playwright',
);
const [dist, out, only] = process.argv.slice(2);
if (!dist || !out) throw new Error('usage: film.mjs <dist> <out> [scenes]');
sectionsOnly(dist);
const want = name => !only || only.split(',').includes(name);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const state = join(ROOT, '.state/promo');
mkdirSync(state, { recursive: true });
const ESC = '\x1b[';
const c = (code, s) => `${ESC}${code}m${s}${ESC}0m`;
const TOKEN = (() => {
  // Issued an hour ago, for a day: a fixed time would show as expired in later captures.
  const now = Math.floor(Date.now() / 1000);
  const part = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: 'acc_204', name: 'Ledger API', role: 'settlement', iat: now - 3600, exp: now + 23 * 3600 })}`;
  return `${body}.${createHmac('sha256', 'promo-invented-key').update(body).digest('base64url')}`;
})();
const MESSY_JSON =
  '{"invoice":{"id":"inv_204","account":"acc_204","lines":[{"sku":"API-CALLS","qty":12000,"price":0.0004},{"sku":"SEATS","qty":5,"price":12}],"currency":"EUR","settled":false}}';

const launch = async () => {
  const profile = mkdtempSync(join(state, 'film-profile-'));
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: [
      '--enable-unsafe-extension-debugging',
      `--lang=${TAG}`,
      '--hide-scrollbars',
      '--force-device-scale-factor=2',
      '--window-size=1440,1044',
    ],
    viewport: null,
    colorScheme: 'dark',
    timezoneId: 'UTC',
    locale: TAG,
  });
  return { ctx, profile, cdp: await ctx.browser().newBrowserCDPSession() };
};
const copyOf = name => {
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
  let pointer = { x: 720, y: 450 };
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const at = metadata.timestamp * 1000;
    if (!start) start = at;
    const file = `f${String(frames.length).padStart(5, '0')}.jpg`;
    writeFileSync(join(dir, file), Buffer.from(data, 'base64'));
    frames.push({ t: Math.round(at - start), file });
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  const now = () => (start ? Date.now() - start : 0);
  return {
    async start() {
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, everyNthFrame: 1 });
      for (let i = 0; i < 100 && !start; i++) await sleep(20);
      start = Date.now() - (frames.at(-1)?.t ?? 0);
    },
    cue: (kind, more = {}) => cues.push({ t: now(), kind, ...more }),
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
    async clickOn(locator, ms) {
      const b = await locator.boundingBox();
      await this.click(b.x + b.width / 2, b.y + b.height / 2, ms);
    },
    async stop() {
      await sleep(300);
      await cdp.send('Page.stopScreencast');
      writeFileSync(
        join(dir, 'cues.json'),
        JSON.stringify({ scale: 2, width: 1440, height: 900, duration: now(), frames, cues }, null, 1),
      );
      console.log(`✓ ${name}: ${frames.length} frames, ${(now() / 1000).toFixed(1)} s`);
    },
  };
};

// ---- terminal and tools: the scripted companion ------------------------------------------------------------------------
if (want('terminal') || want('tools')) {
  const host = join(state, 'film-host');
  rmSync(host, { recursive: true, force: true });
  mkdirSync(host, { recursive: true });
  writeFileSync(join(host, 'mode.json'), JSON.stringify({ mode: 'normal', terminal: 'allow', terminalShell: 'quiet' }));
  let n = 0;
  const command = cmd => writeFileSync(join(host, `cmd-${String(++n).padStart(5, '0')}.json`), JSON.stringify(cmd));
  const logOf = () =>
    existsSync(join(host, 'log.jsonl'))
      ? readFileSync(join(host, 'log.jsonl'), 'utf8')
          .split('\n')
          .slice(0, -1)
          .filter(Boolean)
          .map(l => JSON.parse(l))
      : [];
  const sessions = () =>
    logOf()
      .filter(r => r.event === 'terminal-open')
      .map(r => r.session);
  const wrapper = join(host, 'host.sh');
  writeFileSync(
    wrapper,
    `#!/bin/sh\nDEVTAB_FAKE_HOST_DIR='${host}' exec '${process.execPath}' '${join(ROOT, 'scripts/e2e-projects/fake-host.mjs')}' "$@"\n`,
    { mode: 0o755 },
  );
  const { ctx, cdp, profile } = await launch();
  const id = await loadGranted(cdp, copyOf('film-ext-terminal'));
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
  await setLanguage(page);
  await page.goto(`${base}#/terminal`);
  const term = page.frameLocator('iframe[src*="/src/terminal/index.html"]');
  await term.locator('body[data-workspace] #placeholder[hidden]').waitFor({ state: 'attached', timeout: 60_000 });
  for (const b of await term.getByRole('button', { name: T('terminal', 'Dismiss') }).all())
    await b.click().catch(() => {});
  for (let i = 0; i < 50 && sessions().length < 1; i++) await sleep(100);
  const [left] = sessions();
  const proj = '~/work/Client Projects/ledger api';
  const P = dir => `${c('1;32', 'dana@mbp')} ${c('1;34', dir)} ${c('0;33', '$')} `;
  const write = (session, text) => command({ terminalOutput: { session, text } });
  /** A command typed out key by key, as a person types it. */
  const type = async (session, text, ms = 55) => {
    for (const ch of text) {
      write(session, ch);
      await sleep(ms + (ch === ' ' ? 40 : 0));
    }
  };
  const lines = async (session, list, ms = 160) => {
    for (const l of list) {
      write(session, `${l}\r\n`);
      await sleep(ms);
    }
  };
  write(left, P('~'));
  await sleep(1500);
  const frame = term.locator('canvas').first();
  const box = await frame.boundingBox();

  if (want('terminal')) {
    const rec = await recorder(page, 'terminal');
    await rec.start();
    rec.cue('caption', { id: 'shell' });
    await sleep(600);
    await type(left, `cd "${proj}"`);
    write(left, '\r\n');
    await sleep(300);
    write(left, P(proj));
    await sleep(400);
    await type(left, 'npm test -- invoices');
    write(left, '\r\n');
    await sleep(700);
    await lines(left, [
      '',
      ` ${c('42;30', ' PASS ')} src/routes/invoices.test.ts ${c('2', '(0.41 s)')}`,
      `   ${c('32', '✓')} routes an invoice to the settlement worker`,
      `   ${c('32', '✓')} answers 404 for an unknown account`,
      `   ${c('32', '✓')} rounds totals to the currency's minor unit`,
      '',
      `${c('1', 'Tests:')}  ${c('1;32', '3 passed')}, 3 total`,
      '',
    ]);
    write(left, P(proj));
    await sleep(500);
    await type(left, 'git status --short');
    write(left, '\r\n');
    await sleep(300);
    await lines(left, [
      ` ${c('31', 'M')} src/server.ts`,
      ` ${c('31', 'M')} "src/payment flows/settle.ts"`,
      `${c('32', '??')} src/routes/invoices.ts`,
    ]);
    write(left, P(proj));
    await sleep(500);
    // A split: ⌘D, the dev server on the right.
    rec.cue('caption', { id: 'split' });
    await rec.click(box.x + box.width * 0.3, box.y + box.height * 0.6, 700);
    rec.cue('keys', { text: '⌘ D' });
    await page.keyboard.press('Meta+KeyD');
    for (let i = 0; i < 50 && sessions().length < 2; i++) await sleep(100);
    const right = sessions()[1];
    write(right, P(proj));
    await sleep(500);
    await type(right, 'npm run dev');
    write(right, '\r\n');
    await sleep(400);
    await lines(
      right,
      [
        '',
        `${c('36', '>')} ledger-api@2.4.0 dev`,
        `${c('36', '>')} tsx watch src/server.ts`,
        '',
        `${c('2', '10:42:07')} ${c('32', 'info')}  listening on ${c('4;36', 'http://localhost:8080')}`,
        `${c('2', '10:42:11')} ${c('32', 'info')}  GET  /accounts ${c('32', '200')} 12 ms`,
        `${c('2', '10:42:12')} ${c('32', 'info')}  POST /invoices ${c('32', '201')} 31 ms`,
        `${c('2', '10:42:15')} ${c('33', 'warn')}  slow query: settle_batch 412 ms`,
        `${c('2', '10:42:19')} ${c('32', 'info')}  GET  /invoices/inv_204 ${c('32', '200')} 8 ms`,
        `${c('2', '10:42:24')} ${c('31', 'error')} GET  /accounts/acc_000 ${c('31', '404')} 3 ms`,
      ],
      260,
    );
    await sleep(1200);
    await rec.stop();
  }

  if (want('tools')) {
    const rec = await recorder(page, 'tools');
    await rec.start();
    rec.cue('caption', { id: 'palette' });
    await rec.click(box.x + box.width * 0.25, box.y + box.height * 0.7, 600);
    await sleep(300);
    rec.cue('keys', { text: '⇧ ⇧' });
    await page.keyboard.press('Shift');
    await sleep(60);
    await page.keyboard.press('Shift');
    await sleep(1400);
    await page.keyboard.type('jw', { delay: 140 });
    await sleep(700);
    for (let i = 0; i < 2; i++) await page.keyboard.press('Backspace');
    await sleep(300);
    rec.cue('caption', { id: 'jwt' });
    rec.cue('keys', { text: '⌘ V' });
    await page.evaluate(t => {
      const data = new DataTransfer();
      data.setData('text/plain', t);
      document.activeElement.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
      );
    }, TOKEN);
    await sleep(3200);
    await page.keyboard.press('Escape');
    await sleep(500);
    // Tools → JSON, a messy JSON pasted.
    rec.cue('caption', { id: 'offline' });
    await page.goto(`${base}#/tools/json`);
    await sleep(1200);
    const field = page.getByPlaceholder(T('tool:json', '{"paste": "JSON here"}'));
    await rec.clickOn(field, 700);
    rec.cue('keys', { text: '⌘ V' });
    await page.evaluate(t => {
      const data = new DataTransfer();
      data.setData('text/plain', t);
      document.activeElement.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
      );
    }, MESSY_JSON);
    await sleep(300);
    if (!(await field.inputValue().catch(() => ''))) await field.fill(MESSY_JSON);
    await sleep(3000);
    await rec.stop();
  }
  await ctx.close();
}

// ---- projects: the demo -------------------------------------------------------------------------------------------------
if (want('projects')) {
  const { ctx, cdp } = await launch();
  const id = (await cdp.send('Extensions.loadUnpacked', { path: copyOf('film-ext-demo') })).id;
  const base = `chrome-extension://${id}/src/app/index.html`;
  const page = (await ctx.pages())[0] ?? (await ctx.newPage());
  const hideDemo = () =>
    page.evaluate(
      label => {
        for (const el of document.querySelectorAll(`.kit-projects-demo, [role=group][aria-label="${label}"]`))
          el.style.setProperty('display', 'none', 'important');
      },
      T('projects', 'Companion'),
    );
  const keepHidden = setInterval(() => hideDemo().catch(() => {}), 50);
  const switchOf = name =>
    page
      .locator('.kit-projects-switches')
      .getByRole('button', { name, exact: typeof name === 'string' })
      .and(page.locator('[aria-pressed]'));
  const frame = page.locator('iframe.kit-projects-frame');
  await page.goto(`${base}#/`);
  await setLanguage(page);
  await page.goto(`${base}#/projects`);
  await page.getByRole('heading', { name: T('projects', 'Projects'), level: 1 }).waitFor({ timeout: 15_000 });
  await sleep(800);
  const rec = await recorder(page, 'projects');
  await rec.start();
  rec.cue('caption', { id: 'repos' });
  await sleep(900);
  await rec.clickOn(page.getByRole('link', { name: /ledger-api/ }), 800);
  await switchOf(T('projects', 'Files')).waitFor({ timeout: 10_000 });
  const tree = page.getByRole('tree', { name: T('projects', 'Files') });
  await tree.locator('[data-path="src"]').waitFor({ timeout: 10_000 });
  await sleep(500);
  await rec.clickOn(tree.locator('[data-path="src"]'), 600);
  await sleep(300);
  await rec.clickOn(tree.locator('[data-path="src/server.ts"]'), 500);
  await frame.and(page.locator('[data-ready]')).waitFor({ timeout: 45_000 });
  await sleep(800);
  rec.cue('caption', { id: 'review' });
  await rec.clickOn(switchOf(new RegExp(`^${T('projects', 'Commit')}`)), 700);
  const commit = page.getByRole('region', { name: T('projects', 'Commit') });
  await commit.getByRole('checkbox', { name: 'README.md' }).waitFor({ timeout: 10_000 });
  await sleep(500);
  await rec.clickOn(commit.getByRole('button', { name: /^src\/server\.ts/ }), 600);
  await commit
    .getByRole('group', { name: T('projects', 'Chunks of {path}').replace('{path}', 'src/server.ts') })
    .waitFor({ timeout: 10_000 });
  await sleep(1600);
  const message = commit.getByPlaceholder(T('projects', 'Commit message'));
  await rec.clickOn(message, 700);
  await page.keyboard.type('Route invoices through the settlement worker', { delay: 45 });
  await sleep(500);
  rec.cue('caption', { id: 'commit' });
  await rec.clickOn(commit.locator('[data-commit]'), 700);
  // Committed: the message field empties (the words of the notice differ by language).
  await message.and(page.locator(':placeholder-shown')).waitFor({ timeout: 15_000 });
  await sleep(1400);
  rec.cue('caption', { id: 'log' });
  await rec.clickOn(switchOf(T('projects', 'Git log')), 700);
  await sleep(1300);
  await rec.clickOn(page.getByRole('radio', { name: T('projects', 'File'), exact: true }), 700);
  await sleep(900);
  await rec.clickOn(page.getByRole('button', { name: T('projects', 'Blame'), exact: true }), 700);
  await sleep(2200);
  await rec.stop();
  clearInterval(keepHidden);
  await ctx.close();
}
