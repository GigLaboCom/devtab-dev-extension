// Images from a path (step 22), in the Terminal section of the built extension with the scripted companion (its shell
// says nothing; `terminalImages` are the images that are there — each read from its sample on the disk by every call —
// and `docs/logo.svg` a file of its project): run by ./section.mjs in its browser, after the links. The output is fed to
// the focused pane by the module's own export and the gesture is the page's events, as in ./links.mjs. A tab the
// terminal opens is recorded (`chrome.tabs.create`) and, an app's page, opened for real: the viewer of Projects
// (`#/projects/images/<id>`) reads the image over its own connection (`terminal.readImage`) and draws it on a canvas,
// whose size and pixels are read back. No `<img>`, no object URL, no breach of the pages' content security policy — the
// viewer's pages are watched from their first script. A line the module draws over the workspace is seen as pixels
// that change at the bottom of the canvas. No pause stands for «nothing happened»: a tab that must not open is counted
// after the next thing that did happen (the line of a refusal), the answers coming in order. Screenshots:
// terminal-images-*.png.
//
// The samples (../e2e-projects/fixtures/images/) were made once with Pillow: a PNG 64 × 48 with transparency, a JPEG
// 40 × 20 turned by its EXIF (6), a GIF 8 × 4 of two frames (red, then blue), an ICO of 16 and 32 pixels, the image
// tools' own AVIF 8 × 8, the first 64 bytes of their HEIC, and a PNG whose header claims 20,000 × 20,000 with no data.
// The PNG over 5 MiB and one of 3,000 × 2,000 (larger than the place) are written here, into the run's state, and never
// committed.

/* global document, window, chrome, location, getComputedStyle, requestAnimationFrame, PointerEvent, KeyboardEvent, MouseEvent -- page.evaluate callbacks run in the pages */

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';

const HERE = dirname(fileURLToPath(import.meta.url));
const SAMPLES = join(HERE, '../e2e-projects/fixtures/images');
const STATE = join(HERE, '../../.state/e2e/terminal-images');
/** Only against a hang: what the page, the viewer and the companion do in a few turns. */
const STEP_TIMEOUT_MS = 15_000;
/** The tab strip over the panes, CSS pixels (crates/terminal-view/src/workspace/strip.rs). */
const TAB_BAR_PX = 30;
const MAC = process.platform === 'darwin';
const PROJECT = 'p_abcdefgh23';
const GESTURE = MAC ? { meta: true } : { ctrl: true };
const SECOND = { ...GESTURE, alt: true };
/** The companion's limit of an image (`maxTerminalImageBytes`). */
const MAX_IMAGE_BYTES = 5_242_880;
const VIEWER = /#\/projects\/images\/(i_[a-z2-7]{10})$/;
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8"/></svg>\n';

/** A PNG of one colour (RGB, 8 bits), deflated: its signature, IHDR, IDAT and IEND, each with its CRC. */
const png = (width, height, [r, g, b]) => {
  const chunk = (type, data) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(data.length, 0);
    head.write(type, 4, 'latin1');
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])) >>> 0, 0);
    return Buffer.concat([head, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const row = Buffer.alloc(1 + width * 3);
  for (let x = 0; x < width; x++) row.set([r, g, b], 1 + x * 3);
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
};

export const runImageChecks = async ({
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
}) => {
  const result = (report.terminalImages = {});
  mkdirSync(STATE, { recursive: true });
  // Over the limit: a PNG's start and a run of zeros (the companion refuses it by its size, nothing decodes it).
  const big = join(STATE, 'big.png');
  const bigBytes = Buffer.alloc(MAX_IMAGE_BYTES + 1024);
  readFileSync(join(SAMPLES, 'logo.png')).copy(bigBytes, 0);
  writeFileSync(big, bigBytes);
  // Larger than the place: a PNG of 3,000 × 2,000 of one colour (a few kilobytes deflated), for Fit and 1:1.
  const wide = join(STATE, 'wide.png');
  writeFileSync(wide, png(3000, 2000, [70, 130, 180]));
  const sample = name => join(SAMPLES, name);
  const IMAGES = {
    'docs/logo.png': { file: sample('logo.png'), place: { project: PROJECT, path: 'docs/logo.png' } },
    'shots/photo.jpg': { file: sample('photo.jpg'), place: null },
    'shots/anim.gif': { file: sample('anim.gif'), place: null },
    'shots/icon.ico': { file: sample('icon.ico'), place: null },
    'shots/pic.avif': { file: sample('pic.avif'), place: null },
    'shots/shot.heic': { file: sample('shot.heic'), place: null },
    'shots/huge.png': { file: sample('huge.png'), place: null },
    'shots/big.png': { file: big, place: null },
    'shots/wide.png': { file: wide, place: null },
  };
  const mode = {
    terminal: 'allow',
    terminalShell: 'quiet',
    openFiles: true,
    terminalPaths: { 'docs/logo.svg': { kind: 'file', place: { project: PROJECT, path: 'docs/logo.svg' } } },
    terminalImages: IMAGES,
  };

  // The viewer's pages, watched from their first script: object URLs made, the policy's breaches, errors.
  const viewerErrors = [];
  const watchPage = p => {
    p.on('console', m => m.type() === 'error' && viewerErrors.push(m.text()));
    p.on('pageerror', e => viewerErrors.push(String(e)));
  };
  ctx.on('page', watchPage);
  await ctx.addInitScript(() => {
    if (!location.hash.startsWith('#/projects/images/')) return;
    window.__objectUrls = 0;
    window.__violations = [];
    const made = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (...args) => {
      window.__objectUrls++;
      return made(...args);
    };
    document.addEventListener('securitypolicyviolation', event => window.__violations.push(event.violatedDirective));
  });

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
  const reads = (from, image) =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'terminal-image' && (!image || r.image === image));

  /** A page of the section allowed, the module reached from the test, the gesture's helpers in its frame. */
  const start = async () => {
    const page = await open();
    const seen = await reach(page, 'allow');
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
          ctrlKey: !!o.ctrl,
          metaKey: !!o.meta,
          altKey: !!o.alt,
        });
        // The tabs a link opens: recorded; the app's own pages open.
        window.__tabs = [];
        const create = chrome.tabs.create.bind(chrome.tabs);
        chrome.tabs.create = (properties, ...rest) => {
          window.__tabs.push(properties.url);
          return /^https?:/i.test(properties.url) ? Promise.resolve({ id: -1 }) : create(properties, ...rest);
        };
        const grid = JSON.parse(globalThis.__term.stats()).grid;
        const pane = JSON.parse(globalThis.__term.state()).focusedPane;
        globalThis.__images = {
          cell: (column, row) => [4 + (column + 0.25) * grid.cell, tabBar + 4 + (row + 0.5) * grid.line],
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
                key: o.meta ? 'Meta' : 'Control',
                ctrlKey: !!o.ctrl,
                metaKey: !!o.meta,
                altKey: !!o.alt,
                bubbles: true,
                cancelable: true,
              }),
            ),
          show: text => {
            globalThis.__term.pane_reset(pane);
            globalThis.__term.pane_feed(pane, new TextEncoder().encode(text), performance.now());
          },
        };
      },
      { tabBar: TAB_BAR_PX },
    );
    const frames = (turns = 2) =>
      frame.evaluate(async n => {
        for (let i = 0; i < n; i++) await new Promise(r => requestAnimationFrame(r));
      }, turns);
    const cell = column => frame.evaluate(c => globalThis.__images.cell(c, 0), column);
    const pointer = async steps => {
      await frame.evaluate(list => {
        for (const [what, at, o] of list) globalThis.__images[what](at[0], at[1], o);
      }, steps);
      await frames(3);
    };
    const key = async (type, o = GESTURE) => {
      await frame.evaluate(([t, options]) => globalThis.__images.key(t, options), [type, o]);
      await frames(2);
    };
    const show = async text => {
      await frame.evaluate(value => globalThis.__images.show(value), text);
      await frames(3);
    };
    const canvas = frameOf(page).locator('canvas');
    const line = await frame.evaluate(() => JSON.parse(globalThis.__term.stats()).grid.line);
    const shot = async clip => (await page.screenshot({ clip })).toString('base64');
    const rowShot = async () => {
      const box = await canvas.boundingBox();
      return shot({
        x: Math.round(box.x),
        y: Math.round(box.y + TAB_BAR_PX + 4),
        width: Math.round(box.width / 2),
        height: Math.ceil(line),
      });
    };
    const noticeArea = async () => {
      const box = await canvas.boundingBox();
      return shot({
        x: Math.round(box.x + box.width / 2 - 60),
        y: Math.round(box.y + box.height - 44),
        width: 120,
        height: 28,
      });
    };
    const hover = async (column, o = GESTURE) => {
      await key('keydown', o);
      await pointer([['move', await cell(column), o]]);
    };
    /**
     * The gesture onto a path: done once the module underlined it — the companion's answer came back. The pointer goes
     * onto the path before the modifier (a move without it lets go: nothing underlined), and the row is taken there:
     * the modifier pressed where the pointer was would underline the path before first, and the row would change
     * before the answer — a click then, with no answer yet, is an ordinary one.
     */
    const hoverPath = async (column, o = GESTURE) => {
      await pointer([['move', await cell(column), {}]]);
      const plain = await rowShot();
      await hover(column, o);
      return until(async () => (await rowShot()) !== plain);
    };
    const click = async (column, o = GESTURE) => {
      const at = await cell(column);
      await pointer([
        ['down', at, o],
        ['up', at, o],
      ]);
    };
    const tabs = () => frame.evaluate(() => window.__tabs.slice());
    /** The line over the workspace drawn; taken away again once read. */
    const lineShown = async () => until(async () => (await noticeArea()) !== blank);
    const clearLine = async () => {
      await frame.evaluate(() => globalThis.__term.notice(null));
      await until(async () => (await noticeArea()) === blank);
    };
    await show('');
    const blank = await noticeArea();
    return {
      page,
      ready,
      frame,
      frames,
      show,
      hover,
      hoverPath,
      click,
      key,
      pointer,
      cell,
      tabs,
      lineShown,
      clearLine,
    };
  };

  /** The viewer's page a recorded tab opened (once Chrome made it). */
  const viewerAt = async url => {
    let found = null;
    await until(() => (found = ctx.pages().find(p => p.url() === url) ?? null) !== null);
    return found;
  };
  /** The viewer's state (`data-image-view`) once it is `want`; null when it never is. */
  const viewerState = async (page, want) =>
    page
      .locator(`header.kit-projects-bar[data-image-view="${want}"]`)
      .waitFor({ state: 'attached', timeout: STEP_TIMEOUT_MS })
      .then(() => want)
      .catch(() => null);
  /** What the viewer shows: the canvas's size, scale and pixels, the bar, and what the page was watched for. */
  const viewed = page =>
    page.evaluate(() => {
      const canvas = document.querySelector('canvas.kit-projects-image-canvas');
      const drawn = canvas?.getContext('2d');
      const pixel = (x, y) => (drawn ? [...drawn.getImageData(x, y, 1, 1).data] : null);
      const box = canvas?.getBoundingClientRect();
      return {
        width: canvas?.width,
        height: canvas?.height,
        scale: canvas?.dataset.scale,
        box: box ? { width: Math.round(box.width), height: Math.round(box.height) } : null,
        first: pixel(0, 0),
        facts: document.querySelector('[data-image-facts]')?.textContent ?? null,
        bar: document.querySelector('header.kit-projects-bar')?.innerText.replace(/\s+/g, ' ') ?? '',
        card: document.querySelector('.kit-projects-image .kit-projects-card')?.textContent ?? null,
        pressed: [...document.querySelectorAll('.kit-projects-bar-actions button[aria-pressed]')].map(
          b => `${b.textContent}:${b.getAttribute('aria-pressed')}`,
        ),
        title: document.title,
        images: document.querySelectorAll('img').length,
        objectUrls: window.__objectUrls,
        violations: window.__violations,
      };
    });
  const pixelAt = (page, x, y) =>
    page.evaluate(
      ([px, py]) => [
        ...document.querySelector('canvas.kit-projects-image-canvas').getContext('2d').getImageData(px, py, 1, 1).data,
      ],
      [x, y],
    );
  /** A colour token of the page's theme now, read by the browser (a theme may write `#fff` or `#2c304544`): [r, g, b, a]. */
  const tokenRgba = (page, name) =>
    page.evaluate(token => {
      const context = document.createElement('canvas').getContext('2d');
      context.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
      const said = String(context.fillStyle);
      if (said.startsWith('#')) return [...[1, 3, 5].map(at => parseInt(said.slice(at, at + 2), 16)), 1];
      const [r, g, b, a = 1] = said.match(/[\d.]+/g).map(Number);
      return [r, g, b, a];
    }, name);
  /** A colour with its alpha laid over an opaque one, as the page composes it: [r, g, b]. */
  const laid = (over, under) => [0, 1, 2].map(at => Math.round(under[at] + (over[at] - under[at]) * over[3]));
  const near = (actual, expected, by = 24) =>
    Array.isArray(actual) && expected.every((value, index) => Math.abs(actual[index] - value) <= by);
  /** Every viewer page seen: no `<img>`, no object URL, no breach of the policy. */
  const watched = [];
  const keep = async page => {
    const seen = await viewed(page);
    watched.push({ images: seen.images, objectUrls: seen.objectUrls, violations: seen.violations });
    return seen;
  };
  const theme = async (page, mode) => {
    await page.evaluate(
      value => chrome.storage.local.set({ theme: { mode: value, light: 'default-light', dark: 'tokyo-night' } }),
      mode,
    );
    await page.locator(`html[data-mode="${mode}"]`).waitFor({ state: 'attached', timeout: STEP_TIMEOUT_MS });
  };

  await freshMode(mode);
  command({ addFile: { project: PROJECT, path: 'docs/logo.svg', text: SVG } });
  let keptTheme;
  const s = await start();
  const viewers = [];
  try {
    check('terminal images: the section allowed, the module ready and reached from the test', s.ready);
    if (!s.ready) return;
    keptTheme = (await s.frame.evaluate(() => chrome.storage.local.get('theme'))).theme;

    // ---- a PNG of the project: asked about once; the menu's first item opens it ----------------------------------------
    await s.show('docs/logo.png\r\n');
    let mark = logOf().length;
    const underlined = await s.hoverPath(4);
    // The row is the window of terminal.findPath (paths with blanks): the path is the whole row here.
    const probes = links(mark, 'terminal.findPath');
    check(
      'terminal images: the gesture over docs/logo.png — one terminal.findPath, the path underlined',
      underlined && probes.length === 1 && probes[0].length === 'docs/logo.png'.length,
      JSON.stringify(probes),
    );
    await s.key('keyup');
    const at = await s.cell(4);
    await s.pointer([
      ['down', at, { button: 2 }],
      ['context', at],
      ['up', at, { button: 2 }],
    ]);
    const menuOpen = JSON.parse(await s.frame.evaluate(() => globalThis.__term.state())).menuOpen;
    await shoot(s.page, 'terminal-images-01-menu-open-image.png');
    mark = logOf().length;
    // The menu opens with nothing chosen: one step down is its first item («Open image» once the probe said image).
    await s.frame.evaluate(() => {
      globalThis.__term.act(JSON.stringify({ action: 'menuMove', delta: 1 }));
      globalThis.__term.act(JSON.stringify({ action: 'menuChoose' }));
    });
    const byMenu = await until(async () => (await s.tabs()).some(url => VIEWER.test(url)));
    const menuTab = (await s.tabs()).find(url => VIEWER.test(url));
    check(
      'terminal images: the right button on docs/logo.png, the first item («Open image») — terminal.openPath editor, a tab on #/projects/images/<id>',
      menuOpen && byMenu && links(mark, 'terminal.openPath').some(r => r.action === 'editor'),
      JSON.stringify({ menuOpen, tabs: await s.tabs() }),
    );
    if (menuTab) viewers.push(await viewerAt(menuTab));

    // ---- the gesture's click: the same image, the viewer — canvas, bar, title; Fit and 1:1; both themes ---------------
    const tabsBefore = (await s.tabs()).length;
    await s.hoverPath(4);
    await s.click(4);
    const clicked = await until(async () => (await s.tabs()).length === tabsBefore + 1);
    const url = (await s.tabs()).at(-1);
    const id = VIEWER.exec(url ?? '')?.[1] ?? null;
    await s.key('keyup');
    const viewer = clicked && VIEWER.test(url) ? await viewerAt(url) : null;
    viewers.push(viewer);
    const shown = viewer ? await viewerState(viewer, 'shown') : null;
    const first = shown ? await keep(viewer) : null;
    result.png = { url, sameId: menuTab === url, first };
    check(
      `terminal images: ${MAC ? '⌘' : 'Ctrl'}-click on docs/logo.png — a new tab #/projects/images/<id> (the menu’s id again); canvas 64 × 48; «PNG · 64 × 48» and «Read-only»; the tab titled logo.png`,
      !!first &&
        menuTab === url &&
        first.width === 64 &&
        first.height === 48 &&
        first.facts?.startsWith('PNG · 64 × 48 · ') &&
        first.bar.includes('logo.png') &&
        first.bar.includes('docs/logo.png') &&
        first.bar.includes('Read-only') &&
        first.title === 'logo.png',
      JSON.stringify(result.png),
    );
    if (first) {
      // The light theme by name: where the PNG is transparent (its right edge) the cells of the checkerboard alternate
      // every 8 pixels — rows 32–39 and 40–47 differ.
      await theme(viewer, 'light');
      // The cells: `--background`, and `--muted` laid over it (some themes give `--muted` an alpha).
      const checker = async () => {
        const light = (await tokenRgba(viewer, '--background')).slice(0, 3);
        return { light, dark: laid(await tokenRgba(viewer, '--muted'), light) };
      };
      const lightTheme = await checker();
      const painted = () =>
        Promise.all([pixelAt(viewer, 0, 0), pixelAt(viewer, 63, 39), pixelAt(viewer, 63, 40)]).then(
          ([opaque, upper, lower]) => ({ opaque, upper, lower }),
        );
      const lightPixels = await painted();
      check(
        'terminal images: the pixels drawn — the PNG’s where it is opaque, the theme’s checkerboard (--background, --muted) where it is transparent',
        near(lightPixels.opaque, [40, 90, 200, 255], 4) &&
          near(lightPixels.upper, [...lightTheme.light, 255], 2) &&
          near(lightPixels.lower, [...lightTheme.dark, 255], 2),
        JSON.stringify({ lightPixels, lightTheme }),
      );
      await shoot(viewer, 'terminal-images-02-viewer-light.png');
      const fitPressed = first.pressed.join(',') === 'Fit:true,1:1:false' && first.scale === 'fit';
      await viewer.getByRole('button', { name: '1:1' }).click();
      const actual = await until(async () => (await viewed(viewer)).scale === 'actual');
      const afterActual = await viewed(viewer);
      await shoot(viewer, 'terminal-images-03-actual-light.png');
      await viewer.getByRole('button', { name: 'Fit' }).click();
      const fitAgain = await until(async () => (await viewed(viewer)).scale === 'fit');
      check(
        'terminal images: Fit by default (aria-pressed), 1:1 — the canvas at its own size, the buttons’ aria-pressed swapped; Fit again',
        fitPressed &&
          actual &&
          afterActual.pressed.join(',') === 'Fit:false,1:1:true' &&
          afterActual.box?.width === 64 &&
          fitAgain,
        JSON.stringify({ first: first.pressed, actual: afterActual.pressed, box: afterActual.box }),
      );
      await theme(viewer, 'dark');
      const darkTheme = await checker();
      const repainted = await until(async () => near((await painted()).lower, [...darkTheme.dark, 255], 2));
      await shoot(viewer, 'terminal-images-04-viewer-dark.png');
      check(
        'terminal images: the dark theme — the checkerboard painted again in its colours, the picture the same',
        repainted &&
          near((await painted()).opaque, [40, 90, 200, 255], 4) &&
          JSON.stringify(darkTheme) !== JSON.stringify(lightTheme),
        JSON.stringify({ darkTheme, pixels: await painted() }),
      );
      await theme(viewer, 'light');

      // ---- a reload of the viewer's tab: the image again, read once more -------------------------------------------
      const before = reads(0, id).length;
      await viewer.reload();
      const again = (await viewerState(viewer, 'shown')) && (await until(() => reads(0, id).length === before + 1));
      const reloaded = await keep(viewer);
      check(
        'terminal images: the viewer’s tab reloaded — the id stays in the address, the image again (a second terminal.readImage in the log, its id and length only)',
        !!again &&
          reloaded.width === 64 &&
          viewer.url() === url &&
          reads(0, id).every(r => typeof r.length === 'number' && !('data' in r)),
        JSON.stringify({ before, after: reads(0, id).length }),
      );
    }
    await s.page.bringToFront();

    // ---- the second gesture: reveal, no tab; HEIC and a PNG over the limit: a line each, no tab ----------------------
    const tabsBeforeRefusals = (await s.tabs()).length;
    mark = logOf().length;
    await s.hover(4, SECOND);
    await s.click(4, SECOND);
    const revealed = await until(() => links(mark, 'terminal.openPath').some(r => r.action === 'reveal'));
    await s.key('keyup', SECOND);
    const ROW = 'shots/shot.heic shots/big.png shots/huge.png\r\n';
    const column = text => ROW.indexOf(text) + 3;
    await s.show(ROW);
    await s.hoverPath(column('shots/shot.heic'));
    await s.click(column('shots/shot.heic'));
    const heicLine = await s.lineShown();
    await shoot(s.page, 'terminal-images-05-heic-line.png');
    // Counted after the line: the reveal's answer and the HEIC's came before it.
    const afterHeic = (await s.tabs()).length;
    check(
      `terminal images: ${MAC ? '⌘⌥' : 'Ctrl+Alt'}-click on docs/logo.png — terminal.openPath reveal, no new tab; a HEIC — the line, no tab`,
      revealed && heicLine && afterHeic === tabsBeforeRefusals,
      JSON.stringify(links(mark, 'terminal.openPath').map(r => r.action)),
    );
    await s.key('keyup');
    await s.clearLine();
    await s.hoverPath(column('shots/big.png'));
    await s.click(column('shots/big.png'));
    const bigLine = await s.lineShown();
    await shoot(s.page, 'terminal-images-06-too-large-line.png');
    check(
      'terminal images: a PNG over 5 MiB — the line (images.tooLarge), no tab',
      bigLine && (await s.tabs()).length === tabsBeforeRefusals,
      JSON.stringify((await s.tabs()).slice(tabsBeforeRefusals)),
    );
    await s.key('keyup');
    await s.clearLine();

    // ---- a PNG whose header claims 20,000 × 20,000: the viewer refuses it before decoding ----------------------------
    await s.hoverPath(column('shots/huge.png'));
    await s.click(column('shots/huge.png'));
    await until(async () => (await s.tabs()).length === tabsBeforeRefusals + 1);
    await s.key('keyup');
    const hugeUrl = (await s.tabs()).at(-1);
    const huge = VIEWER.test(hugeUrl ?? '') ? await viewerAt(hugeUrl) : null;
    viewers.push(huge);
    const bomb = huge && (await viewerState(huge, 'too-many-pixels')) ? await keep(huge) : null;
    check(
      'terminal images: a header of 20,000 × 20,000 — the viewer’s line «This image is 20,000 × 20,000: too large to show.», nothing drawn',
      bomb?.card === 'This image is 20,000 × 20,000: too large to show.',
      JSON.stringify(bomb && { card: bomb.card, bar: bomb.bar }),
    );

    // ---- SVG: text in the editor of Projects (step 21's way) ---------------------------------------------------------
    await s.page.bringToFront();
    await s.show('docs/logo.svg\r\n');
    const tabsBeforeSvg = (await s.tabs()).length;
    const pagesBeforeSvg = new Set(ctx.pages());
    mark = logOf().length;
    await s.hoverPath(4);
    await s.click(4);
    const svgTab = await until(async () =>
      (await s.tabs()).slice(tabsBeforeSvg).some(u => /#\/projects\/open\/[0-9a-f]{32}$/.test(u)),
    );
    await s.key('keyup');
    let editorPage = null;
    if (svgTab) await until(() => (editorPage = ctx.pages().find(p => !pagesBeforeSvg.has(p)) ?? null) !== null);
    viewers.push(editorPage);
    const svgShown = editorPage
      ? await until(async () => (await editorPage.locator('body').innerText()).includes('logo.svg'))
      : false;
    check(
      'terminal images: docs/logo.svg — opened as text, step 21’s way: terminal.openPath editor, a tab of Projects on #/projects/open/<token>, the file shown',
      svgTab && svgShown && links(mark, 'terminal.openPath').some(r => r.action === 'editor'),
      JSON.stringify({ tabs: (await s.tabs()).slice(tabsBeforeSvg) }),
    );

    // ---- JPEG turned by its EXIF, a GIF's first frame, an ICO, an AVIF ----------------------------------------------
    await s.page.bringToFront();
    const KINDS = 'shots/photo.jpg shots/anim.gif shots/icon.ico shots/pic.avif\r\n';
    await s.show(KINDS);
    const kinds = {};
    for (const name of ['shots/photo.jpg', 'shots/anim.gif', 'shots/icon.ico', 'shots/pic.avif']) {
      const count = (await s.tabs()).length;
      await s.hoverPath(KINDS.indexOf(name) + 3);
      await s.click(KINDS.indexOf(name) + 3);
      await until(async () => (await s.tabs()).length === count + 1);
      await s.key('keyup');
      const tab = (await s.tabs()).at(-1);
      const page = VIEWER.test(tab ?? '') ? await viewerAt(tab) : null;
      viewers.push(page);
      const seen = page && (await viewerState(page, 'shown')) ? await keep(page) : null;
      kinds[name] = seen && {
        width: seen.width,
        height: seen.height,
        facts: seen.facts,
        top: await pixelAt(page, Math.floor(seen.width / 2), 1),
        bottom: await pixelAt(page, Math.floor(seen.width / 2), seen.height - 2),
      };
      await s.page.bringToFront();
    }
    result.kinds = kinds;
    const jpg = kinds['shots/photo.jpg'];
    const gif = kinds['shots/anim.gif'];
    const ico = kinds['shots/icon.ico'];
    const avif = kinds['shots/pic.avif'];
    check(
      'terminal images: a JPEG 40 × 20 with EXIF orientation 6 — canvas 20 × 40, turned (red above, blue below)',
      jpg?.width === 20 &&
        jpg.height === 40 &&
        jpg.facts?.startsWith('JPEG · 20 × 40') &&
        near(jpg.top, [220, 30, 30, 255], 40) &&
        near(jpg.bottom, [30, 30, 220, 255], 40),
      JSON.stringify(jpg),
    );
    check(
      'terminal images: a GIF of two frames — canvas 8 × 4, the first frame’s pixels (red)',
      gif?.width === 8 && gif.height === 4 && near(gif.top, [255, 0, 0, 255], 8),
      JSON.stringify(gif),
    );
    check(
      'terminal images: an ICO of 16 and 32 pixels — one of its images drawn (green); an AVIF 8 × 8 drawn',
      [16, 32].includes(ico?.width) &&
        ico.height === ico.width &&
        near(ico.top, [0, 160, 80, 255], 8) &&
        avif?.width === 8 &&
        avif.height === 8 &&
        avif.facts?.startsWith('AVIF · 8 × 8'),
      JSON.stringify({ ico, avif }),
    );

    // ---- larger than the place: Fit keeps it within, 1:1 shows its pixels and the place scrolls ---------------------
    await s.show('shots/wide.png\r\n');
    const tabsBeforeWide = (await s.tabs()).length;
    await s.hoverPath(4);
    await s.click(4);
    await until(async () => (await s.tabs()).length === tabsBeforeWide + 1);
    await s.key('keyup');
    const wideUrl = (await s.tabs()).at(-1);
    const widePage = VIEWER.test(wideUrl ?? '') ? await viewerAt(wideUrl) : null;
    viewers.push(widePage);
    const placed = async () =>
      widePage.evaluate(() => {
        const canvas = document.querySelector('canvas.kit-projects-image-canvas').getBoundingClientRect();
        const stage = document.querySelector('.kit-projects-image-stage');
        return {
          canvas: { width: Math.round(canvas.width), height: Math.round(canvas.height) },
          stage: { width: stage.clientWidth, height: stage.clientHeight },
          scrolls: stage.scrollWidth > stage.clientWidth && stage.scrollHeight > stage.clientHeight,
        };
      });
    let fitted = null;
    let actualSize = null;
    if (widePage && (await viewerState(widePage, 'shown'))) {
      await keep(widePage);
      fitted = await placed();
      await shoot(widePage, 'terminal-images-08-fit-large.png');
      await widePage.getByRole('button', { name: '1:1' }).click();
      await until(async () => (await viewed(widePage)).scale === 'actual');
      actualSize = await placed();
      await shoot(widePage, 'terminal-images-09-actual-large.png');
    }
    result.wide = { fitted, actualSize };
    check(
      'terminal images: 3,000 × 2,000 in a smaller place — Fit within it, its proportions kept; 1:1 at 3,000 × 2,000 CSS pixels, the place scrolls',
      !!fitted &&
        fitted.canvas.width <= fitted.stage.width &&
        fitted.canvas.height <= fitted.stage.height &&
        Math.abs(fitted.canvas.width / fitted.canvas.height - 1.5) < 0.02 &&
        !fitted.scrolls &&
        actualSize?.canvas.width === 3000 &&
        actualSize.canvas.height === 2000 &&
        actualSize.scrolls,
      JSON.stringify(result.wide),
    );
    await s.page.bringToFront();

    // ---- the terminal moved to watch after the image opened: Reload says so ------------------------------------------
    if (viewer && first) {
      await viewer.bringToFront();
      // This move's record, not one of an earlier step's (the links' watch): «Reload» once the companion is in watch.
      const moved = logOf().length;
      command({ terminalPosition: 'watch' });
      await until(() =>
        logOf()
          .slice(moved)
          .some(r => r.event === 'terminal-position' && r.after === 'watch'),
      );
      await viewer.getByRole('button', { name: 'Reload' }).click();
      const refused = await viewerState(viewer, 'not-allowed');
      const said = refused ? await keep(viewer) : null;
      await shoot(viewer, 'terminal-images-07-not-allowed.png');
      check(
        'terminal images: watch after the image opened, «Reload» — the viewer’s line (imageView.notAllowed), nothing drawn',
        said?.card ===
          'Images from the terminal open while the terminal is allowed on this computer (devtab terminal allow).',
        JSON.stringify(said && { card: said.card }),
      );
    }

    result.watched = watched;
    check(
      'terminal images: every viewer — no <img>, no URL.createObjectURL, no breach of the content security policy, no error',
      watched.length > 0 &&
        watched.every(w => w.images === 0 && w.objectUrls === 0 && w.violations.length === 0) &&
        viewerErrors.length === 0,
      JSON.stringify({ watched: watched.length, viewerErrors }),
    );
  } finally {
    ctx.off('page', watchPage);
    for (const page of viewers) await page?.close().catch(() => undefined);
    if (s.ready && keptTheme !== undefined)
      await s.frame.evaluate(value => chrome.storage.local.set({ theme: value }), keptTheme).catch(() => undefined);
    else if (s.ready) await s.frame.evaluate(() => chrome.storage.local.remove('theme')).catch(() => undefined);
    await s.page.close().catch(() => undefined);
    rmSync(STATE, { recursive: true, force: true });
  }
};
