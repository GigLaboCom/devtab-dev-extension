// A program's keys (step 12) and the terminal's name (step 9), in the Terminal section of the built extension with the
// scripted companion: run by ./section.mjs in its browser (part «program keys»). The shell stand-in's `keys`
// (scripts/e2e-projects/terminalMethods.mjs) shows each input it gets in hex on the screen, so what a key made, and
// what the terminal answered a program, is read off the pane (its `pane_text`) — the companion's log keeps inputs by
// their length only. A program's output is the companion's (`terminalOutput` commands). The keys are Playwright's
// (Linux's: Ctrl+C is the program's, the copy is Ctrl+Shift+C) and, for a key of another layout, CDP's own key event
// with its `code`: both go past Chrome's own handling of keys, so they say nothing of the keys Chrome keeps for itself
// (first research §5). Then `title vim`: the tab named after the program. Screenshots: terminal-keys-*.png.

/* global chrome, document, requestAnimationFrame -- page.evaluate callbacks run in the pages */

/** Only against a hang: what the page and the companion do in a few turns. */
const STEP_TIMEOUT_MS = 10_000;
const MAC = process.platform === 'darwin';
const ESC = '\x1b';
/** The answer to DA1 (`CSI ? … c`). */
const DA1 = new RegExp(`${ESC}\\[\\?[\\d;]*c`);

const hexOf = text => Buffer.from(text, 'latin1').toString('hex');

export const runKeyChecks = async ({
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
}) => {
  const result = (report.terminalKeys = {});
  await freshMode({ terminal: 'allow' });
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
  const page = await open();
  try {
    const seen = await reach(page, 'allow');
    const ready =
      seen.reached &&
      (await moduleReady(page)) &&
      (await pageFrame(page).evaluate(async () => {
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
    const stateOf = async () => JSON.parse(await pageFrame(page).evaluate(() => globalThis.__term.state()));
    const pane = ready ? (await stateOf()).focusedPane : null;
    const lines = async () =>
      (await pageFrame(page).evaluate(p => globalThis.__term.pane_text(p), pane)).split('\n').map(l => l.trimEnd());
    const prompt = ready && (await until(async () => (await lines()).filter(Boolean).at(-1) === '$'));
    const session = logOf()
      .slice(mark)
      .find(r => r.event === 'terminal-open')?.session;
    check(
      'terminal keys: allow — the pane’s shell (`$ `), its session in log.jsonl',
      prompt && typeof session === 'string',
      JSON.stringify({ ready, session }),
    );
    if (!prompt || !session) return;
    const canvas = frameOf(page).locator('canvas');
    const box = await canvas.boundingBox();
    await canvas.click({ position: { x: Math.round(box.width / 2), y: Math.round(box.height / 2) } });
    await page.keyboard.type('keys');
    await page.keyboard.press('Enter');
    const on = await until(async () => (await lines()).includes('keys: on'));
    check(
      'terminal keys: `keys` — the stand-in shows each input in hex from now on',
      on,
      (await lines()).filter(Boolean).slice(-2).join(' / '),
    );
    if (!on) return;

    /** The inputs shown so far: n → hex. */
    const shown = async () => {
      const found = new Map();
      for (const line of await lines()) {
        const match = /^keys (\d+): ([0-9a-f]*)$/.exec(line);
        if (match) found.set(Number(match[1]), match[2]);
      }
      return found;
    };
    let next = 1;
    /** `act` done, the inputs it made until `enough(hex so far)` holds: their hex, in order. */
    const inputs = async (act, enough = hex => hex.length > 0) => {
      const from = next;
      await act();
      let hex = '';
      await until(async () => {
        const now = await shown();
        hex = '';
        for (let n = from; now.has(n); n++) hex += now.get(n);
        return enough(hex);
      });
      const now = await shown();
      while (now.has(next)) next++;
      return hex;
    };
    // The screen is cleared between keys (the program's own `ESC[2J ESC[H`): the lines stay on it.
    const clear = async () => {
      command({ terminalOutput: { session, text: `${ESC}[2J${ESC}[Hkeys: clear\r\n` } });
      await until(async () => (await lines())[0] === 'keys: clear');
    };
    const cdp = await page.context().newCDPSession(page);

    // ---- the program's keys --------------------------------------------------------------------------------------------
    const keys = {};
    keys.ctrlC = await inputs(() => page.keyboard.press('Control+c'));
    keys.ctrlW = await inputs(() => page.keyboard.press('Control+w'));
    keys.altB = await inputs(() => page.keyboard.press('Alt+b'));
    /** Ctrl and a key of another layout, or the key alone: `key` is what the layout writes, `code` the key's place. */
    const ctrlOf = (key, code, keyCode, modifiers = 2) =>
      inputs(async () => {
        for (const type of ['keyDown', 'keyUp'])
          await cdp.send('Input.dispatchKeyEvent', {
            type,
            modifiers,
            key,
            code,
            windowsVirtualKeyCode: keyCode,
            nativeVirtualKeyCode: keyCode,
          });
      });
    // Ctrl and the key where A is, on a Russian layout: the key's own character is ф, its code KeyA.
    keys.ctrlCyrillic = await ctrlOf('ф', 'KeyA', 65);
    // The German Z stands where a US layout has Y, the Dvorak C where it has I.
    keys.ctrlGermanZ = await ctrlOf('z', 'KeyY', 90);
    keys.ctrlDvorakC = await ctrlOf('c', 'KeyI', 67);
    // A Hebrew layout writes signs where Q and W are: once a letter of it was typed they are those keys. After a Latin
    // letter a sign is itself: the Dvorak / stands where a US layout has [, which is Escape with Ctrl.
    keys.hebrew = [await ctrlOf('ש', 'KeyA', 65, 0), await ctrlOf('/', 'KeyQ', 81), await ctrlOf("'", 'KeyW', 87)].join(
      ' ',
    );
    keys.dvorak = [await ctrlOf('a', 'KeyA', 65, 0), await ctrlOf('/', 'BracketLeft', 191)].join(' ');
    keys.shiftEnter = await inputs(() => page.keyboard.press('Shift+Enter'));
    await clear();

    // A sign that needs Shift on the layout is met with it: the French «/» (the help), the German «=» (bigger text). The
    // German «-» makes it smaller again and is not the help of its place; the French «!» there is, for it does nothing
    // else. On a Mac the key comes with ⌘ as it is without Shift, so the sign is known once it was typed.
    const [MOD, SHIFT] = [MAC ? 4 : 2, 8];
    const sheet = frameOf(page).locator('[role="dialog"][data-terminal-help]');
    const pressKey = async (key, code, keyCode, modifiers) => {
      for (const type of ['rawKeyDown', 'keyUp'])
        await cdp.send('Input.dispatchKeyEvent', { type, modifiers, key, code, windowsVirtualKeyCode: keyCode });
      await sleep(300);
    };
    /** The sign typed, then pressed with the command modifier: `alone` is what its key writes without Shift. */
    const withShift = async (sign, alone, code, keyCode) => {
      const typed = await ctrlOf(sign, code, keyCode, SHIFT);
      await pressKey(MAC ? alone : sign, code, keyCode, MOD | SHIFT);
      return typed;
    };
    const helped = async () => {
      const open = await until(() => sheet.isVisible(), 2_000);
      if (open) await page.keyboard.press('Escape');
      return open && (await until(async () => !(await sheet.isVisible())));
    };
    /** The text's size as it is kept, null for the usual one: one step of it does not always show in the grid. */
    const sizeKept = async () => {
      await sleep(500);
      const kept = await page.evaluate(() => chrome.storage.local.get('terminalSettings'));
      return kept.terminalSettings?.fontSize ?? null;
    };
    const signs = { typed: [], size: [await sizeKept()] };
    signs.typed.push(await withShift('/', ':', 'Period', 190));
    signs.french = [await helped()];
    await pressKey('!', 'Slash', 191, MOD);
    signs.french.push(await helped());
    signs.typed.push(await withShift('=', '0', 'Digit0', 48));
    signs.size.push(await sizeKept());
    await pressKey('-', 'Slash', 189, MOD);
    signs.german = await helped();
    signs.size.push(await sizeKept());
    signs.typed.push(await inputs(() => page.keyboard.type('k')));
    result.signs = signs;
    check(
      'terminal keys: signs that need Shift — ⌘ / Ctrl and Shift with the French key of «/» opens the help, so does ⌘ / Ctrl with the «!» in its place; with the German key of «=» the text is bigger, with its «-» smaller again and never the help; the program got only what was typed',
      signs.french.join() === 'true,true' &&
        !signs.german &&
        JSON.stringify(signs.size) === '[null,14,null]' &&
        signs.typed.join() === '2f,3d,6b',
      JSON.stringify(signs),
    );
    await clear();
    // A program that asks for the kitty keyboard protocol (`CSI > 1 u`: the keys' codes told apart), then Shift+Enter.
    command({ terminalOutput: { session, text: `${ESC}[>1ukeys: kitty\r\n` } });
    const kitty = await until(async () => (await lines()).includes('keys: kitty'));
    keys.kittyShiftEnter = await inputs(() => page.keyboard.press('Shift+Enter'));
    command({ terminalOutput: { session, text: `${ESC}[<1u` } });
    result.keys = keys;
    await shoot(page, 'terminal-keys-01-inputs.png');
    check(
      'terminal keys: Ctrl+C — 0x03; Ctrl+W — 0x17; Alt+B — ESC b; Ctrl+Ф (the key KeyA of a Russian layout) — 0x01; Ctrl+Z of a German layout (KeyY) — 0x1a; Ctrl+C of Dvorak (KeyI) — 0x03; after a Hebrew letter Ctrl with the signs in the places of Q and W — 0x11, 0x17; after a Latin one Ctrl+/ of Dvorak (BracketLeft) — 0x1f; Shift+Enter — ESC CR (the program’s input, shown by the stand-in)',
      keys.ctrlC === '03' &&
        keys.ctrlW === '17' &&
        keys.altB === hexOf(`${ESC}b`) &&
        keys.ctrlCyrillic === '01' &&
        keys.ctrlGermanZ === '1a' &&
        keys.ctrlDvorakC === '03' &&
        keys.hebrew === 'd7a9 11 17' &&
        keys.dvorak === '61 1f' &&
        keys.shiftEnter === hexOf(`${ESC}\r`),
      JSON.stringify(keys),
    );
    check(
      'terminal keys: after the program’s `ESC[>1u` (kitty keyboard) — Shift+Enter is `CSI 13;2u`',
      kitty && keys.kittyShiftEnter === hexOf(`${ESC}[13;2u`),
      JSON.stringify({ kitty, shiftEnter: keys.kittyShiftEnter }),
    );

    // ---- the terminal's name: XTVERSION before DA1, XTGETTCAP TN --------------------------------------------------------
    await clear();
    const named = await inputs(
      () => command({ terminalOutput: { session, text: `${ESC}[>0q${ESC}[c` } }),
      hex => {
        const text = Buffer.from(hex, 'hex').toString('latin1');
        return text.includes(`${ESC}P>|`) && DA1.test(text);
      },
    );
    const nameText = Buffer.from(named, 'hex').toString('latin1');
    const version = nameText.indexOf(`${ESC}P>|`);
    const da1 = nameText.search(DA1);
    result.name = { replies: JSON.stringify(nameText) };
    check(
      'terminal keys: `ESC[>0q ESC[c` in one write — the reply `DCS >| DevTab.Dev …` reaches the program before the DA1 reply',
      version >= 0 && da1 > version && nameText.slice(version + 4).startsWith('DevTab.Dev'),
      result.name.replies,
    );
    await clear();
    const cap = await inputs(
      () => command({ terminalOutput: { session, text: `${ESC}P+q544e${ESC}\\` } }),
      hex => Buffer.from(hex, 'hex').toString('latin1').includes(`${ESC}\\`),
    );
    const capText = Buffer.from(cap, 'hex').toString('latin1');
    result.name.tn = JSON.stringify(capText);
    // The reply's name and value are hex, in either case (xterm writes capitals).
    const tn = new RegExp(`${ESC}P1\\+r544e=([0-9a-f]+)${ESC}\\\\`, 'i').exec(capText);
    check(
      'terminal keys: XTGETTCAP `TN` (`DCS + q 544e ST`) — `xterm-256color`',
      tn !== null && Buffer.from(tn[1], 'hex').toString('latin1') === 'xterm-256color',
      result.name.tn,
    );

    // ---- back to the shell; `title vim` names the tab ------------------------------------------------------------------
    await page.keyboard.press('q');
    const back = await until(async () => (await lines()).filter(Boolean).at(-1) === '$');
    await page.keyboard.type('title vim');
    await page.keyboard.press('Enter');
    const titled = await until(async () => {
      const now = await stateOf();
      return now.tabs[now.activeTab]?.title === 'vim';
    });
    await pageFrame(page).evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    await shoot(page, 'terminal-keys-02-title-vim.png');
    const now = await stateOf();
    check(
      'terminal keys: `title vim` — the tab’s title is `vim` (the program’s OSC 0)',
      back && titled,
      JSON.stringify(now.tabs.map(t => t.title)),
    );
  } finally {
    await page.close();
  }
};
