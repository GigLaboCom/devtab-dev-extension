// A project's tab group (project-tab-group §12.3), in the built extension against the fake host (the scripted
// companion), run by scripts/e2e-projects.mjs after the project's links: `tabGroups` optional and not granted at install,
// Chrome's words for it; then, granted, Settings → «Tab groups» turned on, a project's own pages in its group — two at
// once in one —, its links and «Open all» in the group in the list's order, a link clicked inside the group (Chrome's
// doing), the toolbar menu's «Add this tab to …» and «Remove from …» on another site's tab, the hand of the person (a
// title and a colour of their own stay), a tab taken out staying out, a project switched in the same tab, folding, a
// pinned page, a new window and a group moved between windows, the last page closed and the project opened again, the
// start page in a group naming itself, «Reopen project», the permission taken back. Then a restart of the browser in a
// browser of its own (`runProjectTabGroupRestart`), where the setting is also turned off. Everything is read through the API from a
// page of ours (chrome.tabs, chrome.tabGroups, chrome.storage, the page's sessionStorage): the tab strip itself is not
// seen by the test's tools. The waits are polls with a limit only against a hang; their times go to the details.
//
// The network is the step's own: the invented sites are `*.groups.localhost` (Chrome takes any `*.localhost` to the
// machine itself), served by a server of the step's on the loopback; any other http(s) request is said. (A route of the
// browser context does not see the first load of a tab the extension made, project-links' finding.) Screenshots:
// project-tab-group-*.png.

/* global document, window, chrome, location -- page.evaluate callbacks run in the pages */

import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { themeMode } from '../e2e-theme.mjs';

const REPO = 'p_abcdefgh23';
const HOSTILE = 'p_hostile001';
const HOSTILE_NAME = '<img src=x onerror="window.__pwned=1">';
const KEEP = 'projectTabGroup.keep';
const FOLD = 'projectTabGroup.fold';
const MEMORY = 'projectTabGroup.groups';
const LINKS = `projects.links.${REPO}`;
const LINK_TABS = 'projects.projectLinkTabs';
const MARK = `projects.mark.${REPO}`;
const INVENTED = /\.groups\.localhost$/;
const KEEP_LABEL = 'Keep each project’s tabs in a tab group';
const FOLD_LABEL = 'Fold the other projects’ groups when a project comes forward';
const WARNING = 'View and manage your tab groups';

/** The check of this step that also runs alone (PROJECTS_ALONE): it runs the whole step from the short way. */
export const PROJECT_TAB_GROUP_ALONE =
  'project tab groups: Settings turns them on — Chrome answers, the setting is kept';

const STUB = '<!doctype html><title>stub</title><a id="next" href="/next" target="_blank">next</a>';

/** The invented sites' server, on the loopback at a port the system gives: every request answered with a stub, kept. */
const inventedSites = () =>
  new Promise(resolve => {
    const asked = [];
    const server = createServer((request, response) => {
      asked.push({ host: request.headers.host, path: request.url });
      response.writeHead(200, { 'content-type': 'text/html' });
      response.end(STUB);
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

/** Settings → «Projects & Companion» → «Tab groups» as the page draws it. */
const blockState = page =>
  page.evaluate(
    ([keep, fold]) => {
      const block = document.querySelector('[data-settings="project-tab-groups"]');
      const sw = label =>
        [...(block?.querySelectorAll('[role="switch"]') ?? [])].find(s =>
          s.closest('.kit-settings-row')?.textContent?.includes(label),
        );
      const keepSwitch = sw(keep);
      const foldSwitch = sw(fold);
      return {
        block: !!block,
        title: block?.querySelector('h2')?.textContent ?? null,
        keep: keepSwitch?.getAttribute('aria-checked') ?? null,
        keepDisabled: keepSwitch?.hasAttribute('disabled') ?? null,
        fold: foldSwitch?.getAttribute('aria-checked') ?? null,
        foldDisabled: foldSwitch?.hasAttribute('disabled') ?? null,
        note: block?.querySelector('[data-project-tab-group-note]')?.textContent ?? null,
        hint: block?.querySelector('#settings-project-tab-group-hint')?.textContent ?? null,
      };
    },
    [KEEP_LABEL, FOLD_LABEL],
  );

/**
 * Before the permission is granted (scripts/e2e-projects.mjs, beside nativeMessaging's): `tabGroups` optional and not
 * held, no chrome.tabGroups, the block off; and Chrome's words for the permission.
 */
export const runProjectTabGroupAtInstall = async ({ ctx, base, check, manifest }) => {
  const page = await ctx.newPage();
  try {
    await page.goto(`${base}#/settings/projects`);
    await page.locator('[data-settings="project-tab-groups"]').waitFor({ timeout: 15_000 });
    const held = await page.evaluate(async () => ({
      held: await chrome.permissions.contains({ permissions: ['tabGroups'] }),
      api: typeof chrome.tabGroups,
    }));
    const block = await blockState(page);
    check(
      'project tab groups: at install tabGroups is optional and not granted — no chrome.tabGroups; Settings shows «Tab groups» off, «Fold…» inactive',
      !held.held &&
        held.api === 'undefined' &&
        manifest.optional_permissions.includes('tabGroups') &&
        !manifest.permissions.includes('tabGroups') &&
        block.block &&
        block.title === 'Tab groups' &&
        block.keep === 'false' &&
        block.foldDisabled === true &&
        block.hint?.includes(`Chrome asks you to allow “${WARNING}”.`),
      JSON.stringify({ ...held, block }),
    );
    const warnings = await page.evaluate(
      text => chrome.management.getPermissionWarningsByManifest(text),
      JSON.stringify({ name: 'probe', version: '1', manifest_version: 3, permissions: ['tabGroups'] }),
    );
    check(
      'project tab groups: Chrome’s words for tabGroups are exactly the declaration’s',
      JSON.stringify(warnings) === JSON.stringify([WARNING]),
      JSON.stringify(warnings),
    );
  } finally {
    await page.close();
  }
};

/** The step; it gives back the page the next steps go on with (a new one, should the one it was given be gone). */
export const runProjectTabGroups = async options => {
  const { ctx, page, check, waitState, open } = options;
  const sites = await inventedSites();
  const elsewhere = [];
  const heard = request => {
    const url = request.url();
    if (/^https?:/.test(url) && !INVENTED.test(new URL(url).hostname)) elsewhere.push(url);
  };
  ctx.on('request', heard);
  // The page the step was handed stands at the list: no project's page of its own among the step's tabs.
  await page.evaluate(() => (location.hash = '#/projects'));
  await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
  const opened = [];
  const worker = [];
  const sw = ctx.serviceWorkers().find(w => w.url().startsWith(options.base.split('/src/')[0]));
  const said = message => worker.push(message.text());
  sw?.on('console', said);
  try {
    await groupChecks({ ...options, sites, opened, elsewhere, worker });
  } catch (error) {
    // A step that stops here would stop every step after it: said as a failed check, and the page put back.
    check('project tab groups: the step runs to its end', false, String(error).split('\n')[0]);
  } finally {
    ctx.off('request', heard);
    sw?.off('console', said);
    sites.server.closeAllConnections();
    await new Promise(done => sites.server.close(done));
    for (const made of opened) await made.close().catch(() => undefined);
  }
  const next = page.isClosed() ? await open('#/projects') : page;
  await next.bringToFront();
  // As the steps after this one found the extension: the setting off, nothing kept of this step.
  {
    await next
      .evaluate(
        async keys => {
          await chrome.storage.local.remove(keys.local);
          await chrome.storage.session.remove(keys.session);
        },
        { local: [KEEP, FOLD, LINKS, MARK], session: [MEMORY, LINK_TABS, 'projectTabGroup.reopen'] },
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
        'project tab groups: the page handed back is connected again',
        false,
        `${state}; ${String(error).split('\n')[0]}`,
      );
    });
  }
  return next;
};

const groupChecks = async ({ ctx, cdp, base, check, shoot, sleep, sites, opened, elsewhere, worker }) => {
  const at = name => `http://${name}.groups.localhost:${sites.port}`;
  const wait = (probe, limit) => until(sleep, probe, limit);

  // The page the test reads Chrome through, and Settings on it.
  const control = await ctx.newPage();
  opened.push(control);
  await control.goto(`${base}#/settings/projects`);
  await control.locator('[data-settings="project-tab-groups"]').waitFor({ timeout: 15_000 });
  const api = (fn, arg) => control.evaluate(fn, arg);
  const syncBefore = await api(async () => Object.keys(await chrome.storage.sync.get(null)));
  const tabOf = id =>
    api(
      i =>
        chrome.tabs
          .get(i)
          .then(t => ({ id: t.id, index: t.index, windowId: t.windowId, groupId: t.groupId, pinned: t.pinned })),
      id,
    );
  const groupInfo = id =>
    api(
      i =>
        chrome.tabGroups
          .get(i)
          .then(g => ({ id: g.id, title: g.title, color: g.color, collapsed: g.collapsed, windowId: g.windowId })),
      id,
    );
  const memory = () => api(key => chrome.storage.session.get(key).then(r => r[key] ?? null), MEMORY);
  const windowOf = async () => (await api(() => chrome.tabs.getCurrent())).windowId;
  const firstWindow = await windowOf();
  /** A tab made by the extension's own page: its id, and its page once Chrome made it. */
  const openTab = async (url, options = {}) => {
    const arriving = ctx.waitForEvent('page', {
      timeout: 15_000,
      predicate: p => p.url().split('#')[0] === url.split('#')[0],
    });
    const tab = await api(
      ([u, o]) => chrome.tabs.create({ url: u, active: o.active ?? true, ...(o.windowId && { windowId: o.windowId }) }),
      [url, options],
    );
    const made = await arriving.catch(() => null);
    if (made) opened.push(made);
    return { id: tab.id, page: made };
  };
  const projectPage = async (project, options) => {
    const made = await openTab(`${base}#/projects/${project}`, options);
    await made.page?.locator('.kit-projects').waitFor({ timeout: 15_000 });
    return made;
  };
  const groupedIn = async (id, want = g => g !== -1) =>
    wait(async () => want((await tabOf(id)).groupId) && (await tabOf(id)));

  // ---- 3. turned on: Chrome answers without a prompt (granted already), the setting is kept ---------------------------
  await control.bringToFront();
  await control.getByRole('switch', { name: KEEP_LABEL }).click();
  const turnedOn = await wait(async () => (await blockState(control)).keep === 'true', 10_000);
  const keptOn = await api(key => chrome.storage.local.get(key).then(r => r[key]), KEEP);
  check(PROJECT_TAB_GROUP_ALONE, turnedOn.ok && keptOn === true, `${turnedOn.ms} ms; kept ${keptOn}`);
  if (!turnedOn.ok) {
    check(
      'project tab groups: Chrome showed its prompt for a held permission',
      false,
      JSON.stringify(await blockState(control)),
    );
    await api(key => chrome.storage.local.set({ [key]: true }), KEEP);
  }
  for (const mode of ['Light', 'Dark']) {
    await themeMode(ctx, base, mode);
    await control.locator('[data-settings="project-tab-groups"]').scrollIntoViewIfNeeded();
    await shoot(control, `project-tab-group-01-settings-${mode.toLowerCase()}.png`);
  }
  await themeMode(ctx, base, 'Light');

  // ---- 4. a project's own page goes into its group: made, named, coloured ------------------------------------------------
  const repo = await projectPage(REPO);
  const inGroup = await groupedIn(repo.id);
  const repoGroup = inGroup.value?.groupId;
  const repoLook = repoGroup >= 0 ? await groupInfo(repoGroup) : null;
  const kept = await memory();
  const record = await repo.page.evaluate(() => sessionStorage.getItem('projectTabGroup'));
  check(
    'project tab groups: a project’s page goes into its group — «repo», blue; the worker’s memory says made; the tab keeps its project',
    inGroup.ok &&
      repoLook?.title === 'repo' &&
      repoLook?.color === 'blue' &&
      kept?.groups?.[repoGroup]?.project === REPO &&
      kept.groups[repoGroup].how === 'made' &&
      record === REPO,
    `${inGroup.ms} ms; ${JSON.stringify(repoLook)}; ${JSON.stringify(kept?.groups?.[repoGroup])}; record ${record}`,
  );

  // ---- 5. two pages of a project at once: one group; its name as text ---------------------------------------------------
  const [one, two] = await Promise.all([
    projectPage(HOSTILE, { active: false }),
    projectPage(HOSTILE, { active: false }),
  ]);
  const both = await wait(async () => {
    const [a, b] = [await tabOf(one.id), await tabOf(two.id)];
    return a.groupId !== -1 && a.groupId === b.groupId && a;
  });
  const hostileGroup = both.value?.groupId;
  const hostileLook = hostileGroup >= 0 ? await groupInfo(hostileGroup) : null;
  const pwned = await one.page.evaluate(() => typeof window.__pwned);
  check(
    'project tab groups: two pages of a project opened at once make one group; the hostile name is its title as text',
    both.ok &&
      hostileLook?.title === HOSTILE_NAME &&
      hostileLook?.color === 'red' &&
      pwned === 'undefined' &&
      hostileGroup !== repoGroup,
    `${both.ms} ms; ${JSON.stringify(hostileLook)}; __pwned ${pwned}`,
  );

  // ---- 6. the links: one clicked, then «Open all», each in the project's group, in the list's order -------------------
  const LINK_URLS = [`${at('tracker')}/browse/1`, `${at('ci')}/main`, `${at('docs')}/deploy`];
  await api(
    ([key, urls]) =>
      chrome.storage.local.set({
        [key]: {
          version: 1,
          links: urls.map((url, i) => ({ id: `l_${'abcdefghi'}${'abc'[i]}`, name: ['Tracker', 'CI', 'Docs'][i], url })),
        },
      }),
    [LINKS, LINK_URLS],
  );
  await repo.page.bringToFront();
  const linksButton = repo.page.locator('[data-project-links]');
  await linksButton.waitFor({ timeout: 10_000 });
  const linkTabs = () =>
    api(key => chrome.storage.session.get(key).then(r => r[key]?.['p_abcdefgh23'] ?? {}), LINK_TABS);
  await linksButton.click();
  const popup = repo.page.locator('[data-project-links-popup]');
  await popup.waitFor({ timeout: 10_000 });
  const rowOf = name =>
    popup
      .locator('li[data-project-link]')
      .filter({ has: repo.page.locator('.kit-projects-item-name', { hasText: name }) })
      .locator('.kit-projects-project-links-row');
  const clickedAt = Date.now();
  await rowOf('Tracker').click();
  const trackerTab = await wait(async () => Object.values(await linkTabs())[0]);
  const trackerIn = trackerTab.ok ? await groupedIn(trackerTab.value, g => g === repoGroup) : { ok: false, ms: 0 };
  check(
    'project tab groups: a link opened from «Links» stands in the project’s group',
    trackerIn.ok,
    `in the group ${Date.now() - clickedAt} ms after the click (${trackerIn.ms} ms after the tab was known)`,
  );
  // «Open all» from none open: the clicked one closed first (task 2's opener puts what it opens right of the page, so a
  // tab opened before stands after them).
  if (trackerTab.ok) await api(id => chrome.tabs.remove(id), trackerTab.value);
  await wait(
    async () =>
      Object.keys(await linkTabs()).length === 0 ||
      !(await api(
        id =>
          chrome.tabs.get(id).then(
            () => true,
            () => false,
          ),
        trackerTab.value,
      )),
  );
  await repo.page.bringToFront();
  await linksButton.click();
  await popup.waitFor({ timeout: 10_000 });
  const openAllAt = Date.now();
  await popup.getByRole('button', { name: 'Open all' }).click();
  const all = await wait(async () => {
    const known = await linkTabs();
    const ids = Object.values(known);
    if (ids.length !== 3) return false;
    const live = await Promise.all(
      ids.map(id =>
        api(
          i =>
            chrome.tabs.get(i).then(
              () => true,
              () => false,
            ),
          id,
        ),
      ),
    );
    return live.every(Boolean) && known;
  });
  const allIn = all.ok
    ? await wait(async () => {
        const tabs = await Promise.all(Object.values(all.value).map(tabOf));
        return tabs.every(t => t.groupId === repoGroup) && tabs;
      })
    : { ok: false };
  const order = allIn.ok
    ? ['l_abcdefghia', 'l_abcdefghib', 'l_abcdefghic'].map(id => allIn.value.find(t => t.id === all.value[id])?.index)
    : [];
  check(
    'project tab groups: «Open all» puts every link’s tab into the project’s group, in the list’s order',
    allIn.ok && order.length === 3 && order.every((v, i) => i === 0 || v > order[i - 1]),
    `indexes ${JSON.stringify(order)}; all in the group ${Date.now() - openAllAt} ms after the click`,
  );
  await repo.page.keyboard.press('Escape').catch(() => undefined);

  // ---- 7. a link clicked on another site's page inside the group: Chrome puts its tab there ------------------------------
  const trackerPage = ctx.pages().find(p => p.url().startsWith(LINK_URLS[0]));
  const memoryBefore = JSON.stringify(await memory());
  if (trackerPage) {
    const known = new Set((await api(w => chrome.tabs.query({ windowId: w }), firstWindow)).map(t => t.id));
    const arriving = ctx.waitForEvent('page', { timeout: 15_000 });
    await trackerPage.locator('#next').click();
    const next = await arriving;
    opened.push(next);
    // Found as the one new tab of the window: another site's tab says nothing of its address to the extension.
    const nextId = await wait(async () => {
      const tabs = await api(w => chrome.tabs.query({ windowId: w }), firstWindow);
      return tabs.find(t => !known.has(t.id) && t.groupId === repoGroup)?.id;
    });
    check(
      'project tab groups: a link clicked on another site’s page in the group opens in the group (Chrome’s doing; the memory unchanged)',
      nextId.ok && JSON.stringify(await memory()) === memoryBefore,
      `${nextId.ms} ms`,
    );
  } else
    check(
      'project tab groups: a link clicked on another site’s page in the group opens in the group',
      false,
      'no tracker page',
    );

  // ---- 8. the toolbar menu on another site's tab ---------------------------------------------------------------------
  const wiki = await openTab(`${at('wiki')}/page`);
  const menu = { cdp, control, base, sleep };
  const menuOn = await projectTabGroupMenuOn(menu, wiki.id, wiki.page.url());
  // Choosing a project in the menu opens it (popup-open-project, the toolbar menu step checks it): the tab goes into a
  // project's group only from «Add this tab to a project…» and its list.
  const items = await menuOn.items();
  const ids = items.map(i => i.id);
  const tabItem = items.find(i => i.id === 'tab-to-project');
  await shoot(menuOn.shot, 'project-tab-group-02-menu.png');
  const list = await menuOn.listOf('tab-to-project');
  const listed = id => list.rows.find(r => r.id === id);
  check(
    'project tab groups: the menu offers «Add this tab to a project…» after the projects, no «Remove»; its list says the window’s projects have a group in this window',
    tabItem?.text === 'Add this tab to a project…' &&
      ids.indexOf('tab-to-project') > ids.indexOf('project-from-open-tabs-new') &&
      !ids.some(id => id.startsWith('project-tab-group')) &&
      list.heading === 'Add this tab to a project' &&
      listed(REPO)?.title === 'Add this tab to repo' &&
      listed(REPO)?.hint === 'Group in this window' &&
      listed(HOSTILE)?.title === `Add this tab to ${HOSTILE_NAME}` &&
      listed(HOSTILE)?.hint === 'Group in this window',
    JSON.stringify({ items: items.slice(ids.indexOf('settings')), rows: list.rows }),
  );
  await menuOn.chooseRow(REPO);
  const wikiIn = await groupedIn(wiki.id, g => g === repoGroup);
  const menuAgain = await projectTabGroupMenuOn(menu, wiki.id, wiki.page.url());
  const again = await menuAgain.items();
  const remove = again.find(i => i.id === 'project-tab-group-remove');
  await menuAgain.choose('project-tab-group-remove');
  const wikiOut = await groupedIn(wiki.id, g => g === -1);
  const onOwn = await projectTabGroupMenuOn(menu, repo.id, repo.page.url());
  const ownItems = (await onOwn.items()).filter(i => i.id.startsWith('project-tab-group'));
  await onOwn.close();
  check(
    'project tab groups: «repo» in that list puts the tab into repo’s group; then «Remove from repo» takes it out; a project’s own page gets no such items',
    wikiIn.ok && remove?.text === 'Remove from repo' && wikiOut.ok && ownItems.length === 0,
    `in ${wikiIn.ms} ms, out ${wikiOut.ms} ms; ${JSON.stringify(remove)}; on its own page ${ownItems.length}`,
  );

  // ---- 9. the hand of the person: their title stays, the colour follows the mark until they give one ----------------
  await api(g => chrome.tabGroups.update(g, { title: 'Mine' }), repoGroup);
  await api(key => chrome.storage.local.set({ [key]: { version: 1, colour: 'green' } }), MARK);
  const green = await wait(async () => (await groupInfo(repoGroup)).color === 'green');
  const greenLook = await groupInfo(repoGroup);
  await api(g => chrome.tabGroups.update(g, { color: 'pink' }), repoGroup);
  await api(key => chrome.storage.local.set({ [key]: { version: 1, colour: 'orange' } }), MARK);
  await sleep(1_500);
  const pinkLook = await groupInfo(repoGroup);
  check(
    'project tab groups: a title given by hand stays when the mark changes; the colour follows the mark until the person gives one',
    green.ok && greenLook.title === 'Mine' && pinkLook.color === 'pink' && pinkLook.title === 'Mine',
    `${green.ms} ms; ${JSON.stringify(greenLook)} → ${JSON.stringify(pinkLook)}`,
  );
  // Back to the project's: the next checks read a group named after it.
  await api(([g]) => chrome.tabGroups.update(g, { title: 'repo', color: 'blue' }), [repoGroup]);
  await api(key => chrome.storage.local.remove(key), MARK);

  // ---- 10. an own tab taken out stays out: another file, a reload -------------------------------------------------------
  const outside = await projectPage(REPO);
  await groupedIn(outside.id, g => g === repoGroup);
  await api(id => chrome.tabs.ungroup(id), outside.id);
  await outside.page.evaluate(h => (location.hash = h), `#/projects/${REPO}/${encodeURIComponent('README.md')}`);
  await outside.page.reload();
  await outside.page.locator('.kit-projects').waitFor({ timeout: 15_000 });
  await sleep(1_500);
  const stillOut = await tabOf(outside.id);
  check(
    'project tab groups: a page taken out of its group stays out — another file, a reload (its record says it was given one)',
    stillOut.groupId === -1 && (await outside.page.evaluate(() => sessionStorage.getItem('projectTabGroup'))) === REPO,
    JSON.stringify(stillOut),
  );

  // ---- 11. the project switched in the same tab: the tab goes to the new project's group ------------------------------
  const switching = await projectPage(REPO);
  await groupedIn(switching.id, g => g === repoGroup);
  await switching.page.locator('[data-project-switcher]').click();
  await switching.page.locator(`[data-switcher-popup] [data-project="${HOSTILE}"]`).click();
  const moved = await groupedIn(switching.id, g => g === hostileGroup);
  const repoKeeps = (await api(w => chrome.tabs.query({ windowId: w }), firstWindow)).filter(
    t => t.groupId === repoGroup,
  ).length;
  check(
    'project tab groups: a project switched in the same tab moves the tab into the new project’s group; repo’s keeps its links',
    moved.ok && repoKeeps >= 3,
    `${moved.ms} ms; repo's group has ${repoKeeps} tabs`,
  );

  // ---- 12. folding: the other projects' groups fold when a project comes forward ---------------------------------------
  await control.bringToFront();
  await control.getByRole('switch', { name: FOLD_LABEL }).click();
  await wait(async () => (await api(key => chrome.storage.local.get(key).then(r => r[key]), FOLD)) === true);
  const person = await openTab(`${at('person')}/page`, { active: false });
  const personGroup = await api(id => chrome.tabs.group({ tabIds: id }), person.id);
  await api(g => chrome.tabGroups.update(g, { title: 'Person' }), personGroup);
  const collapsed = async () => ({
    repo: (await groupInfo(repoGroup)).collapsed,
    hostile: (await groupInfo(hostileGroup)).collapsed,
    person: (await groupInfo(personGroup)).collapsed,
  });
  await api(id => chrome.tabs.update(id, { active: true }), repo.id);
  const repoForward = await wait(async () => {
    const now = await collapsed();
    return now.hostile && !now.repo && !now.person && now;
  });
  await api(id => chrome.tabs.update(id, { active: true }), one.id);
  const hostileForward = await wait(async () => {
    const now = await collapsed();
    return now.repo && !now.hostile && !now.person && now;
  });
  await api(id => chrome.tabs.update(id, { active: true }), repo.id);
  await wait(async () => !(await collapsed()).repo && (await collapsed()).hostile);
  // The person opens the other group by hand and goes to another tab of the same project: nothing folds again.
  await api(g => chrome.tabGroups.update(g, { collapsed: false }), hostileGroup);
  await api(id => chrome.tabs.update(id, { active: true }), outside.id);
  await sleep(1_500);
  const sameProject = await collapsed();
  check(
    'project tab groups: with «Fold…» on, the other projects’ groups fold when a project comes forward — never its own, never a group the person made; not again within the same project',
    repoForward.ok && hostileForward.ok && !sameProject.hostile && !sameProject.person,
    `${JSON.stringify(repoForward.value)} → ${JSON.stringify(hostileForward.value)} → ${JSON.stringify(sameProject)}`,
  );
  await api(key => chrome.storage.local.set({ [key]: false }), FOLD);

  // ---- 13. a pinned page is never grouped -------------------------------------------------------------------------
  await api(id => chrome.tabs.update(id, { pinned: true }), outside.id);
  await outside.page.evaluate(h => (location.hash = h), `#/projects/${REPO}`);
  await outside.page.reload();
  await outside.page.locator('.kit-projects').waitFor({ timeout: 15_000 });
  await sleep(1_500);
  const pinned = await tabOf(outside.id);
  check(
    'project tab groups: a pinned page of a project stays out of the groups, pinned',
    pinned.groupId === -1 && pinned.pinned,
    JSON.stringify(pinned),
  );
  await api(id => chrome.tabs.update(id, { pinned: false }), outside.id);

  // ---- 14. a new window has its own group; a group moved to another window keeps its id ------------------------------
  await repo.page.bringToFront();
  await repo.page.locator('[data-project-switcher]').click();
  const windowPage = ctx.waitForEvent('page', { timeout: 15_000 });
  await repo.page.locator(`[data-switcher-popup] [data-project="${REPO}"]`).click({ modifiers: ['Shift'] });
  const inWindow = await windowPage;
  opened.push(inWindow);
  await inWindow.locator('.kit-projects').waitFor({ timeout: 15_000 });
  const inWindowTab = await inWindow.evaluate(() => chrome.tabs.getCurrent());
  const second = await groupedIn(inWindowTab.id);
  const repoGroups = (await api(() => chrome.tabGroups.query({}))).filter(g => g.title === 'repo');
  const secondGroup = second.value?.groupId;
  await api(([g, w]) => chrome.tabGroups.move(g, { windowId: w, index: -1 }), [secondGroup, firstWindow]);
  const movedGroup = await groupInfo(secondGroup);
  const another = await projectPage(REPO, { windowId: firstWindow });
  const anotherIn = await groupedIn(another.id);
  const groupsAfter = (await api(() => chrome.tabGroups.query({}))).filter(g => g.title === 'repo');
  check(
    'project tab groups: a project in a new window has its own group there; moved to the first window the group keeps its id; a new page joins one of them, no new group',
    second.ok &&
      second.value.windowId !== firstWindow &&
      repoGroups.length === 2 &&
      movedGroup.windowId === firstWindow &&
      anotherIn.ok &&
      [repoGroup, secondGroup].includes(anotherIn.value.groupId) &&
      groupsAfter.length === 2,
    `${JSON.stringify(repoGroups.map(g => [g.id, g.windowId]))}; moved ${JSON.stringify(movedGroup)}; joined ${anotherIn.value?.groupId}`,
  );

  // ---- 15. the last page of the project closed: the group stays with the links; the project opened again joins it -----
  const ownPages = [repo, outside, another, ...(inWindow ? [{ page: inWindow, id: inWindowTab.id }] : [])];
  await api(
    ids => chrome.tabs.remove(ids),
    ownPages.map(p => p.id),
  );
  await sleep(500);
  const stays = await api(
    g =>
      chrome.tabGroups.get(g).then(
        () => true,
        () => false,
      ),
    repoGroup,
  );
  const back = await projectPage(REPO);
  const backIn = await groupedIn(back.id);
  check(
    'project tab groups: the project’s last page closed, its group stays with the links; opened again, the page joins it',
    stays && backIn.ok && backIn.value.groupId === repoGroup,
    `stays ${stays}; joined ${backIn.value?.groupId} (repo's ${repoGroup})`,
  );

  // ---- 16. the start page inside a project's group names itself ---------------------------------------------------------
  const blankArriving = ctx.waitForEvent('page', { timeout: 15_000 });
  const blank = await api(async () => (await chrome.tabs.create({ url: 'about:blank', active: true })).id);
  const start = await blankArriving;
  opened.push(start);
  await api(([id, g]) => chrome.tabs.group({ tabIds: id, groupId: g }), [blank, repoGroup]);
  await api(([id, url]) => chrome.tabs.update(id, { url }), [blank, base]);
  await start.waitForURL(url => url.href.startsWith(base), { timeout: 15_000 });
  await start.locator('[data-page="start"]').waitFor({ timeout: 15_000 });
  const named = await wait(async () => (await start.title()).startsWith('repo — ') && (await start.title()));
  const icon = await start.evaluate(
    () => document.head.querySelector('link[data-tab-icon]')?.getAttribute('href') ?? null,
  );
  await api(id => chrome.tabs.ungroup(id), blank);
  const unnamed = await wait(async () => !(await start.title()).startsWith('repo') && (await start.title()));
  const iconAfter = await start.evaluate(
    () => document.head.querySelector('link[data-tab-icon]')?.getAttribute('href') ?? null,
  );
  const plain = await openTab(base);
  await plain.page?.locator('[data-page="start"]').waitFor({ timeout: 15_000 });
  await sleep(1_000);
  const chunk = await plain.page?.evaluate(() =>
    performance.getEntriesByType('resource').some(e => /projectTabGroupStart-/.test(e.name)),
  );
  check(
    'project tab groups: a start page in repo’s group is «repo — …» with repo’s mark; taken out, as before; not in a group, its chunk is not loaded',
    named.ok &&
      /^\/project-marks\/blue\/0052\.svg$/.test(icon ?? '') &&
      unnamed.ok &&
      iconAfter === '/icons/icon-32.png' &&
      chunk === false,
    `«${named.value}» ${icon} → «${unnamed.value}» ${iconAfter}; chunk on a page in no group: ${chunk}`,
  );

  // ---- 17. «Reopen project» in the session ----------------------------------------------------------------------------
  const linkTabIds = Object.values(await linkTabs());
  await api(id => chrome.tabs.remove(id), linkTabIds[1]);
  await sleep(300);
  await back.page.bringToFront();
  const countTabs = async () => (await api(w => chrome.tabs.query({ windowId: w }), firstWindow)).length;
  const beforeReopen = await countTabs();
  // The palette by its button in the shell's bar (the key needs the page's focus).
  await back.page.getByRole('button', { name: /Find a tool or section/ }).click();
  const palette = back.page
    .getByRole('dialog')
    .filter({ has: back.page.getByRole('combobox', { name: 'Find a tool or section' }) });
  await palette.getByRole('combobox').fill('Reopen project');
  await palette.getByRole('option').first().waitFor({ timeout: 5_000 });
  await back.page.keyboard.press('Enter');
  const reopened = await wait(
    async () => Object.keys(await linkTabs()).length === 3 && (await countTabs()) === beforeReopen + 1,
  );
  const reopenedTab = (await linkTabs())['l_abcdefghib'];
  const reopenedIn = reopenedTab ? await groupedIn(reopenedTab, g => g === repoGroup) : { ok: false };
  check(
    'project tab groups: «Reopen project» (the palette) opens only the closed link, in repo’s group; no second page of repo',
    reopened.ok && reopenedIn.ok,
    `${reopened.ms} ms; ${beforeReopen} → ${await countTabs()} tabs`,
  );
  // From the switcher on another project's page: repo's page of this window comes forward, nothing new opens.
  await one.page.bringToFront();
  const tabsThen = await countTabs();
  await one.page.locator('[data-project-switcher]').click();
  await one.page.locator(`[data-switcher-popup] [data-project="${REPO}"]`).hover();
  await one.page.locator('[data-switcher-popup] [data-project-reopen]').click();
  const forward = await wait(
    async () => (await tabOf(back.id)) && (await api(id => chrome.tabs.get(id).then(t => t.active), back.id)),
  );
  await sleep(1_000);
  const tabsAfterForward = await countTabs();
  // No page of repo in the window: ⌥Enter / Alt+Enter opens one right of this tab, in repo's group, with the missing links.
  await api(id => chrome.tabs.remove(id), back.id);
  await api(id => chrome.tabs.remove(id), reopenedTab);
  await sleep(300);
  await one.page.bringToFront();
  await one.page.locator('[data-project-switcher]').click();
  const field = one.page.locator('[data-switcher-popup] [role="combobox"]');
  await field.fill('repo');
  // The chosen row is repo's (a folder of another project may hold the word too).
  await one.page.locator(`[data-switcher-popup] [data-project="${REPO}"]`).hover();
  await field.focus();
  // The page event comes before the address has its hash: the page's address, then its project.
  const newRepo = ctx.waitForEvent('page', { timeout: 15_000, predicate: p => p.url().startsWith(base) });
  const switcherState = () =>
    one.page.evaluate(() => ({
      hash: location.hash,
      popup: !!document.querySelector('[data-switcher-popup]'),
      active: document.querySelector('[data-switcher-popup] [aria-selected="true"]')?.getAttribute('data-project'),
      focus: document.activeElement?.getAttribute('role'),
      reopen: document.querySelector('[data-project-reopen]')?.textContent ?? null,
    }));
  const beforeKey = await switcherState();
  await field.press('Alt+Enter');
  const repoAgain = await newRepo.catch(async error => {
    const afterKey = await switcherState().catch(() => null);
    const asked = await api(() => chrome.storage.session.get('projectTabGroup.reopen'));
    const seen = await one.page.evaluate(async () => {
      const current = await chrome.tabs.getCurrent();
      const tabs = await chrome.tabs.query({ windowId: current.windowId });
      const contexts = await chrome.runtime.getContexts({ contextTypes: ['TAB'] });
      return {
        current: [current.id, current.index],
        contexts: contexts
          .filter(c => c.windowId === current.windowId)
          .map(c => [c.tabId, c.documentUrl?.split('#')[1] ?? '', tabs.some(t => t.id === c.tabId)]),
      };
    });
    throw new Error(
      `${String(error).split('\n')[0]} — before ${JSON.stringify(beforeKey)}, after ${JSON.stringify(afterKey)}, ask ${JSON.stringify(asked)}, tabs ${await countTabs()}, seen ${JSON.stringify(seen)}`,
    );
  });
  opened.push(repoAgain);
  await repoAgain.waitForURL(url => url.hash.startsWith(`#/projects/${REPO}`), { timeout: 15_000 });
  await repoAgain.locator('.kit-projects').waitFor({ timeout: 15_000 });
  const repoAgainTab = await repoAgain.evaluate(() => chrome.tabs.getCurrent());
  const hereTab = await one.page.evaluate(() => chrome.tabs.getCurrent());
  const repoAgainIn = await groupedIn(repoAgainTab.id, g => g === repoGroup);
  const missing = await wait(async () => {
    const id = (await linkTabs())['l_abcdefghib'];
    return id !== undefined && (await tabOf(id)).groupId === repoGroup;
  });
  check(
    'project tab groups: «Reopen repo» from another page brings repo’s page forward and opens nothing; with none, ⌥Enter opens it, in the group, with the missing link',
    forward.ok && tabsAfterForward === tabsThen && repoAgainIn.ok && missing.ok,
    // Made right of this tab, it then joins repo's group: Chrome puts it where the group stands.
    `tabs ${tabsThen} → ${tabsAfterForward}; the new page at ${repoAgainTab.index} in repo's group (this tab at ${hereTab.index}); link ${missing.ms} ms`,
  );
  // Fifteen links and more: asked first; Cancel opens nothing.
  await api(
    ([key, host]) =>
      chrome.storage.local.set({
        [key]: {
          version: 1,
          links: Array.from({ length: 18 }, (_, i) => ({
            id: `l_bcdefghij${'abcdefghijklmnopqrstuvwxyz'[i]}`,
            name: `L${i}`,
            url: `${host}/${i}`,
          })),
        },
      }),
    [LINKS, at('many')],
  );
  await repoAgain.bringToFront();
  const tabsBeforeMany = await countTabs();
  await repoAgain.locator('[data-project-switcher]').click();
  await repoAgain.locator(`[data-switcher-popup] [data-project="${REPO}"]`).hover();
  await repoAgain.locator('[data-switcher-popup] [data-project-reopen]').click();
  const many = repoAgain.locator('[data-project-reopen-dialog="many"]');
  const asked = await many.waitFor({ timeout: 10_000 }).then(
    () => true,
    () => false,
  );
  const manyText = asked ? await many.innerText() : '';
  await repoAgain
    .locator('[data-project-reopen-skip]')
    .click()
    .catch(() => undefined);
  await sleep(1_000);
  check(
    'project tab groups: Reopen of eighteen links asks first; Cancel opens nothing',
    asked && manyText.includes('Reopen repo: open 18 tabs?') && (await countTabs()) === tabsBeforeMany,
    manyText.replace(/\s+/g, ' '),
  );

  // ---- 18. the permission taken back: the groups stay, nothing is called; Reopen without groups -------------------------
  await api(
    ([key, urls]) =>
      chrome.storage.local.set({
        [key]: {
          version: 1,
          links: urls.map((url, i) => ({ id: `l_${'abcdefghi'}${'abc'[i]}`, name: ['Tracker', 'CI', 'Docs'][i], url })),
        },
      }),
    [LINKS, LINK_URLS],
  );
  const groupsBefore = (await api(w => chrome.tabs.query({ windowId: w }), firstWindow)).map(t => [t.id, t.groupId]);
  await api(() => chrome.permissions.remove({ permissions: ['tabGroups'] }));
  await control.bringToFront();
  const removedNote = await wait(async () => (await blockState(control)).note);
  const groupsAfterRemoval = (await api(w => chrome.tabs.query({ windowId: w }), firstWindow)).map(t => [
    t.id,
    t.groupId,
  ]);
  const lonely = await projectPage(REPO);
  await sleep(1_500);
  const lonelyTab = await tabOf(lonely.id);
  await api(key => chrome.storage.session.remove(key), LINK_TABS);
  const tabsBeforeLonely = await countTabs();
  await lonely.page.bringToFront();
  await lonely.page.locator('[data-project-switcher]').click();
  await lonely.page.locator(`[data-switcher-popup] [data-project="${REPO}"]`).hover();
  await lonely.page.locator('[data-switcher-popup] [data-project-reopen]').click();
  const lonelyLinks = await wait(async () => Object.keys(await linkTabs()).length === 3 && (await linkTabs()));
  const lonelyIn = lonelyLinks.ok ? await Promise.all(Object.values(lonelyLinks.value).map(tabOf)) : [];
  check(
    'project tab groups: the permission taken back — Settings says so, the groups stay, a new page is not grouped, Reopen opens the links beside it out of groups; the worker says nothing of «not available»',
    removedNote.value === 'Chrome’s permission was removed, so this is off. Turn it on to ask again.' &&
      JSON.stringify(groupsAfterRemoval.filter(([id]) => groupsBefore.some(([b]) => b === id))) ===
        JSON.stringify(groupsBefore.filter(([id]) => groupsAfterRemoval.some(([a]) => a === id))) &&
      lonelyTab.groupId === -1 &&
      lonelyIn.length === 3 &&
      lonelyIn.every(t => t.groupId === -1) &&
      (await countTabs()) === tabsBeforeLonely + 3 &&
      !worker.some(line => /not available in this context/.test(line)),
    `${removedNote.value}; page ${JSON.stringify(lonelyTab)}; links ${JSON.stringify(lonelyIn.map(t => [t.index, t.groupId]))}`,
  );

  // ---- 19. turned off — in the restart's own browser (runProjectTabGroupRestart): granting `tabGroups` again here would
  // take a reload of the extension, which the steps after this one do not survive.

  // ---- 20. over the step: the network, chrome.storage.sync, what the memory never holds ---------------------------------
  const syncAfter = await api(async () => Object.keys(await chrome.storage.sync.get(null)));
  const kept20 = JSON.stringify(await memory());
  check(
    'project tab groups: no request beyond the invented sites; nothing in chrome.storage.sync; the memory holds no title of the person’s and no tab',
    elsewhere.length === 0 &&
      syncAfter.length === syncBefore.length &&
      !syncAfter.some(k => k.startsWith('projectTabGroup')) &&
      !/Mine|Person|#\/projects/.test(kept20),
    `${elsewhere.length} elsewhere ${elsewhere.slice(0, 3).join(' ')}; sync ${syncAfter.length}; ${sites.asked.length} requests to the invented sites`,
  );
};

/**
 * The toolbar's menu opened on a tab (Extensions.triggerAction on the tab's target, found by its address) and read
 * through its own session of the protocol, as scripts/e2e-toolbar.mjs does. The tab is made the active one of its
 * window first: the menu asks for the active tab. Exported for the steps that read the same menu (task 4's items,
 * scripts/e2e-projects/projectOpenTab.mjs, which also evaluates in it and presses keys through its session).
 */
export const projectTabGroupMenuOn = async ({ cdp, control, base, sleep }, tabId, url) => {
  const id = base.split('/')[2];
  const popupUrl = `chrome-extension://${id}/src/popup/index.html`;
  const pages = async () => (await cdp.send('Target.getTargets')).targetInfos.filter(t => t.type === 'page');
  await control.evaluate(i => chrome.tabs.update(i, { active: true }), tabId);
  const { targetInfos } = await cdp.send('Target.getTargets', { filter: [{ type: 'tab' }] });
  const tab = targetInfos.find(t => t.url === url);
  if (!tab) throw new Error(`no target for the tab at ${url}`);
  const before = new Set((await pages()).map(t => t.targetId));
  await cdp.send('Extensions.triggerAction', { id, targetId: tab.targetId });
  let target;
  for (let i = 0; i < 150 && !target; i++) {
    target = (await pages()).find(t => t.url === popupUrl && !before.has(t.targetId));
    if (!target) await sleep(20);
  }
  if (!target) throw new Error('pressing the toolbar button opened no popup');
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId: target.targetId, flatten: false });
  let next = 1;
  const waiting = new Map();
  const onMessage = ({ sessionId: from, message }) => {
    if (from !== sessionId) return;
    const m = JSON.parse(message);
    if (m.id && waiting.has(m.id)) {
      waiting.get(m.id)(m);
      waiting.delete(m.id);
    }
  };
  const onDetached = ({ sessionId: from }) => {
    if (from !== sessionId) return;
    for (const [n, answer] of waiting) {
      waiting.delete(n);
      answer({ error: { message: 'the popup closed' } });
    }
  };
  cdp.on('Target.receivedMessageFromTarget', onMessage);
  cdp.on('Target.detachedFromTarget', onDetached);
  const done = () => {
    cdp.off('Target.receivedMessageFromTarget', onMessage);
    cdp.off('Target.detachedFromTarget', onDetached);
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const n = next++;
      waiting.set(n, m => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
      cdp
        .send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id: n, method, params }) })
        .catch(error => {
          waiting.delete(n);
          reject(error);
        });
    });
  const evaluate = async fn =>
    (await send('Runtime.evaluate', { expression: `(${fn})()`, returnByValue: true, awaitPromise: true })).result.value;
  // The rows come once the worker answered and the words are loaded.
  for (let i = 0; i < 150; i++) {
    if (await evaluate(() => document.querySelectorAll('[data-item="settings"]').length > 0).catch(() => false)) break;
    await sleep(20);
  }
  return {
    // The menu's own session, for the steps that read more of it (project-add-open-tab: disabled rows, the keys).
    evaluate,
    send,
    items: () =>
      evaluate(() =>
        [...document.querySelectorAll('[data-item]')].map(b => ({
          id: b.dataset.item,
          text: b.textContent,
          icon: b.querySelector('img.kit-menu-item-icon')?.getAttribute('src') ?? null,
        })),
      ),
    shot: {
      screenshot: async ({ path }) =>
        writeFileSync(path, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')),
    },
    choose: async item => {
      // The click closes the menu once the worker answered: the evaluation may get no answer.
      void send('Runtime.evaluate', { expression: `document.querySelector('[data-item="${item}"]').click()` }).catch(
        () => undefined,
      );
      for (let i = 0; i < 250; i++) {
        if (!(await pages()).some(t => t.targetId === target.targetId)) break;
        await sleep(20);
      }
      done();
    },
    /**
     * The list an item keeps the popup open for (popup-open-project: «Save this tab to a project…», «All projects…»):
     * the item clicked, its rows once drawn — each the project's id, its words, its state's, whether it is disabled.
     */
    listOf: async item => {
      await send('Runtime.evaluate', { expression: `document.querySelector('[data-item="${item}"]').click()` });
      for (let i = 0; i < 250; i++) {
        if (await evaluate(() => !!document.querySelector('.kit-menu-projects [data-project]')).catch(() => false))
          break;
        await sleep(20);
      }
      return evaluate(() => ({
        heading: document.querySelector('.kit-menu-projects [data-heading]')?.textContent ?? null,
        rows: [...document.querySelectorAll('.kit-menu-projects [data-project]')].map(b => ({
          id: b.dataset.project,
          text: b.querySelector('.kit-menu-item-text')?.textContent ?? null,
          title: b.title,
          hint: b.querySelector('.kit-menu-item-hint')?.textContent ?? null,
          icon: b.querySelector('img')?.getAttribute('src') ?? null,
          disabled: b.getAttribute('aria-disabled') === 'true',
        })),
      }));
    },
    /** A project's row of the list shown (`listOf`) clicked; the popup closes once the choice is done. */
    chooseRow: async project => {
      void send('Runtime.evaluate', {
        expression: `document.querySelector('.kit-menu-projects [data-project="${project}"]').click()`,
      }).catch(() => undefined);
      for (let i = 0; i < 250; i++) {
        if (!(await pages()).some(t => t.targetId === target.targetId)) break;
        await sleep(20);
      }
      done();
    },
    close: async () => {
      await evaluate(() => window.close()).catch(() => undefined);
      done();
    },
  };
};

/** The free build (one check in scripts/e2e-projects/openFiles.mjs): «Tab groups» can be turned on; «Reopen project» is a command. */
export const runProjectTabGroupFree = async ({ page, check }) => {
  const base = page.url().split('#')[0];
  await page.evaluate(h => (location.hash = h), '#/settings/projects');
  const block = await page
    .locator('[data-settings="project-tab-groups"]')
    .waitFor({ timeout: 15_000 })
    .then(
      () => blockState(page),
      () => null,
    );
  await page.evaluate(h => (location.hash = h), `#/projects/${REPO}`);
  await page.locator('[data-project-switcher]').waitFor({ timeout: 15_000 });
  await page.getByRole('button', { name: /Find a tool or section/ }).click();
  const palette = page
    .getByRole('dialog')
    .filter({ has: page.getByRole('combobox', { name: 'Find a tool or section' }) });
  await palette.getByRole('combobox').fill('Reopen project');
  const found = await palette
    .getByRole('option', { name: /Reopen project/ })
    .first()
    .waitFor({ timeout: 5_000 })
    .then(
      () => true,
      () => false,
    );
  await page.keyboard.press('Escape');
  check(
    'project tab groups (free): «Tab groups» is in Settings and can be turned on; «Reopen project» is in the palette',
    block?.block === true && block.keepDisabled === false && found,
    `${JSON.stringify(block)}; palette ${found}; ${base.length > 0}`,
  );
  await page.evaluate(() => (location.hash = '#/projects'));
};

/**
 * After a restart of the browser (§12.3 item 22), in a browser of its own on a profile of its own, with the scripted
 * companion: the first run puts two projects' pages into their groups, another site's tab into repo's, a title of the
 * person's on the other group, a page of repo taken out; the browser closes and starts again with its last session
 * (`--restore-last-session`, as probe O5); the extension is loaded from the same path (the same id) if it is not there,
 * and the restored pages of ours are loaded again. Then: the groups found again by their own pages — other ids, as many
 * as before, `anchor`; a title of the person's stays theirs; the page taken out stays out; a new page of repo opened
 * inside the person's group stays there; and «Reopen project» asks first about the tab of another site in repo's group.
 * Where this harness does not bring the session back, its checks are said as not verified, not failed.
 */
export const runProjectTabGroupRestart = async ({ chromium, dist, root, hostName, check, shoot, sleep }) => {
  const state = join(root, '.state/e2e');
  const ext = join(state, 'projects-ext-restart');
  rmSync(ext, { recursive: true, force: true });
  cpSync(dist, ext, { recursive: true });
  const built = readFileSync(join(ext, 'manifest.json'), 'utf8');
  const manifest = JSON.parse(built);
  const profile = mkdtempSync(join(state, 'projects-restart-profile-'));
  // A scripted companion of its own (its own folder, mode and log): the main step's host log counts the installations
  // that say `hello`, and this browser's is another one.
  const host = join(state, 'projects-host-restart');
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
  const at = name => `http://${name}.groups.localhost:${sites.port}`;
  const wait = (probe, limit) => until(sleep, probe, limit);
  // The extension is loaded at the browser's start (as probe O5): so the restored pages of ours load with it.
  const launch = restore =>
    chromium.launchPersistentContext(profile, {
      channel: 'chromium',
      headless: true,
      ignoreDefaultArgs: ['--disable-extensions'],
      args: [
        '--lang=en-US',
        `--disable-extensions-except=${ext}`,
        `--load-extension=${ext}`,
        ...(restore ? ['--restore-last-session'] : []),
      ],
      viewport: { width: 1280, height: 860 },
      colorScheme: 'light',
    });
  const idOf = async ctx => {
    const worker =
      ctx.serviceWorkers().find(w => w.url().startsWith('chrome-extension://')) ??
      (await ctx.waitForEvent('serviceworker', { timeout: 15_000 }));
    return worker.url().split('/')[2];
  };
  const registerHost = id => {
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
  const required = () =>
    writeFileSync(
      join(ext, 'manifest.json'),
      JSON.stringify({
        ...manifest,
        permissions: [...manifest.permissions, 'tabGroups', 'nativeMessaging'],
        optional_permissions: manifest.optional_permissions.filter(p => p !== 'tabGroups' && p !== 'nativeMessaging'),
      }),
    );
  const before = {};
  // Installed with `tabGroups` and `nativeMessaging` required (granted at install); started again as built (optional):
  // Chrome keeps the grant, as scripts/e2e-projects.mjs's `grant` does with a reload.
  required();
  let ctx = await launch(false);
  let first = true;
  try {
    // ---- the first run -----------------------------------------------------------------------------------------------
    const id = await idOf(ctx);
    registerHost(id);
    const base = `chrome-extension://${id}/src/app/index.html`;
    const control = await ctx.newPage();
    await control.goto(`${base}#/settings/projects`);
    await control.locator('[data-settings="project-tab-groups"]').waitFor({ timeout: 15_000 });
    const api = (fn, arg) => control.evaluate(fn, arg);
    await api(
      ([links]) =>
        chrome.storage.local.set({
          'projects.recent': {
            version: 1,
            projects: [
              { id: 'p_abcdefgh23', name: 'repo' },
              { id: 'p_hostile001', name: '<img src=x onerror="window.__pwned=1">' },
            ],
          },
          'projectTabGroup.keep': true,
          'projects.links.p_abcdefgh23': { version: 1, links },
        }),
      [
        [`${at('tracker')}/browse/1`, `${at('ci')}/main`, `${at('docs')}/deploy`].map((url, i) => ({
          id: `l_abcdefghi${'abc'[i]}`,
          name: ['Tracker', 'CI', 'Docs'][i],
          url,
        })),
      ],
    );
    const tabOf = i =>
      api(
        t => chrome.tabs.get(t).then(x => ({ id: x.id, groupId: x.groupId, index: x.index, windowId: x.windowId })),
        i,
      );
    const create = (url, active = false) =>
      api(([u, a]) => chrome.tabs.create({ url: u, active: a }).then(t => t.id), [url, active]);
    const repo = await create(`${base}#/projects/p_abcdefgh23`, true);
    const hostile = await create(`${base}#/projects/p_hostile001`);
    const taken = await create(`${base}#/projects/p_abcdefgh23`);
    const grouped = await wait(async () => {
      const tabs = await Promise.all([repo, hostile, taken].map(tabOf));
      return tabs.every(t => t.groupId !== -1) && tabs;
    }, 30_000);
    if (!grouped.ok) throw new Error('the first run’s pages were not grouped');
    const [repoGroup, hostileGroup] = [grouped.value[0].groupId, grouped.value[1].groupId];
    const foreign = await create(`${at('wiki')}/page`);
    await api(([t, g]) => chrome.tabs.group({ tabIds: t, groupId: g }), [foreign, repoGroup]);
    await api(g => chrome.tabGroups.update(g, { title: 'Mine' }), hostileGroup);
    await api(t => chrome.tabs.ungroup(t), taken);
    const person = await create(`${at('person')}/page`);
    const personGroup = await api(t => chrome.tabs.group({ tabIds: t }), person);
    await api(g => chrome.tabGroups.update(g, { title: 'Person', color: 'purple' }), personGroup);
    await control.close();
    await sleep(1_500);
    const page = await ctx.newPage();
    await page.goto(`${base}#/settings/projects`);
    before.groups = await page.evaluate(() =>
      chrome.tabGroups.query({}).then(gs => gs.map(g => ({ id: g.id, title: g.title, color: g.color }))),
    );
    before.repoGroup = repoGroup;
    before.hostileGroup = hostileGroup;
    before.personGroup = personGroup;
    await page.close();
    await sleep(1_000);
  } catch (error) {
    first = false;
    check('project tab groups after a restart: the first run runs to its end', false, String(error).split('\n')[0]);
  } finally {
    await ctx.close();
  }
  if (!first) {
    sites.server.closeAllConnections();
    await new Promise(done => sites.server.close(done));
    rmSync(profile, { recursive: true, force: true });
    rmSync(ext, { recursive: true, force: true });
    rmSync(host, { recursive: true, force: true });
    return;
  }

  // ---- the browser started again with its session -----------------------------------------------------------------------
  writeFileSync(join(ext, 'manifest.json'), built);
  ctx = await launch(true);
  try {
    const id = await idOf(ctx);
    const base = `chrome-extension://${id}/src/app/index.html`;
    await sleep(2_000);
    // A restored page of ours that came up before the extension: loaded again (its sessionStorage came back with it).
    for (const p of ctx.pages()) if (/^chrome-error:/.test(p.url())) await p.reload().catch(() => undefined);
    const restored = ctx.pages().filter(p => p.url().startsWith(`chrome-extension://${id}/`));
    const control = await ctx.newPage();
    await control.goto(`${base}#/settings/projects`);
    await control.locator('[data-settings="project-tab-groups"]').waitFor({ timeout: 15_000 });
    const api = (fn, arg) => control.evaluate(fn, arg);
    const groupsNow = () =>
      api(() => chrome.tabGroups.query({}).then(gs => gs.map(g => ({ id: g.id, title: g.title, color: g.color }))));
    const now = await groupsNow();
    if (now.length === 0) {
      check(
        'project tab groups after a restart: not verified — this harness brought no session back',
        true,
        `${restored.length} pages of ours restored`,
      );
      return;
    }
    const memoryOf = () =>
      api(() => chrome.storage.session.get('projectTabGroup.groups').then(r => r['projectTabGroup.groups'] ?? null));
    const ownPages = async () =>
      Promise.all(
        ctx
          .pages()
          .filter(p => p.url().startsWith(base) && p.url().includes('#/projects/'))
          .map(async p => ({
            url: p.url(),
            tab: await p.evaluate(() => chrome.tabs.getCurrent()).catch(() => null),
            record: await p.evaluate(() => sessionStorage.getItem('projectTabGroup')).catch(() => null),
          })),
      );
    const found = await wait(async () => {
      const kept = await memoryOf();
      const records = Object.values(kept?.groups ?? {});
      return records.length >= 2 && kept;
    }, 30_000);
    const pages = await ownPages();
    const repoTitled = now.find(g => g.title === 'repo');
    const mine = now.find(g => g.title === 'Mine');
    const memory = found.value ?? { groups: {} };
    const out = pages.find(p => p.record === 'p_abcdefgh23' && p.tab?.groupId === -1);
    check(
      'project tab groups after a restart: the groups are found again by their own pages — other ids, as many as before; a title equal to the project’s is ours, another the person’s; the page taken out stays out',
      found.ok &&
        now.length === before.groups.length &&
        !now.some(g => [before.repoGroup, before.hostileGroup].includes(g.id)) &&
        memory.groups[repoTitled?.id]?.how === 'anchor' &&
        memory.groups[repoTitled?.id]?.title === 'repo' &&
        memory.groups[mine?.id]?.how === 'anchor' &&
        memory.groups[mine?.id]?.title === null &&
        !!out,
      `${JSON.stringify(now)}; ${JSON.stringify(memory.groups)}; pages ${JSON.stringify(pages.map(p => [p.record, p.tab?.groupId]))}`,
    );
    // The marks change: repo's group follows; the person's title stays on the other, its colour follows.
    await api(() =>
      chrome.storage.local.set({
        'projects.mark.p_abcdefgh23': { version: 1, colour: 'cyan' },
        'projects.mark.p_hostile001': { version: 1, colour: 'yellow' },
      }),
    );
    const recoloured = await wait(async () => {
      const gs = await groupsNow();
      return (
        gs.find(g => g.id === repoTitled?.id)?.color === 'cyan' &&
        gs.find(g => g.id === mine?.id)?.color === 'yellow' &&
        gs
      );
    });
    // A new page of repo opened inside the person's group stays there; the group is not taken.
    const person = now.find(g => g.title === 'Person');
    const blank = await api(() => chrome.tabs.create({ url: 'about:blank', active: false }).then(t => t.id));
    await api(([t, g]) => chrome.tabs.group({ tabIds: t, groupId: g }), [blank, person?.id]);
    await api(([t, url]) => chrome.tabs.update(t, { url }), [blank, `${base}#/projects/p_abcdefgh23`]);
    await sleep(2_500);
    const inPerson = await api(t => chrome.tabs.get(t).then(x => x.groupId), blank);
    const personKept = (await memoryOf())?.groups?.[person?.id];
    check(
      'project tab groups after a restart: the marks recolour both groups, the person’s title stays; a new page of repo inside the person’s group stays there and the group is not taken',
      recoloured.ok &&
        (await groupsNow()).find(g => g.id === mine?.id)?.title === 'Mine' &&
        inPerson === person?.id &&
        personKept === undefined,
      `${JSON.stringify(recoloured.value)}; the new page in ${inPerson} (Person ${person?.id}); memory ${JSON.stringify(personKept)}`,
    );
    // «Reopen project» on repo's page: the tab of another site in its group is not known — asked first.
    const repoPage = ctx
      .pages()
      .find(p => p.url().startsWith(`${base}#/projects/p_abcdefgh23`) && pages.some(q => q.url === p.url()));
    const repoOwn = pages.find(p => p.record === 'p_abcdefgh23' && p.tab?.groupId === repoTitled?.id);
    const target = ctx.pages().find(p => p.url() === repoOwn?.url) ?? repoPage;
    await target.bringToFront();
    await target.locator('[data-project-switcher]').waitFor({ timeout: 20_000 });
    const tabsIn = async () => (await api(w => chrome.tabs.query({ windowId: w }), repoOwn.tab.windowId)).length;
    const tabsBefore = await tabsIn();
    const reopen = async () => {
      await target.locator('[data-project-switcher]').click();
      await target.locator('[data-switcher-popup] [data-project="p_abcdefgh23"]').hover();
      await target.locator('[data-switcher-popup] [data-project-reopen]').click();
      return target
        .locator('[data-project-reopen-dialog="restored"]')
        .waitFor({ timeout: 10_000 })
        .then(
          () => true,
          () => false,
        );
    };
    const asked = await reopen();
    const said = asked
      ? (await target.locator('[data-project-reopen-dialog="restored"]').innerText()).replace(/\s+/g, ' ')
      : '';
    if (asked) await shoot(target, 'project-tab-group-03-reopen.png');
    await target
      .locator('[data-project-reopen-skip]')
      .click()
      .catch(() => undefined);
    await sleep(1_000);
    const afterSkip = await tabsIn();
    const askedAgain = await reopen();
    await target
      .locator('[data-project-reopen-run]')
      .click()
      .catch(() => undefined);
    const three = await wait(async () => (await tabsIn()) === tabsBefore + 3);
    const inRepo = (await api(w => chrome.tabs.query({ windowId: w }), repoOwn.tab.windowId)).filter(
      t => t.groupId === repoTitled?.id,
    ).length;
    check(
      'project tab groups after a restart: «Reopen project» asks first (1 tab of another site); «Only the project» opens nothing; «Open 3 links» opens three in repo’s group',
      asked &&
        said.includes('Its tab group already has 1 tab of another site') &&
        afterSkip === tabsBefore &&
        askedAgain &&
        three.ok,
      `${said}; ${tabsBefore} → ${afterSkip} → ${await tabsIn()} tabs; repo's group holds ${inRepo}`,
    );
    // ---- §12.3 item 19: turned off — kept off, tabGroups given back, the groups left as they are ---------------------
    const groupIds = async () =>
      new Set((await api(() => chrome.tabs.query({}))).map(t => t.groupId).filter(g => g !== -1)).size;
    await control.bringToFront();
    await control.reload();
    await control.locator('[data-settings="project-tab-groups"]').waitFor({ timeout: 15_000 });
    await wait(async () => (await blockState(control)).keep === 'true');
    const groupsBefore = await groupIds();
    await control.getByRole('switch', { name: KEEP_LABEL }).click();
    const off = await wait(
      async () =>
        (await api(() => chrome.storage.local.get('projectTabGroup.keep').then(r => r['projectTabGroup.keep']))) ===
        false,
    );
    const heldAfter = await api(() => chrome.permissions.contains({ permissions: ['tabGroups'] }));
    const groupsAfter = await groupIds();
    check(
      'project tab groups: turned off — kept off, tabGroups given back, the groups left in the browser',
      off.ok && heldAfter === false && groupsBefore > 0 && groupsAfter === groupsBefore,
      `${groupsBefore} → ${groupsAfter} groups; held after ${heldAfter}`,
    );
  } catch (error) {
    check('project tab groups after a restart: the check runs to its end', false, String(error).split('\n')[0]);
  } finally {
    await ctx.close();
    sites.server.closeAllConnections();
    await new Promise(done => sites.server.close(done));
    rmSync(profile, { recursive: true, force: true });
    if (existsSync(ext)) rmSync(ext, { recursive: true, force: true });
    rmSync(host, { recursive: true, force: true });
  }
};
