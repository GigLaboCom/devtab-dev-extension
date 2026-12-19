// What every onboarding's e2e module (scripts/e2e-onboarding/<id>.mjs, run by scripts/e2e-onboarding.mjs) shares: a
// browser of its own with a copy of the checks' build (the sections' onboardings only on request, seam
// `OnboardingAutoShow`), the scripted companion (scripts/e2e-projects/fake-host.mjs, steered by its folder), and the
// frame read as a person meets it.
//
//   const kit = await openKit({ chromium, dist, name: 'companion', mode: { mode: 'fresh' }, granted: false });
//   const page = await kit.open('#/settings/projects');
//   await kit.autoShow(page, true);                 // the real first visit, on the same build (only this variant reads it)
//   const frame = kit.frame(page);                  // the open onboarding: { dialog, card(), title(), said(), press(name) }
//   kit.setMode({ mode: 'empty' }); await kit.freshMode({ mode: 'normal' }); kit.command({ terminalPosition: 'allow' });
//   kit.unregisterHost(); kit.registerHost();       // the companion not installed, then installed
//   await kit.grant();                              // Chrome's permission granted (the extension's pages close)
//   await kit.close();
//
// The browser is headless Chrome for Testing in a throwaway profile; the fake host is registered only in that profile's
// NativeMessagingHosts/; the page's clipboard is a recording stand-in (`kit.copied(page)`), never the machine's.
// `granted: true` installs the copy with `nativeMessaging` granted (installed with it required, then reloaded as built:
// Chrome keeps the grant — the Projects e2e's way); `granted: false` leaves it optional, for the onboarding to ask.

/* global document, window, chrome, getComputedStyle -- page.evaluate callbacks run in the pages */

import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGranted } from '../e2e-terminal/section.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const HOST_NAME = 'dev.devtab.companion';
/** Only against a hang: a state reached through the worker and the host. */
export const STATE_TIMEOUT_MS = 20_000;
/** The stored switch the checks' variant reads (extension/src/onboarding/onRequest.ts). */
export const AUTO_SHOW_KEY = 'onboarding.autoShow';
/** The onboardings' records (extension/src/app/onboarding/store.ts). */
export const ONBOARDING_KEY = 'onboarding';

const sleep = ms => new Promise(r => setTimeout(r, ms));

export const openKit = async ({ chromium, dist, name, mode = {}, granted = true }) => {
  const state = join(ROOT, '.state/e2e');
  mkdirSync(state, { recursive: true });
  const ext = join(state, `onboarding-${name}-ext`);
  rmSync(ext, { recursive: true, force: true });
  cpSync(dist, ext, { recursive: true });
  const host = join(state, `onboarding-${name}-host`);
  rmSync(host, { recursive: true, force: true });
  mkdirSync(host, { recursive: true });
  const profile = mkdtempSync(join(state, `onboarding-${name}-profile-`));

  const setMode = m => {
    rmSync(join(host, 'terminal-position'), { force: true });
    rmSync(join(host, 'terminal-sessions.json'), { force: true });
    writeFileSync(join(host, 'mode.json'), JSON.stringify({ mode: 'normal', ...m }));
  };
  let commands = 0;
  const command = c => writeFileSync(join(host, `cmd-${String(++commands).padStart(4, '0')}.json`), JSON.stringify(c));
  const logOf = () =>
    existsSync(join(host, 'log.jsonl'))
      ? readFileSync(join(host, 'log.jsonl'), 'utf8')
          .split('\n')
          .slice(0, -1)
          .filter(Boolean)
          .map(line => JSON.parse(line))
      : [];
  const starts = () => logOf().filter(r => r.event === 'start').length;
  const alive = () => {
    const running = new Set();
    for (const r of logOf())
      if (r.event === 'start') running.add(r.pid);
      else if (r.event === 'exit') running.delete(r.pid);
    return running.size;
  };
  /** The host set to `m`, and the one running let go: the worker wins its port back from a host with the new mode. */
  const freshMode = async m => {
    setMode(m);
    if (!alive()) return;
    const before = starts();
    command({ exit: true });
    for (let i = 0; i < 100 && starts() <= before; i++) await sleep(100);
  };
  const wrapper = join(host, 'host.sh');
  writeFileSync(
    wrapper,
    `#!/bin/sh\nDEVTAB_FAKE_HOST_DIR='${host}' exec '${process.execPath}' '${join(ROOT, 'scripts/e2e-projects/fake-host.mjs')}' "$@"\n`,
    { mode: 0o755 },
  );
  setMode(mode);

  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--enable-unsafe-extension-debugging', '--lang=en-US'],
    viewport: { width: 1280, height: 860 },
    colorScheme: 'light',
  });
  // The page's clipboard: a recording stand-in in every page of this browser.
  await ctx.addInitScript(() => {
    window.__copied = [];
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: text => {
          window.__copied.push(text);
          return Promise.resolve();
        },
        readText: () => Promise.resolve(''),
      },
    });
  });
  const errors = [];
  const cdp = await ctx.browser().newBrowserCDPSession();
  const id = granted ? await loadGranted(cdp, ext) : (await cdp.send('Extensions.loadUnpacked', { path: ext })).id;
  const hostManifest = join(profile, 'NativeMessagingHosts', `${HOST_NAME}.json`);
  /** The fake host's manifest in the throwaway profile: Chrome finds the companion (or, removed, does not). */
  const registerHost = () => {
    mkdirSync(join(profile, 'NativeMessagingHosts'), { recursive: true });
    writeFileSync(
      hostManifest,
      JSON.stringify({
        name: HOST_NAME,
        description: 'fake companion for the onboarding e2e',
        path: wrapper,
        type: 'stdio',
        allowed_origins: [`chrome-extension://${id}/`],
      }),
    );
  };
  const unregisterHost = () => rmSync(hostManifest, { force: true });
  registerHost();
  const base = `chrome-extension://${id}/src/app/index.html`;

  /** The main page at `hash`, its console errors kept in `errors`. */
  const open = async (hash = '#/') => {
    const page = await ctx.newPage();
    page.on('console', m => m.type() === 'error' && errors.push(`${m.text()} (${m.location()?.url ?? ''})`));
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(`${base}${hash}`);
    await page.locator('#root > *').first().waitFor({ timeout: STATE_TIMEOUT_MS });
    return page;
  };
  const storage = {
    get: (page, key) => page.evaluate(k => chrome.storage.local.get(k).then(v => v[k]), key),
    set: (page, items) => page.evaluate(i => chrome.storage.local.set(i), items),
    remove: (page, key) => page.evaluate(k => chrome.storage.local.remove(k), key),
  };

  /** The open onboarding as a person meets it. */
  const frame = page => {
    const dialog = page.locator('[role="dialog"][data-onboarding]');
    return {
      dialog,
      /** Waits until it is open (or, with `false`, closed); whether it was. */
      open: (shown = true, timeout = STATE_TIMEOUT_MS) =>
        dialog
          .waitFor({ state: shown ? 'visible' : 'detached', timeout })
          .then(() => true)
          .catch(() => false),
      id: () => dialog.getAttribute('data-onboarding'),
      card: () => dialog.getAttribute('data-card'),
      /** Waits until the card shown is `card`; whether it was. */
      reach: (card, timeout = STATE_TIMEOUT_MS) =>
        page
          .waitForFunction(
            c => document.querySelector('[role="dialog"][data-onboarding]')?.getAttribute('data-card') === c,
            card,
            { timeout },
          )
          .then(() => true)
          .catch(() => false),
      title: () => dialog.locator('[data-current] [data-onboarding-title]').innerText(),
      text: async () => (await dialog.locator('[data-current]').innerText()).replace(/\s+/g, ' ').trim(),
      said: () => dialog.locator('[data-onboarding-said]').innerText(),
      /** The dialog's accessible name: the text of what `aria-labelledby` names. */
      name: () =>
        dialog.evaluate(d =>
          (d.getAttribute('aria-labelledby') ?? '')
            .split(' ')
            .map(i => document.getElementById(i)?.textContent ?? '')
            .join(' '),
        ),
      button: kind => dialog.locator(`[data-onboarding-button="${kind}"]`),
      press: kind => dialog.locator(`[data-onboarding-button="${kind}"]`).click(),
      dots: () =>
        dialog
          .locator('.kit-onboarding-dot')
          .evaluateAll(ds => ds.map(d => ({ label: d.textContent, current: d.getAttribute('aria-current') }))),
      /** Waits until the card shown says `text` somewhere; whether it did. */
      says: (text, timeout = STATE_TIMEOUT_MS) =>
        page
          .waitForFunction(
            t =>
              (document.querySelector('[role="dialog"][data-onboarding] [data-current]')?.textContent ?? '').includes(
                t,
              ),
            text,
            { timeout },
          )
          .then(() => true)
          .catch(() => false),
      /**
       * The heights of every card and of the cards' cell (inside its padding): the frame is as high as its highest card.
       */
      heights: () =>
        dialog.evaluate(d => {
          const cell = d.querySelector('.kit-onboarding-cards');
          const style = cell ? getComputedStyle(cell) : null;
          return {
            cell: cell
              ? cell.getBoundingClientRect().height - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
              : 0,
            cards: [...d.querySelectorAll('.kit-onboarding-card')].map(c => c.getBoundingClientRect().height),
            dialog: d.getBoundingClientRect().height,
          };
        }),
    };
  };

  return {
    ctx,
    id,
    base,
    errors,
    open,
    storage,
    frame,
    setMode,
    command,
    freshMode,
    logOf,
    /** Turns the real first visit on (or off) in the checks' build: only its variant reads the switch. */
    autoShow: (page, on) => storage.set(page, { [AUTO_SHOW_KEY]: on }),
    /** The onboardings' records (`{ [id]: { outcome, step, card, version, at } }`). */
    records: async page => (await storage.get(page, ONBOARDING_KEY)) ?? {},
    /** Forgets every onboarding's record, or one. */
    forget: async (page, onboarding) => {
      if (!onboarding) return storage.remove(page, ONBOARDING_KEY);
      const all = (await storage.get(page, ONBOARDING_KEY)) ?? {};
      delete all[onboarding];
      return storage.set(page, { [ONBOARDING_KEY]: all });
    },
    /** The page's language, as Settings → Appearance stores it (`auto` for the browser's); the page reloaded. */
    language: async (page, code) => {
      await page.evaluate(async choice => {
        localStorage.setItem('language-cache', choice);
        await chrome.storage.local.set({ language: choice });
      }, code);
      await page.reload();
      await page.locator('#root > *').first().waitFor({ timeout: STATE_TIMEOUT_MS });
    },
    /** The system's colour scheme (the theme follows it when none is chosen). */
    scheme: (page, colorScheme) => page.emulateMedia({ colorScheme }),
    /** What the page's Copy buttons wrote, oldest first (the stand-in's record). */
    copied: page => page.evaluate(() => window.__copied ?? []),
    registerHost,
    unregisterHost,
    /**
     * The grant a person would give, given the way this e2e can (Chrome's prompt has no answer without a person): the
     * copy reloaded with `nativeMessaging` required, then as built. The extension's pages close with the reload.
     */
    grant: () => loadGranted(cdp, ext),
    /** Takes `nativeMessaging` back, as a person would in chrome://extensions. */
    revoke: page => page.evaluate(() => chrome.permissions.remove({ permissions: ['nativeMessaging'] })),
    async close() {
      await ctx.close().catch(() => undefined);
      rmSync(profile, { recursive: true, force: true });
      rmSync(ext, { recursive: true, force: true });
    },
  };
};
