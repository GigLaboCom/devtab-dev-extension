// A project's mark on its tabs (src/projects/projectMark.ts, tabProject.ts), in the built extension against the fake
// host, run by scripts/e2e-projects.mjs after switching between projects. The tab strip itself is not seen here: what is
// checked is what the page and the package say of themselves — the title, the one icon link of the page's head and
// its file. The project `repo` (blue, «R»): its title, its icon file and that file served; a file opened in it keeps
// the same link element; the project named with markup (red, «I») titled with it as text; the mark's popover — the
// nine colours named, green chosen and kept, the icon of this tab and of a second tab of the project opened before
// changing at once; a letter taken, one refused, «Reset to default»; the list of projects back to the extension's icon;
// the switcher's rows with their marks, its hint, Shift+Enter opening the other project in a new normal window; the
// icons in the unpacked build. `runProjectMarkFree` looks at the bar of the free build: the square is a button there
// too. Screenshots: project-mark-*.png, light and dark.

/* global document, window, location, chrome, Image -- page.evaluate callbacks run in the pages */

import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const PROJECT = 'p_abcdefgh23';
const HOSTILE = 'p_hostile001';
const HOSTILE_NAME = '<img src=x onerror="window.__pwned=1">';
const KEY = `projects.mark.${PROJECT}`;

/** The page's one icon link of ours, as the page holds it now (null: none). */
const iconOf = p =>
  p.evaluate(() => {
    const links = [...document.head.querySelectorAll('link[rel="icon"][data-tab-icon]')];
    return { count: links.length, href: links[0]?.getAttribute('href') ?? null };
  });
/**
 * Waits for the icon link to name `href` (a change made elsewhere reaches the page by itself); a wait that ends without
 * it is left to the check that reads the link next.
 */
const iconBecomes = (p, href) =>
  p
    .waitForFunction(
      wanted => document.head.querySelector('link[rel="icon"][data-tab-icon]')?.getAttribute('href') === wanted,
      href,
      { timeout: 15_000 },
    )
    .catch(() => undefined);
/** Waits for the page's title to pass `test` (given `arg`); as above, the check that follows says what it is. */
const titleBecomes = (p, test, arg = null) => p.waitForFunction(test, arg, { timeout: 15_000 }).catch(() => undefined);
/** The project's kept mark as text with its fields in one order (Chrome gives them back in its own), or null. */
const recordOf = p =>
  p.evaluate(async key => {
    const record = (await chrome.storage.local.get(key))[key];
    return record === undefined ? null : JSON.stringify(Object.fromEntries(Object.entries(record).sort()));
  }, KEY);
/** A record as `recordOf` gives it. */
const recordText = record => JSON.stringify(Object.fromEntries(Object.entries(record).sort()));

export const runProjectMarks = async ({ ctx, base, page, ext, check, shoot, waitState }) => {
  const errors = [];
  const watch = p => {
    p.on('console', m => m.type() === 'error' && errors.push(m.text()));
    p.on('pageerror', e => errors.push(String(e)));
  };
  const go = async (p, hash) => {
    await p.evaluate(h => (location.hash = h), hash);
    await p.locator('.kit-projects').waitFor({ timeout: 15_000 });
    await waitState(p, 'ready');
  };
  /** The page in the light and the dark theme (it follows the system's scheme: `data-mode` says which it drew). */
  const scheme = async mode => {
    await page.emulateMedia({ colorScheme: mode });
    await page
      .waitForFunction(m => document.documentElement.getAttribute('data-mode') === m, mode, { timeout: 5_000 })
      .catch(() => undefined);
  };
  const shots = async name => {
    for (const mode of ['light', 'dark']) {
      await scheme(mode);
      await shoot(page, `project-mark-${name}-${mode}.png`);
    }
    await scheme('light');
  };
  await page.evaluate(key => chrome.storage.local.remove(key), KEY);

  // ---- 1. the project's tab: its name first, its mark as the icon -------------------------------------------------------
  await go(page, `#/projects/${PROJECT}`);
  await titleBecomes(page, () => document.title.startsWith('repo — ') && document.title.endsWith(' — DevTab.Dev'));
  await iconBecomes(page, '/project-marks/blue/0052.svg');
  const blue = await iconOf(page);
  check(
    'project mark: a project’s tab starts its title with the project’s name, and its one icon link is the mark’s file',
    blue.count === 1 && blue.href === '/project-marks/blue/0052.svg',
    `${await page.title()}; ${JSON.stringify(blue)}`,
  );

  // ---- 2. the icon's file, served by the package ---------------------------------------------------------------------
  const served = await page.evaluate(async href => {
    const answer = await fetch(href);
    const text = await answer.text();
    const image = new Image();
    image.src = href;
    await image.decode().catch(() => undefined);
    return { status: answer.status, type: answer.headers.get('content-type'), text, width: image.naturalWidth };
  }, '/project-marks/blue/0052.svg');
  check(
    'project mark: the icon is a file of the package — an SVG of the colour with the letter, drawn as an image',
    served.status === 200 &&
      (served.type ?? '').startsWith('image/svg+xml') &&
      served.text.includes('fill="#1a73e8"') &&
      served.text.includes('>R<') &&
      served.width > 0,
    `${served.status} ${served.type}; ${served.width} px wide`,
  );
  await page.evaluate(() => {
    const link = document.head.querySelector('link[data-tab-icon]');
    if (link) link.dataset.seen = 'before';
  });

  // ---- 3. a file of the project: the file's name in the title, the same link element ---------------------------------
  await go(page, `#/projects/${PROJECT}/${encodeURIComponent('src/app.txt')}`);
  await titleBecomes(page, () => document.title === 'repo — app.txt — DevTab.Dev');
  const kept = await page.evaluate(() => document.head.querySelector('link[data-tab-icon]')?.dataset.seen ?? null);
  check(
    'project mark: a file opened in the project — «repo — app.txt — DevTab.Dev», the icon link left as it was',
    kept === 'before' && (await iconOf(page)).href === '/project-marks/blue/0052.svg',
    `${await page.title()}; the link ${kept === 'before' ? 'kept' : 'replaced'}`,
  );

  // ---- 4. a name with markup: text in the title, nothing of it in the icon -------------------------------------------
  await go(page, `#/projects/${HOSTILE}`);
  await titleBecomes(page, name => document.title.startsWith(`${name} — `), HOSTILE_NAME);
  await iconBecomes(page, '/project-marks/red/0049.svg');
  const hostile = {
    title: await page.title(),
    pwned: await page.evaluate(() => window.__pwned),
    icon: await iconOf(page),
  };
  check(
    'project mark: a project named with markup is titled with it as text; its icon names only the colour and «I»',
    hostile.title.startsWith(`${HOSTILE_NAME} — `) &&
      hostile.pwned === undefined &&
      hostile.icon.href === '/project-marks/red/0049.svg',
    `${hostile.title}; ${hostile.icon.href}`,
  );

  // ---- 5, 6. the mark's popover: green chosen, this tab and a second one follow -------------------------------------
  await go(page, `#/projects/${PROJECT}`);
  await iconBecomes(page, '/project-marks/blue/0052.svg');
  const second = await ctx.newPage();
  watch(second);
  await second.goto(`${base}#/projects/${PROJECT}`);
  await second.locator('.kit-projects').waitFor({ timeout: 15_000 });
  await iconBecomes(second, '/project-marks/blue/0052.svg');
  await page.bringToFront();
  await shots('01-bar');
  const button = page.locator('[data-project-mark]');
  const label = await button.getAttribute('aria-label');
  await button.click();
  const editor = page.getByRole('dialog', { name: 'Project mark' });
  await editor.waitFor({ timeout: 5_000 });
  const colours = await editor.getByRole('radio').evaluateAll(list => list.map(b => b.getAttribute('aria-label')));
  const named = await editor.locator('[data-project-mark-colour-name]').innerText();
  await shots('02-editor');
  await editor.getByRole('radio', { name: 'Green' }).click();
  const changedAt = Date.now();
  await iconBecomes(page, '/project-marks/green/0052.svg');
  const record = await recordOf(page);
  check(
    'project mark: the bar’s square opens «Project mark» — nine colours named in words; Green chosen is kept and is the tab’s icon at once',
    label === 'Project mark: Blue, letter R' &&
      colours.join() === 'Grey,Blue,Red,Yellow,Green,Pink,Purple,Cyan,Orange' &&
      named === 'Blue' &&
      record === recordText({ version: 1, colour: 'green' }),
    `${label}; ${colours.join(', ')}; ${record}`,
  );
  await iconBecomes(second, '/project-marks/green/0052.svg');
  check(
    'project mark: a second tab of the project, opened before the change, takes the new icon without a reload',
    (await iconOf(second)).href === '/project-marks/green/0052.svg',
    `${Date.now() - changedAt} ms after the choice`,
  );

  // ---- 7. the letter: taken, refused, and everything reset -----------------------------------------------------------
  const field = editor.getByRole('textbox', { name: 'Letter' });
  await field.fill('g');
  await iconBecomes(page, '/project-marks/green/0047.svg');
  const withLetter = await recordOf(page);
  await field.fill('日');
  const refusal = editor.getByRole('status');
  await refusal.waitFor({ timeout: 5_000 });
  const refused = { text: await refusal.innerText(), record: await recordOf(page) };
  await editor.getByRole('button', { name: 'Reset to default' }).click();
  await iconBecomes(page, '/project-marks/blue/0052.svg');
  const reset = await recordOf(page);
  check(
    'project mark: a letter typed is taken in capitals; one with no icon is refused in words and nothing is kept; «Reset to default» removes the choice',
    withLetter === recordText({ version: 1, colour: 'green', letter: 'G' }) &&
      refused.text === 'Use a Latin or Cyrillic letter, or a digit.' &&
      refused.record === withLetter &&
      reset === null,
    `${withLetter}; «${refused.text}»; after the reset ${reset}`,
  );
  await page.keyboard.press('Escape');
  await editor.waitFor({ state: 'hidden', timeout: 5_000 });
  await second.close();

  // ---- 8. the list of projects: the extension's icon again -----------------------------------------------------------
  await go(page, '#/projects');
  await titleBecomes(page, () => document.title === 'Projects — DevTab.Dev');
  await iconBecomes(page, '/icons/icon-32.png');
  check(
    'project mark: a tab that leaves the project is titled as before and takes the extension’s icon',
    (await iconOf(page)).href === '/icons/icon-32.png',
    `${await page.title()}; ${(await iconOf(page)).href}`,
  );

  // ---- 9. the switcher: the rows' marks, its hint, Shift+Enter → a new window -----------------------------------------
  await go(page, `#/projects/${PROJECT}`);
  await page.locator('[data-project-switcher]').click();
  const popup = page.locator('[data-switcher-popup]');
  await popup.waitFor({ timeout: 5_000 });
  const rows = await popup.getByRole('option').count();
  const marked = await popup.getByRole('option').locator('img[data-project-mark-colour]').count();
  const hint = await popup.locator('.kit-palette-hint').innerText();
  const newWindow = process.platform === 'darwin' ? '⇧Enter' : 'Shift+Enter';
  await shots('03-switcher');
  const other = await popup.locator('[role="option"][aria-selected="true"]').getAttribute('data-project');
  const windowsOf = () => page.evaluate(() => chrome.windows.getAll().then(list => list.map(w => [w.id, w.type])));
  const windowsBefore = await windowsOf();
  const opened = ctx.waitForEvent('page', { timeout: 15_000 });
  await popup.getByRole('combobox').press('Shift+Enter');
  const arrived = await opened;
  watch(arrived);
  await arrived
    .waitForURL(url => url.hash === `#/projects/${other}` || url.hash.startsWith(`#/projects/${other}/`), {
      timeout: 15_000,
    })
    .catch(() => undefined);
  const windowsAfter = await windowsOf();
  const added = windowsAfter.filter(([id]) => !windowsBefore.some(([before]) => before === id));
  const windows = windowsAfter.map(([, type]) => type);
  const thisHash = await page.evaluate(() => location.hash);
  check(
    'project mark: the switcher’s rows carry their marks, its hint names the new window, and Shift+Enter opens the other project in a new normal window',
    rows > 1 &&
      marked === rows &&
      // The new window's phrase, then Reopen's where the page offers it (project-tab-group).
      /in a new window\.( \S+ to reopen with its links\.)?$/.test(hint) &&
      hint.includes(`${newWindow} in a new window.`) &&
      other !== PROJECT &&
      added.length === 1 &&
      added[0][1] === 'normal' &&
      new URL(arrived.url()).hash.startsWith(`#/projects/${other}`) &&
      thisHash.startsWith(`#/projects/${PROJECT}`),
    `${marked}/${rows} rows; «${hint}»; ${windowsBefore.length} → ${windowsAfter.length} windows (${windows.join(', ')}); ${arrived.url()}`,
  );
  for (const [id] of added) await page.evaluate(w => chrome.windows.remove(w), id);

  // ---- 10. the icons in the unpacked build ----------------------------------------------------------------------------
  const root = join(ext, 'project-marks');
  const folders = readdirSync(root);
  const files = folders.flatMap(folder => readdirSync(join(root, folder)).map(name => join(root, folder, name)));
  const bytes = files.reduce((sum, file) => sum + statSync(file).size, 0);
  check(
    'project mark: the build carries project-marks/ — nine colours of 70 icons each',
    folders.length === 9 && folders.every(folder => readdirSync(join(root, folder)).length === 70),
    `${files.length} files, ${bytes} bytes`,
  );

  // ---- 13. Chrome's own list of tabs, where this Chrome opens it (not a check) ----------------------------------------
  const tabSearch = await ctx.newPage();
  const shown = await tabSearch
    .goto('chrome://tab-search.top-chrome/', { timeout: 10_000 })
    .then(() => true)
    .catch(() => false);
  if (shown) await shoot(tabSearch, 'project-mark-04-tab-search.png');
  await tabSearch.close();
  console.log(`  project mark: chrome://tab-search.top-chrome/ ${shown ? 'opened' : 'did not open'} in this Chrome`);

  await go(page, '#/projects');
  check('project mark: no console error or page error in the pages it opened', errors.length === 0, errors.join(' | '));
};

/** The free build's bar (D40: in both editions): the mark's square is a button, and its popover opens. */
export const runProjectMarkFree = async ({ page, check }) => {
  const button = page.locator('[data-project-mark]');
  await button.waitFor({ timeout: 10_000 });
  await button.click();
  const editor = page.getByRole('dialog', { name: 'Project mark' });
  const opened = await editor
    .waitFor({ timeout: 5_000 })
    .then(() => true)
    .catch(() => false);
  const colours = opened ? await editor.getByRole('radio').count() : 0;
  await page.keyboard.press('Escape');
  check(
    'project mark (free): the bar’s square is a button, and «Project mark» opens with its nine colours',
    opened && colours === 9,
    `${colours} colours`,
  );
};
