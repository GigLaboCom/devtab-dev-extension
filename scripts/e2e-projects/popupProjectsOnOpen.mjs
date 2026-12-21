// The toolbar menu's projects with nothing of ours opened before it (popup-projects-on-open), in the built extension,
// run by scripts/e2e-projects.mjs in a browser of its own with the scripted companion: `nativeMessaging` held from the
// installation, the host registered in the throwaway profile, and no page of ours ever opened — the button is pressed
// on a page of the step's own (Extensions.triggerAction), the menu read through its own session of the protocol. The
// registry (chrome.storage.local `projects.entities`) is what the menu lists; only the Projects page made it before.
// What is checked:
//   1. a fresh start: the menu lists the companion's projects after «New project…», the registry made as the section
//      would make it (each folder a project of its id), a name with HTML drawn as text;
//   2. the menu draws its items at once while the companion's list is held, and the projects come into the open menu
//      when the list is answered;
//   3. the worker stopped as Chrome stops an idle one, the registry empty: the menu wakes it, it connects, the projects
//      are listed;
//   4. the extension reloaded, the registry empty: listed;
//   5. the permission taken back while the worker runs: its port closed; the registry's projects, which hold nothing but
//      the companion's folders, no longer listed — «Companion not connected» in their place (projects-offline-hide,
//      D105) — while the registry keeps them (D99); nothing started; the registry empty: the menu's items and no project
//      nor that line, nothing started;
//   6. the permission held again with no host (not installed), then the companion not running — the menu's ask tries
//      it again, a host starts and says so: the menu's items and no project; the host registered: listed.
// The build is the checks' own, with the demo's projects (DEVTAB_VARIANT=projects:withDemo): they come only from the
// Projects page, and the menu, which never opens it, lists the companion's alone. Screenshot: popup-projects-on-open.png.

/* global document, window, chrome -- the evaluated functions run in the popup */

import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ENTITIES = 'projects.entities';
const REPO = 'p_abcdefgh23';
const HOSTILE = 'p_hostile001';
const HOSTILE_NAME = '<img src=x onerror="window.__pwned=1">';
const NEW_ITEM = 'project-from-open-tabs-new';
const NOT_CONNECTED = 'companion-not-connected';
const ROW = 'open-project-';
/** The page the button is pressed on: not ours, so nothing of the extension's runs before the menu. */
const ANCHOR = 'data:text/html,<title>anchor</title><p>a page of the step';

/** The check of this step that also runs alone (PROJECTS_ALONE): it runs the whole part. */
export const POPUP_PROJECTS_ON_OPEN_ALONE =
  'popup projects on open: a fresh start, no page of ours opened — the menu lists the companion’s projects';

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

export const runPopupProjectsOnOpen = async ({ chromium, dist, root, hostName, check, shoot, sleep }) => {
  const state = join(root, '.state/e2e');
  const ext = join(state, 'projects-ext-popup-on-open');
  rmSync(ext, { recursive: true, force: true });
  cpSync(dist, ext, { recursive: true });
  const built = readFileSync(join(ext, 'manifest.json'), 'utf8');
  const manifest = JSON.parse(built);
  const profile = mkdtempSync(join(state, 'projects-popup-on-open-profile-'));
  const host = join(state, 'projects-host-popup-on-open');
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
  const starts = () => logOf().filter(r => r.event === 'start').length;
  const wrapper = join(host, 'host.sh');
  writeFileSync(
    wrapper,
    `#!/bin/sh\nDEVTAB_FAKE_HOST_DIR='${host}' exec '${process.execPath}' '${join(root, 'scripts/e2e-projects/fake-host.mjs')}' "$@"\n`,
    { mode: 0o755 },
  );
  const hostFile = join(profile, 'NativeMessagingHosts', `${hostName}.json`);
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
    /**
     * `nativeMessaging` granted at a load of its own, the build's own manifest loaded after it: the permission optional
     * and held, as a person's grant leaves it. `between` runs between the two loads: the host registered under the id
     * (the copy's path's) before the second load starts the worker that connects.
     */
    const grant = async (between = () => undefined) => {
      writeFileSync(
        join(ext, 'manifest.json'),
        JSON.stringify({
          ...manifest,
          permissions: [...manifest.permissions, 'nativeMessaging'],
          optional_permissions: manifest.optional_permissions.filter(p => p !== 'nativeMessaging'),
        }),
      );
      const loaded = await load();
      between(loaded);
      writeFileSync(join(ext, 'manifest.json'), built);
      await load();
      return loaded;
    };
    const id = await grant(registerHost);
    const app = `chrome-extension://${id}/src/app/`;
    const popupUrl = `chrome-extension://${id}/src/popup/index.html`;
    const ours = async () =>
      (await cdp.send('Target.getTargets')).targetInfos.filter(t => t.type === 'page' && t.url.startsWith(app));

    const anchor = await ctx.newPage();
    await anchor.goto(ANCHOR);

    /** The menu opened on the anchor's tab, read through its own session; `close()` closes it. */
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
      const evaluate = async (fn, arg) =>
        (
          await send('Runtime.evaluate', {
            expression: `(${fn})(${JSON.stringify(arg ?? null)})`,
            returnByValue: true,
            awaitPromise: true,
          })
        ).result.value;
      const drawn = await until(
        sleep,
        () => evaluate(() => document.querySelectorAll('#menu [data-item="settings"]').length > 0),
        10_000,
      );
      return {
        evaluate,
        drawnMs: drawn.ok ? drawn.ms : null,
        /** The menu's rows: every item's id and text, the focused one. */
        items: () =>
          evaluate(() => ({
            ids: [...document.querySelectorAll('#menu [data-item]')].map(b => b.dataset.item),
            texts: [...document.querySelectorAll('#menu [data-item]')].map(b => b.textContent),
            focus: document.activeElement?.dataset?.item ?? null,
            pwned: window.__pwned ?? null,
          })),
        registry: () => evaluate(key => chrome.storage.local.get(key).then(r => r[key]?.projects ?? null), ENTITIES),
        clear: () => evaluate(key => chrome.storage.local.remove(key), ENTITIES),
        shot: {
          screenshot: async ({ path }) =>
            writeFileSync(path, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')),
        },
        close: async () => {
          await evaluate(() => setTimeout(() => window.close(), 0)).catch(() => undefined);
          for (let i = 0; i < 250; i++) {
            if (!(await pages()).some(t => t.targetId === target.targetId)) break;
            await sleep(20);
          }
          cdp.off('Target.receivedMessageFromTarget', onMessage);
          cdp.off('Target.detachedFromTarget', onDetached);
        },
      };
    };
    const projectRows = ids => ids.filter(i => i.startsWith(ROW)).map(i => i.slice(ROW.length));
    /** The menu's project rows once both of the companion's projects are there (or what there was at the limit). */
    const listed = async (menu, limit = 15_000) => {
      let last = null;
      const seen = await until(
        sleep,
        async () => {
          last = await menu.items();
          const rows = projectRows(last.ids);
          return rows.includes(REPO) && rows.includes(HOSTILE) ? last : null;
        },
        limit,
      );
      return { ...seen, value: seen.value ?? last };
    };
    /** The menu's items for a while, with no project row: what it shows without the companion's projects. */
    const without = async (menu, ms = 2_500) => {
      let rows = [];
      const started = Date.now();
      while (Date.now() - started < ms) {
        rows = projectRows((await menu.items()).ids);
        if (rows.length) break;
        await sleep(100);
      }
      const last = await menu.items();
      return { rows, items: last.ids.includes('settings') && last.ids.includes(NEW_ITEM), ids: last.ids };
    };
    /** The registry removed from a menu opened for it (with projects: it asks the worker nothing), the menu closed. */
    const clearRegistry = async () => {
      const menu = await menuOn();
      await menu.clear();
      const left = await menu.registry();
      await menu.close();
      return left === null;
    };

    // ---- 1. a fresh start: no page of ours ever opened, the menu lists the companion's projects -------------------
    const connected = await until(sleep, () => logOf().some(r => r.event === 'in' && r.method === 'projects.list'));
    const fresh = await menuOn();
    const first = await listed(fresh);
    const made = await fresh.registry();
    const kept = made?.filter(p => p.made === 'companion' && p.folders?.[0]?.id === p.id) ?? [];
    check(
      POPUP_PROJECTS_ON_OPEN_ALONE,
      first.ok && (await ours()).length === 0,
      first.ok
        ? `rows after «${NEW_ITEM}»: ${projectRows(first.value.ids).join(', ')} in ${first.ms} ms; the worker connected at its start: ${connected.ok}`
        : `no project rows in ${first.ms} ms — items ${JSON.stringify(first.value?.ids ?? null)}; the worker connected at its start: ${connected.ok}; registry ${JSON.stringify(made)}`,
    );
    const at = first.value?.ids.indexOf(NEW_ITEM) ?? -1;
    check(
      'popup projects on open: the rows come after «New project…», the focus on the first item, a name with HTML drawn as text; the registry made as the section makes it (each folder a project of its id)',
      first.ok &&
        projectRows(first.value.ids.slice(at + 1)).length === 2 &&
        first.value.focus === first.value.ids[0] &&
        first.value.texts.includes(HOSTILE_NAME) &&
        first.value.pwned === null &&
        kept.length === 2 &&
        made.length === 2,
      `${JSON.stringify(first.value?.texts ?? null)}; focus ${first.value?.focus}; registry ${JSON.stringify(made?.map(p => [p.id, p.made, p.folders]) ?? null)}`,
    );
    if (first.ok) await shoot(fresh.shot, 'popup-projects-on-open.png');
    await fresh.close();

    // ---- 2. the list held: the menu's items at once, the projects into the open menu when it is answered -------------
    await clearRegistry();
    command({ hold: { method: 'projects.list' } });
    // The host reads its commands every 50 ms: the menu opened before it did would be answered at once.
    await until(sleep, () => logOf().some(r => r.event === 'command' && r.command.includes('hold')));
    const heldMenu = await menuOn();
    const whileHeld = await without(heldMenu, 1_500);
    const held = logOf().some(r => r.event === 'held' && r.method === 'projects.list');
    command({ release: true });
    const afterRelease = await listed(heldMenu);
    check(
      'popup projects on open: while the companion’s list is held the menu shows its items and no project; answered, the projects come into the open menu',
      heldMenu.drawnMs !== null && whileHeld.items && whileHeld.rows.length === 0 && held && afterRelease.ok,
      `drawn in ${heldMenu.drawnMs} ms; held ${held}; meanwhile ${JSON.stringify(whileHeld.ids)}; after the answer ${afterRelease.ok ? `${afterRelease.ms} ms` : JSON.stringify(afterRelease.value?.ids ?? null)}`,
    );
    await heldMenu.close();

    // ---- 3. the worker stopped as Chrome stops an idle one, the registry empty: the menu wakes it -------------------
    await clearRegistry();
    const workers = async () =>
      (await cdp.send('Target.getTargets')).targetInfos.filter(
        t => t.type === 'service_worker' && t.url.startsWith(`chrome-extension://${id}/`),
      );
    // The closed menu's last events reach the worker first; then it is stopped, and stays so for a second.
    await sleep(500);
    const session = await ctx.newCDPSession(anchor);
    await session.send('ServiceWorker.enable').catch(() => undefined);
    let stopped = false;
    for (let i = 0; i < 3 && !stopped; i++) {
      await session.send('ServiceWorker.stopAllWorkers').catch(() => undefined);
      await until(sleep, async () => (await workers()).length === 0, 5_000);
      await sleep(1_000);
      stopped = (await workers()).length === 0;
    }
    await session.detach().catch(() => undefined);
    const startsBefore = starts();
    const woken = await menuOn();
    const afterWake = await listed(woken);
    check(
      'popup projects on open: the worker stopped (as Chrome stops an idle one) and the registry empty — the menu wakes it, it connects, the projects are listed',
      stopped && afterWake.ok && starts() > startsBefore,
      `stopped ${stopped}; hosts started ${startsBefore} → ${starts()}; ${afterWake.ok ? `listed in ${afterWake.ms} ms` : JSON.stringify(afterWake.value?.ids ?? null)}`,
    );
    await woken.close();

    // ---- 4. the extension reloaded, the registry empty ----------------------------------------------------------------
    await clearRegistry();
    await load();
    const reloaded = await menuOn();
    const afterReload = await listed(reloaded);
    check(
      'popup projects on open: the extension reloaded and the registry empty — the menu lists the companion’s projects',
      afterReload.ok && (await ours()).length === 0,
      afterReload.ok ? `${afterReload.ms} ms` : JSON.stringify(afterReload.value?.ids ?? null),
    );

    // ---- 5. the permission taken back while the worker runs -----------------------------------------------------------
    const live = logOf()
      .filter(r => r.event === 'start')
      .at(-1)?.pid;
    await reloaded.evaluate(() => chrome.permissions.remove({ permissions: ['nativeMessaging'] }));
    const ended = await until(sleep, () => logOf().some(r => r.pid === live && r.event === 'stdin-end'), 10_000);
    await reloaded.close();
    const startsAfterRemoval = starts();
    const stale = await menuOn();
    const hidden = await until(
      sleep,
      async () => {
        const { ids } = await stale.items();
        return projectRows(ids).length === 0 && ids.includes(NOT_CONNECTED) && ids;
      },
      5_000,
    );
    const keptIds = ((await stale.registry()) ?? []).map(p => p.id);
    await stale.clear();
    await stale.close();
    const none = await menuOn();
    const noneSeen = await without(none);
    await none.close();
    check(
      'popup projects on open: the permission taken back — the worker closes its port; the registry’s projects (only the companion’s folders) are not listed, «Companion not connected» in their place, the registry keeps them (D99); emptied, the menu shows its items, no project and no such line; no host started',
      ended.ok &&
        hidden.ok &&
        keptIds.includes(REPO) &&
        keptIds.includes(HOSTILE) &&
        noneSeen.items &&
        noneSeen.rows.length === 0 &&
        !noneSeen.ids.includes(NOT_CONNECTED) &&
        starts() === startsAfterRemoval,
      `port closed ${ended.ok}; not listed ${hidden.ok} ${JSON.stringify(hidden.value || null)}; kept ${JSON.stringify(keptIds)}; emptied ${JSON.stringify(noneSeen.ids)}; hosts started ${startsAfterRemoval} → ${starts()}`,
    );

    // ---- 6. held again without a host (not installed), then not running, then the host there --------------------------
    rmSync(hostFile, { force: true });
    await grant();
    const notInstalled = await menuOn();
    const notInstalledSeen = await without(notInstalled);
    await notInstalled.close();
    registerHost(id);
    setMode({ mode: 'not-running' });
    const beforeNotRunning = starts();
    const notRunning = await menuOn();
    const notRunningSeen = await without(notRunning);
    await notRunning.close();
    // The menu's ask tried the companion again: a host started, said it is not running, and exited.
    const tried = starts() - beforeNotRunning;
    setMode({});
    const back = await menuOn();
    const backListed = await listed(back);
    await back.close();
    check(
      'popup projects on open: not installed, then not running (the menu’s ask tries it again) — the menu’s items and no project; the companion there — listed',
      notInstalledSeen.items &&
        notInstalledSeen.rows.length === 0 &&
        notRunningSeen.items &&
        notRunningSeen.rows.length === 0 &&
        tried > 0 &&
        backListed.ok &&
        (await ours()).length === 0,
      `not installed ${JSON.stringify(notInstalledSeen.rows)}; not running ${JSON.stringify(notRunningSeen.rows)}, ${tried} host(s) tried; back ${backListed.ok ? `${backListed.ms} ms` : JSON.stringify(backListed.value?.ids ?? null)}`,
    );
  } catch (error) {
    check(
      'popup projects on open: the part runs to its end',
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
