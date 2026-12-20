// Captures for the promotion assets (docs: store/promo-assets.md in the docs repository): the built extension in Chrome
// for Testing without a window, a throwaway profile, 1440×900 css at ×1 (PROMO_SCALE; at ×2 the wasm editor and terminal draw their text twice too large in headless Chrome), dark theme. Two browsers:
//   - the demo build (DEVTAB_VARIANT=projects:withDemo) alone (no companion): Projects on the demo's invented projects (ledger-api…), tools, start page;
//   - the same build with the scripted companion (../e2e-projects/fake-host.mjs): the terminal, its output written by
//     the companion's `terminalOutput` command, and the tool palette over it (Shift Shift).
// The build: Free (no licence), as a person sees it after installing, with the demo, which the release leaves out, and
// the introductions only on request (the checks' first visit), so none opens over a section (./ui.mjs sectionsOnly):
//   DEVTAB_VARIANT=edition:licensed,projects:withDemo,onboarding:onRequest DEVTAB_OUT_DIR=../.state/promo-dist pnpm --filter extension exec vite build
// Nothing of the person's: no profile, no path of this machine, nothing from the network.
// The page's language: PROMO_LANG (./ui.mjs), set in the throwaway profile before the first page.
// Usage: [PROMO_LANG=de] PLAYWRIGHT_DIR=<dir with playwright> node scripts/promo/capture.mjs <dist> <out dir> [scene,scene…]

/* global document, chrome, DataTransfer, ClipboardEvent -- page.evaluate callbacks run in the pages */

import { createHmac } from 'node:crypto';
import { createRequire } from 'node:module';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGranted } from '../e2e-terminal/section.mjs';
import { T, TAG, sectionsOnly, setLanguage } from './ui.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const pw = process.env.PLAYWRIGHT_DIR ?? join(ROOT, '.state/e2e/node');
const { chromium } = createRequire(join(pw, 'package.json'))('playwright');
const [dist, out, only] = process.argv.slice(2);
if (!dist || !out) throw new Error('usage: capture.mjs <dist> <out> [scenes]');
sectionsOnly(dist);
mkdirSync(out, { recursive: true });
const want = name => !only || only.split(',').includes(name);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const state = join(ROOT, '.state/promo');
mkdirSync(state, { recursive: true });
const ESC = '\x1b[';
/** An invented token, signed here (HS256) with an invented key: the JWT tool decodes it. */
const TOKEN = (() => {
  // Issued an hour ago, for a day: a fixed time would show as expired in later captures.
  const now = Math.floor(Date.now() / 1000);
  const part = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: 'acc_204', name: 'Ledger API', role: 'settlement', iat: now - 3600, exp: now + 23 * 3600 })}`;
  return `${body}.${createHmac('sha256', 'promo-invented-key').update(body).digest('base64url')}`;
})();
/** A paste into the focused field, as the browser sends it. */
const paste = (page, text) =>
  page.evaluate(t => {
    const data = new DataTransfer();
    data.setData('text/plain', t);
    let el = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, text);
const c = (code, s) => `${ESC}${code}m${s}${ESC}0m`;

const launch = async (scale = Number(process.env.PROMO_SCALE ?? 1)) => {
  const profile = mkdtempSync(join(state, 'profile-'));
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    // ×2 as a Retina screen gives it — the browser's own scale (--force-device-scale-factor), not Playwright's
    // emulation of the viewport, under which the wasm modules in their frames draw text twice too large.
    args: [
      '--enable-unsafe-extension-debugging',
      `--lang=${TAG}`,
      '--hide-scrollbars',
      ...(scale === 1 ? [] : [`--force-device-scale-factor=${scale}`, '--window-size=1440,1044']),
    ],
    ...(scale === 1 ? { viewport: { width: 1440, height: 900 } } : { viewport: null }),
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
const shot = async (page, name) => {
  await sleep(400);
  await page.screenshot({ path: join(out, `${name}.png`) });
  console.log(`✓ ${name}`);
};
/** The settings a fresh profile would get from a person who has used it a day: dark theme, notices read. */
const settle = page =>
  page.evaluate(async () => {
    await chrome.storage.local.set({ terminalToldHelp: true });
  });

// ---- Browser 1: the demo ----------------------------------------------------------------------------------------------
if (['projects-review', 'projects-log', 'projects-blame', 'tools-jwt', 'start'].some(want)) {
  const { ctx, cdp } = await launch();
  const id = (await cdp.send('Extensions.loadUnpacked', { path: copyOf('ext-demo') })).id;
  const base = `chrome-extension://${id}/src/app/index.html`;
  const page = await ctx.newPage();
  page.on('console', m => m.type() === 'error' && console.log('console:', m.text()));
  await page.goto(`${base}#/`);
  await setLanguage(page);
  const frame = page.locator('iframe.kit-projects-frame');
  const switchOf = name =>
    page
      .locator('.kit-projects-switches')
      .getByRole('button', { name, exact: typeof name === 'string' })
      .and(page.locator('[aria-pressed]'));
  const pressed = async name => (await switchOf(name).getAttribute('aria-pressed')) === 'true';
  // The demo's notice and its «Connect the companion» are hidden in the captures: the store shows Projects as it is
  // with the companion (the projects stay the demo's invented ones). An owner's decision, store/promo-assets.md.
  const hideDemo = () =>
    page.evaluate(
      label => {
        for (const el of document.querySelectorAll(`.kit-projects-demo, [role=group][aria-label="${label}"]`))
          el.style.setProperty('display', 'none', 'important');
      },
      T('projects', 'Companion'),
    );
  const ready = () =>
    frame
      .and(page.locator('[data-ready]'))
      .waitFor({ timeout: 45_000 })
      .catch(async e => {
        await page.screenshot({ path: join(out, 'failed.png') });
        throw e;
      });

  const openServer = async () => {
    await page.goto(`${base}#/projects`);
    await page.getByRole('heading', { name: T('projects', 'Projects'), level: 1 }).waitFor({ timeout: 15_000 });
    await page.getByRole('link', { name: /ledger-api/ }).click();
    await switchOf(T('projects', 'Files')).waitFor({ timeout: 10_000 });
    if (!(await pressed(T('projects', 'Files')))) await switchOf(T('projects', 'Files')).click();
    const tree = page.getByRole('tree', { name: T('projects', 'Files') });
    await tree.locator('[data-path="src"]').waitFor({ timeout: 10_000 });
    // The tree remembers the folders left open: at the second visit a click would close this one.
    if (!(await tree.locator('[data-path="src/server.ts"]').count())) await tree.locator('[data-path="src"]').click();
    await tree.locator('[data-path="src/server.ts"]').click();
    await ready();
    await hideDemo();
  };

  if (want('start')) {
    await page.goto(`${base}#/`);
    // As a person's browser at 125 %: the page is a column in the middle, small in the picture at 100 %.
    await page.evaluate(() => (document.documentElement.style.zoom = '1.25'));
    await sleep(2500);
    await shot(page, 'start');
    await page.evaluate(() => (document.documentElement.style.zoom = ''));
  }
  if (want('tools-jwt')) {
    await page.goto(`${base}#/tools/jwt`);
    await page.getByPlaceholder(T('tool:jwt', 'Paste a JWT: eyJ…')).fill(TOKEN);
    await sleep(2500);
    await shot(page, 'tools-jwt');
  }
  if (want('projects-review')) {
    await openServer();
    await switchOf(new RegExp(`^${T('projects', 'Commit')}`)).click();
    const commit = page.getByRole('region', { name: T('projects', 'Commit') });
    await commit.getByRole('checkbox', { name: 'README.md' }).waitFor({ timeout: 10_000 });
    await commit.getByRole('button', { name: /^src\/server\.ts/ }).click();
    await commit
      .getByRole('group', { name: T('projects', 'Chunks of {path}').replace('{path}', 'src/server.ts') })
      .waitFor({ timeout: 10_000 });
    await commit.getByPlaceholder(T('projects', 'Commit message')).fill('Route invoices through the settlement worker');
    await sleep(1500);
    await shot(page, 'projects-review');
  }
  if (want('projects-log')) {
    await openServer();
    if (!(await pressed(T('projects', 'Git log')))) await switchOf(T('projects', 'Git log')).click();
    const gitLog = page.getByRole('region', { name: T('projects', 'Git log') });
    const rows = gitLog.getByRole('grid', { name: T('projects', 'Commits') }).locator('[role="row"][data-sha]');
    await rows.first().waitFor({ timeout: 10_000 });
    await rows.filter({ hasText: 'Add the accounts endpoint' }).click();
    const accounts = gitLog.locator('[data-commit]');
    await accounts.locator('.kit-projects-log-file').first().waitFor({ timeout: 10_000 });
    await accounts.locator('.kit-projects-log-file', { hasText: 'src/server.ts' }).click();
    await sleep(1500);
    await shot(page, 'projects-log');
    if (want('projects-blame')) {
      await openServer();
      await sleep(800);
      await page.getByRole('button', { name: T('projects', 'Blame'), exact: true }).click();
      await sleep(1500);
      await shot(page, 'projects-blame');
    }
  }
  await ctx.close();
}

// ---- Browser 2: the terminal with the scripted companion -------------------------------------------------------------
if (['terminal', 'palette'].some(want)) {
  const host = join(state, 'host');
  rmSync(host, { recursive: true, force: true });
  mkdirSync(host, { recursive: true });
  writeFileSync(
    join(host, 'mode.json'),
    JSON.stringify({
      mode: 'normal',
      terminal: 'allow',
      terminalShell: 'quiet',
      // The paths the companion finds (terminal.findPath): the file with spaces in its folder's name.
      terminalPaths: {
        'src/payment flows/settle.ts': {
          kind: 'file',
          place: { project: 'p_abcdefgh23', path: 'src/payment flows/settle.ts' },
        },
      },
    }),
  );
  let n = 0;
  const command = cmd => writeFileSync(join(host, `cmd-${String(++n).padStart(4, '0')}.json`), JSON.stringify(cmd));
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
  const id = await loadGranted(cdp, copyOf('ext-terminal'));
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
  const page = await ctx.newPage();
  await page.goto(`${base}#/`);
  await settle(page);
  await setLanguage(page);
  await page.goto(`${base}#/terminal`);
  const term = page.frameLocator('iframe[src*="/src/terminal/index.html"]');
  await term.locator('body[data-workspace] #placeholder[hidden]').waitFor({ state: 'attached', timeout: 60_000 });
  // The notice about sessions: read once, closed.
  for (const b of await term.getByRole('button', { name: T('terminal', 'Dismiss') }).all())
    await b.click().catch(() => {});
  for (let i = 0; i < 50 && sessions().length < 1; i++) await sleep(100);
  const [left] = sessions();
  const P = (dir, cmd) => `${c('1;32', 'dana@mbp')} ${c('1;34', dir)} ${c('0;33', '$')} ${cmd}\r\n`;
  const proj = '~/work/Client Projects/ledger api';
  command({
    terminalOutput: {
      session: left,
      text: [
        P('~', `cd "${proj}"`),
        P(proj, 'git status --short'),
        ` ${c('31', 'M')} src/server.ts\r\n ${c('31', 'M')} "src/payment flows/settle.ts"\r\n${c('32', '??')} src/routes/invoices.ts\r\n`,
        P(proj, 'npm test -- invoices'),
        `\r\n ${c('42;30', ' PASS ')} src/routes/invoices.test.ts ${c('2', '(0.41 s)')}\r\n`,
        `   ${c('32', '✓')} routes an invoice to the settlement worker\r\n`,
        `   ${c('32', '✓')} answers 404 for an unknown account\r\n`,
        `   ${c('32', '✓')} rounds totals to the currency's minor unit\r\n\r\n`,
        `${c('1', 'Tests:')}  ${c('1;32', '3 passed')}, 3 total\r\n\r\n`,
        P(proj, 'grep -rn "settle(" "src/payment flows"'),
        `${c('35', 'src/payment flows/settle.ts')}:${c('32', '14')}:export async function ${c('1;31', 'settle(')}batch: Batch) {\r\n`,
        `${c('35', 'src/payment flows/retry.ts')}:${c('32', '31')}:  await ${c('1;31', 'settle(')}next);\r\n\r\n`,
        P(proj, 'git log --oneline --graph -6'),
        `* ${c('33', '9c41e2a')} ${c('1;36', '(HEAD -> main)')} Add the accounts endpoint\r\n`,
        `* ${c('33', '51b07d3')} Answer 404 with a formatted zero\r\n`,
        `${c('31', '|')}\\  \r\n${c('31', '|')} * ${c('33', 'e7a19f0')} ${c('1;32', '(lunar-period)')} Sketch the invoices route\r\n`,
        `* ${c('31', '|')} ${c('33', '2d8c6b1')} Export the accounts as CSV\r\n${c('31', '|')}/  \r\n`,
        `* ${c('33', '0a3f9e4')} Format amounts by currency\r\n\r\n`,
        P(proj, ''),
      ].join(''),
    },
  });
  await sleep(800);
  // A second pane: the dev server.
  const canvas = term.locator('canvas').first();
  const box = await canvas.boundingBox();
  await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.5);
  await page.keyboard.press('Meta+KeyD');
  for (let i = 0; i < 50 && sessions().length < 2; i++) await sleep(100);
  const right = sessions()[1];
  if (right)
    command({
      terminalOutput: {
        session: right,
        text: [
          P(proj, 'npm run dev'),
          `\r\n${c('36', '>')} ledger-api@2.4.0 dev\r\n${c('36', '>')} tsx watch src/server.ts\r\n\r\n`,
          `${c('2', '10:42:07')} ${c('32', 'info')}  listening on ${c('4;36', 'http://localhost:8080')}\r\n`,
          `${c('2', '10:42:11')} ${c('32', 'info')}  GET  /accounts ${c('32', '200')} 12 ms\r\n`,
          `${c('2', '10:42:12')} ${c('32', 'info')}  POST /invoices ${c('32', '201')} 31 ms\r\n`,
          `${c('2', '10:42:15')} ${c('33', 'warn')}  slow query: settle_batch 412 ms\r\n`,
          `${c('2', '10:42:19')} ${c('32', 'info')}  GET  /invoices/inv_204 ${c('32', '200')} 8 ms\r\n`,
          `${c('2', '10:42:23')} ${c('32', 'info')}  POST /settlements ${c('32', '202')} 54 ms\r\n`,
          `${c('2', '10:42:24')} ${c('31', 'error')} GET  /accounts/acc_000 ${c('31', '404')} 3 ms\r\n`,
          `${c('2', '10:42:30')} ${c('36', 'watch')} src/routes/invoices.ts changed, restarting\r\n`,
          `${c('2', '10:42:31')} ${c('32', 'info')}  listening on ${c('4;36', 'http://localhost:8080')}\r\n`,
        ].join(''),
      },
    });
  await sleep(1200);
  await page.mouse.click(box.x + box.width * 0.25, box.y + box.height * 0.5);
  if (want('terminal')) {
    await shot(page, 'terminal-plain');
    // ⌘ held and the pointer onto the path, as the page's own events (../e2e-terminal/links.mjs does the same):
    // the row of `src/payment flows/settle.ts:14` (row 16 of the left pane, 16 px a line, 8 px a column).
    await sleep(1200);
    await shot(page, 'terminal');
  }
  if (want('palette')) {
    await page.mouse.click(box.x + box.width * 0.25, box.y + box.height * 0.6);
    await page.keyboard.press('Shift');
    await sleep(60);
    await page.keyboard.press('Shift');
    await sleep(1200);
    // A token pasted into the empty field opens the JWT tool with it (the palette's own way).
    await paste(page, TOKEN);
    await sleep(800);
    await shot(page, 'palette');
  }
  await ctx.close();
}
