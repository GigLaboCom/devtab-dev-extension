// Saving the tab the toolbar menu was opened on to a project (project-add-open-tab §12.3), in the built extension, run
// by scripts/e2e-projects.mjs after the project's tab group: `activeTab` optional and not granted at install, Chrome's
// words for it (none); then Settings → «Open tabs» turned on by a real click — Chrome grants it without a prompt —,
// what the extension sees of other sites' tabs before and after the button is pressed on one, the real toolbar menu
// (Extensions.triggerAction, read through its own session of the protocol, task 3's helper) offering «Save this tab to a
// project…», whose list saves the page's address and title through task 2's store (popup-open-project: choosing a
// project in the menu opens it), a disabled row of the list and the keys over it, the
// link's name from a page without a title and from a long one, pages that cannot be saved, the setting turned off while
// Chrome still holds the tab's grant, the grant ending with the site, the line in «Links»; then, in a browser of its own
// with tab groups on (granting `tabGroups` again in the shared browser would reload the extension under the scripted
// companion), «Add this tab to a project and save it…» and its list. Everything of
// Chrome is read through the API from a page of ours; the tab strip itself is not seen by the test's tools. The waits are
// polls with a limit only against a hang; their times go to the details.
//
// What only a real press of the toolbar button would prove — the grant from a mouse click, a key of «Activate the
// extension» — is not here: Extensions.triggerAction is the protocol's press of the button (as probe O3).
//
// The network is the step's own: the invented sites are `*.opentab.localhost` and `elsewhere.localhost` (Chrome takes
// any `*.localhost` to the machine itself), served by a server of the step's on the loopback; any other http(s) request
// is said. Screenshots: project-open-tab-*.png.

/* global document, window, chrome, location -- page.evaluate callbacks run in the pages */

import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { themeMode } from '../e2e-theme.mjs';
import { projectTabGroupMenuOn } from './projectTabGroup.mjs';

const REPO = 'p_abcdefgh23';
const HOSTILE = 'p_hostile001';
const HOSTILE_NAME = '<img src=x onerror="window.__pwned=1">';
const RECENT = 'projects.recent';
const LINKS = `projects.links.${REPO}`;
const HOSTILE_LINKS = `projects.links.${HOSTILE}`;
const KEEP = 'projectTabGroup.keep';
const SAVE_LABEL = 'Save the tab you are on to a project from the toolbar menu';
const INVENTED = /(^|\.)(opentab|elsewhere)\.localhost$/;
const TRACES = /opentab|API-142/;
const TITLE = 'API-142 · Tracker';
/** A title of 300 characters with tabs and line ends in it (and a bell, written as a character reference). */
const LONG_TITLE = `Sprint\tboard\n${'abcdefghij'.repeat(28)}&#7;end of the long title`;

/** The check of this step that also runs alone (PROJECTS_ALONE): it runs the whole step from the short way. */
export const PROJECT_OPEN_TAB_ALONE =
  'project open tab: Settings turns saving on — Chrome grants activeTab without a prompt';

/** The page an invented site answers with: its title by the path. */
const pageFor = path => {
  if (path.startsWith('/browse/')) return `<!doctype html><title>${TITLE}</title><p>the tracker`;
  if (path === '/untitled') return '<!doctype html><p>a page without a title';
  if (path === '/long') return `<!doctype html><title>${LONG_TITLE}</title><p>long`;
  if (path === '/deploy') return '<!doctype html><title>Deploy · Docs</title><p>docs';
  return '<!doctype html><title>stub</title><p>stub';
};

/** The invented sites' server, on the loopback at a port the system gives: every request answered, kept. */
const inventedSites = () =>
  new Promise(resolve => {
    const asked = [];
    const server = createServer((request, response) => {
      asked.push({ host: request.headers.host, path: request.url });
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      response.end(pageFor((request.url ?? '/').split('?')[0]));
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

/** What task 2's `cleanLinkName` makes of a title: control characters out, spaces one, trimmed, 100 UTF-16 units. */
const cleaned = title => {
  const text = title
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= 100) return text;
  const code = text.charCodeAt(99);
  return text.slice(0, code >= 0xd800 && code <= 0xdbff ? 99 : 100).trimEnd();
};

/** Settings → «Projects & Companion» → «Open tabs» as the page draws it. */
const blockState = page =>
  page.evaluate(() => {
    const block = document.querySelector('[data-settings="project-open-tabs"]');
    const groups = document.querySelector('[data-settings="project-tab-groups"]');
    const toggle = document.querySelector('#settings-project-open-tab-save');
    return {
      block: !!block,
      title: block?.querySelector('h2')?.textContent ?? null,
      afterGroups: !!(block && groups && groups.compareDocumentPosition(block) & 4),
      checked: toggle?.getAttribute('aria-checked') ?? null,
      disabled: toggle?.hasAttribute('disabled') ?? null,
      hint: document.querySelector('#settings-project-open-tab-save-hint')?.textContent ?? null,
      note: block?.querySelector('[data-project-open-tab-note]')?.textContent ?? null,
    };
  });

/** The menu's rows as it draws them. */
const rowsOf = menu =>
  menu.evaluate(() =>
    [...document.querySelectorAll('[data-item]')].map(b => ({
      id: b.dataset.item,
      text: b.textContent,
      icon: b.querySelector('img.kit-menu-item-icon')?.getAttribute('src') ?? null,
      disabled: b.getAttribute('aria-disabled') === 'true',
    })),
  );
/**
 * The rows after the menu's own (after «Settings», and «New project…» of project-from-open-tabs, whose own step checks
 * it): the items about the tab — without the projects to open and «All projects…» (popup-open-project, the toolbar
 * menu's step checks them).
 */
const afterSettings = rows =>
  rows
    .slice(rows.findIndex(r => r.id === 'settings') + 1)
    .filter(r => r.id !== 'project-from-open-tabs-new' && r.id !== 'all-projects' && !r.id.startsWith('open-project-'));
/** The rows that save the tab: «Save this tab to a project…» (with groups «… and save it…»), the disabled row. */
const saving = rows =>
  rows.filter(
    r => r.id.startsWith('project-open-tab-') || (r.id === 'tab-to-project' && r.text !== 'Add this tab to a project…'),
  );
/** A project's row in a list the menu showed (`listOf`). */
const rowOf = (list, id) => list.rows.find(r => r.id === id);
/**
 * How soon the menu's rows were there, in ms after the press opened it: its first contentful paint where Chrome
 * records one (a popup without a window may not paint), else the menu page's clock when the helper first found the
 * rows (it looks every 20 ms) — an upper bound. Reported, never checked.
 */
const paintOf = menu =>
  menu
    .evaluate(() => {
      const paint = performance.getEntriesByType('paint').find(e => e.name === 'first-contentful-paint');
      return paint ? `${Math.round(paint.startTime)} (first paint)` : `≤ ${Math.round(performance.now())} (rows found)`;
    })
    .catch(() => null);
const KEY_CODES = { End: 35, Home: 36, ArrowUp: 38, ArrowDown: 40, Enter: 13, Escape: 27 };
/** A key pressed in the menu as the keyboard would (trusted input of the protocol, the menu's page focused). */
const press = async (menu, key) => {
  const code = KEY_CODES[key];
  const common = { key, code: key, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code };
  const enter = key === 'Enter' ? { text: '\r', unmodifiedText: '\r' } : {};
  await menu.send('Input.dispatchKeyEvent', { type: key === 'Enter' ? 'keyDown' : 'rawKeyDown', ...common, ...enter });
  await menu.send('Input.dispatchKeyEvent', { type: 'keyUp', ...common }).catch(() => undefined);
};
const isOpen = menu => menu.evaluate(() => true).catch(() => false);

/** Chrome as a page of ours reads it, and tabs made by it (shared by both browsers' checks). */
const chromeOf = ({ ctx, control, sleep, opened }) => {
  const api = (fn, arg) => control.evaluate(fn, arg);
  return {
    api,
    wait: (probe, limit) => until(sleep, probe, limit),
    held: () => api(() => chrome.permissions.contains({ permissions: ['activeTab'] })),
    linksOf: key => api(k => chrome.storage.local.get(k).then(r => r[k]?.links ?? []), key),
    /** What the extension sees of a tab: its address and title (null without a grant), its group. */
    seen: id =>
      api(
        i =>
          chrome.tabs.get(i).then(
            t => ({ url: t.url ?? null, title: t.title ?? null, groupId: t.groupId }),
            () => null,
          ),
        id,
      ),
    countTabs: () => api(() => chrome.tabs.query({}).then(t => t.length)),
    countWindows: () => api(() => chrome.windows.getAll().then(w => w.length)),
    /** A tab made by the extension's own page: its id, and its page once Chrome made it. */
    openTab: async (url, predicate = p => p.url().split('#')[0] === url.split('#')[0]) => {
      const arriving = ctx.waitForEvent('page', { timeout: 15_000, predicate });
      const tab = await api(u => chrome.tabs.create({ url: u, active: true }), url);
      const page = await arriving.catch(() => null);
      if (page) opened.push(page);
      return { id: tab.id, page };
    },
    /** The switch of saving tabs clicked as a person would; Chrome's answer waited for. */
    turn: async want => {
      await control.bringToFront();
      await control.getByRole('switch', { name: SAVE_LABEL }).click();
      return until(
        sleep,
        async () => (await api(() => chrome.permissions.contains({ permissions: ['activeTab'] }))) === want,
        10_000,
      );
    },
  };
};

/**
 * Before anything is granted (scripts/e2e-projects.mjs, beside nativeMessaging's and tabGroups'): `activeTab` optional,
 * last, not held; Settings shows «Open tabs» after «Tab groups», off; and Chrome warns at nothing for it.
 */
export const runProjectOpenTabAtInstall = async ({ ctx, base, check, manifest }) => {
  const page = await ctx.newPage();
  try {
    await page.goto(`${base}#/settings/projects`);
    await page.locator('[data-settings="project-open-tabs"]').waitFor({ timeout: 15_000 });
    const held = await page.evaluate(() => chrome.permissions.contains({ permissions: ['activeTab'] }));
    const block = await blockState(page);
    check(
      'project open tab: at install activeTab is optional, the last of them, and not granted; Settings shows «Open tabs» after «Tab groups», off',
      !held &&
        manifest.optional_permissions.at(-1) === 'activeTab' &&
        !manifest.permissions.includes('activeTab') &&
        block.block &&
        block.title === 'Open tabs' &&
        block.afterGroups &&
        block.checked === 'false' &&
        block.disabled === false &&
        block.hint?.endsWith('Chrome allows this without a question.') === true,
      JSON.stringify({ held, optional: manifest.optional_permissions, block }),
    );
    const warningsOf = probe =>
      page.evaluate(text => chrome.management.getPermissionWarningsByManifest(text), JSON.stringify(probe));
    const alone = await warningsOf({ name: 'probe', version: '1', manifest_version: 3, permissions: ['activeTab'] });
    const required = await warningsOf({ ...manifest, permissions: [...manifest.permissions, 'activeTab'] });
    const built = await warningsOf(manifest);
    const without = await warningsOf({
      ...manifest,
      optional_permissions: manifest.optional_permissions.filter(p => p !== 'activeTab'),
    });
    check(
      'project open tab: Chrome warns at nothing for activeTab — alone, or even required in the built manifest; the built manifest warns as without it',
      alone.length === 0 &&
        JSON.stringify(required) === JSON.stringify(built) &&
        JSON.stringify(built) === JSON.stringify(without),
      JSON.stringify({ alone, built }),
    );
  } finally {
    await page.close();
  }
};

/** The step in the shared browser; it gives back the page the next steps go on with. */
export const runProjectOpenTab = async options => {
  const { ctx, page, check, waitState, open, base } = options;
  const sites = await inventedSites();
  const elsewhere = [];
  const heard = request => {
    const url = request.url();
    if (/^https?:/.test(url) && !INVENTED.test(new URL(url).hostname)) elsewhere.push(url);
  };
  ctx.on('request', heard);
  const opened = [];
  const worker = [];
  const sw = ctx.serviceWorkers().find(w => w.url().startsWith(base.split('/src/')[0]));
  const said = message => worker.push(message.text());
  sw?.on('console', said);
  let recentBefore;
  try {
    recentBefore = await page.evaluate(key => chrome.storage.local.get(key).then(r => r[key] ?? null), RECENT);
    await openTabChecks({ ...options, sites, opened, elsewhere, worker });
  } catch (error) {
    // A step that stops here would stop every step after it: said as a failed check, and the page put back.
    check('project open tab: the step runs to its end', false, String(error).split('\n')[0]);
  } finally {
    ctx.off('request', heard);
    sw?.off('console', said);
    sites.server.closeAllConnections();
    await new Promise(done => sites.server.close(done));
    for (const made of opened) await made.close().catch(() => undefined);
  }
  const next = page.isClosed() ? await open('#/projects') : page;
  await next.bringToFront();
  // As the steps after this one found the extension: saving off, no links of this step, the recent projects as they were.
  await next
    .evaluate(
      async ([links, recent, before]) => {
        await chrome.permissions.remove({ permissions: ['activeTab'] });
        await chrome.storage.local.remove(links);
        if (before) await chrome.storage.local.set({ [recent]: before });
      },
      [[LINKS, HOSTILE_LINKS], RECENT, recentBefore ?? null],
    )
    .catch(() => undefined);
  await next.evaluate(() => (location.hash = '#/projects'));
  await next.locator('.kit-projects').waitFor({ timeout: 15_000 });
  await waitState(next, 'ready', 30_000).catch(async error => {
    const state = await next
      .locator('.kit-projects')
      .getAttribute('data-connection')
      .catch(() => null);
    check(
      'project open tab: the page handed back is connected again',
      false,
      `${state}; ${String(error).split('\n')[0]}`,
    );
  });
  return next;
};

const openTabChecks = async ({ ctx, cdp, base, check, shoot, sleep, sites, opened, elsewhere, worker }) => {
  const at = name => `http://${name}.opentab.localhost:${sites.port}`;
  const TRACKER = `${at('tracker')}/browse/API-142`;
  const control = await ctx.newPage();
  opened.push(control);
  await control.goto(`${base}#/settings/projects`);
  await control.locator('[data-settings="project-open-tabs"]').waitFor({ timeout: 15_000 });
  const chromeApi = chromeOf({ ctx, control, sleep, opened });
  const { api, wait, linksOf, seen, countTabs, countWindows, openTab, turn } = chromeApi;
  const keysOf = () =>
    api(async () => ({
      local: Object.keys(await chrome.storage.local.get(null)),
      sync: Object.keys(await chrome.storage.sync.get(null)),
      session: Object.keys(await chrome.storage.session.get(null)),
    }));
  const before = await keysOf();
  await api(
    ([recent, projects, links]) =>
      chrome.storage.local.remove(links).then(() => chrome.storage.local.set({ [recent]: { version: 1, projects } })),
    [
      RECENT,
      [
        { id: REPO, name: 'repo' },
        { id: HOSTILE, name: HOSTILE_NAME },
      ],
      [LINKS, HOSTILE_LINKS],
    ],
  );
  const menuDeps = { cdp, control, base, sleep };
  const menuOn = (tab, url) => projectTabGroupMenuOn(menuDeps, tab.id, url);

  // ---- 3. the menu without the permission: nothing to save, nothing of the tab read ----------------------------------
  const tracker = await openTab(TRACKER);
  const unheld = await menuOn(tracker, TRACKER);
  const unheldRows = await rowsOf(unheld);
  const unheldPaint = await paintOf(unheld);
  await unheld.close();
  const unheldSeen = await seen(tracker.id);
  check(
    'project open tab: without activeTab the menu on another site’s tab offers nothing to save, and the extension sees nothing of the tab',
    unheldRows.some(r => r.id === 'settings') && saving(unheldRows).length === 0 && unheldSeen?.url === null,
    `${JSON.stringify(afterSettings(unheldRows))}; seen ${JSON.stringify(unheldSeen)}; the rows by ${unheldPaint} ms`,
  );

  // ---- 4. turned on by a click: Chrome grants it at once, without a prompt -----------------------------------------------
  const tabsBefore = await countTabs();
  const windowsBefore = await countWindows();
  const turnedOn = await turn(true);
  // The page follows Chrome's answer a turn later: the switch on, «Waiting…» gone.
  const shown = await wait(async () => {
    const state = await blockState(control);
    return state.checked === 'true' && state.note === null && !state.disabled && state;
  }, 10_000);
  const onState = shown.value ?? (await blockState(control));
  check(
    PROJECT_OPEN_TAB_ALONE,
    turnedOn.ok && shown.ok && (await countTabs()) === tabsBefore && (await countWindows()) === windowsBefore,
    `Chrome granted it ${turnedOn.ms} ms after the click, the switch showed it ${shown.ms} ms later; no tab or window opened; ${JSON.stringify(onState)}`,
  );
  if (!turnedOn.ok) {
    check('project open tab: Chrome showed a prompt for activeTab', false, JSON.stringify(onState));
    throw new Error('activeTab was not granted by the click');
  }
  for (const mode of ['Light', 'Dark']) {
    await themeMode(ctx, base, mode);
    await control.locator('[data-settings="project-open-tabs"]').scrollIntoViewIfNeeded();
    await shoot(control, `project-open-tab-01-settings-${mode.toLowerCase()}.png`);
  }
  await themeMode(ctx, base, 'Light');

  // ---- 5. which tabs the extension sees: none of another site's before the button is pressed on it --------------------
  const docs = await openTab(`${at('docs')}/deploy`);
  const listed = await api(
    ids =>
      chrome.tabs
        .query({})
        .then(tabs =>
          tabs.filter(t => ids.includes(t.id)).map(t => ({ id: t.id, url: t.url ?? null, title: t.title ?? null })),
        ),
    [tracker.id, docs.id],
  );
  check(
    'project open tab: with activeTab held, the extension still sees no address or title of another site’s tab until the button is pressed on it (not even of one pressed before it was held)',
    listed.length === 2 && listed.every(t => t.url === null && t.title === null),
    JSON.stringify(listed),
  );

  // ---- 6. saved without groups: the recent projects, the page's address and title, nothing opened ---------------------
  const repo = await openTab(`${base}#/projects/${REPO}`);
  await repo.page?.locator('[data-project-links]').waitFor({ timeout: 20_000 });
  const tabsBefore6 = await countTabs();
  const menu6 = await menuOn(tracker, TRACKER);
  const rows6 = afterSettings(await rowsOf(menu6));
  const heldPaint = await paintOf(menu6);
  // Choosing a project in the menu opens it (popup-open-project): the tab is saved only from «Save this tab to a
  // project…» and its list.
  const list6 = await menu6.listOf('tab-to-project');
  const pwned = await menu6.evaluate(() => window.__pwned ?? null);
  await menu6.chooseRow(REPO);
  const kept6 = await wait(async () => {
    const links = await linksOf(LINKS);
    return links.length === 1 && links;
  });
  const count6 = await wait(
    async () =>
      (await repo.page?.evaluate(() => document.querySelector('[data-project-links]')?.getAttribute('aria-label'))) ===
      'Links: 1 link',
  );
  check(
    'project open tab: with activeTab the menu offers «Save this tab to a project…» after the projects; its list names each project with its mark, the name as text; choosing repo keeps the page’s address and title as its link, opens nothing, and the open page of repo counts it at once',
    rows6.map(r => [r.id, r.text, r.disabled]).join() ===
      [['tab-to-project', 'Save this tab to a project…', false]].join() &&
      list6.heading === 'Save this tab to a project' &&
      rowOf(list6, REPO)?.text === 'repo' &&
      rowOf(list6, REPO)?.title === 'Save this tab to repo' &&
      rowOf(list6, HOSTILE)?.text === HOSTILE_NAME &&
      rowOf(list6, HOSTILE)?.title === `Save this tab to ${HOSTILE_NAME}` &&
      list6.rows.every(r => /^\/project-marks\/[a-z]+\/[0-9a-f]{4}\.svg$/.test(r.icon ?? '') && !r.disabled) &&
      pwned === null &&
      kept6.ok &&
      kept6.value[0].name === TITLE &&
      kept6.value[0].url === TRACKER &&
      count6.ok &&
      (await countTabs()) === tabsBefore6,
    `${JSON.stringify({ rows: rows6, list: list6 })}; kept ${JSON.stringify(kept6.value)} in ${kept6.ms} ms; «Links» counted in ${count6.ms} ms; the rows by ${heldPaint} ms with the permission, by ${unheldPaint} ms without`,
  );

  // ---- 7. the grant is the pressed tab's alone ---------------------------------------------------------------------
  const seen7 = { tracker: await seen(tracker.id), docs: await seen(docs.id) };
  check(
    'project open tab: after the press the extension sees the address and title of that tab alone, not of the other site’s tab beside it',
    seen7.tracker?.url === TRACKER && seen7.tracker?.title === TITLE && seen7.docs?.url === null,
    JSON.stringify(seen7),
  );

  // ---- 8. again: «Saved to repo already», disabled — the keys reach it, Enter neither saves nor closes ------------------
  const menu8 = await menuOn(tracker, TRACKER);
  const rows8 = afterSettings(await rowsOf(menu8));
  await shoot(menu8.shot, 'project-open-tab-02-menu.png');
  const list8 = await menu8.listOf('tab-to-project');
  // From the field down to the first row: repo, the first recent project.
  await press(menu8, 'ArrowDown');
  const focused = await menu8.evaluate(() => document.activeElement?.dataset?.project ?? null);
  await press(menu8, 'Enter');
  await sleep(500);
  const stillOpen = await isOpen(menu8);
  const kept8 = await linksOf(LINKS);
  // Back to the menu, then closed.
  await press(menu8, 'Escape').catch(() => undefined);
  await press(menu8, 'Escape').catch(() => undefined);
  const closed8 = await wait(async () => !(await isOpen(menu8)), 5_000);
  await menu8.close();
  check(
    'project open tab: the menu again on the saved page — in the list of «Save this tab to a project…» repo says «Saved already», disabled (aria-disabled); the keys focus it; Enter on it neither saves nor closes the popup; Escape twice closes it',
    rows8.map(r => r.id).join() === 'tab-to-project' &&
      rowOf(list8, REPO)?.disabled === true &&
      rowOf(list8, REPO)?.title === 'Saved to repo already' &&
      rowOf(list8, REPO)?.hint === 'Saved already' &&
      rowOf(list8, HOSTILE)?.disabled === false &&
      focused === REPO &&
      stillOpen &&
      kept8.length === 1 &&
      closed8.ok,
    `${JSON.stringify(list8.rows.slice(0, 3))}; focused ${focused}; open after Enter ${stillOpen}; closed by Escape in ${closed8.ms} ms`,
  );

  // ---- 9. the name: a page without a title is named by task 2 from its address; a long title is cleaned and cut ------
  const names = [];
  for (const path of ['/untitled', '/long']) {
    const url = `${at('tracker')}${path}`;
    await tracker.page.goto(url);
    const menu9 = await menuOn(tracker, url);
    const offered = afterSettings(await rowsOf(menu9)).map(r => r.id);
    const chromeTitle = (await seen(tracker.id))?.title ?? null;
    await menu9.listOf('tab-to-project');
    await menu9.chooseRow(REPO);
    const kept = await wait(async () => (await linksOf(LINKS)).find(l => l.url === url));
    names.push({ path, offered, chromeTitle, name: kept.value?.name ?? null });
  }
  const host = new URL(at('tracker')).host;
  const [untitled, long] = names;
  check(
    'project open tab: a page without a title is saved under the name task 2 makes of its address; a long title with tabs and line ends is kept cleaned, at 100 characters',
    untitled.name === `${host}/untitled` &&
      long.name !== null &&
      long.name.length <= 100 &&
      // eslint-disable-next-line no-control-regex
      !/[\u0000-\u001f\u007f-\u009f]/.test(long.name) &&
      long.chromeTitle !== null &&
      long.name === cleaned(long.chromeTitle),
    JSON.stringify(names),
  );

  // ---- 10. pages that cannot be saved ------------------------------------------------------------------------------
  const nothingOn = [];
  const tools = await openTab(`${base}#/tools`);
  const aboutBlank = await openTab('about:blank#open-tab', p => p.url() === 'about:blank#open-tab');
  for (const [name, tab, url] of [
    ['a page of the extension (Tools)', tools, `${base}#/tools`],
    ['about:blank', aboutBlank, 'about:blank#open-tab'],
  ]) {
    const menu10 = await menuOn(tab, url);
    nothingOn.push({ name, rows: saving(await rowsOf(menu10)).map(r => r.id) });
    await menu10.close();
  }
  const tooLong = `${at('tracker')}/${'a'.repeat(2100)}`;
  const longTab = await openTab(tooLong);
  const menuLong = await menuOn(longTab, tooLong);
  const longRows = saving(await rowsOf(menuLong));
  await menuLong.close();
  check(
    'project open tab: no row to save on a page of the extension or about:blank; an http address longer than 2,048 characters is one disabled «This tab’s address cannot be saved»',
    nothingOn.every(n => n.rows.length === 0) &&
      longRows.length === 1 &&
      longRows[0].id === 'project-open-tab-cannot' &&
      longRows[0].disabled &&
      longRows[0].text === 'This tab’s address cannot be saved' &&
      longRows[0].icon === null,
    `${JSON.stringify(nothingOn)}; long ${JSON.stringify(longRows)}`,
  );
  // Where Chrome allows it — said, not required: an address with a user name and password, Chrome's own page.
  const observed = [];
  const credentials = `http://user:pass@tracker.opentab.localhost:${sites.port}/x`;
  try {
    const withCredentials = await openTab(
      credentials,
      p => p.url().includes('opentab.localhost') && p.url().endsWith('/x'),
    );
    const url = withCredentials.page?.url() ?? credentials;
    const menuC = await menuOn(withCredentials, url);
    observed.push({ page: 'user:pass@', url, rows: saving(await rowsOf(menuC)), seen: await seen(withCredentials.id) });
    await menuC.close();
  } catch (error) {
    observed.push({ page: 'user:pass@', skipped: String(error).split('\n')[0] });
  }
  try {
    const version = await openTab('chrome://version/', p => p.url().startsWith('chrome://version'));
    const menuV = await menuOn(version, 'chrome://version/');
    observed.push({
      page: 'chrome://version',
      rows: saving(await rowsOf(menuV)).map(r => r.id),
      seen: await seen(version.id),
    });
    await menuV.close();
  } catch (error) {
    observed.push({ page: 'chrome://version', skipped: String(error).split('\n')[0] });
  }
  check(
    'project open tab: where Chrome lets the test open them — an address with a user name and a password, chrome://version — what the menu offers (said; only a save row on chrome:// would fail)',
    !observed.some(o => o.page === 'chrome://version' && o.rows?.length > 0),
    JSON.stringify(observed),
  );

  // ---- 13. turned off: Chrome still holds the tab's grant, the menu offers nothing --------------------------------------
  const turnedOff = await turn(false);
  await wait(async () => (await blockState(control)).checked === 'false', 10_000);
  const menu13 = await menuOn(tracker, `${at('tracker')}/long`);
  const rows13 = saving(await rowsOf(menu13));
  await menu13.close();
  const seen13 = await seen(tracker.id);
  check(
    'project open tab: turned off, the permission is given back; on a tab Chrome still keeps the grant for, the menu offers nothing to save',
    turnedOff.ok && (await blockState(control)).checked === 'false' && rows13.length === 0,
    `${turnedOff.ms} ms; Chrome still shows the tab’s address to the extension: ${seen13?.url !== null}; rows ${JSON.stringify(rows13)}`,
  );

  // ---- 14. the grant ends with the site (Chrome's, which the menu's reading rests on) ----------------------------------
  const turnedAgain = await turn(true);
  const menu14 = await menuOn(tracker, `${at('tracker')}/long`);
  await menu14.close();
  const journey = [];
  for (const url of [
    `${at('tracker')}/other`,
    `${at('docs')}/elsewhere`,
    `http://elsewhere.localhost:${sites.port}/`,
  ]) {
    await tracker.page.goto(url);
    journey.push({ url, seen: (await seen(tracker.id))?.url ?? null });
  }
  check(
    'project open tab: the grant of a press holds within the page’s site and ends on another site',
    turnedAgain.ok && journey[0].seen !== null && journey[2].seen === null,
    JSON.stringify(journey),
  );

  // ---- 15. the line in «Links»: on — press the button; off — a link to the switch ------------------------------------------
  await repo.page.bringToFront();
  await repo.page.locator('[data-project-links]').click();
  const lineOn = await wait(async () =>
    repo.page.evaluate(() => {
      const line = document.querySelector('[data-project-open-tab]');
      return line && { state: line.getAttribute('data-project-open-tab'), text: line.textContent };
    }),
  );
  await shoot(repo.page, 'project-open-tab-04-links.png');
  await turn(false);
  const lineOff = await wait(async () =>
    repo.page.evaluate(() => {
      const line = document.querySelector('[data-project-open-tab="off"]');
      return line && { text: line.textContent, href: line.querySelector('a')?.getAttribute('href') ?? null };
    }),
  );
  await repo.page.bringToFront();
  await repo.page.locator('[data-project-open-tab="off"] a').click();
  // Settings opens its tab, takes the setting off the address, scrolls to it, marks it for a moment and focuses it.
  const marked = await wait(async () =>
    repo.page.evaluate(() => {
      const row = document.querySelector('[data-setting="project-open-tab-save"]');
      const focused = !!row && (row === document.activeElement || row.contains(document.activeElement));
      return (
        location.hash === '#/settings/projects' &&
        (row?.hasAttribute('data-found') || focused) && { hash: location.hash, found: row.hasAttribute('data-found') }
      );
    }),
  );
  check(
    'project open tab: «Links» says to press the button on a tab, naming the project; turned off, it links to the switch, which Settings shows',
    lineOn.ok &&
      lineOn.value.state === 'on' &&
      lineOn.value.text.includes('“Save this tab to a project…” and then repo.') &&
      lineOff.ok &&
      lineOff.value.text.startsWith('To keep a tab you have open, the toolbar menu can save it.') &&
      lineOff.value.href === '#/settings/projects/project-open-tab-save' &&
      marked.ok,
    `${JSON.stringify(lineOn.value)}; ${JSON.stringify(lineOff.value)}; Settings ${JSON.stringify(marked.value)} in ${marked.ms} ms`,
  );

  // ---- 16. over the step: the network, the storage, the logs ---------------------------------------------------------
  const after = await keysOf();
  const newLocal = after.local.filter(k => !before.local.includes(k));
  const traces = await api(
    async ([links, pattern]) => {
      const local = await chrome.storage.local.get(null);
      const session = await chrome.storage.session.get(null);
      const outside = Object.entries(local).filter(([k]) => !links.includes(k));
      return [...outside, ...Object.entries(session)]
        .filter(([, v]) => new RegExp(pattern).test(JSON.stringify(v)))
        .map(([k]) => k);
    },
    [[LINKS, HOSTILE_LINKS], TRACES.source],
  );
  check(
    'project open tab: no request beyond the invented sites; no new key in chrome.storage.local but task 2’s links (and what the pages the step opened keep: the theme switched, the project page’s last visit), none in sync; the address and title nowhere else in the storage, nor in the worker’s console',
    elsewhere.length === 0 &&
      newLocal.every(k => /^projects\.(links|lastSeen)\.p_[a-z0-9]+$|^theme$|^projects\.entities$/.test(k)) &&
      after.sync.length === before.sync.length &&
      traces.length === 0 &&
      !worker.some(line => TRACES.test(line)),
    `${elsewhere.length} elsewhere ${elsewhere.slice(0, 3).join(' ')}; new local ${JSON.stringify(newLocal)}; session ${after.session.length} (was ${before.session.length}); traces ${JSON.stringify(traces)}; ${sites.asked.length} requests to the invented sites`,
  );
};

/** The free build (one check in scripts/e2e-projects/openFiles.mjs): «Open tabs» is in Settings and can be turned on. */
export const runProjectOpenTabFree = async ({ page, check }) => {
  await page.evaluate(h => (location.hash = h), '#/settings/projects');
  const block = await page
    .locator('[data-settings="project-open-tabs"]')
    .waitFor({ timeout: 15_000 })
    .then(
      () => blockState(page),
      () => null,
    );
  check(
    'project open tab (free): «Open tabs» is in Settings and saving can be turned on',
    block?.block === true && block.disabled === false,
    JSON.stringify(block),
  );
  await page.evaluate(() => (location.hash = '#/projects'));
};

/**
 * With tab groups on (§12.3 items 11–13), in a browser of its own on a profile of its own, with the scripted companion
 * of its own: installed with `tabGroups` and `nativeMessaging` required, then reloaded as built (Chrome keeps the grant),
 * `activeTab` turned on by the switch. Task 3's «Add this tab to repo» says «… and save it» only where saving will
 * happen, and does both; a project without a group in the window is only saved; on a tab in repo's group, «Remove from
 * repo» and then «Save this tab to repo» first; turned off, task 3's words come back on a tab Chrome still keeps the
 * grant for.
 */
export const runProjectOpenTabGroups = async ({ chromium, dist, root, hostName, check, shoot, sleep }) => {
  const state = join(root, '.state/e2e');
  const ext = join(state, 'projects-ext-open-tab');
  rmSync(ext, { recursive: true, force: true });
  cpSync(dist, ext, { recursive: true });
  const built = readFileSync(join(ext, 'manifest.json'), 'utf8');
  const manifest = JSON.parse(built);
  const profile = mkdtempSync(join(state, 'projects-open-tab-profile-'));
  // A scripted companion of its own (its own folder, mode and log): the main step's host log counts the installations.
  const host = join(state, 'projects-host-open-tab');
  rmSync(host, { recursive: true, force: true });
  mkdirSync(host, { recursive: true });
  writeFileSync(join(host, 'mode.json'), JSON.stringify({ hostile: true, big: true, mode: 'normal' }));
  const wrapper = join(host, 'host.sh');
  writeFileSync(
    wrapper,
    `#!/bin/sh\nDEVTAB_FAKE_HOST_DIR='${host}' exec '${process.execPath}' '${join(root, 'scripts/e2e-projects/fake-host.mjs')}' "$@"\n`,
    { mode: 0o755 },
  );
  const sites = await inventedSites();
  const at = name => `http://${name}.opentab.localhost:${sites.port}`;
  const TRACKER = `${at('tracker')}/browse/API-142`;
  const opened = [];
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
    const base = `chrome-extension://${id}/src/app/index.html`;
    const control = await ctx.newPage();
    opened.push(control);
    await control.goto(`${base}#/settings/projects`);
    await control.locator('[data-settings="project-open-tabs"]').waitFor({ timeout: 15_000 });
    const { api, wait, linksOf, seen, openTab, turn } = chromeOf({ ctx, control, sleep, opened });
    await api(
      ([recent, keep, projects]) => chrome.storage.local.set({ [recent]: { version: 1, projects }, [keep]: true }),
      [
        RECENT,
        KEEP,
        [
          { id: REPO, name: 'repo' },
          { id: HOSTILE, name: HOSTILE_NAME },
        ],
      ],
    );
    const turnedOn = await turn(true);
    const repo = await openTab(`${base}#/projects/${REPO}`);
    await repo.page?.locator('.kit-projects').waitFor({ timeout: 15_000 });
    const repoIn = await wait(async () => {
      const tab = await seen(repo.id);
      return tab && tab.groupId !== -1 && tab.groupId;
    }, 30_000);
    if (!turnedOn.ok || !repoIn.ok) throw new Error(`activeTab ${turnedOn.ok}; repo's group ${repoIn.ok}`);
    const repoGroup = repoIn.value;
    const menuDeps = { cdp, control, base, sleep };
    const menuOn = (tab, url) => projectTabGroupMenuOn(menuDeps, tab.id, url);
    const tracker = await openTab(TRACKER);

    // ---- 11. with groups: the list's rows save too only where saving will happen ------------------------------------------
    await api(
      ([key, url]) =>
        chrome.storage.local.set({ [key]: { version: 1, links: [{ id: 'l_abcdefghij', name: 'Tracker', url }] } }),
      [LINKS, TRACKER],
    );
    const menuKept = await menuOn(tracker, TRACKER);
    const listKept = await menuKept.listOf('tab-to-project');
    await menuKept.close();
    await api(key => chrome.storage.local.remove(key), LINKS);
    const menu11 = await menuOn(tracker, TRACKER);
    const rows11 = afterSettings(await rowsOf(menu11));
    await shoot(menu11.shot, 'project-open-tab-03-menu-groups.png');
    const list11 = await menu11.listOf('tab-to-project');
    await menu11.chooseRow(REPO);
    const grouped = await wait(async () => (await seen(tracker.id))?.groupId === repoGroup);
    const saved = await wait(async () => (await linksOf(LINKS)).find(l => l.url === TRACKER));
    check(
      'project open tab with groups: the menu offers «Add this tab to a project and save it…»; its list says «… and save it» on repo only where the address is not kept yet; chosen, the tab is in repo’s group and its address and title in repo’s links',
      rows11.map(r => [r.id, r.text]).join() ===
        [['tab-to-project', 'Add this tab to a project and save it…']].join() &&
        list11.heading === 'Add this tab to a project and save it' &&
        rowOf(listKept, REPO)?.title === 'Add this tab to repo' &&
        rowOf(list11, REPO)?.title === 'Add this tab to repo and save it' &&
        grouped.ok &&
        saved.ok &&
        saved.value.name === TITLE,
      `${JSON.stringify([rowOf(listKept, REPO), rowOf(list11, REPO)])}; grouped in ${grouped.ms} ms, saved ${JSON.stringify(saved.value)}`,
    );
    const docsUrl = `${at('docs')}/deploy`;
    const docs = await openTab(docsUrl);
    const menuHostile = await menuOn(docs, docsUrl);
    await menuHostile.listOf('tab-to-project');
    await menuHostile.chooseRow(HOSTILE);
    const hostileSaved = await wait(async () => (await linksOf(HOSTILE_LINKS)).find(l => l.url === docsUrl));
    const docsIn = await wait(async () => {
      const tab = await seen(docs.id);
      return tab && tab.groupId !== -1 && tab.groupId !== repoGroup && tab;
    });
    check(
      'project open tab with groups: a project without a group in the window, chosen in the list, gets a group of its own with the tab in it, and the link',
      hostileSaved.ok && docsIn.ok,
      `${JSON.stringify(hostileSaved.value)}; ${JSON.stringify(docsIn.value)}`,
    );

    // ---- 12. a tab in repo's group: the item, then «Remove from repo»; in the list repo only saves -----------------------
    await api(([t, g]) => chrome.tabs.group({ tabIds: t, groupId: g }), [docs.id, repoGroup]);
    const menu12 = await menuOn(docs, docsUrl);
    const rows12 = afterSettings(await rowsOf(menu12));
    const list12 = await menu12.listOf('tab-to-project');
    await menu12.close();
    check(
      'project open tab with groups: on a tab in repo’s group — «Add this tab to a project and save it…», then «Remove from repo»; in its list repo’s row only saves, «This tab’s group»',
      rows12.map(r => r.id).join() === ['tab-to-project', 'project-tab-group-remove'].join() &&
        rowOf(list12, REPO)?.title === 'Save this tab to repo' &&
        rowOf(list12, REPO)?.hint === 'This tab’s group',
      JSON.stringify({ rows: rows12, repo: rowOf(list12, REPO) }),
    );

    // ---- 13. turned off: task 3's own words on a tab Chrome still keeps the grant for --------------------------------------
    const wikiUrl = `${at('wiki')}/page`;
    const wiki = await openTab(wikiUrl);
    const menuWiki = await menuOn(wiki, wikiUrl);
    const rowsWiki = afterSettings(await rowsOf(menuWiki));
    await menuWiki.close();
    const turnedOff = await turn(false);
    const menu13 = await menuOn(wiki, wikiUrl);
    const rows13 = afterSettings(await rowsOf(menu13));
    await menu13.close();
    const wikiSeen = await seen(wiki.id);
    check(
      'project open tab with groups: turned off, the item is back to «Add this tab to a project…» and nothing is offered to save, though Chrome still keeps the tab’s grant',
      rowsWiki[0]?.text === 'Add this tab to a project and save it…' &&
        turnedOff.ok &&
        rows13.map(r => [r.id, r.text]).join() === [['tab-to-project', 'Add this tab to a project…']].join(),
      `${JSON.stringify(rowsWiki)} → ${JSON.stringify(rows13)}; Chrome still shows the address: ${wikiSeen?.url !== null}`,
    );
  } catch (error) {
    check('project open tab with groups: the browser of its own runs to its end', false, String(error).split('\n')[0]);
  } finally {
    for (const made of opened) await made.close().catch(() => undefined);
    await ctx.close().catch(() => undefined);
    sites.server.closeAllConnections();
    await new Promise(done => sites.server.close(done));
    rmSync(profile, { recursive: true, force: true });
    rmSync(ext, { recursive: true, force: true });
    rmSync(host, { recursive: true, force: true });
  }
};
