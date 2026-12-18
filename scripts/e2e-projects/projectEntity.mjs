// A project is one thing (project-entity §12.3), in the built extension, run by scripts/e2e-projects.mjs after the steps
// of a project's tabs: the registry of projects built from what the extension kept — nothing lost, the companion's
// folders the projects of the same ids —; «New project» making a project of this browser that never reaches the
// companion; its parts — its links on its page, its mark on its tab, a new window, Reopen —, the switcher, the palette,
// the toolbar menu saving a tab to it; renaming it, and a project with a folder, and giving the folder's name back;
// removing it at once and «Undo»; the projects without the companion and the companion back. In a browser of its own:
// the first run of the new build over an older one's records (nothing moved), a project's tab group for a project made
// here, and a folder the companion stops listing (a project with links stays without it). Everything of Chrome is read
// through the API from a page of ours; the tab strip itself is not seen by the test's tools. The waits are polls with a
// limit only against a hang.
//
// The network is the step's own: the invented sites are `*.entity.localhost` (Chrome takes any `*.localhost` to the
// machine itself), served by a server of the step's on the loopback; any other http(s) request is said. Screenshots:
// project-entity-*.png.

/* global document, chrome, location, history -- page.evaluate callbacks run in the pages */

import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { projectTabGroupMenuOn } from './projectTabGroup.mjs';

const REPO = 'p_abcdefgh23';
const HOSTILE = 'p_hostile001';
const ENTITIES = 'projects.entities';
const RECENT = 'projects.recent';
const INVENTED = /(^|\.)entity\.localhost$/;
const SAVE_LABEL = 'Save the tab you are on to a project from the toolbar menu';
const GROUPS_LABEL = 'Keep each project’s tabs in a tab group';
/** The methods a folder's page asks of the companion as it opens: none of them for a project without a folder. */
const FOLDER_METHODS = ['project.state', 'git.status', 'events.subscribe'];

/** The check of this step that also runs alone (PROJECTS_ALONE): it runs the whole step from the short way. */
export const PROJECT_ENTITY_ALONE =
  'project entity: «New project» makes a project of this browser, never asked of the companion';

/** The invented sites' server, on the loopback at a port the system gives: every request answered, kept. */
const inventedSites = () =>
  new Promise(resolve => {
    const asked = [];
    const server = createServer((request, response) => {
      asked.push({ host: request.headers.host, path: request.url });
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      response.end(`<!doctype html><title>Tracker ${request.url}</title><p>the tracker`);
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

const storageOf = (page, keys) => page.evaluate(k => chrome.storage.local.get(k), keys);
const allKeys = page => page.evaluate(() => chrome.storage.local.get(null).then(r => Object.keys(r)));
const entitiesOf = page => page.evaluate(k => chrome.storage.local.get(k).then(r => r[k]?.projects ?? null), ENTITIES);

/**
 * «New project» from the list (a helper the steps of project-parts, project-from-open-tabs and project-settings take):
 * the list's button, the name, «Create»; the project's id once its page is open.
 */
export const createProjectEntity = async (page, name) => {
  await page.evaluate(() => (location.hash = '#/projects'));
  await page.locator('a[data-new-project]').first().click();
  await page.waitForFunction(() => location.hash === '#/projects/new', null, { timeout: 10_000 });
  const field = page.locator('[data-new-project-name]');
  await field.fill(name);
  await page.locator('[data-new-project-create]').click();
  await page.waitForFunction(() => /^#\/projects\/e_[a-z2-7]{10}$/.test(location.hash), null, { timeout: 10_000 });
  await page.locator('[data-project-parts]').waitFor({ timeout: 10_000 });
  return page.evaluate(() => location.hash.slice('#/projects/'.length));
};

/** The page's theme by the system's scheme (`data-mode` says which it drew). */
const scheme = async (page, mode) => {
  await page.emulateMedia({ colorScheme: mode });
  await page
    .waitForFunction(m => document.documentElement.getAttribute('data-mode') === m, mode, { timeout: 5_000 })
    .catch(() => undefined);
};

export const runProjectEntity = async options => {
  const { ctx, page, check, waitState, open } = options;
  const sites = await inventedSites();
  const elsewhere = [];
  const heard = request => {
    const url = request.url();
    if (/^https?:/.test(url) && !INVENTED.test(new URL(url).hostname)) elsewhere.push(url);
  };
  ctx.on('request', heard);
  const opened = [];
  const made = { id: null };
  try {
    await entityChecks({ ...options, sites, opened, elsewhere, made });
  } catch (error) {
    // A step that stops here would stop every step after it: said as a failed check, and the page put back.
    check(
      'project entity: the step runs to its end',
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
    for (const p of opened) await p.close().catch(() => undefined);
  }
  const next = page.isClosed() ? await open('#/projects') : page;
  await next.bringToFront();
  // As the steps after this one found the extension: no project of this step, saving tabs off, repo by its folder's name.
  await next
    .evaluate(
      async ([entities, recent, id]) => {
        await chrome.permissions.remove({ permissions: ['activeTab'] });
        if (!id) return;
        const kept = (await chrome.storage.local.get(entities))[entities];
        if (kept?.projects)
          await chrome.storage.local.set({
            [entities]: { ...kept, projects: kept.projects.filter(p => p.id !== id) },
          });
        const list = (await chrome.storage.local.get(recent))[recent];
        if (list?.projects)
          await chrome.storage.local.set({ [recent]: { ...list, projects: list.projects.filter(p => p.id !== id) } });
        await chrome.storage.local.remove([`projects.links.${id}`, `projects.mark.${id}`]);
      },
      [ENTITIES, RECENT, made.id],
    )
    .catch(() => undefined);
  await next.evaluate(() => (location.hash = '#/projects'));
  await next.locator('.kit-projects').waitFor({ timeout: 15_000 });
  await waitState(next, 'ready', 40_000).catch(async error => {
    const state = await next
      .locator('.kit-projects')
      .getAttribute('data-connection')
      .catch(() => null);
    check(
      'project entity: the page handed back is connected again',
      false,
      `${state}; ${String(error).split('\n')[0]}`,
    );
  });
  return next;
};

const entityChecks = async ({
  ctx,
  cdp,
  base,
  page,
  check,
  shoot,
  sleep,
  waitState,
  logOf,
  sites,
  opened,
  elsewhere,
  made,
}) => {
  const wait = (probe, limit) => until(sleep, probe, limit);
  const at = name => `http://${name}.entity.localhost:${sites.port}`;
  const go = async hash => {
    await page.evaluate(h => (location.hash = h), hash);
    await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
  };
  await page.bringToFront();

  // ---- 1. nothing lost: the registry holds the companion's folders by their ids; every record where it was ----------
  const kept = /^(projects\.(state|tiles|mark|links)\.|terminalLayouts\.)/;
  const keysBefore = (await allKeys(page)).filter(k => kept.test(k));
  const before = await storageOf(page, keysBefore);
  const localBefore = await allKeys(page);
  await go('#/projects');
  await waitState(page, 'ready', 20_000);
  const registry = await wait(async () => {
    const list = await entitiesOf(page);
    return list && [REPO, HOSTILE].every(id => list.find(p => p.id === id)?.folders?.[0]?.id === id) && list;
  });
  const after = await storageOf(page, keysBefore);
  check(
    'project entity: the registry holds the companion’s projects with the same ids, each holding its folder; every record kept by an id is where it was, byte for byte',
    registry.ok && JSON.stringify(after) === JSON.stringify(before),
    `${JSON.stringify(registry.value?.map(p => [p.id, p.folders]))}; ${keysBefore.length} record(s) compared`,
  );

  // ---- 2. «New project»: the list's button, the name, Create; the address replaced; never asked of the companion -----
  await page.locator('a[data-new-project]').first().click();
  await page.waitForFunction(() => location.hash === '#/projects/new', null, { timeout: 10_000 });
  const field = page.locator('[data-new-project-name]');
  await field.waitFor({ timeout: 10_000 });
  const offered = await field.inputValue();
  await field.fill('Docs');
  for (const mode of ['light']) {
    await scheme(page, mode);
    await shoot(page, 'project-entity-01-new.png');
  }
  const lengthBefore = await page.evaluate(() => history.length);
  const logFrom = logOf().length;
  await page.locator('[data-new-project-create]').click();
  const address = await wait(async () => {
    const hash = await page.evaluate(() => location.hash);
    return /^#\/projects\/e_[a-z2-7]{10}$/.test(hash) && hash;
  }, 10_000);
  made.id = address.value ? address.value.slice('#/projects/'.length) : null;
  const id = made.id;
  const parts = await page
    .locator(`[data-project-parts="${id}"]`)
    .waitFor({ timeout: 10_000 })
    .then(
      () => true,
      () => false,
    );
  await sleep(1_000);
  const asked = logOf()
    .slice(logFrom)
    .filter(r => r.event === 'in' && FOLDER_METHODS.includes(r.method));
  check(
    PROJECT_ENTITY_ALONE,
    offered.startsWith('New project') &&
      address.ok &&
      parts &&
      (await page.evaluate(() => history.length)) === lengthBefore &&
      asked.length === 0,
    `offered «${offered}»; ${address.value} in ${address.ms} ms; history ${lengthBefore} → ${await page.evaluate(() => history.length)}; folder calls after: ${JSON.stringify(asked.map(r => r.method))}`,
  );
  if (!id) throw new Error('no project was made');

  // ---- 3. its parts: a link on the page, its mark, its tab's title and icon, a new window, Reopen ---------------------
  const links = page.locator('[data-project-links-page]');
  const form = links.locator('[data-project-links-form="add"]');
  await form.getByLabel('Address').fill(`${at('tracker')}/x`);
  await form.getByLabel('Name').fill('Tracker');
  await form.getByRole('button', { name: 'Add' }).click();
  const linked = await wait(async () => {
    const list = (await storageOf(page, `projects.links.${id}`))[`projects.links.${id}`]?.links ?? [];
    return list.length === 1 && list;
  });
  await page.locator('.kit-projects-project-mark-button').click();
  await page.getByRole('radio', { name: 'Cyan' }).click();
  await page.keyboard.press('Escape');
  const marked = await wait(
    async () => (await storageOf(page, `projects.mark.${id}`))[`projects.mark.${id}`]?.colour === 'cyan',
  );
  const tab = await wait(async () => {
    const look = await page.evaluate(() => ({
      title: document.title,
      icon: document.head.querySelector('link[rel="icon"][data-tab-icon]')?.getAttribute('href') ?? null,
    }));
    return look.title === 'Docs — DevTab.Dev' && look.icon === '/project-marks/cyan/0044.svg' && look;
  });
  const windowsBefore = await page.evaluate(() => chrome.windows.getAll().then(w => w.length));
  const windowPage = ctx.waitForEvent('page', {
    timeout: 15_000,
    predicate: p => p.url().endsWith(`#/projects/${id}`),
  });
  await page.locator('[data-project-parts-window]').click();
  const inWindow = await windowPage.catch(() => null);
  if (inWindow) opened.push(inWindow);
  const windowsAfter = await page.evaluate(() => chrome.windows.getAll().then(w => w.length));
  await page.bringToFront();
  const tabsOf = () => page.evaluate(() => chrome.tabs.query({}).then(t => t.length));
  const tabsBefore = await tabsOf();
  const linkPage = ctx.waitForEvent('page', { timeout: 15_000, predicate: p => p.url().startsWith(at('tracker')) });
  await page.locator('[data-project-parts-reopen]').click();
  const reopened = await linkPage.catch(() => null);
  if (reopened) opened.push(reopened);
  await sleep(500);
  const afterReopen = await tabsOf();
  await page.locator('[data-project-parts-reopen]').click();
  await sleep(1_000);
  const afterSecond = await tabsOf();
  check(
    'project entity: on the page of a project without a folder its link is added, its mark chosen — the tab says «Docs» with the mark’s icon —; «Open in a new window» opens one; Reopen opens its link, a second Reopen nothing',
    linked.ok &&
      marked.ok &&
      tab.ok &&
      !!inWindow &&
      windowsAfter === windowsBefore + 1 &&
      !!reopened &&
      afterReopen === tabsBefore + 1 &&
      afterSecond === afterReopen,
    `${JSON.stringify(linked.value)}; ${JSON.stringify(tab.value)}; windows ${windowsBefore} → ${windowsAfter}; tabs ${tabsBefore} → ${afterReopen} → ${afterSecond}; marked ${marked.ok}; the window's page caught ${!!inWindow}, the link's ${!!reopened}`,
  );
  if (inWindow) await inWindow.close().catch(() => undefined);
  if (reopened) await reopened.close().catch(() => undefined);
  await page.bringToFront();
  for (const mode of ['light', 'dark']) {
    await scheme(page, mode);
    await shoot(page, `project-entity-02-parts-${mode}.png`);
  }
  await scheme(page, 'light');

  // ---- 4. the switcher: Docs first, «No folder»; «New project…» in its footer --------------------------------------
  await page.locator('[data-project-switcher]').click();
  const popup = page.locator('[data-switcher-popup]');
  await popup.waitFor({ timeout: 5_000 });
  const rows = await popup.evaluate(el =>
    [...el.querySelectorAll('[role="option"]')].map(r => ({
      id: r.dataset.project,
      place: r.querySelector('.kit-projects-switcher-path')?.textContent ?? null,
    })),
  );
  const footer = await popup.locator('[data-new-project]').getAttribute('href');
  await shoot(page, 'project-entity-03-switcher.png');
  await page.keyboard.press('Escape');
  check(
    'project entity: the switcher lists Docs first with «No folder», the companion’s projects with their paths, and «New project…» in its footer',
    rows[0]?.id === id &&
      rows[0]?.place === 'No folder' &&
      rows.some(r => r.id === REPO && r.place?.startsWith('~/')) &&
      footer === '#/projects/new',
    `${JSON.stringify(rows)}; ${footer}`,
  );

  // ---- 5. the palette finds it by its name ---------------------------------------------------------------------------
  await page.getByRole('button', { name: /Find a tool or section/ }).click();
  const palette = page
    .getByRole('dialog')
    .filter({ has: page.getByRole('combobox', { name: 'Find a tool or section' }) });
  await palette.getByRole('combobox').fill('Docs');
  const found = await wait(async () =>
    (await palette.getByRole('option').allTextContents()).some(t => t.includes('Project: Docs')),
  );
  await page.keyboard.press('Escape');
  check('project entity: the palette finds «Project: Docs»', found.ok, `${found.ms} ms`);

  // ---- 6. the toolbar menu saves the tab it was opened on to it ------------------------------------------------------
  const control = await ctx.newPage();
  opened.push(control);
  await control.goto(`${base}#/settings/projects`);
  await control.locator('[data-settings="project-open-tabs"]').waitFor({ timeout: 15_000 });
  await control.getByRole('switch', { name: SAVE_LABEL }).click();
  const granted = await wait(() => control.evaluate(() => chrome.permissions.contains({ permissions: ['activeTab'] })));
  const savedUrl = `${at('tracker')}/y`;
  const arriving = ctx.waitForEvent('page', { timeout: 15_000, predicate: p => p.url() === savedUrl });
  const trackerTab = await control.evaluate(u => chrome.tabs.create({ url: u, active: true }), savedUrl);
  const trackerPage = await arriving.catch(() => null);
  if (trackerPage) opened.push(trackerPage);
  const menu = await projectTabGroupMenuOn({ cdp, control, base, sleep }, trackerTab.id, savedUrl);
  const items = await menu.items();
  // Choosing a project in the menu opens it (popup-open-project): the tab is saved from «Save this tab to a project…».
  const list = await menu.listOf('tab-to-project');
  const item = list.rows.find(r => r.id === id);
  await menu.chooseRow(id);
  const saved = await wait(async () =>
    ((await storageOf(page, `projects.links.${id}`))[`projects.links.${id}`]?.links ?? []).some(
      l => l.url === savedUrl,
    ),
  );
  check(
    'project entity: the toolbar menu’s «Save this tab to a project…» lists «Docs»; chosen, the tab’s address is Docs’ link',
    granted.ok && item?.title === 'Save this tab to Docs' && saved.ok,
    `${JSON.stringify(items.map(i => i.id))}; saved in ${saved.ms} ms`,
  );
  // Each time this page's window loses the focus: its menu closes then, and its name field keeps what it holds.
  await page.evaluate(() => {
    globalThis.__entityBlurs = [];
    globalThis.addEventListener('blur', () => globalThis.__entityBlurs.push(Date.now()));
  });
  await page.bringToFront();

  // ---- 7. renamed from its menu; a project with a folder renamed and given its folder's name back ---------------------
  // In two long runs of 2026-12-15, after the toolbar menu's tab, first the menu and then the name field were gone after
  // their click (both close when the window loses the focus): the step waits until the window has kept the focus 1.5 s,
  // and a menu or a name field not there 5 s after its click is asked again, at most three times. Each such try, with
  // what the page said then, is written in the check.
  const focusNow = () =>
    page.evaluate(() => ({
      menus: document.querySelectorAll('[role="menu"]').length,
      items: [...document.querySelectorAll('[data-item]')].map(e => e.getAttribute('data-item')),
      field: document.querySelectorAll('[data-project-name-field]').length,
      visible: document.visibilityState,
      focused: document.hasFocus(),
      blurs: globalThis.__entityBlurs.length,
    }));
  const steady = () =>
    wait(
      () => page.evaluate(() => document.hasFocus() && Date.now() - (globalThis.__entityBlurs.at(-1) ?? 0) > 1_500),
      15_000,
    );
  const menuTries = [];
  const notShown = () => false;
  const chooseInMenu = async item => {
    const row = page.locator(`[data-item="${item}"]`);
    const shown = () => row.waitFor({ timeout: 5_000 }).then(() => true, notShown);
    for (let n = 1; n <= 3; n++) {
      await page.locator('[data-project-menu]').click();
      if (await shown()) break;
      menuTries.push({ item, n, ...(await focusNow()) });
      await page.keyboard.press('Escape');
    }
    await row.click();
  };
  const rename = async name => {
    const input = page.locator('[data-project-name-field]');
    for (let n = 1; n <= 3; n++) {
      await chooseInMenu('rename');
      if (await input.waitFor({ timeout: 5_000 }).then(() => true, notShown)) {
        await input.fill(name);
        await input.press('Enter');
        return;
      }
      menuTries.push({ item: 'name field', n, ...(await focusNow()) });
    }
  };
  await go(`#/projects/${id}`);
  await page.locator(`[data-project-parts="${id}"]`).waitFor({ timeout: 10_000 });
  const settled = await steady();
  await rename('Docs site');
  const renamed = await wait(async () => {
    const title = await page.locator('.kit-projects-bar-title').textContent();
    const recent = (await storageOf(page, RECENT))[RECENT]?.projects?.find(p => p.id === id)?.name;
    const tabTitle = await page.evaluate(() => document.title);
    return title?.includes('Docs site') && recent === 'Docs site' && tabTitle === 'Docs site — DevTab.Dev' && tabTitle;
  });
  await go(`#/projects/${REPO}`);
  await page.locator('.kit-projects-bar-path').waitFor({ timeout: 15_000 });
  await rename('repo (mine)');
  const mine = await wait(async () =>
    (await page.locator('.kit-projects-bar-title').textContent())?.includes('repo (mine)'),
  );
  await chooseInMenu('folder-name');
  const back = await wait(async () => {
    const title = (await page.locator('.kit-projects-bar-title').textContent()) ?? '';
    return title.includes('repo') && !title.includes('mine');
  });
  const repoRow = (await entitiesOf(page))?.find(p => p.id === REPO);
  check(
    'project entity: «Rename…» names Docs «Docs site» — on its bar, in the recent list, on its tab —; repo renamed «repo (mine)», and «Use the folder’s name» gives it «repo» back',
    renamed.ok && mine.ok && back.ok && repoRow?.named === false,
    `${renamed.value}; repo ${JSON.stringify(repoRow)}; the window steady in ${settled.ms} ms (${settled.ok}), ` +
      `${await page.evaluate(() => globalThis.__entityBlurs.length)} blur(s) in the step; asked again: ${JSON.stringify(menuTries)}`,
  );

  // ---- 8. removed at once, «Undo» gives it back with its mark and links ---------------------------------------------
  await go(`#/projects/${id}`);
  await page.locator(`[data-project-parts="${id}"]`).waitFor({ timeout: 10_000 });
  const ownKeys = [`projects.links.${id}`, `projects.mark.${id}`];
  const ownBefore = await storageOf(page, ownKeys);
  await page.locator('[data-project-remove]').click();
  const gone = await wait(async () => (await page.evaluate(() => location.hash)) === '#/projects');
  const removedLine = await page
    .locator('[data-project-removed]')
    .textContent({ timeout: 5_000 })
    .catch(() => null);
  const dialog = await page.getByRole('dialog').count();
  const emptied = await storageOf(page, ownKeys);
  await page.locator('[data-project-undo]').click();
  const undone = await wait(async () => (await entitiesOf(page))?.some(p => p.id === id));
  const ownAfter = await storageOf(page, ownKeys);
  const reopenedPage = await page
    .locator(`[data-project-parts="${id}"]`)
    .waitFor({ timeout: 10_000 })
    .then(
      () => true,
      () => false,
    );
  check(
    'project entity: «Remove» on Docs site removes it at once — no question, the list with «Removed Docs site.» —; «Undo» gives back the project, its mark and its links as they were, and its page',
    gone.ok &&
      dialog === 0 &&
      removedLine?.startsWith('Removed Docs site.') &&
      Object.keys(emptied).length === 0 &&
      undone.ok &&
      JSON.stringify(ownAfter) === JSON.stringify(ownBefore) &&
      reopenedPage,
    `«${removedLine}»; kept after: ${Object.keys(ownAfter).join(', ')}`,
  );

  // ---- 9. without the companion: in the browser of its own (`runProjectEntityOwn`) — here a companion that stops
  // leaves every page of the extension holding what the worker showed (`held`), which is no page without it ---------

  // ---- 12. for the step: nothing asked elsewhere; the new records are the registry's and Docs' --------------------------
  const localAfter = await allKeys(page);
  const added = localAfter.filter(k => !localBefore.includes(k));
  const allowed = new RegExp(
    `^(${ENTITIES.replace('.', '\\.')}|projects\\.(links|mark)\\.${id}|theme|projects\\.(lastSeen|state)\\.p_[a-z0-9]+)$`,
  );
  check(
    'project entity: no request left for anywhere but the step’s own sites; the new records are the registry and Docs’ own',
    elsewhere.length === 0 &&
      added.every(k => allowed.test(k)) &&
      sites.asked.every(r => INVENTED.test(r.host.split(':')[0])),
    `elsewhere: ${elsewhere.join(', ') || 'none'}; new: ${added.join(', ')}`,
  );
};

/** The free build (one check in scripts/e2e-projects/openFiles.mjs): «New project» is there. */
export const runProjectEntityFree = async ({ page, check }) => {
  await page.evaluate(() => (location.hash = '#/projects'));
  const offered = await page
    .locator('[data-new-project]')
    .first()
    .waitFor({ timeout: 15_000 })
    .then(
      () => true,
      () => false,
    );
  check('project entity (free): «New project» is offered', offered, '');
};

/**
 * In a browser of its own (its own scripted companion): an older build's records — the recent list, a mark, links, a
 * folder's memory and layouts — and no registry; the section opened for the first time; then a project's tab group for
 * a project made here; then a folder the companion stops listing.
 */
export const runProjectEntityOwn = async ({ chromium, dist, root, hostName, check, shoot, sleep }) => {
  const state = join(root, '.state/e2e');
  const ext = join(state, 'projects-ext-entity');
  rmSync(ext, { recursive: true, force: true });
  cpSync(dist, ext, { recursive: true });
  const built = readFileSync(join(ext, 'manifest.json'), 'utf8');
  const manifest = JSON.parse(built);
  const profile = mkdtempSync(join(state, 'projects-entity-profile-'));
  const host = join(state, 'projects-host-entity');
  rmSync(host, { recursive: true, force: true });
  mkdirSync(host, { recursive: true });
  writeFileSync(join(host, 'mode.json'), JSON.stringify({ hostile: true, big: true, mode: 'normal' }));
  let commands = 0;
  const command = c => writeFileSync(join(host, `cmd-${String(++commands).padStart(4, '0')}.json`), JSON.stringify(c));
  const wrapper = join(host, 'host.sh');
  writeFileSync(
    wrapper,
    `#!/bin/sh\nDEVTAB_FAKE_HOST_DIR='${host}' exec '${process.execPath}' '${join(root, 'scripts/e2e-projects/fake-host.mjs')}' "$@"\n`,
    { mode: 0o755 },
  );
  const sites = await inventedSites();
  const at = name => `http://${name}.entity.localhost:${sites.port}`;
  const wait = (probe, limit) => until(sleep, probe, limit);
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--enable-unsafe-extension-debugging', '--lang=en-US'],
    viewport: { width: 1280, height: 860 },
    colorScheme: 'light',
  });
  try {
    const cdp = await ctx.browser().newBrowserCDPSession();
    const load = async () => (await cdp.send('Extensions.loadUnpacked', { path: ext })).id;
    // tabGroups and nativeMessaging granted at the first load, the build's own manifest after (as task 3's own browser).
    writeFileSync(
      join(ext, 'manifest.json'),
      JSON.stringify({
        ...manifest,
        permissions: [...manifest.permissions, 'tabGroups', 'nativeMessaging'],
        optional_permissions: manifest.optional_permissions.filter(p => p !== 'tabGroups' && p !== 'nativeMessaging'),
      }),
    );
    await load();
    writeFileSync(join(ext, 'manifest.json'), built);
    const id = await load();
    // The companion's host is registered after the checks without it (9): until then the section has none.
    const registerHost = () => {
      mkdirSync(join(profile, 'NativeMessagingHosts'), { recursive: true });
      writeFileSync(
        join(profile, 'NativeMessagingHosts', `${hostName}.json`),
        JSON.stringify({
          name: hostName,
          description: 'fake companion for the e2e',
          path: wrapper,
          type: 'stdio',
          allowed_origins: [`chrome-extension://${id}/`],
        }),
      );
    };
    const base = `chrome-extension://${id}/src/app/index.html`;
    const control = await ctx.newPage();
    await control.goto(`${base}#/compare`);
    await control.locator('main, .kit-section, body').first().waitFor({ timeout: 15_000 });

    // ---- 1. the first run over an older build's records: nothing moved, the registry built --------------------------
    const older = {
      [RECENT]: {
        version: 1,
        projects: [
          { id: REPO, name: 'repo' },
          { id: HOSTILE, name: 'hostile' },
        ],
      },
      [`projects.mark.${REPO}`]: { version: 1, colour: 'green' },
      [`projects.links.${HOSTILE}`]: {
        version: 1,
        links: [{ id: 'l_entityhost', name: 'Hostile docs', url: `${at('docs')}/hostile` }],
      },
      [`projects.state.${REPO}`]: { version: 1, file: { path: 'README.md', view: 'file' } },
      [`terminalLayouts.${REPO}`]: { version: 1, tabs: [] },
    };
    await control.evaluate(
      async ([rows, entities]) => {
        await chrome.storage.local.remove(entities);
        await chrome.storage.local.set(rows);
      },
      [older, ENTITIES],
    );
    const before = await storageOf(
      control,
      Object.keys(older).filter(k => k !== RECENT),
    );
    const page = await ctx.newPage();
    await page.goto(`${base}#/projects`);
    await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
    const registry = await wait(async () => {
      const list = await entitiesOf(page);
      return list && [REPO, HOSTILE].every(i => list.find(p => p.id === i)?.folders?.[0]?.id === i) && list;
    }, 30_000);
    const after = await storageOf(control, Object.keys(before));
    check(
      'project entity (first run): over an older build’s records the registry is built with the same ids, each project holding its folder; the mark, the links, the folder’s memory and layouts are where they were',
      registry.ok && JSON.stringify(after) === JSON.stringify(before),
      `${JSON.stringify(registry.value?.map(p => [p.id, p.folders]))}`,
    );

    // ---- 9. without the companion: every project listed, repo's page by its parts; the companion comes, its folder ----
    const notes = await createProjectEntity(page, 'Notes');
    await page.evaluate(
      ([key, url]) =>
        chrome.storage.local.set({ [key]: { version: 1, links: [{ id: 'l_entityrepo', name: 'Repo docs', url }] } }),
      [`projects.links.${REPO}`, `${at('docs')}/repo`],
    );
    await page.evaluate(() => (location.hash = '#/projects'));
    const lookAtList = () =>
      page.evaluate(n => {
        const section = document.querySelector('.kit-projects');
        return {
          connection: section?.getAttribute('data-connection') ?? null,
          repo:
            document.querySelector(
              '[data-group="folders"] [data-project-entity="p_abcdefgh23"] .kit-projects-item-path',
            )?.textContent ?? null,
          notes:
            document.querySelector(`[data-group="no-folder"] [data-project-entity="${n}"] .kit-projects-item-name`)
              ?.textContent ?? null,
        };
      }, notes);
    const list = await wait(async () => {
      const look = await lookAtList();
      return look.repo === 'Folder — needs the companion' && look.notes === 'Notes' && look;
    }, 30_000);
    await shoot(page, 'project-entity-04-list-offline.png');
    await page.evaluate(h => (location.hash = h), `#/projects/${REPO}`);
    const lookAtRepo = () =>
      page.evaluate(() => ({
        parts: document.querySelector('[data-project-parts]')?.getAttribute('data-project-folders') ?? null,
        note: document.querySelector('[data-project-folder-note="offline"]')?.textContent ?? null,
        link: document.querySelector('[data-project-links-page] .kit-projects-item-name')?.textContent ?? null,
      }));
    const repoParts = await wait(async () => {
      const look = await lookAtRepo();
      return (
        look.note === 'This project’s folder opens when the companion is connected.' &&
        look.link === 'Repo docs' &&
        look
      );
    }, 30_000);
    registerHost();
    await page.getByRole('group', { name: 'Companion' }).getByRole('button', { name: 'Check again' }).click();
    const folderBack = await wait(async () => (await page.locator('.kit-projects-bar-path').count()) === 1, 60_000);
    check(
      'project entity (without the companion): every project is listed — repo «Folder — needs the companion», Notes under «No folder» —; repo opens by its parts with the line about its folder and its links; the companion connected, the page turns into the folder’s',
      list.ok && repoParts.ok && folderBack.ok,
      `${JSON.stringify(list.value || (await lookAtList()))}; ${JSON.stringify(repoParts.value || (await lookAtRepo()))}; the folder's page ${folderBack.ms} ms after «Check again»`,
    );
    await page.evaluate(key => chrome.storage.local.remove(key), `projects.links.${REPO}`);

    // ---- 11. a project made here in its tab group: its name, its mark's colour ----------------------------------------
    await control.goto(`${base}#/settings/projects`);
    await control.getByRole('switch', { name: GROUPS_LABEL }).click();
    await wait(() =>
      control.evaluate(() =>
        chrome.storage.local.get('projectTabGroup.keep').then(r => r['projectTabGroup.keep'] === true),
      ),
    );
    const docs = await createProjectEntity(page, 'Docs site');
    await page.evaluate(
      ([d, url]) =>
        chrome.storage.local.set({
          [`projects.mark.${d}`]: { version: 1, colour: 'cyan' },
          [`projects.links.${d}`]: { version: 1, links: [{ id: 'l_entitydocs', name: 'Tracker', url }] },
        }),
      [docs, `${at('tracker')}/x`],
    );
    await page.evaluate(() => location.reload());
    await page.locator('[data-project-parts-reopen]').waitFor({ timeout: 15_000 });
    await page.locator('[data-project-parts-reopen]').click();
    const grouped = await wait(async () => {
      const look = await control.evaluate(async d => {
        // The link's tab by the links' memory of the session (the extension sees no other site's address).
        const memory = (await chrome.storage.session.get('projects.projectLinkTabs'))['projects.projectLinkTabs'];
        const linkTab = memory?.[d]?.l_entitydocs;
        const tabs = await chrome.tabs.query({});
        const own = tabs.find(t => t.url?.endsWith(`#/projects/${d}`));
        const link = tabs.find(t => t.id === linkTab);
        if (!own || !link || own.groupId === -1 || own.groupId !== link.groupId) return null;
        const group = await chrome.tabGroups.get(own.groupId);
        return { title: group.title, colour: group.color };
      }, docs);
      return look?.title === 'Docs site' && look.colour === 'cyan' && look;
    }, 30_000);
    check(
      'project entity (groups): a project made here keeps its tabs — its page and its link — in a tab group named «Docs site», in its mark’s colour',
      grouped.ok,
      JSON.stringify(grouped.value),
    );

    // ---- 10. a folder the companion stops listing: a project with links stays without it, one without goes ---------------
    command({ call: { method: 'project.remove', params: { project: HOSTILE } } });
    command({ call: { method: 'project.remove', params: { project: REPO } } });
    await sleep(500);
    await page.evaluate(() => (location.hash = '#/projects'));
    await page.evaluate(() => location.reload());
    await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
    const swept = await wait(async () => {
      const list = await entitiesOf(page);
      const hostile = list?.find(p => p.id === HOSTILE);
      const links = (await storageOf(page, `projects.links.${HOSTILE}`))[`projects.links.${HOSTILE}`];
      const mark = (await storageOf(page, `projects.mark.${REPO}`))[`projects.mark.${REPO}`];
      return (
        hostile &&
        hostile.folders.length === 0 &&
        !list.some(p => p.id === REPO) &&
        links &&
        mark === undefined && { hostile, links: links.links.length }
      );
    }, 30_000);
    check(
      'project entity (a folder gone): the companion no longer lists two folders — the project with links stays, without its folder, its links kept; the one with nothing of its own goes, with its mark',
      swept.ok,
      JSON.stringify(swept.value),
    );
    await shoot(page, 'project-entity-05-own-browser.png');
  } finally {
    sites.server.closeAllConnections();
    await new Promise(done => sites.server.close(done));
    await ctx.close();
    rmSync(profile, { recursive: true, force: true });
  }
};
