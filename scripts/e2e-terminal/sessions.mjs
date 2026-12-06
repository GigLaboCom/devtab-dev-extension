// The panes and the companion's sessions (step 14), in the Terminal section of the built extension with the scripted
// companion's shell stand-in (scripts/e2e-projects/terminalMethods.mjs: `$ `, echo, `exit`, `fail`, `busy`, `flood N`,
// `size`): run by ./section.mjs in its browser, after the terminal page's own checks. The keys are pressed into the
// section's frame (Playwright's keyboard, Linux's keys: the prefix Ctrl+Shift+Space); what reached the companion is read
// from the fake host's log (log.jsonl: each frame in, each acknowledgement and input by its length); a pane's text from
// the page's own module (its `pane_text`, the visible screen). Two measurements go to the report, not to a check: the
// time from «New terminal» to the first `$ `, and the bytes a second of `flood 3000` with a credit of 4 096 bytes.
// Screenshots: terminal-sessions-*.png.

/* global document, chrome, requestAnimationFrame, window -- page.evaluate callbacks run in the pages */

/** Only against a hang: what the page and the companion do in a few turns. */
const STEP_TIMEOUT_MS = 10_000;
/** The prefix on Windows and Linux (extension/src/terminal/keys/actions.ts). */
const PREFIX = 'Control+Shift+Space';

/** The bytes `flood N` writes after Enter (terminalMethods.mjs): `\r\n`, N lines `line <i>\r\n`, then `$ `. */
const floodBytes = lines => {
  let bytes = 2 + 2;
  for (let i = 1; i <= lines; i++) bytes += `line ${i}\r\n`.length;
  return bytes;
};

export const runSessionChecks = async ({
  check,
  time,
  shoot,
  report,
  sleep,
  freshMode,
  command,
  logOf,
  open,
  frameOf,
  pageFrame,
  reach,
  moduleReady,
}) => {
  const result = (report.terminalSessions = {});
  await freshMode({ terminal: 'allow', terminalLimits: { terminalCreditBytes: 4096 } });
  // The host's log goes on from the checks before: what this part reads starts here.
  const first = logOf().length;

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
  const frames = (page, turns = 2) =>
    pageFrame(page).evaluate(async n => {
      for (let i = 0; i < n; i++) await new Promise(r => requestAnimationFrame(r));
    }, turns);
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
  /** The focused pane's last line that is not empty. */
  const lastLine = async (page, pane) =>
    (await textOf(page, pane))
      .split('\n')
      .map(line => line.trimEnd())
      .filter(Boolean)
      .at(-1) ?? '';
  const focused = async page => (await stateOf(page)).focusedPane;
  /** A pane's grid as a program asks it (XTWINOPS 18), the answer taken here. */
  const gridOf = (page, pane) =>
    pageFrame(page).evaluate(p => {
      const m = globalThis.__term;
      m.pane_take_replies(p);
      m.pane_feed(p, new TextEncoder().encode('\x1b[18t'), performance.now());
      const [, lines, columns] = /\[8;(\d+);(\d+)t/.exec(String.fromCharCode(...m.pane_take_replies(p))) ?? [];
      return { columns: +columns, lines: +lines };
    }, pane);
  /** The section's canvas clicked at a fraction of its size: the pane there takes the focus, the frame the keys. */
  const clickCanvas = async (page, fx = 0.25, fy = 0.5) => {
    const canvas = frameOf(page).locator('canvas');
    const box = await canvas.boundingBox();
    await canvas.click({ position: { x: Math.round(box.width * fx), y: Math.round(box.height * fy) } });
  };
  const typeLine = async (page, line) => {
    await page.keyboard.type(line);
    await page.keyboard.press('Enter');
  };
  /** Whether the page would ask Chrome before leaving: its own `beforeunload` handler, called here. */
  const guarded = page =>
    pageFrame(page).evaluate(() => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    });
  /**
   * Waits until the page knows that the focused session runs a program (it reads `terminal.state` after an Enter):
   * with `whenClosed: end` its `beforeunload` handler holds then. Leaves `whenClosed` as asked (keep: no record).
   * Whether the page came to know it.
   */
  const knowsBusy = async (page, whenClosed) => {
    await page.evaluate(() => chrome.storage.local.set({ terminalSettings: { version: 1, whenClosed: 'end' } }));
    const known = await until(() => guarded(page));
    if (whenClosed === 'keep') {
      await page.evaluate(() => chrome.storage.local.remove('terminalSettings'));
      return known && (await until(async () => !(await guarded(page))));
    }
    return known;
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
  const question = page => frameOf(page).locator('dialog[data-terminal-question]');

  // ---- the first pane gets its shell; `exit` closes it; «New terminal» in the empty workspace -----------------------
  let page = await open();
  let seen = await reach(page, 'allow');
  const ready = seen.reached && (await moduleReady(page)) && (await withModule(page));
  check('terminal sessions: the section allowed, the module ready and reached from the test', ready);
  if (!ready) {
    await page.close();
    return;
  }
  const firstPrompt = await until(async () => (await lastLine(page, 1)) === '$');
  check(
    'terminal sessions: allow — the first pane opens its shell (`terminal.open`, home) and shows `$ `',
    firstPrompt && methods(first, 'terminal.open').length === 1,
    JSON.stringify(await textOf(page, 1)),
  );
  await clickCanvas(page);
  let mark = logOf().length;
  await typeLine(page, 'exit');
  const exited = await until(async () => (await stateOf(page)).tabs.length === 0);
  await until(async () => methods(mark, 'terminal.end').length === 1);
  check(
    'terminal sessions: `exit` — the pane closes, the session’s record goes (`terminal.end`)',
    exited && methods(mark, 'terminal.end').length === 1,
    `${methods(mark, 'terminal.end').length} terminal.end`,
  );
  const newTerminal = frameOf(page).getByRole('button', { name: 'New terminal' });
  const offered = await until(() => newTerminal.isVisible());
  mark = logOf().length;
  const clicked = Date.now();
  if (offered) await newTerminal.click();
  const prompt = await until(async () => {
    const pane = await focused(page);
    return pane !== null && (await lastLine(page, pane)) === '$';
  });
  result.newTerminalToPromptMs = Date.now() - clicked;
  time(
    'terminal: first $ — from «New terminal» to the first `$ ` (a measurement)',
    result.newTerminalToPromptMs,
    5_000,
  );
  check(
    'terminal sessions: the empty workspace offers «New terminal»; it opens a tab whose pane shows `$ `',
    offered && prompt && methods(mark, 'terminal.open').length === 1,
    `${result.newTerminalToPromptMs} ms`,
  );
  await shoot(page, 'terminal-sessions-01-prompt.png');

  // ---- typing, the size, a split ------------------------------------------------------------------------------------
  const one = await focused(page);
  await clickCanvas(page);
  await page.keyboard.type('hello');
  const echoed = await until(async () => (await lastLine(page, one)) === '$ hello');
  check('terminal sessions: `hello` typed — the pane shows `$ hello`', echoed, await lastLine(page, one));
  await page.keyboard.press('Control+C');
  // The page sends a pane's new size `RESIZE_SETTLE_MS` after its grid's last change (extension/src/terminal/resize.ts):
  // a `size` typed before it reaches the companion is answered with the old one. So `size` goes once the companion has
  // the grid the pane has now (log.jsonl: the last `terminal.resize`'s columns and rows since the pane's session
  // opened, else the size it opened with).
  const sizeHeld = () =>
    logOf()
      .slice(mark)
      .filter(r => r.event === 'terminal-open' || (r.event === 'in' && r.method === 'terminal.resize'))
      .map(r => r.params ?? r)
      .at(-1);
  const resized = await until(async () => {
    const now = await gridOf(page, one);
    return sizeHeld()?.columns === now.columns && sizeHeld()?.rows === now.lines;
  });
  await typeLine(page, 'size');
  const grid = await gridOf(page, one);
  const sized = await until(async () => (await textOf(page, one)).includes(`${grid.lines} ${grid.columns}`));
  check(
    'terminal sessions: `size` — the pseudo-terminal’s `<rows> <columns>` is the pane’s grid',
    resized && sized,
    `${grid.lines} ${grid.columns}`,
  );
  mark = logOf().length;
  await page.keyboard.press('Alt+Shift+Equal');
  let two = null;
  const split = await until(async () => {
    const now = await stateOf(page);
    two = now.focusedPane;
    return now.tabs[now.activeTab].panes.length === 2 && two !== one && (await lastLine(page, two)) === '$';
  });
  check(
    'terminal sessions: split right (Alt+Shift+=) — two sessions, the second `terminal.open` like the first',
    split && methods(mark, 'terminal.open').length === 1,
    `${methods(mark, 'terminal.open').length} terminal.open`,
  );

  // ---- `flood 3000` within a credit of 4 096 bytes ---------------------------------------------------------------------
  await clickCanvas(page, 0.75);
  mark = logOf().length;
  await page.keyboard.type('flood 3000');
  const typedFlood = await until(async () => (await lastLine(page, two)) === '$ flood 3000');
  const attachment = records(mark, 'terminal-input').at(-1)?.attachment;
  const floodStart = Date.now();
  await page.keyboard.press('Enter');
  const flooded = await until(async () => {
    const lines = (await textOf(page, two)).split('\n').map(line => line.trimEnd());
    return lines.includes('line 3000') && lines.filter(Boolean).at(-1) === '$';
  }, 60_000);
  const floodMs = Date.now() - floodStart;
  const expected = 2 + 'flood 3000'.length + floodBytes(3000);
  const acked = () =>
    logOf()
      .filter(r => r.event === 'terminal-ack' && r.attachment === attachment)
      .reduce((n, r) => n + r.bytes, 0);
  const allAcked = await until(async () => acked() === expected);
  result.flood = {
    bytes: floodBytes(3000),
    ms: floodMs,
    bytesPerSecond: Math.round(floodBytes(3000) / (floodMs / 1000)),
  };
  console.log(`  flood 3000: ${result.flood.bytes} bytes in ${floodMs} ms — ${result.flood.bytesPerSecond} bytes/s`);
  time(
    'terminal: flood MB/s — `flood 3000` at a credit of 4 096 bytes, from Enter to the last `$ ` (a measurement)',
    floodMs,
    5_000,
    `${(result.flood.bytesPerSecond / 1_000_000).toFixed(3)} MB/s (${result.flood.bytes} bytes)`,
  );
  check(
    'terminal sessions: `flood 3000` at a credit of 4 096 bytes — `line 3000` on the screen, then `$ `; the acknowledgements add up to what the session wrote',
    typedFlood && flooded && allAcked,
    `${acked()} of ${expected} bytes acknowledged by ${attachment}; ${result.flood.bytesPerSecond} bytes/s`,
  );
  await shoot(page, 'terminal-sessions-02-flood.png');
  mark = logOf().length;
  await typeLine(page, 'exit');
  const twoClosed = await until(async () => (await stateOf(page)).tabs[0]?.panes.length === 1);
  check('terminal sessions: `exit` in the second pane — that pane closes, the first stays', twoClosed);

  // ---- `fail`: the line with the code; Enter — a new shell in the same pane ----------------------------------------
  await clickCanvas(page);
  await typeLine(page, 'fail');
  const failed = await until(async () => (await textOf(page, one)).includes('failed'));
  await frames(page, 3);
  await shoot(page, 'terminal-sessions-03-exit-code.png');
  mark = logOf().length;
  await page.keyboard.press('Enter');
  const restarted = await until(
    async () => methods(mark, 'terminal.open').length === 1 && (await lastLine(page, one)) === '$',
  );
  check(
    'terminal sessions: `fail` (code 3) — the pane stays with its line; Enter — a new shell there (`terminal.open`, no input), `$ `',
    failed && restarted && records(mark, 'terminal-input').length === 0,
    `${methods(mark, 'terminal.open').length} terminal.open, ${records(mark, 'terminal-input').length} input`,
  );

  // ---- a program running and «Close pane» (keep by default): no question, the session detached; «Reopen» -------------
  await typeLine(page, 'echo kept');
  await typeLine(page, 'busy');
  const busyKnown = await knowsBusy(page, 'keep');
  /** A screen's lines with text, the last `count` of them (a pane of another height shows the same end). */
  const tail = (text, count) =>
    text
      .split('\n')
      .map(line => line.trimEnd())
      .filter(Boolean)
      .slice(-count)
      .join('\n');
  const screen = tail(await textOf(page, one), 2);
  mark = logOf().length;
  await prefixed(page, 'x');
  const detached = await until(async () => (await stateOf(page)).tabs.length === 0);
  // The page closes a pane after its question (none here) and sends the stream's cancel — and a `terminal.end`, had it
  // ended the session — in one turn; the companion tells `terminal.changed` (a session without a view), and the page's
  // `terminal.state` after it comes behind both on the port.
  const settled = await until(() => {
    const after = logOf().slice(mark);
    const cancel = after.findIndex(r => r.event === 'in' && r.type === 'cancel');
    return cancel >= 0 && after.slice(cancel).some(r => r.event === 'in' && r.method === 'terminal.state');
  });
  const asked = await question(page).count();
  check(
    'terminal sessions: a program running, prefix x (keep) — no question; the pane goes, its stream cancelled, no `terminal.end`',
    busyKnown &&
      detached &&
      settled &&
      asked === 0 &&
      logOf()
        .slice(mark)
        .some(r => r.event === 'in' && r.type === 'cancel') &&
      methods(mark, 'terminal.end').length === 0,
    `${asked} question(s), ${methods(mark, 'terminal.end').length} terminal.end`,
  );
  const strip = frameOf(page).getByRole('button', { name: '1 session without a view' });
  const shown = await until(() => strip.isVisible());
  check('terminal sessions: the detached session is listed — «1 session without a view»', shown);
  await shoot(page, 'terminal-sessions-04-without-view.png');
  mark = logOf().length;
  await prefixed(page, 'u');
  let back = null;
  const reopened = await until(async () => {
    const now = await stateOf(page);
    back = now.focusedPane;
    return back !== null && tail(await textOf(page, back), 2) === screen;
  });
  check(
    'terminal sessions: prefix u — the session again in a new tab, attached (no `terminal.open`), its screen replayed (`$ echo kept`, `$ busy`)',
    reopened &&
      screen === '$ echo kept\n$ busy' &&
      methods(mark, 'terminal.attach').length === 1 &&
      methods(mark, 'terminal.open').length === 0,
    JSON.stringify(tail(await textOf(page, back ?? 0).catch(() => ''), 2)),
  );

  // ---- prefix X («End session and close pane»): the question; Cancel keeps it, End ends it -------------------------
  await clickCanvas(page);
  mark = logOf().length;
  await prefixed(page, 'Shift+X');
  const askedEnd = await until(() => question(page).isVisible());
  const sentence = askedEnd ? await question(page).innerText() : '';
  await shoot(page, 'terminal-sessions-05-question.png');
  if (askedEnd) await question(page).getByRole('button', { name: 'Cancel' }).click();
  // Cancel is the question's answer: once the dialog is closed the page has decided, and kept the pane.
  const answered = await until(async () => !(await question(page).isVisible()));
  const kept = answered && (await stateOf(page)).tabs.length === 1 && methods(mark, 'terminal.end').length === 0;
  await prefixed(page, 'Shift+X');
  const askedAgain = await until(() => question(page).isVisible());
  if (askedAgain) await question(page).getByRole('button', { name: 'End' }).click();
  const ended = await until(async () => methods(mark, 'terminal.end').length === 1);
  check(
    'terminal sessions: a program running, prefix X — «End this session? sh is still running.»; Cancel keeps the pane; End — `terminal.end`',
    askedEnd && sentence.includes('End this session? sh is still running.') && kept && askedAgain && ended,
    sentence.replace(/\s+/g, ' '),
  );

  // ---- the companion started again: the line «no longer running»; Enter — a new shell -----------------------------
  const newTerminalAgain = await until(() => newTerminal.isVisible());
  if (newTerminalAgain) await newTerminal.click();
  await until(async () => {
    const pane = await focused(page);
    return pane !== null && (await lastLine(page, pane)) === '$';
  });
  const three = await focused(page);
  // The bottom of the canvas, where the pane's line of an ended session is drawn (crates/terminal-view: `ended_rect`),
  // as PNG bytes: the page's own word that it heard `session-gone` (it draws «This session is no longer running…»).
  const bottom = async () => {
    const box = await frameOf(page).locator('canvas').boundingBox();
    return (
      await page.screenshot({
        clip: { x: Math.round(box.x), y: Math.round(box.y + box.height - 28), width: 240, height: 24 },
      })
    ).toString('base64');
  };
  await frames(page, 3);
  const running = await bottom();
  mark = logOf().length;
  command({ terminalRestart: true });
  const lost = await until(
    () =>
      logOf()
        .slice(mark)
        .some(r => r.event === 'in' && r.method === 'terminal.attach'),
    20_000,
  );
  // Enter goes once the page has drawn the line: before it heard `session-gone` the pane is not over yet.
  const goneLine = await until(async () => (await bottom()) !== running, 20_000);
  await frames(page, 3);
  await shoot(page, 'terminal-sessions-06-restart.png');
  await clickCanvas(page);
  const afterLoss = logOf().length;
  await page.keyboard.press('Enter');
  const reborn = await until(
    async () => methods(afterLoss, 'terminal.open').length === 1 && (await lastLine(page, three)) === '$',
  );
  check(
    'terminal sessions: `terminalRestart` — the page attaches again and hears `session-gone`; Enter — a new shell (`terminal.open`), `$ `',
    newTerminalAgain && lost && goneLine && reborn && records(afterLoss, 'terminal-input').length === 0,
    `${methods(afterLoss, 'terminal.open').length} terminal.open, ${records(afterLoss, 'terminal-input').length} input`,
  );

  // ---- watch: a session of the person chosen for a new pane; no key reaches it -----------------------------------
  command({ terminalPosition: 'watch' });
  seen = await reach(page, 'watch');
  command({ personSession: { title: 'vim', text: 'hello from vim' } });
  await until(() => records(first, 'person-session').length > 0);
  mark = logOf().length;
  await clickCanvas(page);
  await prefixed(page, 'c');
  const chooser = frameOf(page).locator('[data-terminal-chooser]');
  const choosing = await until(() => chooser.isVisible());
  await shoot(page, 'terminal-sessions-07-watch-choose.png');
  if (choosing) await chooser.getByRole('button', { name: 'Open' }).first().click();
  let watched = null;
  const watching = await until(async () => {
    watched = await focused(page);
    return watched !== null && (await textOf(page, watched)).includes('hello from vim');
  });
  await clickCanvas(page, 0.5);
  await page.keyboard.type('typed in watch');
  await page.keyboard.press('Enter');
  // What the keys sent would be on the port before what the page sends next: the move back to allow (the person's),
  // whose `terminal.changed` the page answers with `terminal.state`.
  const typedUntil = logOf().length;
  command({ terminalPosition: 'allow' });
  const watchSettled = await until(() => methods(typedUntil, 'terminal.state').length > 0);
  const inWatch = logOf().slice(mark, logOf().length);
  const sentInWatch = method => inWatch.filter(r => r.event === 'in' && r.method === method).length;
  check(
    'terminal sessions: watch — a new pane offers the person’s session; chosen, it shows its output; keys send no `terminal.input`',
    seen.reached &&
      choosing &&
      watching &&
      watchSettled &&
      sentInWatch('terminal.input') === 0 &&
      sentInWatch('terminal.open') === 0,
    `${sentInWatch('terminal.input')} terminal.input`,
  );

  // ---- the Chrome tab closed with a program running: no question with keep, Chrome's own with end ---------------
  await reach(page, 'allow');
  const leave = async () => {
    const dialogs = [];
    page.on('dialog', dialog => {
      dialogs.push(dialog.type());
      void dialog.accept();
    });
    const closed = new Promise(resolve => page.once('close', () => resolve(true)));
    await page.close({ runBeforeUnload: true });
    const gone = await Promise.race([closed, sleep(STEP_TIMEOUT_MS).then(() => false)]);
    return { dialogs, gone };
  };
  const busyPane = async whenClosed => {
    await clickCanvas(page, 0.5);
    await prefixed(page, 'c');
    await until(async () => {
      const pane = await focused(page);
      return pane !== null && (await lastLine(page, pane)) === '$';
    });
    await typeLine(page, 'busy');
    return knowsBusy(page, whenClosed);
  };
  const keepBusy = await busyPane('keep');
  mark = logOf().length;
  const keep = await leave();
  page = await open();
  await reach(page, 'allow');
  await moduleReady(page);
  await withModule(page);
  const endBusy = await busyPane('end');
  const end = await leave();
  result.leaveSite = { keep, end };
  check(
    'terminal sessions: the Chrome tab closed, a program running — no «Leave site?» with keep; Chrome’s `beforeunload` dialog with end (the terminal page’s handler, in the section’s frame); no `terminal.end` either way',
    keepBusy &&
      endBusy &&
      keep.gone &&
      keep.dialogs.length === 0 &&
      end.gone &&
      end.dialogs.join() === 'beforeunload' &&
      methods(mark, 'terminal.end').length === 0,
    JSON.stringify(result.leaveSite),
  );
  // The settings back to none for what runs after (the profile is the section's).
  page = await open();
  await page.evaluate(() => chrome.storage.local.remove('terminalSettings'));
  await page.close();
};
