// A project's parts (project-parts §12.2), in the built extension, run by scripts/e2e-projects.mjs after the step of a
// project as one thing: folders many to many — one added by its path to a project without a folder (the companion
// called with the folder only), a second one other projects hold (they keep it), one at a time with the folder button
// and `~` in the address, the folder's memory shared with the project of its id, the terminal panel's way back, a
// folder's id leading to its project, one taken away and given back with «Undo»; a folder-only project taken in with
// its folder («Also remove…»), and not when the box is cleared; a folder no project holds in the list; two projects
// merged and an old address leading to the one that stayed, «Undo». And «Links» closing with Escape wherever the focus
// is in it (the backlog's «Escape не закрывает окошко «Links»»). Everything of Chrome is read through the API from a page
// of ours. The waits are polls with a limit only against a hang.
//
// The network is the step's own: the invented sites are `*.parts.localhost`, served by a server of the step's on the
// loopback; any other http(s) request is said. Screenshots: project-parts-*.png.

/* global document, chrome, location */

import { createServer } from 'node:http';
import { TRUSTED_ROOT } from './companion.mjs';
import { createProjectEntity } from './projectEntity.mjs';

const REPO = 'p_abcdefgh23';
const HOSTILE = 'p_hostile001';
const ENTITIES = 'projects.entities';
/** project-settings' record of the section's defaults (project-folders-tree reads its `folderView`). */
const DEFAULTS = 'projects.defaults';
const INVENTED = /(^|\.)parts\.localhost$/;

/** The check of this step that also runs alone (PROJECTS_ALONE): it runs the whole step from the short way. */
export const PROJECT_PARTS_ALONE =
  'project parts: a folder added by its path to a project without one — the companion called with the folder only';

/** The invented sites' server, on the loopback at a port the system gives: every request answered, kept. */
const inventedSites = () =>
  new Promise(resolve => {
    const asked = [];
    const server = createServer((request, response) => {
      asked.push({ host: request.headers.host, path: request.url });
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      response.end(`<!doctype html><title>Site ${request.url}</title><p>a site`);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, asked, port: server.address().port }));
  });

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

const entitiesOf = page => page.evaluate(k => chrome.storage.local.get(k).then(r => r[k] ?? null), ENTITIES);
const foldersOf = async (page, id) =>
  ((await entitiesOf(page))?.projects ?? []).find(p => p.id === id)?.folders?.map(f => f.id) ?? null;
const hashOf = page => page.evaluate(() => location.hash);
/** A wait's outcome as a boolean: `.then(...yesNo)`. */
const yesNo = [() => true, () => false];

export const runProjectParts = async options => {
  const { ctx, page, check, waitState, open, command } = options;
  const sites = await inventedSites();
  const elsewhere = [];
  const heard = request => {
    const url = request.url();
    if (/^https?:/.test(url) && !INVENTED.test(new URL(url).hostname)) elsewhere.push(url);
  };
  ctx.on('request', heard);
  const made = { projects: [], folders: [] };
  // This step checks the view «One folder at a time» (project-parts §4.3): the section's default says it for its
  // projects of several folders (project-settings' record; project-folders-tree's built-in is the tree), put back after.
  const defaults = await page
    .evaluate(async key => {
      const before = (await chrome.storage.local.get(key))[key] ?? null;
      await chrome.storage.local.set({ [key]: { version: 1, folderView: 'one' } });
      return before;
    }, DEFAULTS)
    .catch(() => null);
  try {
    await partsChecks({ ...options, sites, elsewhere, made });
  } catch (error) {
    // A step that stops here would stop every step after it: said as a failed check, and the page put back.
    check(
      'project parts: the step runs to its end',
      false,
      String(error)
        .split('\n')
        .filter(line => line.trim())
        .slice(0, 3)
        .join(' / '),
    );
  } finally {
    ctx.off('request', heard);
    sites.server.closeAllConnections();
    await new Promise(done => sites.server.close(done));
  }
  const next = page.isClosed() ? await open('#/projects') : page;
  await next.bringToFront();
  // A dialog or menu a stopped step left open would stand over the steps after it.
  for (let n = 0; n < 2; n++) await next.keyboard.press('Escape').catch(() => undefined);
  // As the steps after this one found the extension: none of this step's projects, none of its folders with the
  // companion, repo holding its own folder.
  for (const folder of made.folders) command({ call: { method: 'project.remove', params: { project: folder } } });
  await next
    .evaluate(
      async ([entities, ids, folders]) => {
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
          ids.flatMap(id => [`projects.links.${id}`, `projects.mark.${id}`, `projects.shownFolder.${id}`]),
        );
      },
      [ENTITIES, made.projects, made.folders],
    )
    .catch(() => undefined);
  await next
    .evaluate(
      ([key, before]) =>
        before === null ? chrome.storage.local.remove(key) : chrome.storage.local.set({ [key]: before }),
      [DEFAULTS, defaults],
    )
    .catch(() => undefined);
  await next.evaluate(() => (location.hash = '#/projects'));
  await next.locator('.kit-projects').waitFor({ timeout: 15_000 });
  await waitState(next, 'ready', 40_000).catch(error =>
    check('project parts: the page handed back is connected again', false, String(error).split('\n')[0]),
  );
  return next;
};

const partsChecks = async ({ page, check, shoot, sleep, waitState, logOf, sites, elsewhere, made }) => {
  const wait = (probe, limit) => until(sleep, probe, limit);
  const at = name => `http://${name}.parts.localhost:${sites.port}/`;
  const go = async hash => {
    await page.evaluate(h => (location.hash = h), hash);
    await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
  };
  /** Each menu asked, in order — what a stopped step says. */
  const tries = [];
  /**
   * The project's menu «⋯» and one of its items, until what it opens is there: asked again when a blur of the window
   * closed the menu (project-entity's known blur) — before its item was found, or while it was pressed.
   */
  const menuItem = async (item, opens) => {
    const [yes, no] = yesNo;
    for (let n = 0; n < 3; n++) {
      await page.locator('[data-project-menu]').first().click();
      const pressed = await page.locator(`[role="menu"] [data-item="${item}"]`).click({ timeout: 3_000 }).then(yes, no);
      const opened = pressed && (await page.locator(opens).waitFor({ timeout: 3_000 }).then(yes, no));
      tries.push(`${item}#${n}${pressed ? '' : ' missed'}${opened ? '' : ' unopened'}`);
      if (opened) return;
      await page.keyboard.press('Escape');
    }
    throw new Error(`the project's menu did not open ${item}`);
  };
  /** The folder button's menu, and one of its rows or items. */
  const folderMenu = async target => {
    await page.locator('[data-project-folder-button]').click();
    const menu = page.locator('[data-project-folder-menu]');
    await menu.waitFor({ timeout: 5_000 });
    await menu.locator(target).click();
  };
  const addFolderDialog = async () => {
    await menuItem('add-folder', '[data-project-folder-dialog]');
    const dialog = page.locator('[data-project-folder-dialog]');
    await dialog.waitFor({ timeout: 5_000 });
    return dialog;
  };
  /** The companion's calls since `from` that name a project or folder (those whose parameters the host logs). */
  const namedSince = from =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.type === 'call' && typeof r.params?.project === 'string')
      .map(r => `${r.method}:${r.params.project}`);
  /** The folder the companion added last for a path inside the trusted folder (its list, read on the page). */
  const addByPath = async (dialogOpen, name) => {
    await dialogOpen.locator('[data-add-by-path]').click();
    const path = page.getByRole('dialog', { name: 'Add a folder' });
    await path.getByLabel('Full path of the folder').fill(`${TRUSTED_ROOT}/${name}`);
    await path.getByRole('button', { name: 'Add', exact: true }).click();
    await path.waitFor({ state: 'hidden', timeout: 10_000 });
  };
  await page.bringToFront();
  await go('#/projects');
  await waitState(page, 'ready', 20_000);

  // ---- 1. «Docs», a project without a folder, with one link ------------------------------------------------------------
  const docs = await createProjectEntity(page, 'Docs');
  made.projects.push(docs);
  await page.evaluate(
    ([id, url]) =>
      chrome.storage.local.set({
        [`projects.links.${id}`]: { version: 1, links: [{ id: 'l_aaaaaaaaaa', name: 'Docs site', url }] },
      }),
    [docs, at('docs')],
  );

  // ---- 2. a folder by its path: the companion called with the folder only ---------------------------------------------
  const logFrom = logOf().length;
  let dialog = await addFolderDialog();
  await shoot(page, 'project-parts-01-add-folder.png');
  await addByPath(dialog, 'parts-docs');
  const first = await wait(async () => (await foldersOf(page, docs))?.[0]);
  if (first.value) made.folders.push(first.value);
  await page.locator('[data-project-folder-button], .kit-projects-bar-path').first().waitFor({ timeout: 15_000 });
  const tree = page.getByRole('tree', { name: 'Files' });
  await tree.locator('[data-path="README.md"]').click({ timeout: 15_000 });
  await wait(async () => (await hashOf(page)).includes('README.md'));
  // The file read: a call whose parameters the scripted companion logs.
  await wait(() =>
    logOf()
      .slice(logFrom)
      .some(r => r.event === 'in' && r.method === 'file.read'),
  );
  await go('#/projects');
  // Left: what the folder's page kept is written (under the folder's id, never the project's).
  const kept = await wait(() =>
    page.evaluate(
      ([folder, id]) =>
        chrome.storage.local
          .get([`projects.state.${folder}`, `projects.state.${id}`])
          .then(r => Object.keys(r).length > 0 && Object.keys(r)),
      [first.value, docs],
    ),
  );
  const stored = kept.value || [];
  const named = namedSince(logFrom);
  const methods = [
    ...new Set(
      logOf()
        .slice(logFrom)
        .filter(r => r.event === 'in')
        .map(r => r.method),
    ),
  ];
  // The calls of the other tabs the steps before left open name their own folders: no call names a project `e_…`.
  check(
    PROJECT_PARTS_ALONE,
    first.ok &&
      named.some(n => n.endsWith(`:${first.value}`)) &&
      !named.some(n => n.includes(':e_')) &&
      stored.length === 1 &&
      stored[0] === `projects.state.${first.value}`,
    `folder ${first.value}; calls naming one ${[...new Set(named)].join(', ')}; asked ${methods.join(', ')}; memory ${stored.join(', ')}`,
  );

  // ---- 3. a second folder, one repo holds: repo keeps it; the box only for a project of nothing of its own ------------
  await go(`#/projects/${docs}`);
  dialog = await addFolderDialog();
  const repoRow = dialog.locator(`[data-dialog-folder="${REPO}"]`);
  await repoRow.waitFor({ timeout: 5_000 });
  const repoKeeps = await page.evaluate(
    async ([entities, id]) => {
      const all = await chrome.storage.local.get([entities, `projects.links.${id}`]);
      const repo = all[entities]?.projects?.find(p => p.id === id);
      return !!repo && (repo.named || repo.made === 'page' || (all[`projects.links.${id}`]?.links?.length ?? 0) > 0);
    },
    [ENTITIES, REPO],
  );
  // Its boxes are known once the dialog has read the projects that hold its folders.
  await page.locator('[data-project-folder-dialog][data-holders-read]').waitFor({ timeout: 10_000 });
  const repoBox = await repoRow.locator('[data-absorb]').count();
  const inProjects = await repoRow.locator('[data-in-projects]').innerText();
  // The box would take repo away: cleared, whatever it says, so that repo stays for the steps after this one.
  if (repoBox) await repoRow.locator('[data-absorb] [role="checkbox"]').click();
  await dialog.locator(`[data-add-folder="${REPO}"]`).click();
  const two = await wait(async () => (await foldersOf(page, docs))?.length === 2);
  await page.locator('[data-project-folder-button]').waitFor({ timeout: 10_000 });
  check(
    'project parts: a second folder repo holds is Docs’ too, repo keeps it; the box «Also remove…» only for a project with nothing of its own',
    two.ok &&
      JSON.stringify(await foldersOf(page, REPO)) === JSON.stringify([REPO]) &&
      (repoBox === 1) === !repoKeeps &&
      inProjects.startsWith('in '),
    `Docs ${JSON.stringify(await foldersOf(page, docs))}; repo keeps ${repoKeeps}, box ${repoBox}; «${inProjects}»`,
  );

  // ---- 4. one folder at a time: the button, `~` in the address, the folder's memory shared with repo ----------------
  await folderMenu(`[data-folder="${REPO}"]`);
  const onRepo = await wait(async () => (await hashOf(page)).startsWith(`#/projects/${docs}~${REPO}`));
  await tree.locator('[data-path="src"]').waitFor({ timeout: 15_000 });
  await page.locator('[data-project-folder-button]').click();
  await page.locator('[data-project-folder-menu]').waitFor({ timeout: 5_000 });
  await shoot(page, 'project-parts-02-folder-switcher.png');
  await page.keyboard.press('Escape');
  // A file opened here is the folder's memory: the project of the folder's id opens on it too.
  await tree.locator('[data-path="docs"]').waitFor({ timeout: 10_000 });
  if (!(await tree.locator('[data-path="docs/readme.md"]').isVisible()))
    await tree.locator('[data-path="docs"]').click();
  await tree.locator('[data-path="docs/readme.md"]').click({ timeout: 10_000 });
  const file = await wait(async () => decodeURIComponent(await hashOf(page)).split(`#/projects/${docs}~${REPO}/`)[1]);
  // The page shows it (the tree marks the open file): it is the folder's open file now.
  await tree
    .locator('[data-path="docs/readme.md"][aria-selected="true"]')
    .waitFor({ timeout: 10_000 })
    .catch(() => undefined);
  await sleep(300);
  await go('#/projects');
  const memory = await wait(() =>
    page.evaluate(
      id => chrome.storage.local.get(`projects.state.${id}`).then(r => r[`projects.state.${id}`]?.file),
      REPO,
    ),
  );
  await go(`#/projects/${REPO}`);
  const same = await wait(async () => decodeURIComponent(await hashOf(page)) === `#/projects/${REPO}/${file.value}`);
  check(
    'project parts: the folder button chooses repo — `~` in the address, its tree; the project repo opens on the same file (the folder’s memory)',
    onRepo.ok && file.ok && same.ok,
    `${await hashOf(page)}; file ${file.value}; repo's memory ${JSON.stringify(memory.value)}`,
  );

  // ---- 5. the terminal panel: the folder's shells, the project's page to come back to -------------------------------
  await go(`#/projects/${docs}~${REPO}`);
  await waitState(page, 'ready');
  const tiles = await page.evaluate(id => chrome.storage.local.get(`projects.tiles.${id}`), REPO);
  const terminalSwitch = page
    .locator('.kit-projects-switches')
    .getByRole('button', { name: 'Terminal', exact: true })
    .and(page.locator('[aria-pressed]'));
  // The folder's tiles are repo's too: the steps before may have left its terminal shown.
  const shown = (await terminalSwitch.getAttribute('aria-pressed')) === 'true';
  if (!shown) await terminalSwitch.click();
  const frame = page.locator('iframe.kit-projects-terminal-frame');
  await frame.waitFor({ timeout: 15_000 });
  const src = await frame.getAttribute('src');
  if (!shown) await terminalSwitch.click();
  await page.evaluate(
    ([id, kept]) =>
      kept[`projects.tiles.${id}`] === undefined
        ? chrome.storage.local.remove(`projects.tiles.${id}`)
        : chrome.storage.local.set(kept),
    [REPO, tiles],
  );
  check(
    'project parts: the terminal of repo on Docs’ page: its shells in the folder, «Go to terminal» back to Docs~repo (home)',
    !!src && src.includes(`project=${REPO}`) && src.includes(`home=${docs}`),
    src ?? 'no frame',
  );

  // ---- 6. a folder's id leads to the project that holds it -----------------------------------------------------------
  await go(`#/projects/${first.value}`);
  const toDocs = await wait(async () => (await hashOf(page)).startsWith(`#/projects/${docs}`));
  check(
    'project parts: the address of a folder only Docs holds leads to Docs (the folder after `~`)',
    toDocs.ok,
    await hashOf(page),
  );

  // ---- 7. a folder taken away and given back --------------------------------------------------------------------------
  await go(`#/projects/${docs}~${REPO}`);
  await folderMenu('[data-item="remove-folder"]');
  const one = await wait(async () => (await foldersOf(page, docs))?.length === 1);
  await wait(async () => (await page.locator('[data-project-folder-button]').count()) === 0);
  const buttonGone = (await page.locator('[data-project-folder-button]').count()) === 0;
  const repoStill = JSON.stringify(await foldersOf(page, REPO)) === JSON.stringify([REPO]);
  await page.locator('[data-project-parts-undo]').click();
  const back = await wait(async () => (await foldersOf(page, docs))?.length === 2);
  check(
    'project parts: «Remove repo from this project» — Docs has one folder and no folder button, repo keeps its folder; «Undo» gives it back',
    one.ok && buttonGone && repoStill && back.ok,
    `after Undo ${JSON.stringify(await foldersOf(page, docs))}`,
  );

  // ---- 8. a folder-only project taken in with its folder, and not with the box cleared --------------------------------
  const addFromList = async name => {
    await go('#/projects');
    await page.getByRole('button', { name: /^Add a folder/ }).click();
    const path = page.getByRole('dialog', { name: 'Add a folder' });
    await path.getByLabel('Full path of the folder').fill(`${TRUSTED_ROOT}/${name}`);
    await path.getByRole('button', { name: 'Add', exact: true }).click();
    const id = await wait(async () => /^#\/projects\/(p_[a-z0-9]{10})$/.exec(await hashOf(page))?.[1]);
    if (id.value) made.folders.push(id.value);
    // It became a project by itself (the registry follows the companion's list).
    await wait(async () => (await foldersOf(page, id.value))?.[0] === id.value);
    return id.value;
  };
  const lone = await addFromList('parts-notes');
  const more = await addFromList('parts-more');
  const notes = await createProjectEntity(page, 'Notes');
  made.projects.push(notes);
  dialog = await addFolderDialog();
  const box = dialog.locator(`[data-dialog-folder="${lone}"] [data-absorb] [role="checkbox"]`);
  await box.waitFor({ timeout: 5_000 });
  const ticked = await box.getAttribute('aria-checked');
  await dialog.locator(`[data-add-folder="${lone}"]`).click();
  const taken = await wait(async () => !((await entitiesOf(page))?.projects ?? []).some(p => p.id === lone));
  await go(`#/projects/${lone}`);
  const leads = await wait(async () => (await hashOf(page)).startsWith(`#/projects/${notes}`));
  await go(`#/projects/${notes}`);
  dialog = await addFolderDialog();
  const second = dialog.locator(`[data-dialog-folder="${more}"] [data-absorb] [role="checkbox"]`);
  await second.click();
  await dialog.locator(`[data-add-folder="${more}"]`).click();
  const both = await wait(
    async () => ((await entitiesOf(page))?.projects ?? []).filter(p => p.folders.some(f => f.id === more)).length === 2,
  );
  check(
    'project parts: «Also remove the project …» ticked for a folder-only project — it goes, its address leads to Notes; cleared — both keep the folder',
    ticked === 'true' && taken.ok && leads.ok && both.ok,
    `box ${ticked}; ${await hashOf(page)}`,
  );

  // ---- a folder no project holds: the list's group, «Make a project» ---------------------------------------------------
  await go(`#/projects/${notes}~${lone}`);
  await folderMenu(`[data-folder="${lone}"]`).catch(() => undefined);
  await folderMenu('[data-item="remove-folder"]');
  await wait(async () => (await entitiesOf(page))?.detached?.includes(lone));
  await go('#/projects');
  const free = page.locator(`[data-group="folders-free"] [data-free-folder="${lone}"]`);
  const listed = await free.waitFor({ timeout: 10_000 }).then(
    () => true,
    () => false,
  );
  await shoot(page, 'project-parts-03-folders-free.png');
  if (listed) await free.locator(`[data-make-project="${lone}"]`).click();
  const remade = await wait(
    async () => /^#\/projects\/[pe]_[a-z0-9]+$/.test(await hashOf(page)) && (await hashOf(page)),
  );
  const remadeId = remade.value?.slice('#/projects/'.length);
  if (remadeId) made.projects.push(remadeId);
  check(
    'project parts: a folder taken from its last project is in «Folders not in a project»; «Make a project» makes one of it',
    listed && remade.ok && JSON.stringify(await foldersOf(page, remadeId)) === JSON.stringify([lone]),
    `${remade.value}`,
  );

  // ---- 9. two projects merged: what comes said first, an old address leading here, «Undo» ----------------------------
  const docs2 = await createProjectEntity(page, 'Docs 2');
  made.projects.push(docs2);
  await page.evaluate(
    ([id, a, b]) =>
      chrome.storage.local.set({
        [`projects.links.${id}`]: {
          version: 1,
          links: [
            { id: 'l_bbbbbbbbbb', name: 'Docs site', url: a },
            { id: 'l_cccccccccc', name: 'Other site', url: b },
          ],
        },
      }),
    [docs2, at('docs'), at('other')],
  );
  dialog = await addFolderDialog();
  const hostileBox = dialog.locator(`[data-dialog-folder="${HOSTILE}"] [data-absorb] [role="checkbox"]`);
  await page.locator('[data-project-folder-dialog][data-holders-read]').waitFor({ timeout: 10_000 });
  if (await hostileBox.count()) await hostileBox.click();
  await dialog.locator(`[data-add-folder="${HOSTILE}"]`).click();
  await wait(async () => (await foldersOf(page, docs2))?.[0] === HOSTILE);
  await go(`#/projects/${docs}`);
  // The page shows Docs before its menu is asked: the tab's title says the new project at once, while the bar of the
  // one left (Docs 2's, with its menu) can stand a moment longer — the switcher's name says which bar is there.
  const onDocs = await page
    .waitForFunction(() => document.querySelector('[data-project-switcher]')?.textContent?.trim() === 'Docs', null, {
      timeout: 10_000,
    })
    .then(...yesNo);
  if (!onDocs) {
    const bar = await page.evaluate(() => document.querySelector('[data-project-switcher]')?.textContent ?? 'none');
    throw new Error(
      `the page did not show Docs: ${await hashOf(page)}; the bar's name ${bar}; «${await page.title()}»`,
    );
  }
  const merge = page.locator('[data-project-merge]');
  // A «Merge…» window open already (another project's) is said and closed: the one asked here is Docs'.
  const before = (await merge.isVisible()) ? await merge.locator('h2').textContent() : null;
  if (before !== null) {
    await page.keyboard.press('Escape');
    await merge.waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => undefined);
  }
  await menuItem('merge', '[data-project-merge]');
  const offered = merge.locator(`[data-project="${docs2}"]`);
  if (!(await offered.waitFor({ timeout: 10_000 }).then(...yesNo))) {
    const said = await merge.evaluate(d => ({
      title: d.querySelector('h2')?.textContent,
      rows: [...d.querySelectorAll('[data-project]')].map(r => r.getAttribute('data-project')),
    }));
    const kept = ((await entitiesOf(page))?.projects ?? []).map(p => p.id);
    throw new Error(
      `Docs 2 (${docs2}) not offered: ${JSON.stringify(said)}; open before ${before}; menus ${tries.join(',')}; the registry ${JSON.stringify(kept)}`,
    );
  }
  await offered.click();
  await wait(async () => (await merge.locator('[data-merge-lines] li').count()) > 0);
  const lines = await merge.locator('[data-merge-lines] li').allInnerTexts();
  await shoot(page, 'project-parts-04-merge.png');
  const untouched = ((await entitiesOf(page))?.projects ?? []).some(p => p.id === docs2);
  await merge.locator('[data-merge-run]').click();
  const merged = await wait(async () => !((await entitiesOf(page))?.projects ?? []).some(p => p.id === docs2));
  const mergedFolders = await foldersOf(page, docs);
  const mergedLinks = await page.evaluate(
    id => chrome.storage.local.get(`projects.links.${id}`).then(r => r[`projects.links.${id}`]?.links?.length ?? 0),
    docs,
  );
  await go(`#/projects/${docs2}`);
  const leadsHere = await wait(async () => (await hashOf(page)).startsWith(`#/projects/${docs}`));
  await page.locator('[data-project-parts-undo]').click();
  const undone = await wait(async () => JSON.stringify(await foldersOf(page, docs2)) === JSON.stringify([HOSTILE]));
  check(
    'project parts: «Merge…» says the folders and links first; Docs gets Docs 2’s folder and its one new link; Docs 2’s address leads to Docs; «Undo» brings both back',
    untouched &&
      lines.some(l => l.includes('keeps') && l.includes('gets')) &&
      lines.some(l => l.includes('1 moves here') && l.includes('1 is here already')) &&
      merged.ok &&
      mergedFolders?.includes(HOSTILE) &&
      mergedLinks === 2 &&
      leadsHere.ok &&
      undone.ok &&
      JSON.stringify(await foldersOf(page, docs)) !== JSON.stringify(mergedFolders),
    `${lines.join(' / ')}; folders ${JSON.stringify(mergedFolders)}, links ${mergedLinks}; menus ${tries.join(',')}${
      before === null ? '' : `; open before: ${before}`
    }`,
  );

  // ---- «Links» closes with Escape wherever the focus is in it (backlog) ----------------------------------------------
  await go(`#/projects/${docs}`);
  await waitState(page, 'ready');
  const closesFrom = async (label, focus) => {
    await page.locator('[data-project-links]').click();
    const popup = page.locator('[data-project-links-popup]');
    await popup.waitFor({ timeout: 5_000 });
    await focus(popup);
    const focused = await page.evaluate(() => {
      const e = document.activeElement;
      return e ? `${e.tagName.toLowerCase()}${e.getAttribute('data-project-link') ? '[link]' : ''}` : 'none';
    });
    await page.keyboard.press('Escape');
    const closed = await popup.waitFor({ state: 'hidden', timeout: 3_000 }).then(
      () => true,
      () => false,
    );
    if (!closed) await page.keyboard.press('Escape');
    await popup.waitFor({ state: 'hidden', timeout: 3_000 }).catch(() => undefined);
    return `${label} (${focused}): ${closed ? 'closed' : 'open'}`;
  };
  const activeOf = () =>
    page.evaluate(() => {
      const e = document.activeElement;
      return e
        ? `${e.tagName.toLowerCase()}${e.hasAttribute('data-project-links') ? '[Links]' : ''}${e.className ? `.${String(e.className).split(' ')[0]}` : ''}`
        : 'none';
    });
  const escapes = [];
  const after = [];
  for (const [label, focus] of [
    ['a row', popup => popup.locator('.kit-projects-project-links-row').first().focus()],
    ['the address field', popup => popup.locator('input').first().focus()],
    ['a button', popup => popup.locator('button:not(.kit-projects-project-links-row)').first().focus()],
  ]) {
    escapes.push(await closesFrom(label, focus));
    // Radix gives the focus back to the button a turn after the list goes.
    after.push(
      (await wait(async () => ((await activeOf()).includes('[Links]') ? '[Links]' : null), 2_000)).value ??
        (await activeOf()),
    );
  }
  check(
    'project parts: «Links» closes with one Escape with the focus on a row, in the address field and on a button; the focus goes back to «Links»',
    escapes.every(e => e.endsWith('closed')) && after.every(a => a.includes('[Links]')),
    `${escapes.join('; ')}; the focus after: ${after.join(', ')}`,
  );
  // The editor's own page is a frame: a key pressed in it never reaches this page. A file open, «Links» open, the
  // editor clicked.
  await go(`#/projects/${docs}~${REPO}/${encodeURIComponent('docs/readme.md')}`);
  await waitState(page, 'ready');
  const editor = page.locator('iframe.kit-projects-frame');
  const framed = await editor.waitFor({ state: 'visible', timeout: 15_000 }).then(
    () => true,
    () => false,
  );
  await page.locator('[data-project-links]').click();
  const popup = page.locator('[data-project-links-popup]');
  await popup.waitFor({ timeout: 5_000 });
  if (framed) await editor.click({ position: { x: 40, y: 40 }, timeout: 5_000 }).catch(() => undefined);
  // The focus goes into the frame; the list closes a turn after the window says so.
  const openAfterClick = await popup.waitFor({ state: 'hidden', timeout: 2_000 }).then(
    () => false,
    () => true,
  );
  await page.keyboard.press('Escape');
  const openAfterEscape = await popup.waitFor({ state: 'hidden', timeout: 2_000 }).then(
    () => false,
    () => true,
  );
  if (openAfterEscape)
    await page
      .locator('[data-project-links]')
      .click()
      .catch(() => undefined);
  // What swallowed Escape (backlog): with «Links» open, a click into the editor's frame — a press outside Radix never
  // hears — left the list open and the keyboard in the frame, where no key reaches the page. Now the list closes.
  check(
    'project parts: «Links» open, a click into the editor’s frame closes it (a press outside; Escape pressed in the frame never reaches the page)',
    framed && !openAfterClick && !openAfterEscape,
    `editor shown ${framed}; open after the click ${openAfterClick}; open after Escape ${openAfterEscape}; focus ${await activeOf()}`,
  );

  // ---- 11. nothing asked of anywhere but the step's own sites --------------------------------------------------------
  check(
    'project parts: no request left for anywhere but the step’s own sites',
    elsewhere.length === 0,
    elsewhere.join(' '),
  );
};
