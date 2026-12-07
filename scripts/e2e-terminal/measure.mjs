// Measurements of the terminal (step 19), not checks: run by ./section.mjs in its browser (part «measurements»). The
// section at 1600×960 with the scripted companion's quiet shell (the panes stay as fed): the synthetic full-screen
// program of probe 2 (truecolor in every run, bold every fourth, a spinner line, one synchronized update a frame) fed
// by the module's own export to 1 pane and then to 4 (split, the ready-made layout `tiled`), one frame of it per
// animation frame; for each frame the gap between animation frames (the browser's frame, gpui's with it) and our paint
// (`stats()`: what the paint took, the frames counted) — p50 and p95 of each. Then each of the 4 panes gets more lines
// than its history keeps, and `stats().wasmMemoryBytes` is read: the module's memory with 4 full histories. Everything
// goes to the report (`report.terminalMeasurements`, and `time(…)` lines that fail nothing); the one check is that the
// program was painted in 1 and 4 panes. Screenshots: terminal-measure-*.png.

/* global document, requestAnimationFrame -- page.evaluate callbacks run in the pages */

/** Only against a hang: what the page and the companion do in a few turns. */
const STEP_TIMEOUT_MS = 20_000;
const VIEWPORT = { width: 1600, height: 960 };
/** Frames of the program measured each time. */
const FRAMES = 60;
/** More lines than a pane's history keeps (crates/terminal-core/src/history.rs: SCROLLBACK_MAX_LINES 10 000). */
const HISTORY_FILL_LINES = 10_500;

/** The synthetic program in the page: `count` frames fed to `grids` (pane → its grid), one per animation frame. */
const programInPage = async ({ grids, count }) => {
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
  const encoder = new TextEncoder();
  await new Promise(r => requestAnimationFrame(r));
  let before = JSON.parse(m.stats());
  let last = performance.now();
  const gaps = [];
  const paints = [];
  for (let tick = 0; tick < count; tick++) {
    for (const [pane, grid] of Object.entries(grids))
      m.pane_feed(+pane, encoder.encode(frame(grid.columns, grid.lines, tick)), performance.now());
    await new Promise(r => requestAnimationFrame(r));
    const now = performance.now();
    gaps.push(now - last);
    last = now;
    const after = JSON.parse(m.stats());
    const painted = after.frames - before.frames;
    if (painted > 0) paints.push((after.paintMsMean * after.frames - before.paintMsMean * before.frames) / painted);
    before = after;
  }
  const at = (list, q) => {
    const sorted = [...list].sort((a, b) => a - b);
    return sorted.length ? +sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))].toFixed(2) : null;
  };
  return {
    panes: before.lastFrame.panes,
    frames: paints.length,
    frameGapMs: { p50: at(gaps, 0.5), p95: at(gaps, 0.95) },
    paintMs: { p50: at(paints, 0.5), p95: at(paints, 0.95), worst: +before.paintMsWorst.toFixed(2) },
    lastFrame: before.lastFrame,
  };
};

export const runMeasurements = async ({
  check,
  time,
  shoot,
  report,
  sleep,
  freshMode,
  logOf,
  ctx,
  id,
  pageFrame,
  reach,
  moduleReady,
}) => {
  const result = (report.terminalMeasurements = { viewport: `${VIEWPORT.width}×${VIEWPORT.height}` });
  await freshMode({ terminal: 'allow', terminalShell: 'quiet', terminalLimits: { maxTerminalSessions: 40 } });
  const mark = logOf().length;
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
  const page = await ctx.newPage();
  try {
    await page.setViewportSize(VIEWPORT);
    await page.goto(`chrome-extension://${id}/src/app/index.html#/terminal`);
    const seen = await reach(page, 'allow');
    const frame = () => pageFrame(page);
    const ready =
      seen.reached &&
      (await moduleReady(page)) &&
      (await frame().evaluate(async () => {
        if (globalThis.__term) return true;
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
    if (!check('terminal measurements: the section at 1600×960, the module ready', ready)) return;
    const state = async () => JSON.parse(await frame().evaluate(() => globalThis.__term.state()));
    const act = action => frame().evaluate(a => globalThis.__term.act(JSON.stringify(a)), action);
    const frames = n =>
      frame().evaluate(async count => {
        for (let i = 0; i < count; i++) await new Promise(r => requestAnimationFrame(r));
      }, n);
    /** Each pane's grid as a program asks it (XTWINOPS 18), the answer taken here (the quiet shell needs none). */
    const grids = panes =>
      frame().evaluate(
        list =>
          Object.fromEntries(
            list.map(pane => {
              const m = globalThis.__term;
              m.pane_take_replies(pane);
              m.pane_feed(pane, new TextEncoder().encode('\x1b[18t'), performance.now());
              const [, lines, columns] =
                /\[8;(\d+);(\d+)t/.exec(String.fromCharCode(...m.pane_take_replies(pane))) ?? [];
              return [pane, { columns: +columns, lines: +lines }];
            }),
          ),
        panes,
      );
    const attached = () =>
      logOf()
        .slice(mark)
        .filter(r => r.event === 'in' && r.method === 'terminal.attach').length;
    const panesNow = async () => {
      const now = await state();
      return now.tabs[now.activeTab].panes;
    };

    // ---- 1 pane ----------------------------------------------------------------------------------------------------
    await until(() => attached() >= 1);
    await frames(3);
    const lone = await panesNow();
    result.onePane = {
      grids: await grids(lone),
      ...(await frame().evaluate(programInPage, { grids: await grids(lone), count: FRAMES })),
    };
    await shoot(page, 'terminal-measure-01-one-pane.png');

    // ---- 4 panes: split right, then each half down, the layout `tiled` ----------------------------------------------
    await act({ action: 'split', direction: 'right' });
    await act({ action: 'split', direction: 'down' });
    await act({ action: 'focus', direction: 'left' }).catch(() => undefined);
    await act({ action: 'split', direction: 'down' });
    await act({ action: 'layout', preset: 'tiled' });
    const four = await until(async () => (await panesNow()).length === 4 && attached() >= 4);
    await frames(5);
    const quad = await panesNow();
    result.fourPanes = {
      grids: await grids(quad),
      ...(await frame().evaluate(programInPage, { grids: await grids(quad), count: FRAMES })),
    };
    await shoot(page, 'terminal-measure-02-four-panes.png');

    // ---- 4 full histories: the module's memory -------------------------------------------------------------------------
    const filled = await frame().evaluate(
      async ({ panes, lines }) => {
        const m = globalThis.__term;
        const encoder = new TextEncoder();
        const before = JSON.parse(m.stats()).wasmMemoryBytes;
        for (const pane of panes) {
          for (let from = 0; from < lines; from += 500) {
            let chunk = '';
            for (let line = from; line < Math.min(lines, from + 500); line++)
              chunk += `history ${pane} line ${String(line).padStart(5, '0')} ${'lorem ipsum dolor sit amet '.repeat(4)}\r\n`;
            m.pane_feed(pane, encoder.encode(chunk), performance.now());
          }
          await new Promise(r => requestAnimationFrame(r));
        }
        return { before, after: JSON.parse(m.stats()).wasmMemoryBytes };
      },
      { panes: quad, lines: HISTORY_FILL_LINES },
    );
    result.wasmMemoryBytes = {
      beforeHistories: filled.before,
      fourFullHistories: filled.after,
      linesFed: HISTORY_FILL_LINES,
    };
    await shoot(page, 'terminal-measure-03-full-histories.png');

    const line = (name, m) =>
      `  ${name}: paint p50 ${m.paintMs.p50} ms, p95 ${m.paintMs.p95} ms (worst ${m.paintMs.worst}); frame gap p50 ${m.frameGapMs.p50} ms, p95 ${m.frameGapMs.p95} ms; ${m.frames} frames`;
    console.log(line('1 pane at 1600×960', result.onePane));
    console.log(line('4 panes at 1600×960', result.fourPanes));
    const mib = bytes => `${(bytes / 1024 / 1024).toFixed(1)} MiB`;
    console.log(
      `  wasm memory: ${mib(filled.before)} before, ${mib(filled.after)} with 4 panes of ${HISTORY_FILL_LINES} lines fed each`,
    );
    time('terminal: paint p95, 1 pane at 1600×960 (a measurement)', result.onePane.paintMs.p95, 16);
    time('terminal: paint p95, 4 panes at 1600×960 (a measurement)', result.fourPanes.paintMs.p95, 16);
    time('terminal: frame gap p95, 4 panes at 1600×960 (a measurement)', result.fourPanes.frameGapMs.p95, 34);
    check(
      'terminal measurements: the synthetic full-screen program painted in 1 pane and in 4 at 1600×960; the module’s memory read with 4 full histories (numbers in the report)',
      result.onePane.panes === 1 &&
        result.onePane.frames > 0 &&
        four &&
        result.fourPanes.panes === 4 &&
        result.fourPanes.frames > 0 &&
        filled.after > 0,
      `1 pane ${result.onePane.frames} frames, 4 panes ${result.fourPanes.frames} frames; ${mib(filled.after)}`,
    );
  } finally {
    await page.close();
  }
};
