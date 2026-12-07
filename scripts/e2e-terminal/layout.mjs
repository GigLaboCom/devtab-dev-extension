// The terminal's layout between visits (step 16), in the Terminal section of the built extension with the scripted
// companion's shell stand-in (scripts/e2e-projects/terminalMethods.mjs): run by ./section.mjs in its browser after the
// panes' sessions (./sessions.mjs), the Pro build first, then the free build. What reached the companion is read from
// the fake host's log (log.jsonl: each frame in, the parameters of `terminal.attach` and `terminal.end`); a pane's text
// from the page's own module (its `pane_text`); the lines over the workspace from the section's frame. The sessions live
// in the companion, not in the host Chrome starts: a host started after the port was lost finds the sessions the other
// left (fake-host.mjs, `terminal-sessions.json`).
//
// Pro: the line about the sessions' lifetime until ×; `hello` in two panes, a reload — the same panes, `hello` in both;
// a second Chrome tab while the first is open starts afresh; the first tab closed, a new one — the layout comes back
// with «Restored the terminals from your last visit.»; the port lost (`exit`) and the host back — the panes go on where
// they were fed, no `hello` twice; the companion started again (`terminalRestart`) and a reload — the panes come back
// without a stream (their line «no longer running»), Enter opens a shell. Free: the free words of the lifetime; a
// reload brings the panes back; a tab gone to another section keeps its session when the terminal opens in another tab,
// and has its pane back when it returns; a closed tab's session is ended by the next tab (`terminal.end`), with the line
// and the quiet Pro line. Screenshots: terminal-layout-*.png.

/* global document, chrome, location -- page.evaluate callbacks run in the pages */

/** Only against a hang: what the page and the companion do in a few turns. */
const STEP_TIMEOUT_MS = 10_000;
/** «Split right»'s direct key: ⌘D on a Mac (the page sees the system's keys), Alt+Shift+= elsewhere. */
const SPLIT_RIGHT = process.platform !== 'darwin' ? 'Alt+Shift+Equal' : 'Meta+KeyD';
/** Only against a hang: the page's port comes back to a new host (the worker's own pauses, ATTACH_AGAIN_MS). */
const RECONNECT_TIMEOUT_MS = 30_000;

const LIFETIME =
  'Sessions run in the companion: they keep running when you close this tab and end when the companion stops.';
const LIFETIME_FREE =
  'Sessions run in the companion. Reloading this tab brings them back; sessions from a closed tab end the next time you open the terminal.';
const RESTORED = 'Restored the terminals from your last visit.';
const ENDED_ONE = 'Ended 1 terminal session left from a closed tab.';
const PRO_LINE = 'Bringing terminals back after closing the tab is part of Pro.';

/** The helpers over one browser of ./section.mjs. */
const helpers = ({ sleep, logOf, open, frameOf, pageFrame, reach, moduleReady, local }) => {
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
  const textOf = (page, pane) => pageFrame(page).evaluate(p => globalThis.__term.pane_text(p), pane);
  const lines = async (page, pane) =>
    (await textOf(page, pane))
      .split('\n')
      .map(line => line.trimEnd())
      .filter(Boolean);
  const lastLine = async (page, pane) => (await lines(page, pane)).at(-1) ?? '';
  /** The shown tab's panes. */
  const shownPanes = async page => {
    const now = await stateOf(page);
    return now.tabs[now.activeTab]?.panes ?? [];
  };
  /** The shown tab's panes once there are `count` of them (the layout came back), else as they are. */
  const panesWhen = async (page, count) => {
    await until(async () => (await shownPanes(page)).length === count);
    return shownPanes(page);
  };
  const clickCanvas = async (page, fx = 0.25, fy = 0.5) => {
    const canvas = frameOf(page).locator('canvas');
    const box = await canvas.boundingBox();
    await canvas.click({ position: { x: Math.round(box.width * fx), y: Math.round(box.height * fy) } });
  };
  const typeLine = async (page, line) => {
    await page.keyboard.type(line);
    await page.keyboard.press('Enter');
  };
  const methods = (from, method) =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.method === method);
  const line = (page, kind) => frameOf(page).locator(`[data-terminal-line="${kind}"]`);
  const lineText = async (page, kind) =>
    (await line(page, kind).count()) ? (await line(page, kind).innerText()).replace(/\s+/g, ' ').trim() : '';
  /** The section allowed, the module ready and reached from the test. */
  const ready = async page => {
    const seen = await reach(page, 'allow');
    return seen.reached && (await moduleReady(page)) && (await withModule(page));
  };
  /** The Chrome tab's workspace (the frame's sessionStorage) and its layout as kept now. */
  const keptLayout = async page => {
    const workspace = await pageFrame(page).evaluate(() => sessionStorage.getItem('terminalWorkspace'));
    const { terminalLayouts } = await page.evaluate(() => chrome.storage.local.get('terminalLayouts'));
    return { workspace, layout: terminalLayouts?.layouts?.[workspace] ?? null };
  };
  const panesOf = node => (node ? ('pane' in node ? [node] : [...panesOf(node.first), ...panesOf(node.second)]) : []);
  /** Waits until the kept layout's panes have these many sessions. */
  const keptWith = (page, count) =>
    until(async () => {
      const { layout } = await keptLayout(page);
      return layout?.tabs.flatMap(t => panesOf(t.root)).filter(p => p.session).length === count;
    });
  /** The line about the lifetime closed or not, from a page of the extension that is not the terminal's. */
  const told = (extension, value) =>
    local(
      extension,
      v =>
        // The help's first line stays closed here (./help.mjs shows it).
        v
          ? chrome.storage.local.set({ terminalToldLifetime: true, terminalToldHelp: true })
          : chrome.storage.local
              .remove('terminalToldLifetime')
              .then(() => chrome.storage.local.set({ terminalToldHelp: true })),
      value,
    );
  /**
   * The layouts the checks before left go: the scripted companion numbers its sessions from the first again in a new
   * mode, so a layout left by them could name a session of this part (the companion's own ids do not come back).
   */
  const forgetLayouts = extension => local(extension, () => chrome.storage.local.remove('terminalLayouts'));
  const reload = async page => {
    await page.reload();
    await page.locator('iframe[src*="/src/terminal/index.html"]').waitFor({ timeout: STEP_TIMEOUT_MS });
  };
  return {
    until,
    withModule,
    stateOf,
    textOf,
    lines,
    lastLine,
    shownPanes,
    panesWhen,
    clickCanvas,
    typeLine,
    methods,
    line,
    lineText,
    ready,
    keptLayout,
    panesOf,
    keptWith,
    told,
    forgetLayouts,
    reload,
    open,
  };
};

/**
 * The mode set and every host running let go, not one: with two builds loaded each worker has a host of its own, and a
 * command is taken by whichever host sees it first. A host started before the mode was set is told to exit until none
 * is left; each worker wins its port back from a host with the new mode.
 */
const freshEveryHost = async ({ freshMode, command, logOf, sleep }, mode) => {
  const since = Date.now();
  await freshMode(mode);
  for (let round = 0; round < 8; round++) {
    const running = new Map();
    for (const r of logOf())
      if (r.event === 'start') running.set(r.pid, r.at);
      else if (r.event === 'exit') running.delete(r.pid);
    if (![...running.values()].some(at => at < since)) return true;
    const from = logOf().length;
    const exited = () =>
      logOf()
        .slice(from)
        .some(r => r.event === 'exit');
    command({ exit: true });
    // Only against a hang: a host takes a command in a few turns of its own.
    for (let i = 0; i < 100 && !exited(); i++) await sleep(100);
  }
  return false;
};

/** `hello` typed in each shown pane: the pane clicked, then the line. */
const helloIn = async (h, page) => {
  const panes = await h.shownPanes(page);
  const fractions = panes.length === 1 ? [0.5] : [0.25, 0.75];
  for (const [index, pane] of panes.entries()) {
    await h.clickCanvas(page, fractions[index]);
    await h.typeLine(page, 'hello');
    await h.until(async () => (await h.lines(page, pane)).includes('$ hello'));
  }
  return panes;
};
const helloCount = async (h, page, pane) => (await h.lines(page, pane)).filter(l => l === '$ hello').length;

export const runLayoutChecks = async deps => {
  const { check, shoot, report, freshMode, command, logOf, id } = deps;
  const h = helpers(deps);
  const result = (report.terminalLayout = {});
  // A new mode: the host started again without the sessions of the checks before, and without their layouts.
  await freshMode({ terminal: 'allow' });
  await h.forgetLayouts(id);

  // ---- the line about the sessions' lifetime, until × -------------------------------------------------------------
  await h.told(id, false);
  let page = await h.open();
  if (!(await h.ready(page))) {
    check('terminal layout: the section allowed, the module ready and reached from the test', false);
    await page.close();
    return;
  }
  const lifetimeShown = await h.until(async () => (await h.lineText(page, 'lifetime')).includes(LIFETIME));
  await h.until(async () => (await h.lastLine(page, 1)) === '$');
  await shoot(page, 'terminal-layout-01-lifetime.png');
  await h.line(page, 'lifetime').getByRole('button', { name: 'Dismiss' }).click();
  const lifetimeGone = await h.until(async () => (await h.line(page, 'lifetime').count()) === 0);
  const toldKept = await page.evaluate(() => chrome.storage.local.get('terminalToldLifetime'));
  check(
    'terminal layout: the line «Sessions run in the companion…» over the workspace; × (Dismiss) takes it away and keeps `terminalToldLifetime`',
    lifetimeShown && lifetimeGone && toldKept.terminalToldLifetime === true,
    JSON.stringify(toldKept),
  );

  // ---- `hello` in two panes, a reload: the same panes, `hello` in both, no shell opened -----------------------------
  await h.clickCanvas(page, 0.5);
  await page.keyboard.press(SPLIT_RIGHT);
  await h.until(async () => (await h.shownPanes(page)).length === 2);
  const two = await h.shownPanes(page);
  await h.until(async () => (await Promise.all(two.map(p => h.lastLine(page, p)))).every(l => l === '$'));
  await helloIn(h, page);
  const keptTwo = await h.keptWith(page, 2);
  const before = await h.keptLayout(page);
  let mark = logOf().length;
  await h.reload(page);
  const backAfterReload = await h.ready(page);
  const panesAfterReload = backAfterReload ? await h.panesWhen(page, 2) : [];
  const helloAfterReload =
    backAfterReload &&
    (await h.until(async () => {
      const counts = await Promise.all(panesAfterReload.map(p => helloCount(h, page, p)));
      return counts.length === 2 && counts.every(n => n === 1);
    }));
  const after = await h.keptLayout(page);
  check(
    'terminal layout: `hello` in two panes, a reload — the same two panes, `hello` in each (the companion’s buffer replayed), attached (`terminal.attach` ×2), no `terminal.open`',
    keptTwo &&
      helloAfterReload &&
      JSON.stringify(panesAfterReload) === JSON.stringify(two) &&
      after.workspace === before.workspace &&
      h.methods(mark, 'terminal.attach').length === 2 &&
      h.methods(mark, 'terminal.open').length === 0,
    `${JSON.stringify(panesAfterReload)}; ${h.methods(mark, 'terminal.attach').length} attach, ${h.methods(mark, 'terminal.open').length} open`,
  );
  await shoot(page, 'terminal-layout-02-reloaded.png');

  // ---- a second Chrome tab while the first is open: the first's workspace is held, the second starts afresh --------
  mark = logOf().length;
  const second = await h.open();
  const secondReady = await h.ready(second);
  const secondFresh =
    secondReady &&
    (await h.until(async () => (await h.lastLine(second, 1)) === '$')) &&
    (await h.shownPanes(second)).length === 1;
  const secondWorkspace = secondReady ? (await h.keptLayout(second)).workspace : null;
  check(
    'terminal layout: a second Chrome tab while the first is open — a workspace of its own, one new shell (`terminal.open`), no «Restored…»',
    secondFresh &&
      secondWorkspace !== before.workspace &&
      h.methods(mark, 'terminal.open').length === 1 &&
      (await h.line(second, 'restored').count()) === 0,
    `${secondWorkspace} vs ${before.workspace}`,
  );
  // Its shell exits: its workspace is empty, its record goes — the first tab's layout is the one left behind.
  await h.clickCanvas(second, 0.5);
  await h.typeLine(second, 'exit');
  await h.until(async () => (await h.stateOf(second)).tabs.length === 0);
  await h.until(async () => (await h.keptLayout(second)).layout === null);
  await second.close();

  // ---- the first tab closed, a new one: its layout comes back with «Restored…» -------------------------------------
  await page.close();
  mark = logOf().length;
  page = await h.open();
  const adoptedReady = await h.ready(page);
  const restoredLine =
    adoptedReady && (await h.until(async () => (await h.lineText(page, 'restored')).includes(RESTORED)));
  const adoptedPanes = adoptedReady ? await h.panesWhen(page, 2) : [];
  const adoptedHello =
    adoptedReady &&
    (await h.until(async () => (await Promise.all(adoptedPanes.map(p => helloCount(h, page, p)))).every(n => n === 1)));
  check(
    'terminal layout (Pro): the Chrome tab closed, `#/terminal` in a new one — the layout back (two panes, `hello` in each, `terminal.attach` ×2, no `terminal.open`), the line «Restored the terminals from your last visit.»',
    restoredLine &&
      adoptedHello &&
      adoptedPanes.length === 2 &&
      h.methods(mark, 'terminal.attach').length === 2 &&
      h.methods(mark, 'terminal.open').length === 0,
    `${await h.lineText(page, 'restored')}; ${JSON.stringify(adoptedPanes)}`,
  );
  await shoot(page, 'terminal-layout-03-restored.png');

  // ---- the port lost (`exit`): the host back, the panes go on where they were fed ----------------------------------
  const starts = () => logOf().filter(r => r.event === 'start').length;
  const startsBefore = starts();
  mark = logOf().length;
  command({ exit: true });
  const hostBack = await h.until(() => starts() > startsBefore, RECONNECT_TIMEOUT_MS);
  // Each pane's session attached again from where it was fed (a stream tried while the port was down may come twice).
  const resumed = await h.until(
    () =>
      new Set(
        h
          .methods(mark, 'terminal.attach')
          .filter(r => (r.params?.from ?? 0) > 0)
          .map(r => r.params.session),
      ).size === 2,
    RECONNECT_TIMEOUT_MS,
  );
  await h.clickCanvas(page, 0.25);
  await h.typeLine(page, 'after');
  const typedAfter = await h.until(async () => (await h.lines(page, adoptedPanes[0])).includes('$ after'));
  const once = await Promise.all(adoptedPanes.map(p => helloCount(h, page, p)));
  result.reconnect = { attach: h.methods(mark, 'terminal.attach').map(r => r.params) };
  check(
    'terminal layout: the port lost (`cmd exit`), the host back — each pane attached again from where it was fed (`from` > 0), no `hello` twice; typing goes on',
    hostBack && resumed && typedAfter && once.every(n => n === 1),
    `${JSON.stringify(result.reconnect.attach)}; hello ${JSON.stringify(once)}`,
  );

  // ---- the companion started again, a reload: the panes back without a stream; Enter — a new shell -----------------
  mark = logOf().length;
  command({ terminalRestart: true });
  await h.until(() => starts() > startsBefore + 1, RECONNECT_TIMEOUT_MS);
  // The page before the reload tries its streams again and hears `session-gone` (step 14): both, before the reload.
  await h.until(() => h.methods(mark, 'terminal.attach').length >= 2, RECONNECT_TIMEOUT_MS);
  mark = logOf().length;
  await h.reload(page);
  const goneReady = await h.ready(page);
  const gonePanes = goneReady ? await h.panesWhen(page, 2) : [];
  await h.until(() => h.methods(mark, 'terminal.state').length > 0);
  await shoot(page, 'terminal-layout-04-gone.png');
  const quietBefore = h.methods(mark, 'terminal.attach').length + h.methods(mark, 'terminal.open').length;
  await h.clickCanvas(page, 0.25);
  const afterEnter = logOf().length;
  await page.keyboard.press('Enter');
  const reborn = await h.until(
    async () => h.methods(afterEnter, 'terminal.open').length === 1 && (await h.lastLine(page, gonePanes[0])) === '$',
  );
  check(
    'terminal layout: `cmd terminalRestart`, a reload — the two panes back with the line «This session is no longer running…» (no `terminal.attach`, no shell by itself); Enter — a new shell, `$ `',
    goneReady && gonePanes.length === 2 && quietBefore === 0 && reborn,
    `${JSON.stringify(gonePanes)}; ${quietBefore} attach/open before Enter`,
  );
  await page.close();
};

/** The free build (`edition:fixedFree`, its own id): the words of the lifetime, a reload, a closed tab's sessions ended. */
export const runFreeLayoutChecks = async (deps, freeId) => {
  const { check, shoot, logOf } = deps;
  const h = helpers(deps);
  const open = () => h.open(freeId);
  // The Pro build's worker keeps its host too: both are let go, so the free build's host has the new mode.
  await freshEveryHost(deps, { terminal: 'allow' });
  await h.forgetLayouts(freeId);
  await h.told(freeId, false);

  let page = await open();
  if (!(await h.ready(page))) {
    check('terminal layout (free): the section allowed, the module ready', false);
    await page.close();
    return;
  }
  const freeWords = await h.until(async () => (await h.lineText(page, 'lifetime')).includes(LIFETIME_FREE));
  check(
    'terminal layout (free): the line about the sessions’ lifetime in the free words (a reload brings them back, a closed tab’s end next time)',
    freeWords,
    await h.lineText(page, 'lifetime'),
  );
  await h.line(page, 'lifetime').getByRole('button', { name: 'Dismiss' }).click();
  await h.until(async () => (await h.lastLine(page, 1)) === '$');
  await helloIn(h, page);
  await h.keptWith(page, 1);
  const session = (await h.keptLayout(page)).layout?.tabs.flatMap(t => h.panesOf(t.root))[0]?.session ?? null;
  let mark = logOf().length;
  await h.reload(page);
  const back = (await h.ready(page)) && (await h.until(async () => (await helloCount(h, page, 1)) === 1));
  check(
    'terminal layout (free): a reload of the same tab — the pane back with `hello` (attached), nothing ended',
    back && h.methods(mark, 'terminal.attach').length === 1 && h.methods(mark, 'terminal.end').length === 0,
    `${h.methods(mark, 'terminal.attach').length} attach, ${h.methods(mark, 'terminal.end').length} end`,
  );

  // ---- the tab goes to another section: the terminal in another tab ends nothing; back, the pane is there ----------
  await page.evaluate(() => (location.hash = '#/history'));
  await page
    .locator('iframe[src*="/src/terminal/index.html"]')
    .waitFor({ state: 'detached', timeout: STEP_TIMEOUT_MS });
  mark = logOf().length;
  const other = await open();
  const otherFresh = (await h.ready(other)) && (await h.until(async () => (await h.lastLine(other, 1)) === '$'));
  const endedMeanwhile = h.methods(mark, 'terminal.end').length;
  const noClosedLine = (await h.line(other, 'closed-tab').count()) === 0;
  // Its shell exits: its record goes, nothing of it is left for the next tab.
  await h.clickCanvas(other, 0.5);
  await h.typeLine(other, 'exit');
  await h.until(() => h.methods(mark, 'terminal.end').length === endedMeanwhile + 1);
  await other.close();
  const comingBack = logOf().length;
  await page.evaluate(() => (location.hash = '#/terminal'));
  await page.locator('iframe[src*="/src/terminal/index.html"]').waitFor({ timeout: STEP_TIMEOUT_MS });
  const backInSection = (await h.ready(page)) && (await h.until(async () => (await helloCount(h, page, 1)) === 1));
  check(
    'terminal layout (free): the tab goes to another section, the terminal in another tab — nothing ended, no «Ended…», a shell of its own; the tab back in the section — its pane with `hello` (attached)',
    otherFresh &&
      endedMeanwhile === 0 &&
      noClosedLine &&
      backInSection &&
      h.methods(comingBack, 'terminal.attach').length === 1,
    `${endedMeanwhile} end; ${h.methods(comingBack, 'terminal.attach').length} attach back`,
  );

  await page.close();
  mark = logOf().length;
  page = await open();
  const nextReady = await h.ready(page);
  const ended = await h.until(() =>
    h.methods(mark, 'terminal.end').some(r => r.params?.session === session && session !== null),
  );
  const closedLine =
    nextReady && (await h.until(async () => (await h.lineText(page, 'closed-tab')).includes(ENDED_ONE)));
  const quiet = closedLine
    ? await h.line(page, 'closed-tab').locator('[data-pro-line="terminalRestoreAfterClose"]').innerText()
    : '';
  const fresh = nextReady && (await h.until(async () => (await h.lastLine(page, 1)) === '$'));
  await shoot(page, 'terminal-layout-05-free-closed-tab.png');
  check(
    'terminal layout (free): the tab closed, a new one — the closed tab’s session ended (`terminal.end` in log.jsonl), the line «Ended 1 terminal session…» with the quiet Pro line; the new tab starts afresh',
    ended && closedLine && quiet === PRO_LINE && fresh && (await h.line(page, 'restored').count()) === 0,
    `${await h.lineText(page, 'closed-tab')}; ${JSON.stringify(h.methods(mark, 'terminal.end').map(r => r.params))}`,
  );
  await page.close();
};
