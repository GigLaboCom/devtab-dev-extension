// Sessions without a view (step 23), in the Terminal section of the built extension with the scripted companion
// (scripts/e2e-projects/terminalMethods.mjs: its sessions' clock moved by `terminalClock`, its time limit, the lease):
// run by ./section.mjs in its browser after the layout's checks, and in the free build after the free layout's. The
// sessions' place — opened by the prefix and `s`, by its address in a new tab, left with «Attach» —, what the time
// limit ends (a program running in it or not) when the companion's clock moves past it, a frozen page that keeps its
// view (DevTools' `Page.setWebLifecycleState`; its stream stays open and the worker's lease names it), the time limit
// set from Settings → Terminal (Pro) or shown with its command (free). Every wait is for something the page or the
// companion does, limited only against a hang — the lease, sent once a minute by the worker, is waited for as a record
// of the host's log. Screenshots: terminal-lost-*.png (the place in the light and the dark theme, and in each position).

/* global document, chrome, location, requestAnimationFrame -- page.evaluate callbacks run in the pages */

import { themeMode } from '../e2e-theme.mjs';

/** Only against a hang: what the page and the companion do in a few turns. */
const STEP_TIMEOUT_MS = 10_000;
/** Only against a hang: the worker leases once a minute (LEASE_INTERVAL_MS), its first one a minute after the stream. */
const LEASE_TIMEOUT_MS = 150_000;
/** The prefix: ⌃⇧Space on a Mac, Ctrl+Shift+Space on Windows and Linux (extension/src/terminal/keys/actions.ts). */
const PREFIX = 'Control+Shift+Space';
/** «Split right»'s direct key: ⌘D on a Mac (the page sees the system's keys), Alt+Shift+= elsewhere. */
const SPLIT_RIGHT = process.platform !== 'darwin' ? 'Alt+Shift+Equal' : 'Meta+KeyD';
/** The time limit of the mode these checks run in: 15 minutes. */
const LOST_AFTER_MS = 900_000;

/** What each part needs of ./section.mjs, and the helpers both parts share. */
const helpers = ({ sleep, logOf, frameOf, freshMode, command }) => {
  /** Polls `test` until it holds or the time is up; whether it held. */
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
  /** The terminal page's frame, whatever its address says after the page (`#sessions` when it opened on the place). */
  const termFrame = page => page.frames().find(f => f.url().split('#')[0].endsWith('/src/terminal/index.html'));
  /** The page's module, imported in the section's frame (the page's own instance: the same module URL). */
  const withModule = page =>
    termFrame(page).evaluate(async () => {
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
  const stateOf = async page => JSON.parse(await termFrame(page).evaluate(() => globalThis.__term.state()));
  const textOf = (page, pane) => termFrame(page).evaluate(p => globalThis.__term.pane_text(p), pane);
  const lastLine = async (page, pane) =>
    (await textOf(page, pane))
      .split('\n')
      .map(line => line.trimEnd())
      .filter(Boolean)
      .at(-1) ?? '';
  const frames = (page, turns = 2) =>
    termFrame(page).evaluate(async n => {
      for (let i = 0; i < n; i++) await new Promise(r => requestAnimationFrame(r));
    }, turns);
  const clickCanvas = async (page, fx = 0.25, fy = 0.5) => {
    const canvas = frameOf(page).locator('canvas');
    const box = await canvas.boundingBox();
    await canvas.click({ position: { x: Math.round(box.width * fx), y: Math.round(box.height * fy) } });
  };
  const typeLine = async (page, line) => {
    await page.keyboard.type(line);
    await page.keyboard.press('Enter');
  };
  const prefixed = async (page, key) => {
    await page.keyboard.press(PREFIX);
    await page.keyboard.press(key);
  };
  const methods = (from, method) =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.method === method);
  const records = (from, event) =>
    logOf()
      .slice(from)
      .filter(r => r.event === event);
  const place = page => frameOf(page).locator('[data-terminal-place="sessions"]');
  /** The place's rows: each session, how it stands, its words, its buttons. */
  const rows = page =>
    place(page)
      .locator('[data-place-row]')
      .evaluateAll(list =>
        list.map(li => ({
          session: li.getAttribute('data-session'),
          row: li.getAttribute('data-place-row'),
          text: (li.textContent ?? '').replace(/\s+/g, ' ').trim(),
          buttons: [...li.querySelectorAll('button')].map(b => `${b.textContent}${b.disabled ? ' (off)' : ''}`),
        })),
      );
  /**
   * The host set to `mode`, and every host the extension `extension` ran before let go: two extensions run a host each
   * once the free build is loaded, and `freshMode`'s one `exit` goes to whichever takes it first. One `exit` at a time,
   * until none of that extension's earlier hosts runs; its worker then wins a port from a host in the new mode.
   */
  const freshFor = async (mode, extension) => {
    const from = logOf().length;
    await freshMode(mode);
    const origin = `chrome-extension://${extension}/`;
    const earlier = () => {
      const running = new Set();
      logOf().forEach((r, i) => {
        if (r.event === 'start' && i < from && r.origin === origin) running.add(r.pid);
        else if (r.event === 'exit') running.delete(r.pid);
      });
      return running.size;
    };
    for (let tries = 0; tries < 10 && earlier() > 0; tries++) {
      const exits = logOf().filter(r => r.event === 'exit').length;
      command({ exit: true });
      await until(() => logOf().filter(r => r.event === 'exit').length > exits);
    }
  };
  /** The focused pane shows its shell's prompt; that pane. */
  const prompted = async page => {
    let pane = null;
    const ok = await until(async () => {
      pane = (await stateOf(page)).focusedPane;
      return pane !== null && (await lastLine(page, pane)) === '$';
    });
    return ok ? pane : null;
  };
  return {
    until,
    termFrame,
    withModule,
    stateOf,
    textOf,
    lastLine,
    frames,
    clickCanvas,
    typeLine,
    prefixed,
    methods,
    records,
    place,
    rows,
    freshFor,
    prompted,
  };
};

export const runLostChecks = async ({
  ctx,
  id,
  check,
  shoot,
  report,
  sleep,
  freshMode,
  command,
  logOf,
  open,
  frameOf,
  reach,
  moduleReady,
}) => {
  const result = (report.terminalLost = {});
  const h = helpers({ sleep, logOf, frameOf, freshMode, command });
  const { until, withModule, textOf, lastLine, frames, clickCanvas, typeLine, prefixed, methods, records } = h;
  await h.freshFor({ terminal: 'allow', terminalLost: { afterMs: LOST_AFTER_MS } }, id);

  // ---- two panes, one closed with «Keep» (Pro's default): cancelled, not ended; the place says «No view since» ------
  let page = await open();
  let seen = await reach(page, 'allow');
  const ready = seen.reached && (await moduleReady(page)) && (await withModule(page));
  check('terminal lost: the section allowed, the module ready and reached from the test', ready);
  if (!ready) {
    await page.close();
    return;
  }
  const one = await h.prompted(page);
  await clickCanvas(page);
  await typeLine(page, 'echo first');
  await page.keyboard.press(SPLIT_RIGHT);
  let two = null;
  const split = await until(async () => {
    const now = await h.stateOf(page);
    two = now.focusedPane;
    return now.tabs[now.activeTab].panes.length === 2 && two !== one && (await lastLine(page, two)) === '$';
  });
  await typeLine(page, 'echo second');
  await until(async () => (await textOf(page, two)).includes('second'));
  let mark = logOf().length;
  await prefixed(page, 'x');
  const closed = await until(async () => (await h.stateOf(page)).tabs[0]?.panes.length === 1);
  await until(() =>
    logOf()
      .slice(mark)
      .some(r => r.event === 'in' && r.type === 'cancel'),
  );
  check(
    'terminal lost (Pro): two panes, one closed with «Keep» — its stream cancelled, no `terminal.end`',
    split &&
      closed &&
      logOf()
        .slice(mark)
        .some(r => r.event === 'in' && r.type === 'cancel') &&
      methods(mark, 'terminal.end').length === 0,
    `${methods(mark, 'terminal.end').length} terminal.end`,
  );
  await clickCanvas(page);
  await prefixed(page, 's');
  const opened = await until(() => h.place(page).isVisible());
  let shown = opened ? await h.rows(page) : [];
  // The address follows the place once the terminal page told the section (`terminal/route`), a message later.
  let address = '';
  const placeAddress = await until(
    async () => (address = await page.evaluate(() => location.hash)) === '#/terminal/sessions',
  );
  check(
    'terminal lost (Pro): prefix s — the sessions’ place: the shown pane «Shown here», the closed one «No view since …», «ends in 15 minutes»; the address `#/terminal/sessions`',
    opened &&
      shown.length === 2 &&
      shown[0].row === 'here' &&
      shown[0].text.includes('Shown here') &&
      shown[1].row === 'without-view' &&
      /No view since \d/.test(shown[1].text) &&
      shown[1].text.includes('ends in 15 minutes') &&
      placeAddress,
    `${JSON.stringify(shown)}; ${address}`,
  );
  result.placeRows = shown.map(r => r.row);
  await frames(page);
  await shoot(page, 'terminal-lost-01-place-allow-light.png');
  // The same place in the dark theme (Appearance → Dark), then the theme as it was.
  const origin = `chrome-extension://${id}`;
  const themeBefore = (await page.evaluate(() => chrome.storage.local.get('theme'))).theme;
  await themeMode(ctx, `${origin}/src/app/index.html`, 'Dark');
  const dark = await frameOf(page)
    .locator('html[data-mode="dark"]')
    .waitFor({ state: 'attached', timeout: STEP_TIMEOUT_MS })
    .then(() => true)
    .catch(() => false);
  await frames(page);
  await shoot(page, 'terminal-lost-02-place-allow-dark.png');
  check('terminal lost: the place follows Appearance → Dark (screenshot light and dark)', dark);
  await page.evaluate(
    before =>
      before === undefined ? chrome.storage.local.remove('theme') : chrome.storage.local.set({ theme: before }),
    themeBefore,
  );
  await frameOf(page).locator('html[data-mode="light"]').waitFor({ state: 'attached', timeout: STEP_TIMEOUT_MS });

  // ---- «Attach»: the session again in a new tab, its screen replayed, no new shell; back to the terminals ----------
  mark = logOf().length;
  await h.place(page).locator('[data-place-row="without-view"]').getByRole('button', { name: 'Attach' }).click();
  let back = null;
  const attached = await until(async () => {
    const now = await h.stateOf(page);
    back = now.focusedPane;
    return now.tabs.length === 2 && back !== null && (await textOf(page, back)).includes('$ echo second');
  });
  const workspaceAddress = await until(
    async () => (await page.evaluate(() => location.hash)) !== '#/terminal/sessions',
  );
  check(
    'terminal lost (Pro): «Attach» — a new tab on the session (`terminal.attach`, no `terminal.open`), its screen replayed; the place closed, the address the workspace’s',
    attached &&
      methods(mark, 'terminal.attach').length === 1 &&
      methods(mark, 'terminal.open').length === 0 &&
      !(await h.place(page).isVisible()) &&
      workspaceAddress,
    `${methods(mark, 'terminal.attach').length} attach, ${methods(mark, 'terminal.open').length} open`,
  );

  // ---- the Chrome tab closed; `#/terminal/sessions` in a new one: both without a view; «Attach» — the same screen ----
  mark = logOf().length;
  await page.close();
  page = await open(id, '#/terminal/sessions');
  seen = await reach(page, 'allow');
  const lostBoth = await until(async () => {
    const now = await h.rows(page);
    return now.length === 2 && now.every(r => r.row === 'without-view');
  });
  shown = await h.rows(page);
  check(
    'terminal lost (Pro): the Chrome tab closed, `#/terminal/sessions` in a new one — both sessions «No view since …», nothing attached or opened before a choice',
    seen.reached &&
      lostBoth &&
      methods(mark, 'terminal.attach').length === 0 &&
      methods(mark, 'terminal.open').length === 0 &&
      methods(mark, 'terminal.end').length === 0,
    JSON.stringify(shown),
  );
  mark = logOf().length;
  await h.place(page).locator('[data-place-row]').first().getByRole('button', { name: 'Attach' }).click();
  const workspace = (await moduleReady(page)) && (await withModule(page));
  let firstBack = null;
  const sameScreen =
    workspace &&
    (await until(async () => {
      const now = await h.stateOf(page);
      firstBack = (now.tabs.find(t => t.panes.length > 0) ?? null)?.panes ?? [];
      for (const pane of firstBack) if ((await textOf(page, pane)).includes('$ echo first')) return true;
      return false;
    }));
  check(
    'terminal lost (Pro): «Attach» in the new tab — the workspace starts, the session in it with its screen (`$ echo first`), attached not opened',
    sameScreen && methods(mark, 'terminal.attach').length >= 1 && methods(mark, 'terminal.open').length === 0,
    `${methods(mark, 'terminal.attach').length} attach, ${methods(mark, 'terminal.open').length} open`,
  );

  // ---- the time limit: a program running in a session without a view, the clock moved past it — ended all the same --
  const shell = await h.prompted(page);
  await clickCanvas(page);
  await typeLine(page, 'busy');
  await until(async () => (await lastLine(page, shell)) === '$ busy');
  mark = logOf().length;
  await prefixed(page, 'x');
  await until(() =>
    logOf()
      .slice(mark)
      .some(r => r.event === 'in' && r.type === 'cancel'),
  );
  await clickCanvas(page);
  await prefixed(page, 's');
  await until(() => h.place(page).isVisible());
  const warned = await until(async () =>
    (await h.rows(page)).some(
      r => r.row === 'without-view' && r.text.includes('is still running · ends in 15 minutes'),
    ),
  );
  await frames(page);
  await shoot(page, 'terminal-lost-03-place-running.png');
  const before = (await h.rows(page)).filter(r => r.row === 'without-view').map(r => r.session);
  mark = logOf().length;
  command({ terminalClock: LOST_AFTER_MS + 60_000 });
  const ended = await until(() => records(mark, 'terminal-clock').length === 1);
  const gone = await until(async () => (await h.rows(page)).every(r => r.row !== 'without-view'));
  const endedRecords = records(mark, 'terminal-lost-ended');
  check(
    'terminal lost: `terminalClock` past 15 minutes — every session without a view ended by the companion, the one with a program running too; their rows gone from the place',
    warned &&
      ended &&
      gone &&
      endedRecords.some(r => r.busy === true) &&
      before.every(session => endedRecords.some(r => r.session === session)),
    JSON.stringify(endedRecords),
  );
  result.lostEnded = endedRecords.length;

  // ---- a frozen page keeps its view: its stream stays open, the worker leases it; the clock moved — not ended -------
  await h.place(page).getByRole('button', { name: 'Back to terminals' }).click();
  await until(async () => !(await h.place(page).isVisible()));
  // The busy session's pane was the workspace's last (the layout taken over showed only it): «New terminal».
  const newTerminal = frameOf(page).getByRole('button', { name: 'New terminal' });
  if ((await h.stateOf(page)).tabs.length === 0 && (await until(() => newTerminal.isVisible())))
    await newTerminal.click();
  const kept = await h.prompted(page);
  await clickCanvas(page);
  mark = logOf().length;
  await page.keyboard.type('k');
  await until(() => records(mark, 'terminal-input').length > 0);
  const attachment = records(mark, 'terminal-input').at(-1)?.attachment;
  const pageCdp = await ctx.newCDPSession(page);
  await pageCdp.send('Page.setWebLifecycleState', { state: 'frozen' });
  mark = logOf().length;
  const leased = await until(
    () => methods(mark, 'terminal.lease').some(r => r.params?.attachments?.includes(attachment)),
    LEASE_TIMEOUT_MS,
  );
  const leaseRecord = methods(mark, 'terminal.lease').at(-1);
  // The companion's clock moves past the limit twice over while the page is frozen; it looks, and says what it ended.
  command({ terminalClock: LOST_AFTER_MS * 2 });
  const looked = await until(() => records(mark, 'terminal-clock').length === 1);
  await pageCdp.send('Page.setWebLifecycleState', { state: 'active' });
  const notEnded = looked && records(mark, 'terminal-clock')[0].ended === 0;
  await page.keyboard.type('x');
  const alive =
    notEnded &&
    records(mark, 'terminal-lost-ended').length === 0 &&
    (await until(async () => (await lastLine(page, kept)).endsWith('kx')));
  check(
    'terminal lost: a frozen page (`Page.setWebLifecycleState` frozen) — the worker’s lease still names its attachment; the clock moved 30 minutes — the session not ended, typing goes on once it thaws',
    leased && alive && methods(mark, 'terminal.end').length === 0,
    `${attachment}; lease ${JSON.stringify(leaseRecord?.params ?? null)}; ${records(mark, 'terminal-lost-ended').length} ended`,
  );
  result.frozen = { leased, alive };
  await pageCdp.detach().catch(() => undefined);

  // ---- the place by position: watch — no «End», the line about allowing it; off — the section's state, no list -----
  command({ terminalPosition: 'watch' });
  await reach(page, 'watch');
  await clickCanvas(page);
  await prefixed(page, 's');
  const watchPlace = await until(() => h.place(page).isVisible());
  const watchRows = watchPlace ? await h.rows(page) : [];
  const watchLine = watchPlace
    ? await h
        .place(page)
        .locator('[data-place-watch-only]')
        .innerText()
        .catch(() => '')
    : '';
  check(
    'terminal lost: watch — the place without «End» or «End all», with «Ending sessions needs the terminal allowed…»',
    watchPlace &&
      watchRows.length > 0 &&
      watchRows.every(r => !r.buttons.some(b => b.startsWith('End'))) &&
      (await h.place(page).locator('[data-place-end-all]').count()) === 0 &&
      watchLine.includes('Ending sessions needs the terminal allowed on this computer'),
    JSON.stringify(watchRows),
  );
  await frames(page);
  await shoot(page, 'terminal-lost-04-place-watch.png');
  command({ terminalPosition: 'off' });
  const off = await reach(page, 'off');
  check(
    'terminal lost: off — the section’s off state in place of the place (no list)',
    off.reached && (await h.place(page).count()) === 0,
    off.text.slice(0, 80),
  );
  await shoot(page, 'terminal-lost-05-place-off.png');
  command({ terminalPosition: 'allow' });
  await reach(page, 'allow');
  await page.close();

  // ---- Settings → Terminal: «End sessions without a view after» — «1 hour», set by the page ------------------------
  const settings = await ctx.newPage();
  await settings.goto(`${origin}/src/app/index.html#/settings/terminal/terminal-lost-after`);
  const row = settings.locator('[data-setting="terminal-lost-after"]');
  const shownValue = await until(async () => (await row.getAttribute('data-value')) === '15m');
  mark = logOf().length;
  await settings.getByRole('combobox', { name: 'End sessions without a view after' }).click();
  await settings.getByRole('option', { name: '1 hour', exact: true }).click();
  const setByPage = await until(() => methods(mark, 'terminal.setLostAfter').some(r => r.params?.after === '1h'));
  const settled = await until(async () => (await row.getAttribute('data-value')) === '1h');
  check(
    'terminal lost (Pro): Settings → Terminal — «End sessions without a view after» shows 15 minutes; «1 hour» — `terminal.setLostAfter {after: "1h"}` (log.jsonl), the row says it',
    shownValue &&
      setByPage &&
      settled &&
      records(mark, 'terminal-lost-after').some(r => r.after === '1h' && r.via === 'page'),
    JSON.stringify(methods(mark, 'terminal.setLostAfter').map(r => r.params)),
  );
  await shoot(settings, 'terminal-lost-06-settings.png');
  await settings.close();
};

export const runFreeLostChecks = async (
  { check, shoot, sleep, freshMode, command, logOf, open, frameOf, reach, moduleReady, ctx },
  freeId,
) => {
  const h = helpers({ sleep, logOf, frameOf, freshMode, command });
  const { until, withModule, lastLine, clickCanvas, typeLine, prefixed, methods } = h;
  await h.freshFor({ terminal: 'allow', terminalLost: { afterMs: LOST_AFTER_MS } }, freeId);

  // ---- free: closing a pane ends its session; the place does not list it -------------------------------------------
  const page = await open(freeId);
  const seen = await reach(page, 'allow');
  const ready = seen.reached && (await moduleReady(page)) && (await withModule(page));
  check('terminal lost (free): the section allowed, the module ready', ready);
  if (!ready) {
    await page.close();
    return;
  }
  await h.prompted(page);
  await clickCanvas(page);
  await page.keyboard.press(SPLIT_RIGHT);
  let two = null;
  await until(async () => {
    const now = await h.stateOf(page);
    two = now.focusedPane;
    return now.tabs[now.activeTab].panes.length === 2 && (await lastLine(page, two)) === '$';
  });
  await typeLine(page, 'echo free');
  const mark = logOf().length;
  await prefixed(page, 'x');
  const ended = await until(() => methods(mark, 'terminal.end').length === 1);
  await clickCanvas(page);
  await prefixed(page, 's');
  const placed = await until(() => h.place(page).isVisible());
  const rows = placed ? await h.rows(page) : [];
  check(
    'terminal lost (free): a pane closed — its session ended (`terminal.end`); the place lists only the pane shown here',
    ended && placed && rows.length === 1 && rows[0].row === 'here',
    JSON.stringify(rows),
  );
  await shoot(page, 'terminal-lost-07-place-free.png');
  await page.close();

  // ---- free: Settings → Terminal shows the time limit with its command and the quiet Pro line; nothing is set -------
  const settingsMark = logOf().length;
  const settings = await ctx.newPage();
  await settings.goto(`chrome-extension://${freeId}/src/app/index.html#/settings/terminal/terminal-lost-after`);
  const row = settings.locator('[data-setting="terminal-lost-after"]');
  const shown = await until(
    async () => ((await row.locator('[data-lost-after-shown]').textContent()) ?? '') === '15 minutes',
  );
  const commandShown = await row.locator('[data-command]').getAttribute('data-command');
  const quiet = await row.locator('[data-pro-line="terminalSwitchInPage"]').innerText();
  check(
    'terminal lost (free): Settings → Terminal — «15 minutes» shown, `devtab terminal lost-after 15m` with «Copy», the quiet Pro line; no list to choose from, nothing set',
    shown &&
      commandShown === 'devtab terminal lost-after 15m' &&
      quiet === 'Changing terminal permissions from here is part of Pro.' &&
      (await row.getByRole('combobox').count()) === 0 &&
      methods(settingsMark, 'terminal.setLostAfter').length === 0,
    `${commandShown}; ${quiet}`,
  );
  await shoot(settings, 'terminal-lost-08-settings-free.png');
  await settings.close();
};
