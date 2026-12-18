// A project's links (project-links), in the built extension against the fake host (the scripted companion), run by
// scripts/e2e-projects.mjs after project switching. In the project `repo`: «Links» first among the bar's actions; an
// address pasted into the field and named; several pasted at once (only the http and https pieces, the repeat counted
// out); an address dropped on the button through the debugging protocol (no real mouse) and a file that is not taken;
// refusals in words; a click that opens the link beside the project's tab — no opener, no referrer — and a second click
// that brings it forward; ⌘ or Ctrl in the background; the dot that goes when the tab closes; «Open all»; an edit in
// place; a removal and its Undo; the row's menu; another project's empty list with its hostile name as text.
//
// The network is the step's own: the invented sites are `*.links.localhost` (Chrome takes any `*.localhost` to the
// machine itself, asking no resolver), served by a server of the step's on the loopback, which records every request
// with its referrer; any other http(s) request fails the step. (A route of the browser context does not see the first
// load of a tab the extension made: such a tab went to Chrome's error page.) Nothing reaches chrome.storage.sync.
// Screenshots: project-links-*.png, light and dark.

/* global document, window, chrome, location, DataTransfer, ClipboardEvent -- page.evaluate callbacks run in the pages */

import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { themeMode } from '../e2e-theme.mjs';

const PROJECT = 'p_abcdefgh23';
const HOSTILE = 'p_hostile001';
const KEY = `projects.links.${PROJECT}`;
const TABS_KEY = 'projects.projectLinkTabs';
const STUB = '<!doctype html><title>stub</title>';
const INVENTED = /\.links\.localhost$/;

/** The invented sites' server, on the loopback at a port the system gives: every request answered with a stub, kept. */
const inventedSites = () =>
  new Promise(resolve => {
    const asked = [];
    const elsewhere = [];
    const server = createServer((request, response) => {
      asked.push({ host: request.headers.host, path: request.url, referer: request.headers.referer ?? null });
      response.writeHead(200, { 'content-type': 'text/html' });
      response.end(STUB);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, asked, elsewhere, port: server.address().port }));
  });

export const runProjectLinks = async options => {
  const { ctx, page, check, waitState } = options;
  const sites = await inventedSites();
  const heard = request => {
    const url = request.url();
    if (/^https?:/.test(url) && !INVENTED.test(new URL(url).hostname)) sites.elsewhere.push(url);
  };
  ctx.on('request', heard);
  const opened = [];
  try {
    await linkChecks({ ...options, sites, opened });
  } catch (error) {
    // A step that stops here would stop every step after it: said as a failed check, and the page put back.
    check('project links: the step runs to its end', false, String(error).split('\n')[0]);
  } finally {
    ctx.off('request', heard);
    sites.server.closeAllConnections();
    await new Promise(done => sites.server.close(done));
    for (const made of opened) await made.close().catch(() => undefined);
    await page.bringToFront();
    await page
      .evaluate(
        async ([key, tabs]) => {
          await chrome.storage.local.remove(key);
          await chrome.storage.session.remove(tabs);
        },
        [KEY, TABS_KEY],
      )
      .catch(() => undefined);
    await page.evaluate(() => (location.hash = '#/projects'));
    await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
    await waitState(page, 'ready');
  }
};

const linkChecks = async ({ ctx, base, page, check, shoot, sleep, waitState, sites, opened }) => {
  const { asked } = sites;
  const at = name => `${name}.links.localhost:${sites.port}`;
  const TRACKER = `http://${at('tracker')}/browse/API-142`;
  const CI = `http://${at('ci')}/pipelines/main`;
  const DOCS = `http://${at('docs')}/deploy`;
  const CI_NAME = `${at('ci')}/pipelines/main`;
  const DOCS_NAME = `${at('docs')}/deploy`;
  const { elsewhere } = sites;
  const syncBefore = await page.evaluate(async () => Object.keys(await chrome.storage.sync.get(null)));

  const ready = async p => {
    await p.locator('.kit-projects').waitFor({ timeout: 15_000 });
    await waitState(p, 'ready');
  };
  const go = async hash => {
    await page.evaluate(h => (location.hash = h), hash);
    await ready(page);
  };
  const button = page.locator('[data-project-links]');
  const popup = page.locator('[data-project-links-popup]');
  const rows = popup.locator('li[data-project-link]');
  const rowOf = name =>
    rows
      .filter({ has: page.locator('.kit-projects-item-name', { hasText: name }) })
      .locator('.kit-projects-project-links-row');
  const status = popup.locator('[data-project-links-status]');
  const addForm = popup.locator('[data-project-links-form="add"]');
  const addressField = addForm.getByLabel('Address', { exact: true });
  const nameField = addForm.getByLabel('Name', { exact: true });
  const names = () => rows.locator('.kit-projects-item-name').allTextContents();
  const record = () => page.evaluate(async key => (await chrome.storage.local.get(key))[key] ?? null, KEY);
  const remembered = () => page.evaluate(async key => (await chrome.storage.session.get(key))[key] ?? {}, TABS_KEY);
  const me = () =>
    page.evaluate(async () => {
      const tab = await chrome.tabs.getCurrent();
      return { id: tab.id, index: tab.index, windowId: tab.windowId, active: tab.active };
    });
  const tabOf = id =>
    page.evaluate(async tab => {
      const found = await chrome.tabs.get(tab);
      return { index: found.index, windowId: found.windowId, openerTabId: found.openerTabId, active: found.active };
    }, id);
  /** The list closes once the opener has answered (after the tab is made and remembered), not with the new page. */
  const listClosed = () =>
    popup.waitFor({ state: 'detached', timeout: 10_000 }).then(
      () => true,
      () => false,
    );
  const openList = async () => {
    await page.bringToFront();
    if (!(await popup.isVisible())) await button.click();
    await popup.waitFor({ timeout: 10_000 });
  };
  const closeList = async () => {
    if (!(await popup.isVisible())) return;
    await page.keyboard.press('Escape');
    await popup.waitFor({ state: 'detached', timeout: 10_000 });
  };
  /** A paste event as the page gets it (the system clipboard is never touched); whether the page took it. */
  const paste = (selector, text) =>
    page.evaluate(
      ([where, data]) => {
        const target = where ? document.querySelector(where) : document.activeElement;
        const carried = new DataTransfer();
        carried.setData('text/plain', data);
        const event = new ClipboardEvent('paste', { clipboardData: carried, bubbles: true, cancelable: true });
        target.dispatchEvent(event);
        return event.defaultPrevented;
      },
      [selector, text],
    );
  const newPage = async act => {
    const arriving = ctx.waitForEvent('page', { timeout: 15_000 });
    await act();
    const made = await arriving;
    opened.push(made);
    await made.waitForLoadState('domcontentloaded');
    return made;
  };
  const addFromField = async (url, name = '') => {
    await addressField.fill(url);
    await nameField.fill(name);
    await nameField.press('Enter');
  };
  const waitStatus = async text => {
    await page.waitForFunction(
      want => document.querySelector('[data-project-links-status]')?.textContent === want,
      text,
      { timeout: 10_000 },
    );
    return true;
  };

  // A clean start: no links kept for the project, no tab remembered.
  await go(`#/projects/${PROJECT}`);
  await page.evaluate(
    async ([key, tabs]) => {
      await chrome.storage.local.remove(key);
      await chrome.storage.session.remove(tabs);
    },
    [KEY, TABS_KEY],
  );
  await page.reload();
  await ready(page);
  await button.waitFor({ timeout: 10_000 });

  // ---- 1. «Links» first among the bar's actions, with no count yet ------------------------------------------------------
  const place = await page.evaluate(() => {
    const links = document.querySelector('[data-project-links]');
    const actions = document.querySelector('.kit-projects-bar-actions');
    const title = document.querySelector('.kit-projects-bar-title');
    const mark = document.querySelector('[data-project-mark]');
    return {
      first: actions?.firstElementChild === links,
      count: links?.querySelector('[data-project-links-count]') !== null,
      label: links?.getAttribute('aria-label'),
      // The mark's button of task 1 stands before the title, when there is one.
      mark: mark === null || !!(mark.compareDocumentPosition(title) & 4),
    };
  });
  check(
    'project links: «Links» is first among the bar’s actions, with no count; the mark’s button (if any) before the title',
    place.first && !place.count && place.label === 'Links: none yet' && place.mark,
    JSON.stringify(place),
  );

  // ---- 2. an address pasted into the field, named, added — no tab opens ------------------------------------------------
  const pagesBefore = ctx.pages().length;
  await openList();
  await page.waitForFunction(() => document.activeElement?.closest('[data-project-links-form="add"]') !== null);
  const focusedAddress = await page.evaluate(
    () => document.activeElement?.id === document.querySelector('[data-project-links-form="add"] input')?.id,
  );
  // One piece: the page leaves it to the browser's own paste, which a script's event does not do — the text is put
  // in as the browser would.
  const tookOne = await paste(null, `${at('tracker')}/browse/API-142`);
  await page.keyboard.insertText(`${at('tracker')}/browse/API-142`);
  await nameField.fill('Tracker: API-142');
  await nameField.press('Enter');
  await rows.first().waitFor({ timeout: 10_000 });
  const first = await record();
  check(
    'project links: an address pasted into the field and named is kept as { version 1, links [{ id, name, url }] }; no tab opens',
    focusedAddress &&
      !tookOne &&
      first?.version === 1 &&
      first.links.length === 1 &&
      /^l_[a-z2-7]{10}$/.test(first.links[0].id) &&
      first.links[0].name === 'Tracker: API-142' &&
      first.links[0].url === TRACKER &&
      Object.keys(first.links[0]).sort().join() === 'id,name,url' &&
      ctx.pages().length === pagesBefore &&
      (await button.locator('[data-project-links-count]').textContent()) === '1',
    JSON.stringify(first),
  );

  // ---- 3. several pieces pasted at once ----------------------------------------------------------------------------
  await addressField.focus();
  const tookMany = await paste(
    '[data-project-links-form="add"] input',
    [CI, TRACKER, 'javascript:alert(1)', DOCS_NAME].join('\n'),
  );
  await rows.nth(1).waitFor({ timeout: 10_000 });
  const addedSome = 'Added 1 of 2. The rest were not web addresses, were already in the list, or did not fit.';
  check(
    'project links: several pasted at once — only the http(s) pieces, the repeat and the rest counted out',
    tookMany &&
      (await waitStatus(addedSome)) &&
      JSON.stringify(await names()) === JSON.stringify(['Tracker: API-142', CI_NAME]),
    (await names()).join(' | '),
  );

  // ---- 4. an address dropped on the closed button (the debugging protocol's drag), and a file -----------------------
  await closeList();
  const cdp = await ctx.newCDPSession(page);
  const box = await button.boundingBox();
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const drag = async (data, drop = true) => {
    await cdp.send('Input.dispatchDragEvent', { type: 'dragEnter', ...point, data });
    await cdp.send('Input.dispatchDragEvent', { type: 'dragOver', ...point, data });
    const lit = await page
      .waitForFunction(() => document.querySelector('[data-project-links]')?.hasAttribute('data-drop-over'), null, {
        timeout: 2_000,
      })
      .then(
        () => true,
        () => false,
      );
    if (drop) await cdp.send('Input.dispatchDragEvent', { type: 'drop', ...point, data });
    else await cdp.send('Input.dispatchDragEvent', { type: 'dragCancel', ...point, data }).catch(() => undefined);
    return lit;
  };
  const file = fileURLToPath(import.meta.url);
  const fileLit = await drag({ items: [], files: [file], dragOperationsMask: 1 });
  await sleep(300);
  const afterFile = (await record())?.links.length;
  const uriLit = await drag({ items: [{ mimeType: 'text/uri-list', data: DOCS }], dragOperationsMask: 1 });
  await popup.waitFor({ timeout: 10_000 });
  await rows.nth(2).waitFor({ timeout: 10_000 });
  await cdp.detach();
  check(
    'project links: an address dropped on «Links» is lit while over, added, and the list opens; a file is neither lit nor taken',
    !fileLit &&
      afterFile === 2 &&
      uriLit &&
      (await names())[2] === DOCS_NAME &&
      (await waitStatus('Added 1 link.')) &&
      page.url().startsWith(base),
    `file lit ${fileLit}, kept after the file ${afterFile}; ${(await names()).join(' | ')}`,
  );

  // ---- 5. refusals in words ----------------------------------------------------------------------------------------
  const own = await page.evaluate(() => chrome.runtime.getURL('src/app/index.html'));
  const refusals = [];
  for (const [given, said] of [
    ['file:///etc/hosts', 'Only http and https addresses are kept.'],
    [
      `http://user:pw@${at('tracker')}/`,
      'An address with a user name or a password in it is not kept. Take them out of the address and add it again.',
    ],
    [own, 'This is a page of this extension: links are for other sites.'],
  ]) {
    await addFromField(given);
    await waitStatus(said).catch(() => false);
    refusals.push({
      said: (await status.textContent()) === said,
      invalid: (await addressField.getAttribute('aria-invalid')) === 'true',
      kept: (await addressField.inputValue()) === given,
    });
  }
  check(
    'project links: a file address, one with a password and the extension’s own page are refused in words; the list stays',
    refusals.every(r => r.said && r.invalid && r.kept) && (await record())?.links.length === 3,
    JSON.stringify(refusals),
  );
  await addressField.fill('');

  // ---- 6. a click opens the link beside the project's tab: no opener, no referrer --------------------------------------
  const mine = await me();
  const tracker = await newPage(() => rowOf('Tracker: API-142').click());
  const trackerUrl = tracker.url();
  const closedAfter = await listClosed();
  const openerGone = await tracker.evaluate(() => window.opener === null);
  const trackerAsked = asked.find(a => a.host === at('tracker') && a.path === '/browse/API-142');
  // The opener remembers the tab once Chrome has made it.
  await page.waitForFunction(
    async ([key, project, link]) => (await chrome.storage.session.get(key))[key]?.[project]?.[link] !== undefined,
    [TABS_KEY, PROJECT, first.links[0].id],
    { timeout: 10_000, polling: 100 },
  );
  const trackerTab = (await remembered())[PROJECT]?.[first.links[0].id];
  const placed = trackerTab === undefined ? null : await tabOf(trackerTab);
  check(
    'project links: a click opens the link in a new tab right of the project’s, its opener the project’s tab; no window.opener, no Referer; the list closes',
    trackerUrl === TRACKER &&
      openerGone &&
      trackerAsked !== undefined &&
      trackerAsked.referer === null &&
      placed?.index === mine.index + 1 &&
      placed.windowId === mine.windowId &&
      placed.openerTabId === mine.id &&
      closedAfter,
    `${trackerUrl}; ${JSON.stringify(placed)} beside ${JSON.stringify(mine)}; referer ${trackerAsked?.referer}`,
  );

  // ---- 7. its dot, and a second click brings that tab forward ----------------------------------------------------------
  await openList();
  await page.waitForFunction(
    id => document.querySelector(`li[data-project-link="${id}"]`)?.hasAttribute('data-project-link-tab'),
    first.links[0].id,
    { timeout: 10_000 },
  );
  const pagesAtSecond = ctx.pages().length;
  await rowOf('Tracker: API-142').click();
  await listClosed();
  await page.waitForFunction(async tab => (await chrome.tabs.get(tab)).active, trackerTab, {
    timeout: 10_000,
    polling: 100,
  });
  check(
    'project links: the open link’s row has its dot; a second click brings its tab forward and opens nothing',
    ctx.pages().length === pagesAtSecond,
    `${pagesAtSecond} → ${ctx.pages().length} pages`,
  );

  // ---- 8. ⌘ or Ctrl: in the background, the list stays -------------------------------------------------------------------
  await openList();
  const ci = await newPage(() => rowOf(CI_NAME).click({ modifiers: ['ControlOrMeta'] }));
  const stillMine = await me();
  check(
    'project links: ⌘ or Ctrl opens in the background — the project’s tab stays active, the list stays open',
    ci.url() === CI && stillMine.active && (await popup.isVisible()),
    `${ci.url()}; project tab active ${stillMine.active}`,
  );

  // ---- 9. the tab closed: the dot goes without opening the list again; a click opens a new one -------------------------
  await tracker.close();
  await page.waitForFunction(
    id => !document.querySelector(`li[data-project-link="${id}"]`)?.hasAttribute('data-project-link-tab'),
    first.links[0].id,
    { timeout: 10_000 },
  );
  const trackerAgain = await newPage(() => rowOf('Tracker: API-142').click());
  await listClosed();
  check(
    'project links: the closed tab’s dot goes while the list is open; a click then opens a new tab',
    trackerAgain.url() === TRACKER,
    trackerAgain.url(),
  );

  // ---- 10. «Open all» with two of three open -----------------------------------------------------------------------
  await openList();
  const docs = await newPage(() => popup.getByRole('button', { name: 'Open all' }).click());
  check(
    'project links: «Open all» opens only the closed one, says so, and the project’s page stays in front',
    docs.url() === DOCS && (await waitStatus('Opened 1; 2 were open already.')) && (await me()).active,
    docs.url(),
  );

  // ---- 11. F2: an edit in place --------------------------------------------------------------------------------------
  await rowOf(DOCS_NAME).focus();
  await page.keyboard.press('F2');
  const edit = popup.locator('[data-project-links-form="edit"]');
  await edit.waitFor({ timeout: 10_000 });
  const editName = edit.getByLabel('Name', { exact: true });
  await editName.fill('Docs: deploy');
  await editName.press('Enter');
  await edit.waitFor({ state: 'detached', timeout: 10_000 });
  const edited = (await record())?.links[2];
  check(
    'project links: F2 edits a row in place; Enter saves the name, the address unchanged',
    edited?.name === 'Docs: deploy' && edited.url === DOCS,
    JSON.stringify(edited),
  );

  // ---- 12. Delete, then Undo -----------------------------------------------------------------------------------------
  const ciId = (await record())?.links[1].id;
  await rowOf(CI_NAME).focus();
  await page.keyboard.press('Delete');
  await waitStatus(`Removed “${CI_NAME}”.Undo`);
  const without = await names();
  await status.getByRole('button', { name: 'Undo' }).click();
  await page.waitForFunction(
    () => document.querySelectorAll('[data-project-links-popup] li[data-project-link]').length === 3,
  );
  const back = (await record())?.links;
  check(
    'project links: Delete removes a row with «Undo»; Undo puts the same link back in its place',
    !without.includes(CI_NAME) && back?.[1]?.id === ciId,
    `${without.join(' | ')} → ${back?.map(l => l.name).join(' | ')}`,
  );

  // ---- 13. the row's own menu ------------------------------------------------------------------------------------------
  await rows.first().locator('.kit-projects-project-links-row').click({ button: 'right' });
  const menu = page.getByRole('menu', { name: 'Link actions' });
  await menu.waitFor({ timeout: 10_000 });
  const items = await menu
    .locator('[role="menuitem"]')
    .evaluateAll(list => list.map(i => `${i.dataset.item}${i.hasAttribute('data-disabled') ? ' (off)' : ''}`));
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached', timeout: 10_000 });
  check(
    'project links: a row’s menu — open, in the background, in a new tab, copy, edit, move (up inactive first), remove',
    items.join() === 'open,open-background,open-in-new-tab,copy-address,edit,move-up (off),move-down,remove',
    items.join(', '),
  );

  // ---- 16. screenshots: the list with its dots, an edit, a narrow window — light and dark -------------------------------
  const viewport = page.viewportSize();
  const shots = async mode => {
    await openList();
    await page.waitForFunction(
      () => document.querySelectorAll('[data-project-links-popup] li[data-project-link-tab]').length === 3,
      null,
      { timeout: 10_000 },
    );
    await shoot(page, `project-links-01-list${mode}.png`);
    await rowOf('Docs: deploy').focus();
    await page.keyboard.press('F2');
    await edit.waitFor({ timeout: 10_000 });
    await shoot(page, `project-links-02-edit${mode}.png`);
    await page.keyboard.press('Escape');
    await edit.waitFor({ state: 'detached', timeout: 10_000 });
    await page.setViewportSize({ width: 800, height: viewport.height });
    await openList();
    await shoot(page, `project-links-03-narrow${mode}.png`);
    await page.setViewportSize(viewport);
    await closeList();
  };
  await shots('');
  await themeMode(ctx, base, 'Dark');
  await page.bringToFront();
  await page.locator('html[data-mode="dark"]').waitFor({ timeout: 10_000 });
  await shots('-dark');
  await themeMode(ctx, base, 'System');
  await page.bringToFront();
  await page.locator('html[data-mode="light"]').waitFor({ timeout: 10_000 });

  // ---- 14. another project: its own empty list, its hostile name as text -------------------------------------------------
  await go(`#/projects/${HOSTILE}`);
  await button.waitFor({ timeout: 10_000 });
  await openList();
  await popup.locator('[data-project-links-empty]').waitFor({ timeout: 10_000 });
  const hostile = await page.evaluate(() => ({
    label: document.querySelector('[data-project-links-popup]')?.getAttribute('aria-label'),
    title: document.querySelector('.kit-projects-bar-title-name')?.textContent,
    pwned: window.__pwned,
  }));
  check(
    'project links: another project’s list is its own (empty); its hostile name is text in the list’s label',
    hostile.label === `Links of ${hostile.title}` && hostile.title?.includes('<img') && hostile.pwned === undefined,
    JSON.stringify(hostile),
  );
  await closeList();

  // ---- 15. the step's network and storage ----------------------------------------------------------------------------
  const syncAfter = await page.evaluate(async () => Object.keys(await chrome.storage.sync.get(null)));
  const newSync = syncAfter.filter(k => !syncBefore.includes(k));
  check(
    'project links: no http(s) request but to the invented *.links.localhost; nothing of the links in chrome.storage.sync',
    elsewhere.length === 0 && newSync.length === 0 && !syncAfter.some(k => k.startsWith('projects.')),
    `elsewhere: ${elsewhere.join(' ') || 'none'}; sync: ${newSync.join(' ') || 'none'}; asked ${asked.length}`,
  );

  // ---- left as found: by the caller (the links' records gone, the pages closed, the list of projects) --------------
};

/**
 * The free edition's one check, in the page ./openFiles.mjs opened for the free build: «Links» is on the project's bar,
 * its list opens and takes an address — the list is in both editions. Left at the list of projects.
 */
export const runProjectLinksFree = async ({ page, check }) => {
  await page.evaluate(h => (location.hash = h), `#/projects/${PROJECT}`);
  const button = page.locator('[data-project-links]');
  await button.waitFor({ timeout: 15_000 });
  await button.click();
  const popup = page.locator('[data-project-links-popup]');
  await popup.waitFor({ timeout: 10_000 });
  const address = popup.locator('[data-project-links-form="add"]').getByLabel('Address', { exact: true });
  await address.fill('tracker.links.localhost/browse/API-142');
  await address.press('Enter');
  const row = popup.locator('li[data-project-link]');
  const added = await row
    .first()
    .waitFor({ timeout: 10_000 })
    .then(
      () => true,
      () => false,
    );
  const kept = await page.evaluate(async key => (await chrome.storage.local.get(key))[key] ?? null, KEY);
  check(
    'project links (free): «Links» is on the project’s bar, its list opens and takes an address',
    added && kept?.links?.[0]?.url === 'http://tracker.links.localhost/browse/API-142',
    JSON.stringify(kept),
  );
  await page.keyboard.press('Escape');
  await page.evaluate(async key => chrome.storage.local.remove(key), KEY);
  await page.evaluate(() => (location.hash = '#/projects'));
};
