// The e2e checks of the terminal page, run by scripts/e2e-check.mjs (step `terminal`, `--only=terminal`). The page is
// opened by its address (the Terminal section that holds it comes later): the terminal module starts on its canvas,
// paints the palette's background and says `ready` — the placeholder goes —, and a program's output fed into pane 1
// reads back as text; the page shows no CSP violation and no console error.
//
// The module is reached as the page reached it, without a hook of ours in the build: its JS is a chunk of its own
// (packages/terminal-wasm/lib/host.ts imports it lazily), found as scripts/validate-build.sh finds it — from the page's
// script through the chunks it imports, by its marks (`__wbindgen` with `pane_feed`) — and imported again in the page:
// the same module, already started. (Chrome records no resource timing for an extension's own files.)
// Screenshot: the page ready (terminal-01-ready.png).

/* global document, addEventListener, createImageBitmap, OffscreenCanvas -- page.evaluate callbacks run in the pages */

/** The light fallback palette's background (extension/src/terminal/palette.ts): what the module paints. */
const LIGHT_BACKGROUND = [0xfa, 0xfa, 0xfa];
/** Only against a hang: the module is ~10 MB of wasm and gpui starts the browser's graphics first. */
const READY_TIMEOUT_MS = 60_000;

/** The colour of the middle pixel of a PNG, decoded in a blank page. */
const middlePixel = async (ctx, png) => {
  const page = await ctx.newPage();
  try {
    return await page.evaluate(async b64 => {
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const g = canvas.getContext('2d');
      g.drawImage(bitmap, 0, 0);
      return Array.from(g.getImageData(bitmap.width >> 1, bitmap.height >> 1, 1, 1).data.slice(0, 3));
    }, png.toString('base64'));
  } finally {
    await page.close();
  }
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
  await page.addInitScript(() => {
    globalThis.__cspViolations = [];
    addEventListener('securitypolicyviolation', e =>
      globalThis.__cspViolations.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });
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
    const pixel = await middlePixel(ctx, await page.screenshot());
    check(
      'the module paints the palette’s background',
      pixel.every((channel, index) => Math.abs(channel - LIGHT_BACKGROUND[index]) <= 1),
      `rgb(${pixel.join(', ')})`,
    );

    const result = await page.evaluate(async () => {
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
      const m = await import(glue);
      const encode = text => new TextEncoder().encode(text);
      const open = m.pane_feed(1, encode('\x1b[32mgreen\x1b[0m'), performance.now());
      const text = m.pane_text(1);
      m.pane_feed(1, encode('\x1b[6n'), performance.now());
      const replies = Array.from(m.pane_take_replies(1));
      const refusal = (() => {
        try {
          m.glyph_report('x');
          return null;
        } catch (error) {
          return String(error);
        }
      })();
      return {
        glue: glue.split('/').pop(),
        open,
        text,
        replies,
        modes: m.pane_modes(1),
        state: JSON.parse(m.state()),
        stats: JSON.parse(m.stats()),
        refusal,
        csp: globalThis.__cspViolations,
      };
    });
    report.terminal = result;
    if (result.error) {
      check('the page’s module is found among its scripts', false, result.error);
      return;
    }
    check('the page’s module is found among its scripts', true, result.glue);
    check(
      'pane 1 shows the program’s output: ESC[32mgreenESC[0m reads back as “green”',
      result.text.split('\n')[0] === 'green' && result.open === false,
      JSON.stringify(result.text.split('\n')[0]),
    );
    check(
      'pane 1 answers the program: DSR 6 → ESC[1;6R',
      String.fromCharCode(...result.replies) === '\x1b[1;6R',
      JSON.stringify(String.fromCharCode(...result.replies)),
    );
    check(
      'one tab with pane 1, no mode a program set',
      result.state.tabs.length === 1 && result.state.tabs[0].panes.join() === '1' && result.modes === 0,
      JSON.stringify(result.state),
    );
    check(
      'stats count the frames and name the core',
      result.stats.frames >= 1 &&
        ['ghostty', 'alacritty'].includes(result.stats.core) &&
        result.stats.wasmMemoryBytes > 0,
      JSON.stringify(result.stats),
    );
    check(
      'an export of a later step says which step brings it',
      result.refusal === 'terminal-wasm: glyph_report comes with step 9',
      String(result.refusal),
    );
    check('no CSP violation on the terminal page', result.csp.length === 0, result.csp.join(' | '));
    check('no console error on the terminal page', errors.length === 0, errors.join(' | '));
  } finally {
    await page.close();
  }
};
