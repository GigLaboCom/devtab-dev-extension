// All of a project's folders in one tree (project-folders-tree §12.2), in the built extension, run by
// scripts/e2e-projects.mjs after the step of a project's parts: both views of a project's folders — «Mono», a project
// made here with four folders (repo, the hostile one, two added by their paths), opens as one tree by the built-in
// default: a root per folder, the current one expanded, nothing held by the collapsed ones (the scripted companion's log:
// no subscription, no listing, no status); a file of another root is the current folder (`~<folder>` in the address,
// its branch on the bar); Find in files one folder after another, the current one first, and «Search only this
// folder»; Commit by repository, a commit in the group opened; the terminal's folder button and «+» in the open file's
// folder, never following a click on a file; the switch to one folder at a time kept as the project's own value, and
// back; the section's default for a project without its own; a project of one folder with neither. Without sites (the
// companion only), without `grant()`. The waits are polls with a limit only against a hang.
//
// project-settings' Settings block and «Project settings…» are not in this branch: the section's default is written
// to its record (`projects.defaults`) directly, and the project's own value is read from its record.
// Screenshots: project-folders-tree-*.png.

/* global document, chrome, location, parent */

import { TRUSTED_ROOT } from './companion.mjs';
import { createProjectEntity } from './projectEntity.mjs';

const REPO = 'p_abcdefgh23';
const HOSTILE = 'p_hostile001';
const ENTITIES = 'projects.entities';
const DEFAULTS = 'projects.defaults';

/** The check of this step that also runs alone (PROJECTS_ALONE): it runs the whole step from the short way. */
export const PROJECT_FOLDERS_TREE_ALONE =
  'project folders tree: a project of four folders opens as one tree by the built-in default — four roots, the current one expanded, the switch on the tree';

/** Polls `probe` until it gives something truthy; the limit only stops a hang. */
const until = async (sleep, probe, limit = 15_000) => {
  const started = Date.now();
  for (;;) {
    let value;
    try {
      value = await probe();
    } catch {
      value = undefined;
    }
    if (value) return { ok: true, ms: Date.now() - started, value };
    if (Date.now() - started > limit) return { ok: false, ms: Date.now() - started, value };
    await sleep(50);
  }
};

const read = (page, key) => page.evaluate(k => chrome.storage.local.get(k).then(r => r[k] ?? null), key);
const foldersOf = async (page, id) =>
  ((await read(page, ENTITIES))?.projects ?? []).find(p => p.id === id)?.folders?.map(f => f.id) ?? null;
const hashOf = page => page.evaluate(() => decodeURIComponent(location.hash));
const yesNo = [() => true, () => false];

export const runProjectFoldersTree = async options => {
  const { page, check, waitState, open, command } = options;
  const made = { projects: [], folders: [], defaults: undefined };
  try {
    await treeChecks({ ...options, made });
  } catch (error) {
    // A step that stops here would stop every step after it: said as a failed check, and the page put back.
    check(
      'project folders tree: the step runs to its end',
      false,
      String(error)
        .split('\n')
        .filter(line => line.trim())
        .slice(0, 3)
        .join(' / '),
    );
  }
  const next = page.isClosed() ? await open('#/projects') : page;
  await next.bringToFront();
  await next.emulateMedia({ colorScheme: 'light' }).catch(() => undefined);
  for (let n = 0; n < 2; n++) await next.keyboard.press('Escape').catch(() => undefined);
  // As the steps after this one found the extension: none of this step's projects or folders, the section's default
  // as it was.
  for (const folder of made.folders) command({ call: { method: 'project.remove', params: { project: folder } } });
  await next
    .evaluate(
      async ([entities, defaults, ids, folders, before]) => {
        const kept = (await chrome.storage.local.get(entities))[entities];
        if (kept?.projects)
          await chrome.storage.local.set({
            [entities]: {
              ...kept,
              projects: kept.projects.filter(p => !ids.includes(p.id) && !folders.includes(p.id)),
              detached: (kept.detached ?? []).filter(id => !folders.includes(id)),
              aliases: Object.fromEntries(
                Object.entries(kept.aliases ?? {}).filter(([from, to]) => !ids.includes(to) && !folders.includes(from)),
              ),
            },
          });
        await chrome.storage.local.remove(
          ids.flatMap(id =>
            [
              'projects.links.',
              'projects.mark.',
              'projects.shownFolder.',
              'projects.settings.',
              'projects.treeRoots.',
              'projects.treeTiles.',
            ].map(prefix => prefix + id),
          ),
        );
        if (before === undefined || before === null) await chrome.storage.local.remove(defaults);
        else await chrome.storage.local.set({ [defaults]: before });
      },
      [ENTITIES, DEFAULTS, made.projects, made.folders, made.defaults ?? null],
    )
    .catch(() => undefined);
  await next.evaluate(() => (location.hash = '#/projects'));
  await next.locator('.kit-projects').waitFor({ timeout: 15_000 });
  await waitState(next, 'ready', 40_000).catch(error =>
    check('project folders tree: the page handed back is connected again', false, String(error).split('\n')[0]),
  );
  return next;
};

const treeChecks = async ({ page, check, shoot, sleep, waitState, logOf, command, made }) => {
  const wait = (probe, limit) => until(sleep, probe, limit);
  const go = async hash => {
    await page.evaluate(h => (location.hash = h), hash);
    await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
  };
  const [yes, no] = yesNo;
  /** The project's menu «⋯» and one of its items, until what it opens is there (a blur of the window may close it). */
  const menuItem = async (item, opens) => {
    for (let n = 0; n < 3; n++) {
      await page.locator('[data-project-menu]').first().click();
      const pressed = await page.locator(`[role="menu"] [data-item="${item}"]`).click({ timeout: 3_000 }).then(yes, no);
      const opened = pressed && (await page.locator(opens).waitFor({ timeout: 3_000 }).then(yes, no));
      if (opened) return;
      await page.keyboard.press('Escape');
    }
    throw new Error(`the project's menu did not open ${item}`);
  };
  /** A root's menu («⋯» of its row) and one of its items. */
  const rootItem = async (folder, item) => {
    for (let n = 0; n < 3; n++) {
      await page.locator(`[data-root-menu="${folder}"]`).click();
      if (await page.locator(`[role="menu"] [data-item="${item}"]`).click({ timeout: 3_000 }).then(yes, no)) return;
      await page.keyboard.press('Escape');
    }
    throw new Error(`the root's menu did not offer ${item}`);
  };
  const addFolderDialog = async () => {
    await menuItem('add-folder', '[data-project-folder-dialog]');
    const dialog = page.locator('[data-project-folder-dialog]');
    await dialog.waitFor({ timeout: 5_000 });
    return dialog;
  };
  /** A folder of the dialog's list added; a folder-only project's box cleared, so it stays for the steps after. */
  const addListed = async (project, folder) => {
    const dialog = await addFolderDialog();
    const row = dialog.locator(`[data-dialog-folder="${folder}"]`);
    await row.waitFor({ timeout: 5_000 });
    // Its boxes are known once the dialog has read the projects that hold its folders.
    await page.locator('[data-project-folder-dialog][data-holders-read]').waitFor({ timeout: 10_000 });
    const box = row.locator('[data-absorb] [role="checkbox"]');
    if ((await box.count()) && (await box.getAttribute('aria-checked')) === 'true') await box.click();
    const before = (await foldersOf(page, project))?.length ?? 0;
    await dialog.locator(`[data-add-folder="${folder}"]`).click();
    await wait(async () => ((await foldersOf(page, project))?.length ?? 0) > before);
  };
  const addByPath = async (project, name) => {
    const dialog = await addFolderDialog();
    await dialog.locator('[data-add-by-path]').click();
    const path = page.getByRole('dialog', { name: 'Add a folder' });
    await path.getByLabel('Full path of the folder').fill(`${TRUSTED_ROOT}/${name}`);
    await path.getByRole('button', { name: 'Add', exact: true }).click();
    await path.waitFor({ state: 'hidden', timeout: 10_000 });
    const before = new Set([REPO, HOSTILE, ...made.folders]);
    const id = await wait(async () => (await foldersOf(page, project))?.find(f => !before.has(f)));
    if (id.value) made.folders.push(id.value);
    return id.value;
  };
  /** The companion's calls since `from` that name a folder (those whose parameters the host logs). */
  const namedSince = from =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.type === 'call' && typeof r.params?.project === 'string')
      .map(r => `${r.method}:${r.params.project}`);
  const root = folder => page.locator(`[data-root="${folder}"]`);
  const rootsNow = async () =>
    page.evaluate(() =>
      [...document.querySelectorAll('[data-root]')].map(
        r => `${r.getAttribute('data-root')}:${r.getAttribute('aria-expanded')}`,
      ),
    );

  await page.bringToFront();
  await go('#/projects');
  await waitState(page, 'ready', 20_000);
  // The section's default as built in: a record another step left is put back at the end.
  made.defaults = await read(page, DEFAULTS);
  await page.evaluate(k => chrome.storage.local.remove(k), DEFAULTS);

  // ---- 1. «Mono», a project without a folder, and four folders --------------------------------------------------------
  const mono = await createProjectEntity(page, 'Mono');
  made.projects.push(mono);
  await addListed(mono, REPO);
  await addListed(mono, HOSTILE);
  const alpha = await addByPath(mono, 'tree-alpha');
  const beta = await addByPath(mono, 'tree-beta');
  const folders = (await foldersOf(page, mono)) ?? [];
  // The Files view in the side panel: the Commit view would read every folder's status as it opens.
  await page.locator('[data-root]').first().waitFor({ timeout: 15_000 });
  const filesSwitch = page.locator('#projects-switch-files');
  if ((await filesSwitch.getAttribute('aria-pressed')) !== 'true') await filesSwitch.click();

  // ---- 2. the built-in default: the tree, the current folder's root expanded ------------------------------------------
  await page.evaluate(id => chrome.storage.local.remove(`projects.treeRoots.${id}`), mono);
  await go('#/projects');
  await sleep(300);
  const logFrom = logOf().length;
  await go(`#/projects/${mono}`);
  await root(beta).locator('[data-path="README.md"]').waitFor({ timeout: 15_000 });
  const roots = await rootsNow();
  const pressed = await page.locator('[data-folder-view="tree"]').getAttribute('aria-pressed');
  check(
    PROJECT_FOLDERS_TREE_ALONE,
    JSON.stringify(folders) === JSON.stringify([REPO, HOSTILE, alpha, beta]) &&
      JSON.stringify(roots) ===
        JSON.stringify([`${REPO}:false`, `${HOSTILE}:false`, `${alpha}:false`, `${beta}:true`]) &&
      pressed === 'true' &&
      (await page.locator('[data-project-folder-button]').count()) === 0,
    `folders ${JSON.stringify(folders)}; roots ${JSON.stringify(roots)}; switch on the tree ${pressed}`,
  );
  await sleep(400);
  await shoot(page, 'project-folders-tree-01-tree.png');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page
    .waitForFunction(() => document.documentElement.getAttribute('data-mode') === 'dark', null, { timeout: 5_000 })
    .catch(() => undefined);
  await sleep(300);
  await shoot(page, 'project-folders-tree-01-tree-dark.png');
  await page.emulateMedia({ colorScheme: 'light' });

  // ---- 3. lazy roots: a collapsed root holds nothing; expanded — subscribed, listed; collapsed again — let go -------
  // The two folders added by path are this page's alone: the companion hears every subscription of theirs (repo's
  // and the hostile one's may be held by the tabs of the steps before).
  const atOpen = namedSince(logFrom);
  const quiet = !atOpen.some(n =>
    [`events.subscribe:${alpha}`, `tree.list:${alpha}`, `git.status:${alpha}`, `project.state:${alpha}`].includes(n),
  );
  const fromExpand = logOf().length;
  await root(alpha).locator(`[data-root-button="${alpha}"]`).click();
  const subscribed = await wait(() => {
    const now = namedSince(fromExpand);
    return now.includes(`events.subscribe:${alpha}`) && now.includes(`tree.list:${alpha}`);
  });
  const fromCollapse = logOf().length;
  await root(alpha).locator(`[data-root-button="${alpha}"]`).click();
  const unsubscribed = await wait(() => namedSince(fromCollapse).includes(`events.unsubscribe:${alpha}`));
  check(
    'project folders tree: a collapsed root holds no subscription, no listing, no git status; expanded — subscribed and listed; collapsed — unsubscribed',
    atOpen.includes(`events.subscribe:${beta}`) &&
      atOpen.includes(`tree.list:${beta}`) &&
      quiet &&
      subscribed.ok &&
      unsubscribed.ok,
    `at open ${[...new Set(atOpen)].join(', ')}; expanded ${subscribed.ok}; collapsed ${unsubscribed.ok}`,
  );

  // ---- 4. a file of another root: the current folder, the address, the bar's branch --------------------------------
  await root(alpha).locator(`[data-root-button="${alpha}"]`).click();
  await root(alpha).locator('[data-path="README.md"]').click({ timeout: 15_000 });
  const onAlpha = await wait(async () => (await hashOf(page)) === `#/projects/${mono}~${alpha}/README.md`);
  const current = await wait(async () => (await root(alpha).getAttribute('data-current')) !== null);
  const branch = await wait(async () => {
    const text = await page.locator('[data-branch-menu], .kit-projects-bar-branch').first().innerText();
    return text.includes('tree-alpha · main') && text;
  });
  check(
    'project folders tree: a file of another root — the address #/projects/e_…~<folder>/<path>, that folder current, its branch on the bar',
    onAlpha.ok && current.ok && branch.ok,
    `${await hashOf(page)}; bar «${branch.value ?? ''}»`,
  );

  // ---- 5. Find in files: every folder one after another, the current first; «Search only this folder» -----------------
  const findSwitch = page.locator('#projects-switch-find');
  if ((await findSwitch.getAttribute('aria-pressed')) !== 'true') await findSwitch.click();
  const search = page.locator('[data-search-across]');
  const field = search.getByRole('textbox', { name: 'Find in files' });
  await field.fill('tree-');
  const fromSearch = logOf().length;
  await field.press('Enter');
  const searched = await wait(
    async () => (await search.locator('[data-search-run]').getAttribute('data-search-run')) === 'done',
    30_000,
  );
  // From the queue this Enter started (a query the view kept runs again by itself as it comes back: its calls come before).
  const asked = namedSince(fromSearch).filter(n => n.startsWith('search.start:'));
  const order = asked.slice(Math.max(0, asked.lastIndexOf(`search.start:${alpha}`)));
  const headings = await search
    .locator('[data-results-folder]')
    .evaluateAll(els => els.map(e => e.getAttribute('data-results-folder')));
  await shoot(page, 'project-folders-tree-02-search.png');
  await rootItem(beta, 'search-only');
  const only = await wait(
    async () => (await search.locator('[data-folder-pick="search"]').getAttribute('data-folder')) === beta,
  );
  const fromOnly = logOf().length;
  await field.press('Enter');
  await wait(
    async () => (await search.locator('[data-search-run]').getAttribute('data-search-run')) === 'done',
    30_000,
  );
  const onlyOrder = namedSince(fromOnly).filter(n => n.startsWith('search.start:'));
  check(
    'project folders tree: Find in files searches the folders one after another, the current one first; results under a heading per folder; «Search only this folder» — one',
    searched.ok &&
      JSON.stringify(order) === JSON.stringify([alpha, REPO, HOSTILE, beta].map(f => `search.start:${f}`)) &&
      JSON.stringify(headings) === JSON.stringify([alpha, beta]) &&
      only.ok &&
      JSON.stringify(onlyOrder) === JSON.stringify([`search.start:${beta}`]),
    `asked ${asked.join(', ')}; four folders in ${searched.ms} ms; headings ${JSON.stringify(headings)}; only ${onlyOrder.join(', ')}`,
  );

  // ---- 6. Commit by repository: two groups with changes, the current one open; a commit in the other ------------------
  for (const folder of [alpha, beta]) {
    command({ changeOnDisk: { project: folder, path: 'README.md', text: `# changed in ${folder}\n` } });
    command({ event: { name: 'files.changed', project: folder, data: { paths: ['README.md'], more: false } } });
  }
  await sleep(500);
  await page.locator('#projects-switch-commit').click();
  const groups = page.locator('[data-commit-groups]');
  await groups.waitFor({ timeout: 10_000 });
  await groups.locator('[data-commit-groups-refresh]').click();
  const counted = await wait(
    async () =>
      (await groups.locator(`[data-commit-group="${alpha}"] [data-group-changes]`).count()) === 1 &&
      (await groups.locator(`[data-commit-group="${beta}"] [data-group-changes]`).count()) === 1,
  );
  const openFirst = (await groups.locator(`[data-commit-group="${alpha}"]`).getAttribute('data-open')) !== null;
  await shoot(page, 'project-folders-tree-03-commit-groups.png');
  await groups.locator(`[data-commit-group="${beta}"] .kit-projects-commit-group-head`).click();
  const betaOpen = await wait(
    async () => (await groups.locator(`[data-commit-group="${beta}"]`).getAttribute('data-open')) !== null,
  );
  const commit = groups.locator(`[data-commit-group="${beta}"]`).getByRole('region', { name: 'Commit' });
  await commit.getByPlaceholder('Commit message').fill('Change the tree’s second folder');
  const fromCommit = logOf().length;
  await commit.locator('[data-commit]').click();
  const committed = await wait(() =>
    logOf()
      .slice(fromCommit)
      .find(r => r.event === 'in' && r.method === 'git.commit'),
  );
  check(
    'project folders tree: Commit — a group per repository with its count, the current folder’s open; another group’s header opens it, and its commit names its folder',
    counted.ok && openFirst && betaOpen.ok && committed.value?.params?.project === beta,
    `counts ${counted.ok}; alpha open first ${openFirst}; beta open ${betaOpen.ok}; git.commit ${committed.value?.params?.project ?? 'none'}`,
  );
  await page.locator('#projects-switch-files').click();

  // ---- 7. the terminal: «+» in the open file's folder; the folder button; a click on a file moves nothing ------------
  const terminalSwitch = page
    .locator('.kit-projects-switches')
    .getByRole('button', { name: 'Terminal', exact: true })
    .and(page.locator('[aria-pressed]'));
  if ((await terminalSwitch.getAttribute('aria-pressed')) !== 'true') await terminalSwitch.click();
  const frame = page.locator('iframe.kit-projects-terminal-frame');
  await frame.waitFor({ timeout: 15_000 });
  await page.locator('[data-terminal-new]').click();
  const inAlpha = await wait(
    async () => (await frame.getAttribute('src'))?.includes(`project=${alpha}`) && (await frame.getAttribute('src')),
  );
  await page.locator('[data-folder-pick="terminal"]').click();
  const menu = page.locator('[data-folder-pick-menu="terminal"]');
  await menu.waitFor({ timeout: 5_000 });
  const rows = await menu.locator('[data-folder]').count();
  await shoot(page, 'project-folders-tree-04-terminal-chip.png');
  await menu.locator(`[data-folder="${REPO}"]`).click();
  const inRepo = await wait(async () => (await frame.getAttribute('src'))?.includes(`project=${REPO}`));
  await root(beta).locator('[data-path="README.md"]').click({ timeout: 10_000 });
  await wait(async () => (await hashOf(page)) === `#/projects/${mono}~${beta}/README.md`);
  await sleep(500);
  const stayed = (await frame.getAttribute('src'))?.includes(`project=${REPO}`);
  check(
    'project folders tree: the terminal — «+» with a file of the second folder open: its frame (?project=<folder>&home=e_…); the folder button lists the four folders and moves the panel; a click on a file moves nothing',
    inAlpha.ok && inAlpha.value.includes(`home=${mono}`) && rows === 4 && inRepo.ok && stayed,
    `+ ${inAlpha.value ?? 'none'}; rows ${rows}; repo ${inRepo.ok}; after a file ${await frame.getAttribute('src')}`,
  );

  // ---- 7a. D102 «Show in Projects» from the panel's terminal: its folder's root expands, the row focused -------------
  if ((await root(REPO).getAttribute('aria-expanded')) === 'true')
    await page.locator(`[data-root-button="${REPO}"]`).click();
  const folded = await wait(async () => (await root(REPO).getAttribute('aria-expanded')) === 'false', 5_000);
  const termFrame = () =>
    page.frames().find(f => f.url().includes('/terminal/index.html') && f.url().includes(`project=${REPO}`));
  const framed = await wait(
    async () => termFrame() && (await termFrame().evaluate(() => document.readyState === 'complete')),
  );
  const hashBefore = await hashOf(page);
  if (framed.ok)
    await termFrame().evaluate(() =>
      parent.postMessage({ type: 'terminal/reveal', path: 'src/app.txt' }, location.origin),
    );
  const focused = await wait(() =>
    page.evaluate(
      folder =>
        document.activeElement?.closest?.('.kit-projects-row')?.getAttribute('data-path') === 'src/app.txt' &&
        !!document.activeElement.closest(`[data-root="${folder}"]`),
      REPO,
    ),
  );
  const expanded = (await root(REPO).getAttribute('aria-expanded')) === 'true';
  check(
    'project folders tree: «Show in Projects» from the panel’s terminal (D102) — its folder’s collapsed root expands, the path’s row is focused in it; the address and the open file stay',
    folded.ok && framed.ok && focused.ok && expanded && (await hashOf(page)) === hashBefore,
    `folded ${folded.ok}; frame ${framed.ok}; focused ${focused.ok}; expanded ${expanded}; ${await hashOf(page)}`,
  );
  if ((await terminalSwitch.getAttribute('aria-pressed')) === 'true') await terminalSwitch.click();

  // ---- 8. the switch to one folder at a time: the folder button on the current folder, the same file, kept ----------
  const rootsBefore = await rootsNow();
  await page.locator('[data-folder-view="one"]').click();
  const button = page.locator('[data-project-folder-button]');
  await button.waitFor({ timeout: 10_000 });
  const shown = await button.getAttribute('data-folder');
  const own = await wait(async () => (await read(page, `projects.settings.${mono}`))?.folderView === 'one');
  const sameFile = (await hashOf(page)) === `#/projects/${mono}~${beta}/README.md`;
  await sleep(300);
  await shoot(page, 'project-folders-tree-05-one-folder-view.png');
  check(
    'project folders tree: «One folder at a time» — the folder button on the current folder, the same file; projects.settings.<id> keeps folderView one',
    shown === beta && own.ok && sameFile && (await page.locator('[data-root]').count()) === 0,
    `button ${shown}; record ${JSON.stringify(await read(page, `projects.settings.${mono}`))}; ${await hashOf(page)}`,
  );

  // ---- 9. back with the folder button's row: the tree, its roots as they were -----------------------------------------
  await button.click();
  await page.locator('[data-project-folder-menu] [data-item="show-tree"]').click();
  await root(beta).waitFor({ timeout: 10_000 });
  const rootsAfter = await rootsNow();
  const ownTree = await wait(async () => (await read(page, `projects.settings.${mono}`))?.folderView === 'tree');
  check(
    'project folders tree: «Show all folders in one tree» in the folder button’s menu — the tree again, the roots collapsed as they were',
    JSON.stringify(rootsAfter) === JSON.stringify(rootsBefore) && ownTree.ok,
    `before ${JSON.stringify(rootsBefore)}; after ${JSON.stringify(rootsAfter)}`,
  );

  // ---- 10. the section's default: a project with no value of its own follows it; one with its own does not ---------
  await page.evaluate(k => chrome.storage.local.set({ [k]: { version: 1, folderView: 'one' } }), DEFAULTS);
  const mono2 = await createProjectEntity(page, 'Mono 2');
  made.projects.push(mono2);
  await addListed(mono2, alpha);
  await addListed(mono2, beta);
  const oneView = await page.locator('[data-project-folder-button]').waitFor({ timeout: 10_000 }).then(yes, no);
  const mono2Roots = await page.locator('[data-root]').count();
  await go(`#/projects/${mono}`);
  const monoTree = await root(alpha).waitFor({ timeout: 10_000 }).then(yes, no);
  check(
    'project folders tree: the section’s default «One folder at a time» — a new project of two folders shows one at a time; Mono (its own tree) stays one tree',
    oneView && mono2Roots === 0 && monoTree,
    `Mono 2: folder button ${oneView}, roots ${mono2Roots}; Mono tree ${monoTree}`,
  );
  await page.evaluate(k => chrome.storage.local.remove(k), DEFAULTS);

  // ---- 11. a project of one folder: no root, no switch ----------------------------------------------------------------
  await go(`#/projects/${REPO}`);
  await page.getByRole('tree', { name: 'Files' }).locator('[data-path="src"]').waitFor({ timeout: 15_000 });
  check(
    'project folders tree: repo, a project of one folder — no root, no switch, in either view',
    (await page.locator('[data-root]').count()) === 0 &&
      (await page.locator('[data-folder-view-switch]').count()) === 0 &&
      (await page.locator('[data-project-folder-button]').count()) === 0,
    `roots ${await page.locator('[data-root]').count()}; switch ${await page.locator('[data-folder-view-switch]').count()}`,
  );
};
