// «Connect the companion» allowed while the extension runs (companion-grant-connect), in the built extension, run by
// scripts/e2e-projects.mjs in a browser of its own with the scripted companion. Chrome gives a context that was running
// when the person allowed `nativeMessaging` no `chrome.runtime.connectNative` (extension/src/background/companion/
// restart.ts): the extension restarts itself once and opens its pages again.
//
// The grant is Chrome's own, from the click: `nativeMessaging` optional as built, «Connect the companion» calls
// `chrome.permissions.request` and Chrome grants it. Chrome shows no prompt only because the profile records the
// permission as granted at runtime before — a request of what was granted at runtime is granted without one
// (Chromium, extensions/browser/api/permissions/permissions_api.cc, PermissionsRequestFunction) —, written into the
// profile's Secure Preferences while the browser is closed, its MACs made again as Chrome makes them
// (services/preferences/tracked/pref_hash_calculator.cc: HMAC-SHA256 of the device's id, the pref's path and its JSON;
// the seed is empty in Chrome for Testing). The MAC Chrome wrote is made again first, so a profile this cannot write
// says so instead of being reset. The extension is loaded at the browser's start (`--load-extension`), so it stays
// across the restarts; developer mode is on, as for a person who loads an unpacked copy.
// What is checked:
//   1. Settings (`?options#/settings/projects`) and Projects open, «Connect the companion» clicked in Settings: Settings
//      says at once that DevTab.Dev restarts to connect, its permission line Allowed; the extension reloads once;
//      Settings and Projects open again at their addresses, in their order, Settings in front; Settings says
//      «Connected», Projects shows the companion's projects, a host started; no second restart, no record left;
//   2. the permission given back and recorded again, the browser started again: the companion's onboarding opened from
//      Settings, «Connect the companion» on its connect card: the card says DevTab.Dev restarts; the tab opens again with
//      the onboarding at the connect card, which moves on by itself to the last one; the address without the flag;
//      no second restart;
//   and no console error or page error on the way. Screenshots (--shots): grant-connect-*.png.

/* global document, window, chrome, MutationObserver -- the evaluated functions run in the pages and the worker */

import { execFileSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** The check of this part that also runs alone (PROJECTS_ALONE): it runs the whole part. */
export const GRANT_CONNECT_ALONE =
  'grant connect: allowed from Settings while the extension runs — it restarts once and Settings opens again, connected';

/** The extension's records of a restart (extension/src/background/companion/restart.ts). */
const RESTART_KEY = 'companion.restart';
const RESTART_FAILED_KEY = 'companion.restartFailed';
/** What this part keeps in the extension's session storage: gone when the extension reloads. */
const BOOT_KEY = 'e2e.grantConnect.boot';
const RESTARTING = 'Allowed. DevTab.Dev restarts to connect, then opens this page again.';

/** Polls `probe` until it gives something truthy; the limit only stops a hang. */
const until = async (sleep, probe, limit = 20_000) => {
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

const isEmpty = v => v !== null && typeof v === 'object' && Object.keys(v).length === 0;
/** A pref's value as Chrome writes it for its MAC: empty dictionaries and lists left out, keys in order, compact. */
const prefJson = value => {
  const clean = v => {
    if (Array.isArray(v)) return v.map(clean).filter(x => !isEmpty(x));
    if (v !== null && typeof v === 'object')
      return Object.fromEntries(
        Object.keys(v)
          .sort()
          .map(k => [k, clean(v[k])])
          .filter(([, x]) => !isEmpty(x)),
      );
    return v;
  };
  return JSON.stringify(clean(value))
    .replace(/</g, '\\u003C')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
};
const prefMac = (device, path, value) =>
  createHmac('sha256', Buffer.alloc(0))
    .update(device + path + prefJson(value))
    .digest('hex')
    .toUpperCase();
/** The device's id in the MAC: the platform's UUID on macOS; none elsewhere (Chromium's device_id_stub.cc). */
const deviceIds = () => {
  const ids = [''];
  if (process.platform === 'darwin')
    try {
      const out = execFileSync('/usr/sbin/ioreg', ['-rd1', '-c', 'IOPlatformExpertDevice'], { encoding: 'utf8' });
      const uuid = /"IOPlatformUUID" = "([^"]+)"/.exec(out)?.[1];
      if (uuid) ids.unshift(uuid);
    } catch {
      // No ioreg: the empty id is tried alone.
    }
  return ids;
};

/**
 * Records `nativeMessaging` as granted at runtime before for the extension `id`, in the closed profile's Secure
 * Preferences, with the extension's MAC and the file's made again; the encrypted hashes go, so Chrome checks the MACs.
 */
export const recordRuntimeGrant = (profile, id) => {
  const file = join(profile, 'Default', 'Secure Preferences');
  const prefs = JSON.parse(readFileSync(file, 'utf8'));
  const settings = prefs.extensions?.settings?.[id];
  const macs = prefs.protection?.macs;
  const path = `extensions.settings.${id}`;
  const stored = macs?.extensions?.settings?.[id];
  if (!settings || !stored) throw new Error(`Secure Preferences has no settings or MAC of ${id}`);
  const device = deviceIds().find(d => prefMac(d, path, settings) === stored);
  if (device === undefined)
    throw new Error('the MAC Chrome wrote for the extension’s settings could not be made again (another seed or id)');
  const runtime = settings.runtime_granted_permissions ?? {};
  settings.runtime_granted_permissions = {
    explicit_host: [],
    manifest_permissions: [],
    scriptable_host: [],
    ...runtime,
    api: [...new Set([...(runtime.api ?? []), 'nativeMessaging'])].sort(),
  };
  delete macs.extensions.settings_encrypted_hash;
  macs.extensions.settings[id] = prefMac(device, path, settings);
  prefs.protection.super_mac = prefMac(device, '', macs);
  writeFileSync(file, JSON.stringify(prefs));
  return settings.runtime_granted_permissions.api;
};

export const runGrantConnect = async ({ chromium, dist, root, hostName, check, shoot, sleep }) => {
  const T = 'grant connect';
  const state = join(root, '.state/e2e');
  const ext = join(state, 'projects-ext-grant');
  rmSync(ext, { recursive: true, force: true });
  cpSync(dist, ext, { recursive: true });
  const profile = mkdtempSync(join(state, 'projects-grant-profile-'));
  const host = join(state, 'projects-host-grant');
  rmSync(host, { recursive: true, force: true });
  mkdirSync(host, { recursive: true });
  writeFileSync(join(host, 'mode.json'), JSON.stringify({ mode: 'normal' }));
  const wrapper = join(host, 'host.sh');
  writeFileSync(
    wrapper,
    `#!/bin/sh\nDEVTAB_FAKE_HOST_DIR='${host}' exec '${process.execPath}' '${join(root, 'scripts/e2e-projects/fake-host.mjs')}' "$@"\n`,
    { mode: 0o755 },
  );
  const starts = () =>
    existsSync(join(host, 'log.jsonl'))
      ? readFileSync(join(host, 'log.jsonl'), 'utf8')
          .split('\n')
          .filter(Boolean)
          .map(line => JSON.parse(line))
          .filter(r => r.event === 'start').length
      : 0;
  const errors = [];
  const launch = async () => {
    const ctx = await chromium.launchPersistentContext(profile, {
      channel: 'chromium',
      headless: true,
      ignoreDefaultArgs: ['--disable-extensions'],
      args: ['--lang=en-US', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
      viewport: { width: 1280, height: 860 },
      colorScheme: 'light',
    });
    // Every page of ours, the ones Chrome opens again included: their errors, and the onboarding's cards in order.
    await ctx.addInitScript(() => {
      if (!window.location.href.startsWith('chrome-extension://')) return;
      window.__cards = [];
      const note = () => {
        const card = document.querySelector('[role="dialog"][data-onboarding]')?.getAttribute('data-card');
        if (card && window.__cards.at(-1) !== card) window.__cards.push(card);
      };
      new MutationObserver(note).observe(document, { subtree: true, childList: true, attributes: true });
    });
    const watch = page => {
      page.on('console', m => m.type() === 'error' && errors.push(`${m.text()} (${page.url()})`));
      page.on('pageerror', e => errors.push(`${String(e)} (${page.url()})`));
    };
    ctx.pages().forEach(watch);
    ctx.on('page', watch);
    return ctx;
  };
  const ours = id => w => w.url().startsWith(`chrome-extension://${id}/`);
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
  /** The worker running now, asked something; undefined while there is none. */
  const inWorker = async (ctx, id, fn, arg) => {
    for (const worker of ctx.serviceWorkers().filter(ours(id)).reverse()) {
      const answer = await worker.evaluate(fn, arg).then(
        value => ({ value }),
        () => undefined,
      );
      if (answer) return answer.value;
    }
    return undefined;
  };
  const workerSees = (ctx, id) =>
    inWorker(
      ctx,
      id,
      async key => ({
        connectNative: typeof chrome.runtime.connectNative,
        held: await chrome.permissions.contains({ permissions: ['nativeMessaging'] }),
        boot: (await chrome.storage.session.get(key))[key] ?? null,
      }),
      BOOT_KEY,
    );
  /** A mark in the extension's session storage: a reload of the extension clears it. */
  const markBoot = (ctx, id, mark) =>
    inWorker(ctx, id, ([key, value]) => chrome.storage.session.set({ [key]: value }), [BOOT_KEY, mark]);
  /** The extension's records of a restart, as the worker reads them. */
  const records = (ctx, id) =>
    inWorker(
      ctx,
      id,
      async ([local, session]) => ({
        record: (await chrome.storage.local.get(local))[local] ?? null,
        failed: (await chrome.storage.session.get(session))[session] ?? null,
      }),
      [RESTART_KEY, RESTART_FAILED_KEY],
    );
  /** The open page of ours whose address ends with `hash` and whose `probe` passes. */
  const pageAt = (ctx, base, hash, probe) =>
    until(sleep, async () => {
      for (const page of ctx.pages())
        if (!page.isClosed() && page.url().startsWith(base) && page.url().endsWith(hash) && (await probe(page)))
          return page;
      return null;
    });
  const connectionRow = page => page.locator('[data-setting="companion-connection"]');
  const rowState = page => connectionRow(page).getAttribute('data-state', { timeout: 1_000 });
  /** Chrome's grant from the click; the extension's new worker, the one the restart started; one restart only. */
  const grantAndRestart = async (ctx, id, page, click) => {
    await markBoot(ctx, id, 'before');
    const started = [];
    const onWorker = w => ours(id)(w) && started.push(w);
    ctx.on('serviceworker', onWorker);
    await click();
    // What the page says in the moment before the extension restarts (the pause of restart.ts).
    const said = await until(
      sleep,
      () =>
        !page.isClosed() &&
        page
          .evaluate(() => ({
            row: document.querySelector('[data-setting="companion-connection"]')?.getAttribute('data-restart') ?? null,
            card: document.querySelector('[role="dialog"][data-onboarding] [data-current]')?.textContent ?? '',
            text: document.querySelector('[data-setting="companion-connection"] [role="status"]')?.textContent ?? '',
            permission: document.querySelector('[data-setting="companion-permission"]')?.textContent ?? '',
          }))
          .then(s => (s.row === 'extension' || s.card.includes('restarts to connect') ? s : null)),
      5_000,
    );
    if (said.ok)
      await shoot(page, `grant-connect-restarting-${said.value.card ? 'onboarding' : 'settings'}.png`).catch(
        () => undefined,
      );
    const restarted = await until(sleep, () => started.length > 0, 15_000);
    return { said, restarted, started, stop: () => ctx.off('serviceworker', onWorker) };
  };

  let ctx = await launch();
  try {
    // ---- installed as built, nativeMessaging optional; developer mode on; the host registered for its id ----------
    const worker =
      ctx.serviceWorkers().find(w => w.url().startsWith('chrome-extension://')) ??
      (await ctx.waitForEvent('serviceworker', { timeout: 15_000 }));
    const id = worker.url().split('/')[2];
    const base = `chrome-extension://${id}/src/app/index.html`;
    registerHost(id);
    const extensions = await ctx.newPage();
    await extensions.goto('chrome://extensions/');
    await extensions.evaluate(() => chrome.developerPrivate.updateProfileConfiguration({ inDeveloperMode: true }));
    await ctx.close();
    const recorded = recordRuntimeGrant(profile, id);

    // ---- 1. from Settings, with Projects open in another tab ------------------------------------------------------
    ctx = await launch();
    let settings = await ctx.newPage();
    await settings.goto(`${base}?options#/settings/projects`);
    await until(sleep, async () => (await rowState(settings)) === 'no-permission');
    const projects = await ctx.newPage();
    await projects.goto(`${base}#/projects`);
    await projects.locator('.kit-projects[data-connection="no-permission"]').waitFor({ timeout: 20_000 });
    await settings.bringToFront();
    await settings.evaluate(() => window.dispatchEvent(new Event('focus')));
    await sleep(300);
    const before = await until(sleep, () => workerSees(ctx, id));
    const permissionBefore = await settings.locator('[data-setting="companion-permission"]').innerText();
    check(
      `${T}: as built, nativeMessaging optional and recorded as granted at runtime before — not held, no connectNative; Settings says it is not allowed`,
      before.value?.held === false &&
        before.value.connectNative === 'undefined' &&
        recorded.includes('nativeMessaging') &&
        permissionBefore.includes('Not allowed yet.'),
      JSON.stringify({ worker: before.value, recorded, permission: permissionBefore.replace(/\s+/g, ' ') }),
    );
    const startsBefore = starts();
    const first = await grantAndRestart(ctx, id, settings, () =>
      connectionRow(settings).getByRole('button', { name: 'Connect the companion' }).click(),
    );
    check(
      `${T}: the click — Chrome grants it, and Settings says at once that DevTab.Dev restarts to connect; its permission line says Allowed`,
      first.said.ok && first.said.value.text === RESTARTING && first.said.value.permission.includes('Allowed:'),
      JSON.stringify(first.said),
    );
    const reopenedSettings = await pageAt(
      ctx,
      base,
      '#/settings/projects',
      async page => (await rowState(page)) === 'ready',
    );
    const reopenedProjects = await pageAt(
      ctx,
      base,
      '#/projects',
      async page =>
        (await page.locator('.kit-projects').getAttribute('data-connection', { timeout: 1_000 })) === 'ready',
    );
    const after = await until(sleep, () => workerSees(ctx, id));
    settings = reopenedSettings.value;
    const tabs = await inWorker(ctx, id, async () =>
      (await chrome.tabs.query({})).filter(t => t.url).map(t => ({ url: t.url, active: t.active, index: t.index })),
    );
    const front = tabs?.find(t => t.active)?.url ?? null;
    const order = tabs?.map(t => new URL(t.url).hash) ?? [];
    check(
      GRANT_CONNECT_ALONE,
      first.restarted.ok &&
        after.value?.boot === null &&
        after.value.connectNative === 'function' &&
        reopenedSettings.ok &&
        reopenedProjects.ok &&
        front === `${base}?options#/settings/projects` &&
        order.join() === '#/settings/projects,#/projects' &&
        starts() > startsBefore,
      JSON.stringify({
        restartedIn: first.restarted.ms,
        worker: after.value,
        settings: reopenedSettings.ok && reopenedSettings.ms,
        projects: reopenedProjects.ok && reopenedProjects.ms,
        tabs,
        hosts: starts() - startsBefore,
      }),
    );
    if (settings) {
      const row = (await connectionRow(settings).innerText()).replace(/\s+/g, ' ');
      const permission = (await settings.locator('[data-setting="companion-permission"]').innerText()).replace(
        /\s+/g,
        ' ',
      );
      check(
        `${T}: Settings, opened again, says Connected with the companion’s version; the permission line Allowed`,
        row.startsWith('Connected.') && permission.includes('Allowed:'),
        `${row} | ${permission}`,
      );
      await shoot(settings, 'grant-connect-connected.png');
    }
    await markBoot(ctx, id, 'after');
    await sleep(3_000);
    const settled = await records(ctx, id);
    const still = await workerSees(ctx, id);
    check(
      `${T}: one restart, not a loop — the same extension three seconds later, no record of a restart left, none failed`,
      first.started.length === 1 && still?.boot === 'after' && settled?.record === null && settled.failed === null,
      JSON.stringify({ workers: first.started.length, boot: still?.boot, ...settled }),
    );
    first.stop();

    // ---- 2. from the onboarding's connect card --------------------------------------------------------------------
    await settings?.evaluate(() => chrome.permissions.remove({ permissions: ['nativeMessaging'] }));
    await ctx.close();
    recordRuntimeGrant(profile, id);
    ctx = await launch();
    let page = await ctx.newPage();
    await page.goto(`${base}#/settings/projects`);
    await until(sleep, async () => (await rowState(page)) === 'no-permission');
    await connectionRow(page).locator('[data-companion-set-up]').click();
    const dialog = page.locator('[role="dialog"][data-onboarding]');
    await dialog.waitFor({ timeout: 10_000 });
    for (let i = 0; i < 2 && (await dialog.getAttribute('data-card')) !== 'connect'; i++)
      await dialog.locator('[data-onboarding-button="next"]').click();
    const atConnect = (await dialog.getAttribute('data-card')) === 'connect';
    const second = await grantAndRestart(ctx, id, page, () =>
      dialog.locator('[data-current] [data-onboarding-action="connect"]').click(),
    );
    check(
      `${T}: the onboarding’s connect card — Chrome grants it from the click, and the card says DevTab.Dev restarts to connect`,
      atConnect && second.said.ok && second.said.value.card.includes(RESTARTING),
      JSON.stringify({ atConnect, said: second.said }),
    );
    const resumed = await pageAt(
      ctx,
      base,
      '#/settings/projects',
      async p =>
        (await p.locator('[role="dialog"][data-onboarding]').getAttribute('data-card', { timeout: 1_000 })) === 'done',
    );
    page = resumed.value;
    const cards = page ? await page.evaluate(() => window.__cards) : null;
    const behind = page ? await rowState(page) : null;
    check(
      `${T}: the tab opens again with the onboarding at its connect card, which moves on by itself to the last one once connected; the flag gone from the address`,
      second.restarted.ok &&
        resumed.ok &&
        cards?.[0] === 'connect' &&
        cards.at(-1) === 'done' &&
        !cards.includes('what') &&
        behind === 'ready' &&
        page.url() === `${base}#/settings/projects`,
      JSON.stringify({ restartedIn: second.restarted.ms, resumedIn: resumed.ms, cards, behind, url: page?.url() }),
    );
    if (page) await shoot(page, 'grant-connect-onboarding-done.png');
    await markBoot(ctx, id, 'after');
    await sleep(3_000);
    const settledAgain = await records(ctx, id);
    const stillAgain = await workerSees(ctx, id);
    check(
      `${T}: the onboarding’s grant restarts once too — the same extension three seconds later, no record left, none failed`,
      second.started.length === 1 &&
        stillAgain?.boot === 'after' &&
        settledAgain?.record === null &&
        settledAgain.failed === null,
      JSON.stringify({ workers: second.started.length, boot: stillAgain?.boot, ...settledAgain }),
    );
    second.stop();
    check(`${T}: no console error or page error`, errors.length === 0, errors.join(' | '));
  } catch (error) {
    check(`${T}: the part runs to its end`, false, String(error?.stack ?? error).slice(0, 2_000));
  } finally {
    await ctx.close().catch(() => undefined);
    rmSync(profile, { recursive: true, force: true });
    rmSync(ext, { recursive: true, force: true });
  }
};
