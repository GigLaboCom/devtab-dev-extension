// Navigation by name (D64) in «Projects» with a companion, in the built extension against the fake host
// (./fake-host.mjs, the scripted companion of ./companion.mjs, its index set by the check), run by
// scripts/e2e-projects.mjs: ⌘-click on a name (the editor underlines it while ⌘ is held) and the key «Go to
// declaration» ask `symbols.find` with the exact name; one declaration opens its file at its name, several make a list
// (arrows, Enter; Escape closes it), none is a quiet line, and a server still building its index says so — and once it
// says it is built (`symbols.changed`) the name is asked again and followed; «Back» returns where the name stood; «File
// structure» lists the open file (`symbols.outline`) and puts the caret where it is chosen; a companion without the
// methods asks nothing and says so in one line. The keys are the defaults of the system the check runs on, as the
// product's: ⌘-click, ⌘B, ⌥⌘[, ⌘F12 and the text's end ⌘↓ on a Mac; Ctrl-click, Ctrl+B, Ctrl+F12 and Ctrl+End on
// Windows and Linux, where «Back» has no default key (src/shortcuts/actions.ts) and is run from the palette.

/* global document, location -- page.evaluate callbacks run in the page */

const MAC = process.platform === 'darwin';
/** The text's end in the editor: ⌘↓ on a Mac, Ctrl+End elsewhere (gpui-kit's bindings, crates/review-wasm). */
const TEXT_END = MAC ? 'Meta+ArrowDown' : 'Control+End';

const PROJECT = 'p_abcdefgh23';
const FILE = 'src/nav.txt';
// A name as long as a line is wide: a press anywhere on the first line lands on it.
const LONG = `followThisName${'ToItsDeclaration'.repeat(9)}`;
const TEXT = `${LONG}\nseveral\nnowhere\nlater\nsectionOne\nsectionTwo\n`;
const at = (line, col, length) => ({ start: { line, col }, end: { line, col: col + length } });
const INDEX = [
  { name: LONG, kind: 'function', path: 'docs/readme.md', range: at(0, 2, LONG.length) },
  { name: 'several', kind: 'function', path: 'crlf.txt', range: at(1, 0, 7) },
  { name: 'several', kind: 'method', container: 'Notes', path: 'src/new.txt', range: at(0, 2, 7) },
  { name: 'later', kind: 'variable', path: 'src/app.txt', range: at(0, 5, 5) },
  { name: 'sectionOne', kind: 'module', path: FILE, range: at(4, 0, 10) },
  { name: 'sectionTwo', kind: 'module', path: FILE, range: at(5, 0, 10) },
];

export const runCompanionNavigation = async ({ page, check, shoot, sleep, command, logOf, setMode, waitState }) => {
  const frame = page.locator('iframe.kit-projects-frame');
  const finds = from =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.type === 'call' && r.method?.startsWith('symbols.'));
  const go = async hash => {
    await page.evaluate(h => (location.hash = h), hash);
    await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
    await waitState(page, 'ready');
  };
  const navigated = () => frame.evaluate(el => el.dataset.navigated ?? null);
  /** Waits until the latest jump went elsewhere than `before` (only against a hang). */
  const jumped = before =>
    page.waitForFunction(
      b => (document.querySelector('iframe.kit-projects-frame')?.dataset.navigated ?? null) !== b,
      before,
      { timeout: 15_000, polling: 20 },
    );
  const pathShown = () => page.locator('.kit-projects-editor-path').innerText();
  const note = async () =>
    (await page.locator('.kit-projects-editor-bar .kit-projects-note').count())
      ? await page.locator('.kit-projects-editor-bar .kit-projects-note').first().innerText()
      : null;
  const waitNote = text =>
    page
      .locator('.kit-projects-editor-bar .kit-projects-note', { hasText: text })
      .waitFor({ timeout: 15_000 })
      .then(
        () => true,
        () => false,
      );
  const openFile = async () => {
    await go(`#/projects/${PROJECT}/${encodeURIComponent(FILE)}`);
    await frame.and(page.locator('[data-ready]')).waitFor({ timeout: 45_000 });
    await page.waitForFunction(f => document.querySelector('.kit-projects-editor-path')?.textContent === f, FILE, {
      timeout: 15_000,
    });
    // The text is drawn on the canvas's next frames.
    await sleep(300);
  };
  /**
   * The caret at the start of a line of the file (0-based), the keyboard in the editor: from the text's end, up —
   * the long first line may wrap, so the caret never walks down through it.
   */
  const caretAt = async line => {
    const box = await frame.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + 20);
    await page.keyboard.press(TEXT_END);
    const last = TEXT.split('\n').length - 1;
    for (let i = last; i > line; i--) await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Home');
  };

  // A fresh companion with the methods, the file and the index the checks use.
  setMode({ mode: 'normal' });
  command({ exit: true });
  await page.waitForFunction(
    () => document.querySelector('.kit-projects')?.getAttribute('data-connection') === 'reconnecting',
    null,
    { timeout: 10_000 },
  );
  await waitState(page, 'ready');
  command({ addFile: { project: PROJECT, path: FILE, text: TEXT } });
  command({ symbols: INDEX });
  await sleep(300);
  await openFile();

  // ---- one declaration, by ⌘-click: the name is underlined while ⌘ is held over it; the click opens its file ------------
  let mark = logOf().length;
  let before = await navigated();
  const box = await frame.boundingBox();
  const onName = { x: box.x + box.width / 2, y: box.y + 20 };
  await page.mouse.click(onName.x, onName.y + 40);
  await page.keyboard.down('ControlOrMeta');
  await page.mouse.move(onName.x - 10, onName.y);
  await page.mouse.move(onName.x, onName.y);
  await sleep(300);
  await shoot(page, 'projects-navigation-underline-light.png');
  await page.mouse.click(onName.x, onName.y);
  await page.keyboard.up('ControlOrMeta');
  await jumped(before);
  const one = { asked: finds(mark).map(r => r.params), navigated: await navigated(), path: await pathShown() };
  check(
    'projects: navigation — ⌘-click on a name asks `symbols.find` with the exact name; its one declaration opens at its name',
    one.asked.length === 1 &&
      one.asked[0]?.name === LONG &&
      one.asked[0]?.project === PROJECT &&
      one.asked[0]?.exact === undefined &&
      one.navigated === 'docs/readme.md:0:2' &&
      one.path === 'docs/readme.md',
    JSON.stringify({ ...one, asked: one.asked.map(p => ({ ...p, name: p.name?.slice(0, 20) })) }),
  );

  // ---- back: ⌥⌘[ returns where the name stood ---------------------------------------------------------------------
  before = await navigated();
  await page.waitForFunction(() => document.querySelector('iframe.kit-projects-frame')?.dataset.back === '1', null, {
    timeout: 10_000,
  });
  await sleep(300);
  const editorBox = await frame.boundingBox();
  await page.mouse.click(editorBox.x + editorBox.width / 2, editorBox.y + 20);
  if (MAC) await page.keyboard.press('Alt+Meta+BracketLeft');
  else {
    // No default key for «Back to where I was» on Windows and Linux: the palette runs it there.
    await page.keyboard.press('Control+K');
    const palette = page
      .getByRole('dialog')
      .filter({ has: page.getByRole('combobox', { name: 'Find a tool or section' }) });
    await palette.getByRole('combobox').fill('Back to where I was');
    await palette
      .getByRole('option', { name: /Back to where I was/ })
      .first()
      .waitFor({ timeout: 10_000 });
    await page.keyboard.press('Enter');
  }
  await jumped(before);
  const back = { navigated: await navigated(), path: await pathShown() };
  check(
    `projects: navigation — «Back» (${MAC ? '⌥⌘[' : 'from the palette'}) returns to the file and the place the name stood`,
    back.navigated === `${FILE}:0:0` && back.path === FILE,
    JSON.stringify(back),
  );

  // ---- several: ⌘B on «several» → a list with the container, the file and the line; ↓ Enter opens the second ----------
  await openFile();
  await caretAt(1);
  mark = logOf().length;
  await page.keyboard.press('ControlOrMeta+KeyB');
  const list = page.locator('[data-navigation="declarations"] [role="option"]');
  await list.first().waitFor({ timeout: 15_000 });
  const rows = await list.allInnerTexts();
  await shoot(page, 'projects-navigation-list-light.png');
  before = await navigated();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await jumped(before);
  const several = {
    asked: finds(mark).map(r => r.params?.name),
    rows: rows.map(r => r.replace(/\s+/g, ' ')),
    navigated: await navigated(),
  };
  check(
    'projects: navigation — the key (⌘B) on a name with several declarations lists them (kind, container, file:line); ↓ Enter opens the second',
    several.asked.join() === 'several' &&
      several.rows.length === 2 &&
      several.rows[0].includes('function · crlf.txt:2') &&
      several.rows[1].includes('method · Notes · src/new.txt:1') &&
      several.navigated === 'src/new.txt:0:2',
    JSON.stringify(several),
  );

  // ---- Escape closes the list, nothing opens --------------------------------------------------------------------------
  await openFile();
  await caretAt(1);
  await page.keyboard.press('ControlOrMeta+KeyB');
  await list.first().waitFor({ timeout: 15_000 });
  before = await navigated();
  await page.keyboard.press('Escape');
  await page.locator('[data-navigation="declarations"]').waitFor({ state: 'detached', timeout: 10_000 });
  await sleep(300);
  const escaped = { navigated: await navigated(), path: await pathShown() };
  check(
    'projects: navigation — Escape closes the list of declarations and nothing opens',
    escaped.navigated === before && escaped.path === FILE,
    JSON.stringify(escaped),
  );

  // ---- none: a quiet line, no window -------------------------------------------------------------------------------
  await caretAt(2);
  mark = logOf().length;
  await page.keyboard.press('ControlOrMeta+KeyB');
  const notFound = await waitNote('No declaration of nowhere in the project');
  const none = {
    notFound,
    asked: finds(mark).map(r => r.params?.name),
    list: await page.locator('[data-navigation]').count(),
    error: await page.locator('.kit-projects-note[data-tone="error"]').count(),
  };
  check(
    'projects: navigation — a name the index does not know: a quiet line «no declaration», no window, no error',
    none.notFound && none.asked.join() === 'nowhere' && none.list === 0 && none.error === 0,
    JSON.stringify({ ...none, note: await note() }),
  );

  // ---- the index is still being built: said as such; once built (`symbols.changed`) the name is asked again ------------
  command({ indexing: true });
  await sleep(300);
  await caretAt(3);
  mark = logOf().length;
  before = await navigated();
  await page.keyboard.press('ControlOrMeta+KeyB');
  const building = await waitNote('still being built');
  const whileBuilding = finds(mark).map(r => r.params?.name);
  command({ indexing: false });
  await jumped(before);
  const indexing = {
    building,
    whileBuilding,
    asked: finds(mark).map(r => r.params?.name),
    navigated: await navigated(),
  };
  check(
    'projects: navigation — while the index is built the line says so (not «not found»); once `symbols.changed` says it is built, the name is asked again and followed',
    indexing.building &&
      indexing.whileBuilding.join() === 'later' &&
      indexing.asked.join() === 'later,later' &&
      indexing.navigated === 'src/app.txt:0:5',
    JSON.stringify(indexing),
  );

  // ---- the file's structure: ⌘F12 lists it; ↓ Enter puts the caret at the second ----------------------------------------
  await openFile();
  await caretAt(0);
  mark = logOf().length;
  await page.keyboard.press('ControlOrMeta+F12');
  const structure = page.locator('[data-navigation="structure"] [role="option"]');
  await structure.first().waitFor({ timeout: 15_000 });
  const outlineRows = await structure.evaluateAll(els => els.map(e => e.dataset.symbol));
  await shoot(page, 'projects-navigation-structure-light.png');
  before = await navigated();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await jumped(before);
  const outline = {
    asked: finds(mark).map(r => [r.method, r.params?.path]),
    rows: outlineRows,
    navigated: await navigated(),
  };
  check(
    'projects: navigation — «File structure» (⌘F12) asks `symbols.outline` for the open file and lists it; ↓ Enter puts the caret at the second',
    outline.asked.length === 1 &&
      outline.asked[0][0] === 'symbols.outline' &&
      outline.asked[0][1] === FILE &&
      outline.rows.join() === 'sectionOne,sectionTwo' &&
      outline.navigated === `${FILE}:5:0`,
    JSON.stringify(outline),
  );

  // ---- a companion without the methods: no question, one line ---------------------------------------------------------
  setMode({ mode: 'normal', symbols: false });
  command({ exit: true });
  await page.waitForFunction(
    () => document.querySelector('.kit-projects')?.getAttribute('data-connection') === 'reconnecting',
    null,
    { timeout: 10_000 },
  );
  await waitState(page, 'ready');
  command({ addFile: { project: PROJECT, path: FILE, text: TEXT } });
  await sleep(300);
  await openFile();
  await caretAt(1);
  mark = logOf().length;
  await page.keyboard.press('ControlOrMeta+KeyB');
  const said = await waitNote('needs a companion with the project’s index');
  const old = { said, asked: finds(mark).length };
  check(
    'projects: navigation — a companion without `symbols.*`: the key asks nothing and says so in one line',
    old.said && old.asked === 0,
    JSON.stringify({ ...old, note: await note() }),
  );
  setMode({ mode: 'normal' });
};
