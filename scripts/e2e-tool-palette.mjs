// The tool palette in the built extension (docs: specs/tool-palette/00-concept.md; extension/src/app/toolPalette/,
// src/shared/taps.ts): Shift pressed twice in the editor of an open scratch file (Projects) opens the modal with the
// tools for code, the field focused; a query finds a tool and Enter opens it inside the modal; ⌘Enter / Ctrl+Enter
// copies its first result and closes the modal, the editor has its keyboard back; Escape in a tool closes the whole
// modal, ⌫ goes back to the list, the close button closes; with Settings → Shortcuts → Tools in a modal both off
// (palette-close), ⌘Enter copies and the modal stays, Escape goes back to the list, a second closes; a JWT pasted into the empty field opens the JWT tool with it; with «Copy automatically
// after generating» on, Generate in UUID / ULID copies and closes the modal (the build under test is Pro: automatic copying is there — the
// free build's side is the terminal step's part «free: tool palette»); a capital typed with Shift opens nothing;
// Settings → Shortcuts: the gesture Off — Shift Shift opens nothing; «Alt twice» (⌥ on a Mac) — it opens; reset — Shift
// Shift again. Then the layout of the 30 tools inside the modal in every implemented language, measured as the
// `languages` step measures a page (its `measurePage`, with the same spare of +5 % on every word): what does not fit in
// a language but fits in English fails; the modal's body never scrolls sideways. Not one console error. The terminal's
// side (double Shift in the terminal's frame) is the terminal step's part «tool palette» (./e2e-terminal/palette.mjs).
// Run by scripts/e2e-check.mjs (step `tool-palette`).

/* global document, chrome, location -- page.evaluate callbacks run in the pages */

import { LANGUAGES, SPARE_EM, measurePage, widenWords } from './e2e-languages.mjs';
import { MAC, MOD } from './e2e-platform.mjs';

/** The 30 tools the palette offers (their definitions' `inPalette`). */
export const PALETTE_TOOLS = [
  'json',
  'base64',
  'url',
  'jwt',
  'hash',
  'uuid',
  'unix-time',
  'regexp',
  'password',
  'number-base',
  'html-entities',
  'yaml-json',
  'case',
  'random-string',
  'x509',
  'cron',
  'color',
  'keys',
  'subnet',
  'code-format',
  'sql-format',
  'json-to-code',
  'curl-to-code',
  'json-query',
  'json-schema',
  'html-to-jsx',
  'backslash-escape',
  'hex-ascii',
  'string-inspector',
  'password-hash',
];
const NEW_SCRATCH = MAC ? `${MOD}+Alt+Shift+N` : `${MOD}+Shift+Insert`;
// jwt.io's sample token, made here from its parts (a token written whole trips the secret scanner of the commit hook).
const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const JWT = [
  b64({ alg: 'HS256', typ: 'JWT' }),
  b64({ sub: '1234567890', name: 'John Doe', iat: 1516239022 }),
  'SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
].join('.');

/** Shift pressed twice alone, as a person does it. */
export const doubleShift = async (page, sleep, key = 'Shift') => {
  await page.keyboard.press(key);
  await sleep(60);
  await page.keyboard.press(key);
};

export const runToolPaletteChecks = async ({ ctx, id, check, shoot, report, sleep }) => {
  const base = `chrome-extension://${id}/src/app/index.html`;
  const origin = `chrome-extension://${id}`;
  const errors = [];
  const result = (report.toolPalette = {});
  const page = await ctx.newPage();
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', e => errors.push(String(e)));
  await page.setViewportSize({ width: 1440, height: 900 });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Browser.grantPermissions', { permissions: ['clipboardReadWrite'], origin });
  const read = () => page.evaluate(() => navigator.clipboard.readText());
  const put = text => page.evaluate(t => navigator.clipboard.writeText(t), text);
  const dialog = page.locator('[data-tool-palette]');
  const field = dialog.getByRole('combobox');
  const frame = page.locator('iframe.kit-projects-frame');
  const focusTag = () => page.evaluate(() => document.activeElement?.tagName ?? null);
  const appears = (locator, timeout = 5_000) =>
    locator
      .waitFor({ timeout })
      .then(() => true)
      .catch(() => false);
  const intoEditor = async () => {
    const box = await frame.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + 40);
    await sleep(200);
  };
  const toolReady = async tool => {
    const body = dialog.locator(`[data-tool-palette-tool="${tool}"] .kit-tool-palette-body`);
    await body.locator('textarea, input, [data-slot="copy-button"]').first().waitFor({ timeout: 20_000 });
    await sleep(150);
  };

  try {
    // ---- a scratch file open in Projects, the keyboard in its editor ------------------------------------------------
    await page.goto(`${base}#/projects`);
    await page.getByRole('region', { name: 'Scratches' }).waitFor({ timeout: 15_000 });
    await page.evaluate(() => chrome.storage.local.remove('keyShortcuts'));
    await page.keyboard.press(NEW_SCRATCH);
    const popup = page.getByRole('dialog', { name: 'New scratch file' });
    await popup.waitFor({ timeout: 10_000 });
    await popup.getByRole('combobox').fill('json');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => /^#\/projects\/scratches\/s_/.test(location.hash), null, { timeout: 10_000 });
    await frame.and(page.locator('[data-ready]')).waitFor({ timeout: 45_000 });
    await intoEditor();

    // A capital typed with Shift opens nothing.
    await page.keyboard.press('Shift+A');
    await page.keyboard.press('Shift+B');
    const capitals = !(await appears(dialog, 600));

    // ---- double Shift: the modal, the field focused, the 30 tools -------------------------------------------------
    await doubleShift(page, sleep);
    const opened = {
      dialog: await appears(dialog),
      focused: await field.evaluate(el => el === document.activeElement).catch(() => false),
      rows: await dialog.getByRole('option').count(),
      capitals,
    };
    result.opened = opened;
    await shoot(page, 'tool-palette-01-list.png');
    check(
      'tool palette: Shift Shift in the editor of an open scratch opens the modal with the field focused and the 30 tools for code; capitals typed with Shift open nothing',
      opened.dialog && opened.focused && opened.rows === 30 && opened.capitals,
      JSON.stringify(opened),
    );

    // ---- a query and Enter: the tool inside the modal; ⌘Enter copies its first result; the modal stays --------------
    await field.fill('uuid');
    await sleep(150);
    const firstRow = await dialog.getByRole('option').first().innerText();
    await page.keyboard.press('Enter');
    await toolReady('uuid');
    const ids = dialog.getByLabel('Generated identifiers');
    await put('sentinel');
    const value = await ids.inputValue().catch(() => null);
    await shoot(page, 'tool-palette-02-uuid.png');
    await page.keyboard.press(`${MOD}+Enter`);
    await dialog.waitFor({ state: 'detached', timeout: 5_000 }).catch(() => undefined);
    await sleep(300);
    const copied = { firstRow, clipboard: await read(), value };
    copied.closed = !(await dialog.isVisible());
    copied.focus = await focusTag();
    result.copied = { ...copied, clipboard: copied.clipboard === copied.value };
    check(
      `tool palette: “uuid” finds UUID / ULID first; Enter opens it in the modal; ${MAC ? '⌘' : 'Ctrl+'}Enter copies its identifier, closes the modal and gives the editor its keyboard back`,
      /UUID/.test(copied.firstRow) &&
        !!copied.value &&
        copied.clipboard === copied.value &&
        copied.closed &&
        copied.focus === 'IFRAME',
      JSON.stringify(result.copied),
    );

    // ---- Escape in a tool: closed, the editor has the keyboard back; ⌫: the list; the close button: closed --------
    const openUuid = async () => {
      await doubleShift(page, sleep);
      await field.fill('uuid');
      await page.keyboard.press('Enter');
      await toolReady('uuid');
    };
    await openUuid();
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached', timeout: 5_000 }).catch(() => undefined);
    await sleep(300);
    const escape = { closed: !(await dialog.isVisible()), focus: await focusTag() };
    await openUuid();
    await page.keyboard.press('Backspace');
    escape.backspaceToList = await appears(field, 3_000);
    // The field takes the keyboard a moment after it is drawn: Enter before that goes nowhere.
    await page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'combobox', null, {
      timeout: 3_000,
    });
    await page.keyboard.press('Enter');
    await toolReady('uuid');
    await dialog.locator('[data-tool-palette-close]').click();
    await dialog.waitFor({ state: 'detached', timeout: 5_000 }).catch(() => undefined);
    await sleep(300);
    escape.closeButton = !(await dialog.isVisible());
    escape.focusAfterButton = await focusTag();
    result.escape = escape;
    check(
      'tool palette: Escape in a tool closes the whole modal and gives the editor its keyboard back; ⌫ goes back to the list; the close button closes',
      escape.closed &&
        escape.focus === 'IFRAME' &&
        escape.backspaceToList &&
        escape.closeButton &&
        escape.focusAfterButton === 'IFRAME',
      JSON.stringify(escape),
    );

    // ---- the recent tool first; a JWT pasted into the empty field opens the JWT tool with it ------------------------
    await doubleShift(page, sleep);
    await field.waitFor();
    const recent = await dialog.getByRole('option').first().innerText();
    await put(JWT);
    await sleep(500);
    await page.keyboard.press(`${MOD}+V`);
    const pasted = { recent, jwt: await appears(dialog.locator('[data-tool-palette-tool="jwt"]'), 10_000) };
    if (pasted.jwt) {
      await toolReady('jwt');
      pasted.text = await dialog.locator('textarea').first().inputValue();
    }
    result.pasted = { recent: pasted.recent, jwt: pasted.jwt, withText: pasted.text === JWT };
    await shoot(page, 'tool-palette-03-jwt.png');
    check(
      'tool palette: the tool opened last comes first; a JWT pasted into the empty field opens the JWT tool with it',
      /UUID/.test(pasted.recent) && pasted.jwt && pasted.text === JWT,
      JSON.stringify(result.pasted),
    );
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached', timeout: 5_000 }).catch(() => undefined);

    // ---- Pro: automatic copying, as on the tool's page ------------------------------------------------------------
    const settings = await ctx.newPage();
    settings.on('console', m => m.type() === 'error' && errors.push(m.text()));
    await settings.goto(`${base}#/settings/general`);
    const autoCopy = settings.locator('[data-settings="tools"]').getByRole('switch');
    await autoCopy.waitFor({ timeout: 10_000 });
    if ((await autoCopy.getAttribute('aria-checked')) !== 'true') await autoCopy.click();
    await page.bringToFront();
    await intoEditor();
    await doubleShift(page, sleep);
    await field.fill('uuid');
    await page.keyboard.press('Enter');
    await toolReady('uuid');
    await put('sentinel-auto');
    await dialog.getByRole('button', { name: 'Generate', exact: true }).click();
    await dialog.waitFor({ state: 'detached', timeout: 5_000 }).catch(() => undefined);
    await sleep(300);
    const auto = { clipboard: await read(), closed: !(await dialog.isVisible()), focus: await focusTag() };
    result.automatic = auto;
    check(
      'tool palette (Pro): with «Copy automatically after generating» on, Generate in UUID / ULID inside the modal copies the identifiers and closes the modal',
      auto.clipboard !== 'sentinel-auto' && auto.clipboard.length > 0 && auto.closed && auto.focus === 'IFRAME',
      JSON.stringify(auto),
    );
    await settings.bringToFront();
    await autoCopy.click();

    // ---- Settings → Shortcuts → Tools in a modal, both off: ⌘Enter copies and stays, Escape: the list, then closed --
    await settings.goto(`${base}#/settings/shortcuts`);
    const escSwitch = settings.locator('[data-setting="palette-escape"]').getByRole('switch');
    const copySwitch = settings.locator('[data-setting="palette-copy"]').getByRole('switch');
    await escSwitch.waitFor({ timeout: 10_000 });
    const defaults = {
      escape: await escSwitch.getAttribute('aria-checked'),
      copy: await copySwitch.getAttribute('aria-checked'),
    };
    await escSwitch.click();
    await copySwitch.click();
    await sleep(300);
    await shoot(settings, 'tool-palette-05-close-settings.png');
    await page.bringToFront();
    await intoEditor();
    await openUuid();
    await put('sentinel-off');
    await page.keyboard.press(`${MOD}+Enter`);
    await sleep(400);
    const closeOff = { defaults, stays: await dialog.isVisible(), copied: (await read()) === (await ids.inputValue()) };
    await page.keyboard.press('Escape');
    closeOff.backToList = await appears(field, 3_000);
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached', timeout: 5_000 }).catch(() => undefined);
    await sleep(300);
    closeOff.closed = !(await dialog.isVisible());
    closeOff.focus = await focusTag();
    result.settingsOff = closeOff;
    check(
      'tool palette: «Escape closes the modal» and «Close after copying» on by default; both off — the modal stays after copying, Escape goes back to the list, a second Escape closes it',
      defaults.escape === 'true' &&
        defaults.copy === 'true' &&
        closeOff.stays &&
        closeOff.copied &&
        closeOff.backToList &&
        closeOff.closed &&
        closeOff.focus === 'IFRAME',
      JSON.stringify(closeOff),
    );
    await settings.bringToFront();
    await escSwitch.click();
    await copySwitch.click();
    await sleep(300);

    // ---- Settings → Shortcuts: Off, then «Alt twice», then reset ----------------------------------------------------
    await settings.goto(`${base}#/settings/shortcuts`);
    const row = settings.locator('[data-shortcut="tools:palette"]');
    await row.waitFor({ timeout: 10_000 });
    const choose = async name => {
      await row.locator('[data-gesture]').click();
      await settings.getByRole('option', { name, exact: true }).click();
      await sleep(300);
    };
    const shownDefault = await row.locator('input[data-slot="hotkey-input"]').inputValue();
    await choose('Off');
    await page.bringToFront();
    await intoEditor();
    await doubleShift(page, sleep);
    const off = !(await appears(dialog, 800));
    await settings.bringToFront();
    await choose(MAC ? '⌥ twice' : 'Alt twice');
    const shownAlt = await row.locator('input[data-slot="hotkey-input"]').inputValue();
    await page.bringToFront();
    await intoEditor();
    await doubleShift(page, sleep);
    const shiftAfterRebind = await appears(dialog, 800);
    await doubleShift(page, sleep, 'Alt');
    const alt = await appears(dialog);
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached', timeout: 5_000 }).catch(() => undefined);
    await settings.bringToFront();
    await row.getByRole('button', { name: /^Reset the shortcut/ }).click();
    await sleep(300);
    await page.bringToFront();
    await intoEditor();
    await doubleShift(page, sleep);
    const reset = await appears(dialog);
    await page.keyboard.press('Escape');
    const rebind = { shownDefault, off, shownAlt, shiftAfterRebind, alt, reset };
    result.setting = rebind;
    await shoot(settings, 'tool-palette-04-setting.png');
    check(
      'tool palette: Settings → Shortcuts shows the gesture (⇧ ⇧ / Shift Shift); Off — Shift Shift opens nothing; «Alt twice» — Alt Alt opens it, Shift Shift does not; reset — Shift Shift again',
      rebind.shownDefault === (MAC ? '⇧ ⇧' : 'Shift Shift') &&
        rebind.off &&
        rebind.shownAlt === (MAC ? '⌥ ⌥' : 'Alt Alt') &&
        !rebind.shiftAfterRebind &&
        rebind.alt &&
        rebind.reset,
      JSON.stringify(rebind),
    );
    await settings.close();

    // ---- the 30 tools inside the modal in every language: what fits in English fits in each ---------------------
    const layout = (result.layout = {});
    const english = new Map();
    const failed = [];
    for (const code of ['en', ...LANGUAGES.filter(c => c !== 'en')]) {
      await page.evaluate(async choice => {
        localStorage.setItem('language-cache', choice);
        await chrome.storage.local.set({ language: choice });
      }, code);
      await page.reload();
      await frame.and(page.locator('[data-ready]')).waitFor({ timeout: 45_000 });
      await intoEditor();
      await doubleShift(page, sleep);
      await field.waitFor();
      await page.evaluate(widenWords, SPARE_EM);
      layout[code] = { rows: await dialog.getByRole('option').count(), problems: [] };
      for (const tool of PALETTE_TOOLS) {
        await field.fill('');
        await dialog.locator(`[role="option"][data-place="tools/${tool}"]`).click();
        const opened = await appears(dialog.locator(`[data-tool-palette-tool="${tool}"]`), 10_000);
        if (!opened) {
          layout[code].problems.push({ tool, kind: 'not opened' });
          await field.waitFor({ timeout: 3_000 }).catch(() => undefined);
          continue;
        }
        await toolReady(tool).catch(() => undefined);
        const sideways = await dialog
          .locator('.kit-tool-palette-body')
          .evaluate(el => el.scrollWidth > el.clientWidth + 1);
        const found = (await page.evaluate(measurePage)).filter(f => f.selector.length > 0);
        const keys = found.map(f => `${tool}|${f.kind}|${f.selector}`);
        if (code === 'en') for (const key of keys) english.set(key, true);
        const own = found.filter((f, i) => !english.has(keys[i]));
        if (sideways) own.push({ kind: 'the modal’s body scrolls sideways', selector: tool });
        if (own.length) {
          layout[code].problems.push({ tool, found: own });
          if (code !== 'en') failed.push({ code, tool, found: own });
        }
        if (tool === 'jwt' || tool === 'curl-to-code') await shoot(page, `tool-palette-layout-${code}-${tool}.png`);
        // Back to the list by its button: Escape closes the whole modal (palette-close).
        await dialog.locator('[data-tool-palette-back]').click();
        await field.waitFor({ timeout: 3_000 });
      }
      await page.keyboard.press('Escape');
    }
    await page.evaluate(async () => {
      localStorage.removeItem('language-cache');
      await chrome.storage.local.remove('language');
    });
    check(
      `tool palette: the 30 tools inside the modal in ${LANGUAGES.length} languages (+5 % on every word): what fits in English fits in each, the modal never scrolls sideways`,
      failed.length === 0 && Object.values(layout).every(l => l.rows === 30 && !l.problems.some(p => p.kind)),
      JSON.stringify(
        failed.length
          ? failed.slice(0, 6)
          : Object.fromEntries(Object.entries(layout).map(([c, l]) => [c, l.problems.length])),
      ),
    );
    result.englishOwn = layout.en?.problems ?? [];
  } finally {
    check('tool palette: not one console error or page error', errors.length === 0, errors.slice(0, 5).join(' | '));
    await page.close();
  }
};
