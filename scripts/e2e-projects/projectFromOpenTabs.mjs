// A new project from what is open (project-from-open-tabs §12.3), in the built extension, run by scripts/e2e-projects.mjs
// after the project as one thing: the toolbar menu's «New project…» after «Settings», the page next to the tab with its
// ids and never an address; without `activeTab` the tab you were on said off with the way to Settings, `tabs` never asked
// without a click; with `activeTab` a project from the tab you were on — its link, the link's tab remembered, a click
// on the link bringing that tab forward. Then, in a browser of its own where `tabs` and `tabGroups` were granted at the
// first load: the line in Settings about `tabs` left over; a tab group of Chrome made a project's — its name and colour,
// its tabs as links, `adopted`, the project's page in it, Reopen opening nothing —; the same group left with its project
// (links only) and taken from it; a window's tabs moved to a new window; tabs ticked across windows, the saved one
// closed; `tabs` taken back while a list is shown; and Chrome's answer to a request for `tabs` without a person. In a
// third browser, «Give it back» in Settings. Everything of Chrome is read through the API from a page of ours; the tab
// strip and Chrome's prompts are not seen by the test's tools. The waits are polls with a limit only against a hang.
//
// The network is the step's own: the invented sites are `*.newproject.localhost`, served by a server of the step's on
// the loopback (a route of the browser context does not see the first load of a tab the extension made); any other
// http(s) request is said. Screenshots: project-from-open-tabs-*.png.

/* global document, chrome, location -- page.evaluate callbacks run in the pages */

import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { themeMode } from '../e2e-theme.mjs';
import { projectTabGroupMenuOn } from './projectTabGroup.mjs';

const ITEM = 'project-from-open-tabs-new';
const ENTITIES = 'projects.entities';
const RECENT = 'projects.recent';
const LINK_TABS = 'projects.projectLinkTabs';
const MEMORY = 'projectTabGroup.groups';
const READING = 'projects.fromOpenTabs.reading';
const KEEP = 'projectTabGroup.keep';
const START = 'startSettings';
const SAVE_LABEL = 'Save the tab you are on to a project from the toolbar menu';
const INVENTED = /\.newproject\.localhost$/;
/** What must never reach a log, the console or a record outside the links: the sites' names and the stubs' titles. */
const TRACES = /newproject|API-142|Tracker|Paper · Lab|Notes · Lab|Draft · Lab|Board · Lab/;
const TITLES = {
  '/browse/API-142': 'API-142 · Tracker',
  '/paper': 'Paper · Lab',
  '/notes': 'Notes · Lab',
  '/draft': 'Draft · Lab',
  '/board': 'Board · Lab',
};

/** The check of this step that also runs alone (PROJECTS_ALONE): it runs the whole step from the short way. */
export const PROJECT_FROM_OPEN_TABS_ALONE =
  'project from open tabs: the toolbar menu offers «New project…» after Settings and opens the page next to the tab with its ids only';

/** The invented sites' server, on the loopback at a port the system gives: every request answered, kept. */
const inventedSites = () =>
  new Promise(resolve => {
    const asked = [];
    const server = createServer((request, response) => {
      asked.push({ host: request.headers.host, path: request.url });
      const title = TITLES[(request.url ?? '/').split('?')[0]] ?? 'stub';
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      response.end(`<!doctype html><title>${title}</title><p>${title}`);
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

/** The page «New project» as it draws what is open. */
const pageState = page =>
  page.evaluate(() => {
    const input = row => row.querySelector('input');
    return {
      hash: location.hash,
      sources: [...document.querySelectorAll('[data-project-from-open-tabs="sources"] [data-source]')].map(row => ({
        id: row.dataset.source,
        label: row.querySelector('label')?.textContent ?? null,
        checked: input(row)?.checked ?? null,
        disabled: input(row)?.disabled ?? null,
        why: row.querySelector('[data-why]')?.textContent ?? null,
        link: row.querySelector('[data-why] a')?.getAttribute('href') ?? null,
      })),
      owner: [...document.querySelectorAll('[data-owner]')].map(row => ({
        way: row.dataset.owner,
        label: row.querySelector('label')?.textContent ?? null,
        checked: input(row)?.checked ?? null,
      })),
      name: document.querySelector('[data-new-project-name]')?.value ?? null,
      colour: document.querySelector('[data-project-from-open-tabs-colour-name]')?.textContent ?? null,
      asks: document.querySelector('[data-project-from-open-tabs-asks]')?.textContent ?? null,
      show: document.querySelector('[data-project-from-open-tabs-show]')?.textContent ?? null,
      note: document.querySelector('[data-project-from-open-tabs-note]')?.textContent ?? null,
      rows: [...document.querySelectorAll('[data-tab-row]')].map(row => ({
        tab: Number(row.dataset.tabRow),
        title: row.querySelector('label')?.textContent ?? null,
        ticked: row.hasAttribute('data-ticked'),
        disabled: row.hasAttribute('data-disabled'),
      })),
      windows: [...document.querySelectorAll('[data-window-heading]')].map(h => h.textContent),
      cannot: document.querySelector('[data-project-from-open-tabs-cannot]')?.textContent ?? null,
      actions: [...document.querySelectorAll('[data-action]')].map(row => ({
        id: row.dataset.action,
        label: row.querySelector('label')?.textContent ?? null,
        checked: input(row)?.checked ?? null,
        disabled: input(row)?.disabled ?? null,
      })),
    };
  });

/** Chrome as a page of ours sees it, and what the step does through it. */
const chromeOf = ({ ctx, control, sleep, opened }) => {
  const api = (fn, arg) => control.evaluate(fn, arg);
  const wait = (probe, limit) => until(sleep, probe, limit);
  return {
    api,
    wait,
    held: name => api(n => chrome.permissions.contains({ permissions: [n] }), name),
    local: key => api(k => chrome.storage.local.get(k).then(r => r[k] ?? null), key),
    session: key => api(k => chrome.storage.session.get(k).then(r => r[k] ?? null), key),
    tab: id =>
      api(
        i =>
          chrome.tabs.get(i).then(
            t => ({ id: t.id, windowId: t.windowId, index: t.index, groupId: t.groupId, active: t.active }),
            () => null,
          ),
        id,
      ),
    count: () =>
      api(() => Promise.all([chrome.tabs.query({}), chrome.windows.getAll()]).then(([t, w]) => [t.length, w.length])),
    /** A site's tab made by our page (in a window, or the control's): its id once Chrome made it. */
    site: async (url, windowId) => {
      const tab = await api(
        ([u, w]) => chrome.tabs.create({ url: u, active: true, ...(w && { windowId: w }) }),
        [url, windowId ?? null],
      );
      await until(sleep, () => api(i => chrome.tabs.get(i).then(t => t.status === 'complete'), tab.id), 15_000);
      return { id: tab.id, url };
    },
    /** The page «New project» the menu just opened: found among the browser's pages, with its own tab. */
    newPage: async before => {
      const found = await until(
        sleep,
        () => ctx.pages().find(p => !before.has(p) && p.url().includes('#/projects/new')),
        15_000,
      );
      if (!found.ok) throw new Error('the menu opened no page «New project»');
      const page = found.value;
      opened.push(page);
      await page.locator('[data-new-project-form]').waitFor({ timeout: 15_000 });
      const self = await page.evaluate(() =>
        chrome.tabs.getCurrent().then(t => ({ id: t.id, windowId: t.windowId, index: t.index })),
      );
      return { page, self };
    },
  };
};

/** The page's state once its sources are drawn (what is open is read after the page shows). */
const drawn = (sleep, page, sources) =>
  until(sleep, async () => {
    const state = await pageState(page);
    return state.sources.length === sources && state;
  });

/** «Create», and the project's address it went to. */
const createOn = async (page, sleep) => {
  await page.bringToFront();
  await page.locator('[data-new-project-create]').click();
  const went = await until(
    sleep,
    () => page.evaluate(() => /^#\/projects\/(e_[a-z2-7]{10})$/.exec(location.hash)?.[1] ?? null),
    20_000,
  );
  if (!went.ok) throw new Error(`Create went nowhere: ${await page.evaluate(() => location.hash)}`);
  await page.locator('[data-project-parts]').waitFor({ timeout: 15_000 });
  return went.value;
};

/** A browser of the step's own: the build loaded twice — `granted` required at the first load, as built at the second. */
const ownBrowser = async ({ chromium, dist, root, name, granted }) => {
  const state = join(root, '.state/e2e');
  const ext = join(state, `projects-ext-${name}`);
  rmSync(ext, { recursive: true, force: true });
  cpSync(dist, ext, { recursive: true });
  const built = readFileSync(join(ext, 'manifest.json'), 'utf8');
  const manifest = JSON.parse(built);
  const profile = mkdtempSync(join(state, `projects-${name}-profile-`));
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--enable-unsafe-extension-debugging', '--lang=en-US'],
    viewport: { width: 1280, height: 900 },
    colorScheme: 'light',
  });
  const cdp = await ctx.browser().newBrowserCDPSession();
  const load = async () => (await cdp.send('Extensions.loadUnpacked', { path: ext })).id;
  writeFileSync(
    join(ext, 'manifest.json'),
    JSON.stringify({
      ...manifest,
      permissions: [...manifest.permissions, ...granted],
      optional_permissions: manifest.optional_permissions.filter(p => !granted.includes(p)),
    }),
  );
  await load();
  writeFileSync(join(ext, 'manifest.json'), built);
  const id = await load();
  return {
    ctx,
    cdp,
    base: `chrome-extension://${id}/src/app/index.html`,
    close: async () => {
      await ctx.close();
      rmSync(profile, { recursive: true, force: true });
    },
  };
};

// ---------------------------------------------------------------------------------------------------------------------
// The shared browser: `tabs` not held, groups off.

export const runProjectFromOpenTabs = async options => {
  const { ctx, page, check, waitState, open } = options;
  const sites = await inventedSites();
  const elsewhere = [];
  const heard = request => {
    const url = request.url();
    if (/^https?:/.test(url) && !INVENTED.test(new URL(url).hostname)) elsewhere.push(url);
  };
  ctx.on('request', heard);
  const opened = [];
  const made = [];
  try {
    await sharedChecks({ ...options, sites, opened, elsewhere, made });
  } catch (error) {
    // A step that stops here would stop every step after it: said as a failed check, and the page put back.
    check(
      'project from open tabs: the step runs to its end',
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
  // As the steps after this one found the extension: no project of this step, saving tabs off.
  await next
    .evaluate(
      async ([entities, recent, ids]) => {
        await chrome.permissions.remove({ permissions: ['activeTab'] });
        if (ids.length === 0) return;
        const kept = (await chrome.storage.local.get(entities))[entities];
        if (kept?.projects)
          await chrome.storage.local.set({
            [entities]: { ...kept, projects: kept.projects.filter(p => !ids.includes(p.id)) },
          });
        const list = (await chrome.storage.local.get(recent))[recent];
        if (list?.projects)
          await chrome.storage.local.set({
            [recent]: { ...list, projects: list.projects.filter(p => !ids.includes(p.id)) },
          });
        await chrome.storage.local.remove(ids.flatMap(id => [`projects.links.${id}`, `projects.mark.${id}`]));
      },
      [ENTITIES, RECENT, made],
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
      'project from open tabs: the page handed back is connected again',
      false,
      `${state}; ${String(error).split('\n')[0]}`,
    );
  });
  return next;
};

const sharedChecks = async ({ ctx, cdp, base, check, shoot, sleep, sites, opened, elsewhere, made }) => {
  const at = name => `http://${name}.newproject.localhost:${sites.port}`;
  const TRACKER = `${at('tracker')}/browse/API-142`;
  const control = await ctx.newPage();
  opened.push(control);
  await control.goto(`${base}#/settings/projects`);
  await control.locator('[data-settings="project-open-tabs"]').waitFor({ timeout: 15_000 });
  const chromeApi = chromeOf({ ctx, control, sleep, opened });
  const { api, wait, held, local, session, tab, count, site, newPage } = chromeApi;
  const menuOn = target => projectTabGroupMenuOn({ cdp, control, base, sleep }, target.id, target.url);
  const startCount = await count();

  // ---- 1. the menu's item: after Settings, before the tab's items; the page next to the tab, its ids only -------------
  const tracker = await site(TRACKER);
  const menu1 = await menuOn(tracker);
  const items1 = (await menu1.items()).map(i => i.id);
  await shoot(menu1.shot, 'project-from-open-tabs-04-menu.png');
  const before1 = new Set(ctx.pages());
  await menu1.choose(ITEM);
  const { page: page1, self: self1 } = await newPage(before1);
  const trackerAt = await tab(tracker.id);
  const settingsAt = items1.indexOf('settings');
  check(
    PROJECT_FROM_OPEN_TABS_ALONE,
    settingsAt >= 0 &&
      items1[settingsAt + 1] === ITEM &&
      items1
        .slice(settingsAt + 2)
        .every(
          id =>
            id.startsWith('project-tab-group-') ||
            id.startsWith('project-open-tab-') ||
            id.startsWith('open-project-') ||
            id === 'all-projects' ||
            id === 'tab-to-project',
        ) &&
      page1.url().endsWith(`#/projects/new?tab=${tracker.id}&window=${trackerAt.windowId}`) &&
      !/tracker|API-142/.test(page1.url()) &&
      self1.windowId === trackerAt.windowId &&
      self1.index === trackerAt.index + 1,
    `${items1.join(', ')}; ${page1.url().split('#')[1]}; the page at ${self1.index} of window ${self1.windowId}, the tab at ${trackerAt.index}`,
  );

  // ---- 2. without activeTab: the tab you were on off and the way to Settings; no group; «Show …» not pressed -----------
  await page1.locator('[data-source="window"] input').check();
  const state2 = await drawn(sleep, page1, 4);
  const tabRow = state2.value?.sources.find(s => s.id === 'tab');
  check(
    'project from open tabs: without activeTab «The tab you were on» is off with the way to Settings; no group; the window’s tabs offered, with what Chrome will ask; tabs not held',
    state2.ok &&
      state2.value.sources.map(s => s.id).join() === 'nothing,tab,window,choose' &&
      tabRow?.disabled === true &&
      tabRow.label === 'The tab you were on' &&
      tabRow.why?.startsWith('To use the tab you were on, turn on “Save the tab you are on” in Settings') &&
      tabRow.link === '#/settings/projects/project-open-tab-save' &&
      state2.value.show === 'Show this window’s tabs' &&
      state2.value.asks?.includes('Chrome asks to let DevTab.Dev “Read your browsing history”') &&
      state2.value.actions.map(a => a.id).join() === 'group' &&
      state2.value.actions[0].disabled === true &&
      !(await held('tabs')),
    JSON.stringify(state2.value),
  );
  // Chrome's words for `tabs` (its prompt itself needs a person): alone, and with `sessions` beside it — what the prompt
  // for `tabs` says once «Recently closed» granted `sessions` is the words of both minus those of `sessions` alone.
  const warningsOf = permissions =>
    page1.evaluate(
      text => chrome.management.getPermissionWarningsByManifest(text),
      JSON.stringify({ name: 'probe', version: '1', manifest_version: 3, permissions }),
    );
  const words = {
    tabs: await warningsOf(['tabs']),
    sessions: await warningsOf(['sessions']),
    both: await warningsOf(['sessions', 'tabs']),
  };
  check(
    'project from open tabs: Chrome’s words for tabs alone are «Read your browsing history»; with sessions held, «… on all your signed-in devices» (sessions alone warns of nothing)',
    JSON.stringify(words.tabs) === JSON.stringify(['Read your browsing history']) &&
      words.sessions.length === 0 &&
      JSON.stringify(words.both) === JSON.stringify(['Read your browsing history on all your signed-in devices']),
    JSON.stringify(words),
  );
  for (const mode of ['Light', 'Dark']) {
    await themeMode(ctx, base, mode);
    await page1.bringToFront();
    await shoot(page1, `project-from-open-tabs-01-sources-${mode.toLowerCase()}.png`);
  }
  await themeMode(ctx, base, 'Light');
  await page1.close();

  // ---- 3. with activeTab: the tab you were on, chosen; its link, its tab remembered, a click brings that tab forward ----
  await control.bringToFront();
  await control.getByRole('switch', { name: SAVE_LABEL }).click();
  const granted = await wait(() => held('activeTab'), 10_000);
  const menu3 = await menuOn(tracker);
  const before3 = new Set(ctx.pages());
  await menu3.choose(ITEM);
  const { page: page3 } = await newPage(before3);
  const state3 = await drawn(sleep, page3, 4);
  const chosen3 = state3.value?.sources.find(s => s.checked);
  const id3 = await createOn(page3, sleep);
  made.push(id3);
  const links3 = (await local(`projects.links.${id3}`))?.links ?? [];
  const remembered3 = await session(LINK_TABS);
  const counted = await count();
  // The link in «Links» clicked: the tracker's tab comes forward, nothing opens.
  await page3.bringToFront();
  await page3.locator(`[data-project-link="${links3[0]?.id}"] button.kit-projects-project-links-row`).click();
  const forward = await wait(async () => (await tab(tracker.id))?.active === true, 10_000);
  check(
    'project from open tabs: with activeTab «The tab you were on — API-142 · Tracker» is chosen; Create makes a project with its one link, the tab stays, remembered as the link’s tab; a click on the link brings it forward, nothing opens',
    granted.ok &&
      chosen3?.id === 'tab' &&
      chosen3.label === 'The tab you were on — API-142 · Tracker' &&
      links3.length === 1 &&
      links3[0].url === TRACKER &&
      links3[0].name === 'API-142 · Tracker' &&
      (await tab(tracker.id)) !== null &&
      remembered3?.[id3]?.[links3[0].id] === tracker.id &&
      forward.ok &&
      JSON.stringify(await count()) === JSON.stringify(counted),
    `${JSON.stringify(state3.value?.sources)}; ${id3} ${JSON.stringify(links3)}; remembered ${JSON.stringify(remembered3)}; forward in ${forward.ms} ms`,
  );

  // ---- 4. over the step: no prompt (no window or tab but the step's own), tabs not held, nothing read without a click ---
  const [tabsNow, windowsNow] = await count();
  const reading = await session(READING);
  check(
    'project from open tabs: over the shared browser’s part Chrome showed no prompt — no window, no tab but the step’s own; tabs not held; nobody in the reading record; no request beyond the invented sites',
    // The tracker and the project's page (the first page «New project» was closed).
    windowsNow === startCount[1] &&
      tabsNow === startCount[0] + 2 &&
      !(await held('tabs')) &&
      (reading === null || reading.tabs.length === 0) &&
      elsewhere.length === 0,
    `tabs ${startCount[0]} → ${tabsNow}, windows ${startCount[1]} → ${windowsNow}; reading ${JSON.stringify(reading)}; elsewhere ${elsewhere.slice(0, 3).join(' ')}`,
  );
  // The tracker, the control and the project's page are this step's: closed by the step's end.
  opened.push(page3);
  await api(i => chrome.tabs.remove(i), tracker.id).catch(() => undefined);
};

// ---------------------------------------------------------------------------------------------------------------------
// A browser of its own: `tabs` and `tabGroups` granted at the first load, «Recently closed» off at first.

export const runProjectFromOpenTabsOwn = async ({ chromium, dist, root, check, shoot, sleep }) => {
  const sites = await inventedSites();
  const own = await ownBrowser({ chromium, dist, root, name: 'from-open-tabs', granted: ['tabs', 'tabGroups'] });
  const { ctx, cdp, base } = own;
  const elsewhere = [];
  ctx.on('request', request => {
    const url = request.url();
    if (/^https?:/.test(url) && !INVENTED.test(new URL(url).hostname)) elsewhere.push(url);
  });
  const said = [];
  ctx.on('console', message => said.push(message.text()));
  ctx.on('weberror', error => said.push(`error: ${String(error.error())}`));
  const opened = [];
  try {
    await ownChecks({ ctx, cdp, base, check, shoot, sleep, sites, opened, elsewhere, said });
  } catch (error) {
    check(
      'project from open tabs (own browser): the step runs to its end',
      false,
      String(error)
        .split('\n')
        .filter(line => line.trim())
        .slice(0, 3)
        .join(' / '),
    );
  } finally {
    sites.server.closeAllConnections();
    await new Promise(done => sites.server.close(done));
    await own.close();
  }
  await runGiveBack({ chromium, dist, root, check, sleep });
};

const ownChecks = async ({ ctx, cdp, base, check, shoot, sleep, sites, opened, elsewhere, said }) => {
  const at = name => `http://${name}.newproject.localhost:${sites.port}`;
  const control = await ctx.newPage();
  opened.push(control);
  await control.goto(`${base}#/settings/projects`);
  await control.locator('[data-settings="project-open-tabs"]').waitFor({ timeout: 15_000 });
  const { api, wait, held, local, session, tab, count, site, newPage } = chromeOf({ ctx, control, sleep, opened });
  const menuOn = target => projectTabGroupMenuOn({ cdp, control, base, sleep }, target.id, target.url);
  const keysOf = () =>
    api(async () => ({
      local: Object.keys(await chrome.storage.local.get(null)),
      sync: Object.keys(await chrome.storage.sync.get(null)),
      session: Object.keys(await chrome.storage.session.get(null)),
    }));
  const keysBefore = await keysOf();

  // ---- 5. Settings: `tabs` held with «Recently closed» off — said, «Give it back» there (pressed in a browser of its own)
  const left = await wait(() => control.locator('[data-setting="project-from-open-tabs-left"]').isVisible(), 10_000);
  check(
    'project from open tabs (own browser): with tabs held and «Recently closed» off, «Open tabs» says DevTab.Dev can still read the tabs and offers «Give it back»',
    left.ok &&
      (await control.locator('[data-setting="project-from-open-tabs-left"]').innerText()).includes(
        'DevTab.Dev can still read your tabs’ titles and addresses, asked for when you made a project.',
      ) &&
      (await control.getByRole('button', { name: 'Give it back' }).count()) === 1 &&
      (await held('tabs')),
    `${left.ms} ms`,
  );
  // From here «Recently closed» is on: it holds `tabs`, so no page gives it back and every «Show …» needs no prompt.
  await api(
    ([start, keep]) =>
      chrome.storage.local.set({
        [start]: { version: 2, newTab: 'start', parts: { recentlyClosed: true }, order: [] },
        [keep]: true,
      }),
    [START, KEEP],
  );

  // ---- 6. a tab group of Chrome: its name and colour, its tabs as links, adopted; the project's page in it ------------
  const a = await site(`${at('a')}/paper`);
  const b = await site(`${at('b')}/notes`);
  const c = await site(`${at('c')}/draft`);
  const group = await api(
    async ([x, y]) => {
      const id = await chrome.tabs.group({ tabIds: [x, y] });
      await chrome.tabGroups.update(id, { title: 'Research', color: 'green' });
      return id;
    },
    [a.id, b.id],
  );
  const menu6 = await menuOn(a);
  const before6 = new Set(ctx.pages());
  await menu6.choose(ITEM);
  const { page: page6, self: self6 } = await newPage(before6);
  const url6 = page6.url();
  const state6 = await drawn(sleep, page6, 5);
  await page6.locator('[data-project-from-open-tabs-show="group"]').click();
  const rows6 = await wait(async () => {
    const state = await pageState(page6);
    return state.rows.length === 2 && state;
  });
  const id6 = await createOn(page6, sleep);
  const links6 = (await local(`projects.links.${id6}`))?.links ?? [];
  const kept6 = await wait(async () => {
    const memory = await session(MEMORY);
    return memory?.groups?.[group]?.project === id6 && memory.groups[group];
  });
  const live6 = await api(g => chrome.tabGroups.get(g).then(x => ({ title: x.title, color: x.color })), group);
  const inGroup6 = await wait(async () => (await tab(self6.id))?.groupId === group, 15_000);
  // Reopen: every tab of the group is known (its links' tabs, the page) — nothing opens, nothing is asked.
  const counted6 = await count();
  await page6.bringToFront();
  await page6.locator('[data-project-parts-reopen]').click();
  await sleep(1_500);
  const reopened = await count();
  const asked6 = await page6.locator('[data-project-reopen-dialog]').count();
  check(
    'project from open tabs (own browser): the menu on a tab of «Research» opens the page with the group’s id; «Its tab group “Research” (2 tabs)» chosen, named Research, green; «Show the group’s tabs» lists both ticked without a prompt; Create — two links, the group adopted, still «Research» green, the project’s page in it; Reopen opens nothing',
    url6.includes(`group=${group}`) &&
      state6.ok &&
      state6.value.sources.find(s => s.checked)?.label === 'Its tab group “Research” (2 tabs)' &&
      state6.value.name === 'Research' &&
      state6.value.colour === 'Green' &&
      rows6.ok &&
      rows6.value.rows.every(r => r.ticked) &&
      links6.map(l => l.name).join() === 'Paper · Lab,Notes · Lab' &&
      kept6.ok &&
      kept6.value.how === 'adopted' &&
      live6.title === 'Research' &&
      live6.color === 'green' &&
      inGroup6.ok &&
      JSON.stringify(reopened) === JSON.stringify(counted6) &&
      asked6 === 0,
    `${url6.split('#')[1]}; name ${JSON.stringify(state6.value?.name)}, colour ${state6.value?.colour}; ${JSON.stringify(state6.value?.sources)}; rows ${JSON.stringify(rows6.value?.rows)}; links ${JSON.stringify(links6.map(l => l.name))}; ${JSON.stringify(kept6.value)}; ${JSON.stringify(live6)}; the page in it after ${inGroup6.ms} ms; tabs ${counted6} → ${reopened}; asked ${asked6}`,
  );

  // ---- 7. the group of a project already: left with it (links only), then taken from it -------------------------------
  const menu7 = await menuOn(b);
  const before7 = new Set(ctx.pages());
  await menu7.choose(ITEM);
  const { page: page7 } = await newPage(before7);
  await drawn(sleep, page7, 5);
  await page7.locator('[data-source="group"] input').check();
  const state7 = await wait(async () => {
    const state = await pageState(page7);
    return state.owner.length === 2 && state;
  });
  await shoot(page7, 'project-from-open-tabs-02-group.png');
  await page7.locator('[data-project-from-open-tabs-show="group"]').click();
  await wait(async () => (await pageState(page7)).rows.length === 2);
  const id7 = await createOn(page7, sleep);
  const links7 = (await local(`projects.links.${id7}`))?.links ?? [];
  const stays7 = (await session(MEMORY))?.groups?.[group]?.project;
  // Taken: the group goes to the new project; Research's own page goes into a new group of Research in the window.
  const menu7b = await menuOn(b);
  const before7b = new Set(ctx.pages());
  await menu7b.choose(ITEM);
  const { page: page7b } = await newPage(before7b);
  await drawn(sleep, page7b, 5);
  await page7b.locator('[data-source="group"] input').check();
  await wait(async () => (await pageState(page7b)).owner.length === 2);
  await page7b.locator('[data-owner="take"] input').check();
  const note7 = await page7b.locator('[data-owner-note="take"]').innerText();
  const id7b = await createOn(page7b, sleep);
  const taken7 = await wait(async () => (await session(MEMORY))?.groups?.[group]?.project === id7b);
  const researchPage = await wait(async () => {
    const memory = await session(MEMORY);
    const now = await tab(self6.id);
    return now && now.groupId !== -1 && now.groupId !== group && memory?.groups?.[now.groupId]?.project === id6 && now;
  }, 15_000);
  check(
    'project from open tabs (own browser): a group of Research offers «Leave it with Research» (chosen) and «Take the group from Research»; left — the new project has its tabs as links, the group stays Research’s; taken — the group is the new project’s, and Research’s page goes into a new group of Research',
    state7.ok &&
      state7.value.owner.map(o => [o.way, o.label, o.checked].join(':')).join() ===
        'leave:Leave it with Research:true,take:Take the group from Research:false' &&
      links7.length === 2 &&
      stays7 === id6 &&
      note7 === 'Research will make a new group for its tabs in this window.' &&
      taken7.ok &&
      researchPage.ok,
    `${JSON.stringify(state7.value?.owner)}; links ${links7.length}; stays with ${stays7 === id6 ? 'Research' : stays7}; taken ${taken7.ok}; Research’s page ${JSON.stringify(researchPage.value)}`,
  );

  // ---- 8. a window's tabs moved to a new window with the page ---------------------------------------------------------
  const w2 = await api(u => chrome.windows.create({ url: u, focused: true }).then(w => w.id), `${at('d')}/board`);
  const d = await api(w => chrome.tabs.query({ windowId: w }).then(t => t[0].id), w2);
  await wait(() => api(i => chrome.tabs.get(i).then(t => t.status === 'complete'), d));
  const e = await site(`${at('e')}/paper`, w2);
  await api(w => chrome.tabs.create({ url: 'about:blank', windowId: w, active: false }), w2);
  const windows8 = (await count())[1];
  const menu8 = await menuOn({ id: d, url: `${at('d')}/board` });
  const before8 = new Set(ctx.pages());
  await menu8.choose(ITEM);
  const { page: page8, self: self8 } = await newPage(before8);
  await drawn(sleep, page8, 4);
  await page8.locator('[data-source="window"] input').check();
  await page8.locator('[data-project-from-open-tabs-show="window"]').click();
  const rows8 = await wait(async () => {
    const state = await pageState(page8);
    return state.rows.length === 2 && state;
  });
  await shoot(page8, 'project-from-open-tabs-03-list.png');
  await page8.locator('[data-action="window"] input').check();
  const id8 = await createOn(page8, sleep);
  const moved8 = await wait(async () => {
    const [pageNow, dNow, eNow] = await Promise.all([tab(self8.id), tab(d), tab(e.id)]);
    return (
      pageNow &&
      pageNow.windowId !== w2 &&
      dNow?.windowId === pageNow.windowId &&
      eNow?.windowId === pageNow.windowId &&
      pageNow
    );
  });
  const links8 = (await local(`projects.links.${id8}`))?.links ?? [];
  check(
    'project from open tabs (own browser): «This window’s tabs» lists the window’s two sites ticked, about:blank counted as one that cannot be a link; «Move them to a new window» — a new window with the project’s page and those tabs; both saved as links',
    rows8.ok &&
      rows8.value.rows.every(r => r.ticked) &&
      rows8.value.cannot === '1 tab cannot be a link: pages of Chrome, files, this extension.' &&
      moved8.ok &&
      (await count())[1] === windows8 + 1 &&
      links8.length === 2,
    `${JSON.stringify(rows8.value?.rows)}; ${rows8.value?.cannot}; moved ${JSON.stringify(moved8.value)}; links ${links8.length}`,
  );

  // ---- 9. tabs ticked across windows; the saved one closed, the others open ---------------------------------------------
  const menu9 = await menuOn(c);
  const before9 = new Set(ctx.pages());
  await menu9.choose(ITEM);
  const { page: page9 } = await newPage(before9);
  await drawn(sleep, page9, 4);
  await page9.locator('[data-source="choose"] input').check();
  await page9.locator('[data-project-from-open-tabs-show="choose"]').click();
  const rows9 = await wait(async () => {
    const state = await pageState(page9);
    return state.rows.length >= 4 && state;
  });
  // e is in the window «Move them to a new window» made: not this one.
  await page9.locator(`[data-tab-row="${e.id}"] button[role="checkbox"]`).click();
  await page9.locator('[data-action="close"] input').check();
  const id9 = await createOn(page9, sleep);
  const links9 = (await local(`projects.links.${id9}`))?.links ?? [];
  const closed9 = await wait(async () => (await tab(e.id)) === null);
  check(
    'project from open tabs (own browser): «Tabs I choose» lists the tabs by windows, none ticked; one ticked in another window and «Close the tabs saved as links» — its link saved, its tab closed; the others open',
    rows9.ok &&
      rows9.value.rows.every(r => !r.ticked) &&
      rows9.value.windows[0] === 'This window' &&
      rows9.value.windows.length >= 2 &&
      links9.length === 1 &&
      links9[0].url === `${at('e')}/paper` &&
      closed9.ok &&
      (await tab(d)) !== null &&
      (await tab(c.id)) !== null,
    `${JSON.stringify(rows9.value?.windows)} ${rows9.value?.rows.length} rows; links ${JSON.stringify(links9)}; closed ${closed9.ok}`,
  );

  // ---- 10. `tabs` taken back while a list is shown; then «Show …» asked again with no person to answer ----------------
  const menu10 = await menuOn(c);
  const before10 = new Set(ctx.pages());
  await menu10.choose(ITEM);
  const { page: page10 } = await newPage(before10);
  await drawn(sleep, page10, 4);
  await page10.locator('[data-source="window"] input').check();
  await page10.locator('[data-project-from-open-tabs-show="window"]').click();
  const listed10 = await wait(async () => (await pageState(page10)).rows.length > 0);
  await api(() => chrome.permissions.remove({ permissions: ['tabs'] }));
  const cleared10 = await wait(async () => {
    const state = await pageState(page10);
    return state.rows.length === 0 && state.note && state;
  });
  check(
    'project from open tabs (own browser): tabs taken back while a list is shown — the rows go, the page says Chrome took it back, «Show …» is offered again',
    listed10.ok &&
      cleared10.ok &&
      cleared10.value.note === 'Chrome took the permission back, so the tabs’ titles are not shown any more.' &&
      cleared10.value.show === 'Show this window’s tabs',
    JSON.stringify(cleared10.value),
  );
  // Chrome's prompt for `tabs`, asked from a real click with nobody to answer it (the browser has no window here).
  const windowsBefore = (await count())[1];
  await page10.locator('[data-project-from-open-tabs-show="window"]').click();
  await sleep(5_000);
  const probe = await pageState(page10);
  const probeHeld = await held('tabs');
  const probeWindows = (await count())[1];
  // What Chrome does here is the finding (the details say it): waiting for a prompt nobody sees, or refusing at once.
  const answer =
    probe.note === 'Waiting for your answer in Chrome’s prompt…'
      ? 'waits'
      : probe.note?.startsWith('Chrome did not allow it.')
        ? 'refused'
        : 'other';
  check(
    'project from open tabs (own browser): «Show …» without tabs asks Chrome from the click; with no person to answer nothing is read and tabs stays not held',
    answer !== 'other' && probe.rows.length === 0 && !probeHeld,
    `Chrome ${answer === 'waits' ? 'neither granted nor refused in 5 s (a prompt nobody answers)' : answer === 'refused' ? 'refused at once' : 'said something else'}: note ${JSON.stringify(probe.note)}, tabs held ${probeHeld}, windows ${windowsBefore} → ${probeWindows}`,
  );

  // ---- 12. over the browser: nothing elsewhere, nothing stored but the links, the reading record empty ----------------
  const keysAfter = await keysOf();
  const added = kind => keysAfter[kind].filter(k => !keysBefore[kind].includes(k));
  // Every record but the links: no site's address or title in it.
  const outsideLinks = JSON.stringify(
    await api(
      async ([local, session]) => [await chrome.storage.local.get(local), await chrome.storage.session.get(session)],
      [added('local').filter(k => !k.startsWith('projects.links.')), added('session')],
    ),
  );
  const reading = await session(READING);
  const traced = said.filter(line => TRACES.test(line));
  check(
    'project from open tabs (own browser): no request beyond the invented sites; nothing in chrome.storage.sync; no site’s address or title in any record but the links; the reading record holds at most the page still asking; no log or console line names a site or a title',
    elsewhere.length === 0 &&
      added('sync').length === 0 &&
      added('local').some(k => k.startsWith('projects.links.e_')) &&
      !TRACES.test(outsideLinks) &&
      (reading === null || reading.tabs.length <= 1) &&
      traced.length === 0,
    `local +${added('local').join(' ')}; session +${added('session').join(' ')}; reading ${JSON.stringify(reading)}; elsewhere ${elsewhere.slice(0, 3).join(' ')}; traced ${traced.slice(0, 2).join(' | ')}`,
  );
  // The pages of this browser are closed with it.
  for (const p of [page6, page7, page7b, page8, page9, page10]) opened.push(p);
};

/** «Give it back» in Settings, in a browser of its own where `tabs` was granted at the first load (§12.3 item 11). */
const runGiveBack = async ({ chromium, dist, root, check, sleep }) => {
  const own = await ownBrowser({ chromium, dist, root, name: 'from-open-tabs-give-back', granted: ['tabs'] });
  try {
    const control = await own.ctx.newPage();
    await control.goto(`${own.base}#/settings/projects`);
    const line = control.locator('[data-setting="project-from-open-tabs-left"]');
    const shown = await until(sleep, () => line.isVisible(), 10_000);
    await control.getByRole('button', { name: 'Give it back' }).click();
    const given = await until(
      sleep,
      async () => !(await control.evaluate(() => chrome.permissions.contains({ permissions: ['tabs'] }))),
      10_000,
    );
    const gone = await until(sleep, async () => !(await line.isVisible()), 10_000);
    check(
      'project from open tabs (give back): «Give it back» in Settings gives tabs back to Chrome, and the line goes',
      shown.ok && given.ok && gone.ok,
      `shown ${shown.ms} ms; given back ${given.ms} ms; the line gone ${gone.ms} ms`,
    );
  } catch (error) {
    check('project from open tabs (give back): the step runs to its end', false, String(error).split('\n')[0]);
  } finally {
    await own.close();
  }
};

/** The free build (one check in scripts/e2e-projects/openFiles.mjs): the sources are offered there too. */
export const runProjectFromOpenTabsFree = async ({ page, check }) => {
  await page.evaluate(() => (location.hash = '#/projects/new'));
  const sources = await page
    .locator('[data-project-from-open-tabs="sources"] [data-source]')
    .first()
    .waitFor({ timeout: 15_000 })
    .then(
      () =>
        page
          .locator('[data-project-from-open-tabs="sources"] [data-source]')
          .evaluateAll(rows => rows.map(r => r.dataset.source)),
      () => [],
    );
  check(
    'project from open tabs (free): the page «New project» offers where to start from',
    sources.join() === 'nothing,window,choose',
    sources.join(),
  );
  await page.evaluate(() => (location.hash = '#/projects'));
};
