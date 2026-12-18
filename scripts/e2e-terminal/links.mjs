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

//
// Paths with blanks (terminal.findPath): the owner's path `~/Desktop/screens/Screenshot 2023-03-03 at 19.29.00.png` in a
// sentence, in quotes, with `\ ` and as a `file://` URI — the scripted companion has the file with U+202F before the
// time, as macOS names a screenshot — the gesture onto `19.29` underlines the whole path (the columns whose pixels
// change), moving over the path asks nothing more, the click opens the image viewer. Screenshots:
// terminal-links-11…14-blanks-*.png, terminal-links-15-blanks-viewer.png. `runRealPathChecks` — the same against the
// real companion (./real.mjs), files in its temporary home.

/* global document, window, chrome, requestAnimationFrame, PointerEvent, KeyboardEvent, MouseEvent -- page.evaluate callbacks run in the pages */

import { decodePng } from './png.mjs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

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
  // D102: a folder as `ls -F` and `git status` print it.
  'src/app/': { kind: 'folder', place: { project: PROJECT, path: 'src/app' } },
};
const MAIN_RS = `${Array.from({ length: 20 }, (_, index) => `// line ${index + 1}`).join('\n')}\n`;
/** The gesture's modifier, and with the second one, as the pointer's and the keys' options. */
const GESTURE = MAC ? { meta: true } : { ctrl: true };
const SECOND = { ...GESTURE, alt: true };
/** The third gesture: the default app (the editor when the setting is the default app). */
const THIRD = { ...GESTURE, shift: true };
/** D102: the fourth gesture — Projects (the file manager outside the projects). */
const FOURTH = { ...GESTURE, alt: true, shift: true };
/** D102: the address «Show in Projects» opens from the Terminal section. */
const revealTab = path =>
  new RegExp(`#/projects/${PROJECT}\\?reveal=${encodeURIComponent(path).replace(/[.]/g, '\\.')}$`);
/** The row the checks write: the address at columns 4–23, the path at 29–42. */
const ROW = 'see https://example.com/ and src/main.rs:12 here\r\n';
const AT_ADDRESS = 10;
const AT_PATH = 33;
/** In `open docs/report.pdf now`: on the path. */
const AT_PDF = 10;
/** A watched pane draws its line («Typing is off…») over its first row: its grid starts a row lower. */
const WATCHED = 1;

// ---- paths with blanks ----------------------------------------------------------------------------------------------
/** The owner's path as the screen shows it (a plain space before the time). */
export const SHOT = '~/Desktop/screens/Screenshot 2023-03-03 at 19.29.00.png';
/** The file's name as macOS writes it: U+202F (narrow no-break space) before the time. */
export const SHOT_NNBSP = SHOT.replace(' 19.29', '\u202f19.29');
const SHARED_NNBSP = SHOT_NNBSP.replace('~/Desktop', '/Users/Shared');
const SAMPLE_PNG = join(dirname(fileURLToPath(import.meta.url)), '../e2e-projects/fixtures/images/logo.png');
const VIEWER = /#\/projects\/images\/i_[a-z2-7]{10}$/;

/**
 * The lines with the path in its forms: what is shown, and the columns the whole path takes (`first..last`) — the
 * gesture goes onto `19.29` of each.
 */
export const blankForms = (path = SHOT, absolute = SHARED_NNBSP.replace('\u202f', ' ')) => {
  const escaped = path.replace(/ /g, '\\ ');
  const uri = `file://${absolute.replace(/ /g, '%20')}`;
  const lines = [
    { name: 'sentence', text: `I saved it to ${path}, then resized it.`, path },
    { name: 'quoted', text: `open '${path}' later`, path },
    { name: 'escaped', text: `ls ${escaped}`, path: escaped },
    { name: 'file-uri', text: `see ${uri} now`, path: uri },
  ];
  return lines.map(line => {
    const first = line.text.indexOf(line.path);
    return { ...line, first, last: first + line.path.length - 1, at: line.text.indexOf('19.29') };
  });
};

/** The columns whose pixels differ between two shots of a row (base64 PNG), by the grid's cell; null when none do. */
export const changedColumns = (before, after, cell, cssWidth) => {
  const a = decodePng(Buffer.from(before, 'base64'));
  const b = decodePng(Buffer.from(after, 'base64'));
  let low = Infinity;
  let high = -Infinity;
  for (let x = 0; x < Math.min(a.width, b.width); x++)
    for (let y = 0; y < Math.min(a.height, b.height); y++) {
      const [r1, g1, b1] = a.at(x, y);
      const [r2, g2, b2] = b.at(x, y);
      if (Math.abs(r1 - r2) + Math.abs(g1 - g2) + Math.abs(b1 - b2) > 24) {
        low = Math.min(low, x);
        high = Math.max(high, x);
      }
    }
  if (low === Infinity) return null;
  // The device's pixels to the grid's columns (the shot is CSS pixels × the scale; the grid starts 4 px in).
  const scale = a.width / Math.max(1, cssWidth);
  return { first: Math.floor((low / scale - 4) / cell), last: Math.floor((high / scale - 4) / cell) };
};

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
    terminalImages: {
      [SHOT_NNBSP]: { file: SAMPLE_PNG, place: null },
      [SHARED_NNBSP]: { file: SAMPLE_PNG, place: null },
    },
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
    const rowShot = async (row = 0, whole = false) => {
      const box = await canvas.boundingBox();
      return (
        await page.screenshot({
          clip: {
            x: Math.round(box.x),
            y: Math.round(box.y + TAB_BAR_PX + 4 + row * line),
            width: Math.round(whole ? box.width : box.width / 2),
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
    /**
     * `hoverPath`, and the columns of the row whose pixels the underline changed (`{first, last}`, null: none) — the
     * whole path, not only the word under the pointer.
     */
    const hoverSpan = async (column, o = GESTURE, row = 0) => {
      await pointer([['move', await cell(column, row), {}]]);
      const plain = await rowShot(row, true);
      await hover(column, o, row);
      let shot = plain;
      const underlined = await until(async () => (shot = await rowShot(row, true)) !== plain);
      // The underline is drawn in one frame: a few more, and the row read again.
      await frames(3);
      shot = await rowShot(row, true);
      const { cell: width } = await frame.evaluate(() => JSON.parse(globalThis.__term.stats()).grid);
      const box = await canvas.boundingBox();
      return { underlined, span: underlined ? changedColumns(plain, shot, width, Math.round(box.width)) : null };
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
     * (added at its load, so called first), which passes it on to the module. A change to what is stored already is
     * done at once: Chrome tells no one of it, and the page has it.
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
            void chrome.storage.local.get('terminalSettings').then(({ terminalSettings }) => {
              const next = { ...(terminalSettings ?? { version: 1 }), ...value };
              if (JSON.stringify(next) !== JSON.stringify(terminalSettings)) {
                return chrome.storage.local.set({ terminalSettings: next });
              }
              chrome.storage.onChanged.removeListener(heard);
              resolve(true);
            });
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
      hoverSpan,
    };
  };

  const startMark = logOf().length;
  await freshMode(mode());
  command({ addFile: { project: PROJECT, path: 'src/main.rs', text: MAIN_RS } });
  command({ addFile: { project: PROJECT, path: 'src/app/view.rs', text: '// a view\n' } });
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
    const asked = links(mark, 'terminal.findPath').length > 0;
    await shoot(s.page, 'terminal-links-03-path-underline-light.png');
    const probes = links(mark).filter(r => r.method === 'terminal.findPath' || r.method === 'terminal.resolvePath');
    check(
      'terminal links: the gesture over src/main.rs:12 — one terminal.findPath (the row as the window), its text noted by its length only (the underline: terminal-links-03)',
      asked &&
        underlined &&
        probes.length === 1 &&
        probes[0].method === 'terminal.findPath' &&
        probes[0].length === ROW.trimEnd().length &&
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
    // Open in editor, Open with the default app, Show in Projects (D102: the path is in a project), Show in Finder.
    await s.frame.evaluate(() => {
      for (let step = 0; step < 4; step++) globalThis.__term.act(JSON.stringify({ action: 'menuMove', delta: 1 }));
      globalThis.__term.act(JSON.stringify({ action: 'menuChoose' }));
    });
    const revealed = await until(() => links(mark, 'terminal.openPath').some(r => r.action === 'reveal'));
    check(
      `terminal links: the right button on the path, «Show in ${FILE_MANAGER}» — terminal.openPath reveal`,
      menuOpen && revealed,
      JSON.stringify(links(mark)),
    );

    // ---- D102: «Show in Projects» — the menu's item, the fourth gesture, a folder, outside the projects ------------------
    /** The pages a step opened that show Projects with `path` revealed in the tree (its row focused); the first, or null. */
    const projectsShowing = async (from, path) => {
      let found = null;
      await until(async () => {
        for (const opened of ctx.pages().slice(from)) {
          const focused = await opened
            .evaluate(() => document.activeElement?.closest?.('.kit-projects-row')?.getAttribute('data-path') ?? null)
            .catch(() => null);
          if (focused === path && !opened.url().includes('reveal=')) {
            found = opened;
            return true;
          }
        }
        return false;
      });
      return found;
    };
    mark = logOf().length;
    let pagesBeforeShow = ctx.pages().length;
    await s.pointer([
      ['down', at, { button: 2 }],
      ['context', at],
      ['up', at, { button: 2 }],
    ]);
    await s.frame.evaluate(() => {
      for (let step = 0; step < 3; step++) globalThis.__term.act(JSON.stringify({ action: 'menuMove', delta: 1 }));
      globalThis.__term.act(JSON.stringify({ action: 'menuChoose' }));
    });
    const menuTab = await until(async () => (await s.tabs()).some(url => revealTab('src/main.rs').test(url)));
    const menuShown = await projectsShowing(pagesBeforeShow, 'src/main.rs');
    if (menuShown) await shoot(menuShown, 'terminal-links-16-show-in-projects.png');
    result.showInProjects = {
      tab: (await s.tabs()).slice(-1),
      shown: !!menuShown,
      companion: links(mark, 'terminal.openPath').length,
    };
    check(
      'terminal links (D102): the menu on src/main.rs, «Show in Projects» — a new tab of Projects, the address without `reveal`, src/main.rs focused in the tree; the companion not asked to open',
      menuTab && !!menuShown && result.showInProjects.companion === 0,
      JSON.stringify(result.showInProjects),
    );
    for (const extra of ctx.pages().slice(pagesBeforeShow)) await extra.close();
    await s.page.bringToFront();
    // The same place again only after a second: the fourth gesture then.
    await sleep(1_100);
    pagesBeforeShow = ctx.pages().length;
    const tabsBeforeFourth = (await s.tabs()).length;
    await s.hover(AT_PATH, FOURTH);
    await shoot(s.page, 'terminal-links-17-fourth-gesture-hint.png');
    // A double click: one tab.
    const fourthAt = await s.cell(AT_PATH);
    await s.pointer([
      ['down', fourthAt, FOURTH],
      ['up', fourthAt, FOURTH],
      ['down', fourthAt, FOURTH],
      ['up', fourthAt, FOURTH],
    ]);
    const fourthTab = await until(async () => (await s.tabs()).length === tabsBeforeFourth + 1);
    const fourthShown = await projectsShowing(pagesBeforeShow, 'src/main.rs');
    await heard();
    const fourthTabs = (await s.tabs()).slice(tabsBeforeFourth);
    check(
      `terminal links (D102): ${MAC ? '⌘⌥⇧' : 'Ctrl+Alt+Shift'}-click on src/main.rs (twice) — one tab of Projects with src/main.rs focused`,
      fourthTab && fourthTabs.length === 1 && revealTab('src/main.rs').test(fourthTabs[0]) && !!fourthShown,
      JSON.stringify(fourthTabs),
    );
    for (const extra of ctx.pages().slice(pagesBeforeShow)) await extra.close();
    await s.page.bringToFront();
    await s.key('keyup');
    // A folder written with a slash after it: ⌘-click goes to Projects, ⌘⌥ to the file manager.
    await s.show('src/app/\r\n');
    pagesBeforeShow = ctx.pages().length;
    const folderUnderlined = await s.hoverPath(2);
    await s.click(2);
    const folderTab = await until(async () => (await s.tabs()).some(url => revealTab('src/app').test(url)));
    const folderShown = await projectsShowing(pagesBeforeShow, 'src/app');
    for (const extra of ctx.pages().slice(pagesBeforeShow)) await extra.close();
    await s.page.bringToFront();
    await s.key('keyup');
    mark = logOf().length;
    await s.hover(2, SECOND);
    await s.click(2, SECOND);
    const folderReveal = await until(() => links(mark, 'terminal.openPath').some(r => r.action === 'reveal'));
    check(
      `terminal links (D102): src/app/ (as ls -F prints it) is a link — ${MAC ? '⌘' : 'Ctrl'}-click shows it in Projects (the folder focused), ${MAC ? '⌘⌥' : 'Ctrl+Alt'}-click in the file manager`,
      folderUnderlined && folderTab && !!folderShown && folderReveal,
      JSON.stringify({ folderUnderlined, folderTab, folderShown: !!folderShown, folderReveal }),
    );
    await s.key('keyup');
    // Outside the projects: the menu passes the disabled item (three steps land on the file manager), the fourth gesture
    // shows the file manager; no tab.
    await s.show('open docs/report.pdf now\r\n');
    await s.hoverPath(AT_PDF);
    await s.key('keyup');
    mark = logOf().length;
    const tabsBeforeOutside = (await s.tabs()).length;
    const pdfAt = await s.cell(AT_PDF);
    await s.pointer([
      ['down', pdfAt, { button: 2 }],
      ['context', pdfAt],
      ['up', pdfAt, { button: 2 }],
    ]);
    await shoot(s.page, 'terminal-links-18-not-in-a-project.png');
    await s.frame.evaluate(() => {
      for (let step = 0; step < 3; step++) globalThis.__term.act(JSON.stringify({ action: 'menuMove', delta: 1 }));
      globalThis.__term.act(JSON.stringify({ action: 'menuChoose' }));
    });
    await s.hover(AT_PDF, FOURTH);
    await s.click(AT_PDF, FOURTH);
    const outside = await until(() => links(mark, 'terminal.openPath').filter(r => r.action === 'reveal').length === 2);
    const outsideHeard = await heard();
    check(
      'terminal links (D102): docs/report.pdf (in no project) — «Show in Projects» disabled (passed by the keys), the fourth gesture reveals; no tab',
      outside && outsideHeard && (await s.tabs()).length === tabsBeforeOutside,
      JSON.stringify(links(mark)),
    );
    await s.key('keyup');
    // Linux without a file manager: the companion says so, the page says it calmly.
    command({
      failNext: { method: 'terminal.openPath', code: 'reveal-unavailable', data: { reason: 'no-file-manager' } },
    });
    await s.frame.evaluate(() => globalThis.__term.notice(null));
    await until(async () => (await s.noticeArea()) === s.blank);
    // Another cell of the path: a press at the same place within 400 ms is the second of gpui's double click, and the
    // same opening as the press before (the file manager) is taken.
    await s.hover(AT_PDF + 4, SECOND);
    await s.click(AT_PDF + 4, SECOND);
    const noManagerLine = await until(async () => (await s.noticeArea()) !== s.blank);
    check('terminal links (D102): no file manager — the line, nothing thrown', noManagerLine);
    await s.key('keyup');
    await s.frame.evaluate(() => globalThis.__term.notice(null));
    // A probe that fails: no underline, the page alive; hovered again, the path is asked again and underlined. A row
    // not asked about before (an answer kept would underline it at once), worth a window's probe (terminal.findPath).
    command({ failNext: { method: 'terminal.findPath', code: 'internal', data: {} } });
    await s.show('then src/main.rs:13 failed\r\n');
    await s.pointer([['move', await s.cell(0), {}]]);
    const plainRow = await s.hoverPath(11);
    await s.key('keyup');
    const again = await s.hoverPath(11);
    check(
      'terminal links (D102): the companion fails a probe — nothing underlined, the page alive; asked again, the path is underlined',
      !plainRow && again,
      JSON.stringify({ plainRow, again }),
    );
    await s.key('keyup');

    // ---- D102: the pane's menu from the keys; ⌃-click on a Mac --------------------------------------------------------
    const menuOpenNow = async () => JSON.parse(await s.frame.evaluate(() => globalThis.__term.state())).menuOpen;
    const press = async init => {
      await s.frame.evaluate(o => {
        window.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...o }));
      }, init);
      await s.frames(3);
    };
    await press({ key: 'F10', code: 'F10', shiftKey: true });
    const byShiftF10 = await menuOpenNow();
    await press({ key: 'Escape', code: 'Escape' });
    const closed = !(await menuOpenNow());
    await press({ key: 'ContextMenu', code: 'ContextMenu' });
    const byMenuKey = await menuOpenNow();
    await shoot(s.page, 'terminal-links-19-menu-from-keys.png');
    await press({ key: 'Escape', code: 'Escape' });
    check(
      'terminal links (D102): Shift+F10 and the menu key open the pane’s menu at the text cursor; Escape closes it',
      byShiftF10 && closed && byMenuKey && !(await menuOpenNow()),
      JSON.stringify({ byShiftF10, closed, byMenuKey }),
    );
    if (MAC) {
      // ⌃-click on a Mac is the right button: it does what «Right button» says (the owner, D102).
      const select = async () => {
        await s.pointer([
          ['down', await s.cell(0)],
          ['move', await s.cell(10), { buttons: 1 }],
          ['up', await s.cell(10)],
        ]);
        return s.frame.evaluate(() => globalThis.__links.selection());
      };
      const controlClick = async () => {
        const ctrlAt = await s.cell(5);
        await s.pointer([
          ['down', ctrlAt, { ctrl: true }],
          ['context', ctrlAt],
          ['up', ctrlAt, { ctrl: true }],
        ]);
      };
      // The setting as the step had it, given back after (none kept: «Copy, paste or show a menu», the default).
      const rightButtonBefore = await s.frame.evaluate(() =>
        chrome.storage.local
          .get('terminalSettings')
          .then(({ terminalSettings }) => terminalSettings?.rightButton ?? null),
      );
      await s.settings({ rightButton: 'menu' });
      const before = await select();
      await controlClick();
      const ctrlMenu = await menuOpenNow();
      const after = await s.frame.evaluate(() => globalThis.__links.selection());
      await s.frame.evaluate(() => globalThis.__term.act(JSON.stringify({ action: 'menuClose' })));
      // «Copy, else the menu»: the selection copied (the clipboard's stand-in) and dropped, no menu.
      await s.settings({ rightButton: 'copy-or-menu' });
      const selected = await select();
      const copiedFrom = await s.frame.evaluate(() => window.__copied.length);
      await controlClick();
      const copyMenu = await menuOpenNow();
      const copied = await s.frame.evaluate(from => window.__copied.slice(from), copiedFrom);
      const kept = await s.frame.evaluate(() => globalThis.__links.selection());
      if (copyMenu) await s.frame.evaluate(() => globalThis.__term.act(JSON.stringify({ action: 'menuClose' })));
      await s.settings({ rightButton: rightButtonBefore ?? 'copy-or-menu' });
      // The selection goes (a new screen keeps it): the next checks' gestures would only drop it.
      await s.frame.evaluate(() => globalThis.__term.act(JSON.stringify({ action: 'takeSelection', clear: true })));
      check(
        'terminal links (D102): ⌃-click on a Mac is the right button — «Menu»: the pane’s menu, the selection stays; «Copy, else the menu» with a selection: copied and dropped, no menu',
        ctrlMenu &&
          !!before &&
          after === before &&
          !copyMenu &&
          !!selected &&
          JSON.stringify(copied) === JSON.stringify([selected]) &&
          !kept,
        JSON.stringify({ ctrlMenu, before, after, copyMenu, selected, copied, kept }),
      );
    }
    // The screen as the checks after these expect it: the row of the address and the path, no selection, the path's
    // answer back (the checks after click at once).
    await s.show(ROW);
    await s.hoverPath(AT_PATH);
    await s.key('keyup');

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

    // ---- the third gesture: the default app, whatever the setting -------------------------------------------------
    mark = logOf().length;
    const tabsBeforeThird = (await s.tabs()).length;
    await s.hover(AT_PATH, THIRD);
    await s.click(AT_PATH, THIRD);
    const third = await until(() => links(mark, 'terminal.openPath').some(r => r.action === 'system'));
    check(
      `terminal links: ${MAC ? '⌘⇧' : 'Ctrl+Shift'}-click on the path («Clicking a file path» = the editor) — terminal.openPath system, no new tab`,
      third && (await s.tabs()).length === tabsBeforeThird,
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
    // The setting already is the default app: the third gesture opens the editor.
    mark = logOf().length;
    const pagesBeforeThird = ctx.pages().length;
    await s.hover(AT_PDF, THIRD);
    await s.click(AT_PDF, THIRD);
    const thirdEditor = await until(() => links(mark, 'terminal.openPath').some(r => r.action === 'editor'));
    check(
      `terminal links: «Clicking a file path» = the default app — ${MAC ? '⌘⇧' : 'Ctrl+Shift'}-click on docs/report.pdf asks openPath editor`,
      thirdEditor,
      JSON.stringify(links(mark, 'terminal.openPath').map(r => r.action)),
    );
    await s.key('keyup');
    // Its tab is closed once it has the file: closed sooner, the file would go to the next tab that opens (D63).
    await until(() => calls(mark, 'openFile.claim').length === 1);
    for (const extra of ctx.pages().slice(pagesBeforeThird)) await extra.close();
    await s.page.bringToFront();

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

    // ---- paths with blanks: the whole path underlined from `19.29`, one probe, the click opens the viewer -----------
    await s.settings({ pathClick: 'editor' });
    let shotNumber = 11;
    for (const form of blankForms()) {
      await s.show(`${form.text}\r\n`);
      mark = logOf().length;
      const { underlined: whole, span } = await s.hoverSpan(form.at);
      await shoot(s.page, `terminal-links-${shotNumber++}-blanks-${form.name}.png`);
      // Over the other words of the path, standing on each longer than the probe's delay: nothing more is asked.
      for (const column of [form.first + 2, form.last - 1, Math.round((form.first + form.last) / 2)]) {
        await s.pointer([['move', await s.cell(column), GESTURE]]);
        await sleep(150);
      }
      const settled = await heard();
      const probes = links(mark).filter(r => r.method === 'terminal.findPath' || r.method === 'terminal.resolvePath');
      result[`blanks-${form.name}`] = { span, expected: [form.first, form.last], probes };
      check(
        `terminal links: paths with blanks (${form.name}) — the gesture onto «19.29» underlines the whole path (columns ${form.first}–${form.last}); one terminal.findPath for the hover over all its words`,
        whole &&
          settled &&
          span?.first === form.first &&
          span?.last === form.last &&
          probes.length === 1 &&
          probes[0].method === 'terminal.findPath',
        JSON.stringify(result[`blanks-${form.name}`]),
      );
      if (form.name === 'sentence') {
        mark = logOf().length;
        await s.click(form.at);
        const viewerTab = await until(async () => (await s.tabs()).some(url => VIEWER.test(url)));
        // By its address: a tab an earlier step asked for may come only now.
        const viewerPage = () => ctx.pages().find(p => VIEWER.test(p.url())) ?? null;
        await until(() => viewerPage() !== null);
        const viewer = viewerPage();
        const shown =
          viewer &&
          (await viewer
            .locator('header.kit-projects-bar[data-image-view="shown"]')
            .waitFor({ state: 'attached', timeout: STEP_TIMEOUT_MS })
            .then(() => true)
            .catch(() => false));
        if (viewer) await shoot(viewer, 'terminal-links-15-blanks-viewer.png');
        const opens = links(mark, 'terminal.openPath');
        const state = viewer
          ? await viewer
              .locator('header.kit-projects-bar')
              .getAttribute('data-image-view', { timeout: 1_000 })
              .catch(() => null)
          : null;
        result.blanksOpen = { viewerTab, shown, state, opens };
        check(
          `terminal links: paths with blanks — ${MAC ? '⌘' : 'Ctrl'}-click on the path (the file has U+202F before the time) opens the image viewer (terminal.openPath editor, #/projects/images/<id>, the image shown)`,
          viewerTab && shown && opens.length === 1 && opens[0].length === SHOT.length,
          JSON.stringify(result.blanksOpen),
        );
        if (viewer) await viewer.close();
        await s.page.bringToFront();
      }
      await s.key('keyup');
    }
    // The setting as the checks after these left it.
    await s.settings({ pathClick: 'system' });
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
          links(mark, 'terminal.findPath').length === 0 &&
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

/**
 * Paths with blanks against the real companion (./real.mjs, its temporary home `home` with `sh`): the owner's
 * screenshot with U+202F before the time in ~/Desktop/screens/, a copy named with plain spaces in ~/Desktop/plain/;
 * each form printed by the shell (`printf`), the gesture onto `19.29` underlines the whole path (the row's pixels), and
 * the click on the first opens the image viewer — `terminal.findPath` walked the real folders, `terminal.openPath`
 * found the file with the other kind of space. Screenshots: terminal-real-06…10-blanks-*.png, terminal-real-11-blanks-viewer.png.
 */
export const runRealPathChecks = async ({
  ctx,
  page,
  frame,
  pane,
  lines,
  typeLine,
  home,
  check,
  shoot,
  until,
  sleep,
}) => {
  const result = {};
  const screens = join(home, 'Desktop/screens');
  const plain = join(home, 'Desktop/plain');
  const { mkdirSync, copyFileSync, mkdtempSync, rmSync } = await import('node:fs');
  mkdirSync(screens, { recursive: true });
  mkdirSync(plain, { recursive: true });
  copyFileSync(SAMPLE_PNG, join(home, SHOT_NNBSP.slice(2)));
  copyFileSync(SAMPLE_PNG, join(plain, SHOT.split('/').pop()));
  // The file URI's path short enough for one row: a folder of its own under /tmp, removed at the end.
  const short = mkdtempSync('/tmp/dt-');
  const absolute = join(short, SHOT.split('/').pop());
  copyFileSync(SAMPLE_PNG, absolute);
  const forms = [
    ...blankForms(SHOT, absolute).filter(form => form.name === 'sentence'),
    ...blankForms(SHOT.replace('/screens/', '/plain/'), absolute).filter(form => form.name !== 'sentence'),
  ];
  const tabBar = 30;
  const grid = JSON.parse(await frame.evaluate(() => globalThis.__term.stats())).grid;
  const canvas = page.frameLocator('iframe[src*="/src/terminal/index.html"]').locator('canvas');
  const gesture = process.platform === 'darwin' ? { meta: true } : { ctrl: true };
  await frame.evaluate(
    ({ bar, cell, line }) => {
      const target = document.querySelector('canvas');
      const options = (x, y, o = {}) => ({
        clientX: target.getBoundingClientRect().left + 4 + (x + 0.25) * cell,
        clientY: target.getBoundingClientRect().top + bar + 4 + (y + 0.5) * line,
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        button: 0,
        buttons: o.buttons ?? 0,
        ctrlKey: !!o.ctrl,
        metaKey: !!o.meta,
      });
      globalThis.__paths = {
        move: (c, r, o) => target.dispatchEvent(new PointerEvent('pointermove', options(c, r, o))),
        click: (c, r, o) => {
          target.dispatchEvent(new PointerEvent('pointerdown', options(c, r, { ...o, buttons: 1 })));
          target.dispatchEvent(new PointerEvent('pointerup', options(c, r, o)));
        },
        key: (type, o) =>
          window.dispatchEvent(
            new KeyboardEvent(type, {
              key: o.meta ? 'Meta' : 'Control',
              metaKey: !!o.meta,
              ctrlKey: !!o.ctrl,
              bubbles: true,
              cancelable: true,
            }),
          ),
      };
    },
    { bar: tabBar, cell: grid.cell, line: grid.line },
  );
  const frames = () =>
    frame.evaluate(async () => {
      for (let i = 0; i < 3; i++) await new Promise(r => requestAnimationFrame(r));
    });
  const rowShot = async row => {
    const box = await canvas.boundingBox();
    return (
      await page.screenshot({
        clip: {
          x: Math.round(box.x),
          y: Math.round(box.y + tabBar + 4 + row * grid.line),
          width: Math.round(box.width),
          height: Math.ceil(grid.line),
        },
      })
    ).toString('base64');
  };
  let shotNumber = 6;
  for (const form of forms) {
    await typeLine(page, 'clear');
    await until(async () => (await lines(page, pane)).filter(Boolean).length <= 1);
    // printf prints the line; the shell's own line with the command is above it.
    await typeLine(page, `printf '%s\\n' "${form.text}"`);
    let row = -1;
    await until(async () => (row = (await lines(page, pane)).indexOf(form.text)) >= 0);
    await frame.evaluate(([c, r]) => globalThis.__paths.move(c, r, {}), [form.at, row]);
    await frames();
    const before = await rowShot(row);
    await frame.evaluate(o => globalThis.__paths.key('keydown', o), gesture);
    await frame.evaluate(([c, r, o]) => globalThis.__paths.move(c, r, o), [form.at, row, gesture]);
    let after = before;
    const underlined = await until(async () => (after = await rowShot(row)) !== before);
    await frames();
    after = await rowShot(row);
    const box = await canvas.boundingBox();
    const span = underlined ? changedColumns(before, after, grid.cell, Math.round(box.width)) : null;
    await shoot(page, `terminal-real-${String(shotNumber++).padStart(2, '0')}-blanks-${form.name}.png`);
    result[form.name] = { row, span, expected: [form.first, form.last] };
    check(
      `terminal real companion: paths with blanks (${form.name}) — the gesture onto «19.29» underlines the whole path (columns ${form.first}–${form.last}): terminal.findPath walked the folders of the temporary home`,
      underlined && span?.first === form.first && span?.last === form.last,
      JSON.stringify(result[form.name]),
    );
    if (form.name === 'sentence') {
      const pagesBefore = ctx.pages().length;
      await frame.evaluate(([c, r, o]) => globalThis.__paths.click(c, r, o), [form.at, row, gesture]);
      let viewer = null;
      await until(
        () =>
          (viewer =
            ctx
              .pages()
              .slice(pagesBefore)
              .find(p => VIEWER.test(p.url())) ?? null) !== null,
      );
      const shown =
        !!viewer &&
        (await viewer
          .locator('header.kit-projects-bar[data-image-view="shown"]')
          .waitFor({ state: 'attached', timeout: STEP_TIMEOUT_MS * 2 })
          .then(() => true)
          .catch(() => false));
      if (viewer) await shoot(viewer, 'terminal-real-11-blanks-viewer.png');
      result.open = { viewer: viewer?.url() ?? null, shown };
      check(
        'terminal real companion: paths with blanks — the click on the path (the file named with U+202F, the screen with a space) opens the image viewer and the image is shown (terminal.openPath, terminal.readImage)',
        shown,
        JSON.stringify(result.open),
      );
      if (viewer) await viewer.close();
      await page.bringToFront();
    }
    await frame.evaluate(o => globalThis.__paths.key('keyup', o), { ...gesture, meta: false, ctrl: false });
    await sleep(50);
  }
  rmSync(short, { recursive: true, force: true });
  return result;
};
