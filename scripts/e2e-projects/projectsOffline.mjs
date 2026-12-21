// Without the companion the projects that hold nothing but its folder are hidden, and a folder the companion stops
// listing takes away a project with nothing else of its own (projects-offline-hide, D105), in the built extension, run
// by scripts/e2e-projects.mjs in a browser of its own with the scripted companion. The registry: the demo's projects
// (made while the companion was not installed yet), the companion's two folders — repo, with a link of its own, and the
// hostile one, its folder and a chosen mark alone — and a project without a folder, Notes. For each way the connection
// is lost — the companion's reading held long past the pause (`reconnecting`), the companion stopped (`not running`),
// removed (`not installed`), the permission taken back — the toolbar menu and the Projects list: the hostile project
// not shown, one line «Companion not connected» in its place (the menu's opens Settings → Projects & Companion), repo
// shown with its folder unavailable, Notes and the demo's projects as they were; the registry never loses a project,
// and with the connection back every project is listed again with its mark. Then, connected, the companion stops
// listing both folders while no Projects page is open: the menu no longer lists the hostile project and keeps repo; the
// Projects page takes the hostile project away with «Undo», repo stays without its folder; «Undo» brings it back.
// Screenshots: projects-offline-*.png.

/* global document, window, chrome -- the evaluated functions run in our pages and the popup */

import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ENTITIES = 'projects.entities';
const REPO = 'p_abcdefgh23';
const HOSTILE = 'p_hostile001';
const LEDGER = 'p_demo0ledgr';
const NOTES = 'e_notesnotes';
const ROW = 'open-project-';
const NOT_CONNECTED = 'companion-not-connected';
const OFFLINE = 'Folder — needs the companion';
/** The page the button is pressed on: not ours, so nothing of the extension's runs before the menu. */
const ANCHOR = 'data:text/html,<title>anchor</title><p>a page of the step';
/** Longer than the pause after which `reconnecting` counts as lost (COMPANION_REACH_GRACE_MS), with room. */
const PAST_THE_PAUSE_MS = 7_500;
/** Long enough for every check here: the companion comes back only when the step says so. */
const AWAY_MS = 600_000;

/** The check of this step that also runs alone (PROJECTS_ALONE): it runs the whole part. */
export const PROJECTS_OFFLINE_ALONE =
  'projects offline: the companion’s reading held past the pause (reconnecting) — the menu and the list hide the project that holds only its folder';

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
    await sleep(100);
  }
};

export const runProjectsOffline = async ({ chromium, dist, root, hostName, check, shoot, sleep }) => {
  const state = join(root, '.state/e2e');
  const ext = join(state, 'projects-ext-offline');
  rmSync(ext, { recursive: true, force: true });
  cpSync(dist, ext, { recursive: true });
  const built = readFileSync(join(ext, 'manifest.json'), 'utf8');
  const manifest = JSON.parse(built);
  const profile = mkdtempSync(join(state, 'projects-offline-profile-'));
  const host = join(state, 'projects-host-offline');
  rmSync(host, { recursive: true, force: true });
  mkdirSync(host, { recursive: true });
  const setMode = mode =>
    writeFileSync(join(host, 'mode.json'), JSON.stringify({ hostile: true, mode: 'normal', ...mode }));
  setMode({});
  let commands = 0;
  const command = c => writeFileSync(join(host, `cmd-${String(++commands).padStart(4, '0')}.json`), JSON.stringify(c));
  const logOf = () =>
    existsSync(join(host, 'log.jsonl'))
      ? readFileSync(join(host, 'log.jsonl'), 'utf8')
          .split('\n')
          .filter(Boolean)
          .map(line => JSON.parse(line))
      : [];
  const wrapper = join(host, 'host.sh');
  writeFileSync(
    wrapper,
    `#!/bin/sh\nDEVTAB_FAKE_HOST_DIR='${host}' exec '${process.execPath}' '${join(root, 'scripts/e2e-projects/fake-host.mjs')}' "$@"\n`,
    { mode: 0o755 },
  );
  const hostFile = join(profile, 'NativeMessagingHosts', `${hostName}.json`);
  const errors = [];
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
    const registerHost = id => {
      mkdirSync(join(profile, 'NativeMessagingHosts'), { recursive: true });
      writeFileSync(
        hostFile,
        JSON.stringify({
          name: hostName,
          description: 'fake companion for the e2e',
          path: wrapper,
          type: 'stdio',
          allowed_origins: [`chrome-extension://${id}/`],
        }),
      );
    };
    /** `nativeMessaging` granted at a load of its own, the build's own manifest loaded after it (as a grant leaves it). */
    const grant = async () => {
      writeFileSync(
        join(ext, 'manifest.json'),
        JSON.stringify({
          ...manifest,
          permissions: [...manifest.permissions, 'nativeMessaging'],
          optional_permissions: manifest.optional_permissions.filter(p => p !== 'nativeMessaging'),
        }),
      );
      await load();
      writeFileSync(join(ext, 'manifest.json'), built);
      return load();
    };
    // Granted, no host registered yet: the companion is not installed, and the Projects page shows the demo.
    const id = await grant();
    const base = `chrome-extension://${id}/src/app/index.html`;
    const popupUrl = `chrome-extension://${id}/src/popup/index.html`;
    const watchErrors = p => {
      p.on('console', m => m.type() === 'error' && errors.push(`${m.text()}`));
      p.on('pageerror', e => errors.push(String(e)));
      return p;
    };
    /** A page of ours at `hash` that the step reads the storage through. */
    const openOurs = async hash => {
      const p = watchErrors(await ctx.newPage());
      await p.goto(`${base}${hash}`);
      await p.locator('main, .kit-section, body').first().waitFor({ timeout: 15_000 });
      return p;
    };
    let control = await openOurs('#/compare');
    let page = await openOurs('#/projects');
    const anchor = await ctx.newPage();
    await anchor.goto(ANCHOR);
    const waitState = (wanted, timeout = 20_000) =>
      page.waitForFunction(
        w => document.querySelector('.kit-projects')?.getAttribute('data-connection') === w,
        wanted,
        { timeout },
      );
    const bar = () => page.getByRole('group', { name: 'Companion' });
    const registry = () =>
      control.evaluate(key => chrome.storage.local.get(key).then(r => r[key]?.projects ?? null), ENTITIES);

    /** The menu opened on the anchor's tab, read through its own session of the protocol. */
    const menuOn = async () => {
      await anchor.bringToFront();
      const pages = async () => (await cdp.send('Target.getTargets')).targetInfos.filter(t => t.type === 'page');
      const { targetInfos } = await cdp.send('Target.getTargets', { filter: [{ type: 'tab' }] });
      const tab = targetInfos.find(t => t.url.startsWith('data:text/html,<title>anchor'));
      if (!tab) throw new Error('no target for the anchor tab');
      const before = new Set((await pages()).map(t => t.targetId));
      await cdp.send('Extensions.triggerAction', { id, targetId: tab.targetId });
      let target;
      for (let i = 0; i < 250 && !target; i++) {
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
        (await send('Runtime.evaluate', { expression: `(${fn})()`, returnByValue: true, awaitPromise: true })).result
          .value;
      await until(sleep, () => evaluate(() => document.querySelectorAll('#menu [data-item="settings"]').length > 0));
      const gone = async () => {
        for (let i = 0; i < 250; i++) {
          if (!(await pages()).some(t => t.targetId === target.targetId)) break;
          await sleep(20);
        }
        cdp.off('Target.receivedMessageFromTarget', onMessage);
        cdp.off('Target.detachedFromTarget', onDetached);
      };
      return {
        /** The menu's items: every id and text. */
        items: () =>
          evaluate(() =>
            [...document.querySelectorAll('#menu [data-item]')].map(b => ({ id: b.dataset.item, text: b.textContent })),
          ),
        shot: {
          screenshot: async ({ path }) =>
            writeFileSync(path, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')),
        },
        /** Chooses an item; the popup closes. */
        choose: async item => {
          void send('Runtime.evaluate', {
            expression: `document.querySelector('[data-item="${item}"]').click()`,
          }).catch(() => undefined);
          await gone();
        },
        close: async () => {
          await evaluate(() => setTimeout(() => window.close(), 0)).catch(() => undefined);
          await gone();
        },
      };
    };
    /** What the menu lists a moment after it opens (the worker's answer may still replace the rows). */
    const menuNow = async (name, wanted) => {
      const menu = await menuOn();
      let items = [];
      const seen = await until(
        sleep,
        async () => {
          items = await menu.items();
          return wanted(items);
        },
        4_000,
      );
      // What the worker's answer may still change: read once more after a while.
      await sleep(600);
      items = await menu.items();
      if (name) await shoot(menu.shot, name);
      await menu.close();
      const rows = items.filter(i => i.id.startsWith(ROW)).map(i => i.id.slice(ROW.length));
      return {
        rows,
        notConnected: items.find(i => i.id === NOT_CONNECTED)?.text ?? null,
        settled: seen.ok && wanted(items),
      };
    };
    /** Lost: the hostile project not listed, its line instead; repo, Notes and the demo's ledger as they were. */
    const hidesInMenu = items => {
      const rows = items.filter(i => i.id.startsWith(ROW)).map(i => i.id.slice(ROW.length));
      return (
        !rows.includes(HOSTILE) &&
        rows.includes(REPO) &&
        rows.includes(NOTES) &&
        rows.includes(LEDGER) &&
        items.some(i => i.id === NOT_CONNECTED)
      );
    };
    const listsAllInMenu = items => {
      const rows = items.filter(i => i.id.startsWith(ROW)).map(i => i.id.slice(ROW.length));
      return [REPO, HOSTILE, NOTES, LEDGER].every(p => rows.includes(p)) && !items.some(i => i.id === NOT_CONNECTED);
    };
    /** What the Projects list shows of the four projects, and the line in place of the hidden ones. */
    const lookAtList = () =>
      page.evaluate(
        ([repo, hostile, notes, ledger]) => {
          const row = p => document.querySelector(`.kit-projects-home a[data-project-entity="${p}"]`);
          const line = document.querySelector('[data-projects-hidden]');
          return {
            connection: document.querySelector('.kit-projects')?.getAttribute('data-connection') ?? null,
            repo: row(repo)?.querySelector('.kit-projects-item-path')?.textContent ?? null,
            hostile: !!row(hostile),
            notes: !!row(notes),
            ledger: !!row(ledger),
            line: line ? { count: line.getAttribute('data-projects-hidden'), text: line.textContent } : null,
            setUp: !!line?.querySelector('[data-companion-set-up]'),
          };
        },
        [REPO, HOSTILE, NOTES, LEDGER],
      );
    const hidesInList = look =>
      !look.hostile && look.repo === OFFLINE && look.notes && look.ledger && look.line?.count === '1' && look.setUp;
    /** The list once it hides what it should; `look` — what it showed last either way. */
    const listLost = async () => {
      let look = null;
      const seen = await until(
        sleep,
        async () => {
          look = await lookAtList();
          return hidesInList(look);
        },
        8_000,
      );
      return { ok: seen.ok, look };
    };
    const stillHeld = async () => (await registry())?.some(p => p.id === HOSTILE) ?? false;

    // ---- the registry: the demo's projects, the companion's two folders, a project without a folder ---------------
    await waitState('not-installed', 30_000);
    await until(sleep, async () => (await registry())?.some(p => p.id === LEDGER), 30_000);
    registerHost(id);
    await bar().getByRole('button', { name: 'Check again' }).click();
    await waitState('ready', 30_000);
    const made = await until(sleep, async () => {
      const list = await registry();
      return list && [REPO, HOSTILE].every(p => list.some(e => e.id === p)) && list;
    });
    await control.evaluate(
      async ([key, notes, repo, hostile, ledger]) => {
        await navigator.locks.request('devtab-project-entities', async () => {
          const record = (await chrome.storage.local.get(key))[key];
          record.projects.push({ id: notes, name: 'Notes', named: true, made: 'page', created: 1, folders: [] });
          await chrome.storage.local.set({ [key]: record });
        });
        await chrome.storage.local.set({
          [`projects.links.${repo}`]: {
            version: 1,
            links: [{ id: 'l_offlinerep', name: 'Repo docs', url: 'https://docs.example.com/repo' }],
          },
          [`projects.mark.${hostile}`]: { version: 1, colour: 'green' },
          // The recent ones first: the menu's rows (five) hold the four this step looks at.
          'projects.recent': {
            version: 1,
            projects: [
              { id: repo, name: 'repo' },
              { id: hostile, name: 'hostile' },
              { id: notes, name: 'Notes' },
              { id: ledger, name: 'ledger-api' },
            ],
          },
        });
      },
      [ENTITIES, NOTES, REPO, HOSTILE, LEDGER],
    );
    const connected = await menuNow(null, listsAllInMenu);
    check(
      'projects offline: connected — the menu lists repo, the hostile project, Notes and the demo’s ledger, and no line about the companion',
      made.ok && connected.settled,
      JSON.stringify({ registry: made.value?.map(p => p.id) ?? null, menu: connected }),
    );

    // ---- 1. the companion's reading held past the pause: `reconnecting` counts as lost ---------------------------------
    command({ hold: { method: 'projects.list' } });
    await until(sleep, () => logOf().some(r => r.event === 'command' && r.command.includes('hold')));
    command({ event: { name: 'server.restarted', project: null, data: {} } });
    await waitState('reconnecting', 15_000);
    await sleep(PAST_THE_PAUSE_MS);
    const reconnectingMenu = await menuNow('projects-offline-menu-reconnecting.png', hidesInMenu);
    const reconnectingList = await listLost();
    const reconnectingState = await page.locator('.kit-projects').getAttribute('data-connection');
    check(
      PROJECTS_OFFLINE_ALONE,
      reconnectingState === 'reconnecting' && reconnectingMenu.settled && reconnectingList.ok,
      JSON.stringify({ state: reconnectingState, menu: reconnectingMenu, list: reconnectingList.look }),
    );
    command({ release: true });
    await waitState('ready', 20_000);
    const backFromReconnecting = await until(sleep, async () => {
      const look = await lookAtList();
      return look.hostile && !look.line && look;
    });
    check(
      'projects offline: the reading answered — the hostile project is listed again, the line gone',
      backFromReconnecting.ok,
      JSON.stringify(backFromReconnecting.value ?? (await lookAtList())),
    );

    // ---- 2. the companion stopped: `not running`, held ---------------------------------------------------------------
    command({ stop: { forMs: AWAY_MS } });
    await waitState('not-running', 45_000);
    const notRunningList = await listLost();
    await shoot(page, 'projects-offline-page-not-running.png');
    const notRunningMenu = await menuNow('projects-offline-menu-not-running.png', hidesInMenu);
    check(
      'projects offline: the companion stopped (not running) — the menu and the list hide the project that holds only its folder, one line in its place; repo (a link of its own) stays with its folder unavailable, Notes and the demo’s ledger as they were',
      notRunningMenu.settled && notRunningList.ok && (await stillHeld()),
      JSON.stringify({ menu: notRunningMenu, list: notRunningList.look }),
    );

    // ---- 3. removed while away: `not installed` ------------------------------------------------------------------------
    rmSync(hostFile, { force: true });
    await waitState('not-installed', 20_000);
    const notInstalledList = await listLost();
    const notInstalledMenu = await menuNow(null, hidesInMenu);
    check(
      'projects offline: the companion removed (not installed) — the same in the menu and the list',
      notInstalledMenu.settled && notInstalledList.ok && (await stillHeld()),
      JSON.stringify({ menu: notInstalledMenu, list: notInstalledList.look }),
    );

    // ---- 4. the permission taken back: `no permission` -----------------------------------------------------------------
    await control.evaluate(() => chrome.permissions.remove({ permissions: ['nativeMessaging'] }));
    await waitState('no-permission', 20_000);
    const noPermissionList = await listLost();
    const noPermissionMenu = await menuNow(null, hidesInMenu);
    check(
      'projects offline: the permission taken back (no permission) — the same in the menu and the list; the registry still holds the hidden project',
      noPermissionMenu.settled && noPermissionList.ok && (await stillHeld()),
      JSON.stringify({ menu: noPermissionMenu, list: noPermissionList.look }),
    );
    // The menu's line opens Settings → Projects & Companion.
    const lineMenu = await menuOn();
    await lineMenu.choose(NOT_CONNECTED);
    const settings = await until(sleep, async () =>
      (await cdp.send('Target.getTargets')).targetInfos.find(
        t => t.type === 'page' && t.url.startsWith(base) && t.url.endsWith('#/settings/projects'),
      ),
    );
    check(
      'projects offline: the menu’s «Companion not connected» opens Settings → Projects & Companion',
      settings.ok,
      settings.value?.url ?? 'no page at #/settings/projects',
    );

    // ---- 5. the connection back: every project again, with its mark -------------------------------------------------
    rmSync(join(host, 'down-until'), { force: true });
    setMode({});
    registerHost(id);
    await grant();
    control = await openOurs('#/compare');
    page = await openOurs('#/projects');
    await waitState('ready', 30_000);
    const backList = await until(sleep, async () => {
      const look = await lookAtList();
      return look.hostile && look.notes && look.ledger && look.repo !== OFFLINE && !look.line && look;
    });
    const backMenu = await menuNow(null, listsAllInMenu);
    const mark = await control.evaluate(
      key => chrome.storage.local.get(key).then(r => r[key]?.colour ?? null),
      `projects.mark.${HOSTILE}`,
    );
    check(
      'projects offline: connected again — the menu and the list show every project, the hidden one with its mark',
      backList.ok && backMenu.settled && mark === 'green',
      JSON.stringify({ list: backList.value ?? (await lookAtList()), menu: backMenu, mark }),
    );

    // ---- 6. connected, the companion stops listing both folders while no Projects page is open ----------------------
    await page.close();
    command({ call: { method: 'project.remove', params: { project: HOSTILE } } });
    command({ call: { method: 'project.remove', params: { project: REPO } } });
    await until(sleep, () => logOf().filter(r => r.event === 'called' && r.method === 'project.remove').length === 2);
    const goneMenu = await menuNow('projects-offline-menu-folder-gone.png', items => {
      const rows = items.filter(i => i.id.startsWith(ROW)).map(i => i.id.slice(ROW.length));
      return !rows.includes(HOSTILE) && rows.includes(REPO) && !items.some(i => i.id === NOT_CONNECTED);
    });
    check(
      'projects offline: connected, the companion no longer lists two folders and no Projects page is open — the menu drops the project with nothing else of its own and keeps repo (a link of its own)',
      goneMenu.settled,
      JSON.stringify(goneMenu),
    );
    page = await openOurs('#/projects');
    // The companion lists no folder now.
    await waitState('ready-empty', 30_000);
    const undoLine = page.locator('[data-project-removed]').filter({ hasText: 'onerror' });
    const removed = await until(sleep, async () => {
      const look = await lookAtList();
      const list = await registry();
      const repoNow = list?.find(p => p.id === REPO);
      return (
        (await undoLine.count()) === 1 &&
        !look.hostile &&
        look.repo === 'No folder' &&
        repoNow?.folders.length === 0 && { look, line: await undoLine.innerText() }
      );
    });
    await shoot(page, 'projects-offline-page-folder-gone.png');
    check(
      'projects offline: the Projects page takes the project with nothing else of its own away with «Undo», repo stays without its folder',
      removed.ok,
      JSON.stringify(
        removed.value ?? {
          look: await lookAtList(),
          lines: await page.locator('[data-project-removed]').allInnerTexts(),
        },
      ),
    );
    if (removed.ok) await undoLine.getByRole('button', { name: 'Undo' }).click();
    const undone = await until(sleep, async () => {
      const look = await lookAtList();
      const hostile = (await registry())?.find(p => p.id === HOSTILE);
      const mark = await control.evaluate(
        key => chrome.storage.local.get(key).then(r => r[key]?.colour ?? null),
        `projects.mark.${HOSTILE}`,
      );
      return look.hostile && hostile && hostile.folders.length === 0 && mark === 'green' && { look, hostile, mark };
    });
    await page.evaluate(() => (window.location.hash = '#/projects'));
    await shoot(page, 'projects-offline-page-undo.png');
    const undoneMenu = await menuNow(null, items => items.some(i => i.id === ROW + HOSTILE));
    check(
      'projects offline: «Undo» brings the project back with its mark, without the folder the companion no longer lists, and the menu lists it again',
      removed.ok && undone.ok && undoneMenu.settled,
      JSON.stringify({ undone: undone.value ?? null, menu: undoneMenu }),
    );
    check('projects offline: no console error or page error', errors.length === 0, errors.slice(0, 5).join(' | '));
  } catch (error) {
    check(
      'projects offline: the part runs to its end',
      false,
      String(error)
        .split('\n')
        .filter(line => line.trim())
        .slice(0, 3)
        .join(' / '),
    );
  } finally {
    await ctx.close().catch(() => undefined);
    rmSync(profile, { recursive: true, force: true });
    rmSync(ext, { recursive: true, force: true });
  }
};
