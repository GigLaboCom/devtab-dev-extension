// The toolbar menu's list of every project (popup-all-projects §12), in the built extension, run by
// scripts/e2e-projects.mjs in a browser of its own without a companion: `tabGroups` held from the installation (asked
// for in the shared browser, it would reload the extension under the scripted companion), `activeTab` turned on and off
// by the switch in Settings, clicked as a person would; the registry seeded with projects made here (`e_…`, made on a
// page: nothing takes them away) and three recent ones. The real menu is opened by Extensions.triggerAction and read
// through its own session of the protocol (task 3's helper), its keys pressed as the keyboard would. What is checked:
// «All projects…» last only when a project has no row; the list in place of the menu — its words, the field with the
// focus, the projects in the palette's order with their marks and states —; typing searches, from a row too; Escape
// back to the item, and again closes the popup; a choice saves the address, puts the tab into the project's group
// (made in the window when there is none, named and coloured after the project), or both; a row with nothing to do is
// never chosen. Chrome is read through the API from a page of ours. The waits are polls with a limit only against a
// hang; their times go to the details.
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
  'popup all projects: with more projects than rows, «All projects…» is the menu’s last row';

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
  /**
   * The menu opened on the tab, «All projects…» chosen by the keys (End, Enter): the list's state once drawn; `shot` —
   * the menu's picture with «All projects…» highlighted first.
   */
  const listOn = async (target, shot) => {
    const menu = await menuOn(target);
    const before = await stateOf(menu);
    await press(menu, 'End');
    const focused = await stateOf(menu);
    if (shot) await shoot(menu.shot, shot);
    await press(menu, 'Enter');
    const drawn = await wait(async () => {
      const state = await stateOf(menu);
      return state.list && state;
    }, 10_000);
    return { menu, before, focused, list: drawn.value ?? (await stateOf(menu)), ms: drawn.ms };
  };
  const seed = projects =>
    api(
      ([entities, recent, value, recentValue]) =>
        chrome.storage.local.set({ [entities]: value, [recent]: recentValue }),
      [ENTITIES, RECENT, record(projects), { version: 1, projects: RECENT_PROJECTS }],
    );
  await seed([...RECENT_PROJECTS, ...OTHER_PROJECTS]);
  const turnedOn = await turn(true);
  if (!turnedOn.ok) throw new Error('activeTab was not granted by the click');

  // ---- 1. saving, more projects than rows: «All projects…» last; the list in place of the menu ----------------------
  const tracker = await site(`${at('tracker')}/browse/API-142`);
  const one = await listOn(tracker, 'popup-all-projects-00-menu.png');
  const ids1 = one.before.items.map(i => i.id);
  check(
    POPUP_ALL_PROJECTS_ALONE,
    ids1.at(-1) === ITEM &&
      one.before.items.at(-1)?.text === 'All projects…' &&
      ids1.slice(ids1.indexOf('project-from-open-tabs-new') + 1, -1).join() ===
        RECENT_PROJECTS.map(p => `project-open-tab-save-${p.id}`).join() &&
      one.focused.focus === ITEM,
    JSON.stringify(one.before.items.slice(ids1.indexOf('settings'))),
  );
  const icons = one.list.rows.map(r => r.icon);
  check(
    'popup all projects: chosen by the keys, the popup stays and shows the list in place of the menu — «Back», «Save this tab to a project», the field with the focus, every project in the palette’s order with its mark',
    one.list.menuHidden &&
      one.list.back === 'Back' &&
      one.list.heading === 'Save this tab to a project' &&
      one.list.placeholder === 'Search projects' &&
      one.list.focus === 'field' &&
      one.list.field === '' &&
      one.list.rows.map(r => r.name).join() === ORDER.join() &&
      icons.every(icon => /^\/project-marks\/[a-z]+\/[0-9a-f]{4}\.svg$/.test(icon ?? '')) &&
      one.list.rows.every(r => !r.disabled && r.hint === null && r.title === `Save this tab to ${r.name}`) &&
      one.list.none === false,
    `${JSON.stringify(one.list.rows.map(r => r.name))}; the list drawn ${one.ms} ms after Enter; the popup ${one.list.size.join(' × ')}`,
  );
  await shoot(one.menu.shot, 'popup-all-projects-01-list-light.png');

  // ---- 2. the search: typed in the field, and from a row; the keys go round; Escape back, and again closes ----------
  await type(one.menu, 'ECL');
  const typed = await stateOf(one.menu);
  await press(one.menu, 'Backspace');
  await press(one.menu, 'Backspace');
  await press(one.menu, 'Backspace');
  await press(one.menu, 'ArrowDown');
  await press(one.menu, 'ArrowDown');
  const second = await stateOf(one.menu);
  await type(one.menu, 'pay');
  const fromRow = await stateOf(one.menu);
  await press(one.menu, 'ArrowDown');
  const onPayments = await stateOf(one.menu);
  await press(one.menu, 'ArrowDown');
  const round = await stateOf(one.menu);
  check(
    'popup all projects: typing searches at once without case or diacritics; a letter typed on a row goes to the field; the arrows go round through the field',
    typed.field === 'ECL' &&
      typed.rows.map(r => r.name).join() === 'Éclair' &&
      second.focus === idOf('Docs') &&
      second.rows.length === ORDER.length &&
      fromRow.focus === 'field' &&
      fromRow.field === 'pay' &&
      fromRow.rows.map(r => r.name).join() === 'payments' &&
      onPayments.focus === idOf('payments') &&
      round.focus === 'field',
    JSON.stringify({ typed: typed.rows.map(r => r.name), second: second.focus, fromRow, round: round.focus }),
  );
  await type(one.menu, 'zzz');
  const none = await stateOf(one.menu);
  await press(one.menu, 'Escape');
  const back = await stateOf(one.menu);
  await press(one.menu, 'Escape');
  const closed = await wait(async () => !(await isOpen(one.menu)), 5_000);
  await one.menu.close();
  check(
    'popup all projects: nothing found is said; Escape goes back to the menu with the focus on «All projects…», and Escape again closes the popup',
    none.none === true && none.rows.length === 0 && !back.list && !back.menuHidden && back.focus === ITEM && closed.ok,
    `${JSON.stringify({ none: none.none, back: [back.list, back.menuHidden, back.focus] })}; closed in ${closed.ms} ms`,
  );

  // ---- 3. a choice saves the address to a project of no row; then that row says so and is never chosen -----------------
  const tabsBefore = await api(() => chrome.tabs.query({}).then(t => t.length));
  const three = await listOn(tracker);
  await type(three.menu, 'zeb');
  await press(three.menu, 'ArrowDown');
  const onZebra = await stateOf(three.menu);
  await press(three.menu, 'Enter');
  const saved = await wait(async () => (await linksOf(idOf('zebra'))).find(l => l.url === tracker.url));
  const gone3 = await wait(async () => !(await isOpen(three.menu)), 5_000);
  await three.menu.close();
  const again = await listOn(tracker);
  await type(again.menu, 'zeb');
  await press(again.menu, 'ArrowDown');
  await press(again.menu, 'Enter');
  await sleep(300);
  const stays = await stateOf(again.menu).catch(() => null);
  check(
    'popup all projects: Enter on «zebra» (no row in the menu) keeps the page’s address and title as its link, opens nothing and closes the popup; next time its row says «Saved already» and Enter on it does nothing',
    onZebra.focus === idOf('zebra') &&
      saved.ok &&
      saved.value.name === TITLES['/browse/API-142'] &&
      gone3.ok &&
      (await api(() => chrome.tabs.query({}).then(t => t.length))) === tabsBefore &&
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

  // ---- 4. the dark theme -------------------------------------------------------------------------------------------
  await themeMode(ctx, base, 'Dark');
  const dark = await listOn(tracker);
  const darkMode = await dark.menu.evaluate(() => document.documentElement.dataset.mode);
  await shoot(dark.menu.shot, 'popup-all-projects-02-list-dark.png');
  await dark.menu.close();
  await themeMode(ctx, base, 'Light');
  check('popup all projects: the list follows the dark theme', darkMode === 'dark' && dark.list.list, String(darkMode));

  // ---- 5. as many projects as rows: no «All projects…» ---------------------------------------------------------------
  await seed(RECENT_PROJECTS);
  const few = await menuOn(tracker);
  const fewItems = (await stateOf(few)).items.map(i => i.id);
  await few.close();
  await seed([...RECENT_PROJECTS, ...OTHER_PROJECTS]);
  check(
    'popup all projects: when every project has its row, the menu has no «All projects…»',
    fewItems.at(-1) === `project-open-tab-save-${RECENT_PROJECTS.at(-1).id}` && !fewItems.includes(ITEM),
    JSON.stringify(fewItems.slice(fewItems.indexOf('settings'))),
  );

  // ---- 6. groups on and saving: a project without a group in the window gets one, and the link ------------------------
  await api(key => chrome.storage.local.set({ [key]: true }), KEEP);
  const docs = await site(`${at('docs')}/deploy`);
  const on = await wait(
    () =>
      api(
        i => chrome.runtime.sendMessage({ type: 'projectTabGroup/menu', v: 1, tabId: i }).then(a => a?.on === true),
        docs.id,
      ),
    10_000,
  );
  const six = await listOn(docs);
  await type(six.menu, 'core');
  const coreRow = (await stateOf(six.menu)).rows[0];
  await press(six.menu, 'ArrowDown');
  await press(six.menu, 'Enter');
  const grouped = await wait(async () => {
    const tab = await tabOf(docs.id);
    return tab?.group?.title === 'core' && tab;
  });
  const savedCore = await wait(async () => (await linksOf(idOf('core'))).find(l => l.url === docs.url));
  await six.menu.close();
  const colour = /^\/project-marks\/([a-z]+)\//.exec(coreRow?.icon ?? '')?.[1];
  check(
    'popup all projects: with tab groups on, the list says «Add this tab to a project and save it»; choosing «core», which has no group in the window, makes its group — named and coloured after it — with the tab in it, and saves the link',
    on.ok &&
      six.list.heading === 'Add this tab to a project and save it' &&
      coreRow?.title === 'Add this tab to core and save it' &&
      grouped.ok &&
      grouped.value.group.color === colour &&
      savedCore.ok,
    `${JSON.stringify(grouped.value)} (mark ${colour}) in ${grouped.ms} ms; link ${JSON.stringify(savedCore.value)}`,
  );

  // ---- 7. the menu now names core's group; the list says it is in the window -------------------------------------------
  const wiki = await site(`${at('wiki')}/wiki`);
  const seven = await listOn(wiki);
  const coreHere = seven.list.rows.find(r => r.name === 'core');
  await shoot(seven.menu.shot, 'popup-all-projects-03-list-groups.png');
  await press(seven.menu, 'Escape');
  await press(seven.menu, 'Escape');
  await seven.menu.close();
  check(
    'popup all projects: on another tab the menu offers «Add this tab to core and save it» and the list says «Group in this window» on core',
    seven.before.items.some(
      i => i.id === `project-tab-group-add-${idOf('core')}` && i.text === 'Add this tab to core and save it',
    ) &&
      seven.before.items.at(-1)?.id === ITEM &&
      coreHere?.hint === 'Group in this window',
    JSON.stringify({ items: seven.before.items.slice(-6), core: coreHere }),
  );

  // ---- 8. groups only (saving off): the tab into a new group, nothing saved -----------------------------------------
  const turnedOff = await turn(false);
  const eight = await listOn(wiki);
  await type(eight.menu, 'api');
  await press(eight.menu, 'ArrowDown');
  await press(eight.menu, 'Enter');
  const groupedApi = await wait(async () => {
    const tab = await tabOf(wiki.id);
    return tab?.group?.title === 'api-gateway' && tab;
  });
  await eight.menu.close();
  await sleep(200);
  check(
    'popup all projects: with saving off, the list says «Add this tab to a project»; choosing «api-gateway» puts the tab into a new group of it and saves nothing',
    turnedOff.ok &&
      eight.list.heading === 'Add this tab to a project' &&
      eight.list.rows.every(r => r.title.startsWith('Add this tab to ') && !r.title.endsWith('and save it')) &&
      groupedApi.ok &&
      (await linksOf(idOf('api-gateway'))).length === 0,
    `${JSON.stringify(groupedApi.value)} in ${groupedApi.ms} ms`,
  );

  check(
    'popup all projects: no request leaves the step’s own sites',
    elsewhere.length === 0,
    `${elsewhere.slice(0, 3).join(' ')}; ${sites.asked.length} requests to the invented sites`,
  );
};
