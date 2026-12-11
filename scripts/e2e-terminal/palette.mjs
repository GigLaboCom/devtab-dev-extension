// The tool palette over the Terminal section (docs: specs/tool-palette/00-concept.md), run by ./section.mjs in its
// browser with the scripted companion (parts «tool palette» and «free: tool palette»). Shift pressed twice with the
// keyboard in the terminal's pane opens the modal with the tools for code over the section — the terminal page hands
// the gesture up (extension/src/terminal/keyboard.ts) — and the program gets nothing of it; «hash» and Enter open Hash
// in the modal; Escape in it closes the whole modal and the pane has the keyboard back; with «Escape closes the modal»
// off (the shell's settings, palette-close) Escape goes back to the list first. In the free build the modal opens too (it
// is free) and Generate in UUID / ULID copies nothing even with «Copy automatically after generating» stored on —
// automatic copying is Pro's (D24) — while ⌘Enter / Ctrl+Enter copies and closes the modal, the pane has the keyboard
// back. Screenshots: terminal-palette-*.png.

/* global document, chrome -- page.evaluate callbacks run in the pages */

const STEP_TIMEOUT_MS = 10_000;

const doubleShift = async (page, sleep) => {
  await page.keyboard.press('Shift');
  await sleep(60);
  await page.keyboard.press('Shift');
};

const prepare = async ({ check, sleep, open, frameOf, pageFrame, reach, moduleReady }, extension, name) => {
  const page = await open(extension);
  const seen = await reach(page, 'allow');
  const ready = seen.reached && (await moduleReady(page));
  if (!ready) {
    check(`${name}: the section allowed, the module ready`, false);
    await page.close();
    return null;
  }
  const canvas = frameOf(page).locator('canvas');
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: Math.round(box.width / 2), y: Math.round(box.height * 0.6) } });
  await sleep(200);
  const focusedPane = () =>
    pageFrame(page).evaluate(() => document.activeElement === document.querySelector('body > canvas'));
  return { page, focusedPane };
};

const appears = (locator, timeout = STEP_TIMEOUT_MS) =>
  locator
    .waitFor({ timeout })
    .then(() => true)
    .catch(() => false);

export const runPaletteChecks = async deps => {
  const { check, shoot, report, sleep, freshMode, logOf } = deps;
  const result = (report.terminalPalette = {});
  await freshMode({ terminal: 'allow' });
  const ready = await prepare(deps, deps.id ?? undefined, 'terminal palette');
  if (!ready) return;
  const { page, focusedPane } = ready;
  try {
    const dialog = page.locator('[data-tool-palette]');
    const inputsBefore = logOf().length;
    await doubleShift(page, sleep);
    const opened = await appears(dialog);
    const rows = opened ? await dialog.getByRole('option').count() : 0;
    await shoot(page, 'terminal-palette-01-list.png');
    await dialog.getByRole('combobox').fill('hash');
    await page.keyboard.press('Enter');
    const hash = await appears(dialog.locator('[data-tool-palette-tool="hash"]'));
    await shoot(page, 'terminal-palette-02-hash.png');
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached', timeout: 5_000 }).catch(() => undefined);
    await sleep(300);
    const back = await page.evaluate(() => document.activeElement?.tagName ?? null);
    const pane = await focusedPane();
    // What the companion got meanwhile: no input of the gesture (a modifier alone is never the program's).
    const inputs = logOf()
      .slice(inputsBefore)
      .filter(r => r.event === 'in' && r.method === 'terminal.input').length;
    Object.assign(result, { opened, rows, hash, back, pane, inputs });
    check(
      'terminal palette: Shift Shift in the pane opens the tool palette over the section (30 tools), «hash» + Enter opens Hash in it; Escape closes the whole modal and the pane has the keyboard back; the program got nothing',
      opened && rows === 30 && hash && back === 'IFRAME' && pane && inputs === 0,
      JSON.stringify(result),
    );

    // «Escape closes the modal» off, in the shell's settings (read live): Escape in a tool goes back to the list.
    const setEscape = on =>
      page.evaluate(async value => {
        const stored = (await chrome.storage.local.get('shellSettings')).shellSettings ?? { version: 1, open: {} };
        const next = { ...stored };
        if (value) delete next.paletteEscCloses;
        else next.paletteEscCloses = false;
        await chrome.storage.local.set({ shellSettings: next });
      }, on);
    await setEscape(false);
    await sleep(300);
    await doubleShift(page, sleep);
    await dialog.getByRole('combobox').fill('hash');
    await page.keyboard.press('Enter');
    await appears(dialog.locator('[data-tool-palette-tool="hash"]'));
    await page.keyboard.press('Escape');
    const toList = await appears(dialog.getByRole('combobox'), 3_000);
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached', timeout: 5_000 }).catch(() => undefined);
    await sleep(300);
    const offBack = { toList, closed: !(await dialog.isVisible()), pane: await focusedPane() };
    await setEscape(true);
    result.escapeOff = offBack;
    check(
      'terminal palette: with «Escape closes the modal» off, Escape in a tool goes back to the list and a second one closes it, the pane has the keyboard back',
      offBack.toList && offBack.closed && offBack.pane,
      JSON.stringify(offBack),
    );
  } finally {
    await page.close();
  }
};

export const runFreePaletteChecks = async (deps, freeId) => {
  const { check, shoot, report, sleep, freshMode, local } = deps;
  const result = (report.terminalPaletteFree = {});
  await freshMode({ terminal: 'allow' });
  // «Copy automatically after generating» stored on: the free build has no automatic copying, whatever it says.
  await local(freeId, () =>
    chrome.storage.local.set({ toolSettings: { v: 1, all: { autoCopy: true }, tools: { uuid: { autoCopy: true } } } }),
  );
  const ready = await prepare(deps, freeId, 'terminal palette (free)');
  if (!ready) return;
  const { page } = ready;
  try {
    // A clipboard of the page's own (the person's is never read or written); the settings' step has left its recording
    // one in every page of this browser, which keeps nothing.
    await page.evaluate(() => {
      let kept = '';
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { readText: () => Promise.resolve(kept), writeText: text => Promise.resolve(void (kept = text)) },
      });
    });
    const put = text => page.evaluate(t => navigator.clipboard.writeText(t), text);
    const read = () => page.evaluate(() => navigator.clipboard.readText());
    const dialog = page.locator('[data-tool-palette]');
    await doubleShift(page, sleep);
    const opened = await appears(dialog);
    await dialog.getByRole('combobox').fill('uuid');
    await page.keyboard.press('Enter');
    const ids = dialog.getByLabel('Generated identifiers');
    await ids.waitFor({ timeout: 20_000 });
    await put('sentinel-free');
    await dialog.getByRole('button', { name: 'Generate', exact: true }).click();
    await sleep(500);
    const afterGenerate = await read();
    const value = await ids.inputValue();
    const stillOpen = await dialog.isVisible();
    await shoot(page, 'terminal-palette-03-free.png');
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+Enter' : 'Control+Enter');
    await dialog.waitFor({ state: 'detached', timeout: 5_000 }).catch(() => undefined);
    await sleep(300);
    const afterCopy = await read();
    Object.assign(result, {
      opened,
      generateCopied: afterGenerate !== 'sentinel-free',
      stillOpen,
      copyCopied: afterCopy === value,
      closed: !(await dialog.isVisible()),
      pane: await ready.focusedPane(),
    });
    check(
      'terminal palette (free): the modal opens (it is free); Generate in UUID / ULID copies nothing though the setting is stored on — automatic copying is Pro’s — and the modal stays; ⌘Enter / Ctrl+Enter copies, closes the modal and gives the pane the keyboard back',
      opened &&
        afterGenerate === 'sentinel-free' &&
        stillOpen &&
        afterCopy === value &&
        value.length > 0 &&
        result.closed &&
        result.pane,
      JSON.stringify(result),
    );
  } finally {
    await local(freeId, () => chrome.storage.local.remove('toolSettings'));
    await page.close();
  }
};
