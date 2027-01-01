// The e2e checks of the terminal module's mouse (step `terminal`, run from scripts/e2e-terminal.mjs on its page): the
// selection and the menu, the right button's three settings, mouse reports to a program that asked for the mouse (and
// none for movement without 1003), Shift keeping the mouse the terminal's, the copy keys ending a drag, the wheel on
// the alternate screen, the browser's context menu never opening, the notice and its six seconds on the page's clock.
//
// Only synthetic pointer events inside the page, on the module's canvas (gpui-web listens to pointer and wheel events
// there); nothing at the level of the system. Pane 1 is alone in its tab, under the tab strip (`TAB_BAR_PX`). The
// module's events are heard on the page's window (extension/src/terminal/moduleEvents.ts; scripts/e2e-terminal.mjs
// keeps them in `globalThis.__moduleEvents`). The clipboard is a recording stand-in in every context of the run
// (`installClipboardStub`, as probe 4's): the module never touches the clipboard — a copy is an event — and the page
// (step 15, extension/src/terminal/clipboard.ts) writes each `clipboard-write` and reads for each `paste-request` unless
// Chrome blocks reading, so the run ends with those calls to the stand-in and no real clipboard event. Screenshots:
// terminal-16-menu-light.png, terminal-17-quote-selected.png, terminal-17-menu-dark.png, terminal-18-notice.png.

/* global document, addEventListener, PointerEvent, WheelEvent, MouseEvent -- page.evaluate callbacks */

/** Before any script of the page: the clipboard records instead of acting, and every context menu is kept. */
export const installClipboardStub = () => {
  const log = (globalThis.__clipboardLog = []);
  const record = what => log.push(what);
  const stub = {
    writeText: async () => record('writeText'),
    readText: async () => {
      record('readText');
      return 'stub clipboard text';
    },
    write: async () => record('write'),
    read: async () => {
      record('read');
      return [];
    },
  };
  Object.defineProperty(navigator, 'clipboard', { configurable: true, get: () => stub });
  const exec = document.execCommand.bind(document);
  document.execCommand = (command, ...rest) => {
    if (['copy', 'cut', 'paste'].includes(command)) {
      record(`execCommand ${command}`);
      return false;
    }
    return exec(command, ...rest);
  };
  for (const type of ['copy', 'cut', 'paste'])
    addEventListener(type, event => event.isTrusted && record(`event ${type}`), true);
  globalThis.__contextMenus = [];
  addEventListener('contextmenu', event => globalThis.__contextMenus.push(event.defaultPrevented));
};

/** The tab strip over the panes, CSS pixels (crates/terminal-view/src/workspace/strip.rs). */
const TAB_BAR_PX = 30;

/** In the page: the pointer as synthetic events on the module's canvas. */
const installPointer = () => {
  const canvas = document.querySelector('canvas');
  // Positions are the canvas's (the page may lay the section's row above it).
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
    altKey: !!o.alt,
    ctrlKey: !!o.ctrl,
    metaKey: !!o.meta,
  });
  const button = o => o.button ?? 0;
  globalThis.__mouse = {
    down: (x, y, o = {}) =>
      canvas.dispatchEvent(new PointerEvent('pointerdown', options(x, y, { ...o, buttons: 1 << button(o) }))),
    move: (x, y, o = {}) => canvas.dispatchEvent(new PointerEvent('pointermove', options(x, y, o))),
    up: (x, y, o = {}) => canvas.dispatchEvent(new PointerEvent('pointerup', options(x, y, o))),
    wheel: (x, y, lines) =>
      canvas.dispatchEvent(new WheelEvent('wheel', { ...options(x, y), deltaY: -lines, deltaMode: 1 })),
    context: (x, y) => canvas.dispatchEvent(new MouseEvent('contextmenu', { ...options(x, y), button: 2 })),
  };
};

const decode = base64 => Buffer.from(base64, 'base64').toString('latin1');
const near = (a, b, by = 2) => a.every((v, i) => Math.abs(v - b[i]) <= by);
const shown = text => JSON.stringify(text);

export const runTerminalMouseChecks = async ({ page, check, shoot, report, frames, show, stats, theme, pixels }) => {
  const mouse = {};
  report.terminal.mouse = mouse;
  await page.evaluate(installPointer);
  const { grid } = await stats();
  const viewport = page.viewportSize();
  /** The middle of a cell's left half (`at = 0.25`) or right half (`0.75`) in pane 1, CSS pixels of the canvas. */
  const cell = (column, row, at = 0.25) => [4 + (column + at) * grid.cell, TAB_BAR_PX + 4 + (row + 0.5) * grid.line];
  /** Runs pointer steps in one turn of the page (a double click stays one), then lets the module's events arrive. */
  const pointer = async steps => {
    await page.evaluate(list => {
      for (const [what, ...args] of list) globalThis.__mouse[what](...args);
    }, steps);
    await frames(2);
  };
  /** The module's events since the last call: [name, detail]. */
  const events = () =>
    page.evaluate(() => globalThis.__moduleEvents.splice(0).map(event => [event.name, event.detail]));
  const inputs = list => list.filter(([name]) => name === 'pane-input').map(([, detail]) => decode(detail.bytes));
  const act = action => page.evaluate(value => JSON.parse(globalThis.__term.act(JSON.stringify(value))), action);
  const setOptions = value => page.evaluate(v => globalThis.__term.set_options(JSON.stringify(v)), value);
  const selection = () => page.evaluate(() => globalThis.__term.pane_selection(1) ?? null);
  const feed = text =>
    page.evaluate(value => globalThis.__term.pane_feed(1, new TextEncoder().encode(value), performance.now()), text);
  const ROW = Math.round(grid.line + 8);
  /** The middle of a menu item opened by a press at `[x, y]` (the press is far from the canvas's edges). */
  const item = ([x, y], index) => [x + 4 + 2 * grid.cell, y + 4 + index * ROW + ROW / 2];
  const TWO_LINES = 'alpha beta gamma\r\nsecond line here\r\n';
  const drag = (from, to, o = {}) => [
    ['down', ...from, o],
    ['move', ...to, { ...o, buttons: 1 }],
    ['up', ...to, o],
  ];
  const rightAt = cell(20, 6);
  const right = [
    ['down', ...rightAt, { button: 2 }],
    ['context', ...rightAt],
    ['up', ...rightAt, { button: 2 }],
  ];
  await events();
  // The menu's checks below: the value `menu`, as someone who chose «Show a menu» has it (the default is
  // `copy-or-menu` since D102 — its own checks follow copy-on-select's).
  await setOptions({ rightButton: 'menu' });

  // A drag over two lines, the menu, Copy.
  await show(TWO_LINES);
  await pointer([
    ['down', ...cell(6, 0)],
    ['move', ...cell(3, 1), { buttons: 1 }],
    ['move', ...cell(5, 1, 0.75), { buttons: 1 }],
    ['up', ...cell(5, 1, 0.75)],
  ]);
  await pointer([...right, ['move', ...item(rightAt, 0)]]);
  const opened = await events();
  const menuState = await page.evaluate(() => JSON.parse(globalThis.__term.state()).menuOpen);
  await shoot(page, 'terminal-16-menu-light.png');
  await pointer([
    ['down', ...item(rightAt, 0)],
    ['up', ...item(rightAt, 0)],
  ]);
  const copied = await events();
  mouse.menuCopy = { opened, copied };
  check(
    'a drag over two lines, then the menu’s Copy: clipboard-write with “beta gamma\\nsecond”, the menu opened and closed',
    JSON.stringify(opened) === JSON.stringify([['menu', { open: true }]]) &&
      menuState === true &&
      JSON.stringify(copied) ===
        JSON.stringify([
          ['menu', { open: false }],
          ['clipboard-write', { pane: 1, text: 'beta gamma\nsecond', reason: 'copy' }],
        ]),
    JSON.stringify({ opened, copied }),
  );

  // «Copy as one line», under Copy: the same selection (the menu's copies keep it), the line break a space.
  await pointer([...right, ['down', ...item(rightAt, 1)], ['up', ...item(rightAt, 1)]]);
  const oneLine = await events();
  // A command a program printed over lines — a mark, its own breaks and indentation, a `\` — selected whole.
  await show(
    '⏺ docker run --rm -it -v "$PWD":/work -w \r\n  /work -e RUST_LOG=debug \r\n  ghcr.io/example/builder:1.2.3 cargo \\\r\n    build --release\r\n',
  );
  await act({ action: 'selectAll' });
  await pointer([...right, ['down', ...item(rightAt, 1)], ['up', ...item(rightAt, 1)]]);
  const command = await events();
  const written = list => list.filter(([name]) => name === 'clipboard-write').map(([, detail]) => detail);
  mouse.menuCopyOneLine = { oneLine, command };
  check(
    'the menu’s Copy as one line: clipboard-write {reason: "copy"} with “beta gamma second”; a wrapped command made the one line a shell runs',
    JSON.stringify(written(oneLine)) === JSON.stringify([{ pane: 1, text: 'beta gamma second', reason: 'copy' }]) &&
      JSON.stringify(written(command)) ===
        JSON.stringify([
          {
            pane: 1,
            text: 'docker run --rm -it -v "$PWD":/work -w /work -e RUST_LOG=debug ghcr.io/example/builder:1.2.3 cargo build --release',
            reason: 'copy',
          },
        ]),
    JSON.stringify(mouse.menuCopyOneLine),
  );
  // A quote a program drew with a bar at its left and broke at the edge: dragged from the pane's very edge, the bar and
  // the blanks around it are neither marked nor copied, and the line it broke is one again.
  let sentence =
    'Read the two files it names first, and say in one line what you understood before you change anything';
  // Longer than the pane is wide, whatever the window.
  while (sentence.length < grid.columns * 1.5) sentence += ', then write down what you did and what you did not';
  const quote = [''];
  for (const word of sentence.split(' ')) {
    const last = quote[quote.length - 1];
    if (last && 4 + last.length + 1 + word.length > grid.columns) quote.push(word);
    else quote[quote.length - 1] = last ? `${last} ${word}` : word;
  }
  const rows = [...quote, '', '- one', '- two'];
  await show(rows.map(row => `  ▎ ${row}`.trimEnd() + '\r\n').join(''));
  await events();
  const from = cell(0, 0);
  const to = cell(20, rows.length - 1);
  await pointer([
    ['down', ...from],
    ['move', ...to, { buttons: 1 }],
    ['up', ...to],
  ]);
  // The blank before the bar has the pane's background, the blank after the text's first word («Read») the selection's.
  const quoteImage = await pixels(() => true);
  const blank = column => quoteImage.at(...cell(column, 0).map(Math.round));
  const quoteMarks = { beforeBar: blank(0), inText: blank(8), pane: quoteImage.at(...cell(60, 20).map(Math.round)) };
  await shoot(page, 'terminal-17-quote-selected.png');
  await pointer([...right, ['down', ...item(rightAt, 0)], ['up', ...item(rightAt, 0)]]);
  const quoted = written(await events());
  mouse.quote = { rows: quote.length, quoted, marks: quoteMarks };
  check(
    'a quote with a bar at its left, dragged over from the edge: neither marked nor copied with the bar, the line the program broke is one, the list stays a list',
    quote.length > 1 &&
      near(quoteMarks.beforeBar, quoteMarks.pane) &&
      !near(quoteMarks.inText, quoteMarks.pane, 8) &&
      JSON.stringify(quoted) === JSON.stringify([{ pane: 1, text: `${sentence}\n\n- one\n- two`, reason: 'copy' }]),
    JSON.stringify(mouse.quote),
  );
  await show(TWO_LINES);

  // The menu in the dark theme.
  await theme('dark');
  await pointer([...right, ['move', ...item(rightAt, 1)]]);
  await shoot(page, 'terminal-17-menu-dark.png');
  await act({ action: 'menuClose' });
  await theme('light');
  await events();

  // copy-or-menu with a selection: the right button copies, no menu.
  await setOptions({ rightButton: 'copy-or-menu' });
  await pointer([
    ['down', ...cell(7, 0)],
    ['up', ...cell(7, 0)],
    ['down', ...cell(7, 0)],
    ['up', ...cell(7, 0)],
  ]);
  await pointer(right);
  const copyOrMenu = await events();
  mouse.copyOrMenu = copyOrMenu;
  check(
    'copy-or-menu with a selection, the right button: clipboard-write {reason: "copy"}, no menu, the selection gone',
    JSON.stringify(copyOrMenu) === JSON.stringify([['clipboard-write', { pane: 1, text: 'beta', reason: 'copy' }]]) &&
      (await selection()) === null,
    JSON.stringify(copyOrMenu),
  );

  // copy-on-select: copied on release; the right button asks for a paste, no menu.
  await setOptions({ rightButton: 'copy-on-select' });
  await pointer(drag(cell(0, 1), cell(6, 1)));
  const released = await events();
  await pointer(right);
  const pasted = await events();
  mouse.copyOnSelect = { released, pasted };
  check(
    'copy-on-select: clipboard-write {reason: "select"} at the release; the right button — paste-request {reason: "right-button"}',
    JSON.stringify(released) === JSON.stringify([['clipboard-write', { pane: 1, text: 'second', reason: 'select' }]]) &&
      JSON.stringify(pasted) === JSON.stringify([['paste-request', { pane: 1, reason: 'right-button' }]]),
    JSON.stringify({ released, pasted }),
  );

  // D102, copy-or-menu (the default): a selection is copied wherever the press is; without one the input line (the
  // cursor's line) pastes, a link elsewhere gives its menu, anything else the menu; Shift — the menu; a command
  // running by the shell's marks and the alternate screen — the menu; a program with the mouse — its report.
  await setOptions({ rightButton: 'copy-or-menu' });
  const smart = {};
  mouse.smartRight = smart;
  const pressRight = (at, o = {}) => [
    ['down', ...at, { button: 2, ...o }],
    ['context', ...at],
    ['up', ...at, { button: 2, ...o }],
  ];
  const menuOpen = async () => JSON.parse(await page.evaluate(() => globalThis.__term.state())).menuOpen;
  const PRESS_EVENTS = ['menu', 'paste-request', 'clipboard-write', 'pane-input'];
  /** The right button at `at`: the module's events of that press (what the shell's marks said before it left out). */
  const rightOn = async (at, o) => {
    await frames(2);
    await events();
    await pointer(pressRight(at, o));
    const heard = (await events()).filter(([name]) => PRESS_EVENTS.includes(name));
    return { heard, open: await menuOpen() };
  };
  /** Whatever is open closed, its events gone. */
  const closed = async () => {
    await frames(2);
    await act({ action: 'menuClose' });
    await events();
  };
  const PASTE = ['paste-request', { pane: 1, reason: 'input-line' }];
  const first = heard => JSON.stringify(heard[0] ?? null);
  await show('see https://example.com here\r\nuser@host ~ % ');
  await pointer([
    ['down', ...cell(1, 0)],
    ['up', ...cell(1, 0)],
    ['down', ...cell(1, 0)],
    ['up', ...cell(1, 0)],
  ]);
  await events();
  smart.copy = await rightOn(cell(16, 1));
  smart.copy.after = await selection();
  check(
    'D102, copy-or-menu: “see” selected, the right button on the input line — clipboard-write {reason: "copy"} (the copy wins over the paste), no menu, the selection gone',
    JSON.stringify(smart.copy.heard) ===
      JSON.stringify([['clipboard-write', { pane: 1, text: 'see', reason: 'copy' }]]) &&
      !smart.copy.open &&
      smart.copy.after === null,
    JSON.stringify(smart.copy),
  );
  smart.paste = await rightOn(cell(16, 1));
  await closed();
  smart.prompt = await rightOn(cell(2, 1));
  await closed();
  check(
    'D102, copy-or-menu: no selection, the right button on the input line (after the prompt, and on its words) — paste-request {reason: "input-line"}, the module opens no menu',
    first(smart.paste.heard) === JSON.stringify(PASTE) && first(smart.prompt.heard) === JSON.stringify(PASTE),
    JSON.stringify({ paste: smart.paste, prompt: smart.prompt }),
  );
  // The link on row 0, not the input line: its menu; its second item, Copy link, proves whose menu it is.
  const linkAt = cell(8, 0);
  smart.link = await rightOn(linkAt);
  await pointer([
    ['down', ...item(linkAt, 1)],
    ['up', ...item(linkAt, 1)],
  ]);
  smart.link.chosen = (await events()).filter(([name]) => PRESS_EVENTS.includes(name) && name !== 'menu');
  check(
    'D102, copy-or-menu: the right button on a link off the input line — its menu (nothing opened); Copy link there copies the address',
    JSON.stringify(smart.link.heard) === JSON.stringify([['menu', { open: true }]]) &&
      smart.link.open &&
      JSON.stringify(smart.link.chosen) ===
        JSON.stringify([['clipboard-write', { pane: 1, text: 'https://example.com', reason: 'link' }]]),
    JSON.stringify(smart.link),
  );
  smart.elsewhere = await rightOn(cell(10, 5));
  await closed();
  smart.shift = await rightOn(cell(16, 1), { shift: true });
  await closed();
  check(
    'D102, copy-or-menu: the right button on an empty row — the menu; ⇧ + the right button on the input line — the menu, no paste',
    JSON.stringify(smart.elsewhere.heard) === JSON.stringify([['menu', { open: true }]]) &&
      smart.elsewhere.open &&
      JSON.stringify(smart.shift.heard) === JSON.stringify([['menu', { open: true }]]) &&
      smart.shift.open,
    JSON.stringify({ elsewhere: smart.elsewhere, shift: smart.shift }),
  );
  // The shell's marks: a command running (C) — the cursor's line is not the input line; after D and a prompt it is.
  await show('\x1b]133;A\x07$ \x1b]133;B\x07sleep 5\r\n\x1b]133;C\x07');
  smart.running = await rightOn(cell(0, 1));
  await closed();
  await feed('\x1b]133;D;0\x07\x1b]133;A\x07$ \x1b]133;B\x07');
  await frames(2);
  smart.finished = await rightOn(cell(1, 1));
  await closed();
  // A full-screen program on the alternate screen, without the mouse: the menu.
  await show('$ \x1b[?1049hless');
  smart.alternate = await rightOn(cell(1, 0));
  await closed();
  await feed('\x1b[?1049l');
  check(
    'D102, copy-or-menu: a command running by the marks (OSC 133 C) — the menu; after D and A — the paste; the alternate screen — the menu',
    JSON.stringify(smart.running.heard) === JSON.stringify([['menu', { open: true }]]) &&
      first(smart.finished.heard) === JSON.stringify(PASTE) &&
      JSON.stringify(smart.alternate.heard) === JSON.stringify([['menu', { open: true }]]),
    JSON.stringify({ running: smart.running, finished: smart.finished, alternate: smart.alternate }),
  );
  // A program with the mouse (1002 + 1006) on the input line: the right button is its report, nothing pasted.
  await show('$ \x1b[?1002h\x1b[?1006h');
  smart.program = await rightOn(cell(1, 0));
  await closed();
  check(
    'D102, copy-or-menu: a program with the mouse — the right button reported (ESC[<2;2;1M, ESC[<2;2;1m), no paste, no menu',
    JSON.stringify(inputs(smart.program.heard)) === JSON.stringify(['\x1b[<2;2;1M', '\x1b[<2;2;1m']) &&
      smart.program.heard.every(([name]) => name === 'pane-input') &&
      !smart.program.open,
    JSON.stringify(smart.program),
  );
  await show(TWO_LINES);

  // The menu's Paste (under Copy and Copy as one line).
  await setOptions({ rightButton: 'menu' });
  await pointer([...right, ['down', ...item(rightAt, 2)], ['up', ...item(rightAt, 2)]]);
  const menuPaste = (await events()).filter(([name]) => name !== 'menu');
  mouse.menuPaste = menuPaste;
  check(
    'the menu’s Paste: paste-request {reason: "menu"}',
    JSON.stringify(menuPaste) === JSON.stringify([['paste-request', { pane: 1, reason: 'menu' }]]),
    JSON.stringify(menuPaste),
  );

  // A program with the mouse (1002 + 1006): a click is reported; with Shift the terminal selects.
  const lines = Array.from({ length: 10 }, (_, index) => `line ${index} of the program`).join('\r\n');
  await show(`${lines}\x1b[?1002h\x1b[?1006h`);
  await pointer([
    ['down', ...cell(6, 4)],
    ['up', ...cell(6, 4)],
  ]);
  const reported = inputs(await events());
  mouse.programClick = reported;
  check(
    'a program with the mouse (1002, 1006), a click on row 4, column 6: pane-input ESC[<0;7;5M and ESC[<0;7;5m',
    JSON.stringify(reported) === JSON.stringify(['\x1b[<0;7;5M', '\x1b[<0;7;5m']),
    shown(reported),
  );
  await pointer(drag(cell(0, 7), cell(5, 7, 0.75), { shift: true }));
  const shifted = await events();
  const local = await selection();
  mouse.shift = { events: shifted, selection: local };
  check(
    'the same with Shift: a local selection, no pane-input',
    local === 'line 7' && inputs(shifted).length === 0,
    JSON.stringify(mouse.shift),
  );

  // Movement without a button: nothing without 1003; one report per new cell with it.
  await pointer([['move', 1, 1]]);
  const across = (from, steps, by) =>
    Array.from({ length: steps }, (_, step) => ['move', from + step * by, cell(0, 4)[1]]);
  await pointer(across(4 + 10.1 * grid.cell, 40, grid.cell / 8));
  const without = inputs(await events());
  await feed('\x1b[?1003h\x1b[?1006h');
  await pointer([['move', 1, 1], ...across(4 + 10.1 * grid.cell, 40, grid.cell / 8)]);
  const motion = inputs(await events());
  await pointer(across(4 + 14.2 * grid.cell, 10, grid.cell / 25));
  const still = inputs(await events());
  mouse.motion = { without, motion, still };
  check(
    'a program with 1002 and no 1003: moving without a button over 5 cells sends nothing',
    without.length === 0,
    shown(without),
  );
  check(
    'with 1003: 40 steps over 5 cells of one row — exactly 5 pane-input ESC[<35;x;5M, x growing; 10 more inside the last cell — none',
    JSON.stringify(motion) === JSON.stringify([11, 12, 13, 14, 15].map(x => `\x1b[<35;${x};5M`)) && still.length === 0,
    shown(mouse.motion),
  );

  // The copy keys during a drag: the drag ends, one copy, no selection after, the movement after selects nothing.
  await show('see https://example.com plain\r\n');
  await pointer([
    ['down', ...cell(0, 0)],
    ['move', ...cell(13, 0), { buttons: 1 }],
  ]);
  const taken = await act({ action: 'takeSelection', clear: true });
  await pointer([
    ...Array.from({ length: 10 }, (_, step) => ['move', ...cell(14 + step, 0), { buttons: 1 }]),
    ['up', ...cell(24, 0)],
  ]);
  const afterTake = await selection();
  const takeEvents = await events();
  mouse.takeSelection = { taken, afterTake, takeEvents };
  check(
    'a drag under way, takeSelection {clear: true}, 10 more movements: one copy (“see https://e”, wasDragging), no selection after',
    JSON.stringify(taken) === JSON.stringify({ text: 'see https://e', wasDragging: true }) &&
      afterTake === null &&
      takeEvents.length === 0,
    JSON.stringify(mouse.takeSelection),
  );

  // The wheel on the alternate screen, the mouse not taken: arrows for the program.
  await show('\x1b[?1049hfull-screen program');
  await pointer([['wheel', ...cell(3, 3), 3]]);
  const arrows = inputs(await events());
  mouse.wheel = arrows;
  check(
    'the wheel on the alternate screen without the mouse: pane-input with arrow keys',
    JSON.stringify(arrows) === JSON.stringify(['\x1b[A\x1b[A\x1b[A']),
    shown(arrows),
  );

  // The browser's context menu: every one cancelled.
  const contextMenus = await page.evaluate(() => globalThis.__contextMenus);
  mouse.contextMenus = contextMenus;
  check(
    'every contextmenu event of the run is cancelled (defaultPrevented)',
    contextMenus.length >= 4 && contextMenus.every(Boolean),
    JSON.stringify(contextMenus),
  );

  // Two panes (step 11's split): a press in the pane that is not focused focuses it and selects there; one selection
  // in the workspace; the actions name their pane. Then back to one pane.
  await show('left pane words\r\n');
  const split = await act({ action: 'split', direction: 'right' });
  const second = split.pane;
  await page.evaluate(
    pane => globalThis.__term.pane_feed(pane, new TextEncoder().encode('second pane words\r\n'), performance.now()),
    second,
  );
  await frames(3);
  await act({ action: 'selectAll', pane: second });
  const rightBefore = await page.evaluate(pane => globalThis.__term.pane_selection(pane) ?? null, second);
  await events();
  await pointer([
    ['down', ...cell(7, 0)],
    ['up', ...cell(7, 0)],
    ['down', ...cell(7, 0)],
    ['up', ...cell(7, 0)],
  ]);
  const panes = {
    split: second,
    rightBefore,
    events: (await events()).filter(([name]) => name === 'focus-changed'),
    left: await selection(),
    right: await page.evaluate(pane => globalThis.__term.pane_selection(pane) ?? null, second),
    focused: (await page.evaluate(() => JSON.parse(globalThis.__term.state()))).focusedPane,
  };
  mouse.panes = panes;
  check(
    'two panes: a double click in the pane without the focus focuses it (focus-changed) and selects a word there; the other pane’s selection goes',
    rightBefore === 'second pane words' &&
      JSON.stringify(panes.events) === JSON.stringify([['focus-changed', { pane: 1 }]]) &&
      panes.left === 'pane' &&
      panes.right === null &&
      panes.focused === 1,
    JSON.stringify(panes),
  );
  await act({ action: 'closePane', pane: second });
  await frames(3);
  await events();

  // The notice: shown, gone after six seconds of the page's clock (tick), not the wall's.
  await show('');
  const palette = await theme('light');
  const width = (16 + 4) * grid.cell;
  const height = grid.line + 16;
  const inside = image => image.at(Math.round((viewport.width - width) / 2 + 6), Math.round(viewport.height - 16 - 4));
  await page.evaluate(() => {
    globalThis.__term.notice('Paste is blocked');
    globalThis.__term.tick(1_000_000);
  });
  let image = await pixels(img => near(inside(img), palette.tabBar));
  const visible = inside(image);
  await shoot(page, 'terminal-18-notice.png');
  await page.evaluate(() => globalThis.__term.tick(1_005_999));
  await frames(3);
  const stillVisible = inside(await pixels(() => true));
  await page.evaluate(() => globalThis.__term.tick(1_006_000));
  image = await pixels(img => near(inside(img), palette.background));
  const gone = inside(image);
  mouse.notice = { visible, stillVisible, gone, box: { width, height } };
  check(
    'notice("Paste is blocked"): the line is drawn over the panes, still there at 5999 ms of tick, gone at 6000 ms',
    near(visible, palette.tabBar) && near(stillVisible, palette.tabBar) && near(gone, palette.background),
    JSON.stringify(mouse.notice),
  );

  // The page's calls (step 15): a writeText for each of the eight clipboard-write above, a readText for each of the
  // five paste-request unless Chrome blocks reading (the run sets no permission: what Chrome for Testing starts with;
  // then the three of the input line open the menu instead, D102).
  const clipboard = await page.evaluate(() => globalThis.__clipboardLog);
  const readPermission = await page.evaluate(
    async () => (await navigator.permissions.query({ name: 'clipboard-read' })).state,
  );
  const expected = [
    ...Array.from({ length: 8 }, () => 'writeText'),
    ...(readPermission === 'denied' ? [] : Array.from({ length: 5 }, () => 'readText')),
  ];
  mouse.clipboard = { calls: clipboard, readPermission };
  check(
    'the clipboard: the page wrote each clipboard-write (8 × writeText) and read for each paste-request unless Chrome blocks it (5 × readText) — the stand-in only, no real clipboard event in the run',
    JSON.stringify([...clipboard].sort()) === JSON.stringify([...expected].sort()),
    `${clipboard.join(', ')}; clipboard-read: ${readPermission}`,
  );
};
