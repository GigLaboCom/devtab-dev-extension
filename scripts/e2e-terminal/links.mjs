// Links in the terminal's output (step 21), in the Terminal section of the built extension with the scripted companion
// (its shell says nothing; `terminalPaths` are the paths that are there, `src/main.rs` a file of its project): run by
// ./section.mjs in its browser, after the clipboard. The output is fed to the focused pane by the module's own export,
// the gesture is the page's events — the modifier's keys on the window, the pointer's events on the canvas with the
// modifier (⌘ on a Mac, Ctrl elsewhere) — and what reached the companion is read from the fake host's log (each link
// asked about or opened by the length of its text, an address by its scheme). Nothing is opened for real: in the
// terminal frame `chrome.tabs.create` records each tab and opens only the app's own pages (a file's tab of Projects);
// a web address is never loaded (and `https://example.com/` is answered by the test, should anything ask for it). A
// line the module draws over the workspace is seen as pixels that change at the bottom of the canvas (its words are the
// unit tests'). Screenshots: terminal-links-*.png.

/* global document, window, chrome, requestAnimationFrame, PointerEvent, KeyboardEvent, MouseEvent -- page.evaluate callbacks run in the pages */

/** Only against a hang: what the page and the companion do in a few turns. */
const STEP_TIMEOUT_MS = 10_000;
/** The tab strip over the panes, CSS pixels (crates/terminal-view/src/workspace/strip.rs). */
const TAB_BAR_PX = 30;
const MAC = process.platform === 'darwin';
const FILE_MANAGER = MAC ? 'Finder' : process.platform === 'win32' ? 'File Explorer' : 'file manager';
const PROJECT = 'p_abcdefgh23';
const PATHS = {
  'src/main.rs': { kind: 'file', place: { project: PROJECT, path: 'src/main.rs' } },
  'docs/report.pdf': { kind: 'file', place: null },
};
const MAIN_RS = `${Array.from({ length: 20 }, (_, index) => `// line ${index + 1}`).join('\n')}\n`;
/** The gesture's modifier, and with the second one, as the pointer's and the keys' options. */
const GESTURE = MAC ? { meta: true } : { ctrl: true };
const SECOND = { ...GESTURE, alt: true };
/** The row the checks write: the address at columns 4–23, the path at 29–42. */
const ROW = 'see https://example.com/ and src/main.rs:12 here\r\n';
const AT_ADDRESS = 10;
const AT_PATH = 33;
/** In `open docs/report.pdf now`: on the path. */
const AT_PDF = 10;
/** A watched pane draws its line («Typing is off…») over its first row: its grid starts a row lower. */
const WATCHED = 1;

export const runLinkChecks = async ({
  check,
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
  ctx,
  id,
}) => {
  const result = (report.terminalLinks = {});
  const mode = extra => ({
    terminal: 'allow',
    terminalShell: 'quiet',
    openFiles: true,
    terminalPaths: PATHS,
    ...extra,
  });
  await ctx.route('https://example.com/**', route =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<title>stub</title>' }),
  );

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
  const links = (from, method) =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'terminal-link' && (!method || r.method === method));
  const calls = (from, method) =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.method === method);
  /**
   * The page has handled all the companion sent it and sent all it was going to: the companion tells `terminal.changed`
   * again (`terminalTell`) and the page answers with `terminal.state` — the ports keep the order both ways, so an answer
   * the companion gave before (and the tab the page opens on it) and a call the page made before come first. The
   * barrier before a check that something did not happen (no call, no tab); whether it came.
   */
  const heard = async () => {
    const from = logOf().length;
    command({ terminalTell: true });
    return until(() => {
      const after = logOf().slice(from);
      const told = after.findIndex(r => r.event === 'command' && r.command?.includes('terminalTell'));
      return told >= 0 && after.slice(told).some(r => r.event === 'in' && r.method === 'terminal.state');
    });
  };

  /** A page of the section in `kind`, the module reached from the test, the helpers in its frame. */
  const start = async kind => {
    const page = await open();
    const seen = await reach(page, kind);
    const frame = pageFrame(page);
    const ready =
      seen.reached &&
      (await moduleReady(page)) &&
      (await frame.evaluate(async () => {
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
    if (!ready) return { page, ready };
    await frame.evaluate(
      ({ tabBar }) => {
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
          ctrlKey: !!o.ctrl,
          metaKey: !!o.meta,
          altKey: !!o.alt,
        });
        // The tabs a link opens: recorded; a web address never loads, the app's own pages open.
        window.__tabs = [];
        const create = chrome.tabs.create.bind(chrome.tabs);
        chrome.tabs.create = (properties, ...rest) => {
          window.__tabs.push(properties.url);
          return /^https?:/i.test(properties.url) ? Promise.resolve({ id: -1 }) : create(properties, ...rest);
        };
        const grid = JSON.parse(globalThis.__term.stats()).grid;
        const pane = JSON.parse(globalThis.__term.state()).focusedPane;
        globalThis.__links = {
          cell: (column, row, at = 0.25) => [4 + (column + at) * grid.cell, tabBar + 4 + (row + 0.5) * grid.line],
          down: (x, y, o = {}) =>
            canvas.dispatchEvent(
              new PointerEvent('pointerdown', options(x, y, { ...o, buttons: 1 << (o.button ?? 0) })),
            ),
          move: (x, y, o = {}) => canvas.dispatchEvent(new PointerEvent('pointermove', options(x, y, o))),
          up: (x, y, o = {}) => canvas.dispatchEvent(new PointerEvent('pointerup', options(x, y, o))),
          context: (x, y) => canvas.dispatchEvent(new MouseEvent('contextmenu', { ...options(x, y), button: 2 })),
          key: (type, o = {}) =>
            window.dispatchEvent(
              new KeyboardEvent(type, {
                key: o.meta ? 'Meta' : o.ctrl ? 'Control' : 'Shift',
                ctrlKey: !!o.ctrl,
                metaKey: !!o.meta,
                shiftKey: !!o.shift,
                altKey: !!o.alt,
                bubbles: true,
                cancelable: true,
              }),
            ),
          show: text => {
            globalThis.__term.pane_reset(pane);
            globalThis.__term.pane_feed(pane, new TextEncoder().encode(text), performance.now());
          },
          selection: () => globalThis.__term.pane_selection(pane) ?? null,
        };
      },
      { tabBar: TAB_BAR_PX },
    );
    const frames = (turns = 2) =>
      frame.evaluate(async n => {
        for (let i = 0; i < n; i++) await new Promise(r => requestAnimationFrame(r));
      }, turns);
    const cell = (column, row = 0) => frame.evaluate(([c, r]) => globalThis.__links.cell(c, r), [column, row]);
    /** Pointer steps in one turn of the page, then a few frames. */
    const pointer = async steps => {
      await frame.evaluate(list => {
        for (const [what, at, o] of list) globalThis.__links[what](at[0], at[1], o);
      }, steps);
      await frames(3);
    };
    const key = async (type, o) => {
      await frame.evaluate(([t, options]) => globalThis.__links.key(t, options), [type, o]);
      await frames(2);
    };
    const show = async text => {
      await frame.evaluate(value => globalThis.__links.show(value), text);
      await frames(3);
    };
    /** The gesture's modifier pressed, the pointer onto the cell with it; the module waits there. */
    const hover = async (column, o = GESTURE, row = 0) => {
      await key('keydown', o);
      await pointer([['move', await cell(column, row), o]]);
    };
    const click = async (column, o = GESTURE, row = 0) => {
      const at = await cell(column, row);
      await pointer([
        ['down', at, o],
        ['up', at, o],
      ]);
    };
    const tabs = () => frame.evaluate(() => window.__tabs.slice());
    const canvas = frameOf(page).locator('canvas');
    const line = await frame.evaluate(() => JSON.parse(globalThis.__term.stats()).grid.line);
    /** A row of the grid (the left half of the canvas) as PNG bytes: what changes when a link on it is underlined. */
    const rowShot = async (row = 0) => {
      const box = await canvas.boundingBox();
      return (
        await page.screenshot({
          clip: {
            x: Math.round(box.x),
            y: Math.round(box.y + TAB_BAR_PX + 4 + row * line),
            width: Math.round(box.width / 2),
            height: Math.ceil(line),
          },
        })
      ).toString('base64');
    };
    /**
     * The gesture onto a path the companion is asked about: done once the module underlined it — its answer came back
     * (the row's pixels change); whether it did. The pointer goes onto the path before the modifier (a move without it
     * lets go: nothing underlined), and the row is taken there: the modifier pressed where the pointer was would
     * underline the link there first, and the row would change before the answer.
     */
    const hoverPath = async (column, o = GESTURE, row = 0) => {
      await pointer([['move', await cell(column, row), {}]]);
      const plain = await rowShot(row);
      await hover(column, o, row);
      return until(async () => (await rowShot(row)) !== plain);
    };
    /** The bottom middle of the canvas, where the module draws its line over the workspace, as PNG bytes. */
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
    /**
     * The terminal settings changed in the storage; done once the change was heard here — after the page's own listener
     * (added at its load, so called first), which passes it on to the module.
     */
    const settings = async change => {
      await frame.evaluate(
        value =>
          new Promise(resolve => {
            const heard = changes => {
              if (!('terminalSettings' in changes)) return;
              chrome.storage.onChanged.removeListener(heard);
              resolve(true);
            };
            chrome.storage.onChanged.addListener(heard);
            void chrome.storage.local
              .get('terminalSettings')
              .then(({ terminalSettings }) =>
                chrome.storage.local.set({ terminalSettings: { ...(terminalSettings ?? { version: 1 }), ...value } }),
              );
          }),
        change,
      );
      await frames(3);
    };
    /** The theme set to `mode`; done once the page wears it. */
    const theme = async mode => {
      await frame.evaluate(
        value => chrome.storage.local.set({ theme: { mode: value, light: 'default-light', dark: 'tokyo-night' } }),
        mode,
      );
      await frameOf(page).locator(`html[data-mode="${mode}"]`).waitFor({ state: 'attached', timeout: STEP_TIMEOUT_MS });
      await frames(5);
    };
    await show('');
    const blank = await noticeArea();
    return {
      page,
      ready,
      frame,
      frames,
      cell,
      pointer,
      key,
      show,
      hover,
      click,
      tabs,
      noticeArea,
      blank,
      settings,
      theme,
      hoverPath,
    };
  };

  const startMark = logOf().length;
  await freshMode(mode());
  command({ addFile: { project: PROJECT, path: 'src/main.rs', text: MAIN_RS } });
  let keptSettings;
  let s = await start('allow');
  try {
    check('terminal links: the section allowed, the module ready and reached from the test', s.ready);
    if (!s.ready) return;
    keptSettings = (await s.frame.evaluate(() => chrome.storage.local.get('terminalSettings'))).terminalSettings;
    const attached = await until(() => calls(startMark, 'terminal.attach').length > 0);

    // ---- an address: the gesture's click opens a new Chrome tab on it -------------------------------------------------
    await s.show(ROW);
    await s.hover(AT_ADDRESS);
    await shoot(s.page, 'terminal-links-01-address-light.png');
    await s.click(AT_ADDRESS);
    const addressTab = await until(async () => (await s.tabs()).includes('https://example.com/'));
    result.address = { attached, tabs: await s.tabs() };
    check(
      `terminal links: ${MAC ? '⌘' : 'Ctrl'}-click on https://example.com/ — a new Chrome tab on it (recorded, not loaded)`,
      attached && addressTab,
      JSON.stringify(result.address),
    );
    await s.key('keyup');

    // ---- a selection: the link yields — no underline, the click only drops it; the next click opens -------------------
    await s.pointer([
      ['down', await s.cell(0)],
      ['move', await s.cell(47), { buttons: 1 }],
      ['up', await s.cell(47)],
    ]);
    const selected = await s.frame.evaluate(() => globalThis.__links.selection());
    const tabsBefore = (await s.tabs()).length;
    await s.hover(AT_ADDRESS);
    await shoot(s.page, 'terminal-links-02-selection-no-underline.png');
    await s.click(AT_ADDRESS);
    // The click is handled once the selection is gone (the module's state): a link it opened would be open by then —
    // the module hands on its events right after the pointer's, and an address opens its Chrome tab at once.
    const dropped = await until(async () => (await s.frame.evaluate(() => globalThis.__links.selection())) === null);
    const afterFirst = {
      tabs: (await s.tabs()).length,
      selection: await s.frame.evaluate(() => globalThis.__links.selection()),
    };
    await s.click(AT_ADDRESS);
    const secondOpened = await until(async () => (await s.tabs()).length === tabsBefore + 1);
    result.selection = { selected, afterFirst, secondOpened };
    check(
      'terminal links: a selected line, the gesture over its address — the first click opens nothing and drops the selection; the second opens the tab',
      !!selected && dropped && afterFirst.tabs === tabsBefore && afterFirst.selection === null && secondOpened,
      JSON.stringify(result.selection),
    );
    await s.key('keyup');

    // ---- a path: asked about once while the pointer stays; the click opens it in a tab of Projects --------------------
    let mark = logOf().length;
    const underlined = await s.hoverPath(AT_PATH);
    const asked = links(mark, 'terminal.resolvePath').length > 0;
    await shoot(s.page, 'terminal-links-03-path-underline-light.png');
    const probes = links(mark, 'terminal.resolvePath');
    check(
      'terminal links: the gesture over src/main.rs:12 — one terminal.resolvePath, its text noted by its length only (the underline: terminal-links-03)',
      asked &&
        underlined &&
        probes.length === 1 &&
        probes[0].length === 'src/main.rs:12'.length &&
        !('text' in probes[0]),
      JSON.stringify(probes),
    );
    mark = logOf().length;
    const pagesBefore = ctx.pages().length;
    await s.click(AT_PATH);
    const projectsTab = await until(async () =>
      (await s.tabs()).some(url => /#\/projects\/open\/[0-9a-f]{32}$/.test(url)),
    );
    const claimed = await until(() => calls(mark, 'openFile.claim').length === 1);
    const opened = ctx.pages().slice(pagesBefore);
    const fileShown = opened.length
      ? await until(async () => (await opened[0].locator('body').innerText()).includes('main.rs'))
      : false;
    result.path = {
      tabs: (await s.tabs()).slice(-1),
      openPath: links(mark, 'terminal.openPath'),
      claimed,
      fileShown,
    };
    check(
      'terminal links: the gesture’s click on the path — terminal.openPath editor, a new tab of Projects on #/projects/open/<token>, the token claimed and main.rs shown',
      projectsTab && claimed && fileShown && result.path.openPath.some(r => r.action === 'editor'),
      JSON.stringify(result.path),
    );
    for (const extra of opened) await extra.close();
    await s.page.bringToFront();
    await s.key('keyup');

    // ---- the menu on the path: «Show in <file manager>» --------------------------------------------------------------
    const at = await s.cell(AT_PATH);
    await s.pointer([
      ['down', at, { button: 2 }],
      ['context', at],
      ['up', at, { button: 2 }],
    ]);
    const menuOpen = JSON.parse(await s.frame.evaluate(() => globalThis.__term.state())).menuOpen;
    await shoot(s.page, 'terminal-links-04-menu-light.png');
    mark = logOf().length;
    await s.frame.evaluate(() => {
      for (let step = 0; step < 3; step++) globalThis.__term.act(JSON.stringify({ action: 'menuMove', delta: 1 }));
      globalThis.__term.act(JSON.stringify({ action: 'menuChoose' }));
    });
    const revealed = await until(() => links(mark, 'terminal.openPath').some(r => r.action === 'reveal'));
    check(
      `terminal links: the right button on the path, «Show in ${FILE_MANAGER}» — terminal.openPath reveal`,
      menuOpen && revealed,
      JSON.stringify(links(mark)),
    );

    // ---- the second gesture: the other action, a dashed underline ---------------------------------------------------
    mark = logOf().length;
    const tabsBeforeSecond = (await s.tabs()).length;
    await s.hover(AT_PATH, SECOND);
    await shoot(s.page, 'terminal-links-05-dashed-light.png');
    await s.click(AT_PATH, SECOND);
    const second = await until(() => links(mark, 'terminal.openPath').some(r => r.action === 'reveal'));
    const secondHeard = await heard();
    check(
      `terminal links: ${MAC ? '⌘⌥' : 'Ctrl+Alt'}-click on the path («Clicking a file path» = the editor) — terminal.openPath reveal, no new tab`,
      second && secondHeard && (await s.tabs()).length === tabsBeforeSecond,
      JSON.stringify(links(mark)),
    );
    await s.key('keyup');

    // ---- the dark theme: the underline and the menu ------------------------------------------------------------------
    await s.theme('dark');
    await s.hover(AT_PATH);
    await s.frames(3);
    await shoot(s.page, 'terminal-links-06-path-underline-dark.png');
    await s.key('keyup');
    await s.pointer([
      ['down', at, { button: 2 }],
      ['context', at],
      ['up', at, { button: 2 }],
    ]);
    await shoot(s.page, 'terminal-links-07-menu-dark.png');
    await s.frame.evaluate(() => globalThis.__term.act(JSON.stringify({ action: 'menuClose' })));
    await s.theme('light');

    // ---- «Open it with the default app»: the gesture asks for the system's program, the second one reveals ----------
    await s.settings({ pathClick: 'system' });
    await s.show('open docs/report.pdf now\r\n');
    mark = logOf().length;
    const tabsBeforeSystem = (await s.tabs()).length;
    await s.hoverPath(AT_PDF);
    await s.click(AT_PDF);
    await s.key('keyup');
    await s.hover(AT_PDF, SECOND);
    await s.click(AT_PDF, SECOND);
    const both = await until(() => links(mark, 'terminal.openPath').length >= 2);
    const bothHeard = await heard();
    const actions = links(mark, 'terminal.openPath').map(r => r.action);
    check(
      'terminal links: «Clicking a file path» = the default app — the click on docs/report.pdf asks openPath system, the second gesture reveal; no new tab, no text in the log',
      both &&
        bothHeard &&
        JSON.stringify(actions) === JSON.stringify(['system', 'reveal']) &&
        links(mark, 'terminal.openPath').every(r => !('text' in r)) &&
        (await s.tabs()).length === tabsBeforeSystem,
      JSON.stringify(actions),
    );
    await s.key('keyup');

    // ---- «The system's default browser»: the companion is handed the address, no tab ---------------------------------
    await s.settings({ addressOpensIn: 'system' });
    await s.show(ROW);
    mark = logOf().length;
    const tabsBeforeBrowser = (await s.tabs()).length;
    await s.hover(AT_ADDRESS);
    await s.click(AT_ADDRESS);
    const handed = await until(() => links(mark, 'terminal.openAddress').length === 1);
    const handedHeard = await heard();
    const record = links(mark, 'terminal.openAddress')[0];
    check(
      'terminal links: «Open web addresses in» = the system’s browser — one terminal.openAddress (scheme https, no address), no new tab',
      handed &&
        handedHeard &&
        links(mark, 'terminal.openAddress').length === 1 &&
        record.scheme === 'https' &&
        !JSON.stringify(record).includes('example') &&
        (await s.tabs()).length === tabsBeforeBrowser,
      JSON.stringify(record ?? null),
    );
    await s.key('keyup');
    await s.page.close();

    // ---- a companion without the system's browser and without a program for the file: a Chrome tab and the line -----
    await freshMode(mode({ terminalSystemBrowser: false, terminalSystemOpen: false }));
    s = await start('allow');
    if (s.ready) {
      await s.show(ROW);
      await s.hover(AT_ADDRESS);
      await s.click(AT_ADDRESS);
      const fallback = await until(async () => (await s.tabs()).includes('https://example.com/'));
      const fallbackLine = await until(async () => (await s.noticeArea()) !== s.blank);
      await shoot(s.page, 'terminal-links-08-browser-fallback.png');
      check(
        'terminal links: the companion has no browser to hand it to — a Chrome tab on the address after all, and the line',
        fallback && fallbackLine,
        JSON.stringify({ fallback, fallbackLine }),
      );
      await s.key('keyup');
      await s.frame.evaluate(() => globalThis.__term.notice(null));
      await until(async () => (await s.noticeArea()) === s.blank);
      await s.show('open docs/report.pdf now\r\n');
      mark = logOf().length;
      await s.hoverPath(AT_PDF);
      const tabsBeforeFailed = (await s.tabs()).length;
      await s.click(AT_PDF);
      const failedLine = await until(async () => (await s.noticeArea()) !== s.blank);
      check(
        'terminal links: no program of the system for the file — the line (systemOpenFailed), no tab',
        failedLine && (await s.tabs()).length === tabsBeforeFailed,
        JSON.stringify(links(mark)),
      );
      await s.key('keyup');
    }
    await s.page.close();

    // ---- watch only: paths are not asked about nor opened; an address still goes to the system's browser -------------
    // The workspace allowed first (its pane), then moved to watch on the way, as the person would.
    await freshMode(mode());
    s = await start('allow');
    const watching = s.ready && (command({ terminalPosition: 'watch' }), (await reach(s.page, 'watch')).reached);
    check('terminal links: allow → watch on the way (cmd), the same page', watching);
    if (watching) {
      await s.show(ROW);
      mark = logOf().length;
      // A path the page only watches is never asked about: the module decides it on the move, without the wait it gives a
      // path before it asks (crates/terminal-view/src/pointer/links.rs `link_hover`: the probe's wake only under
      // `paths: confirm`), and the page asks only while allowed. What the hover and the click sent is behind the barrier.
      await s.hover(AT_PATH, GESTURE, WATCHED);
      await s.click(AT_PATH, GESTURE, WATCHED);
      const watchLine = await until(async () => (await s.noticeArea()) !== s.blank);
      const watchHeard = await heard();
      await shoot(s.page, 'terminal-links-09-watch.png');
      check(
        'terminal links (watch): the gesture over the path asks nothing and the click opens nothing — the line (watchPaths)',
        watchLine &&
          watchHeard &&
          links(mark, 'terminal.resolvePath').length === 0 &&
          links(mark, 'terminal.openPath').length === 0,
        JSON.stringify(links(mark)),
      );
      await s.key('keyup');
      mark = logOf().length;
      const tabsBeforeWatch = (await s.tabs()).length;
      await s.hover(AT_ADDRESS, GESTURE, WATCHED);
      await s.click(AT_ADDRESS, GESTURE, WATCHED);
      const watchAddress = await until(() => links(mark, 'terminal.openAddress').length === 1);
      const addressHeard = await heard();
      check(
        'terminal links (watch): the system’s browser — the companion opens an address in watch too (21A, decision 2): one openAddress, no tab',
        watchAddress &&
          addressHeard &&
          links(mark, 'terminal.openAddress').length === 1 &&
          (await s.tabs()).length === tabsBeforeWatch,
        JSON.stringify(links(mark)),
      );
      await s.key('keyup');
    }
    await s.page.close();

    // ---- Settings → Terminal: the links' block, its choice kept across a reload --------------------------------------
    const settingsPage = await ctx.newPage();
    try {
      await settingsPage.goto(`chrome-extension://${id}/src/app/index.html#/settings/terminal`);
      const block = settingsPage.locator('[data-settings="terminal-links"]');
      await block.waitFor({ timeout: STEP_TIMEOUT_MS });
      const shown = async () =>
        (await block.getByRole('combobox', { name: 'Open web addresses in' }).innerText()).trim();
      const beforeReload = await shown();
      await settingsPage.reload();
      await block.waitFor({ timeout: STEP_TIMEOUT_MS });
      const afterReload = await shown();
      const pathHint = await block.locator('[data-setting="terminal-path-click"]').innerText();
      await shoot(block, 'terminal-links-10-settings.png');
      result.settings = { beforeReload, afterReload };
      check(
        'terminal links: Settings → Terminal → Links — «The system’s default browser» kept across a reload; the default app’s line under «Clicking a file path»',
        beforeReload === 'The system’s default browser' &&
          afterReload === beforeReload &&
          pathHint.includes('The system decides which program opens each type of file'),
        JSON.stringify(result.settings),
      );
    } finally {
      await settingsPage.close();
    }
  } finally {
    await ctx.unroute('https://example.com/**').catch(() => undefined);
    const page = await open().catch(() => null);
    if (page) {
      await pageFrame(page)
        ?.evaluate(
          value =>
            value === undefined
              ? chrome.storage.local.remove('terminalSettings')
              : chrome.storage.local.set({ terminalSettings: value }),
          keptSettings,
        )
        .catch(() => undefined);
      await page.close();
    }
  }
};
