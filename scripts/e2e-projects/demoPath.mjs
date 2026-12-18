// The demo's projects as projects like any (demo-projects, D100), with no companion: run by
// scripts/e2e-projects-demo.mjs on the checks' build (edition:fixedPro, projects:withDemo).
//
//   runDemoProjectsPath   in the shared browser: the examples in the registry by their ids (the same over a reload),
//                         a mark chosen and kept (the tab's title and icon), links kept over a reload, the recent list
//                         and the switcher, the palette, the memory of the open file over a reload, «Remove…» with its
//                         box cleared and «Undo», with the box ticked (gone until a reload); nothing asked of anything but
//                         the step's own sites.
//   runDemoProjectsReset  the step's last action: «Reset the examples» — the examples' records go, the person's project
//                         stays, the examples are back as the first time; the steps after it find a fresh demo.
//   runDemoProjectsOwn    a browser of its own, no companion registered (the demo shows): `tabGroups` held from the
//                         install, groups on — an example's page and its link in a group named after it, in its mark's
//                         colour; saving turned on in Settings — the toolbar menu offers the example, adds the tab to its
//                         group and saves it to its links.
//
// Sites only from the step's own server on the loopback (`*.demo.localhost`). Screenshots: projects-demo-path-*.png.

/* global document, location, chrome -- page.evaluate callbacks run in the pages */

import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { projectTabGroupMenuOn } from './projectTabGroup.mjs';

const LEDGER = 'p_demo0ledgr';
const TIDES = 'p_demo0tides';
const DEMO_IDS = ['p_demo0ledgr', 'p_demo0settl', 'p_demo0tides', 'p_demo0garden', 'p_demo0notes'];
const ENTITIES = 'projects.entities';
const RECENT = 'projects.recent';
const KEEP = 'projectTabGroup.keep';
const SAVE_LABEL = 'Save the tab you are on to a project from the toolbar menu';
const INVENTED = /(^|\.)demo\.localhost$/;
const TITLE = 'API-142 · Tracker';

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

/** The invented sites' server, on the loopback at a port the system gives: every request answered, kept. */
const inventedSites = () =>
  new Promise(resolve => {
    const asked = [];
    const server = createServer((request, response) => {
      asked.push({ host: request.headers.host, path: request.url });
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      response.end(`<!doctype html><title>${TITLE}</title><p>the tracker`);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, asked, port: server.address().port }));
  });

const closeSites = async sites => {
  sites.server.closeAllConnections();
  await new Promise(done => sites.server.close(done));
};

const storageOf = (page, keys) => page.evaluate(k => chrome.storage.local.get(k), keys);
const registryOf = page =>
  page.evaluate(
    async key =>
      ((await chrome.storage.local.get(key))[key]?.projects ?? []).map(p => ({
        id: p.id,
        created: p.created,
        folders: p.folders.map(f => f.id),
      })),
    ENTITIES,
  );
const demoKeys = page =>
  page.evaluate(async () =>
    Object.keys(await chrome.storage.local.get(null)).filter(
      k => /^projects\.(mark|links|state|tiles|lastSeen)\.p_demo0/.test(k) || k.startsWith('terminalLayouts.p_demo0'),
    ),
  );
const recentOf = page =>
  page.evaluate(async key => ((await chrome.storage.local.get(key))[key]?.projects ?? []).map(p => p.id), RECENT);

export const runDemoProjectsPath = async ({ ctx, page, base, check, shoot, sleep }) => {
  const wait = (probe, limit) => until(sleep, probe, limit);
  const go = async hash => {
    await page.goto(`${base}${hash}`);
    await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
  };
  const sites = await inventedSites();
  const at = name => `http://${name}.demo.localhost:${sites.port}`;
  const elsewhere = [];
  const heard = request => {
    const url = request.url();
    if (/^https?:/.test(url) && !INVENTED.test(new URL(url).hostname)) elsewhere.push(url);
  };
  ctx.on('request', heard);
  const opened = [];
  try {
    // ---- 1. the examples are the registry's, by their ids, the same over a reload ------------------------------------
    await go('#/projects');
    const first = await wait(async () => {
      const list = await registryOf(page);
      return DEMO_IDS.every(id => list.find(p => p.id === id)?.folders.join() === id) && list;
    });
    await page.reload();
    await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
    const again = await registryOf(page);
    const same = DEMO_IDS.every(
      id => again.find(p => p.id === id)?.created === first.value?.find(p => p.id === id)?.created,
    );
    check(
      'projects (demo path): the example projects are the registry’s, each holding its folder by the same id; a reload keeps them as they were',
      first.ok && same,
      JSON.stringify(again.filter(p => p.id.startsWith('p_demo0')).map(p => p.id)),
    );

    // ---- 2. a mark chosen and kept: the tab says the example with the mark's icon ------------------------------------
    await go(`#/projects/${LEDGER}`);
    await page.locator('button[data-project-mark]').click();
    await page.getByRole('radio', { name: 'Green' }).click();
    await page.keyboard.press('Escape');
    const marked = await wait(
      async () => (await storageOf(page, `projects.mark.${LEDGER}`))[`projects.mark.${LEDGER}`]?.colour === 'green',
    );
    const tabLook = () =>
      page.evaluate(() => ({
        title: document.title,
        icon: document.head.querySelector('link[rel="icon"][data-tab-icon]')?.getAttribute('href') ?? null,
      }));
    const tab = await wait(async () => {
      const look = await tabLook();
      return look.title.startsWith('ledger-api — ') && look.icon === '/project-marks/green/004c.svg' && look;
    });
    await shoot(page, 'projects-demo-path-01-mark.png');
    await page.reload();
    const tabAfter = await wait(async () => {
      const look = await tabLook();
      return look.icon === '/project-marks/green/004c.svg' && look;
    });
    check(
      'projects (demo path): an example’s mark is chosen on its bar and kept — its tab says «ledger-api» with the mark’s icon, over a reload too',
      marked.ok && tab.ok && tabAfter.ok,
      JSON.stringify(tabAfter.value ?? tab.value),
    );

    // ---- 3. links kept over a reload ------------------------------------------------------------------------------------
    const tracker = `${at('tracker')}/browse/API-142`;
    await page.locator('[data-project-links]').click();
    const popup = page.locator('[data-project-links-popup]');
    const address = popup.locator('[data-project-links-form="add"]').getByLabel('Address', { exact: true });
    await address.fill(tracker);
    await address.press('Enter');
    await popup.locator('li[data-project-link]').first().waitFor({ timeout: 10_000 });
    const kept = await popup.locator('[data-project-links-kept]').innerText();
    await shoot(page, 'projects-demo-path-02-links-kept.png');
    await page.keyboard.press('Escape');
    await page.reload();
    await page.locator('[data-project-links]').click();
    const after = await wait(async () => (await popup.locator('li[data-project-link]').count()) === 1);
    await page.keyboard.press('Escape');
    const stored = (await storageOf(page, `projects.links.${LEDGER}`))[`projects.links.${LEDGER}`]?.links ?? [];
    check(
      'projects (demo path): an example’s link is kept in chrome.storage.local as any project’s, says so, and is there after a reload',
      kept.startsWith('Kept in this browser only.') && after.ok && stored.map(l => l.url).join() === tracker,
      `${kept}; ${JSON.stringify(stored.map(l => l.url))}`,
    );

    // ---- 4. the recent list, the switcher, the palette -------------------------------------------------------------------
    await go(`#/projects/${TIDES}`);
    await go(`#/projects/${LEDGER}`);
    const recent = await wait(async () => {
      const ids = await recentOf(page);
      return ids[0] === LEDGER && ids[1] === TIDES && ids;
    });
    await page.locator('[data-project-switcher]').click();
    const switcher = page.locator('[data-switcher-popup]');
    await switcher.waitFor({ timeout: 10_000 });
    const rows = await switcher.locator('[data-project]').evaluateAll(list =>
      list.map(r => ({
        id: r.getAttribute('data-project'),
        place: r.querySelector('.kit-projects-switcher-path')?.textContent ?? null,
      })),
    );
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Find a tool or section/ }).click();
    const palette = page
      .getByRole('dialog')
      .filter({ has: page.getByRole('combobox', { name: 'Find a tool or section' }) });
    await palette.getByRole('combobox').fill('tide-tracker');
    const found = await wait(async () =>
      (await palette.getByRole('option').allTextContents()).some(t => t.includes('Project: tide-tracker')),
    );
    await page.keyboard.press('Escape');
    check(
      'projects (demo path): opened examples go first in the recent list; the switcher lists them first with their paths; the palette finds one',
      recent.ok &&
        rows[0]?.id === LEDGER &&
        rows[1]?.id === TIDES &&
        rows[1]?.place === '~/self/tide-tracker' &&
        found.ok,
      `${JSON.stringify(recent.value)}; ${JSON.stringify(rows.slice(0, 3))}; palette ${found.ok}`,
    );

    // ---- 5. what the example's page kept: the open file, over a reload --------------------------------------------------
    await go(`#/projects/${LEDGER}/${encodeURIComponent('src/server.ts')}`);
    await page.locator('iframe.kit-projects-frame[data-ready]').waitFor({ timeout: 45_000 });
    await go('#/projects');
    const state = await wait(
      async () => (await storageOf(page, `projects.state.${LEDGER}`))[`projects.state.${LEDGER}`]?.file?.path,
    );
    await go(`#/projects/${LEDGER}`);
    const back = await wait(async () =>
      decodeURIComponent(await page.evaluate(() => location.hash)).endsWith('src/server.ts'),
    );
    await page.locator('iframe.kit-projects-frame[data-ready]').waitFor({ timeout: 45_000 });
    check(
      'projects (demo path): an example keeps where it was left — its open file comes back when it opens again',
      state.value === 'src/server.ts' && back.ok,
      `${state.value}; ${await page.evaluate(() => location.hash)}`,
    );

    // ---- 6. «Remove…»: the box cleared — «Undo» gives it back; ticked — gone until a reload -----------------------------
    await page.evaluate(
      ([key, url]) =>
        chrome.storage.local.set({ [key]: { version: 1, links: [{ id: 'l_demotidesa', name: 'Tides', url }] } }),
      [`projects.links.${TIDES}`, `${at('tides')}/x`],
    );
    await go(`#/projects/${TIDES}`);
    const removeAsk = async () => {
      await page.locator('[data-project-remove]').click();
      const dialog = page.locator('[data-remove-project]');
      await dialog.waitFor({ timeout: 10_000 });
      return dialog;
    };
    let dialog = await removeAsk();
    const box = dialog.locator(`[data-remove-folder="${TIDES}"] [role="checkbox"]`);
    const ticked = (await box.getAttribute('aria-checked')) === 'true';
    await box.click();
    await dialog.getByRole('button', { name: 'Remove', exact: true }).click();
    await page.locator('[data-project-undo]').waitFor({ timeout: 10_000 });
    const removed = !(await registryOf(page)).some(p => p.id === TIDES);
    await page.locator('[data-project-undo]').click();
    const undone = await wait(async () => (await registryOf(page)).some(p => p.id === TIDES));
    const linksBack =
      (await storageOf(page, `projects.links.${TIDES}`))[`projects.links.${TIDES}`]?.links?.length === 1;
    await go(`#/projects/${TIDES}`);
    dialog = await removeAsk();
    await dialog.getByRole('button', { name: 'Remove', exact: true }).click();
    await page.getByRole('heading', { name: 'Projects', level: 1 }).waitFor({ timeout: 10_000 });
    const listed = () => page.locator(`[data-project-entity="${TIDES}"]`).count();
    const goneNow = await wait(async () => (await listed()) === 0);
    await page.reload();
    await page.getByRole('heading', { name: 'Projects', level: 1 }).waitFor({ timeout: 15_000 });
    const backFresh = await wait(
      async () => (await listed()) === 1 && (await registryOf(page)).some(p => p.id === TIDES),
    );
    const freshLinks = (await storageOf(page, `projects.links.${TIDES}`))[`projects.links.${TIDES}`];
    check(
      'projects (demo path): «Remove…» on an example — the box ticked at first; cleared, it goes and «Undo» brings it back with its links; ticked, the demo forgets it until a reload brings it back fresh',
      ticked && removed && undone.ok && linksBack && goneNow.ok && backFresh.ok && freshLinks === undefined,
      JSON.stringify({ ticked, removed, undone: undone.ok, linksBack, gone: goneNow.ok, back: backFresh.ok }),
    );

    // ---- 7. nothing asked of anything but the step's own sites ------------------------------------------------------------
    check(
      'projects (demo path): no request left for anywhere but the step’s own sites',
      elsewhere.length === 0 && sites.asked.every(r => INVENTED.test(r.host.split(':')[0])),
      `elsewhere: ${elsewhere.join(', ') || 'none'}`,
    );
  } catch (error) {
    check('projects (demo path): the block runs to its end', false, String(error).split('\n')[0]);
  } finally {
    ctx.off('request', heard);
    for (const made of opened) await made.close().catch(() => undefined);
    await closeSites(sites);
  }
  await page.goto(`${base}#/projects`);
  await page.getByRole('heading', { name: 'Projects', level: 1 }).waitFor({ timeout: 15_000 });
};

export const runDemoProjectsReset = async ({ page, base, check, shoot, sleep }) => {
  const wait = (probe, limit) => until(sleep, probe, limit);
  try {
    await page.goto(`${base}#/projects`);
    await page.getByRole('heading', { name: 'Projects', level: 1 }).waitFor({ timeout: 15_000 });
    const made = await page.evaluate(async key => {
      const projects = (await chrome.storage.local.get(key))[key]?.projects ?? [];
      return projects.find(p => p.id.startsWith('e_'))?.id ?? null;
    }, ENTITIES);
    const before = await demoKeys(page);
    await page.locator('[data-reset-examples]').click();
    const dialog = page.getByRole('dialog', { name: 'Reset the example projects?' });
    await dialog.waitFor({ timeout: 10_000 });
    await shoot(page, 'projects-demo-path-03-reset.png');
    const loaded = page.waitForEvent('load', { timeout: 15_000 });
    await dialog.getByRole('button', { name: 'Reset', exact: true }).click();
    await loaded;
    await page.getByRole('heading', { name: 'Projects', level: 1 }).waitFor({ timeout: 15_000 });
    const after = await wait(async () => {
      const keys = await demoKeys(page);
      const recent = await recentOf(page);
      const registry = await registryOf(page);
      return (
        keys.length === 0 &&
        !recent.some(id => id.startsWith('p_demo0')) &&
        DEMO_IDS.every(id => registry.some(p => p.id === id)) &&
        (made === null || registry.some(p => p.id === made)) && { keys, recent, registry: registry.map(p => p.id) }
      );
    });
    check(
      'projects (demo path): «Reset the examples» asks once, then the examples’ marks, links, memory and recent rows are gone, they are back as the first time, and a project made here stays',
      before.length > 0 && after.ok,
      `before: ${before.join(', ')}; after: ${JSON.stringify(after.value ?? (await demoKeys(page)))}`,
    );
  } catch (error) {
    check('projects (demo path): «Reset the examples» runs to its end', false, String(error).split('\n')[0]);
  }
};

export const runDemoProjectsOwn = async ({ chromium, dist, root, check, shoot, sleep }) => {
  const wait = (probe, limit) => until(sleep, probe, limit);
  const state = join(root, '.state/e2e');
  const ext = join(state, 'projects-ext-demo-own');
  rmSync(ext, { recursive: true, force: true });
  cpSync(dist, ext, { recursive: true });
  const built = readFileSync(join(ext, 'manifest.json'), 'utf8');
  const manifest = JSON.parse(built);
  const profile = mkdtempSync(join(state, 'projects-demo-own-profile-'));
  const sites = await inventedSites();
  const at = name => `http://${name}.demo.localhost:${sites.port}`;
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
    // `tabGroups` required at install (granted), then the build as it is (optional): Chrome keeps the grant. No
    // companion is registered and `nativeMessaging` is not granted: the demo shows.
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
    const base = `chrome-extension://${id}/src/app/index.html`;
    const control = await ctx.newPage();
    opened.push(control);
    await control.goto(`${base}#/settings/projects`);
    await control.locator('[data-settings="project-open-tabs"]').waitFor({ timeout: 15_000 });
    const api = (fn, arg) => control.evaluate(fn, arg);
    await api(
      ([keep, mark]) => chrome.storage.local.set({ [keep]: true, [mark]: { version: 1, colour: 'purple' } }),
      [KEEP, `projects.mark.${LEDGER}`],
    );
    // Saving turned on as a person would: Chrome grants activeTab without a prompt.
    await control.getByRole('switch', { name: SAVE_LABEL }).click();
    const saving = await wait(() => api(() => chrome.permissions.contains({ permissions: ['activeTab'] })), 10_000);
    const openTab = async (url, predicate = p => p.url().split('#')[0] === url.split('#')[0]) => {
      const arriving = ctx.waitForEvent('page', { timeout: 15_000, predicate });
      const tab = await api(u => chrome.tabs.create({ url: u, active: true }), url);
      const page = await arriving.catch(() => null);
      if (page) opened.push(page);
      return { id: tab.id, page };
    };
    const seen = tabId => api(i => chrome.tabs.get(i).then(t => ({ groupId: t.groupId })), tabId);
    const groupOf = groupId =>
      api(g => chrome.tabGroups.get(g).then(x => ({ title: x.title, color: x.color })), groupId);

    // ---- 8. an example's page goes into its group, named after it, in its mark's colour -----------------------------------
    const ledger = await openTab(`${base}#/projects/${LEDGER}`);
    await ledger.page?.locator('.kit-projects').waitFor({ timeout: 15_000 });
    const grouped = await wait(async () => {
      const tab = await seen(ledger.id);
      return tab.groupId !== -1 && tab.groupId;
    }, 30_000);
    const look = grouped.ok ? await groupOf(grouped.value) : null;
    check(
      'projects (demo path, own browser): with tab groups on, an example’s page goes into a group named «ledger-api» in its mark’s colour — no companion anywhere',
      grouped.ok && look?.title === 'ledger-api' && look?.color === 'purple',
      JSON.stringify(look),
    );

    // ---- 9. the toolbar menu offers the example: the tab into its group, and saved to its links -------------------------
    const tracker = await openTab(TRACKER);
    const menu = await projectTabGroupMenuOn({ cdp, control, base, sleep }, tracker.id, TRACKER);
    const items = await menu.items();
    await shoot(menu.shot, 'projects-demo-path-04-menu.png');
    // Choosing a project in the menu opens it (popup-open-project): the tab goes to a project from its own item.
    const list = items.some(i => i.id === 'tab-to-project') ? await menu.listOf('tab-to-project') : { rows: [] };
    const add = list.rows.find(r => r.id === LEDGER);
    if (add) await menu.chooseRow(LEDGER);
    else await menu.close();
    const into = await wait(async () => grouped.ok && (await seen(tracker.id)).groupId === grouped.value);
    const saved = await wait(async () =>
      (await api(k => chrome.storage.local.get(k).then(r => r[k]?.links ?? []), `projects.links.${LEDGER}`)).find(
        l => l.url === TRACKER,
      ),
    );
    check(
      'projects (demo path, own browser): saving turned on in Settings, the toolbar menu on another site’s tab offers «Add this tab to a project and save it…», whose list has «Add this tab to ledger-api and save it»; chosen, the tab is in the example’s group and in its links',
      saving.ok && add?.title === 'Add this tab to ledger-api and save it' && into.ok && saved.ok,
      `${JSON.stringify(items.map(i => [i.id, i.text]))}; grouped ${into.ok}; saved ${JSON.stringify(saved.value)}`,
    );
  } catch (error) {
    check(
      'projects (demo path, own browser): the browser of its own runs to its end',
      false,
      String(error).split('\n')[0],
    );
  } finally {
    for (const made of opened) await made.close().catch(() => undefined);
    await ctx.close().catch(() => undefined);
    await closeSites(sites);
    rmSync(profile, { recursive: true, force: true });
    rmSync(ext, { recursive: true, force: true });
  }
};
