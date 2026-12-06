// A program that wants attention (step 25), in the Terminal section of the built extension with the scripted
// companion: run by ./section.mjs in its browser after the layout's checks (Pro) and after the free build's (free). The
// companion's shell stand-in prints a signal with `signal <name>` (scripts/e2e-projects/terminalMethods.mjs SIGNALS);
// here the signal goes into a session through the fake host's `terminalOutput` command, so it reaches a pane that is
// out of view (its workspace tab not selected, or the section hidden under Projects). What the page tells is read where
// it shows: the module's state (the tab's mark), the main page's title, the toolbar button's text (`chrome.action`,
// read from a page of the extension), the notification over the section (the terminal page's DOM) and over Projects
// (the main page's), what reached the companion (log.jsonl: `terminal-notify` without the program's words,
// `terminal-open` with `shellMarks`). Web Notifications and Web Audio are recording stand-ins in every frame (an init
// script, as probe 10's node/notification-stub.js): nothing is shown, nothing sounds, the permission is only read —
// DevTools' `Browser.setPermission` grants it for the extension's origin, as the person would. Screenshots:
// terminal-attention-*.png, light and dark.
//
// Headless Chrome keeps every page focused and seen (Playwright's focus emulation): a pane is out of view here by its
// tab or the hidden section, never by the window's focus.

/* global document, window, location, chrome, Notification -- page.evaluate callbacks run in the pages */

import { SIGNALS } from '../e2e-projects/terminalMethods.mjs';

/** Only against a hang: what the page, the worker and the companion do in a few turns. */
const STEP_TIMEOUT_MS = 10_000;
/** The prefix on Windows and Linux (extension/src/terminal/keys/actions.ts). */
const PREFIX = 'Control+Shift+Space';
const PRO_LINE = 'Notifications about terminals are part of Pro.';
// The default light and dark themes (an id the store does not know falls back to them).
const LIGHT = { mode: 'light' };
const DARK = { mode: 'dark' };

/**
 * The recording stand-ins, in every frame before its scripts: `new Notification` writes its title, body and tag down
 * and shows nothing; `requestPermission` asks no one and answers the real state, read at each call; `AudioContext`
 * starts suspended, `resume` wakes it, each tone started writes its frequency down — no sound is made.
 */
export const installAttentionStubs = ctx =>
  ctx.addInitScript(() => {
    const Real = window.Notification;
    const stubs = { notifications: [], audio: [] };
    const real = () => (Real ? Real.permission : 'default');
    class RecordingNotification {
      constructor(title, options = {}) {
        stubs.notifications.push({
          op: 'new Notification',
          title: String(title),
          body: String(options.body ?? ''),
          tag: String(options.tag ?? ''),
        });
        this.onclick = null;
      }
      close() {}
      static get permission() {
        return real();
      }
      static requestPermission() {
        stubs.notifications.push({ op: 'requestPermission', answered: real() });
        return Promise.resolve(real());
      }
    }
    class RecordingAudio {
      constructor() {
        stubs.audio.push({ op: 'new AudioContext' });
        this.state = 'suspended';
        this.currentTime = 0;
        this.destination = {};
      }
      resume() {
        stubs.audio.push({ op: 'resume' });
        this.state = 'running';
        return Promise.resolve();
      }
      close() {
        return Promise.resolve();
      }
      createOscillator() {
        const node = {
          type: 'sine',
          frequency: { value: 0 },
          connect: () => undefined,
          start: () => stubs.audio.push({ op: 'tone', hz: node.frequency.value }),
          stop: () => undefined,
        };
        return node;
      }
      createGain() {
        return { gain: { value: 0 }, connect: () => undefined };
      }
    }
    Object.defineProperty(window, 'Notification', { value: RecordingNotification, configurable: true, writable: true });
    Object.defineProperty(window, 'AudioContext', { value: RecordingAudio, configurable: true, writable: true });
    Object.defineProperty(window, '__attentionStubs', { value: stubs, configurable: false });
  });

/** The helpers over one browser of ./section.mjs. */
const helpers = ({ sleep, logOf, command, open, frameOf, pageFrame, reach, moduleReady, local }) => {
  const until = async (test, ms = STEP_TIMEOUT_MS) => {
    const end = Date.now() + ms;
    for (;;) {
      if (
        await Promise.resolve()
          .then(test)
          .catch(() => false)
      )
        return true;
      if (Date.now() > end) return false;
      await sleep(50);
    }
  };
  /** The page's module, imported in the section's frame (the page's own instance: the same module URL). */
  const withModule = page =>
    pageFrame(page).evaluate(async () => {
      if (globalThis.__term) return true;
      const queue = [...document.querySelectorAll('script[src]')].map(script => script.src);
      const seen = new Set();
      while (queue.length > 0 && seen.size < 500) {
        const url = queue.shift();
        if (seen.has(url)) continue;
        seen.add(url);
        const text = await (await fetch(url)).text();
        if (text.includes('__wbindgen') && text.includes('pane_feed')) {
          globalThis.__term = await import(url);
          return true;
        }
        for (const [, path] of text.matchAll(/["'`](\.{1,2}\/[\w./-]+?\.js)["'`]/g))
          queue.push(new URL(path, url).href);
      }
      return false;
    });
  const stateOf = async page => JSON.parse(await pageFrame(page).evaluate(() => globalThis.__term.state()));
  const act = (page, action) => pageFrame(page).evaluate(a => globalThis.__term.act(JSON.stringify(a)), action);
  const ready = async page => {
    const seen = await reach(page, 'allow');
    return seen.reached && (await moduleReady(page)) && (await withModule(page));
  };
  const clickCanvas = async (page, fx = 0.5, fy = 0.5) => {
    const canvas = frameOf(page).locator('canvas');
    const box = await canvas.boundingBox();
    await canvas.click({ position: { x: Math.round(box.width * fx), y: Math.round(box.height * fy) } });
  };
  const prefixed = async (page, key) => {
    await page.keyboard.press(PREFIX);
    await page.keyboard.press(key);
  };
  /** The sessions the companion opened since the log's line `from` (its note `terminal-open`), in order. */
  const opened = from =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'terminal-open');
  const notified = from =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'terminal-notify');
  /** Signals written by the session's program in one piece of output (the fake host's `terminalOutput`). */
  const signal = (session, ...names) =>
    command({ terminalOutput: { session, text: names.map(name => SIGNALS[name]).join('') } });
  /** The same, taken only by the host of the extension `origin` (`chrome-extension://<id>/`): the other's runs too. */
  const signalFor = (origin, session, ...names) =>
    command({ for: origin, terminalOutput: { session, text: names.map(name => SIGNALS[name]).join('') } });
  /**
   * The toolbar button's text as Chrome holds it (`chrome.action`), read from a page of that extension: its service
   * worker sets it and may be asleep by the time it is read.
   */
  const badge = page => page.evaluate(() => chrome.action.getBadgeText({}));
  const stubs = (page, frame = false) =>
    (frame ? pageFrame(page) : page).evaluate(() => ({
      notifications: window.__attentionStubs?.notifications ?? null,
      audio: window.__attentionStubs?.audio ?? null,
    }));
  /**
   * Merges the notifications' settings into the stored record (each field as the page keeps it), then asks the
   * terminal page's storage once: the change's event reached that page before the answer (one renderer, its messages
   * in order), so the page acts on the new settings from here on.
   */
  const setAttention = async (page, attention) => {
    await page.evaluate(async change => {
      const { terminalSettings } = await chrome.storage.local.get('terminalSettings');
      const record = terminalSettings ?? { version: 1 };
      await chrome.storage.local.set({
        terminalSettings: { ...record, version: 1, attention: { ...(record.attention ?? {}), ...change } },
      });
    }, attention);
    await pageFrame(page)
      ?.evaluate(() => chrome.storage.local.get('terminalSettings'))
      .catch(() => undefined);
  };
  /** DevTools' answer for the permission of Web Notifications on the extension's origin (true, or why not). */
  const permit = (cdp, origin, setting) =>
    cdp.send('Browser.setPermission', { permission: { name: 'notifications' }, setting, origin }).then(
      () => true,
      error => String(error),
    );
  const setTheme = async (page, pref) => {
    await page.evaluate(p => chrome.storage.local.set({ theme: p }), pref);
    await until(async () => (await page.evaluate(() => document.documentElement.dataset.mode)) === pref.mode);
    await until(
      async () => (await pageFrame(page).evaluate(() => document.documentElement.dataset.mode)) === pref.mode,
    );
  };
  const frameToasts = page => frameOf(page).locator('[data-attention-toast]');
  /**
   * Before the terminal's page opens, from a page of the extension that is not it: no layout left by the checks
   * before (the companion numbers its sessions from the first again), nothing the companion said, the line about the
   * sessions' lifetime closed (it is step 16's), the notifications' settings as given.
   */
  const fresh = (extension, attention) =>
    local(
      extension,
      async change => {
        await chrome.storage.local.remove(['terminalLayouts', 'terminalNoticesSeen']);
        const { terminalSettings } = await chrome.storage.local.get('terminalSettings');
        await chrome.storage.local.set({
          terminalToldLifetime: true,
          terminalSettings: { ...(terminalSettings ?? {}), version: 1, attention: change },
        });
      },
      attention,
    );
  return {
    fresh,
    until,
    withModule,
    stateOf,
    act,
    ready,
    clickCanvas,
    prefixed,
    opened,
    notified,
    signal,
    signalFor,
    badge,
    stubs,
    setAttention,
    permit,
    setTheme,
    frameToasts,
    open,
  };
};

/** The mode set and every host running let go (two builds loaded: a host each), as ./layout.mjs does. */
const freshEveryHost = async ({ freshMode, command, logOf, sleep }, mode) => {
  const since = Date.now();
  await freshMode(mode);
  for (let round = 0; round < 8; round++) {
    const running = new Map();
    for (const r of logOf())
      if (r.event === 'start') running.set(r.pid, r.at);
      else if (r.event === 'exit') running.delete(r.pid);
    if (![...running.values()].some(at => at < since)) return;
    const from = logOf().length;
    command({ exit: true });
    // Only against a hang: a host takes a command in a few turns of its own.
    for (
      let i = 0;
      i < 100 &&
      !logOf()
        .slice(from)
        .some(r => r.event === 'exit');
      i++
    )
      await sleep(100);
  }
};

/** Two workspace tabs, each with its shell; the second selected. Their panes and sessions, or null. */
const twoTabs = async (h, page, from) => {
  if (!(await h.ready(page))) return null;
  await h.until(() => h.opened(from).length >= 1);
  await h.clickCanvas(page);
  await h.prefixed(page, 'c');
  const both = await h.until(() => h.opened(from).length >= 2);
  const state = await h.stateOf(page);
  if (!both || state.tabs.length < 2) return null;
  const [first, second] = h.opened(from);
  return {
    pane1: state.tabs[0].panes[0],
    pane2: state.tabs[1].panes[0],
    session1: first.session,
    session2: second.session,
  };
};

export const runAttentionChecks = async deps => {
  const { check, shoot, report, logOf, cdp, id, pageFrame } = deps;
  const h = helpers(deps);
  const result = (report.terminalAttention = {});
  await deps.freshMode({ terminal: 'allow' });
  const origin = `chrome-extension://${id}`;
  const from = logOf().length;

  const themeBefore = await deps.local(id, () => chrome.storage.local.get('theme').then(items => items.theme ?? null));
  await h.fresh(id, {});
  const page = await h.open();
  const tabs = await twoTabs(h, page, from);
  if (!check('terminal attention: two workspace tabs, a shell in each', tabs !== null)) {
    await page.close();
    return;
  }
  const { pane1, pane2, session1, session2 } = tabs;
  await pageFrame(page).evaluate(() => (window.__sameDocument = true));
  result.currentTabFromFrame = await pageFrame(page)
    .evaluate(() => chrome.tabs.getCurrent().then(tab => tab?.id ?? null))
    .catch(error => String(error));

  // ---- a program in the background tab: the tab's mark, `(1)` in the title, `1` on the button, the notification -----
  h.signal(session1, 'osc777');
  const told = await h.until(async () => (await page.title()).startsWith('(1) '));
  let state = await h.stateOf(page);
  const toast = h.frameToasts(page);
  const toastShown = await h.until(async () => (await toast.count()) === 1);
  const toastText = toastShown ? (await toast.innerText()).replace(/\s+/g, ' ').trim() : '';
  const badgeOne = await h.until(async () => (await h.badge(page)) === '1');
  check(
    'terminal attention (Pro): `signal osc777` in the background tab — its mark, `(1) …` in the title, `1` on the button, the notification over the section with the program’s words',
    told &&
      state.tabs[0].attention === 'message' &&
      badgeOne &&
      toastShown &&
      toastText.includes('Build') &&
      toastText.includes('All tests passed') &&
      toastText.includes('Go to terminal'),
    `${await page.title()}; tab 1 ${state.tabs[0].attention}; badge ${await h.badge(page)}; ${toastText}`,
  );
  await shoot(page, 'terminal-attention-01-marks-toast-light.png');
  await h.setTheme(page, DARK);
  await shoot(page, 'terminal-attention-02-marks-toast-dark.png');
  // The notification closed (×): the marks alone.
  await toast.getByRole('button', { name: 'Close notification' }).click();
  await h.until(async () => (await toast.count()) === 0);
  await shoot(page, 'terminal-attention-03-marks-dark.png');
  await h.setTheme(page, LIGHT);
  await shoot(page, 'terminal-attention-04-marks-light.png');

  // ---- the tab selected: everything goes --------------------------------------------------------------------------
  await h.act(page, { action: 'selectTab', index: 0 });
  const cleared = await h.until(
    async () =>
      !(await page.title()).startsWith('(') &&
      (await h.badge(page)) === '' &&
      (await h.stateOf(page)).tabs[0].attention === null,
  );
  check(
    'terminal attention (Pro): the tab selected — its mark, the title’s count and the button’s go',
    cleared,
    `${await page.title()}; badge ${JSON.stringify(await h.badge(page))}`,
  );

  // ---- the section hidden under Projects (kept mounted): the notification over Projects, «Go to terminal» ----------
  await page.evaluate(() => (location.hash = '#/projects'));
  const kept = await h.until(
    async () =>
      (await page
        .locator('[data-terminal-section][data-terminal-shown="false"] iframe[src*="/src/terminal/index.html"]')
        .count()) === 1,
  );
  h.signal(session1, 'osc777');
  const overProjects = page.locator('[data-attention-toast]');
  const shownOverProjects = await h.until(async () => (await overProjects.count()) === 1);
  check(
    'terminal attention (Pro): Projects shown, the section kept mounted and hidden — a program’s notification over Projects; the title says `(1)`',
    kept && shownOverProjects && (await page.title()).startsWith('(1) '),
    `kept ${kept}; ${await page.title()}`,
  );
  await shoot(page, 'terminal-attention-05-toast-projects-light.png');
  await h.setTheme(page, DARK);
  await shoot(page, 'terminal-attention-06-toast-projects-dark.png');
  await page.evaluate(
    before => (before === null ? chrome.storage.local.remove('theme') : chrome.storage.local.set({ theme: before })),
    themeBefore,
  );
  await overProjects.getByRole('button', { name: 'Go to terminal' }).click();
  const back = await h.until(
    async () =>
      (await page.evaluate(() => location.hash)).startsWith('#/terminal') &&
      (await page.locator('[data-terminal-shown="true"]').count()) === 1 &&
      (await h.stateOf(page)).focusedPane === pane1 &&
      !(await page.title()).startsWith('('),
  );
  check(
    'terminal attention (Pro): «Go to terminal» — the section shown again (the same document), the pane selected, the count gone',
    back && (await pageFrame(page).evaluate(() => window.__sameDocument === true)),
    `${await page.evaluate(() => location.hash)}; focused ${(await h.stateOf(page)).focusedPane}`,
  );

  // ---- a system notification from Chrome: the permission granted, the product’s words ----------------------------
  result.permissionGranted = await h.permit(cdp, origin, 'granted');
  await h.setAttention(page, { chrome: true });
  await h.until(async () => (await pageFrame(page).evaluate(() => Notification.permission)) === 'granted');
  h.signal(session2, 'osc777');
  const shownByChrome = await h.until(
    async () => (await h.stubs(page, true)).notifications.filter(n => n.op === 'new Notification').length === 1,
  );
  const [made] = (await h.stubs(page, true)).notifications.filter(n => n.op === 'new Notification');
  check(
    'terminal attention (Pro): «System notifications from Chrome» granted — one `new Notification` titled `Terminal` with the product’s words, not the program’s',
    shownByChrome &&
      made.title === 'Terminal' &&
      !made.body.includes('Build') &&
      !made.body.includes('All tests passed') &&
      made.tag === `devtab-terminal-${session2}`,
    `${JSON.stringify(made ?? null)}; permission ${result.permissionGranted}`,
  );

  // ---- a system notification through the companion: `terminal.notify` without words, `terminalReveal` ------------
  await h.setAttention(page, { chrome: false, companion: true });
  const notifiedFrom = logOf().length;
  h.signal(session2, 'osc777');
  const asked = await h.until(() => h.notified(notifiedFrom).length === 1);
  const [notice] = h.notified(notifiedFrom);
  check(
    'terminal attention (Pro): «System notifications from the companion» — `terminal.notify` for the session, without the program’s words',
    asked && notice.session === session2 && notice.kind === 'message' && notice.text === false,
    JSON.stringify(notice ?? null),
  );
  if (notice) deps.command({ terminalReveal: notice.notice });
  const revealed = await h.until(async () => {
    const now = await h.stateOf(page);
    return now.activeTab === 1 && now.focusedPane === pane2;
  });
  check(
    'terminal attention (Pro): a click on the companion’s notification (`terminal.reveal`) — the pane’s tab selected, the pane focused',
    revealed,
    JSON.stringify(await h.stateOf(page)),
  );
  const seenKept = await page.evaluate(() => chrome.storage.local.get('terminalNoticesSeen'));
  check(
    'terminal attention (Pro): the page keeps what the companion said for Settings (`terminalNoticesSeen`: offered, its menu bar program running)',
    seenKept.terminalNoticesSeen?.offer === 'offered' && seenKept.terminalNoticesSeen?.menuBar === 'running',
    JSON.stringify(seenKept),
  );

  // ---- the sound: woken by a click in the terminal, two tones for an event ------------------------------------------
  await h.setAttention(page, { companion: false, sound: 'notifications' });
  // A click until the stand-in context is woken: the click is the gesture the page waits for.
  const woken = await h.until(async () => {
    if ((await h.stubs(page, true)).audio.some(a => a.op === 'resume')) return true;
    await h.clickCanvas(page);
    return false;
  });
  h.signal(session1, 'osc777');
  const toned = await h.until(async () => (await h.stubs(page, true)).audio.filter(a => a.op === 'tone').length === 2);
  const tones = (await h.stubs(page, true)).audio.filter(a => a.op === 'tone').map(a => a.hz);
  check(
    'terminal attention (Pro): «Sound — For notifications» — the context woken by a click in the terminal, then 880 and 660 Hz for an event (a stand-in: nothing sounds)',
    woken && toned && JSON.stringify(tones) === JSON.stringify([880, 660]),
    JSON.stringify((await h.stubs(page, true)).audio),
  );

  // ---- the toolbar menu: «Terminals waiting» first while something waits -------------------------------------------
  await h.until(async () => ((await h.badge(page)) ?? '') !== '');
  const waiting = await h.badge(page);
  const popup = await deps.ctx.newPage();
  await popup.goto(`chrome-extension://${id}/src/popup/index.html`);
  const firstItem = popup.locator('[data-item]').first();
  const itemShown = await h.until(async () => (await firstItem.getAttribute('data-item')) === 'terminal-attention');
  check(
    'terminal attention (Pro): the toolbar menu starts with «Terminals waiting: {count}» (the button’s count)',
    itemShown && (await firstItem.innerText()).trim() === `Terminals waiting: ${waiting}`,
    `${await firstItem.innerText()}; badge ${waiting}`,
  );
  await popup.close();

  // ---- the shell’s marks by the companion: `terminal.open` with `shellMarks` -----------------------------------------
  await h.setAttention(page, { sound: 'off', shellMarks: 'companion' });
  const openFrom = logOf().length;
  await h.clickCanvas(page);
  await h.prefixed(page, 'c');
  const marked = await h.until(() => h.opened(openFrom).length === 1);
  const keptShell = await h.until(
    async () =>
      (await page.evaluate(() => chrome.storage.local.get('terminalNoticesSeen'))).terminalNoticesSeen?.shell?.marks ===
      'on',
  );
  check(
    'terminal attention (Pro): «Shell integration — Let the companion add it» — `terminal.open` with `shellMarks: true`; its answer kept for Settings',
    marked && h.opened(openFrom)[0].shellMarks === true && keptShell,
    JSON.stringify(h.opened(openFrom)),
  );

  const questions = (await h.stubs(page, true)).notifications.filter(n => n.op === 'requestPermission').length;
  check(
    'terminal attention (Pro): the terminal page never asks for the permission itself (only Settings does, in the person’s click)',
    questions === 0,
    `${questions} question(s)`,
  );
  await h.setAttention(page, { shellMarks: 'off' });
  await h.permit(cdp, origin, 'prompt');
  await page.close();
  await h.fresh(id, {});
};

export const runFreeAttentionChecks = async (deps, freeId) => {
  const { check, shoot, logOf, cdp } = deps;
  const h = helpers(deps);
  await freshEveryHost(deps, { terminal: 'allow' });
  const origin = `chrome-extension://${freeId}`;
  const from = logOf().length;
  const permitted = await h.permit(cdp, origin, 'granted');
  // Every channel on, as a person who had Pro before would have them: the free build tells nothing still.
  await h.fresh(freeId, { chrome: true, companion: true, sound: 'notifications-and-bell', shellMarks: 'companion' });
  let page = await h.open(freeId);
  const tabs = await twoTabs(h, page, from);
  if (!check('terminal attention (free): two workspace tabs, a shell in each', tabs !== null)) {
    await page.close();
    return;
  }
  await h.clickCanvas(page);
  // One piece of output, the bell last: step 11's mark of the bell shows it was read, and what step 25 would have told
  // about the signals before it is decided by then.
  // The full build's worker keeps its host too (it connects again whenever its host exits): the output goes to the free
  // build's host, which has the session.
  h.signalFor(`${origin}/`, tabs.session1, 'osc777', 'blocked', 'finished', 'bel');
  const reached = await h.until(async () => {
    const tab = (await h.stateOf(page)).tabs[0];
    return tab.bell === true;
  });
  const state = await h.stateOf(page);
  const stubs = await h.stubs(page, true);
  check(
    'terminal attention (free): the same signals — only step 11’s marks; no count, no button text, no notification, no sound, nothing asked of the companion',
    reached &&
      !state.tabs[0].attention &&
      !(await page.title()).startsWith('(') &&
      ((await h.badge(page)) ?? '') === '' &&
      stubs.notifications.length === 0 &&
      stubs.audio.length === 0 &&
      (await h.frameToasts(page).count()) === 0 &&
      h.notified(from).length === 0 &&
      h.opened(from).every(r => r.shellMarks === false),
    `${JSON.stringify(state.tabs[0])}; ${JSON.stringify(stubs)}; ${h.notified(from).length} notify; permission ${permitted}`,
  );

  // Not kept under another section: the section goes with its address.
  await page.evaluate(() => (location.hash = '#/projects'));
  const unmounted = await h.until(
    async () => (await page.locator('iframe[src*="/src/terminal/index.html"]').count()) === 0,
  );
  check('terminal attention (free): Projects shown — the section is not kept mounted', unmounted);
  await page.close();

  // Settings → Terminal: the block with the quiet line of Pro; nothing asked.
  page = await deps.ctx.newPage();
  await page.goto(`chrome-extension://${freeId}/src/app/index.html#/settings/terminal`);
  const line = page.locator('[data-pro-line="terminalAttention"]');
  const lined = await h.until(async () => (await line.count()) === 1);
  const asked = (await h.stubs(page)).notifications.filter(n => n.op === 'requestPermission').length;
  check(
    'terminal attention (free): Settings → Terminal → Notifications — the quiet Pro line; the permission never asked',
    lined && (await line.innerText()).includes(PRO_LINE) && asked === 0,
    `${lined ? await line.innerText() : ''}; ${asked} question(s)`,
  );
  if (lined) await line.scrollIntoViewIfNeeded();
  await shoot(page, 'terminal-attention-07-settings-free.png');
  await page.close();
  await h.permit(cdp, origin, 'prompt');
  await h.fresh(freeId, {});
};
