// A project's settings (project-settings §12.3), in the built extension, run by scripts/e2e-projects.mjs after the step
// of a project's parts: Settings → «Project defaults» (after «Open tabs», the built-in values, the line under «Keep
// each project’s tabs…»); a project's own settings from its menu «⋯» → «Project settings…» — Reopen of the project
// only, its links at the end of the strip, «Use the section’s settings»; «Own window» from the section and a project's
// «Off»; the threshold of «Open all» from Settings, «Never ask», «Reset to defaults»; two projects merged — the
// survivor's word, the other's where it says nothing, «Undo»; the line on the parts page and «Change…»; a folder's own
// memory — a copy of the shared one, the shared one kept, «Forget…» with «Undo», the folder taken away with its own
// copy. Everything of Chrome is read through the API from a page of ours. The waits are polls with a limit only against
// a hang.
//
// The network is the step's own: the invented sites are `*.settings.localhost`, served by a server of the step's on the
// loopback; any other http(s) request is said. Screenshots: project-settings-*.png.

/* global document, chrome, location */

import { createServer } from 'node:http';
import { createProjectEntity } from './projectEntity.mjs';

const REPO = 'p_abcdefgh23';
const ENTITIES = 'projects.entities';
const DEFAULTS = 'projects.defaults';
const INVENTED = /(^|\.)settings\.localhost$/;

/** The check of this step that also runs alone (PROJECTS_ALONE): it runs the whole step from the short way. */
export const PROJECT_SETTINGS_ALONE =
  'project settings: Settings shows «Project defaults» after «Open tabs» with the built-in values';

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

const local = (page, key) => page.evaluate(k => chrome.storage.local.get(k).then(r => r[k] ?? null), key);
const keysOf = page => page.evaluate(() => chrome.storage.local.get(null).then(r => Object.keys(r)));
const hashOf = page => page.evaluate(() => location.hash);
const yesNo = [() => true, () => false];
/** Two records the same, whatever the order of their keys (chrome.storage gives them back sorted). */
const same = (a, b) => {
  const sorted = value =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map(k => [k, sorted(value[k])]),
        )
      : value;
  return JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
};

export const runProjectSettings = async options => {
  const { ctx, page, check, waitState, open } = options;
  const sites = await inventedSites();
  const elsewhere = [];
  const heard = request => {
    const url = request.url();
    if (/^https?:/.test(url) && !INVENTED.test(new URL(url).hostname)) elsewhere.push(url);
  };
  ctx.on('request', heard);
  const made = { projects: [], windows: [] };
  try {
    await settingsChecks({ ...options, sites, elsewhere, made });
  } catch (error) {
    // A step that stops here would stop every step after it: said as a failed check, and the page put back.
    check(
      'project settings: the step runs to its end',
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
  for (let n = 0; n < 2; n++) await next.keyboard.press('Escape').catch(() => undefined);
  // As the steps after this one found the extension: none of this step's projects, settings or windows; repo holding
  // only its own folder.
  await next
    .evaluate(
      async ([entities, defaults, ids, windows, repo]) => {
        for (const id of windows) await chrome.windows.remove(id).catch(() => undefined);
        const kept = (await chrome.storage.local.get(entities))[entities];
        if (kept?.projects)
          await chrome.storage.local.set({
            [entities]: { ...kept, projects: kept.projects.filter(p => !ids.includes(p.id)) },
          });
        const all = Object.keys(await chrome.storage.local.get(null));
        await chrome.storage.local.remove([
          defaults,
          ...all.filter(k => k.startsWith('projects.settings.')),
          ...all.filter(k => ids.some(id => k.endsWith(`.${id}`) || k.includes(`${id}~`))),
          ...all.filter(k => k.includes(`~${repo}`)),
        ]);
      },
      [ENTITIES, DEFAULTS, made.projects, made.windows, REPO],
    )
    .catch(() => undefined);
  await next.evaluate(() => (location.hash = '#/projects'));
  await next.locator('.kit-projects').waitFor({ timeout: 15_000 });
  await waitState(next, 'ready', 40_000).catch(error =>
    check('project settings: the page handed back is connected again', false, String(error).split('\n')[0]),
  );
  return next;
};

const settingsChecks = async ({ page, check, shoot, sleep, waitState, sites, elsewhere, made }) => {
  const wait = (probe, limit) => until(sleep, probe, limit);
  const at = name => `http://${name}.settings.localhost:${sites.port}/`;
  const go = async hash => {
    await page.evaluate(h => (location.hash = h), hash);
    await page.locator('.kit-section, .kit-projects').first().waitFor({ timeout: 15_000 });
  };
  const keysBefore = new Set(await keysOf(page));
  const tries = [];
  /** The project's menu «⋯» and one of its items, until what it opens is there (asked again after a blur). */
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
  const popover = page.locator('[data-project-settings]');
  const openSettings = async () => {
    if (await popover.isVisible()) return;
    await menuItem('project-settings', '[data-project-settings]');
  };
  const closeSettings = async () => {
    if (!(await popover.isVisible())) return;
    await page.keyboard.press('Escape');
    await popover.waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => undefined);
  };
  /** A setting's select in the popover (or Settings' block), one of its items chosen by its words. */
  const choose = async (scope, words) => {
    await scope.locator('[role="combobox"]').first().click();
    await page.getByRole('option', { name: words, exact: true }).click();
  };
  const row = name => popover.locator(`[data-project-setting="${name}"]`);
  const own = id => local(page, `projects.settings.${id}`);
  const tabsHere = () =>
    page.evaluate(async () => {
      const me = await chrome.tabs.getCurrent();
      const tabs = await chrome.tabs.query({ windowId: me.windowId });
      return { me: { id: me.id, index: me.index, windowId: me.windowId }, count: tabs.length, last: tabs.length - 1 };
    });
  /** Every tab's id now (no permission: ids only). */
  const tabIds = () => page.evaluate(() => chrome.tabs.query({}).then(tabs => tabs.map(t => t.id)));
  /** The tabs opened since `before` closed (the step's sites: their addresses are not read). */
  const closeSince = before =>
    page.evaluate(async known => {
      const ids = (await chrome.tabs.query({})).map(t => t.id).filter(id => !known.includes(id));
      if (ids.length > 0) await chrome.tabs.remove(ids);
      return ids.length;
    }, before);
  const link = (id, name, url) => ({ id, name, url });

  // ---- 1. Settings: the block after «Open tabs», the built-in values, the line under «Keep each project’s tabs…» ----
  await page.bringToFront();
  await go('#/settings/projects');
  const block = page.locator('[data-settings="project-defaults"]');
  await block.waitFor({ timeout: 15_000 });
  const placed = await page.evaluate(() => {
    const tabs = document.querySelector('[data-settings="project-open-tabs"]');
    const mine = document.querySelector('[data-settings="project-defaults"]');
    return !!tabs && !!mine && !!(tabs.compareDocumentPosition(mine) & 4);
  });
  const values = await block.evaluate(b =>
    Object.fromEntries(
      [...b.querySelectorAll('[data-setting]')].map(r => [
        r.getAttribute('data-setting'),
        r.querySelector('[data-setting-value]')?.getAttribute('data-setting-value') ??
          r.querySelector('[role="switch"]')?.getAttribute('aria-checked') ??
          null,
      ]),
    ),
  );
  const override = await page
    .locator('[data-setting="project-tab-group"] [data-project-defaults-override]')
    .textContent()
    .catch(() => null);
  for (const mode of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: mode });
    await sleep(200);
    await block.scrollIntoViewIfNeeded();
    await shoot(page, `project-settings-01-defaults-${mode}.png`);
  }
  await page.emulateMedia({ colorScheme: 'light' });
  check(
    PROJECT_SETTINGS_ALONE,
    placed &&
      values['project-reopen'] === 'all' &&
      values['project-link-place'] === 'beside' &&
      values['project-own-window'] === 'false' &&
      values['project-folder-memory'] === 'shared' &&
      values['project-ask-at'] === '15' &&
      // Two views since project-folders-tree: «Folders» shows, the built-in «All folders in one tree».
      values['project-folder-view'] === 'tree' &&
      override === 'A project can say otherwise in its own settings.' &&
      (await local(page, DEFAULTS)) === null,
    `after Open tabs ${placed}; ${JSON.stringify(values)}; «${override}»`,
  );

  // ---- 2. «Docs»: «⋯» → «Project settings…», every choice «Default (…)» with the section's value --------------------
  await go('#/projects');
  await waitState(page, 'ready', 20_000);
  const docs = await createProjectEntity(page, 'Docs');
  made.projects.push(docs);
  const three = [
    link('l_aaaaaaaaaa', 'One', at('one')),
    link('l_bbbbbbbbbb', 'Two', at('two')),
    link('l_cccccccccc', 'Three', at('three')),
  ];
  await page.evaluate(
    ([id, links]) => chrome.storage.local.set({ [`projects.links.${id}`]: { version: 1, links } }),
    [docs, three],
  );
  await go(`#/projects/${docs}`);
  await page.locator('[data-project-parts]').waitFor({ timeout: 10_000 });
  await openSettings();
  const defaults = await popover.evaluate(p => ({
    pressed: [...p.querySelectorAll('[data-project-setting] [data-state="on"]')].map(e =>
      e.getAttribute('data-choice'),
    ),
    selects: [...p.querySelectorAll('[data-project-setting-value]')].map(e =>
      e.getAttribute('data-project-setting-value'),
    ),
    words: [...p.querySelectorAll('[data-choice="default"]')].map(e => e.textContent),
    folders: !!p.querySelector('[data-project-setting="folderView"]'),
    memory: !!p.querySelector('[data-project-setting="folderMemory"]'),
  }));
  await shoot(page, 'project-settings-02-popover.png');
  check(
    'project settings: «⋯» → «Project settings…» opens the popover on the bar; every choice is «Default (…)» with the section’s value, «Folders» shown (two views), «Folder memory» not for a project without a folder',
    defaults.pressed.every(c => c === 'default') &&
      defaults.pressed.length === 3 &&
      defaults.selects.every(v => v === 'default') &&
      defaults.words.every(w => w === 'Default (off)') &&
      defaults.folders &&
      !defaults.memory,
    `${JSON.stringify(defaults)}; menus ${tries.join(',')}`,
  );

  // ---- 3. Reopen — the project only: no new tab; «Default» — the key gone, the three links open ---------------------
  await choose(row('reopen'), 'The project only');
  const pageOnly = await wait(async () => (await own(docs))?.reopen === 'page' && (await own(docs)));
  await closeSettings();
  const before3 = (await tabsHere()).count;
  const ids3 = await tabIds();
  await page.locator('[data-project-parts-reopen]').click();
  await sleep(1_500);
  const after3 = (await tabsHere()).count;
  await openSettings();
  await choose(row('reopen'), 'Default (the project and its links)');
  const gone3 = await wait(async () => (await own(docs)) === null);
  await closeSettings();
  await page.locator('[data-project-parts-reopen]').click();
  const opened3 = await wait(async () => (await tabsHere()).count === before3 + 3);
  await closeSince(ids3);
  check(
    "project settings: «Reopen opens» → «The project only» — `{ version: 1, reopen: 'page' }`, Reopen opens no tab; «Default» — the key gone, Reopen opens the three links",
    pageOnly.ok && same(pageOnly.value, { version: 1, reopen: 'page' }) && after3 === before3 && gone3.ok && opened3.ok,
    `${JSON.stringify(pageOnly.value)}; tabs ${before3} → ${after3}, then +3 ${opened3.ok}`,
  );

  // ---- 4. Links at the end of the strip: the last tab, its opener the project's tab; the section's again -----------
  const ids4 = await tabIds();
  // A tab after the project's: «next to the page» and «at the end» are two places.
  await page.evaluate(() => chrome.tabs.create({ url: 'about:blank', active: false }));
  await openSettings();
  await choose(row('linkPlace'), 'At the end of the tab strip');
  await wait(async () => (await own(docs))?.linkPlace === 'end');
  await closeSettings();
  const here4 = await tabsHere();
  const before4 = await tabIds();
  await page
    .locator('li[data-project-link]')
    .filter({ has: page.locator('.kit-projects-item-name', { hasText: 'One' }) })
    .locator('.kit-projects-project-links-row')
    .click();
  const placed4 = await wait(() =>
    page.evaluate(
      async ([known, windowId]) => {
        const tabs = await chrome.tabs.query({ windowId });
        const found = tabs.find(t => !known.includes(t.id));
        return found && { index: found.index, last: tabs.length - 1, opener: found.openerTabId };
      },
      [before4, here4.me.windowId],
    ),
  );
  await page.bringToFront();
  await closeSince(ids4);
  await openSettings();
  await popover.locator('[data-project-settings-reset]').click();
  const reset4 = await wait(async () => (await own(docs)) === null);
  await closeSettings();
  check(
    'project settings: «Links open» → «At the end of the tab strip» — the link’s tab is the last of the window, its opener the project’s tab; «Use the section’s settings» — no key',
    placed4.ok && placed4.value.index === placed4.value.last && placed4.value.opener === here4.me.id && reset4.ok,
    `${JSON.stringify(placed4.value)}; the page's tab ${here4.me.id}`,
  );

  // ---- 5. Own window: the section's switch; repo's switcher → Docs in a new window, again — that window; Docs «Off» ----
  await go('#/settings/projects');
  await page.getByRole('switch', { name: 'Open each project in a window of its own' }).click();
  const section5 = await wait(async () => (await local(page, DEFAULTS))?.ownWindow === true);
  const windows = () =>
    page.evaluate(() => chrome.windows.getAll({ windowTypes: ['normal'] }).then(w => w.map(x => x.id)));
  await go(`#/projects/${REPO}`);
  await waitState(page, 'ready', 20_000);
  const choose5 = async () => {
    await page.bringToFront();
    await page.locator('[data-project-switcher]').click();
    const popup = page.locator('[data-switcher-popup]');
    await popup.waitFor({ timeout: 5_000 });
    await popup.locator(`[data-project="${docs}"]`).click();
  };
  const before5 = await windows();
  await choose5();
  const newWindow = await wait(async () => {
    const now = await windows();
    return now.length === before5.length + 1 && now.find(id => !before5.includes(id));
  });
  if (newWindow.value) made.windows.push(newWindow.value);
  const docsThere = await wait(() =>
    page.evaluate(
      async ([windowId, id]) => {
        const contexts = await chrome.runtime.getContexts({ contextTypes: ['TAB'] });
        return contexts.some(c => c.windowId === windowId && (c.documentUrl ?? '').includes(`#/projects/${id}`));
      },
      [newWindow.value, docs],
    ),
  );
  const stayed5 = (await hashOf(page)).startsWith(`#/projects/${REPO}`);
  await choose5();
  await sleep(1_000);
  const again5 = await windows();
  const focused5 = await page.evaluate(() => chrome.windows.getLastFocused().then(w => w.id));
  // Docs says «Off» of its own: chosen plainly, it opens in this tab.
  await page.evaluate(
    id => chrome.storage.local.set({ [`projects.settings.${id}`]: { version: 1, ownWindow: 'off' } }),
    docs,
  );
  await choose5();
  const inTab5 = await wait(async () => (await hashOf(page)).startsWith(`#/projects/${docs}`));
  check(
    'project settings: «Open each project in a window of its own» — from repo’s switcher Docs opens in a new window (repo’s tab stays); chosen again — that window, no new one; Docs «Off» — in this tab',
    section5.ok &&
      newWindow.ok &&
      docsThere.ok &&
      stayed5 &&
      again5.length === before5.length + 1 &&
      focused5 === newWindow.value &&
      inTab5.ok,
    `windows ${before5.length} → ${again5.length}; the new one ${newWindow.value}, focused ${focused5}; repo's tab stayed ${stayed5}; in this tab ${inTab5.ok}`,
  );
  for (const id of made.windows.splice(0))
    await page.evaluate(w => chrome.windows.remove(w), id).catch(() => undefined);
  await page.bringToFront();
  await page.evaluate(id => chrome.storage.local.remove(`projects.settings.${id}`), docs);

  // ---- 6. The threshold: 5 — «Open all» of six asks; «Never ask» — no question; «Reset to defaults» — 15 ------------
  const six = [
    ...three,
    link('l_dddddddddd', 'Four', at('four')),
    link('l_eeeeeeeeee', 'Five', at('five')),
    link('l_ffffffffff', 'Six', at('six')),
  ];
  await page.evaluate(
    ([id, links]) => chrome.storage.local.set({ [`projects.links.${id}`]: { version: 1, links } }),
    [docs, six],
  );
  await go('#/settings/projects');
  await choose(page.locator('[data-setting="project-ask-at"]'), '5');
  const five6 = await wait(async () => (await local(page, DEFAULTS))?.askAt === 5);
  await go(`#/projects/${docs}`);
  await page.locator('[data-project-parts]').waitFor({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Open all', exact: true }).click();
  const asked6 = await page
    .getByRole('dialog', { name: 'Open 6 tabs?' })
    .waitFor({ timeout: 5_000 })
    .then(...yesNo);
  await page.keyboard.press('Escape');
  await go('#/settings/projects');
  await choose(page.locator('[data-setting="project-ask-at"]'), 'Never ask');
  const never6 = await wait(async () => (await local(page, DEFAULTS))?.askAt === 0);
  await go(`#/projects/${docs}`);
  await page.locator('[data-project-parts]').waitFor({ timeout: 10_000 });
  const before6 = (await tabsHere()).count;
  const ids6 = await tabIds();
  await page.getByRole('button', { name: 'Open all', exact: true }).click();
  const opened6 = await wait(async () => (await tabsHere()).count === before6 + 6);
  const noQuestion6 = (await page.getByRole('dialog', { name: 'Open 6 tabs?' }).count()) === 0;
  await closeSince(ids6);
  await go('#/settings/projects');
  await page.locator('[data-project-defaults-reset]').click();
  const reset6 = await wait(async () => (await local(page, DEFAULTS)) === null);
  const back6 = await page
    .locator('[data-setting="project-ask-at"] [data-setting-value]')
    .getAttribute('data-setting-value');
  check(
    'project settings: «Ask before opening this many tabs at once» → 5 — «Open all» of six asks; «Never ask» — six open with no question; «Reset to defaults» — `projects.defaults` gone, 15 again',
    five6.ok && asked6 && never6.ok && opened6.ok && noQuestion6 && reset6.ok && back6 === '15',
    `asked ${asked6}; opened ${opened6.ok}, no question ${noQuestion6}; back to ${back6}`,
  );

  // ---- 7. Merge: Docs 2 `{ linkPlace: 'end', ownWindow: 'on' }` into Docs `{ reopen: 'page' }`; the line; «Undo» ----
  const docs2 = await createProjectEntity(page, 'Docs 2');
  made.projects.push(docs2);
  await page.evaluate(
    ([a, b]) =>
      chrome.storage.local.set({
        [`projects.settings.${a}`]: { version: 1, reopen: 'page' },
        [`projects.settings.${b}`]: { version: 1, linkPlace: 'end', ownWindow: 'on' },
      }),
    [docs, docs2],
  );
  await go(`#/projects/${docs}`);
  await page
    .waitForFunction(() => document.querySelector('[data-project-switcher]')?.textContent?.trim() === 'Docs', null, {
      timeout: 10_000,
    })
    .catch(() => undefined);
  const merge = page.locator('[data-project-merge]');
  await menuItem('merge', '[data-project-merge]');
  await merge.locator(`[data-project="${docs2}"]`).click({ timeout: 10_000 });
  await wait(async () => (await merge.locator('[data-merge-lines] li').count()) > 0);
  const lines7 = await merge.locator('[data-merge-lines] li').allInnerTexts();
  await merge.locator('[data-merge-run]').click();
  const merged7 = await wait(async () => (await own(docs2)) === null && (await own(docs))?.linkPlace === 'end');
  const record7 = await own(docs);
  await page.locator('[data-project-parts-undo]').click();
  const undone7 = await wait(
    async () =>
      same(await own(docs), { version: 1, reopen: 'page' }) &&
      same(await own(docs2), { version: 1, linkPlace: 'end', ownWindow: 'on' }),
  );
  check(
    'project settings: Docs 2 merged into Docs — Docs’ word stays and what it does not set comes from Docs 2; the dialog says so; Docs 2’s key gone; «Undo» — both records as they were',
    merged7.ok &&
      record7?.reopen === 'page' &&
      record7?.linkPlace === 'end' &&
      record7?.ownWindow === 'on' &&
      lines7.some(l => l === 'Settings stay Docs’s; what it does not set comes from Docs 2.') &&
      undone7.ok,
    `${lines7.join(' / ')}; ${JSON.stringify(record7)}; undone ${undone7.ok}; menus ${tries.join(',')}`,
  );

  // ---- 8. The line on the parts page; «Change…» opens the popover ---------------------------------------------------
  await go(`#/projects/${docs}`);
  const note8 = await wait(() => page.locator('[data-project-settings-note]').textContent({ timeout: 2_000 }));
  await shoot(page, 'project-settings-03-note.png');
  await page.locator('[data-project-settings-change]').click();
  const changed8 = await popover.waitFor({ timeout: 5_000 }).then(...yesNo);
  await closeSettings();
  check(
    'project settings: Docs with settings of its own — «Own settings: Reopen opens the project only.» on its parts page; «Change…» opens the popover',
    note8.value === 'Own settings: Reopen opens the project only.Change…' && changed8,
    `«${note8.value}»; opened ${changed8}`,
  );

  // ---- 8а. A folder's own memory: Work with repo's folder; own — a copy; Forget, Undo; the folder taken away ----------
  await go(`#/projects/${REPO}`);
  await waitState(page, 'ready', 20_000);
  const tree = page.getByRole('tree', { name: 'Files' });
  await tree.locator('[data-path="crlf.txt"]').click({ timeout: 15_000 });
  await wait(async () => (await hashOf(page)).includes('crlf.txt'));
  await go('#/projects');
  const sharedKept = await wait(async () => (await local(page, `projects.state.${REPO}`)) !== null);
  const work = await createProjectEntity(page, 'Work');
  made.projects.push(work);
  await menuItem('add-folder', '[data-project-folder-dialog]');
  const dialog = page.locator('[data-project-folder-dialog]');
  // repo keeps its folder: «Also remove the project repo …», if offered, cleared (offered or not — once read).
  await page.locator('[data-project-folder-dialog][data-holders-read]').waitFor({ timeout: 10_000 });
  const absorb = dialog.locator(`[data-dialog-folder="${REPO}"] [data-absorb] [role="checkbox"][data-state="checked"]`);
  if (await absorb.count()) await absorb.click();
  await dialog.locator(`[data-add-folder="${REPO}"]`).click({ timeout: 10_000 });
  const added = await wait(async () =>
    ((await local(page, ENTITIES))?.projects ?? []).find(p => p.id === work)?.folders?.some(f => f.id === REPO),
  );
  if (!added.ok) throw new Error(`repo's folder not added to Work: ${JSON.stringify(await local(page, ENTITIES))}`);
  // Work's page is the folder's now (its bar names the folder's path): its settings have «Folder memory».
  await page.locator('.kit-projects-bar-path').first().waitFor({ timeout: 15_000 });
  await openSettings();
  if (
    !(await row('folderMemory')
      .waitFor({ timeout: 5_000 })
      .then(...yesNo))
  ) {
    const rows = await popover.evaluate(p =>
      [...p.querySelectorAll('[data-project-setting]')].map(r => r.getAttribute('data-project-setting')),
    );
    throw new Error(
      `no Folder memory in Work's settings: rows ${rows.join(',')}; ${await hashOf(page)}; ${JSON.stringify(((await local(page, ENTITIES))?.projects ?? []).find(p => p.id === work))}`,
    );
  }
  await choose(row('folderMemory'), 'This project’s own');
  const ownKey = `projects.state.${work}~${REPO}`;
  const copied = await wait(
    async () => (await local(page, ownKey)) !== null && (await own(work))?.folderMemory === 'own',
  );
  const copy = await local(page, ownKey);
  const shared = await local(page, `projects.state.${REPO}`);
  await choose(row('folderMemory'), 'Shared with other projects');
  const sharedAgain = await wait(async () => (await own(work))?.folderMemory === 'shared');
  const keptOwn = (await local(page, ownKey)) !== null;
  const forget = popover.locator(`[data-project-settings-forget="${REPO}"]`);
  const forgetShown = await forget.waitFor({ timeout: 5_000 }).then(...yesNo);
  if (forgetShown) await forget.click();
  const forgotten = await wait(async () => (await keysOf(page)).every(k => !k.includes(`${work}~`)));
  await closeSettings();
  await page
    .locator('[data-project-settings-undo]')
    .click({ timeout: 5_000 })
    .catch(() => undefined);
  const back = await wait(async () => (await local(page, ownKey)) !== null);
  // Taken away from Work: its own copy goes with the folder; the shared memory stays.
  await menuItem('remove-folder', '[data-project-parts-note="removed-folder"]').catch(() => undefined);
  const removed = await wait(async () => (await keysOf(page)).every(k => !k.includes(`${work}~${REPO}`)));
  const sharedStays = (await local(page, `projects.state.${REPO}`)) !== null;
  check(
    'project settings: «Folder memory» → «This project’s own» — Work’s own copy of repo’s folder memory is the shared one; «Shared» keeps the copy; «Forget …» takes it, «Undo» brings it back; the folder taken from Work takes it, the shared memory stays',
    sharedKept.ok &&
      added.ok &&
      copied.ok &&
      same(copy, shared) &&
      sharedAgain.ok &&
      keptOwn &&
      forgetShown &&
      forgotten.ok &&
      back.ok &&
      removed.ok &&
      sharedStays,
    `added ${added.ok}; copied ${copied.ok} (${JSON.stringify(copy)?.slice(0, 80)}); shared again ${sharedAgain.ok}, kept ${keptOwn}; forget ${forgetShown} → ${forgotten.ok}, back ${back.ok}; removed ${removed.ok}; menus ${tries.join(',')}`,
  );

  // ---- 13. The new keys; no request but the step's own sites --------------------------------------------------------
  const after = await keysOf(page);
  const added13 = after.filter(k => !keysBefore.has(k));
  const ours =
    /^(projects\.(settings|links|mark|shownFolder|state|tiles|lastSeen)\.|projects\.(defaults|entities|recent)$|terminalLayouts\.|theme$)/;
  check(
    'project settings: the new keys of chrome.storage.local are the projects’ records only; no request left for anywhere but the step’s own sites',
    added13.every(k => ours.test(k)) && elsewhere.length === 0,
    `new keys ${added13.join(', ')}; elsewhere ${elsewhere.slice(0, 3).join(', ')}`,
  );
};
