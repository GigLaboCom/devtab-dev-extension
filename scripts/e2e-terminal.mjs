// The e2e checks of the terminal page, run by scripts/e2e-check.mjs (step `terminal`, `--only=terminal`). The page is
// opened by its address (the Terminal section that holds it comes later): the terminal module starts on its canvas
// and says `ready` — the placeholder goes —, and a program's output fed into pane 1 reads back as text. Then what the
// module draws: the sheet of characters drawn by code, by the font and by the browser's fonts (`glyph_report`); the
// colours (16, 256, truecolor) in a light and a dark theme; the palette following a theme changed in the settings
// without a reload (the canvas's background pixel, the answers to the colour queries); the selection's text readable
// in the light theme (pixels of the screenshot); the cursor's shapes. The page shows no CSP violation and no console
// error. The frame's paint time and work at 120×40 and 240×70 under a synthetic full-screen program, with and without
// the whole screen selected, go into the report (`report.terminal.frames`) — measurements, not checks. The mouse, the
// menu and the notice: scripts/e2e-terminal-mouse.mjs. Then the workspace (`runWorkspaceChecks`): tabs, tiles, the
// ready-made layouts, a divider dragged, the strip's buttons, the line of an ended session, the mark of a background
// tab, the frame with 1 and 6 panes. The module's events are heard where the page passes them on: the window's
// `devtab-terminal-module` events (extension/src/terminal/moduleEvents.ts), kept in `globalThis.__moduleEvents`.
// Each pane the module opens gets a session of the scripted companion (step 14; its shell says nothing here), and the
// terminal settings say `whenClosed: 'end'` while these checks run: a tab closed ends its sessions, so no strip of
// sessions without a view comes over the canvas the checks point at.
//
// The module is reached as the page reached it, without a hook of ours in the build: its JS is a chunk of its own
// (packages/terminal-wasm/lib/host.ts imports it lazily), found as scripts/validate-build.sh finds it — from the page's
// script through the chunks it imports, by its marks (`__wbindgen` with `pane_feed`) — and imported again in the page:
// the same module, already started. (Chrome records no resource timing for an extension's own files.) Screenshots
// are decoded to read pixels (./e2e-terminal/png.mjs). Screenshots: terminal-01-ready.png … terminal-18-notice.png.

/* global document, addEventListener, chrome, requestAnimationFrame, PointerEvent, devicePixelRatio -- page.evaluate callbacks run in the pages */

import { installClipboardStub, runTerminalMouseChecks } from './e2e-terminal-mouse.mjs';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng } from './e2e-terminal/png.mjs';
import { runRealCompanion } from './e2e-terminal/real.mjs';
import { runTerminalSection } from './e2e-terminal/section.mjs';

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
/** The tab strip over the panes (crates/terminal-view/src/workspace/strip.rs `TAB_BAR_PX`), CSS pixels. */
const TAB_BAR_PX = 30;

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
    await page.evaluate(() => chrome.storage.local.set({ terminalSettings: { version: 1, whenClosed: 'end' } }));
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
      // The module's events, as the page passes them on.
      globalThis.__moduleEvents = [];
      addEventListener('devtab-terminal-module', event => globalThis.__moduleEvents.push(event.detail));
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
          m.act(JSON.stringify({ action: 'noSuchAction' }));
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
      'an unknown action is refused by its name; pane_selection with nothing selected is null',
      basics.refusal === 'terminal-wasm: act: unknown action "noSuchAction"' && basics.selection === null,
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
      lines: Math.floor((viewport.height - TAB_BAR_PX - 8) / first.grid.line),
    };
    check(
      'the grid fills the canvas under the tab strip: (size − 2 × 4 px padding) / cell, the cell in whole device pixels',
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

    // The code font (D94): chosen in the settings, it reaches the running module without a reload — its file's bytes
    // loaded, the cells measured again —; every font draws the same screen differently, Latin still from the font.
    {
      const FONT_IDS = ['jetbrains-mono', 'ibm-plex-mono', 'fira-code', 'source-code-pro', 'cascadia-code', 'hack'];
      const setFont = codeFamily =>
        page.evaluate(
          family =>
            chrome.storage.local.set({
              appearanceFonts: { version: 1, codeFamily: family, ligatures: false, uiScale: 100 },
            }),
          codeFamily,
        );
      await show('Code font: The quick brown fox => != <= 0O1lI {}[]\r\nШрифт кода: съешь же ещё этих мягких булок');
      const drawn = {};
      for (const font of FONT_IDS) {
        await setFont(font);
        await frames(20);
        await page.waitForLoadState('networkidle').catch(() => undefined);
        await frames(10);
        const png = await page.screenshot();
        drawn[font] = png.toString('base64');
        await shoot(page, `terminal-font-${font}.png`);
      }
      const distinct = new Set(Object.values(drawn)).size;
      const latin = await page.evaluate(() => JSON.parse(globalThis.__term.glyph_report('Latinabc123')));
      check(
        'a code font chosen in the settings reaches the running module: each of the six draws the screen differently, Latin from the font',
        distinct === FONT_IDS.length && latin.every(item => item.via === 'font'),
        `${distinct} different screens of ${FONT_IDS.length}; ${latin.map(item => `${item.char} ${item.via}`).join(', ')}`,
      );
      await setFont('jetbrains-mono');
      await frames(10);
    }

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
    const top = TAB_BAR_PX + 4;
    const background = image.at(4 + Math.round(4.5 * grid.cell), top + Math.round(grid.line / 2));
    const ratios = samples.map((_, index) => {
      let best = 0;
      for (let x = Math.floor(4 + index * 5 * grid.cell); x < 4 + (index * 5 + 4) * grid.cell; x++)
        for (let y = top; y < top + grid.line; y++) best = Math.max(best, contrast(image.at(x, y), background));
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
    await waitForPixels(img => near(img.at(4 + Math.round(4.5 * grid.cell), TAB_BAR_PX + 6), solarized));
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

    // The pane the mouse checks closed through `act` — the module's own closing, no word from the page — left its
    // session running without a view (step 14: only the page's closings end sessions). It is listed over the
    // workspace; «End» there ends it, the strip goes and the canvas has its height again for what follows.
    const strip = page.locator('[data-terminal-without-view]');
    const listed = await strip
      .waitFor({ timeout: 5_000 })
      .then(() => strip.getAttribute('data-terminal-without-view'))
      .catch(() => null);
    if (listed !== null) {
      await strip.getByRole('button', { name: /without a view$/ }).click();
      await strip.locator('[data-session]').getByRole('button', { name: 'End' }).click();
    }
    const stripGone = await strip
      .waitFor({ state: 'detached', timeout: 5_000 })
      .then(() => true)
      .catch(() => false);
    check(
      'the session of the pane closed through `act` is listed without a view («1 session without a view»); «End» ends it and the strip goes',
      listed === '1' && stripGone,
      `${listed} listed`,
    );

    // Measurements: the frame's paint time and work under a synthetic full-screen program (probe 2's frame: the
    // whole screen in one synchronized update, truecolor in every run, bold every fourth, a spinner line).
    const measure = async (columns, lines, selectAll) => {
      const width = Math.ceil(8 + columns * grid.cell) + 1;
      const height = TAB_BAR_PX + Math.ceil(8 + lines * grid.line) + 1;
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

    await runWorkspaceChecks({ page, check, shoot, terminal, frames, shot, setTheme, waitForPixels });

    const csp = await page.evaluate(() => globalThis.__cspViolations);
    check('no CSP violation on the terminal page', csp.length === 0, csp.join(' | '));
    check('no console error on the terminal page', errors.length === 0, errors.join(' | '));
  } finally {
    await page.evaluate(() => chrome.storage.local.remove('terminalSettings')).catch(() => undefined);
    await page.close();
  }
};

// ---- The workspace (step 11): tabs, tiles, ready-made layouts, the strip's buttons, a divider, the line of an ended
// session, the marks of a background tab. Driven through `act` and synthetic pointer events on the canvas (no input of
// the machine); what the module sent is heard on the page's window (`globalThis.__moduleEvents`). Screenshots
// terminal-10-… to terminal-15-….

/** The synthetic frame of `measureInPage`, in several panes at once: each pane's own grid, every frame. */
const measurePanesInPage = async ({ grids, count }) => {
  const m = globalThis.__term;
  const E = '\x1b';
  const frame = (columns, lines, tick) => {
    let out = `${E}[?2026h${E}[H`;
    for (let line = 0; line < lines; line += 1) {
      const r = (line * 5 + tick) % 256;
      out += `${E}[38;2;${r};120;200m${'lorem ipsum dolor sit amet '.repeat(Math.ceil(columns / 27)).slice(0, columns)}`;
      out += `${E}[0m${line === lines - 1 ? '' : '\r\n'}`;
    }
    return `${out}${E}[?2026l`;
  };
  await new Promise(r => requestAnimationFrame(r));
  const before = JSON.parse(m.stats());
  for (let tick = 0; tick < count; tick++) {
    for (const [pane, grid] of Object.entries(grids))
      m.pane_feed(+pane, new TextEncoder().encode(frame(grid.columns, grid.lines, tick)), performance.now());
    await new Promise(r => requestAnimationFrame(r));
  }
  const after = JSON.parse(m.stats());
  const painted = after.frames - before.frames;
  const paintMs = (after.paintMsMean * after.frames - before.paintMsMean * before.frames) / Math.max(1, painted);
  return {
    panes: after.lastFrame.panes,
    frames: painted,
    paintMsMean: +paintMs.toFixed(2),
    lastFrame: after.lastFrame,
  };
};

const runWorkspaceChecks = async ({ page, check, shoot, terminal, frames, shot, setTheme, waitForPixels }) => {
  const workspace = {};
  terminal.workspace = workspace;
  const act = action => page.evaluate(a => JSON.parse(globalThis.__term.act(JSON.stringify(a))), action);
  const state = () => page.evaluate(() => JSON.parse(globalThis.__term.state()));
  /** The module's events heard since the last call: [{name, detail}]. */
  const heard = () => page.evaluate(() => globalThis.__moduleEvents.splice(0));
  /** Runs `step`; its result and the events the module sent meanwhile (they arrive after the call that sent them). */
  const during = async step => {
    await heard();
    const result = await step();
    await frames(1);
    return { result, events: await heard() };
  };
  const named = (events, name) => events.filter(event => event.name === name);
  const feed = (pane, text) =>
    page.evaluate(
      ([p, t]) => globalThis.__term.pane_feed(p, new TextEncoder().encode(t), performance.now()),
      [pane, text],
    );
  /** Each pane's grid as a program asks it (XTWINOPS 18). */
  const sizes = panes =>
    page.evaluate(
      list =>
        Object.fromEntries(
          list.map(pane => {
            const m = globalThis.__term;
            m.pane_take_replies(pane);
            m.pane_feed(pane, new TextEncoder().encode('\x1b[18t'), performance.now());
            const [, lines, columns] = /\[8;(\d+);(\d+)t/.exec(String.fromCharCode(...m.pane_take_replies(pane))) ?? [];
            return [pane, { columns: +columns, lines: +lines }];
          }),
        ),
      panes,
    );
  /** Pointer events on the canvas, dispatched in one go (a double click is two presses in the same turn). */
  const pointer = steps =>
    page.evaluate(list => {
      const canvas = document.querySelector('canvas');
      const box = canvas.getBoundingClientRect();
      for (const [type, x, y, buttons] of list)
        canvas.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            composed: true,
            clientX: box.left + x,
            clientY: box.top + y,
            button: 0,
            buttons,
            pointerId: 1,
            pointerType: 'mouse',
            isPrimary: true,
          }),
        );
    }, steps);
  const click = (x, y) =>
    pointer([
      ['pointerdown', x, y, 1],
      ['pointerup', x, y, 0],
    ]);
  const viewport = page.viewportSize();
  const scale = await page.evaluate(() => devicePixelRatio);
  /** The strip's geometry (strip.rs): tabs of equal width within 80…220 px, `+` after them, a 30 px square. */
  const tabWidth = count =>
    Math.floor(Math.min(220, Math.max(80, (viewport.width - TAB_BAR_PX) / count)) * scale) / scale;
  const plusX = count => Math.min(count * tabWidth(count), viewport.width - TAB_BAR_PX);
  const tabOf = (current, index) => current.tabs[index];

  // Tabs and tiles: two new tabs, the third split right and down; then a 2 × 2.
  await act({ action: 'newTab' });
  await act({ action: 'newTab' });
  await act({ action: 'split', direction: 'right' });
  await act({ action: 'split', direction: 'down' });
  let now = await state();
  check(
    'workspace: newTab × 2, split right, split down — 3 tabs, the third of 3 panes',
    now.tabs.length === 3 && now.tabs[2].panes.length === 3 && now.activeTab === 2,
    JSON.stringify(now.tabs.map(tab => tab.panes)),
  );
  await act({ action: 'focusPane', pane: now.tabs[2].panes[0] });
  await act({ action: 'split', direction: 'down' });
  now = await state();
  const tiles = now.tabs[2].panes;
  for (const [index, pane] of tiles.entries())
    await feed(pane, `\x1b[2J\x1b[H\x1b[1;3${index + 1}mpane ${pane}\x1b[0m\r\n$ ls\r\nsrc  docs  README.md\r\n`);
  await frames(3);
  await shoot(page, 'terminal-10-tiles-2x2-light.png');
  const dark = hex(PALETTES['tokyo-night'].background);
  const light = hex(PALETTES['default-light'].background);
  const corner = image => image.at(image.width - 2, image.height - 2);
  await setTheme('dark', 'default-light', 'tokyo-night');
  await waitForPixels(image => near(corner(image), dark));
  await shoot(page, 'terminal-10-tiles-2x2-dark.png');
  await setTheme('light', 'default-light', 'tokyo-night');
  await waitForPixels(image => near(corner(image), light));
  check('workspace: a 2 × 2 of four panes in one tab', tiles.length === 4, JSON.stringify(tiles));

  // The ready-made layouts over the same four panes.
  const layouts = [];
  for (const preset of ['main-vertical', 'main-horizontal', 'even-horizontal', 'even-vertical', 'tiled']) {
    const before = await sizes(tiles);
    const { result, events } = await during(() => act({ action: 'layout', preset }));
    const after = await sizes(tiles);
    const changed = tiles.filter(pane => JSON.stringify(before[pane]) !== JSON.stringify(after[pane])).sort();
    const resized = [...new Set(named(events, 'pane-resize').map(event => event.detail.pane))].sort();
    const panes = (await state()).tabs[2].panes;
    layouts.push({ preset, applied: result.applied, changed, resized, panes });
    await frames(3);
    await shoot(page, `terminal-11-layout-${preset}.png`);
  }
  workspace.layouts = layouts;
  check(
    'workspace: each of the 5 layouts applies to the same panes; pane-resize came for exactly the panes whose grid changed',
    layouts.every(
      one =>
        one.applied === true &&
        one.changed.length > 0 &&
        JSON.stringify(one.changed) === JSON.stringify(one.resized) &&
        JSON.stringify([...one.panes].sort()) === JSON.stringify([...tiles].sort()),
    ),
    layouts.map(one => `${one.preset}: ${one.applied} ${one.changed.join(',')} / ${one.resized.join(',')}`).join('; '),
  );

  // A divider dragged 320 px to the right.
  await act({ action: 'newTab' });
  await act({ action: 'split', direction: 'right' });
  now = await state();
  const [left] = now.tabs[now.activeTab].panes;
  const { grid } = JSON.parse(await page.evaluate(() => globalThis.__term.stats()));
  await frames(2);
  const divider = Math.round((viewport.width - 1) * 0.5 * scale) / scale;
  const y = TAB_BAR_PX + 200;
  const from = await sizes([left]);
  const dragged = await during(async () => {
    const steps = [['pointerdown', divider + 1, y, 1]];
    for (let step = 1; step <= 16; step++) steps.push(['pointermove', divider + 1 + step * 20, y, 1]);
    steps.push(['pointerup', divider + 321, y, 0]);
    await pointer(steps);
  });
  const to = await sizes([left]);
  const grew = to[left].columns - from[left].columns;
  workspace.drag = {
    from: from[left],
    to: to[left],
    cell: grid.cell,
    resizes: named(dragged.events, 'pane-resize').length,
  };
  check(
    'workspace: a divider dragged 320 px — pane-resize came and the left pane grew by floor(320 / cell) ± 1 columns',
    named(dragged.events, 'pane-resize').some(event => event.detail.pane === left) &&
      Math.abs(grew - Math.floor(320 / grid.cell)) <= 1,
    `${from[left].columns} → ${to[left].columns} columns (cell ${grid.cell} px), ${workspace.drag.resizes} pane-resize`,
  );
  await frames(2);
  await shoot(page, 'terminal-12-divider-dragged.png');

  // The strip's buttons: +, the × of the first tab, a double click on the second.
  now = await state();
  let count = now.tabs.length;
  const plus = await during(() => click(plusX(count) + TAB_BAR_PX / 2, TAB_BAR_PX / 2));
  const afterPlus = await state();
  check(
    'workspace: the strip’s + opens a tab (pane-opened)',
    named(plus.events, 'pane-opened').length === 1 && afterPlus.tabs.length === count + 1,
    JSON.stringify(named(plus.events, 'pane-opened')),
  );
  count += 1;
  const closing = await during(() => click(tabWidth(count) - 12, TAB_BAR_PX / 2));
  const request = named(closing.events, 'tab-close-request');
  const afterClose = await state();
  check(
    'workspace: the × of a tab asks the page (tab-close-request), and the page closes that tab (step 14)',
    request.length === 1 &&
      request[0].detail.tab === tabOf(afterPlus, 0).tab &&
      afterClose.tabs.length === count - 1 &&
      !afterClose.tabs.some(tab => tab.tab === request[0].detail.tab),
    JSON.stringify(request),
  );
  // One tab fewer: the tabs are wider, and the second is the one that was third.
  count -= 1;
  const width = tabWidth(count);
  const renaming = await during(() =>
    pointer([
      ['pointerdown', width + 20, TAB_BAR_PX / 2, 1],
      ['pointerup', width + 20, TAB_BAR_PX / 2, 0],
      ['pointerdown', width + 20, TAB_BAR_PX / 2, 1],
      ['pointerup', width + 20, TAB_BAR_PX / 2, 0],
    ]),
  );
  const rename = named(renaming.events, 'tab-rename-request')[0]?.detail;
  workspace.rename = rename;
  check(
    'workspace: a double click on a tab asks for its name (tab-rename-request) with its place inside the strip',
    rename?.tab === tabOf(afterPlus, 2).tab &&
      rename.y >= 0 &&
      rename.y < TAB_BAR_PX &&
      rename.x === width &&
      rename.width === width &&
      rename.x + rename.width <= viewport.width,
    JSON.stringify(rename),
  );

  // The line of an ended session, and a click on it. Since step 14 the × closes its tab, so the double click above
  // selected a tab of several panes: the focused pane is zoomed for the click, its line at the bottom of the page.
  now = await state();
  const ended = now.focusedPane;
  const zoomed = now.tabs[now.activeTab].zoomed !== ended;
  if (zoomed) await act({ action: 'zoom' });
  await page.evaluate(pane => globalThis.__term.pane_ended(pane, JSON.stringify({ kind: 'exit', code: 3 })), ended);
  await frames(3);
  await shoot(page, 'terminal-13-ended-exit.png');
  const restart = await during(() => click(120, viewport.height - 6));
  check(
    'workspace: pane_ended(exit, code 3) draws its line; a click on it asks for a new shell (pane-restart)',
    named(restart.events, 'pane-restart').some(event => event.detail.pane === ended),
    JSON.stringify(named(restart.events, 'pane-restart')),
  );
  await page.evaluate(pane => globalThis.__term.pane_ended(pane, null), ended);
  if (zoomed) await act({ action: 'zoom' });

  // Output in a background tab: its dot on the strip.
  await feed(tabOf(now, 0).panes[0], 'background output\r\n');
  now = await state();
  await frames(3);
  const strip = await shot();
  // The strip alone: a target whose screenshot is clipped to it.
  const stripOnly = { x: 0, y: 0, width: viewport.width, height: TAB_BAR_PX };
  await shoot(
    { screenshot: options => page.screenshot({ ...options, clip: stripOnly }) },
    'terminal-14-strip-activity.png',
  );
  const accent = hex(PALETTES['default-light'].accent);
  const dot = strip.at(Math.round((10 + 3) * scale), Math.round((TAB_BAR_PX / 2) * scale));
  check(
    'workspace: output in a background tab marks it — the dot in the accent colour before its title',
    now.tabs[0].activity === true && now.tabs[now.activeTab].activity === false && near(dot, accent, 6),
    `activity ${now.tabs.map(tab => tab.activity).join(',')}; pixel rgb(${dot.join(', ')}) vs accent rgb(${accent.join(', ')})`,
  );

  // The frame's cost on one canvas: one pane, then six (a measurement).
  await act({ action: 'newTab' });
  now = await state();
  const lone = now.tabs[now.activeTab].panes;
  const one = await page.evaluate(measurePanesInPage, { grids: await sizes(lone), count: 30 });
  for (let split = 0; split < 5; split++) await act({ action: 'split', direction: split % 2 ? 'down' : 'right' });
  await act({ action: 'layout', preset: 'tiled' });
  now = await state();
  const six = now.tabs[now.activeTab].panes;
  await frames(2);
  const many = await page.evaluate(measurePanesInPage, { grids: await sizes(six), count: 30 });
  await shoot(page, 'terminal-15-six-panes.png');
  workspace.frameCost = [one, many];
  console.log(
    `  frame cost: 1 pane ${one.paintMsMean} ms (${one.frames} frames), 6 panes ${many.paintMsMean} ms (${many.frames} frames)`,
  );
  check(
    'workspace: one canvas painted with 1 and with 6 panes (the paint time in the report)',
    one.panes === 1 && many.panes === 6 && one.frames > 0 && many.frames > 0,
    `1 pane ${one.paintMsMean} ms, 6 panes ${many.paintMsMean} ms`,
  );
};

// ---- The step (steps 13, 19) -----------------------------------------------------------------------------------------
// The Terminal section first, in a browser of its own with the scripted companion (./e2e-terminal/section.mjs): the
// terminal page loads its module only while the terminal is allowed or watching, so the page's own checks above run
// there, opened by its address, once the section has allowed it — one of the step's parts (./e2e-terminal/parts.mjs),
// with the part's own `check`. `alone` ({ check, repeat }): only the checks of TERMINAL_ALONE that name has, the short
// way. Then, with the companion's tree (`--real-companion=<dir>` or DEVTAB_COMPANION_DIR), the same against the real
// companion (./e2e-terminal/real.mjs); without it, the line that it was skipped.
export const runTerminalStep = async ({
  chromium,
  dist,
  check,
  time,
  shoot,
  report,
  sleep,
  alone = null,
  companion,
}) => {
  await runTerminalSection({
    chromium,
    dist,
    check,
    time,
    shoot,
    report,
    sleep,
    alone,
    moduleChecks: ({ ctx, id, check: partCheck }) =>
      runTerminalChecks({ ctx, id, check: partCheck, time, shoot, report }),
  });
  if (!alone) await runRealCompanion({ chromium, dist, check, time, shoot, report, sleep, companion });
};
