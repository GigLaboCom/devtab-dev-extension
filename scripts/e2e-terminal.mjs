// The e2e checks of the terminal page, run by scripts/e2e-check.mjs (step `terminal`, `--only=terminal`). The page is
// opened by its address (the Terminal section that holds it comes later): the terminal module starts on its canvas
// and says `ready` — the placeholder goes —, and a program's output fed into pane 1 reads back as text. Then what the
// module draws: the sheet of characters drawn by code, by the font and by the browser's fonts (`glyph_report`); the
// colours (16, 256, truecolor) in a light and a dark theme; the palette following a theme changed in the settings
// without a reload (the canvas's background pixel, the answers to the colour queries); the selection's text readable
// in the light theme (pixels of the screenshot); the cursor's shapes. The page shows no CSP violation and no console
// error. The frame's paint time and work at 120×40 and 240×70 under a synthetic full-screen program, with and without
// the whole screen selected, go into the report (`report.terminal.frames`) — measurements, not checks. The mouse, the
// menu and the notice: scripts/e2e-terminal-mouse.mjs.
//
// The module is reached as the page reached it, without a hook of ours in the build: its JS is a chunk of its own
// (packages/terminal-wasm/lib/host.ts imports it lazily), found as scripts/validate-build.sh finds it — from the page's
// script through the chunks it imports, by its marks (`__wbindgen` with `pane_feed`) — and imported again in the page:
// the same module, already started. (Chrome records no resource timing for an extension's own files.) Screenshots
// are decoded here (zlib) to read pixels. Screenshots: terminal-01-ready.png … terminal-09-cursor-underline.png.

/* global document, addEventListener, chrome, requestAnimationFrame -- page.evaluate callbacks run in the pages */

import { installClipboardStub, runTerminalMouseChecks } from './e2e-terminal-mouse.mjs';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/** The palettes the page gives the module (packages/dna/scripts/terminal-palettes.mjs). */
const PALETTES = JSON.parse(readFileSync(join(ROOT, 'packages/dna/terminal-palettes.json'), 'utf8'));
/** Only against a hang: the module is ~10 MB of wasm and gpui starts the browser's graphics first. */
const READY_TIMEOUT_MS = 60_000;
/** Animation frames a wait for the module to show something may take (only against a hang). */
const FRAMES_AT_MOST = 600;
/** The characters drawn by code that no carried font has. */
const SEVEN = ['⎿', '✻', '✘', '★', '☐', '⏵', '↵'];
/** The sheet of characters: box drawing, blocks, braille, powerline, the seven, CJK, an emoji, Latin. */
const SHEET = [
  '╭──────╮ ┌─┬─┐ ═║╔╗ ┄┆ ╱╲╳',
  '│ box  │ ├─┼─┤ ━┃┏┓',
  '╰──────╯ └─┴─┘',
  '█▉▊▋▌▍▎▏ ▀▄▐ ░▒▓ ▖▗▘▙▚▛▜▝▞▟',
  '⠁⠃⠇⡇⣇⣧⣷⣿ ⠿⢿',
  '',
  `⏺ ${SEVEN.join(' ')}`,
  '中文 😀 Latin abc 123',
];
const ESC = '\x1b';

const hex = colour => [1, 3, 5].map(at => parseInt(colour.slice(at, at + 2), 16));
const luminance = rgb => {
  const [r, g, b] = rgb.map(v => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [la, lb] = [luminance(a), luminance(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};
const near = (a, b, by = 2) => a.every((v, i) => Math.abs(v - b[i]) <= by);

/** A PNG as Playwright writes one (8 bits, RGB or RGBA, not interlaced) → { width, height, at(x, y) → [r, g, b] }. */
const decodePng = png => {
  let offset = 8;
  let width = 0;
  let height = 0;
  let channels = 0;
  const data = [];
  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.toString('latin1', offset + 4, offset + 8);
    const body = png.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      if (body[8] !== 8 || body[12] !== 0) throw new Error('only 8-bit, not interlaced PNGs');
      channels = { 2: 3, 6: 4 }[body[9]];
      if (!channels) throw new Error(`PNG colour type ${body[9]}`);
    } else if (type === 'IDAT') data.push(body);
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(data));
  const stride = width * channels;
  const pixels = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? pixels[y * stride + x - channels] : 0;
      const up = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const corner = y > 0 && x >= channels ? pixels[(y - 1) * stride + x - channels] : 0;
      let value = line[x];
      if (filter === 1) value += left;
      else if (filter === 2) value += up;
      else if (filter === 3) value += (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - corner;
        const [pa, pb, pc] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
        value += pa <= pb && pa <= pc ? left : pb <= pc ? up : corner;
      }
      pixels[y * stride + x] = value & 255;
    }
  }
  const at = (x, y) => [...pixels.subarray(y * stride + x * channels, y * stride + x * channels + 3)];
  return { width, height, at };
};

/** The synthetic full-screen frame of probe 2 (spikes/terminal-core/web/tui.js), run in the page. */
const measureInPage = async ({ selectAll, count }) => {
  const m = globalThis.__term;
  const E = '\x1b';
  const frame = (columns, lines, tick) => {
    let out = `${E}[?2026h${E}[H`;
    for (let line = 0; line < lines; line += 1) {
      let column = 0;
      let segment = 0;
      while (column < columns) {
        const width = Math.min(8 + ((line * 7 + segment * 3) % 13), columns - column);
        const r = (line * 5 + segment * 40 + tick) % 256;
        const g = (segment * 70 + 90) % 256;
        const b = (line * 11 + 30) % 256;
        out += `${E}[38;2;${r};${g};${b}m${segment % 4 === 0 ? `${E}[1m` : `${E}[22m`}`;
        const word =
          line === lines - 2 && segment === 0
            ? `${'⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'[tick % 10]} working ${tick}`
            : 'lorem ipsum dolor sit amet';
        out += word.padEnd(width).slice(0, width);
        column += width;
        segment += 1;
      }
      out += `${E}[0m${line === lines - 1 ? '' : '\r\n'}`;
    }
    return `${out}${E}[?2026l`;
  };
  m.pane_reset(1);
  const { columns, lines } = JSON.parse(m.stats()).grid;
  await new Promise(r => requestAnimationFrame(r));
  const before = JSON.parse(m.stats());
  const gaps = [];
  let last = performance.now();
  for (let tick = 0; tick < count; tick++) {
    m.pane_feed(1, new TextEncoder().encode(frame(columns, lines, tick)), performance.now());
    // The core drops a selection whose text the output changed: the whole screen is selected again for each frame.
    if (selectAll) m.act(JSON.stringify({ action: 'selectAll' }));
    await new Promise(r => requestAnimationFrame(r));
    const now = performance.now();
    gaps.push(now - last);
    last = now;
  }
  const after = JSON.parse(m.stats());
  const painted = after.frames - before.frames;
  const paintMs = (after.paintMsMean * after.frames - before.paintMsMean * before.frames) / Math.max(1, painted);
  gaps.sort((a, b) => a - b);
  return {
    grid: `${columns}×${lines}`,
    selectAll,
    frames: painted,
    paintMsMean: +paintMs.toFixed(2),
    frameGapMsMedian: +gaps[gaps.length >> 1].toFixed(1),
    frameGapMsP90: +gaps[Math.floor(gaps.length * 0.9)].toFixed(1),
    lastFrame: after.lastFrame,
  };
};

export const runTerminalChecks = async ({ ctx, id, check, time, shoot, report }) => {
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => {
    if (m.type() === 'error' || m.type() === 'warning') {
      report.console.push({ type: m.type(), text: m.text(), url: m.location().url });
      if (m.type() === 'error') errors.push(m.text());
    }
  });
  page.on('pageerror', e => {
    report.console.push({ type: 'pageerror', text: String(e) });
    errors.push(String(e));
  });
  // Before any script of the page: every CSP violation it causes.
  // The clipboard records instead of acting, and every context menu is kept (scripts/e2e-terminal-mouse.mjs).
  await page.addInitScript(installClipboardStub);
  await page.addInitScript(() => {
    globalThis.__cspViolations = [];
    addEventListener('securitypolicyviolation', e =>
      globalThis.__cspViolations.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });
  const terminal = {};
  report.terminal = terminal;
  /** Lets the module paint: `turns` animation frames. */
  const frames = turns =>
    page.evaluate(async n => {
      for (let i = 0; i < n; i++) await new Promise(r => requestAnimationFrame(r));
    }, turns);
  const shot = async () => decodePng(await page.screenshot());
  /** Waits, frame by frame, until a screenshot passes `test`; the last screenshot. */
  const waitForPixels = async test => {
    let image = await shot();
    for (let turn = 0; turn < FRAMES_AT_MOST / 10 && !test(image); turn++) {
      await frames(10);
      image = await shot();
    }
    return image;
  };
  const setTheme = (mode, light, dark) =>
    page.evaluate(pref => chrome.storage.local.set({ theme: pref }), { mode, light, dark });
  /** Pane 1 cleared, then `text` fed to it; a few frames painted. */
  const show = async text => {
    await page.evaluate(value => {
      const m = globalThis.__term;
      m.pane_reset(1);
      m.pane_feed(1, new TextEncoder().encode(value), performance.now());
    }, text);
    await frames(3);
  };
  const stats = () => page.evaluate(() => JSON.parse(globalThis.__term.stats()));

  try {
    const opened = Date.now();
    await page.goto(`chrome-extension://${id}/src/terminal/index.html`);
    check('the terminal page has its title', (await page.title()).endsWith(' — terminal'), await page.title());
    const ready = await page
      .locator('#placeholder[hidden]')
      .waitFor({ state: 'attached', timeout: READY_TIMEOUT_MS })
      .then(() => true)
      .catch(() => false);
    time('the terminal page: from opening to the module’s first frame', Date.now() - opened, 3_000);
    check('the terminal module starts and says ready: the placeholder goes', ready);
    if (!ready) return;
    await shoot(page, 'terminal-01-ready.png');

    const found = await page.evaluate(async () => {
      const queue = [...document.querySelectorAll('script[src]')].map(script => script.src);
      const seen = new Set();
      let glue = null;
      while (queue.length > 0 && !glue && seen.size < 500) {
        const url = queue.shift();
        if (seen.has(url)) continue;
        seen.add(url);
        const text = await (await fetch(url)).text();
        if (text.includes('__wbindgen') && text.includes('pane_feed')) glue = url;
        for (const [, path] of text.matchAll(/["'`](\.{1,2}\/[\w./-]+?\.js)["'`]/g))
          queue.push(new URL(path, url).href);
      }
      if (!glue) return { error: `no module JS among the ${seen.size} scripts the page reaches` };
      globalThis.__term = await import(glue);
      return { glue: glue.split('/').pop() };
    });
    if (found.error) {
      check('the page’s module is found among its scripts', false, found.error);
      return;
    }
    check('the page’s module is found among its scripts', true, found.glue);

    const basics = await page.evaluate(() => {
      const m = globalThis.__term;
      const encode = text => new TextEncoder().encode(text);
      m.pane_reset(1);
      const open = m.pane_feed(1, encode('\x1b[32mgreen\x1b[0m'), performance.now());
      const text = m.pane_text(1);
      m.pane_feed(1, encode('\x1b[6n'), performance.now());
      const replies = Array.from(m.pane_take_replies(1));
      const refusal = (() => {
        try {
          m.act(JSON.stringify({ action: 'newTab' }));
          return null;
        } catch (error) {
          return String(error);
        }
      })();
      const selection = m.pane_selection(1) ?? null;
      return { open, text, replies, modes: m.pane_modes(1), state: JSON.parse(m.state()), refusal, selection };
    });
    terminal.basics = basics;
    check(
      'pane 1 shows the program’s output: ESC[32mgreenESC[0m reads back as “green”',
      basics.text.split('\n')[0] === 'green' && basics.open === false,
      JSON.stringify(basics.text.split('\n')[0]),
    );
    check(
      'pane 1 answers the program: DSR 6 → ESC[1;6R',
      String.fromCharCode(...basics.replies) === '\x1b[1;6R',
      JSON.stringify(String.fromCharCode(...basics.replies)),
    );
    check(
      'one tab with pane 1, no mode a program set',
      basics.state.tabs.length === 1 && basics.state.tabs[0].panes.join() === '1' && basics.modes === 0,
      JSON.stringify(basics.state),
    );
    check(
      'an action of a later step says which step brings it; pane_selection with nothing selected is null',
      basics.refusal === 'terminal-wasm: act comes with step 11' && basics.selection === null,
      `${basics.refusal}; selection ${JSON.stringify(basics.selection)}`,
    );

    // The theme: light default-light, dark tokyo-night; the page follows the choice without a reload.
    await page.evaluate(() => {
      globalThis.__sameDocument = true;
    });
    await setTheme('light', 'default-light', 'tokyo-night');
    const corner = image => image.at(image.width - 2, image.height - 2);
    const light = hex(PALETTES['default-light'].background);
    const dark = hex(PALETTES['tokyo-night'].background);
    let image = await waitForPixels(img => near(corner(img), light));
    check(
      'the module paints the light theme’s background (default-light)',
      near(corner(image), light),
      `rgb(${corner(image).join(', ')})`,
    );
    const first = await stats();
    terminal.stats = first;
    const viewport = page.viewportSize();
    const fits = {
      columns: Math.floor((viewport.width - 8) / first.grid.cell),
      lines: Math.floor((viewport.height - 8) / first.grid.line),
    };
    check(
      'the grid fills the canvas: (size − 2 × 4 px padding) / cell, the cell in whole device pixels',
      first.grid.columns === fits.columns &&
        first.grid.lines === fits.lines &&
        Number.isInteger(first.grid.cell) &&
        Number.isInteger(first.grid.line),
      JSON.stringify({ viewport, grid: first.grid }),
    );
    check(
      'stats count the frames and their work and name the core',
      first.frames >= 1 && ['ghostty', 'alacritty'].includes(first.core) && first.wasmMemoryBytes > 0,
      JSON.stringify(first),
    );

    // The sheet of characters.
    await show(SHEET.join('\r\n'));
    await shoot(page, 'terminal-02-glyphs.png');
    const glyphs = await page.evaluate(text => JSON.parse(globalThis.__term.glyph_report(text)), SHEET.join(' '));
    terminal.glyphs = glyphs;
    const via = c => glyphs.find(item => item.char === c)?.via;
    const drawnByCode = [...'╭─╮│╰╯┄╳█░▒▓▟⠿⣿', ...SEVEN];
    check(
      'glyph_report: box drawing, blocks, braille, powerline and the seven ⎿ ✻ ✘ ★ ☐ ⏵ ↵ are drawn by code',
      drawnByCode.every(c => via(c) === 'code'),
      drawnByCode.map(c => `${c} ${via(c)}`).join(', '),
    );
    check(
      'glyph_report: ⏺, the emoji and 中 文 come from the browser’s fonts; Latin from the module’s font',
      ['⏺', '😀', '中', '文'].every(c => via(c) === 'fallback') && [...'Latinabc123'].every(c => via(c) === 'font'),
      ['⏺', '😀', '中', 'L', 'a', '1'].map(c => `${c} ${via(c)}`).join(', '),
    );
    check(
      'glyph_report: nothing of the sheet is missing',
      glyphs.every(item => item.via !== 'missing'),
      glyphs
        .filter(item => item.via === 'missing')
        .map(item => item.char)
        .join(' '),
    );

    // Colours: 16 as background and as text, the 256 cube and greys, a truecolor gradient, the attributes.
    const colourScreen = [
      [...Array(8).keys()].map(i => `${ESC}[4${i}m ${i}  `).join('') + `${ESC}[0m`,
      [...Array(8).keys()].map(i => `${ESC}[10${i}m ${i + 8} `).join('') + `${ESC}[0m`,
      [...Array(8).keys()].map(i => `${ESC}[3${i}mtext${i}`).join(' ') + `${ESC}[0m`,
      [...Array(8).keys()].map(i => `${ESC}[9${i}mtext${i + 8}`).join(' ') + `${ESC}[0m`,
      ...[0, 1, 2, 3, 4, 5].map(
        r => [...Array(36).keys()].map(i => `${ESC}[48;5;${16 + r * 36 + i}m `).join('') + `${ESC}[0m`,
      ),
      [...Array(24).keys()].map(i => `${ESC}[48;5;${232 + i}m  `).join('') + `${ESC}[0m`,
      [...Array(64).keys()].map(i => `${ESC}[48;2;${i * 4};${255 - i * 4};128m `).join('') + `${ESC}[0m`,
      [...Array(64).keys()].map(i => `${ESC}[38;2;${i * 4};120;${255 - i * 4}m▀`).join('') + `${ESC}[0m`,
      `${ESC}[1mbold${ESC}[0m ${ESC}[2mdim${ESC}[0m ${ESC}[3mitalic${ESC}[0m ${ESC}[4munderline${ESC}[0m ` +
        `${ESC}[4:3mcurly${ESC}[0m ${ESC}[21mdouble${ESC}[0m ${ESC}[7minverse${ESC}[0m ${ESC}[9mstrike${ESC}[0m`,
    ];
    await show(colourScreen.join('\r\n'));
    await shoot(page, 'terminal-03-colours-light.png');
    await setTheme('dark', 'default-light', 'tokyo-night');
    image = await waitForPixels(img => near(corner(img), dark));
    const sameDocument = await page.evaluate(() => globalThis.__sameDocument === true);
    check(
      'a theme changed in the settings reaches the module without a reload: the canvas’s background is tokyo-night’s',
      near(corner(image), dark) && sameDocument,
      `rgb(${corner(image).join(', ')}), same document ${sameDocument}`,
    );
    await shoot(page, 'terminal-04-colours-dark.png');

    // The answers to the colour queries are the theme's, and change with it.
    const ask = () =>
      page.evaluate(() => {
        const m = globalThis.__term;
        const query = '\x1b]11;?\x07\x1b]10;?\x07\x1b]12;?\x07\x1b]4;1;?\x07';
        m.pane_feed(1, new TextEncoder().encode(query), performance.now());
        return String.fromCharCode(...m.pane_take_replies(1));
      });
    const answers = text => [...text.matchAll(/rgb:[0-9a-f]{4}\/[0-9a-f]{4}\/[0-9a-f]{4}/g)].map(match => match[0]);
    const want = theme => {
      const r = PALETTES[theme].replies;
      return [r.osc11, r.osc10, r.osc12, r.osc4[1]];
    };
    const darkAnswers = answers(await ask());
    await setTheme('light', 'default-light', 'tokyo-night');
    await waitForPixels(img => near(corner(img), light));
    const lightAnswers = answers(await ask());
    terminal.replies = { dark: darkAnswers, light: lightAnswers };
    check(
      'OSC 11 / 10 / 12 / 4;1 answer the theme’s colours, and the new theme’s after a change',
      JSON.stringify(darkAnswers) === JSON.stringify(want('tokyo-night')) &&
        JSON.stringify(lightAnswers) === JSON.stringify(want('default-light')),
      JSON.stringify(terminal.replies),
    );

    // The selection in the light theme: text of colours 1–15 and grey #999999 readable on it (≥ 4.5:1). Bold, so
    // that the strokes cover whole pixels and the darkest pixel of a word is its colour.
    const samples = [
      ...[1, 2, 3, 4, 5, 6, 7].map(i => `${ESC}[1;3${i}mHHHH${ESC}[0m `),
      ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => `${ESC}[1;9${i}mHHHH${ESC}[0m `),
      `${ESC}[1;38;2;153;153;153mHHHH${ESC}[0m `,
    ];
    await show(samples.join(''));
    await page.evaluate(() => globalThis.__term.act(JSON.stringify({ action: 'selectAll' })));
    await frames(3);
    await shoot(page, 'terminal-05-selection-light.png');
    image = await shot();
    const { grid } = await stats();
    const selection = hex(PALETTES['default-light'].selection);
    const background = image.at(4 + Math.round(4.5 * grid.cell), 4 + Math.round(grid.line / 2));
    const ratios = samples.map((_, index) => {
      let best = 0;
      for (let x = Math.floor(4 + index * 5 * grid.cell); x < 4 + (index * 5 + 4) * grid.cell; x++)
        for (let y = 4; y < 4 + grid.line; y++) best = Math.max(best, contrast(image.at(x, y), background));
      return +best.toFixed(2);
    });
    terminal.selection = { background, ratios };
    check(
      'default-light, all selected: the selection is the palette’s, opaque, and every text on it ≥ 4.5:1',
      near(background, selection) && ratios.every(ratio => ratio >= 4.5),
      `background rgb(${background.join(', ')}); ${ratios.join(', ')}`,
    );
    await setTheme('light', 'solarized-light', 'tokyo-night');
    const solarized = hex(PALETTES['solarized-light'].selection);
    await waitForPixels(img => near(img.at(4 + Math.round(4.5 * grid.cell), 6), solarized));
    await shoot(page, 'terminal-06-selection-solarized-light.png');
    await setTheme('light', 'default-light', 'tokyo-night');
    await waitForPixels(img => near(corner(img), light));

    // The cursor's shapes.
    for (const [name, sequence, file] of [
      ['block', '\x1b[2 q', 'terminal-07-cursor-block.png'],
      ['beam', '\x1b[6 q', 'terminal-08-cursor-beam.png'],
      ['underline', '\x1b[4 q', 'terminal-09-cursor-underline.png'],
    ]) {
      await show(`$ echo ${name}${sequence}`);
      await shoot(page, file);
    }

    // The mouse, the menu and the notice (step 10).
    const theme = async mode => {
      const name = mode === 'dark' ? 'tokyo-night' : 'default-light';
      await setTheme(mode, 'default-light', 'tokyo-night');
      await waitForPixels(img => near(corner(img), hex(PALETTES[name].background)));
      return { tabBar: hex(PALETTES[name].tabBar), background: hex(PALETTES[name].background) };
    };
    await runTerminalMouseChecks({ page, check, shoot, report, frames, show, stats, theme, pixels: waitForPixels });

    // Measurements: the frame's paint time and work under a synthetic full-screen program (probe 2's frame: the
    // whole screen in one synchronized update, truecolor in every run, bold every fourth, a spinner line).
    const measure = async (columns, lines, selectAll) => {
      const width = Math.ceil(8 + columns * grid.cell) + 1;
      const height = Math.ceil(8 + lines * grid.line) + 1;
      await page.setViewportSize({ width, height });
      for (let turn = 0; turn < FRAMES_AT_MOST / 10; turn++) {
        const now = (await stats()).grid;
        if (now.columns === columns && now.lines === lines) break;
        await frames(10);
      }
      return page.evaluate(measureInPage, { selectAll, count: 60 });
    };
    const measured = [await measure(120, 40, false), await measure(240, 70, false), await measure(240, 70, true)];
    await page.setViewportSize(viewport);
    terminal.frames = measured;
    for (const m of measured)
      console.log(
        `  ${m.grid}${m.selectAll ? ', all selected' : ''}: paint ${m.paintMsMean} ms (mean of ${m.frames} frames), ` +
          `frame gap median ${m.frameGapMsMedian} ms, p90 ${m.frameGapMsP90} ms; ${JSON.stringify(m.lastFrame)}`,
      );
    check(
      'the synthetic full-screen program is painted at 120×40 and 240×70 (times in the report)',
      measured.every(m => m.frames > 0 && m.lastFrame.runs > 0) &&
        measured.map(m => m.grid).join() === '120×40,240×70,240×70',
      measured.map(m => `${m.grid}${m.selectAll ? ' selected' : ''}: ${m.frames} frames`).join('; '),
    );

    const csp = await page.evaluate(() => globalThis.__cspViolations);
    check('no CSP violation on the terminal page', csp.length === 0, csp.join(' | '));
    check('no console error on the terminal page', errors.length === 0, errors.join(' | '));
  } finally {
    await page.close();
  }
};
