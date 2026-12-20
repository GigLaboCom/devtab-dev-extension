// The toolbar menu's projects (popup-open-project §12, popup-all-projects §12), in the built extension, run by
// scripts/e2e-projects.mjs in a browser of its own without a companion: `tabGroups` held from the installation (asked
// for in the shared browser, it would reload the extension under the scripted companion), `activeTab` turned on and off
// by the switch in Settings, clicked as a person would; the registry seeded with projects made here (`e_…`, made on a
// page: nothing takes them away), three recent ones, «Docs» with two links. The real menu is opened by
// Extensions.triggerAction and read through its own session of the protocol (task 3's helper), its keys pressed as the
// keyboard would. What is checked: after «New project…» five projects to open, then «All projects…» when there are more;
// choosing one opens it and leaves the tab the menu was opened on alone — a new tab right of it, its links opened by
// Reopen's ask; brought forward when it is open, in this window or another; our blank new tab used; «Own window», a
// window; with tab groups on, in its group —; «All projects…» lists every project to open: its words, the field with
// the focus, the palette's order with the marks, typing searches, from a row too, Escape back to the item and again
// closes the popup; the tab goes to a project only from «Save this tab to a project…» (with groups «Add this tab to a
// project…», «… and save it…»): a choice in its list saves the address, puts the tab into the project's group (made in
// the window when there is none, named and coloured after the project), or both; a row with nothing to do is never
// chosen. Chrome is read through the API from a page of ours, and the pages through the protocol. The waits are polls
// with a limit only against a hang; their times go to the details.
//
// The network is the step's own: the invented sites are `*.allprojects.localhost`, served by a server of the step's on
// the loopback; any other http(s) request is said. Screenshots: popup-all-projects-*.png.

/* global document, chrome -- page.evaluate callbacks run in the pages */

import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { themeMode } from '../e2e-theme.mjs';
import { projectTabGroupMenuOn } from './projectTabGroup.mjs';

const INVENTED = /\.allprojects\.localhost$/;
const ENTITIES = 'projects.entities';
const RECENT = 'projects.recent';
const KEEP = 'projectTabGroup.keep';
const ITEM = 'all-projects';
/** «Save this tab to a project…» (popup-open-project). */
const TAB_ITEM = 'tab-to-project';
/** «New project…» (project-from-open-tabs: its own step checks it); the projects to open come after it. */
const NEW_ITEM = 'project-from-open-tabs-new';
const rowOf = id => `open-project-${id}`;
const ASK = 'projectTabGroup.reopen';
const MARK = /^\/project-marks\/[a-z]+\/[0-9a-f]{4}\.svg$/;
const SAVE_LABEL = 'Save the tab you are on to a project from the toolbar menu';
const TITLES = { '/browse/API-142': 'API-142 · Tracker', '/deploy': 'Deploy · Docs', '/wiki': 'Wiki · Team' };

const P = (id, name) => ({ id: `e_${id}`, name });
const RECENT_PROJECTS = [P('repo00000001', 'repo'), P('docs00000001', 'Docs'), P('trackerui001', 'tracker-ui')];
const OTHER_PROJECTS = [
  P('zebra0000001', 'zebra'),
  P('payments0001', 'payments'),
  P('eclair000001', 'Éclair'),
  P('core00000001', 'core'),
  P('billing00001', 'billing'),
  P('mobile000001', 'mobile'),
  P('apigateway01', 'api-gateway'),
  P('infra0000001', 'infra'),
  P('frontend0001', 'frontend'),
];
/** The list's order: the recent ones, then the others by name (Éclair as an E). */
const ORDER = [
  'repo',
  'Docs',
  'tracker-ui',
  'api-gateway',
  'billing',
  'core',
  'Éclair',
  'frontend',
  'infra',
  'mobile',
  'payments',
  'zebra',
];
const idOf = name => [...RECENT_PROJECTS, ...OTHER_PROJECTS].find(p => p.name === name).id;
const record = projects => ({
  version: 1,
  projects: projects.map(p => ({ ...p, named: true, made: 'page', created: 1, folders: [] })),
  detached: [],
  aliases: {},
});

/** The check of this step that also runs alone (PROJECTS_ALONE): it runs the whole step. */
export const POPUP_ALL_PROJECTS_ALONE =
  'popup all projects: after «New project…» the menu has five projects to open, then «All projects…»; nothing to save the tab without its permission';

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

const KEY_CODES = { Backspace: 8, Enter: 13, Escape: 27, End: 35, Home: 36, ArrowUp: 38, ArrowDown: 40 };
/** A key pressed in the popup as the keyboard would (trusted input of the protocol); a closing popup answers no more. */
const press = async (menu, key) => {
  const code = KEY_CODES[key];
  const common = { key, code: key, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code };
  const enter = key === 'Enter' ? { text: '\r', unmodifiedText: '\r' } : {};
  await menu
    .send('Input.dispatchKeyEvent', { type: key === 'Enter' ? 'keyDown' : 'rawKeyDown', ...common, ...enter })
    .catch(() => undefined);
  await menu.send('Input.dispatchKeyEvent', { type: 'keyUp', ...common }).catch(() => undefined);
};
/** Letters typed as the keyboard types them: a key down with its text, then up. */
const type = async (menu, text) => {
  for (const ch of text) {
    const upper = ch.toUpperCase();
    const vk = /^[a-z]$/i.test(ch) ? upper.charCodeAt(0) : 0;
    const code = vk ? `Key${upper}` : '';
    const common = { key: ch, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk };
    await menu.send('Input.dispatchKeyEvent', { type: 'keyDown', ...common, text: ch, unmodifiedText: ch });
    await menu.send('Input.dispatchKeyEvent', { type: 'keyUp', ...common });
  }
};
const isOpen = menu => menu.evaluate(() => true).catch(() => false);

/** The popup as it draws itself: the menu's rows, the list's, where the focus is. */
const stateOf = menu =>
  menu.evaluate(() => {
    const root = document.querySelector('.kit-menu-projects');
    const field = root?.querySelector('input') ?? null;
    const active = document.activeElement;
    return {
      menuHidden: document.getElementById('menu').hidden,
      items: [...document.querySelectorAll('#menu [data-item]')].map(b => ({
        id: b.dataset.item,
        text: b.textContent,
        icon: b.querySelector('img')?.getAttribute('src') ?? null,
      })),
      list: !!root,
      back: root?.querySelector('[data-back]')?.textContent ?? null,
      heading: root?.querySelector('[data-heading]')?.textContent ?? null,
      placeholder: field?.placeholder ?? null,
      field: field?.value ?? null,
      focus:
        active === field
          ? 'field'
          : (active?.dataset?.project ?? active?.dataset?.item ?? active?.tagName?.toLowerCase() ?? null),
      rows: [...(root?.querySelectorAll('[data-project]') ?? [])]
        .filter(b => !b.closest('li').hidden)
        .map(b => ({
          id: b.dataset.project,
          name: b.querySelector('.kit-menu-item-text')?.textContent ?? null,
          hint: b.querySelector('.kit-menu-item-hint')?.textContent ?? null,
          icon: b.querySelector('img')?.getAttribute('src') ?? null,
          disabled: b.getAttribute('aria-disabled') === 'true',
          title: b.title,
        })),
      none: root ? !root.querySelector('[data-none]').hidden : null,
      size: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
    };
  });

/** A browser of the step's own: the build loaded twice — `tabGroups` required at the first load, as built at the second. */
const ownBrowser = async ({ chromium, dist, root }) => {
  const state = join(root, '.state/e2e');
  const ext = join(state, 'projects-ext-all-projects');
  rmSync(ext, { recursive: true, force: true });
  cpSync(dist, ext, { recursive: true });
  const built = readFileSync(join(ext, 'manifest.json'), 'utf8');
  const manifest = JSON.parse(built);
  const profile = mkdtempSync(join(state, 'projects-all-projects-profile-'));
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
      permissions: [...manifest.permissions, 'tabGroups'],
      optional_permissions: manifest.optional_permissions.filter(p => p !== 'tabGroups'),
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
      await ctx.close().catch(() => undefined);
      rmSync(profile, { recursive: true, force: true });
      rmSync(ext, { recursive: true, force: true });
    },
  };
};

export const runPopupAllProjects = async ({ chromium, dist, root, check, shoot, sleep }) => {
  const sites = await inventedSites();
  const own = await ownBrowser({ chromium, dist, root });
  const elsewhere = [];
  own.ctx.on('request', request => {
    const url = request.url();
    if (/^https?:/.test(url) && !INVENTED.test(new URL(url).hostname)) elsewhere.push(url);
  });
  const opened = [];
  try {
    await allProjectsChecks({ ...own, check, shoot, sleep, sites, opened, elsewhere });
  } catch (error) {
    check(
      'popup all projects: the step runs to its end',
      false,
      String(error)
        .split('\n')
        .filter(line => line.trim())
        .slice(0, 3)
        .join(' / '),
    );
  } finally {
    for (const page of opened) await page.close().catch(() => undefined);
    sites.server.closeAllConnections();
    await new Promise(done => sites.server.close(done));
    await own.close();
  }
};

const allProjectsChecks = async ({ ctx, cdp, base, check, shoot, sleep, sites, opened, elsewhere }) => {
  const at = name => `http://${name}.allprojects.localhost:${sites.port}`;
  const control = await ctx.newPage();
  opened.push(control);
  await control.goto(`${base}#/settings/projects`);
  await control.locator('[data-settings="project-open-tabs"]').waitFor({ timeout: 15_000 });
  const api = (fn, arg) => control.evaluate(fn, arg);
  const wait = (probe, limit) => until(sleep, probe, limit);
  const linksOf = id => api(k => chrome.storage.local.get(k).then(r => r[k]?.links ?? []), `projects.links.${id}`);
  const tabOf = id =>
    api(
      i =>
        chrome.tabs.get(i).then(
          async t => ({
            windowId: t.windowId,
            index: t.index,
            active: t.active,
            groupId: t.groupId,
            group:
              t.groupId === -1
                ? null
                : await chrome.tabGroups.get(t.groupId).then(g => ({ title: g.title, color: g.color })),
          }),
          () => null,
        ),
      id,
    );
  const countTabs = () => api(() => chrome.tabs.query({}).then(t => t.length));
  const countWindows = () => api(() => chrome.windows.getAll().then(w => w.length));
  /** Our own tabs, as Chrome lists the extension's documents: tab, window, address. */
  const ours = () =>
    api(() =>
      chrome.runtime
        .getContexts({ contextTypes: ['TAB'] })
        .then(found => found.map(c => ({ tab: c.tabId, window: c.windowId, url: c.documentUrl ?? '' }))),
    );
  const pagesOf = async id => (await ours()).filter(c => c.url.includes(`#/projects/${id}`));
  const askKept = () => api(k => chrome.storage.session.get(k).then(r => r[k] ?? null), ASK);
  const site = async url => {
    const tab = await api(u => chrome.tabs.create({ url: u, active: true }), url);
    await until(sleep, () => api(i => chrome.tabs.get(i).then(t => t.status === 'complete'), tab.id), 15_000);
    return { id: tab.id, url };
  };
  const turn = async want => {
    await control.bringToFront();
    await control.getByRole('switch', { name: SAVE_LABEL }).click();
    return until(
      sleep,
      async () => (await api(() => chrome.permissions.contains({ permissions: ['activeTab'] }))) === want,
      10_000,
    );
  };
  const menuOn = target => projectTabGroupMenuOn({ cdp, control, base, sleep }, target.id, target.url);
  /** The menu opened on the tab, `item` focused and chosen by Enter: the list's state once drawn; `shot` — first the menu's picture. */
  const listOn = async (target, item, shot) => {
    const menu = await menuOn(target);
    const before = await stateOf(menu);
    await menu.send('Runtime.evaluate', { expression: `document.querySelector('[data-item="${item}"]')?.focus()` });
    const focused = await stateOf(menu);
    if (shot) await shoot(menu.shot, shot);
    await press(menu, 'Enter');
    const drawn = await wait(async () => {
      const state = await stateOf(menu);
      return state.list && state;
    }, 10_000);
    return { menu, before, focused, list: drawn.value ?? (await stateOf(menu)), ms: drawn.ms };
  };
  /** The popup closed after a choice made by the keys. */
  const closedAfter = async menu => {
    const gone = await wait(async () => !(await isOpen(menu)), 5_000);
    await menu.close();
    return gone;
  };
  const seed = projects =>
    api(
      ([entities, recent, value, recentValue]) =>
        chrome.storage.local.set({ [entities]: value, [recent]: recentValue }),
      [ENTITIES, RECENT, record(projects), { version: 1, projects: RECENT_PROJECTS }],
    );
  const docsId = idOf('Docs');
  const DOCS_LINKS = [`${at('docs')}/deploy`, `${at('wiki')}/wiki`];
  await seed([...RECENT_PROJECTS, ...OTHER_PROJECTS]);
  await api(
    ([key, urls]) =>
      chrome.storage.local.set({
        [key]: {
          version: 1,
          links: urls.map((url, n) => ({ id: `l_docslinka${'ab'[n]}`, name: `link ${n + 1}`, url })),
        },
      }),
    [`projects.links.${docsId}`, DOCS_LINKS],
  );
  const pageUrls = () => ctx.pages().map(p => p.url());

  // ---- 1. after «New project…»: five projects to open, «All projects…»; without activeTab nothing to save --------------
  const tracker = await site(`${at('tracker')}/browse/API-142`);
  const menu1 = await menuOn(tracker);
  const one = await stateOf(menu1);
  await shoot(menu1.shot, 'popup-all-projects-00-menu.png');
  await menu1.close();
  const ids1 = one.items.map(i => i.id);
  const rows1 = one.items.filter(i => i.id.startsWith('open-project-'));
  const first5 = ORDER.slice(0, 5);
  check(
    POPUP_ALL_PROJECTS_ALONE,
    ids1.slice(ids1.indexOf(NEW_ITEM) + 1).join() === [...first5.map(n => rowOf(idOf(n))), ITEM].join() &&
      rows1.map(r => r.text).join() === first5.join() &&
      rows1.every(r => MARK.test(r.icon ?? '')) &&
      one.items.at(-1)?.text === 'All projects…' &&
      !ids1.includes(TAB_ITEM),
    JSON.stringify(one.items.slice(ids1.indexOf('settings'))),
  );

  // ---- 2. «Docs» on a site's tab: its page in a new tab right of it, its links by Reopen; the tab left alone ----------
  const tabs2 = await countTabs();
  const trackerAt = await tabOf(tracker.id);
  const menu2 = await menuOn(tracker);
  await menu2.choose(rowOf(docsId));
  const docsPage = await wait(async () => (await pagesOf(docsId))[0]);
  const links2 = await wait(async () => DOCS_LINKS.every(u => pageUrls().includes(u)), 20_000);
  const askTaken = await wait(async () => (await askKept()) === null, 10_000);
  const docsTab = docsPage.ok ? await tabOf(docsPage.value.tab) : null;
  const trackerAfter = await tabOf(tracker.id);
  const savedAnywhere = await api(() =>
    chrome.storage.local
      .get(null)
      .then(all =>
        Object.entries(all).some(([k, v]) => k.startsWith('projects.links.') && JSON.stringify(v).includes('tracker')),
      ),
  );
  check(
    'popup open project: choosing «Docs» on a site’s tab opens Docs’ page in a new tab right of it, in front, and Reopen opens its two links; the tab the menu was on keeps its address, stays out of groups and is saved nowhere; the ask is taken',
    docsPage.ok &&
      docsTab?.windowId === trackerAt.windowId &&
      docsTab?.index === trackerAt.index + 1 &&
      docsTab?.active === true &&
      links2.ok &&
      askTaken.ok &&
      (await countTabs()) === tabs2 + 3 &&
      trackerAfter?.groupId === -1 &&
      pageUrls().includes(tracker.url) &&
      !savedAnywhere,
    `Docs ${JSON.stringify(docsTab)} (the tab at ${trackerAt.index}) in ${docsPage.ms} ms; links in ${links2.ms} ms; ask taken in ${askTaken.ms} ms`,
  );

  // ---- 3. again from another tab: no new tab, Docs' page in front -----------------------------------------------------
  const notes = await site(`${at('notes')}/page`);
  const tabs3 = await countTabs();
  const menu3 = await menuOn(notes);
  await menu3.choose(rowOf(docsId));
  const front3 = await wait(async () => (await tabOf(docsPage.value?.tab))?.active === true);
  check(
    'popup open project: «Docs» again from another tab brings its page forward; nothing new opens, the tab stays',
    front3.ok &&
      (await countTabs()) === tabs3 &&
      (await pagesOf(docsId)).length === 1 &&
      pageUrls().includes(notes.url),
    `${front3.ms} ms`,
  );

  // ---- 4. from a second window: Docs' tab and its window come forward; nothing opens in either ------------------------
  // Another tab in front of Docs' window first: the choice is to bring Docs' tab back.
  await api(i => chrome.tabs.update(i, { active: true }), notes.id);
  const secondUrl = `${at('second')}/page`;
  const second = await api(
    u =>
      chrome.windows.create({ url: u, type: 'normal', focused: true }).then(w => ({ window: w.id, tab: w.tabs[0].id })),
    secondUrl,
  );
  await until(sleep, () => api(i => chrome.tabs.get(i).then(t => t.status === 'complete'), second.tab), 15_000);
  const tabs4 = await countTabs();
  // Headless Chrome calls every window focused (getAll, getLastFocused): what Chrome says of focus is only said here.
  await api(() => {
    globalThis.__focused = [];
    chrome.windows.onFocusChanged.addListener(id => globalThis.__focused.push(id));
  });
  const menu4 = await menuOn({ id: second.tab, url: secondUrl });
  await menu4.choose(rowOf(docsId));
  let seen4 = null;
  const front4 = await wait(async () => {
    const tab = await tabOf(docsPage.value?.tab);
    const windows = await api(() => chrome.windows.getAll().then(all => all.map(w => [w.id, w.focused])));
    const focused = await api(() => chrome.windows.getLastFocused().then(w => w.id));
    const events = await api(() => globalThis.__focused);
    seen4 = { docs: tab && [tab.windowId, tab.active], second: second.window, focused, windows, events };
    return tab?.active === true;
  });
  const secondTabs = await api(w => chrome.tabs.query({ windowId: w }).then(t => t.length), second.window);
  check(
    'popup open project: from a second window, «Docs» brings its tab forward (and asks for its window: said — headless Chrome calls every window focused); nothing opens in either window',
    front4.ok && (await countTabs()) === tabs4 && secondTabs === 1,
    `${JSON.stringify(seen4)} in ${front4.ms} ms`,
  );
  await api(w => chrome.windows.remove(w), second.window).catch(() => undefined);

  // ---- 5. our blank new tab: the project opens in it ---------------------------------------------------------------
  const start = await api(u => chrome.tabs.create({ url: u, active: true }).then(t => t.id), base);
  await wait(async () => (await ours()).some(c => c.tab === start && c.url === base));
  const tabs5 = await countTabs();
  const repoId = idOf('repo');
  const menu5 = await menuOn({ id: start, url: base });
  await menu5.choose(rowOf(repoId));
  const here5 = await wait(async () =>
    (await ours()).find(c => c.tab === start && c.url.includes(`#/projects/${repoId}`)),
  );
  check(
    'popup open project: on our blank new tab «repo» opens in that tab itself; no new tab',
    here5.ok && (await countTabs()) === tabs5 && (await pagesOf(repoId)).length === 1,
    `${here5.ms} ms; ${JSON.stringify(here5.value)}`,
  );

  // ---- 6. «All projects…»: every project to open; the search; Escape back, and again closes; a choice opens -----------
  const six = await listOn(notes, ITEM, 'popup-all-projects-01-menu-all.png');
  const names6 = six.list.rows.map(r => r.name);
  const others6 = names6.filter(n => ORDER.slice(RECENT_PROJECTS.length).includes(n));
  check(
    'popup all projects: «All projects…» chosen by the keys keeps the popup and shows «Open a project» in place of the menu — «Back», the field with the focus, every project in the palette’s order with its mark, no state, each to open',
    six.focused.focus === ITEM &&
      six.list.menuHidden &&
      six.list.back === 'Back' &&
      six.list.heading === 'Open a project' &&
      six.list.placeholder === 'Search projects' &&
      six.list.focus === 'field' &&
      six.list.field === '' &&
      // The suite's build adds the demo's projects to the registry once a project's page opened (D100): they are rows too.
      ORDER.every(n => names6.includes(n)) &&
      names6.slice(0, RECENT_PROJECTS.length).sort().join() ===
        RECENT_PROJECTS.map(p => p.name)
          .sort()
          .join() &&
      others6.join() === ORDER.slice(RECENT_PROJECTS.length).join() &&
      six.list.rows.every(r => MARK.test(r.icon ?? '') && !r.disabled && r.hint === null && r.title === r.name) &&
      six.list.none === false,
    `${JSON.stringify(names6)}; the list drawn ${six.ms} ms after Enter; the popup ${six.list.size.join(' × ')}`,
  );
  await shoot(six.menu.shot, 'popup-all-projects-02-list-open.png');
  await type(six.menu, 'ECL');
  const typed = await stateOf(six.menu);
  await press(six.menu, 'Backspace');
  await press(six.menu, 'Backspace');
  await press(six.menu, 'Backspace');
  await press(six.menu, 'ArrowDown');
  await press(six.menu, 'ArrowDown');
  const second6 = await stateOf(six.menu);
  await type(six.menu, 'pay');
  const fromRow = await stateOf(six.menu);
  await press(six.menu, 'ArrowDown');
  const onPayments = await stateOf(six.menu);
  await press(six.menu, 'ArrowDown');
  const round = await stateOf(six.menu);
  check(
    'popup all projects: typing searches at once without case or diacritics; a letter typed on a row goes to the field; the arrows go round through the field',
    typed.field === 'ECL' &&
      typed.rows.map(r => r.name).join() === 'Éclair' &&
      second6.focus === six.list.rows[1]?.id &&
      second6.rows.length === six.list.rows.length &&
      fromRow.focus === 'field' &&
      fromRow.field === 'pay' &&
      fromRow.rows.map(r => r.name).join() === 'payments' &&
      onPayments.focus === idOf('payments') &&
      round.focus === 'field',
    JSON.stringify({ typed: typed.rows.map(r => r.name), second: second6.focus, fromRow, round: round.focus }),
  );
  await type(six.menu, 'zzz');
  const none = await stateOf(six.menu);
  await press(six.menu, 'Escape');
  const back = await stateOf(six.menu);
  await press(six.menu, 'Escape');
  const closed = await closedAfter(six.menu);
  check(
    'popup all projects: nothing found is said; Escape goes back to the menu with the focus on «All projects…», and Escape again closes the popup',
    none.none === true && none.rows.length === 0 && !back.list && !back.menuHidden && back.focus === ITEM && closed.ok,
    `${JSON.stringify({ none: none.none, back: [back.list, back.menuHidden, back.focus] })}; closed in ${closed.ms} ms`,
  );
  const tabs6 = await countTabs();
  const zebraId = idOf('zebra');
  const zeb = await listOn(notes, ITEM);
  await type(zeb.menu, 'zeb');
  await press(zeb.menu, 'ArrowDown');
  const onZebra = await stateOf(zeb.menu);
  await press(zeb.menu, 'Enter');
  const zebraPage = await wait(async () => (await pagesOf(zebraId))[0]);
  const gone6 = await closedAfter(zeb.menu);
  const zebraTab = zebraPage.ok ? await tabOf(zebraPage.value.tab) : null;
  const notesAt = await tabOf(notes.id);
  check(
    'popup all projects: in the list «zeb» and Enter open zebra’s page in a new tab right of the tab, which stays as it was; the popup closes',
    onZebra.focus === zebraId &&
      zebraPage.ok &&
      zebraTab?.windowId === notesAt.windowId &&
      zebraTab?.index === notesAt.index + 1 &&
      notesAt.groupId === -1 &&
      pageUrls().includes(notes.url) &&
      gone6.ok &&
      (await countTabs()) === tabs6 + 1,
    `zebra ${JSON.stringify(zebraTab)}, the tab at ${notesAt.index}, in ${zebraPage.ms} ms`,
  );

  // ---- 7. «Own window»: a new normal window with the project's page ---------------------------------------------------
  const ownId = idOf('tracker-ui');
  const ownKey = `projects.settings.${ownId}`;
  await api(k => chrome.storage.local.set({ [k]: { version: 1, ownWindow: 'on' } }), ownKey);
  const windows7 = await countWindows();
  const menu7 = await menuOn(notes);
  await menu7.choose(rowOf(ownId));
  const page7 = await wait(async () => (await pagesOf(ownId))[0]);
  const window7 = page7.ok ? await api(w => chrome.windows.get(w).then(x => x.type), page7.value.window) : null;
  check(
    'popup open project: a project whose «Own window» is on opens in a new normal window of its own; the tab stays',
    page7.ok &&
      page7.value.window !== notesAt.windowId &&
      window7 === 'normal' &&
      (await countWindows()) === windows7 + 1 &&
      (await tabOf(notes.id))?.windowId === notesAt.windowId,
    `${JSON.stringify(page7.value)} (${window7}) in ${page7.ms} ms`,
  );
  if (page7.ok) await api(w => chrome.windows.remove(w), page7.value.window).catch(() => undefined);
  await api(k => chrome.storage.local.remove(k), ownKey);

  // ---- 8. with activeTab: «Save this tab to a project…» — the list saves; then «Saved already», never chosen ------------
  const turnedOn = await turn(true);
  if (!turnedOn.ok) throw new Error('activeTab was not granted by the click');
  const eight = await listOn(tracker, TAB_ITEM, 'popup-all-projects-03-menu-save.png');
  const ids8 = eight.before.items.map(i => i.id);
  const names8 = eight.list.rows.map(r => r.name);
  check(
    'popup all projects: with activeTab «Save this tab to a project…» comes after «All projects…»; chosen by the keys it shows «Save this tab to a project» — every project with its mark, each to save to',
    ids8[ids8.indexOf(ITEM) + 1] === TAB_ITEM &&
      eight.before.items.find(i => i.id === TAB_ITEM)?.text === 'Save this tab to a project…' &&
      eight.focused.focus === TAB_ITEM &&
      eight.list.heading === 'Save this tab to a project' &&
      eight.list.focus === 'field' &&
      ORDER.every(n => names8.includes(n)) &&
      eight.list.rows.every(r => MARK.test(r.icon ?? '') && !r.disabled && r.title === `Save this tab to ${r.name}`),
    `${JSON.stringify(ids8.slice(ids8.indexOf(NEW_ITEM)))}; ${JSON.stringify(names8)}`,
  );
  await shoot(eight.menu.shot, 'popup-all-projects-04-list-save-light.png');
  const tabsBefore = await countTabs();
  await type(eight.menu, 'zeb');
  await press(eight.menu, 'ArrowDown');
  const onZebra8 = await stateOf(eight.menu);
  await press(eight.menu, 'Enter');
  const saved = await wait(async () => (await linksOf(zebraId)).find(l => l.url === tracker.url));
  const gone8 = await closedAfter(eight.menu);
  const again = await listOn(tracker, TAB_ITEM);
  await type(again.menu, 'zeb');
  await press(again.menu, 'ArrowDown');
  await press(again.menu, 'Enter');
  await sleep(300);
  const stays = await stateOf(again.menu).catch(() => null);
  check(
    'popup all projects: Enter on «zebra» keeps the page’s address and title as its link, opens nothing and closes the popup; next time its row says «Saved already» and Enter on it does nothing',
    onZebra8.focus === zebraId &&
      saved.ok &&
      saved.value.name === TITLES['/browse/API-142'] &&
      gone8.ok &&
      (await countTabs()) === tabsBefore &&
      (await tabOf(tracker.id))?.groupId === -1 &&
      stays?.list === true &&
      stays.rows[0]?.name === 'zebra' &&
      stays.rows[0]?.disabled === true &&
      stays.rows[0]?.hint === 'Saved already' &&
      stays.rows[0]?.title === 'Saved to zebra already',
    `${JSON.stringify(saved.value)} in ${saved.ms} ms; ${JSON.stringify(stays?.rows)}`,
  );
  await press(again.menu, 'Escape');
  await press(again.menu, 'Escape');
  await again.menu.close();

  // ---- 9. the dark theme; no more projects than rows: no «All projects…», saving stays --------------------------------
  await themeMode(ctx, base, 'Dark');
  const dark = await listOn(tracker, TAB_ITEM);
  const darkMode = await dark.menu.evaluate(() => document.documentElement.dataset.mode);
  await shoot(dark.menu.shot, 'popup-all-projects-05-list-dark.png');
  await dark.menu.close();
  await themeMode(ctx, base, 'Light');
  await seed(RECENT_PROJECTS);
  const few = await menuOn(tracker);
  const fewItems = (await stateOf(few)).items.map(i => i.id);
  await few.close();
  await seed([...RECENT_PROJECTS, ...OTHER_PROJECTS]);
  check(
    'popup all projects: the list follows the dark theme; with no more projects than rows the menu has no «All projects…», and «Save this tab to a project…» stays',
    darkMode === 'dark' &&
      dark.list.list &&
      !fewItems.includes(ITEM) &&
      fewItems.includes(TAB_ITEM) &&
      fewItems.filter(id => id.startsWith('open-project-')).length === RECENT_PROJECTS.length,
    `${darkMode}; ${JSON.stringify(fewItems.slice(fewItems.indexOf(NEW_ITEM)))}`,
  );

  // ---- 10. groups on and saving: a project without a group in the window gets one, and the link; groups only ----------
  await api(key => chrome.storage.local.set({ [key]: true }), KEEP);
  const docs = await site(`${at('docs')}/release`);
  const on = await wait(
    () =>
      api(
        i => chrome.runtime.sendMessage({ type: 'projectTabGroup/menu', v: 1, tabId: i }).then(a => a?.on === true),
        docs.id,
      ),
    10_000,
  );
  const ten = await listOn(docs, TAB_ITEM);
  await type(ten.menu, 'core');
  const coreRow = (await stateOf(ten.menu)).rows[0];
  await press(ten.menu, 'ArrowDown');
  await press(ten.menu, 'Enter');
  const grouped = await wait(async () => {
    const tab = await tabOf(docs.id);
    return tab?.group?.title === 'core' && tab;
  });
  const savedCore = await wait(async () => (await linksOf(idOf('core'))).find(l => l.url === docs.url));
  await ten.menu.close();
  const colour = /^\/project-marks\/([a-z]+)\//.exec(coreRow?.icon ?? '')?.[1];
  check(
    'popup all projects: with tab groups on, the item says «Add this tab to a project and save it…»; choosing «core», which has no group in the window, makes its group — named and coloured after it — with the tab in it, and saves the link',
    on.ok &&
      ten.before.items.find(i => i.id === TAB_ITEM)?.text === 'Add this tab to a project and save it…' &&
      ten.list.heading === 'Add this tab to a project and save it' &&
      coreRow?.title === 'Add this tab to core and save it' &&
      grouped.ok &&
      grouped.value.group.color === colour &&
      savedCore.ok,
    `${JSON.stringify(grouped.value)} (mark ${colour}) in ${grouped.ms} ms; link ${JSON.stringify(savedCore.value)}`,
  );
  const wiki = await site(`${at('wiki')}/other`);
  const wikiList = await listOn(wiki, TAB_ITEM);
  const coreHere = wikiList.list.rows.find(r => r.name === 'core');
  await shoot(wikiList.menu.shot, 'popup-all-projects-06-list-groups.png');
  await press(wikiList.menu, 'Escape');
  await press(wikiList.menu, 'Escape');
  await wikiList.menu.close();
  check(
    'popup all projects: on another tab the menu has no row of core’s group — only the item — and its list says «Group in this window» on core',
    !wikiList.before.items.some(i => i.id.startsWith('project-tab-group-add-')) &&
      wikiList.before.items.some(i => i.id === TAB_ITEM) &&
      coreHere?.hint === 'Group in this window',
    JSON.stringify({ items: wikiList.before.items.slice(-4), core: coreHere }),
  );
  const turnedOff = await turn(false);
  const groupsOnly = await listOn(wiki, TAB_ITEM);
  await type(groupsOnly.menu, 'api');
  await press(groupsOnly.menu, 'ArrowDown');
  await press(groupsOnly.menu, 'Enter');
  const groupedApi = await wait(async () => {
    const tab = await tabOf(wiki.id);
    return tab?.group?.title === 'api-gateway' && tab;
  });
  await groupsOnly.menu.close();
  await sleep(200);
  check(
    'popup all projects: with saving off, the item and the list say «Add this tab to a project…»; choosing «api-gateway» puts the tab into a new group of it and saves nothing',
    turnedOff.ok &&
      groupsOnly.before.items.find(i => i.id === TAB_ITEM)?.text === 'Add this tab to a project…' &&
      groupsOnly.list.heading === 'Add this tab to a project' &&
      groupsOnly.list.rows.every(r => r.title.startsWith('Add this tab to ') && !r.title.endsWith('and save it')) &&
      groupedApi.ok &&
      (await linksOf(idOf('api-gateway'))).length === 0,
    `${JSON.stringify(groupedApi.value)} in ${groupedApi.ms} ms`,
  );

  // ---- 11. groups on: a project's row opens its page in its group; the tab stays out of groups ------------------------
  const fresh = await site(`${at('fresh')}/page`);
  const menu11 = await menuOn(fresh);
  const open11 = new Set((await ours()).map(c => /#\/projects\/([^/?~]+)/.exec(c.url)?.[1]).filter(Boolean));
  const row11 = (await stateOf(menu11)).items.find(
    i => i.id.startsWith('open-project-') && !open11.has(i.id.slice('open-project-'.length)),
  );
  const id11 = row11?.id.slice('open-project-'.length);
  if (row11) await menu11.choose(row11.id);
  else await menu11.close();
  const page11 = await wait(async () => {
    const [page] = id11 ? await pagesOf(id11) : [];
    const tab = page && (await tabOf(page.tab));
    return tab?.group?.title === row11.text && tab;
  }, 20_000);
  check(
    'popup open project: with tab groups on, a project’s row opens its page in that project’s group; the tab the menu was on stays out of groups',
    !!row11 && page11.ok && (await tabOf(fresh.id))?.groupId === -1,
    `${row11?.text}: ${JSON.stringify(page11.value)} in ${page11.ms} ms`,
  );

  check(
    'popup all projects: no request leaves the step’s own sites',
    elsewhere.length === 0,
    `${elsewhere.slice(0, 3).join(' ')}; ${sites.asked.length} requests to the invented sites`,
  );
};
