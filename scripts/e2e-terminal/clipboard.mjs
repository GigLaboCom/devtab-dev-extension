// The terminal page's clipboard (step 15), in the Terminal section of the built extension with the scripted companion
// (its shell says nothing here: `terminalShell: 'quiet'`): run by ./section.mjs in its browser, after the panes'
// sessions. The clipboard is a recording stand-in in every terminal frame of the browser (./section.mjs, an init
// script): `writeText` and `readText` are recorded with the page's time, `readText` gives `stub clipboard text`, and a
// trusted copy, cut or paste event — the browser's own, which would carry the person's clipboard — is recorded too:
// the run ends with none. The copy keys and the paste are events of the page (`dispatchEvent`), never Playwright's
// keyboard: a real Ctrl+Shift+V would read the real clipboard. The permission's states are set with the DevTools
// protocol (`Browser.setPermission`, as probe 5) and dropped at the end. What reached the companion is read from the
// fake host's log (each input by its length). A line the module draws over the workspace is seen as pixels that change
// at the bottom of the canvas (its words are the unit tests'). Screenshots: terminal-clipboard-*.png.

/* global document, window, chrome, requestAnimationFrame, PointerEvent, MouseEvent, KeyboardEvent, ClipboardEvent, DataTransfer -- page.evaluate callbacks run in the pages */

/** Only against a hang: what the page and the companion do in a few turns. */
const STEP_TIMEOUT_MS = 10_000;
/** The tab strip over the panes, CSS pixels (crates/terminal-view/src/workspace/strip.rs). */
const TAB_BAR_PX = 30;
const STUB_TEXT = 'stub clipboard text';
/** The bytes of bracketed paste around a pasted text: ESC[200~ and ESC[201~. */
const BRACKETS = 12;
const MAC = process.platform === 'darwin';

export const runClipboardChecks = async ({
  check,
  time,
  shoot,
  report,
  sleep,
  freshMode,
  logOf,
  open,
  frameOf,
  pageFrame,
  reach,
  moduleReady,
  cdp,
  id,
  ctx,
}) => {
  const result = (report.terminalClipboard = {});
  const origin = `chrome-extension://${id}`;
  await freshMode({ terminal: 'allow', terminalShell: 'quiet' });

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
  const records = (from, event) =>
    logOf()
      .slice(from)
      .filter(r => r.event === event);
  const inputs = from => records(from, 'terminal-input').map(r => r.bytes);

  const startMark = logOf().length;
  const page = await open();
  let keptSettings;
  try {
    const seen = await reach(page, 'allow');
    const frame = () => pageFrame(page);
    const ready =
      seen.reached &&
      (await moduleReady(page)) &&
      (await frame().evaluate(async () => {
        // The page's module, imported in the frame (the page's own instance: the same module URL).
        const queue = [...document.querySelectorAll('script[src]')].map(script => script.src);
        const visited = new Set();
        while (queue.length > 0 && visited.size < 500) {
          const url = queue.shift();
          if (visited.has(url)) continue;
          visited.add(url);
          const text = await (await fetch(url)).text();
          if (text.includes('__wbindgen') && text.includes('pane_feed')) {
            globalThis.__term = await import(url);
            return true;
          }
          for (const [, path] of text.matchAll(/["'`](\.{1,2}\/[\w./-]+?\.js)["'`]/g))
            queue.push(new URL(path, url).href);
        }
        return false;
      }));
    check('terminal clipboard: the section allowed, the module ready and reached from the test', ready);
    if (!ready) return;
    // The first pane's session is attached (the quiet shell says nothing): what is typed from now on reaches it.
    const attached = await until(() => records(startMark, 'in').some(r => r.method === 'terminal.attach'));
    const pane = JSON.parse(await frame().evaluate(() => globalThis.__term.state())).focusedPane;

    // ---- the page's helpers in the frame: the pointer on the canvas, the copy keys, the paste event ---------------------
    await frame().evaluate(
      ({ tabBar, mac }) => {
        const canvas = document.querySelector('canvas');
        const options = (x, y, o = {}) => ({
          clientX: canvas.getBoundingClientRect().left + x,
          clientY: canvas.getBoundingClientRect().top + y,
          bubbles: true,
          cancelable: true,
          composed: true,
          pointerId: 1,
          pointerType: 'mouse',
          isPrimary: true,
          button: o.button ?? 0,
          buttons: o.buttons ?? 0,
          shiftKey: !!o.shift,
        });
        const grid = JSON.parse(globalThis.__term.stats()).grid;
        globalThis.__clip = {
          grid,
          cell: (column, row, at = 0.25) => [4 + (column + at) * grid.cell, tabBar + 4 + (row + 0.5) * grid.line],
          down: (x, y, o = {}) =>
            canvas.dispatchEvent(
              new PointerEvent('pointerdown', options(x, y, { ...o, buttons: 1 << (o.button ?? 0) })),
            ),
          move: (x, y, o = {}) => canvas.dispatchEvent(new PointerEvent('pointermove', options(x, y, o))),
          up: (x, y, o = {}) => canvas.dispatchEvent(new PointerEvent('pointerup', options(x, y, o))),
          context: (x, y) => canvas.dispatchEvent(new MouseEvent('contextmenu', { ...options(x, y), button: 2 })),
          /** The copy keys as an event of the page; the time from the key to the stand-in's write, if it wrote. */
          copyKey: () => {
            const calls = window.__clipboardCalls.length;
            const pressed = performance.now();
            window.dispatchEvent(
              new KeyboardEvent(
                'keydown',
                mac
                  ? { key: 'c', code: 'KeyC', metaKey: true, bubbles: true, cancelable: true }
                  : { key: 'C', code: 'KeyC', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true },
              ),
            );
            const written = window.__clipboardCalls.slice(calls).find(call => call.op === 'writeText');
            return written ? written.at - pressed : null;
          },
          /**
           * The browser's paste event with this text, made by the page (no clipboard behind it), aimed where the browser
           * aims it — the focused element, or the body when the page's own control has the focus; whether it was taken.
           */
          paste: text => {
            const data = new DataTransfer();
            data.setData('text/plain', text);
            const event = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true });
            const focused = document.activeElement;
            const target = !focused || focused.closest('#section') ? document.body : focused;
            target.dispatchEvent(event);
            return { taken: event.defaultPrevented, target: target.tagName.toLowerCase() };
          },
          show: text => {
            globalThis.__term.pane_reset(globalThis.__clipPane);
            globalThis.__term.pane_feed(globalThis.__clipPane, new TextEncoder().encode(text), performance.now());
          },
          feed: text =>
            globalThis.__term.pane_feed(globalThis.__clipPane, new TextEncoder().encode(text), performance.now()),
          selection: () => globalThis.__term.pane_selection(globalThis.__clipPane) ?? null,
          writes: () => window.__clipboardCalls.filter(call => call.op === 'writeText').length,
          reads: () => window.__clipboardCalls.filter(call => call.op === 'readText').length,
        };
      },
      { tabBar: TAB_BAR_PX, mac: MAC },
    );
    await frame().evaluate(p => (globalThis.__clipPane = p), pane);
    const frames = (turns = 2) =>
      frame().evaluate(async n => {
        for (let i = 0; i < n; i++) await new Promise(r => requestAnimationFrame(r));
      }, turns);
    /** Runs pointer steps in one turn of the page (a double click stays one), then lets the module paint. */
    const pointer = async steps => {
      await frame().evaluate(list => {
        for (const [what, ...args] of list) {
          const [x, y] = Array.isArray(args[0]) ? args[0] : [args[0], args[1]];
          const o = Array.isArray(args[0]) ? args[1] : args[2];
          globalThis.__clip[what](x, y, o);
        }
      }, steps);
      await frames(2);
    };
    const cellAt = (column, row, at) =>
      frame().evaluate(([c, r, a]) => globalThis.__clip.cell(c, r, a), [column, row, at]);
    const show = async text => {
      await frame().evaluate(value => globalThis.__clip.show(value), text);
      await frames(3);
    };
    const selection = () => frame().evaluate(() => globalThis.__clip.selection());
    const writes = () => frame().evaluate(() => window.__copied.slice());
    const reads = () => frame().evaluate(() => globalThis.__clip.reads());
    const copyKey = () => frame().evaluate(() => globalThis.__clip.copyKey());
    const grid = await frame().evaluate(() => globalThis.__clip.grid);
    const ROW = Math.round(grid.line + 8);
    /** The middle of a menu item opened by a press at `[x, y]`. */
    const item = ([x, y], index) => [x + 4 + 2 * grid.cell, y + 4 + index * ROW + ROW / 2];
    const rightPress = at => [
      ['down', at, { button: 2 }],
      ['context', at],
      ['up', at, { button: 2 }],
    ];
    /** The menu's Paste, under Copy and Copy as one line; whether the menu opened. */
    const menuPaste = async () => {
      const at = await cellAt(20, 6);
      await pointer(rightPress(at));
      const opened = JSON.parse(await frame().evaluate(() => globalThis.__term.state())).menuOpen;
      await pointer([
        ['down', item(at, 2)],
        ['up', item(at, 2)],
      ]);
      return opened;
    };
    /** The bottom middle of the canvas, where the module draws its line over the workspace, as PNG bytes. */
    const canvas = frameOf(page).locator('canvas');
    const noticeArea = async () => {
      const box = await canvas.boundingBox();
      return (
        await page.screenshot({
          clip: {
            x: Math.round(box.x + box.width / 2 - 60),
            y: Math.round(box.y + box.height - 44),
            width: 120,
            height: 28,
          },
        })
      ).toString('base64');
    };
    const permission = async setting => {
      await cdp.send('Browser.setPermission', { permission: { name: 'clipboard-read' }, setting, origin });
      return until(
        async () =>
          (await frame().evaluate(
            async () => (await navigator.permissions.query({ name: 'clipboard-read' })).state,
          )) === setting,
      );
    };
    /** The terminal's settings in the storage set to `value` (none: removed); true once the change was heard. */
    const settingsChanged = async value => {
      const heard = await frame().evaluate(
        change =>
          new Promise(resolve => {
            const heard = changes => {
              if (!('terminalSettings' in changes)) return;
              chrome.storage.onChanged.removeListener(heard);
              resolve(true);
            };
            chrome.storage.onChanged.addListener(heard);
            if (change === undefined) void chrome.storage.local.remove('terminalSettings');
            else void chrome.storage.local.set({ terminalSettings: change });
          }),
        value,
      );
      // The page's own listener (added at load) has passed the setting to the module; a few frames for it to take it.
      await frames(3);
      return heard;
    };
    keptSettings = (await frame().evaluate(() => chrome.storage.local.get('terminalSettings'))).terminalSettings;
    result.keptSettings = keptSettings ?? null;

    const before = { writes: (await writes()).length, reads: await reads() };
    result.initialPermission = await frame().evaluate(
      async () => (await navigator.permissions.query({ name: 'clipboard-read' })).state,
    );
    await show('');
    const blank = await noticeArea();

    // ---- a selection and the copy keys: written at once, the selection gone ---------------------------------------------
    await show('alpha beta gamma\r\nsecond line here\r\n');
    const word = await cellAt(7, 0);
    await pointer([
      ['down', word],
      ['up', word],
      ['down', word],
      ['up', word],
    ]);
    const selected = await selection();
    const copyLatency = await copyKey();
    await frames(2);
    const copied = (await writes()).slice(before.writes);
    const afterCopy = await selection();
    result.copy = { attached, selected, copied, afterCopy, latencyMs: copyLatency };
    check(
      `terminal clipboard: “beta” selected, ${MAC ? '⌘C' : 'Ctrl+Shift+C'} (an event of the page) — the stand-in’s writeText with “beta”, no selection after`,
      attached && selected === 'beta' && JSON.stringify(copied) === JSON.stringify(['beta']) && afterCopy === null,
      JSON.stringify(result.copy),
    );
    if (copyLatency !== null)
      time('terminal clipboard: from the copy keys to the write (a measurement)', copyLatency, 16);
    await shoot(page, 'terminal-clipboard-01-copied.png');

    // ---- a drag under way, the copy keys, 10 more movements: one copy of the text at the key, nothing grows -------------
    await show('see https://example.com plain\r\n');
    const writesBeforeDrag = (await writes()).length;
    await pointer([
      ['down', await cellAt(0, 0)],
      ['move', await cellAt(13, 0), { buttons: 1 }],
    ]);
    const dragLatency = await copyKey();
    const later = [];
    for (let step = 0; step < 10; step++) later.push(['move', await cellAt(14 + step, 0), { buttons: 1 }]);
    later.push(['up', await cellAt(24, 0)]);
    await pointer(later);
    const dragCopies = (await writes()).slice(writesBeforeDrag);
    const afterDrag = await selection();
    result.midDrag = { dragCopies, afterDrag, latencyMs: dragLatency };
    check(
      'terminal clipboard: a drag under way (the button held), the copy keys, 10 more movements — one copy, “see https://e” (the text at the key); the selection did not grow (none)',
      JSON.stringify(dragCopies) === JSON.stringify(['see https://e']) && afterDrag === null,
      JSON.stringify(result.midDrag),
    );
    if (dragLatency !== null)
      time(
        'terminal clipboard: from the copy keys to the write, mid-drag (a measurement; probe 8: ≤ 6.5 ms)',
        dragLatency,
        16,
      );

    // ---- the menu's Copy as one line: a command a program printed over lines, written as one, the selection kept -----
    // «Show a menu» chosen (the storage): the right button over a selection gives the menu, as before D102.
    const menuChosen = await settingsChanged({ version: 1, ...keptSettings, rightButton: 'menu' });
    await show('user@host ~ % ');
    const readsBeforeChosen = await reads();
    const markChosen = logOf().length;
    await pointer(rightPress(await cellAt(16, 0)));
    result.menuChosenInput = {
      menuOpen: JSON.parse(await frame().evaluate(() => globalThis.__term.state())).menuOpen,
      reads: (await reads()) - readsBeforeChosen,
      inputs: inputs(markChosen),
    };
    check(
      'terminal clipboard: «Show a menu» stored (chosen before D102), the right button on the input line — the menu, nothing read or typed',
      menuChosen &&
        result.menuChosenInput.menuOpen &&
        result.menuChosenInput.reads === 0 &&
        result.menuChosenInput.inputs.length === 0,
      JSON.stringify(result.menuChosenInput),
    );
    await frame().evaluate(() => globalThis.__term.act(JSON.stringify({ action: 'menuClose' })));
    await show(
      '  ⎿  curl -fsSL -H "Accept:\r\n     application/vnd.github+json"\r\n     https://api.github.com/repos/example-\r\n     org/example-repository/releases/latest\r\n',
    );
    await frame().evaluate(() => globalThis.__term.act(JSON.stringify({ action: 'selectAll' })));
    const writesBeforeOneLine = (await writes()).length;
    const menuAt = await cellAt(20, 6);
    await pointer([...rightPress(menuAt), ['move', item(menuAt, 1)]]);
    const oneLineOpened = JSON.parse(await frame().evaluate(() => globalThis.__term.state())).menuOpen;
    await shoot(page, 'terminal-clipboard-05-copy-one-line.png');
    await pointer([
      ['down', item(menuAt, 1)],
      ['up', item(menuAt, 1)],
    ]);
    const oneLine = (await writes()).slice(writesBeforeOneLine);
    const keptSelection = await selection();
    result.menuOneLine = { menuChosen, oneLineOpened, oneLine, keptSelection };
    check(
      'terminal clipboard: «Show a menu» stored, a wrapped command selected, the right button — the menu (no copy); Copy as one line — the stand-in’s writeText with the one line (the mark, breaks, indentation gone; the hyphen break joined), the selection kept',
      menuChosen &&
        oneLineOpened &&
        JSON.stringify(oneLine) ===
          JSON.stringify([
            'curl -fsSL -H "Accept: application/vnd.github+json" https://api.github.com/repos/example-org/example-repository/releases/latest',
          ]) &&
        typeof keptSelection === 'string' &&
        keptSelection.includes('\n'),
      JSON.stringify(result.menuOneLine),
    );
    await settingsChanged(keptSettings);
    await show('');

    // ---- a program with the mouse: a plain drag is the program's — no copy, the line; a Shift-drag copies ----------------
    const lines = Array.from({ length: 10 }, (_, index) => `line ${index} of the program`).join('\r\n');
    await show(`${lines}\x1b[?1002h\x1b[?1006h`);
    const writesBeforeProgram = (await writes()).length;
    await pointer([
      ['down', await cellAt(0, 7)],
      ['move', await cellAt(5, 7, 0.75), { buttons: 1 }],
      ['up', await cellAt(5, 7, 0.75)],
    ]);
    await copyKey();
    const lineShown = await until(async () => (await noticeArea()) !== blank);
    const programCopies = (await writes()).slice(writesBeforeProgram);
    await shoot(page, 'terminal-clipboard-02-nothing-selected.png');
    await pointer([
      ['down', await cellAt(0, 7), { shift: true }],
      ['move', await cellAt(5, 7, 0.75), { buttons: 1, shift: true }],
      ['up', await cellAt(5, 7, 0.75), { shift: true }],
    ]);
    await copyKey();
    const shiftCopies = (await writes()).slice(writesBeforeProgram);
    result.programMouse = { programCopies, lineShown, shiftCopies };
    check(
      'terminal clipboard: a program with the mouse (1002, 1006), a plain drag, the copy keys — no copy, a line over the workspace (nothingSelected); a Shift-drag and the keys — one copy, “line 7”',
      programCopies.length === 0 && lineShown && JSON.stringify(shiftCopies) === JSON.stringify(['line 7']),
      JSON.stringify(result.programMouse),
    );
    await frame().evaluate(() => globalThis.__term.notice(null));
    await show('');
    await until(async () => (await noticeArea()) === blank);

    // ---- the browser's paste event in a pane whose program asked for bracketed paste --------------------------------------
    // The program's ESC[?2004h goes to the pane's core directly: the e2e cannot name the session to the scripted companion
    // (its log has no session ids), and the core's mode is the same either way.
    await frame().evaluate(() => globalThis.__clip.feed('\x1b[?2004h'));
    const bracketed = (await frame().evaluate(p => globalThis.__term.pane_modes(p), pane)) & 2;
    const PASTED = 'pasted one\npasted two';
    let mark = logOf().length;
    const { taken, target } = await frame().evaluate(text => globalThis.__clip.paste(text), PASTED);
    const pasteArrived = await until(() => inputs(mark).length > 0);
    // Whatever else the paste made would come before a second one: the page sends a pane's input in order, one call in
    // flight, the rest after it. So a one-letter paste follows, and what came before it is the paste's.
    await frame().evaluate(() => globalThis.__clip.paste('x'));
    const followed = await until(() => inputs(mark).at(-1) === 1 + BRACKETS);
    const pasted = inputs(mark).slice(0, -1);
    result.pasteEvent = { bracketed, taken, target, inputs: inputs(mark) };
    check(
      'terminal clipboard: the paste event in a pane with bracketed paste (2004) — taken; log.jsonl: one input of the text’s length + 12 bytes of brackets',
      bracketed === 2 &&
        taken &&
        pasteArrived &&
        followed &&
        JSON.stringify(pasted) === JSON.stringify([PASTED.length + BRACKETS]),
      JSON.stringify(result.pasteEvent),
    );
    await frame().evaluate(() => globalThis.__clip.feed('\x1b[?2004l'));

    // ---- the menu's Paste while Chrome allows reading -----------------------------------------------------------------
    const granted = await permission('granted');
    let readsBefore = await reads();
    mark = logOf().length;
    const menuOpened = await menuPaste();
    const grantedPasted = await until(() => inputs(mark).length > 0);
    result.menuGranted = { granted, menuOpened, reads: (await reads()) - readsBefore, inputs: inputs(mark) };
    check(
      'terminal clipboard: granted, the menu → Paste — readText once; the stand-in’s text typed (log.jsonl: an input of its length)',
      granted &&
        menuOpened &&
        grantedPasted &&
        result.menuGranted.reads === 1 &&
        JSON.stringify(inputs(mark)) === JSON.stringify([STUB_TEXT.length]),
      JSON.stringify(result.menuGranted),
    );

    // ---- D102, the right button by default: a selection copied, as before; the input line pastes ----------------------
    const menuState = async () => JSON.parse(await frame().evaluate(() => globalThis.__term.state())).menuOpen;
    await show('alpha beta gamma\r\nsecond line here\r\n');
    const beta = await cellAt(7, 0);
    await pointer([
      ['down', beta],
      ['up', beta],
      ['down', beta],
      ['up', beta],
    ]);
    const smartSelected = await selection();
    const writesBeforeSmart = (await writes()).length;
    await pointer(rightPress(await cellAt(20, 6)));
    const smartDropped = await until(async () => (await selection()) === null);
    result.smartCopy = {
      byDefault: keptSettings?.rightButton === undefined,
      smartSelected,
      copied: (await writes()).slice(writesBeforeSmart),
      smartDropped,
      menuOpen: await menuState(),
    };
    check(
      'terminal clipboard (D102): the right button by default, “beta” selected, pressed on an empty row — the stand-in’s writeText with “beta”, no menu, the selection gone',
      result.smartCopy.byDefault &&
        smartSelected === 'beta' &&
        JSON.stringify(result.smartCopy.copied) === JSON.stringify(['beta']) &&
        smartDropped &&
        !result.smartCopy.menuOpen,
      JSON.stringify(result.smartCopy),
    );
    await show('user@host ~ % ');
    readsBefore = await reads();
    mark = logOf().length;
    await pointer(rightPress(await cellAt(16, 0)));
    const inputPasted = await until(() => inputs(mark).length > 0);
    result.inputLineGranted = {
      reads: (await reads()) - readsBefore,
      inputs: inputs(mark),
      menuOpen: await menuState(),
    };
    check(
      'terminal clipboard (D102): granted, no selection, the right button on the input line (the cursor’s line) — readText once, the stand-in’s text typed (log.jsonl: an input of its length), no menu',
      inputPasted &&
        result.inputLineGranted.reads === 1 &&
        JSON.stringify(inputs(mark)) === JSON.stringify([STUB_TEXT.length]) &&
        !result.inputLineGranted.menuOpen,
      JSON.stringify(result.inputLineGranted),
    );
    await shoot(page, 'terminal-clipboard-06-input-line-pasted.png');
    await show('');

    // ---- copy-on-select through the storage: the release writes, the right button reads -----------------------------------
    const applied = await settingsChanged({ version: 1, ...keptSettings, rightButton: 'copy-on-select' });
    await show('alpha beta gamma\r\nsecond line here\r\n');
    const writesBeforeSelect = (await writes()).length;
    await pointer([
      ['down', await cellAt(0, 1)],
      ['move', await cellAt(6, 1), { buttons: 1 }],
      ['up', await cellAt(6, 1)],
    ]);
    const released = (await writes()).slice(writesBeforeSelect);
    readsBefore = await reads();
    mark = logOf().length;
    await pointer(rightPress(await cellAt(20, 6)));
    const rightPasted = await until(() => inputs(mark).length > 0);
    result.copyOnSelect = { applied, released, reads: (await reads()) - readsBefore, inputs: inputs(mark) };
    check(
      'terminal clipboard: copy-on-select (terminalSettings in the storage) — the release writes “second”; the right button reads (readText once) and types the stand-in’s text',
      applied &&
        JSON.stringify(released) === JSON.stringify(['second']) &&
        rightPasted &&
        result.copyOnSelect.reads === 1 &&
        JSON.stringify(inputs(mark)) === JSON.stringify([STUB_TEXT.length]),
      JSON.stringify(result.copyOnSelect),
    );
    await settingsChanged(keptSettings);
    await show('');

    // ---- the menu's Paste while Chrome blocks reading: no read, the line ------------------------------------------------
    const denied = await permission('denied');
    await until(async () => (await noticeArea()) === blank);
    // D102: on the input line while Chrome blocks reading — the menu in place of the paste, no read, no line.
    await show('user@host ~ % ');
    readsBefore = await reads();
    mark = logOf().length;
    await pointer(rightPress(await cellAt(16, 0)));
    const inputMenu = await until(async () => await menuState());
    await frames(3);
    result.inputLineDenied = {
      inputMenu,
      reads: (await reads()) - readsBefore,
      inputs: inputs(mark),
      line: (await noticeArea()) !== blank,
    };
    await shoot(page, 'terminal-clipboard-07-input-line-menu.png');
    check(
      'terminal clipboard (D102): denied, the right button on the input line — the menu instead (opened by the page), no readText, nothing typed, no line',
      denied &&
        inputMenu &&
        result.inputLineDenied.reads === 0 &&
        inputs(mark).length === 0 &&
        !result.inputLineDenied.line,
      JSON.stringify(result.inputLineDenied),
    );
    await frame().evaluate(() => globalThis.__term.act(JSON.stringify({ action: 'menuClose' })));
    await show('');
    await frames(2);
    readsBefore = await reads();
    mark = logOf().length;
    const deniedMenu = await menuPaste();
    const blockedShown = await until(async () => (await noticeArea()) !== blank);
    await shoot(page, 'terminal-clipboard-03-paste-blocked.png');
    // The line ends the menu’s Paste while reading is blocked (extension/src/terminal/clipboard.ts `pasteFromMenu`: the
    // permission’s state, then the line in place of a read): nothing is read or typed after it.
    result.menuDenied = {
      denied,
      deniedMenu,
      blockedShown,
      reads: (await reads()) - readsBefore,
      inputs: inputs(mark),
    };
    check(
      'terminal clipboard: denied, the menu → Paste — no readText, nothing typed, a line over the workspace (pasteBlocked)',
      denied && deniedMenu && blockedShown && result.menuDenied.reads === 0 && inputs(mark).length === 0,
      JSON.stringify(result.menuDenied),
    );

    // ---- the way back: Chrome's site settings of the extension, opened as `openSettings` opens them --------------------
    // chrome.tabs.create from the terminal page (the default of seam ClipboardPermission): does the tab open, and does it
    // have the Clipboard row?
    const address = `chrome://settings/content/siteDetails?site=${encodeURIComponent(origin)}`;
    const tabOpened = ctx.waitForEvent('page', { timeout: STEP_TIMEOUT_MS }).catch(() => null);
    const created = await frame().evaluate(
      url =>
        chrome.tabs.create({ url }).then(
          () => 'created',
          error => `refused: ${String(error?.message ?? error)}`,
        ),
      address,
    );
    const settingsPage = await tabOpened;
    let clipboardRow = null;
    if (settingsPage) {
      await settingsPage.waitForLoadState().catch(() => undefined);
      clipboardRow = await settingsPage
        .waitForFunction(
          () => {
            const rows = [];
            const walk = root => {
              for (const element of root.querySelectorAll('*')) {
                if (element.tagName === 'SITE-DETAILS-PERMISSION') rows.push(element);
                if (element.shadowRoot) walk(element.shadowRoot);
              }
            };
            walk(document);
            const row = rows.find(one => (one.category ?? one.getAttribute('category')) === 'clipboard');
            if (!row || !String(row.label ?? '')) return null;
            const select = row.shadowRoot?.querySelector('select');
            return {
              label: String(row.label),
              options: select ? [...select.options].map(option => option.textContent.trim()) : [],
              value: select ? (select.options[select.selectedIndex]?.textContent.trim() ?? null) : null,
            };
          },
          null,
          { timeout: STEP_TIMEOUT_MS },
        )
        .then(handle => handle.jsonValue())
        .catch(() => null);
      await shoot(settingsPage, 'terminal-clipboard-04-chrome-settings.png');
    }
    const openedUrl = settingsPage ? settingsPage.url() : null;
    await settingsPage?.close();
    result.openSettings = { created, openedUrl, clipboardRow };
    check(
      'terminal clipboard: chrome.tabs.create from the terminal page opens Chrome’s site settings of the extension (chrome://settings/content/siteDetails?site=<its origin>) — openSettings → true',
      created === 'created' && openedUrl === address,
      JSON.stringify({ created, openedUrl }),
    );
    check(
      'terminal clipboard: there, the Clipboard row with Allow, Block, Ask (the way back after a «No»)',
      clipboardRow?.label === 'Clipboard' &&
        ['Allow', 'Block', 'Ask'].every(option => clipboardRow.options.includes(option)),
      JSON.stringify(clipboardRow),
    );

    // ---- the stand-in's record: what the page asked of the clipboard, and no real clipboard event --------------------------
    const calls = await frame().evaluate(() => window.__clipboardCalls.map(call => call.op));
    const real = calls.filter(op => op.startsWith('trusted '));
    result.calls = calls;
    check(
      'terminal clipboard: every call went to the stand-in — writeText 6, readText 3 — no other call, no real clipboard event',
      calls.filter(op => op === 'writeText').length - before.writes === 6 &&
        calls.filter(op => op === 'readText').length - before.reads === 3 &&
        calls.every(op => op === 'writeText' || op === 'readText') &&
        real.length === 0,
      calls.join(', '),
    );
  } finally {
    await cdp.send('Browser.resetPermissions').catch(() => undefined);
    await page
      .evaluate(
        value =>
          value === undefined
            ? chrome.storage.local.remove('terminalSettings')
            : chrome.storage.local.set({ terminalSettings: value }),
        keptSettings,
      )
      .catch(() => undefined);
    await page.close();
  }
};
