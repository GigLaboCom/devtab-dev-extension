// Switching between projects (docs: specs/project-switching.md), in the built extension against the fake host (the
// scripted companion with its terminal allowed), run by scripts/e2e-projects.mjs after the project's terminal panel.
// In the project `repo`: a file opened and its caret moved, a folder open in the tree, a file chosen in Commit and one
// of its boxes unchecked, «Find in messages» filled in the Git log, two tiles in the bottom panel. Then the other
// project through the switcher in the bar, and back through it: everything as it was. A reload and the project opened
// with no file in its address: the file (at its caret), the folder and the tiles come back from chrome.storage.local,
// whose record holds only the file, the recent files' places and the folders — the Commit choice and the log's filter
// were the page's alone. A new Chrome tab: the same. The project's terminal in a tab, the tab closed, a new tab: without
// Pro the layout comes back with a new shell (the old session ended), with Pro the same session (attached again).
// Screenshots: switching-*.png.

/* global document, location, chrome -- page.evaluate callbacks run in the pages */

const PROJECT = 'p_abcdefgh23';
const OTHER = 'p_hostile001';
const FILE = 'src/app.txt';

export const runProjectSwitching = async ({ ctx, base, page, check, shoot, sleep, logOf, waitState }) => {
  const calls = (from, method) =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.type === 'call' && r.method === method);
  const ready = async p => {
    await p.locator('.kit-projects').waitFor({ timeout: 15_000 });
    await waitState(p, 'ready');
  };
  const go = async (p, hash) => {
    await p.evaluate(h => (location.hash = h), hash);
    await ready(p);
  };
  const switchOf = (p, name) =>
    p
      .locator('.kit-projects-switches')
      .getByRole('button', { name, exact: typeof name === 'string' })
      .and(p.locator('[aria-pressed]'));
  const pressed = async (p, name) => (await switchOf(p, name).getAttribute('aria-pressed')) === 'true';
  const show = async (p, name) => {
    if (!(await pressed(p, name))) await switchOf(p, name).click();
  };
  const tree = p => p.getByRole('tree', { name: 'Files' });
  const folderOpen = p =>
    tree(p)
      .locator('[data-path="src"]')
      .evaluate(b => b.closest('li')?.getAttribute('aria-expanded') === 'true');
  const tileViews = p =>
    p.evaluate(() => [...document.querySelectorAll('.kit-projects-tile')].map(t => t.getAttribute('data-view')));
  const hashOf = p => p.evaluate(() => location.hash);
  const waitHash = async (p, wanted) => {
    for (let i = 0; i < 60 && (await hashOf(p)) !== wanted; i++) await sleep(250);
    return hashOf(p);
  };
  const commit = p => p.getByRole('region', { name: 'Commit' });
  const boxes = p =>
    commit(p)
      .getByRole('checkbox')
      .evaluateAll(list =>
        list.map(b => `${b.getAttribute('aria-label')}=${b.getAttribute('aria-checked') ?? b.checked}`),
      );
  const logField = p => p.getByRole('region', { name: 'Git log' }).getByRole('searchbox', { name: 'Find in messages' });
  const stored = p =>
    p.evaluate(
      async id => (await chrome.storage.local.get(`projects.state.${id}`))[`projects.state.${id}`] ?? null,
      PROJECT,
    );
  const forget = p =>
    p.evaluate(async id => {
      await chrome.storage.local.remove([`projects.state.${id}`, `projects.tiles.${id}`]);
      localStorage.removeItem(`projects-tiles-cache.${id}`);
    }, PROJECT);
  const atFile = `#/projects/${PROJECT}/${encodeURIComponent(FILE)}`;

  await go(page, `#/projects/${PROJECT}`);
  await forget(page);
  await page.reload();
  await ready(page);
  await show(page, 'Files');

  // ---- the project as it is left ---------------------------------------------------------------------------------------
  await tree(page).locator('[data-path="src"]').waitFor({ timeout: 10_000 });
  if (!(await folderOpen(page))) await tree(page).locator('[data-path="src"]').click();
  await tree(page).locator(`[data-path="${FILE}"]`).click();
  await waitHash(page, atFile);
  const editor = page.frameLocator('iframe.kit-projects-frame').first();
  await sleep(800);
  try {
    await editor.locator('body').click({ position: { x: 200, y: 20 }, timeout: 5_000 });
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
  } catch {
    // No editor frame found by these names: the caret stays where the file opened.
  }
  await show(page, /^Commit/);
  await commit(page).locator('.kit-projects-change').first().waitFor({ timeout: 10_000 });
  await commit(page)
    .getByRole('button', { name: /^src\/app\.txt/ })
    .click();
  await commit(page).getByRole('group', { name: 'Chunks of src/app.txt' }).waitFor({ timeout: 10_000 });
  await commit(page).getByRole('checkbox').first().click();
  const boxesLeft = await boxes(page);
  await show(page, 'Git log');
  await logField(page).fill('c0');
  await logField(page).press('Enter');
  if ((await page.locator('.kit-projects-tile').count()) < 2) {
    await page.getByRole('button', { name: 'Split right', exact: true }).click();
    await page.locator('.kit-projects-tile').nth(1).waitFor({ timeout: 10_000 });
  }
  const tilesLeft = await tileViews(page);
  await sleep(600);
  await shoot(page, 'switching-01-project-left.png');

  // ---- the other project through the switcher, and back -------------------------------------------------------------
  const trigger = page.locator('[data-project-switcher]');
  await trigger.click();
  const popup = page.locator('[data-switcher-popup]');
  await popup.waitFor({ timeout: 5_000 });
  await sleep(400);
  await shoot(page, 'switching-02-switcher.png');
  const names = await popup.getByRole('option').allInnerTexts();
  await popup.getByRole('option').nth(1).click();
  // The other project may open at a file of its own (its memory from the steps before): its id is what counts.
  for (let i = 0; i < 60 && !(await hashOf(page)).startsWith(`#/projects/${OTHER}`); i++) await sleep(250);
  await ready(page);
  // The side panel's view is one for every project (D35): Files, to see the other project's tree.
  await show(page, 'Files');
  await tree(page).waitFor({ timeout: 10_000 });
  await sleep(400);
  await shoot(page, 'switching-03-other-project.png');
  check(
    'project switching: the switcher lists the current project first, then the others; a row opens that project',
    names.length >= 2 && names[0].includes('repo') && (await hashOf(page)).startsWith(`#/projects/${OTHER}`),
    names.map(n => n.split('\n')[0]).join(' | '),
  );

  await page.locator('[data-project-switcher]').click();
  await popup.waitFor({ timeout: 5_000 });
  const recentNames = await popup.getByRole('option').allInnerTexts();
  await popup.getByRole('option').filter({ hasText: 'repo' }).first().click();
  const backHash = await waitHash(page, atFile);
  await ready(page);
  await tree(page).locator('[data-path="src"]').waitFor({ timeout: 10_000 });
  const folderBack = await folderOpen(page);
  await show(page, /^Commit/);
  await commit(page).getByRole('group', { name: 'Chunks of src/app.txt' }).waitFor({ timeout: 10_000 });
  const boxesBack = await boxes(page);
  await show(page, 'Git log');
  const filterBack = await logField(page).inputValue();
  const tilesBack = await tileViews(page);
  await sleep(600);
  await shoot(page, 'switching-04-project-back.png');
  check(
    'project switching: back through the switcher — the file, the open folder, the Commit choice and boxes, the log’s filter and the tiles as they were left',
    recentNames[1]?.includes('repo') &&
      backHash === atFile &&
      folderBack &&
      JSON.stringify(boxesBack) === JSON.stringify(boxesLeft) &&
      filterBack === 'c0' &&
      tilesBack.join() === tilesLeft.join(),
    `${backHash}; boxes ${boxesBack.join(',')} / ${boxesLeft.join(',')}; filter «${filterBack}»; tiles ${tilesBack.join()} / ${tilesLeft.join()}`,
  );

  // ---- a reload, the project with no file in its address ------------------------------------------------------------
  await go(page, `#/projects/${OTHER}`);
  await page.reload();
  await ready(page);
  await go(page, `#/projects/${PROJECT}`);
  const reloadHash = await waitHash(page, atFile);
  await show(page, 'Files');
  await tree(page).locator('[data-path="src"]').waitFor({ timeout: 10_000 });
  const record = await stored(page);
  const tilesReload = await tileViews(page);
  await show(page, 'Git log');
  const filterReload = await logField(page).inputValue();
  await shoot(page, 'switching-05-after-reload.png');
  check(
    'project switching: after a reload the project opens at its file with its folder and tiles; the stored record has only the file, the recent files’ places and the folders',
    reloadHash === atFile &&
      (await folderOpen(page)) &&
      tilesReload.join() === tilesLeft.join() &&
      filterReload === '' &&
      record !== null &&
      Object.keys(record).sort().join() === 'expanded,file,recent,version' &&
      !JSON.stringify(record).includes('c0'),
    `${reloadHash}; tiles ${tilesReload.join()}; record ${JSON.stringify(record)}`,
  );
  const caret = record?.recent?.find(r => r.path === FILE);
  check(
    'project switching: the caret the file was left with is kept with the recent files (a line and a column, no text)',
    caret !== undefined && caret.line >= 1 && Object.keys(caret).sort().join() === 'column,line,path',
    JSON.stringify(caret ?? null),
  );

  // ---- a new Chrome tab ------------------------------------------------------------------------------------------------
  const second = await ctx.newPage();
  await second.goto(`${base}#/projects/${PROJECT}`);
  await ready(second);
  const newTabHash = await waitHash(second, atFile);
  await show(second, 'Files');
  await tree(second).locator('[data-path="src"]').waitFor({ timeout: 10_000 });
  check(
    'project switching: a new tab opens the project at its file, its folder open',
    newTabHash === atFile && (await folderOpen(second)),
    `${newTabHash}; caret ${JSON.stringify(caret ?? null)}`,
  );

  // ---- the project's terminal in a tab that closes --------------------------------------------------------------------
  const before = logOf().length;
  await show(second, 'Terminal');
  const frame = second.locator('iframe.kit-projects-terminal-frame');
  await frame.waitFor({ timeout: 15_000 });
  let opened = [];
  for (let i = 0; i < 60 && opened.length === 0; i++) {
    await sleep(250);
    opened = calls(before, 'terminal.open');
  }
  await sleep(1_500);
  // The sessions the second tab shows: the one it opened, attached.
  const shells = new Set(calls(before, 'terminal.attach').map(c => c.params?.session));
  await second.close();
  await sleep(500);
  // The terminal tile is the project's now (the second tab showed it): the new tab's panel opens with the page.
  const thirdFrom = logOf().length;
  const third = await ctx.newPage();
  await third.goto(`${base}#/projects/${PROJECT}`);
  await ready(third);
  await show(third, 'Terminal');
  const thirdFrame = third.frameLocator('iframe.kit-projects-terminal-frame');
  let line = null;
  for (let i = 0; i < 60 && line === null; i++) {
    await sleep(250);
    if ((await thirdFrame.locator('[data-terminal-line="reshaped"]').count()) > 0) line = 'reshaped';
    else if ((await thirdFrame.locator('[data-terminal-line="restored"]').count()) > 0) line = 'restored';
  }
  await sleep(800);
  await shoot(third, 'switching-06-closed-tab-terminal.png');
  const ended = calls(thirdFrom, 'terminal.end').length;
  const newShells = calls(thirdFrom, 'terminal.open').length;
  const attached = calls(thirdFrom, 'terminal.attach').map(c => c.params?.session);
  check(
    line === 'restored'
      ? 'project switching (Pro): a closed tab’s project terminal — the same session attached again, «Restored…»'
      : 'project switching (Free): a closed tab’s project terminal — its layout back with a new shell, the old session ended, the Pro line',
    line === 'restored'
      ? attached.some(s => shells.has(s)) && newShells === 0
      : line === 'reshaped' && ended >= 1 && newShells >= 1,
    `line ${line}; opened before ${opened.length}; end ${ended}, open ${newShells}, attach ${attached.length}`,
  );
  await third.close();

  // ---- left as found -----------------------------------------------------------------------------------------------
  await forget(page);
  await go(page, '#/projects');
};
