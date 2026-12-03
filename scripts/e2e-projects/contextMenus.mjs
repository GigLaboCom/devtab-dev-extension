// «Projects»: the page's own context menus (decision D65), in the built extension against the fake host, run by
// scripts/e2e-projects.mjs on the companion's writable project: a right click on a folder of the tree opens the page's
// menu — not Chrome's: the event is taken — with the folder's items, and the editor starting beside it does not close
// it; Escape closes it and gives the focus back to the row; Shift+F10 on a focused row opens it from the keyboard with
// its first item focused; a right click on a changed file in the Commit view offers Show diff, Open file and Discard
// changes…; the commit message field keeps Chrome's menu.
// Nothing is chosen: the items' actions are the unit tests' (extension/src/app/projects/contextMenus.test.tsx).

/* global document, window -- page.evaluate callbacks run in the page */

/** The items of the open menu, by id; an inactive one marked `(off)`. */
const itemsOf = page =>
  page.evaluate(() =>
    [...(document.querySelector('[role="menu"]')?.querySelectorAll('[role="menuitem"]') ?? [])].map(
      i => `${i.dataset.item}${i.hasAttribute('data-disabled') ? ' (off)' : ''}`,
    ),
  );

/** Whether the last right click was taken by the page (Chrome's menu would not open), as the window saw it. */
const lastTaken = page => page.evaluate(() => window.__contextMenus.at(-1));

export const runContextMenus = async ({ page, check, shoot }) => {
  await page.evaluate(() => {
    window.__contextMenus = [];
    window.addEventListener('contextmenu', e => window.__contextMenus.push(e.defaultPrevented));
  });
  const menu = page.getByRole('menu');
  const tree = page.getByRole('tree', { name: 'Files' });

  // A folder of the tree, right-clicked — at once, as the tree shows, maybe before the editor beside it has started. The
  // editor's start must not take the keyboard from the menu (it used to: gpui-web focuses its text input as it makes
  // its window, and the menu closed — viewer/focusGuard.ts): once the editor has drawn, the menu is still open.
  const editorBefore = (await page.locator('iframe.kit-projects-frame').getAttribute('data-ready')) !== null;
  await tree.locator('[data-path="src"]').click({ button: 'right' });
  await menu.waitFor({ timeout: 10_000 });
  await page.locator('iframe.kit-projects-frame[data-ready]').waitFor({ timeout: 30_000 });
  const folder = {
    editorBefore,
    openAfterEditor: await menu.isVisible(),
    taken: await lastTaken(page),
    items: await itemsOf(page),
    label: await menu.getAttribute('aria-label'),
  };
  await shoot(page, 'projects-context-menu.png');
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached', timeout: 10_000 });
  // The focus comes back one task after the menu went (Radix): waited for, limited only against a hang.
  const back = await page
    .waitForFunction(() => document.activeElement?.getAttribute('data-path') === 'src', null, { timeout: 10_000 })
    .then(
      () => 'src',
      () => page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80) ?? null),
    );
  check(
    'projects: a right click on a folder of the tree opens the page’s menu, not Chrome’s, with the folder’s items, still open once the editor has drawn; Escape closes it, the focus back on the row',
    folder.openAfterEditor &&
      folder.taken === true &&
      folder.items.join() === 'new-file,new-folder,show-commits,copy-path,copy-relative-path,expand' &&
      back === 'src',
    `${JSON.stringify(folder)}; the focus on ${back}`,
  );

  // A file, from the keyboard.
  await tree.locator('[data-path=".env"]').focus();
  await page.keyboard.press('Shift+F10');
  await menu.waitFor({ timeout: 10_000 });
  const keyboard = {
    items: await itemsOf(page),
    focused: await page.evaluate(() => document.activeElement?.getAttribute('data-item')),
  };
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached', timeout: 10_000 });
  check(
    'projects: Shift+F10 on a file of the tree opens its menu from the keyboard, the first item focused',
    keyboard.items[0] === 'open' && keyboard.items.some(i => i.startsWith('rename')) && keyboard.focused === 'open',
    JSON.stringify(keyboard),
  );

  // The changes, and a field.
  await page
    .locator('.kit-projects-switches')
    .getByRole('button', { name: /^Commit/ })
    .and(page.locator('[aria-pressed]'))
    .click();
  const commit = page.getByRole('region', { name: 'Commit' });
  const row = commit.locator('.kit-projects-change[data-path="src/app.txt"] .kit-projects-row');
  await row.waitFor({ timeout: 10_000 });
  await row.click({ button: 'right' });
  await menu.waitFor({ timeout: 10_000 });
  const change = { taken: await lastTaken(page), items: await itemsOf(page) };
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached', timeout: 10_000 });
  await commit.locator('#projects-commit-message').click({ button: 'right' });
  const field = { taken: await lastTaken(page), menus: await menu.count() };
  check(
    'projects: a right click on a changed file offers Show diff, Open file and Discard changes…; the message field keeps Chrome’s menu',
    change.taken === true &&
      change.items.join() === 'show-diff,open-file,discard' &&
      field.taken === false &&
      field.menus === 0,
    `${JSON.stringify(change)}; the field: ${JSON.stringify(field)}`,
  );
  await page
    .locator('.kit-projects-switches')
    .getByRole('button', { name: 'Files', exact: true })
    .and(page.locator('[aria-pressed]'))
    .click();
  await tree.locator('[data-path="src"]').waitFor({ timeout: 10_000 });
};
