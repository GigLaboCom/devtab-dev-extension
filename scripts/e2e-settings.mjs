// Settings as tabs by area with a search (extension/src/app/settings/catalog.ts), in the built extension: every tab by
// its address (`#/settings/<area>`), real tabs driven by the keyboard (arrows, Home, End) with the address following in
// place, the tab chosen last opened again by `#/settings`, the page's search (a match from another tab, Enter opening it
// scrolled to and marked, no match in one sentence, Escape), the finder — the palette (⌘K / Ctrl+K) and the start
// page's field — opening a setting the same way, a deep link to a setting, an old link (History's «Settings»), «Code
// navigation» (D64: By name by default, Off kept across a reload), «Code completion» (D66: Words and project names by
// default, Off kept across a reload), and a narrow window where the tabs scroll sideways
// and the page does not. Screenshots of every tab and of the search, light and dark, wide and narrow
// (`settings-<area>-<scheme>-<width>.png`, `settings-search-<scheme>-<width>.png`). Run by scripts/e2e-shell.mjs (the
// `shell` step). The companion's tab against the scripted companion: scripts/e2e-projects/settings.mjs.

/* global document, window, history, location, chrome, Node -- page.evaluate callbacks run in the pages */

import { themeMode } from './e2e-theme.mjs';

const WIDE = { width: 1440, height: 900 };
const NARROW = { width: 620, height: 820 };

export const runSettingsChecks = async ({ ctx, id, check, shoot, report, sleep }) => {
  const base = `chrome-extension://${id}/src/app/index.html`;
  const result = (report.settings = {});
  const errors = [];
  const open = async (hash, viewport = WIDE) => {
    const page = await ctx.newPage();
    page.on('console', m => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', e => errors.push(String(e)));
    await page.setViewportSize(viewport);
    await page.goto(base + hash);
    await page.locator('.kit-shell, [data-page="start"]').first().waitFor({ timeout: 15_000 });
    return page;
  };
  const hashOf = page => page.evaluate(() => location.hash);
  const waitHash = (page, hash) =>
    page
      .waitForFunction(h => location.hash === h, hash, { timeout: 10_000 })
      .then(
        () => true,
        () => false,
      );
  const selected = page => page.getByRole('tab', { selected: true }).innerText();
  /** The tab's panel drawn: its first block, and the companion's part when it is that tab. */
  const panelReady = async (page, area) => {
    await page
      .locator(`[data-page="settings"][data-area="${area}"] [role="tabpanel"][data-state="active"] section`)
      .first()
      .waitFor({ timeout: 15_000 });
    if (area === 'projects') await page.locator('[data-setting="companion-decides"]').waitFor({ timeout: 15_000 });
    // Settings → Terminal: its chunk drawn, and «Access» past waiting (no companion in this step).
    if (area === 'terminal')
      await page.locator('[data-setting="terminal-access"]:not([aria-busy])').waitFor({ timeout: 15_000 });
    await sleep(250);
  };
  const found = (page, selector) =>
    page
      .waitForFunction(s => document.querySelector(s)?.hasAttribute('data-found') === true, selector, {
        timeout: 10_000,
      })
      .then(
        () => true,
        () => false,
      );
  const search = page => page.getByRole('combobox', { name: 'Search settings' });

  const page = await open('#/settings/general');
  await panelReady(page, 'general');

  // ---- every tab by its address --------------------------------------------------------------------------------
  const tabs = await page.evaluate(() =>
    [...document.querySelectorAll('[role="tablist"] [role="tab"]')].map(t => ({
      area: t.getAttribute('data-area'),
      name: t.textContent,
    })),
  );
  const seen = [];
  for (const { area, name } of tabs) {
    await page.goto(`${base}#/settings/${area}`);
    await panelReady(page, area);
    seen.push({
      area,
      name,
      selected: await selected(page),
      labelled: await page.evaluate(() => {
        const panel = document.querySelector('[role="tabpanel"][data-state="active"]');
        return (
          panel?.getAttribute('aria-labelledby') === document.querySelector('[role="tab"][aria-selected="true"]')?.id
        );
      }),
      blocks: await page.locator('[role="tabpanel"][data-state="active"] section').count(),
      height: await page.evaluate(() => document.querySelector('[role="tabpanel"][data-state="active"]').scrollHeight),
    });
    await shoot(page, `settings-${area}-light-wide.png`);
  }
  result.tabs = seen;
  check(
    'settings: tabs by area — General, Start page, Appearance, Editor, Shortcuts, Projects & Companion, Terminal, History & data, About — each by its address, chosen, its panel labelled by it, of titled blocks',
    tabs.map(t => t.name).join() ===
      'General,Start page,Appearance,Editor,Shortcuts,Projects & Companion,Terminal,History & data,About' &&
      seen.every(s => s.selected === s.name && s.labelled && s.blocks > 0),
    JSON.stringify(seen.map(s => [s.area, s.selected, s.blocks, s.height])),
  );

  // ---- the keyboard: arrows, Home, End; the address follows in place --------------------------------------------
  await page.goto(`${base}#/settings/general`);
  await panelReady(page, 'general');
  const entries = await page.evaluate(() => history.length);
  await page.getByRole('tab', { name: 'General' }).focus();
  await page.keyboard.press('ArrowRight');
  const right = await waitHash(page, '#/settings/start');
  await page.keyboard.press('End');
  const end = await waitHash(page, '#/settings/about');
  await page.keyboard.press('Home');
  const home = await waitHash(page, '#/settings/general');
  await page.keyboard.press('ArrowLeft');
  const wrap = await waitHash(page, '#/settings/about');
  const keyboard = {
    right,
    end,
    home,
    wrap,
    focused: await page.evaluate(() => document.activeElement?.getAttribute('role')),
    entries: [entries, await page.evaluate(() => history.length)],
  };
  result.keyboard = keyboard;
  check(
    'settings: real tabs — ArrowRight, End, Home, ArrowLeft move the focus and choose the tab; the address follows without new history entries',
    right && end && home && wrap && keyboard.focused === 'tab' && keyboard.entries[0] === keyboard.entries[1],
    JSON.stringify(keyboard),
  );

  // ---- the tab chosen last ---------------------------------------------------------------------------------------
  await page.goto(`${base}#/settings/editor`);
  await panelReady(page, 'editor');
  await sleep(300);
  const again = await open('#/settings');
  await again
    .waitForFunction(
      () => document.querySelector('[data-page="settings"]')?.getAttribute('data-area') === 'editor',
      null,
      {
        timeout: 10_000,
      },
    )
    .catch(() => undefined);
  const remembered = { selected: await selected(again), hash: await hashOf(again) };
  result.remembered = remembered;
  check(
    'settings: `#/settings` opens the tab chosen last (Editor), the address left as it was asked',
    remembered.selected === 'Editor' && remembered.hash === '#/settings',
    JSON.stringify(remembered),
  );
  await again.close();

  // ---- the page's search -------------------------------------------------------------------------------------------
  await page.goto(`${base}#/settings/general`);
  await panelReady(page, 'general');
  await search(page).fill('wrap');
  const list = page.getByRole('listbox', { name: 'Matching settings' });
  await list.waitFor({ timeout: 5_000 });
  const first = await list.getByRole('option').first().innerText();
  const tabsWhileSearching = await page.getByRole('tablist').count();
  await shoot(page, 'settings-search-light-wide.png');
  await search(page).press('Enter');
  const opened = await waitHash(page, '#/settings/editor');
  const marked = await found(page, '[data-setting="softWrap"]');
  const focused = await page.evaluate(() => document.activeElement?.getAttribute('data-setting'));
  // The row is scrolled into view, smoothly where the browser does: waited for, limited only against a hang (a row
  // that needs no scroll is there at once; one lower down, as since «Code completion»'s longer hint, a moment later).
  const inView = await page
    .waitForFunction(
      () => {
        const r = document.querySelector('[data-setting="softWrap"]').getBoundingClientRect();
        return r.top >= 0 && r.bottom <= window.innerHeight;
      },
      null,
      { timeout: 5_000 },
    )
    .then(
      () => true,
      () => false,
    );
  await shoot(page, 'settings-search-found-light-wide.png');
  await search(page).fill('zqxjv');
  const none = await page.getByRole('status').filter({ hasText: 'No setting matches' }).innerText();
  await search(page).press('Escape');
  const cleared = { value: await search(page).inputValue(), tabs: await page.getByRole('tablist').count() };
  result.search = { first, tabsWhileSearching, opened, marked, focused, inView, none, cleared };
  check(
    'settings: the search lists a setting of another tab with its tab; Enter opens that tab, scrolls to it, marks it and puts the focus on it',
    /Wrap long lines/.test(first) &&
      /Editor/.test(first) &&
      tabsWhileSearching === 0 &&
      opened &&
      marked &&
      focused === 'softWrap' &&
      inView,
    JSON.stringify(result.search),
  );
  check(
    'settings: no match says so in one sentence; Escape clears the field and the tabs come back',
    none === 'No setting matches “zqxjv”.' && cleared.value === '' && cleared.tabs === 1,
    JSON.stringify({ none, cleared }),
  );

  // ---- the finder: the palette and the start page's field --------------------------------------------------------
  const tools = await open('#/tools');
  await tools.getByRole('heading', { name: 'Tools', level: 1 }).waitFor();
  await tools.keyboard.press('ControlOrMeta+k');
  const palette = tools.getByRole('dialog', { name: 'Find a tool or section' });
  const paletteField = palette.getByRole('combobox', { name: 'Find a tool or section' });
  await paletteField.waitFor({ timeout: 5_000 });
  let paletteRow = '';
  for (const until = Date.now() + 8_000; Date.now() < until && !/Setting · Appearance/.test(paletteRow);) {
    await paletteField.fill('');
    await paletteField.fill('breadcrumb');
    await sleep(200);
    paletteRow = await palette
      .getByRole('option')
      .first()
      .innerText()
      .catch(() => '');
  }
  await shoot(tools, 'settings-finder-palette-light-wide.png');
  await paletteField.press('Enter');
  const paletteOpened = await waitHash(tools, '#/settings/appearance');
  const paletteMarked = await found(tools, '[data-setting="breadcrumb"]');
  await tools.close();

  const start = await open('#/start');
  const startField = start.getByRole('combobox', { name: 'Find a tool or search the web' });
  let startRow = '';
  for (const until = Date.now() + 8_000; Date.now() < until && !/Setting · Editor/.test(startRow);) {
    await startField.fill('');
    await startField.fill('line numbers');
    await sleep(200);
    startRow = await start
      .getByRole('option')
      .first()
      .innerText()
      .catch(() => '');
  }
  await startField.press('Enter');
  const startOpened = await waitHash(start, '#/settings/editor');
  const startMarked = await found(start, '[data-setting="lineNumbers"]');
  await start.close();
  result.finder = { paletteRow, paletteOpened, paletteMarked, startRow, startOpened, startMarked };
  check(
    'settings: the finder finds a setting — the palette (⌘K / Ctrl+K) and the start page’s field — and opens Settings at it, marked',
    /Breadcrumb/.test(paletteRow) &&
      /Setting · Appearance/.test(paletteRow) &&
      paletteOpened &&
      paletteMarked &&
      /Line numbers/.test(startRow) &&
      /Setting · Editor/.test(startRow) &&
      startOpened &&
      startMarked,
    JSON.stringify(result.finder),
  );

  // ---- a deep link to a setting, and an old link ---------------------------------------------------------------------
  const deep = await open('#/settings/history/master-password');
  const deepHash = await waitHash(deep, '#/settings/history');
  const deepMarked = await found(deep, '.kit-history-vault');
  await deep.goto(`${base}#/history`);
  await deep.getByRole('heading', { name: 'History', level: 1 }).waitFor();
  const oldLink = await deep.locator('.kit-history-status-link').filter({ hasText: 'Settings' }).first();
  const oldHref = await oldLink.getAttribute('href');
  await oldLink.click();
  const oldOpened = await waitHash(deep, '#/settings/history');
  const oldTab = await selected(deep).catch(() => null);
  await deep.close();
  result.links = { deepHash, deepMarked, oldHref, oldOpened, oldTab };
  check(
    'settings: a deep link opens its tab with the setting marked and the address back to the tab; History’s «Settings» link lands on History & data',
    deepHash && deepMarked && oldHref === '#/settings/history' && oldOpened && oldTab === 'History & data',
    JSON.stringify(result.links),
  );

  // ---- «Code navigation» (D64): Editor → In a project; By name by default, Off kept and read back after a reload ----
  const nav = await open('#/settings/editor/code-navigation');
  const navMarked = await found(nav, '[data-setting="code-navigation"]');
  const navRow = nav.locator('[data-setting="code-navigation"]');
  await nav.waitForFunction(() => document.querySelector('[data-setting="code-navigation"]')?.dataset.choice, null, {
    timeout: 10_000,
  });
  const navBefore = {
    choice: await navRow.getAttribute('data-choice'),
    options: await navRow.getByRole('radio').allInnerTexts(),
    inProject: await navRow.evaluate(row => !!row.closest('[data-settings="editor-projects"]')),
  };
  await navRow.getByRole('radio', { name: 'Off', exact: true }).click();
  await nav.waitForFunction(() => document.querySelector('[data-setting="code-navigation"]')?.dataset.choice === 'off');
  await nav.reload();
  await nav.waitForFunction(() => document.querySelector('[data-setting="code-navigation"]')?.dataset.choice, null, {
    timeout: 15_000,
  });
  const navAfter = {
    choice: await navRow.getAttribute('data-choice'),
    stored: await nav.evaluate(async () => (await chrome.storage.local.get('codeNavigation')).codeNavigation),
  };
  await nav.evaluate(() => chrome.storage.local.remove('codeNavigation'));
  await nav.close();
  result.codeNavigation = { navMarked, before: navBefore, after: navAfter };
  check(
    'settings: «Code navigation» stands in Editor → In a project with Off and By name (index), By name chosen while nothing is stored; Off is kept (`codeNavigation`) and shown again after a reload',
    navMarked &&
      navBefore.choice === 'byName' &&
      JSON.stringify(navBefore.options) === JSON.stringify(['Off', 'By name (index)']) &&
      navBefore.inProject &&
      navAfter.choice === 'off' &&
      navAfter.stored === 'off',
    JSON.stringify(result.codeNavigation),
  );

  // ---- «Code completion» (D66): among Editor's general rows, not in «In a project»; Words and project names by default,
  // Off kept after a reload
  const compl = await open('#/settings/editor/code-completion');
  const complMarked = await found(compl, '[data-setting="code-completion"]');
  const complRow = compl.locator('[data-setting="code-completion"]');
  await compl.waitForFunction(() => document.querySelector('[data-setting="code-completion"]')?.dataset.choice, null, {
    timeout: 10_000,
  });
  const complBefore = {
    choice: await complRow.getAttribute('data-choice'),
    options: await complRow.getByRole('radio').allInnerTexts(),
    general: await complRow.evaluate(row => {
      const indent = document.querySelector('[data-settings="editor"] [data-setting="indentStyle"]');
      return (
        !!row.closest('[data-settings="editor"]') &&
        !row.closest('[data-settings="editor-projects"]') &&
        !!indent &&
        !!(row.compareDocumentPosition(indent) & Node.DOCUMENT_POSITION_FOLLOWING)
      );
    }),
  };
  await complRow.getByRole('radio', { name: 'Off', exact: true }).click();
  await compl.waitForFunction(
    () => document.querySelector('[data-setting="code-completion"]')?.dataset.choice === 'off',
  );
  await compl.reload();
  await compl.waitForFunction(() => document.querySelector('[data-setting="code-completion"]')?.dataset.choice, null, {
    timeout: 15_000,
  });
  const complAfter = {
    choice: await complRow.getAttribute('data-choice'),
    stored: await compl.evaluate(async () => (await chrome.storage.local.get('codeCompletion')).codeCompletion),
  };
  await compl.evaluate(() => chrome.storage.local.remove('codeCompletion'));
  await compl.close();
  result.codeCompletion = { complMarked, before: complBefore, after: complAfter };
  check(
    'settings: «Code completion» stands among Editor’s general rows (before the indent), not in «In a project», with Off and «Words and project names», the latter chosen while nothing is stored; Off is kept (`codeCompletion`) and shown again after a reload',
    complMarked &&
      complBefore.choice === 'words' &&
      JSON.stringify(complBefore.options) === JSON.stringify(['Off', 'Words and project names']) &&
      complBefore.general &&
      complAfter.choice === 'off' &&
      complAfter.stored === 'off',
    JSON.stringify(result.codeCompletion),
  );

  // ---- a narrow window: the tabs scroll sideways, the page does not ---------------------------------------------------
  const narrow = await open('#/settings/general', NARROW);
  await panelReady(narrow, 'general');
  const before = await narrow.evaluate(() => {
    const list = document.querySelector('[role="tablist"]');
    return {
      scrolls: list.scrollWidth > list.clientWidth + 1,
      pageOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
    };
  });
  await narrow.getByRole('tab', { name: 'General' }).focus();
  await narrow.keyboard.press('End');
  await waitHash(narrow, '#/settings/history');
  await sleep(300);
  const last = await narrow.evaluate(() => {
    const list = document.querySelector('[role="tablist"]').getBoundingClientRect();
    const tab = document.querySelector('[role="tab"][aria-selected="true"]').getBoundingClientRect();
    return {
      inView: tab.left >= list.left - 1 && tab.right <= list.right + 1,
      pageOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
    };
  });
  // A window made narrow with the last tab chosen: the tab stays in view.
  await page.goto(`${base}#/settings/history`);
  await panelReady(page, 'history');
  await page.setViewportSize(NARROW);
  await sleep(400);
  const resized = await page.evaluate(() => {
    const list = document.querySelector('[role="tablist"]').getBoundingClientRect();
    const tab = document.querySelector('[role="tab"][aria-selected="true"]').getBoundingClientRect();
    return tab.left >= list.left - 1 && tab.right <= list.right + 1;
  });
  await page.setViewportSize(WIDE);
  last.resized = resized;
  result.narrow = { before, last };
  check(
    'settings: at a narrow width the tabs scroll sideways and the chosen one is kept in view (also when the window narrows); the page itself does not overflow',
    before.scrolls && !before.pageOverflow && last.inView && !last.pageOverflow && last.resized,
    JSON.stringify(result.narrow),
  );
  for (const { area } of tabs) {
    await narrow.goto(`${base}#/settings/${area}`);
    await panelReady(narrow, area);
    await shoot(narrow, `settings-${area}-light-narrow.png`);
  }
  await narrow.goto(`${base}#/settings/general`);
  await panelReady(narrow, 'general');
  await search(narrow).fill('theme');
  await narrow.getByRole('listbox', { name: 'Matching settings' }).waitFor();
  await shoot(narrow, 'settings-search-light-narrow.png');
  await search(narrow).fill('');

  // ---- dark ------------------------------------------------------------------------------------------------------------
  await themeMode(ctx, base, 'Dark');
  for (const [view, width] of [
    [page, 'wide'],
    [narrow, 'narrow'],
  ]) {
    await view.locator('html[data-mode="dark"]').waitFor({ timeout: 5_000 });
    for (const { area } of tabs) {
      await view.goto(`${base}#/settings/${area}`);
      await panelReady(view, area);
      await shoot(view, `settings-${area}-dark-${width}.png`);
    }
    await view.goto(`${base}#/settings/general`);
    await panelReady(view, 'general');
    await search(view).fill(width === 'wide' ? 'wrap' : 'theme');
    await view.getByRole('listbox', { name: 'Matching settings' }).waitFor();
    await shoot(view, `settings-search-dark-${width}.png`);
    await search(view).fill('');
  }
  await themeMode(ctx, base, 'System');
  await narrow.close();
  await page.close();

  result.errors = errors;
  check('settings: no console errors on the way', errors.length === 0, errors.join(' | '));
};
