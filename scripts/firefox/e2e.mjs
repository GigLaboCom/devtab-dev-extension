// The Firefox build in a real Firefox (`pnpm build:firefox && pnpm test:e2e:firefox`): the new tab, the toolbar popup,
// the tools with their results, «Compare code» on the wasm editor, scratch files before and after a restart of the
// browser, the editor's keys on five keyboard layouts as on Windows, a part that asks for a permission, Settings, Projects and Terminal on a computer without the companion, the
// page after removal, a browser that gives the editor no graphics, and not one error in the browser's console from the
// extension. The profile and the home folder are new ones under .state/ and the network is closed
// (scripts/firefox/marionette.mjs). Screenshots go beside the report.
//
//   node scripts/firefox/e2e.mjs [--dist <folder>] [--binary <firefox>] [--shots <folder>] [--windowed] [--webgpu]
//
// The Firefox: --binary, FIREFOX_BINARY, or the one scripts/firefox/setup.sh puts under .state/firefox/.

/* global KeyboardEvent, Services, gBrowser, AboutNewTab, AddonManager, CustomizableUI, WebExtensionPolicy, PlacesUtils, PopupNotifications, BrowserCommands, Ci, Cc, ChromeUtils, OffscreenCanvas, document, window, location, chrome, addEventListener, removeEventListener, HTMLTextAreaElement, HTMLInputElement, InputEvent -- functions given to page() and browser() run there */

import { KEY_CODES, LAYOUTS, layoutKeys, layoutKeysRight, RECORDED } from '../e2e-layouts.mjs';
import { Firefox, sleep } from './marionette.mjs';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const argument = name => {
  const at = process.argv.indexOf(`--${name}`);
  return at < 0 ? undefined : process.argv[at + 1];
};
const flag = name => process.argv.includes(`--${name}`);

const found = () => {
  const dir = join(root, '.state/firefox');
  if (!existsSync(dir)) return undefined;
  return readdirSync(dir)
    .filter(name => name.startsWith('app-'))
    .sort((a, b) => b.localeCompare(a, 'en', { numeric: true }))
    .flatMap(name => [join(dir, name, 'Firefox.app/Contents/MacOS/firefox'), join(dir, name, 'firefox/firefox')])
    .find(existsSync);
};
const binary = argument('binary') ?? process.env.FIREFOX_BINARY ?? found();
if (!binary) {
  console.error('No Firefox: run scripts/firefox/setup.sh, or give --binary');
  process.exit(2);
}
const dist = resolve(argument('dist') ?? join(root, 'dist-firefox'));
const shots = resolve(argument('shots') ?? join(root, '.state/firefox/shots'));
rmSync(shots, { recursive: true, force: true });
mkdirSync(shots, { recursive: true });

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail === '' ? '' : ` — ${detail}`}`);
};
/** A step that throws is one failed check; the steps after it still run. */
const step = async (name, run) => {
  try {
    await run();
  } catch (error) {
    check(
      name,
      false,
      String(error.message ?? error)
        .split('\n')
        .slice(0, 3)
        .join(' | '),
    );
  }
};

const start = (profile, prefs = {}) =>
  Firefox.start({
    binary,
    state: join(root, '.state/firefox/profiles'),
    ...(profile && { profile }),
    headless: !flag('windowed'),
    prefs: {
      // A temporary add-on is gone with the browser; what it stored and its address stay for the second start.
      'extensions.webextensions.keepStorageOnUninstall': true,
      'extensions.webextensions.keepUuidOnUninstall': true,
      ...(flag('webgpu') && {
        'dom.webgpu.enabled': true,
        'gfx.webgpu.ignore-blocklist': true,
        'dom.webgpu.allow-in-parent': true,
      }),
      ...prefs,
    },
  });

let firefox = await start();
let extension = await firefox.install(dist);
const version = await firefox.browser(() => `${Services.appinfo.version} (${Services.appinfo.OS})`);
console.log(`Firefox ${version}, ${extension.id}`);
const app = (hash = '') => `${extension.origin}/src/app/index.html${hash}`;
const shot = name => firefox.screenshot(join(shots, `${name}.png`));

/**
 * What Firefox says of itself when a page of an extension goes away with listeners still on: its own module tells it of
 * a page already closed (ESR 153). Nothing of ours is called or lost; counted apart and said in the report.
 */
const FIREFOX_OWN = /^sendRemoveListener on closed conduit /;

/** What the console holds from the extension: script errors, and what its own code logged as an error. */
const consoleErrors = async () => {
  const held = await firefox.browser(host => {
    const scripts = Services.console
      .getMessageArray()
      .filter(m => m instanceof Ci.nsIScriptError)
      .filter(m => `${m.sourceName} ${m.errorMessage}`.includes(host) || /extension@/.test(m.errorMessage))
      .map(m => ({
        kind: m.flags & Ci.nsIScriptError.warningFlag ? 'warning' : 'error',
        text: m.errorMessage,
        at: `${m.sourceName}:${m.lineNumber}`,
      }));
    const logged = Cc['@mozilla.org/consoleAPI-storage;1']
      .getService(Ci.nsIConsoleAPIStorage)
      .getEvents()
      .filter(e => `${e.filename}`.includes(host) && ['error', 'assert'].includes(e.level))
      .map(e => ({ kind: 'error', text: e.arguments.map(String).join(' '), at: `${e.filename}:${e.lineNumber}` }));
    return [...scripts, ...logged];
  }, new URL(extension.origin).host);
  return held.map(e => (FIREFOX_OWN.test(e.text) && e.at.startsWith('resource://gre/') ? { ...e, kind: 'own' } : e));
};

const text = selector => firefox.page(s => document.querySelector(s)?.innerText ?? '', selector);
const waitText = (what, wanted, selector = 'main, body') =>
  firefox.until(what, (s, w) => (document.querySelector(s)?.innerText ?? '').includes(w), selector, wanted);
/** Presses the button with these words, as a person's click does; `last` of several, else the first. */
const press = async (words, within = 'body', { last = false } = {}) => {
  const selector = await firefox.until(
    `the button «${words}»`,
    (w, inside, end) => {
      const wanted = [...document.querySelectorAll(`${inside} button, ${inside} a, ${inside} [role="menuitem"]`)]
        .filter(
          el => el.getClientRects().length > 0 && !el.disabled && (el.innerText.trim() === w || el.ariaLabel === w),
        )
        .at(end ? -1 : 0);
      if (!wanted) return null;
      wanted.setAttribute('data-e2e-press', '');
      return '[data-e2e-press]';
    },
    words,
    within,
    last,
  );
  await firefox.click(selector);
  await firefox.page(() => document.querySelector('[data-e2e-press]')?.removeAttribute('data-e2e-press'));
};
/** Answers Firefox's question about a permission with «Allow»; gives its words, or null when none came. */
const answerPrompt = () =>
  firefox.browser(async () => {
    for (let i = 0; i < 100; i++) {
      const popup = PopupNotifications.panel.querySelector('popupnotification');
      if (PopupNotifications.isPanelOpen && popup) {
        const words = popup.textContent.replace(/\s+/g, ' ').trim() || popup.getAttribute('label');
        popup.button.click();
        return words;
      }
      await new Promise(done => setTimeout(done, 100));
    }
    return null;
  });
/** Closes the introduction a section opens over itself at the first visit. */
const skipIntroduction = async () => {
  await firefox.until('the introduction', () => document.querySelector('[role="dialog"]') !== null);
  await press('Skip', '[role="dialog"]');
  await firefox.until('the introduction closed', () => document.querySelector('[role="dialog"]') === null);
};
/** Puts a text into a field at once, as a paste does. */
const fill = (selector, value) =>
  firefox.page(
    (s, v) => {
      const el = document.querySelector(s);
      if (!el) throw new Error(`no ${s}`);
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
      Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(el, v);
      el.dispatchEvent(new InputEvent('input', { bubbles: true, data: v, inputType: 'insertFromPaste' }));
    },
    selector,
    value,
  );
const saysSoon = (what, pattern) =>
  firefox.until(
    what,
    p =>
      new RegExp(p, 's').test(
        [
          document.querySelector('main')?.innerText ?? '',
          ...[...document.querySelectorAll('main textarea, main input')].map(el => el.value),
        ].join('\n'),
      ),
    pattern,
  );

// ---- the new tab -----------------------------------------------------------------------------------------------------
await step('new tab', async () => {
  const override = await firefox.browser(() => AboutNewTab.newTabURL);
  check(
    'the New Tab page is the extension’s',
    override.startsWith(extension.origin),
    override.replace(extension.origin, ''),
  );
  const before = new Set(await firefox.handles());
  await firefox.browser(() => void BrowserCommands.openTab());
  let opened;
  for (let i = 0; i < 100 && !opened; i++) {
    opened = (await firefox.handles()).find(handle => !before.has(handle));
    if (!opened) await sleep(100);
  }
  await firefox.use(opened);
  await firefox.until('the start page', () => document.querySelectorAll('main a, main button').length > 5);
  await sleep(500);
  check('⌘T opens the start page', (await firefox.page(() => location.pathname)) === '/src/app/index.html');
  await shot('01-new-tab');
  const drawn = await firefox.page(() => {
    const field = document.querySelector('main input');
    return { field: field?.placeholder ?? null, links: document.querySelectorAll('main a[href^="#/tools/"]').length };
  });
  check('it has the field and the tools', drawn.field !== null && drawn.links > 3, JSON.stringify(drawn));
});

// ---- the toolbar popup -----------------------------------------------------------------------------------------------
await step('popup', async () => {
  const size = await firefox.browser(async id => {
    const { ExtensionParent } = ChromeUtils.importESModule('resource://gre/modules/ExtensionParent.sys.mjs');
    const action = ExtensionParent.apiManager.global.browserActionFor(WebExtensionPolicy.getByID(id).extension);
    // Pinned, as a person pins it: Firefox puts a new button into the panel of extensions. Its note about the changed
    // New Tab page is closed first: one panel at a time.
    CustomizableUI.addWidgetToArea(action.id, CustomizableUI.AREA_NAVBAR);
    for (const panel of document.querySelectorAll('panel')) if (panel.state === 'open') panel.hidePopup();
    await new Promise(done => setTimeout(done, 500));
    await action.openPopup(window, true);
    for (let i = 0; i < 100; i++) {
      const popup = document.querySelector('.webextension-popup-browser');
      const box = popup?.getBoundingClientRect();
      if (box?.height > 60 && popup.browsingContext?.currentWindowGlobal?.documentURI?.spec.includes('popup')) {
        await new Promise(done => setTimeout(done, 600));
        const at = popup.getBoundingClientRect();
        const bitmap = await popup.browsingContext.currentWindowGlobal.drawSnapshot(null, 2, 'white');
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        canvas.getContext('2d').drawImage(bitmap, 0, 0);
        const bytes = new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer());
        let binary = '';
        for (const byte of bytes) binary += String.fromCharCode(byte);
        return { width: Math.round(at.width), height: Math.round(at.height), png: btoa(binary) };
      }
      await new Promise(done => setTimeout(done, 100));
    }
    return null;
  }, extension.id);
  if (size) writeFileSync(join(shots, '02-popup.png'), Buffer.from(size.png, 'base64'));
  check('the toolbar button opens the menu', size !== null, size ? `${size.width}×${size.height}` : 'no popup');
  await firefox.browser(() => document.querySelector('.webextension-popup-browser')?.closest('panel')?.hidePopup());
  await firefox.newTab(`${extension.origin}/src/popup/index.html`);
  await firefox.until('the menu’s items', () => document.body.innerText.length > 20);
  const items = (await text('body'))
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean);
  check('the menu lists its places', items.length > 4, items.join(' · ').slice(0, 200));
});

// ---- the tools -------------------------------------------------------------------------------------------------------
// The sample token of jwt.io, signed with its published test secret.
const TOKEN =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'; // gitleaks:allow
/** A text in, a result out: real inputs with answers known beforehand. */
const TOOLS = [
  ['hash', 'textarea', 'abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
  ['base64', 'textarea', 'hello', 'aGVsbG8='],
  ['json', 'textarea', '{"b":1,"a":[true,null]}', '"b": 1'],
  ['jwt', 'textarea', TOKEN, 'John Doe'],
  ['regexp', null, null, null],
  ['yaml-json', 'textarea', 'a: 1\nb:\n  - x', '"a": 1'],
  ['sql-format', 'textarea', 'select a,b from t where x=1', 'FROM'],
  ['unix-time', 'input', '1516239022', '2018'],
  ['subnet', 'input', '10.0.0.0/24', '10.0.0.255'],
  ['color', 'input', '#ff8800', '255'],
];
const ids = readdirSync(join(root, 'packages/tools/ui'), { withFileTypes: true })
  .filter(
    e =>
      e.isDirectory() &&
      !['shared', 'host'].includes(e.name) &&
      existsSync(join(root, 'packages/tools/ui', e.name, 'src')),
  )
  .map(e => e.name);
await firefox.newTab(app('#/tools'));
for (const [id, selector, value, answer] of TOOLS.filter(t => t[1]))
  await step(`tool ${id}`, async () => {
    await firefox.goto(app(`#/tools/${id}`));
    await firefox.until(
      `the page of ${id}`,
      s => document.querySelector(`main ${s}:not([readonly])`) !== null,
      selector,
    );
    await fill(`main ${selector}:not([readonly])`, value);
    await saysSoon(`the result of ${id}`, answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    check(`${id}: ${JSON.stringify(value.slice(0, 24))} → ${answer.slice(0, 24)}`, true);
    if (['hash', 'jwt'].includes(id)) await shot(`03-tool-${id}`);
  });
await step('tool uuid', async () => {
  await firefox.goto(app('#/tools/uuid'));
  await press('Generate', 'main');
  await saysSoon('a uuid', '[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}');
  check('uuid: Generate gives one', true);
});
await step('tool keys', async () => {
  await firefox.goto(app('#/tools/keys'));
  await press('Generate', 'main', { last: true });
  await saysSoon('a key pair', 'SHA256:[A-Za-z0-9+/]{43}');
  check('keys: Generate gives a key pair (Web Crypto)', true);
});
await step('every tool opens', async () => {
  const wrong = [];
  for (const id of ids) {
    await firefox.goto(app(`#/tools/${id}`));
    const title = await firefox
      .until(`the page of ${id}`, () => {
        const main = document.querySelector('main');
        const ready =
          main?.querySelector('textarea, input, button, canvas, iframe') && main.innerText.trim().length > 20;
        return ready ? (document.querySelector('h1')?.innerText ?? document.title) : null;
      })
      .catch(() => null);
    const failed = await firefox.page(() => /could not be loaded|failed to load/i.test(document.body.innerText));
    if (!title || failed) wrong.push(id);
  }
  check(`each of the ${ids.length} tools opens`, wrong.length === 0 && ids.length > 40, wrong.join(', '));
});

// ---- Compare code ----------------------------------------------------------------------------------------------------
/** The text a side of the editor holds, asked as the page asks it. */
const editorText = (frame, side) =>
  firefox.page(
    (selector, which) =>
      new Promise((done, failed) => {
        const el = document.querySelector(selector);
        const id = 900_000 + Math.floor(Math.random() * 1000);
        const on = event => {
          if (event.source !== el.contentWindow || event.data?.type !== 'viewer/text' || event.data.id !== id) return;
          removeEventListener('message', on);
          done(event.data.text);
        };
        addEventListener('message', on);
        el.contentWindow.postMessage({ type: 'viewer/read', id, side: which }, location.origin);
        setTimeout(() => failed(new Error('the editor did not answer')), 20_000);
      }),
    frame,
    side,
  );
const editorDraws = frame =>
  firefox.page(selector => {
    const canvas = document.querySelector(selector)?.contentDocument?.querySelector('canvas');
    if (!canvas) return null;
    const context = canvas.getContext('webgpu') ? 'webgpu' : canvas.getContext('webgl2') ? 'webgl2' : null;
    return { context, width: canvas.width, height: canvas.height };
  }, frame);
await step('compare', async () => {
  const frame = 'iframe.kit-compare-frame';
  await firefox.goto(app('#/compare'));
  await firefox.until(
    'the editor',
    s =>
      document.querySelector(s)?.contentDocument?.querySelector('canvas') !== null &&
      document.querySelector('[data-viewer-state="ready"]') !== null,
    frame,
  );
  await firefox.until('a comparison shown', () => Number(document.querySelector('[data-shown]')?.dataset.shown) > 0);
  await sleep(1500);
  const draws = await editorDraws(frame);
  check('Compare: the wasm editor draws', draws?.context !== null && draws?.width > 300, JSON.stringify(draws));
  const [old, now] = [await editorText(frame, 'old'), await editorText(frame, 'new')];
  check(
    'Compare: both sides hold their texts',
    old.length > 0 && now.length > 0 && old !== now,
    `${old.length} and ${now.length} characters`,
  );
  await shot('04-compare');
  // A list opened by a press keeps the keyboard (src/firefox/cancelledPress.ts): the arrows walk it, Enter chooses.
  const language = () => document.querySelector('#compare-language').innerText.trim();
  const before = await firefox.page(language);
  await firefox.click('#compare-language');
  await firefox.until('the list of languages', () => document.querySelector('[role="listbox"]') !== null);
  await sleep(300);
  await firefox.keys('ArrowDown');
  await firefox.keys('Enter');
  await firefox.until('the list closed', () => document.querySelector('[role="listbox"]') === null);
  const after = await firefox.page(language);
  check('Compare: the list of languages takes the keys', after !== before && after !== '', `${before} → ${after}`);
});

// ---- scratch files, and the browser started again --------------------------------------------------------------------
const SCRATCH = 'def greet(name):\n    return f"hello {name}"';
await step('scratches', async () => {
  const frame = 'iframe.kit-projects-frame';
  await firefox.goto(app('#/projects'));
  await skipIntroduction();
  await press('New scratch…');
  await firefox.until(
    'the languages',
    () => document.querySelector('[role="dialog"] input, [role="listbox"], [cmdk-input]') !== null,
  );
  await firefox.keys(...'Pyth'.split('')).catch(() => undefined);
  await sleep(400);
  await firefox.keys('Enter');
  await firefox.until('the scratch’s editor', s => Number(document.querySelector(s)?.dataset.shown) > 0, frame);
  await sleep(800);
  const box = await firefox.page(s => {
    const r = document.querySelector(s).getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + 60 };
  }, frame);
  await firefox.clickAt(box.x, box.y);
  await sleep(300);
  for (const [i, line] of SCRATCH.split('\n').entries()) {
    if (i > 0) await firefox.keys('Enter');
    // The editor keeps the indent of the line before; what is typed is the line itself.
    for (const letter of i > 0 ? line.trimStart() : line) await firefox.keys(letter);
  }
  await sleep(300);
  const typed = await editorText(frame, 'new');
  check(
    'a scratch takes the keyboard after a click in it',
    typed.includes('def greet(name') && typed.includes('hello'),
    JSON.stringify(typed),
  );
  await firefox.until(
    'the scratch saved',
    async t => {
      const all = await chrome.storage.local.get(null);
      return Object.entries(all).some(
        ([key, value]) => key.startsWith('scratch:') && JSON.stringify(value).includes(JSON.stringify(t).slice(1, -1)),
      );
    },
    typed,
  );
  await shot('05-scratch');
  const address = await firefox.page(() => location.hash);
  const errors = (await consoleErrors()).filter(e => e.kind === 'error');
  check('no errors in the console before the restart', errors.length === 0, JSON.stringify(errors.slice(0, 5)));

  const { profile } = firefox;
  await firefox.stop({ keep: true });
  firefox = await start(profile);
  extension = await firefox.install(dist);
  await firefox.goto(app(address));
  await firefox.until('the scratch’s editor again', s => Number(document.querySelector(s)?.dataset.shown) > 0, frame);
  const again = await editorText(frame, 'new');
  check('the scratch is there after the browser started again', again === typed, JSON.stringify(again.slice(0, 60)));
});

// ---- the editor's keys on other keyboard layouts ----------------------------------------------------------------------
// As on Windows (scripts/e2e-layouts.mjs says why), whatever this runs on: the page and the module ask the browser.
await step('keyboard layouts', async () => {
  const frame = 'iframe.kit-projects-frame';
  const windows = {
    'general.platform.override': 'Win32',
    'general.useragent.override': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:145.0) Gecko/20100101 Firefox/145.0',
  };
  await firefox.browser(prefs => {
    for (const [name, value] of Object.entries(prefs)) Services.prefs.setStringPref(name, value);
  }, windows);
  try {
    await firefox.newTab();
    /** Ctrl over a key as the system sends it: what the layout writes there, and the key's place. */
    const withCtrl = async ([key, code], shift = false) => {
      await firefox.browser(
        (written, place, keyCode, shifted) => {
          const tip = Cc['@mozilla.org/text-input-processor;1'].createInstance(Ci.nsITextInputProcessor);
          tip.beginInputTransactionForTests(window);
          const ctrl = new KeyboardEvent('', { key: 'Control', code: 'ControlLeft' });
          const shiftKey = new KeyboardEvent('', { key: 'Shift', code: 'ShiftLeft' });
          const pressed = new KeyboardEvent('', { key: written, code: place, keyCode });
          tip.keydown(ctrl);
          if (shifted) tip.keydown(shiftKey);
          tip.keydown(pressed);
          tip.keyup(pressed);
          if (shifted) tip.keyup(shiftKey);
          tip.keyup(ctrl);
        },
        key,
        code,
        KEY_CODES[code] ?? code.charCodeAt(3),
        shift,
      );
      await sleep(350);
    };
    // The headless browser's own clipboard, never the system's.
    const clipboard = {
      read: () =>
        firefox.browser(() => {
          const held = Cc['@mozilla.org/widget/transferable;1'].createInstance(Ci.nsITransferable);
          held.init(null);
          held.addDataFlavor('text/plain');
          Services.clipboard.getData(held, Ci.nsIClipboard.kGlobalClipboard);
          const data = {};
          held.getTransferData('text/plain', data);
          return data.value.QueryInterface(Ci.nsISupportsString).data;
        }),
      write: words =>
        firefox.browser(
          w => void Cc['@mozilla.org/widget/clipboardhelper;1'].getService(Ci.nsIClipboardHelper).copyString(w),
          words,
        ),
    };
    await firefox.goto(app('#/projects'));
    await firefox.page(async stored => void (await chrome.storage.local.set(stored)), RECORDED);
    for (const [name, layout] of Object.entries(LAYOUTS)) {
      await firefox.goto(app('#/projects'));
      await press('New scratch…');
      await firefox.until('the languages', () => document.querySelector('[role="dialog"] input') !== null);
      for (const letter of 'plain') await firefox.keys(letter);
      await sleep(400);
      await firefox.keys('Enter');
      await firefox.until(
        'the new scratch’s editor',
        s =>
          location.hash.startsWith('#/projects/scratches/') && document.querySelector(s)?.dataset.ready !== undefined,
        frame,
      );
      await sleep(800);
      const id = await firefox.page(() => location.hash.split('/').at(-1));
      const focus = async () => {
        const box = await firefox.page(s => {
          const r = document.querySelector(s).getBoundingClientRect();
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        }, frame);
        await firefox.clickAt(box.x, box.y);
        await sleep(300);
      };
      const type = async words => {
        for (const letter of words) await firefox.keys(letter);
        await sleep(300);
      };
      const holds = () => editorText(frame, 'new');
      await focus();
      await type('alpha beta');
      let left = null;
      await firefox.page(s => {
        document.querySelector(s).contentWindow.addEventListener('keydown', event => {
          if (event.code === 'KeyV') document.documentElement.dataset.leftToBrowser = `${!event.defaultPrevented}`;
        });
      }, frame);
      const seen = await layoutKeys({
        press: async letter => {
          if (letter !== 'v') return withCtrl(layout[letter], letter === 'withShift');
          // The page leaves the key to the browser; the paste itself is by the key of the system this runs on.
          await withCtrl(layout.v);
          left = await firefox.page(() => document.documentElement.dataset.leftToBrowser ?? null);
          await firefox.keys(process.platform === 'darwin' ? 'Meta' : 'Control', 'v');
          await sleep(350);
        },
        latin: letter => withCtrl([letter, `Key${letter.toUpperCase()}`]),
        type,
        typeKey: letter => firefox.keys(layout[letter][0]),
        tab: () => firefox.keys('Tab'),
        escape: async () => {
          await firefox.keys('Escape');
          await sleep(300);
        },
        focus,
        text: holds,
        clipboard,
        saved: async ms => {
          await sleep(ms);
          const held = await firefox.page(async key => (await chrome.storage.local.get(key))[key], `scratch:${id}`);
          return held === (await holds());
        },
        shell: () =>
          firefox.page(() => ({
            collapsed: document.querySelector('.kit-sidebar-toggle')?.getAttribute('aria-expanded') === 'false',
            hash: location.hash,
          })),
        withShift: layout.withShift !== undefined,
        sleep,
      });
      check(
        `a ${name} layout on Windows: Ctrl with the keys of A, C, X, Z, F, H and S does its action, Ctrl+V is left to Firefox, Ctrl with the key in the place of ] ${layout.movesIn ? 'moves the line in' : 'is the sign on it, no ]'}; the one in the place of \\ collapses the sidebar and expands it${layout.withShift ? '; Ctrl+., recorded for Settings, is met with the Shift the «.» needs' : ''}`,
        layoutKeysRight(seen, layout) && left === 'true',
        JSON.stringify({ ...seen, left }),
      );
      await shot(`05-layout-${name.toLowerCase()}`);
    }
    await firefox.page(async key => void (await chrome.storage.local.remove(key)), Object.keys(RECORDED)[0]);
  } finally {
    await firefox.browser(names => {
      for (const name of names) Services.prefs.clearUserPref(name);
    }, Object.keys(windows));
  }
});

// ---- a part that asks for a permission --------------------------------------------------------------------------------
await step('permission', async () => {
  await firefox.browser(async () => {
    await PlacesUtils.history.insertMany(
      ['https://www.example.org/first', 'https://docs.example.org/second'].map(url => ({
        url,
        title: `Seen: ${new URL(url).pathname.slice(1)}`,
        visits: [{ date: new Date() }],
      })),
    );
  });
  await firefox.goto(app('#/settings/start'));
  await waitText('the start page’s settings', 'Recently opened');
  const settings = await text('main');
  check('Settings name no site icons (Firefox has none for an extension)', !settings.includes('Site icons'));
  await firefox.page(() => {
    const row = [...document.querySelectorAll('main [role="switch"]')].find(el =>
      /Recently opened/.test(el.ariaLabel ?? el.closest('[data-setting], .kit-settings-row')?.innerText ?? ''),
    );
    row.setAttribute('data-e2e-switch', '');
  });
  await firefox.click('[data-e2e-switch]');
  const prompt = await answerPrompt();
  check(
    'Firefox asks, in the words the settings quote',
    prompt?.includes('Access browsing history'),
    prompt?.slice(0, 160),
  );
  check('Settings quote Firefox’s words', settings.includes('Firefox asks you to allow “Access browsing history”'));
  await firefox.until('the permission held', () => chrome.permissions.contains({ permissions: ['history'] }));
  await firefox.goto(app('#/start'));
  await waitText('the row «Recently opened»', 'Recently opened');
  await waitText('a tile of it', 'Seen: first');
  check('«Recently opened» shows tiles from Firefox’s history', true);
  await shot('06-start-with-history');
});

// ---- Settings ----------------------------------------------------------------------------------------------------------
await step('settings', async () => {
  await firefox.goto(app('#/settings'));
  await firefox.until('the settings', () => document.querySelectorAll('main [role="tab"]').length > 3);
  const tabs = await firefox.page(() => document.querySelectorAll('main [role="tab"]').length);
  const areas = [
    'general',
    'start',
    'appearance',
    'editor',
    'shortcuts',
    'projects',
    'terminal',
    'history',
    'about',
  ].map(a => `#/settings/${a}`);
  const naming = [];
  for (const area of areas) {
    await firefox.goto(app(area));
    await sleep(700);
    const words = await text('main');
    for (const line of words.split('\n')) if (/chrome|incognito/i.test(line)) naming.push(`${area}: ${line.trim()}`);
    await shot(`07${area.replace(/[#/]+/g, '-')}`);
  }
  check(
    `the ${areas.length} areas of Settings name no Chrome`,
    areas.length === tabs && naming.length === 0,
    naming.join(' | '),
  );
  await firefox.page(() => chrome.runtime.openOptionsPage());
  await sleep(1000);
  const options = await firefox.browser(
    origin =>
      gBrowser.tabs
        .map(t => t.linkedBrowser.currentURI.spec)
        .filter(u => u.startsWith(origin) && u.includes('?options')),
    extension.origin,
  );
  check(
    'the add-on’s options open the settings in a tab',
    options.length === 1,
    options.join(' ').replaceAll(extension.origin, ''),
  );
});

// ---- Projects and Terminal without a companion --------------------------------------------------------------------------
await step('the way back to notifications', async () => {
  // The page shows this address and names this path after a «Block» (extension/src/terminal/attention/
  // notificationPermission.firefox.ts, `chromeDenied` of extension/src/i18n/firefox/): Firefox moved the list once already.
  const list = await firefox.browser(async page => {
    const wait = async ready => {
      for (let i = 0; i < 100; i++) {
        const found = ready();
        if (found) return found;
        await new Promise(done => setTimeout(done, 100));
      }
      return null;
    };
    const principal = Services.scriptSecurityManager.createContentPrincipal(Services.io.newURI(page), {});
    Services.perms.addFromPrincipal(principal, 'desktop-notification', Services.perms.DENY_ACTION);
    const back = gBrowser.selectedTab;
    const tab = gBrowser.addTrustedTab('about:preferences#permissionsData');
    gBrowser.selectedTab = tab;
    const settings = () => tab.linkedBrowser.contentDocument;
    const button = await wait(() => {
      const found = settings()?.querySelector('#notificationSettingsButton');
      return found?.getBoundingClientRect().height > 0 ? found : null;
    });
    const title = settings()?.querySelector('moz-page-nav-button[view="panePermissionsData"]')?.textContent.trim();
    const label = button?.getAttribute('label');
    button?.click();
    const row = await wait(() =>
      [...(settings()?.querySelector('.dialogFrame')?.contentDocument?.querySelectorAll('richlistitem') ?? [])].find(
        item => item.getAttribute('origin') === new URL(page).origin || item.textContent.includes(new URL(page).host),
      ),
    );
    const words = row ? [...row.querySelectorAll('label')].map(l => l.getAttribute('value') ?? l.textContent) : [];
    Services.perms.removeFromPrincipal(principal, 'desktop-notification');
    gBrowser.selectedTab = back;
    gBrowser.removeTab(tab);
    return { title, label, words };
  }, app(''));
  check(
    'Firefox lists the add-on under Permissions and data → Notifications, by its address',
    list.title === 'Permissions and data' &&
      list.label === 'Notifications' &&
      list.words.some(w => /^moz-extension:/.test(w)),
    JSON.stringify(list).replaceAll(extension.origin, 'moz-extension://…'),
  );
});
await step('projects', async () => {
  await firefox.newTab(app('#/projects'));
  await waitText('the Projects page', 'Scratches');
  await sleep(700);
  await shot('08-projects');
  check(
    'Projects says the companion is not connected',
    (await text('main')).includes('The companion is not connected.'),
  );
  await press('Connect the companion');
  const prompt = await answerPrompt();
  check(
    '«Connect the companion» asks Firefox',
    prompt?.includes('Exchange messages with programs'),
    prompt?.slice(0, 160),
  );
  // Allowed: the extension restarts itself to get the port, and the page comes back.
  await waitText('the companion not found', 'Firefox does not find the companion');
  await shot('09-no-companion');
  check('with none on the computer it says so, and what to do when there is one', true);
  await press('Set up the companion');
  await firefox.until('the card', () => document.querySelector('[role="dialog"]') !== null);
  await sleep(400);
  await shot('09-companion-card');
  const card = await text('[role="dialog"]');
  check('the companion’s introduction opens, and names no other browser', !/Chrome/.test(card), card.slice(0, 160));
  await firefox.keys('Escape');
  await firefox.until('the card closed', () => document.querySelector('[role="dialog"]') === null);
});
await step('terminal', async () => {
  await firefox.goto(app('#/terminal'));
  await skipIntroduction();
  await firefox.until('the terminal’s page', () => {
    const frame = [...document.querySelectorAll('iframe')].find(f => f.src.includes('/src/terminal/'));
    return (frame?.contentDocument?.body?.innerText ?? '').includes('Companion');
  });
  await sleep(500);
  await shot('10-terminal');
  const words = await firefox.page(
    () =>
      [...document.querySelectorAll('iframe')].find(f => f.src.includes('/src/terminal/')).contentDocument.body
        .innerText,
  );
  check(
    'Terminal says where it runs',
    /runs in the DevTab\.Dev Companion on your computer/.test(words),
    words.replace(/\s+/g, ' ').slice(0, 160),
  );
});

// ---- the console, then the removal --------------------------------------------------------------------------------------
await step('console', async () => {
  const all = await consoleErrors();
  const errors = all.filter(e => e.kind === 'error');
  check('no errors in the console', errors.length === 0, JSON.stringify(errors.slice(0, 5)));
  const warnings = [...new Set(all.filter(e => e.kind === 'warning').map(w => w.text.slice(0, 160)))];
  console.log(`     warnings: ${warnings.length === 0 ? 'none' : `\n       ${warnings.join('\n       ')}`}`);
});
await step('removal', async () => {
  const opened = await firefox.browser(async id => {
    const seen = [];
    const listener = {
      onStateChange: (browser, _progress, request) => request instanceof Ci.nsIChannel && seen.push(request.URI.spec),
    };
    gBrowser.addTabsProgressListener(listener);
    const addon = await AddonManager.getAddonByID(id);
    await addon.uninstall();
    for (let i = 0; i < 100 && !seen.some(u => u.includes('uninstalled')); i++)
      await new Promise(done => setTimeout(done, 100));
    gBrowser.removeTabsProgressListener(listener);
    return seen.find(u => u.includes('uninstalled')) ?? null;
  }, extension.id);
  check(
    'removing it opens the page after removal, with nothing in the address',
    opened === 'https://devtab.dev/uninstalled/',
    String(opened),
  );
});

await firefox.stop();

// ---- a browser that gives the editor no graphics ------------------------------------------------------------------------
// A computer without a graphics card, a blocklisted driver, the switch turned off: no WebGL 2 and no WebGPU. The editor
// cannot be drawn, and its place says so at once; what stands around it works. The second browser has WebGL 2, but less
// of it than the editor's module takes: there the module itself gives up, after its start.
const WITHOUT_GRAPHICS = JSON.parse(readFileSync(join(root, 'extension/src/i18n/firefox/en.json'), 'utf-8')).viewer
  .noGraphics;
const BROWSERS = [
  { name: 'without WebGL 2 and WebGPU', shots: '11', prefs: { 'webgl.disabled': true } },
  { name: 'with too little of WebGL 2', shots: '12', prefs: { 'webgl.min_capability_mode': true } },
];
for (const browser of BROWSERS) {
  firefox = await start(undefined, { ...browser.prefs, 'dom.webgpu.enabled': false });
  extension = await firefox.install(dist);
  await step(`Compare ${browser.name}`, async () => {
    await firefox.goto(app('#/compare'));
    const says = await firefox.until(
      'the words in the editor’s place',
      words => {
        const line = document.querySelector('iframe.kit-compare-frame')?.contentDocument?.getElementById('placeholder');
        const notice = document.querySelector('.kit-compare-notice')?.innerText;
        return line?.innerText === words && !line.hidden && notice?.endsWith(words) ? { notice } : null;
      },
      WITHOUT_GRAPHICS,
    );
    await shot(`${browser.shots}-compare-no-graphics`);
    check(
      `Compare ${browser.name} says why there is no editor`,
      !(await text('main')).includes('Loading the editor'),
      says.notice,
    );
  });
  await step(`a scratch ${browser.name}`, async () => {
    await firefox.goto(app('#/projects'));
    await skipIntroduction();
    await press('New scratch…');
    await firefox.until('the languages', () => document.querySelector('[role="dialog"] input') !== null);
    await sleep(400);
    await firefox.keys('Enter');
    await firefox.until(
      'the words in the editor’s place',
      words => document.querySelector('.kit-projects-card')?.innerText.trim() === words,
      WITHOUT_GRAPHICS,
    );
    await shot(`${browser.shots}-scratch-no-graphics`);
    // The way back to the list, and the scratch in it.
    await firefox.click('.kit-projects-bar-back');
    await waitText('the list of scratches', 'scratch.');
    check(`a scratch ${browser.name} says why, and is left for the list`, true);
  });
  await step(`the console ${browser.name}`, async () => {
    // What the module logs of its own failure is the browser's word, not an error of the extension's.
    const errors = (await consoleErrors()).filter(e => e.kind === 'error' && !/browser graphics/.test(e.text));
    check(`no errors in the console ${browser.name}`, errors.length === 0, JSON.stringify(errors.slice(0, 5)));
  });
  await firefox.stop();
}

const failed = results.filter(r => !r.ok);
writeFileSync(join(shots, 'report.json'), `${JSON.stringify({ firefox: version, results }, null, 2)}\n`);
console.log(
  `\n${results.length - failed.length} of ${results.length} checks passed in Firefox ${version}; screenshots in ${shots}`,
);
process.exit(failed.length === 0 ? 0 : 1);
