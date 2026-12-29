// The keys on another keyboard layout (packages/ui/src/lib/keys.ts, extension/src/viewer/keyNames.ts), in the built
// extension taken for one on Windows, whatever the check runs on: there Ctrl with a Russian layout's key comes as the
// Russian letter, and the editor's module knows only Latin ones. In a scratch, on each layout below: Select all, Copy,
// Cut, Undo, Find, Replace and Save, the browser's own paste, the letters themselves typed as they are, and the key in
// the place of the US ], where the sign written says what the key is only on a layout with Latin letters. Then what a
// layout has no key for: Ctrl with the key in the place of the US \ collapses the sidebar whatever it writes, for no other
// chord is on it; and a sign that needs Shift (`withShift`) is met with Shift — Ctrl+. recorded for Settings. The rule names
// no layout; these are examples of its two sides — letters that moved, signs that moved, a layout without Latin letters
// that writes ASCII signs in the letters' and the brackets' places. They come one after another in one page, as when a
// person switches the layout. What a key did is read from the module, the test browser's clipboard and the storage, never from
// a picture: the caret blinks. Run by scripts/e2e-keys.mjs (step `project-keys`).
//
// A key is given to the page as its layout writes it (CDP, `key` beside `code`): no layout of the machine is switched.

/* global chrome, document, location -- page.evaluate callbacks run in the pages */

import { clipboardOf, editorText } from './e2e-editor-strip.mjs';

const WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36';
/**
 * What the layout writes on the keys pressed here, by the Latin letter of the shortcut: `[key, code]`; `bracket` is the
 * key in the place of the US ], which moves the lines in (Ctrl+]) when it means that key: `movesIn`; `backslash` the one in
 * the place of the US \; `withShift` the key that writes «.» with Shift, where that is how it is written.
 */
export const LAYOUTS = {
  Russian: {
    a: ['ф', 'KeyA'],
    c: ['с', 'KeyC'],
    x: ['ч', 'KeyX'],
    z: ['я', 'KeyZ'],
    f: ['а', 'KeyF'],
    h: ['р', 'KeyH'],
    s: ['ы', 'KeyS'],
    v: ['м', 'KeyV'],
    bracket: ['ъ', 'BracketRight'],
    backslash: ['\\', 'Backslash'],
    movesIn: true,
  },
  German: {
    a: ['a', 'KeyA'],
    c: ['c', 'KeyC'],
    x: ['x', 'KeyX'],
    z: ['z', 'KeyY'],
    f: ['f', 'KeyF'],
    h: ['h', 'KeyH'],
    s: ['s', 'KeyS'],
    v: ['v', 'KeyV'],
    bracket: ['+', 'BracketRight'],
    backslash: ['#', 'Backslash'],
    movesIn: false,
  },
  // The brackets are mirrored: «[» in the place of the ].
  Hebrew: {
    a: ['ש', 'KeyA'],
    c: ['ב', 'KeyC'],
    x: ['ס', 'KeyX'],
    z: ['ז', 'KeyZ'],
    f: ['כ', 'KeyF'],
    h: ['י', 'KeyH'],
    s: ['ד', 'KeyS'],
    v: ['ה', 'KeyV'],
    bracket: ['[', 'BracketRight'],
    backslash: ['\\', 'Backslash'],
    movesIn: true,
  },
  French: {
    a: ['a', 'KeyQ'],
    c: ['c', 'KeyC'],
    x: ['x', 'KeyX'],
    z: ['z', 'KeyW'],
    f: ['f', 'KeyF'],
    h: ['h', 'KeyH'],
    s: ['s', 'KeyS'],
    v: ['v', 'KeyV'],
    bracket: ['$', 'BracketRight'],
    backslash: ['*', 'Backslash'],
    withShift: ['.', 'Comma'],
    movesIn: false,
  },
  Spanish: {
    a: ['a', 'KeyA'],
    c: ['c', 'KeyC'],
    x: ['x', 'KeyX'],
    z: ['z', 'KeyZ'],
    f: ['f', 'KeyF'],
    h: ['h', 'KeyH'],
    s: ['s', 'KeyS'],
    v: ['v', 'KeyV'],
    // Its ] is on this key too, with AltGr; the key alone is the +.
    bracket: ['+', 'BracketRight'],
    backslash: ['ç', 'Backslash'],
    movesIn: false,
  },
};
/** `keyCode` of the signs' keys. */
export const KEY_CODES = { BracketRight: 221, Backslash: 220, Comma: 188 };
const FRAME = 'iframe.kit-projects-frame';
const TEXT = 'alpha beta';

/**
 * The editor's keys on `layout`, in an editor that holds TEXT and has the keyboard. The browser is the caller's:
 * `press(letter)` is Ctrl with the key of that letter, `type(words)` types Latin words and `typeKey(letter)` the
 * layout's own; `latin(letter)` is Ctrl with a Latin key — how the check itself selects and copies. `shell()` says of
 * the page around whether the sidebar is collapsed and its address.
 */
export const layoutKeys = async ({
  press,
  latin,
  type,
  typeKey,
  tab,
  escape,
  focus,
  text,
  clipboard,
  saved,
  shell,
  withShift = false,
  sleep,
}) => {
  const seen = {};
  /** What the field with the keyboard holds: it is drawn on the canvas, so it is selected and copied. */
  const field = async () => {
    await clipboard.write('nothing yet');
    await latin('a');
    await latin('c');
    return clipboard.read();
  };
  await focus();
  await clipboard.write('nothing yet');
  await press('a');
  await press('c');
  seen.copied = await clipboard.read();
  await clipboard.write('nothing yet');
  await press('a');
  await press('x');
  seen.cut = [await clipboard.read(), await text()];
  await press('z');
  seen.undone = await text();

  // Find, then Replace: words typed next go into the bar's fields, and the text stays.
  await focus();
  await press('f');
  await type('beta');
  seen.find = await field();
  await escape();
  await focus();
  await press('h');
  await type('alpha');
  const search = await field();
  await tab();
  await type('omega');
  seen.replace = [search, await field()];
  await escape();
  seen.kept = await text();
  // The check's own Latin keys came in between; Ctrl with a letter of the layout says again which it is.
  await focus();
  await press('a');
  await press('bracket');
  seen.bracket = await text();

  // The browser's own paste over all the text, then a letter of the layout, typed.
  await focus();
  await press('a');
  await clipboard.write('pasted ');
  await press('v');
  await typeKey('h');
  seen.pasted = await text();

  // Save at once; a scratch saves by itself only a second after the typing.
  seen.waits = await saved(400);
  await press('s');
  seen.saved = await saved(400);
  await sleep(100);

  // The commands of the page around, from the editor: the sidebar collapsed and back; Settings by a sign with Shift.
  const sidebar = [(await shell()).collapsed];
  for (let i = 0; i < 2; i++) {
    await press('backslash');
    await sleep(300);
    sidebar.push((await shell()).collapsed);
  }
  seen.sidebar = sidebar;
  seen.kept2 = (await text()) === seen.pasted;
  if (withShift) {
    await press('withShift');
    await sleep(500);
    seen.shifted = (await shell()).hash;
  }
  return seen;
};

/** The shortcut the check records for `withShift`, as a US layout writes it: Ctrl+. opens Settings. */
export const RECORDED = {
  keyShortcuts: {
    version: 3,
    keys: { 'open:settings': { key: '.', code: 'Period', mod: true, shift: false } },
    after: {},
  },
};

/** What `layoutKeys` must see on `layout`. */
export const layoutKeysRight = (seen, { h: [letter], movesIn, withShift }) =>
  seen.copied === TEXT &&
  seen.cut.join('|') === `${TEXT}|` &&
  seen.undone === TEXT &&
  seen.find === 'beta' &&
  seen.replace.join('|') === 'alpha|omega' &&
  seen.kept === TEXT &&
  (movesIn ? /^\s+alpha beta$/.test(seen.bracket) : seen.bracket === TEXT) &&
  seen.pasted === `pasted ${letter}` &&
  !seen.waits &&
  seen.saved &&
  seen.sidebar.join() === 'false,true,false' &&
  seen.kept2 &&
  (!withShift || /^#\/settings/.test(seen.shifted));

export const runLayoutChecks = async ({ ctx, base, check, report, sleep, watch }) => {
  const page = watch(await ctx.newPage());
  await page.addInitScript(agent => {
    Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'Win32' });
    Object.defineProperty(Navigator.prototype, 'userAgent', { get: () => agent });
  }, WINDOWS);
  await page.setViewportSize({ width: 1280, height: 800 });
  const cdp = await ctx.newCDPSession(page);
  const clipboard = clipboardOf(page, base.slice(0, base.indexOf('/src/')));
  await clipboard.grant();
  const settle = () => sleep(300);
  const send = (type, [key, code], more = {}) =>
    cdp.send('Input.dispatchKeyEvent', {
      type,
      key,
      code,
      windowsVirtualKeyCode: KEY_CODES[code] ?? key.toUpperCase().charCodeAt(0),
      ...more,
    });
  const CTRL = ['Control', 'ControlLeft'];
  /** Ctrl held over the key; `paste` is the browser's command, done unless the page cancels the key. */
  const withCtrl = async (key, shift = false) => {
    const ctrl = { windowsVirtualKeyCode: 17 };
    const modifiers = shift ? 2 | 8 : 2;
    await send('rawKeyDown', CTRL, { ...ctrl, modifiers: 2 });
    await send('rawKeyDown', key, { modifiers, ...(key[1] === 'KeyV' && { commands: ['paste'] }) });
    await send('keyUp', key, { modifiers });
    await send('keyUp', CTRL, ctrl);
    await settle();
  };

  await page.goto(`${base}#/projects`);
  await page.evaluate(stored => chrome.storage.local.set(stored), RECORDED);
  report.layouts = {};
  for (const [name, layout] of Object.entries(LAYOUTS)) {
    await page.goto(`${base}#/projects`);
    await page.getByRole('button', { name: 'New scratch…' }).first().click();
    const popup = page.getByRole('dialog', { name: 'New scratch file' });
    await popup.getByRole('combobox', { name: 'Filter languages' }).fill('plain');
    const before = page.url();
    await page.keyboard.press('Enter');
    await page.waitForURL(url => url.href !== before && url.hash.startsWith('#/projects/scratches/'));
    const frame = page.locator(FRAME);
    await frame.and(page.locator('[data-ready]')).waitFor({ timeout: 45_000 });
    await sleep(500);
    const id = page.url().split('/').at(-1);
    const focus = async () => {
      const box = await frame.boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await settle();
    };
    const text = () => editorText(page, FRAME);
    await focus();
    await page.keyboard.type(TEXT);
    await settle();
    const seen = await layoutKeys({
      press: letter => withCtrl(layout[letter], letter === 'withShift'),
      latin: letter => withCtrl([letter, `Key${letter.toUpperCase()}`]),
      type: async words => {
        await page.keyboard.type(words);
        await settle();
      },
      typeKey: async letter => {
        await send('keyDown', layout[letter], { text: layout[letter][0] });
        await send('keyUp', layout[letter]);
        await sleep(100);
      },
      tab: () => page.keyboard.press('Tab'),
      escape: async () => {
        await page.keyboard.press('Escape');
        await settle();
      },
      focus,
      text,
      clipboard,
      saved: async ms => {
        await sleep(ms);
        const held = await page.evaluate(async key => (await chrome.storage.local.get(key))[key], `scratch:${id}`);
        return held === (await text());
      },
      shell: () =>
        page.evaluate(() => ({
          collapsed: document.querySelector('.kit-sidebar-toggle')?.getAttribute('aria-expanded') === 'false',
          hash: location.hash,
        })),
      withShift: layout.withShift !== undefined,
      sleep,
    });
    report.layouts[name] = seen;
    check(
      `project keys: a ${name} layout on Windows — Ctrl with the keys of A, C, X, Z, F, H and S selects all, copies, cuts, undoes, finds, replaces and saves; Ctrl+V is the browser’s paste, a letter alone is typed; Ctrl with the key in the place of ] ${layout.movesIn ? 'moves the line in' : 'is the sign on it, no ]'}; the one in the place of \\ collapses the sidebar and expands it${layout.withShift ? '; Ctrl+., recorded for Settings, is met with the Shift the «.» needs' : ''}`,
      layoutKeysRight(seen, layout),
      JSON.stringify(seen),
    );
  }
  await page.evaluate(key => chrome.storage.local.remove(key), Object.keys(RECORDED)[0]);
  await page.close();
};
