// Settings → Terminal (step 17) in the built extension, run by ./section.mjs in its browser with the scripted companion:
// the tab and its blocks (screenshots light and dark); the position moved from its radio buttons (Pro; log.jsonl says
// by the page); the right button changed while Chrome would ask for the clipboard (DevTools' `Browser.setPermission`)
// — the page's clipboard is a recording stand-in, so the question is one trial `readText` and what it gave is kept
// nowhere —; the blocked state's words and its button (never pressed: no address is opened); the font size typed here
// making an open terminal page's grid smaller (its own module asked, XTWINOPS 18). In the free build: the commands, the
// quiet Pro lines, «Keep» inactive. Every wait is for something the page or the companion does, limited only against
// a hang. Screenshots: terminal-settings-*.png.

/* global document, window, location, chrome, requestAnimationFrame -- page.evaluate callbacks run in the pages */

import { themeMode } from '../e2e-theme.mjs';

/** Only against a hang: what the page and the companion do in a few turns. */
const STEP_TIMEOUT_MS = 10_000;
/** Only against a hang: the module is ~10 MB of wasm. */
const MODULE_TIMEOUT_MS = 60_000;
/** The trial read's answer, looked for afterwards everywhere the page keeps things. */
const SECRET = 'clipboard-text-the-settings-never-keep';

/** The app pages' clipboard: a recording stand-in (the person's clipboard is never read or written). */
const clipboardStandIn = secret => {
  if (!location.pathname.endsWith('/src/app/index.html')) return;
  window.__reads = 0;
  window.__written = [];
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      readText: () => {
        window.__reads++;
        return Promise.resolve(secret);
      },
      writeText: text => {
        window.__written.push(text);
        return Promise.resolve();
      },
    },
  });
};

export const runSettingsChecks = async ({
  ctx,
  cdp,
  id,
  check,
  shoot,
  report,
  sleep,
  freshMode,
  logOf,
  open,
  pageFrame,
  reach,
  moduleReady,
}) => {
  const result = (report.terminalSettings = {});
  const origin = `chrome-extension://${id}`;
  await ctx.addInitScript(clipboardStandIn, SECRET);
  await freshMode({ terminal: 'allow', terminalShell: 'quiet' });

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
  const frames = (page, turns = 2) =>
    page.evaluate(async n => {
      for (let i = 0; i < n; i++) await new Promise(r => requestAnimationFrame(r));
    }, turns);
  const textOf = async locator => (await locator.innerText()).replace(/\s+/g, ' ').trim();
  const permission = setting =>
    cdp.send('Browser.setPermission', { permission: { name: 'clipboard-read' }, setting, origin });

  const settings = await ctx.newPage();
  const errors = [];
  settings.on('console', m => m.type() === 'error' && errors.push(m.text()));
  settings.on('pageerror', e => errors.push(String(e)));
  await permission('prompt');
  await settings.goto(`${origin}/src/app/index.html#/settings/terminal`);
  const access = settings.locator('[data-setting="terminal-access"]');
  const position = settings.locator('#settings-terminal-position');
  const reached = await settings
    .locator('[data-setting="terminal-access"][data-position]')
    .waitFor({ timeout: STEP_TIMEOUT_MS })
    .then(() => true)
    .catch(() => false);
  const groups = await settings
    .locator('[role="tabpanel"][data-state="active"] .kit-settings-group-title')
    .evaluateAll(list => list.map(h => h.textContent));
  const tab = await settings.locator('[role="tab"][aria-selected="true"]').textContent();
  const said = reached ? await textOf(position) : '';
  check(
    'terminal settings: `#/settings/terminal` — the tab Terminal, its blocks Access, Mouse, Links, Keys, Display, Tabs, Notifications (step 25); the position from the companion, the radio buttons of Pro',
    reached &&
      tab === 'Terminal' &&
      JSON.stringify(groups) ===
        JSON.stringify(['Access', 'Mouse', 'Links', 'Keys', 'Display', 'Tabs', 'Notifications']) &&
      said === 'Terminal on this computer: Allowed (the default)' &&
      (await access.getByRole('radio').count()) === 3 &&
      (await access.locator('[data-command]').count()) === 0,
    `${tab}; ${JSON.stringify(groups)}; ${said}`,
  );
  const prefix = await textOf(settings.locator('[data-setting="terminal-shortcuts"]'));
  // The page shows the system's keys: «Option key» and ⌃⇧Space on a Mac, neither on Linux.
  const mac = process.platform === 'darwin';
  check(
    `terminal settings: Keys — ${mac ? '«Option key» on a Mac' : 'no «Option key» on Linux'}; the shortcuts’ link and the prefix now`,
    (await settings.locator('[data-setting="terminal-option-meta"]').count()) === (mac ? 1 : 0) &&
      prefix.includes(`The prefix is ${mac ? '⌃⇧Space' : 'Ctrl+Shift+Space'}: press it, then one key.`) &&
      (await settings.getByRole('link', { name: 'Terminal shortcuts' }).getAttribute('href')) ===
        '#/settings/shortcuts',
    prefix,
  );
  await frames(settings);
  await shoot(settings, 'terminal-settings-01-light.png');
  // Dark chosen in Appearance (the open tab follows through storage), then the theme as it was. Not the system's scheme
  // (`emulateMedia`): an earlier check of this browser stores the mode Light, which the system's scheme does not move.
  const themeBefore = (await settings.evaluate(() => chrome.storage.local.get('theme'))).theme;
  await themeMode(ctx, `${origin}/src/app/index.html`, 'Dark');
  const dark = await settings
    .locator('html[data-mode="dark"]')
    .waitFor({ state: 'attached', timeout: STEP_TIMEOUT_MS })
    .then(() => true)
    .catch(() => false);
  await frames(settings);
  await shoot(settings, 'terminal-settings-02-dark.png');
  check(
    'terminal settings: the tab follows Appearance → Dark without a reload (screenshot light and dark)',
    dark,
    `html[data-mode="dark"]: ${dark}`,
  );
  await settings.evaluate(
    before =>
      before === undefined ? chrome.storage.local.remove('theme') : chrome.storage.local.set({ theme: before }),
    themeBefore,
  );
  await settings.locator('html[data-mode="light"]').waitFor({ state: 'attached', timeout: STEP_TIMEOUT_MS });
  result.dark = dark;
  result.themeBefore = themeBefore ?? null;

  // ---- Pro: the radio buttons move the position (log.jsonl: by the page) ------------------------------------------
  const moves = () => logOf().filter(r => r.event === 'terminal-position');
  const before = moves().length;
  await access.getByRole('radio', { name: /^Watch only/ }).check();
  const watched = await until(
    async () => (await textOf(position)) === 'Terminal on this computer: Watch only (set here)',
  );
  await access.getByRole('radio', { name: /^Allowed/ }).check();
  const allowedAgain = await until(
    async () => (await textOf(position)) === 'Terminal on this computer: Allowed (set here)',
  );
  const moved = moves().slice(before);
  check(
    'terminal settings (Pro): «Watch only», then «Allowed» — `terminal.setPosition` twice by the page (log.jsonl), the line says «(set here)»',
    watched &&
      allowedAgain &&
      moved.length === 2 &&
      moved.every(m => m.via === 'page') &&
      moved[0].after === 'watch' &&
      moved[1].after === 'allow',
    JSON.stringify(moved),
  );

  // ---- the right button while Chrome would ask: one trial read inside the choice, nothing kept -------------------
  const clipboardRow = settings.locator('[data-setting="terminal-clipboard"]');
  const prompting = await until(async () => (await clipboardRow.getAttribute('data-permission')) === 'prompt');
  await settings.getByRole('combobox', { name: 'Right button' }).click();
  await settings.getByRole('option', { name: 'Copy the selection, otherwise show a menu' }).click();
  const storedChoice = await until(
    async () =>
      (await settings.evaluate(() => chrome.storage.local.get('terminalSettings'))).terminalSettings?.rightButton ===
      'copy-or-menu',
  );
  await until(async () => (await settings.evaluate(() => window.__reads)) > 0);
  const reads = await settings.evaluate(() => window.__reads);
  const kept = await settings.evaluate(async () =>
    JSON.stringify([await chrome.storage.local.get(null), { ...window.localStorage }, document.body.innerText]),
  );
  check(
    'terminal settings: the right button changed at `prompt` — the stand-in clipboard read once (the question), the choice stored, what it gave kept nowhere (storage, localStorage, the page)',
    prompting && storedChoice && reads === 1 && !kept.includes(SECRET),
    `${reads} read(s); prompt ${prompting}; stored ${storedChoice}`,
  );
  await settings.locator('[data-setting="terminal-clipboard"]').getByRole('button', { name: 'Ask Chrome now' }).click();
  const askedAgain = await until(async () => (await settings.evaluate(() => window.__reads)) === 2);
  check(
    'terminal settings: «Ask Chrome now» at `prompt` asks once more (one more trial read)',
    askedAgain,
    String(await settings.evaluate(() => window.__reads)),
  );

  // ---- blocked: the words and the way back (the button is not pressed: no address is opened) ----------------------
  await permission('denied');
  const blocked = await until(async () => (await clipboardRow.getAttribute('data-permission')) === 'denied');
  const blockedText = blocked ? await textOf(clipboardRow) : '';
  check(
    'terminal settings: `denied` without a reload — «Blocked: Paste in the menu can’t read the clipboard…» and «Open Chrome’s settings»',
    blocked &&
      blockedText.includes(
        'Blocked: Paste in the menu can’t read the clipboard. To allow it, open Chrome’s settings for DevTab.Dev → Clipboard → Allow; no reload is needed.',
      ) &&
      (await clipboardRow.getByRole('button', { name: 'Open Chrome’s settings' }).isVisible()) &&
      (await settings.evaluate(() => window.__reads)) === 2,
    blockedText.slice(0, 160),
  );
  await shoot(settings, 'terminal-settings-03-blocked.png');
  await permission('prompt');

  // ---- the font size typed here: an open terminal page's grid gets fewer columns, no reload -----------------------
  const term = await open(id);
  const seen = await reach(term, 'allow');
  const loaded = seen.reached && (await moduleReady(term));
  const grid = { before: null, after: null };
  if (loaded) {
    const frame = pageFrame(term);
    const found = await frame.evaluate(async () => {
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
    });
    const pane = found
      ? await until(
          async () => JSON.parse(await frame.evaluate(() => globalThis.__term.state())).focusedPane !== null,
        ).then(() => frame.evaluate(() => JSON.parse(globalThis.__term.state()).focusedPane))
      : null;
    /** The pane's grid as a program asks it (XTWINOPS 18). */
    const gridOf = () =>
      frame.evaluate(p => {
        const m = globalThis.__term;
        m.pane_take_replies(p);
        m.pane_feed(p, new TextEncoder().encode('\x1b[18t'), performance.now());
        const [, lines, columns] = /\[8;(\d+);(\d+)t/.exec(String.fromCharCode(...m.pane_take_replies(p))) ?? [];
        return { columns: +columns, lines: +lines };
      }, pane);
    if (pane !== null) {
      grid.before = await gridOf();
      await settings.getByRole('spinbutton', { name: 'Font size' }).fill('20');
      await until(async () => (await gridOf()).columns < grid.before.columns, MODULE_TIMEOUT_MS);
      grid.after = await gridOf();
    }
  }
  const storedSize = (await settings.evaluate(() => chrome.storage.local.get('terminalSettings'))).terminalSettings
    ?.fontSize;
  check(
    'terminal settings: font size 20 typed here — stored, and the open terminal page’s pane has fewer columns (its module asked), no reload',
    loaded && storedSize === 20 && grid.before !== null && grid.after?.columns < grid.before.columns,
    JSON.stringify({ loaded, storedSize, ...grid }),
  );
  result.grid = grid;
  // Back to the defaults for what runs after.
  await settings.getByRole('spinbutton', { name: 'Font size' }).fill('13');
  await settings.getByRole('combobox', { name: 'Right button' }).click();
  // Exact: «Copy the selection, otherwise show a menu» holds the same words.
  await settings.getByRole('option', { name: 'Show a menu', exact: true }).click();
  await until(async () => {
    const stored = (await settings.evaluate(() => chrome.storage.local.get('terminalSettings'))).terminalSettings;
    return stored?.fontSize === undefined && stored?.rightButton === undefined;
  });
  await term.close();
  await settings.close();
  check('terminal settings: no console error or page error', errors.length === 0, errors.join(' | '));
};

/** The free build's tab: shown with the commands, its quiet Pro lines, «Keep» inactive and «End» in force. */
export const runFreeSettingsChecks = async ({ ctx, id, check, shoot }) => {
  const page = await ctx.newPage();
  await page.goto(`chrome-extension://${id}/src/app/index.html#/settings/terminal`);
  const access = page.locator('[data-setting="terminal-access"]');
  const reached = await page
    .locator('[data-setting="terminal-access"][data-position]')
    .waitFor({ timeout: STEP_TIMEOUT_MS })
    .then(() => true)
    .catch(() => false);
  const commands = await access
    .locator('[data-command]')
    .evaluateAll(list => list.map(c => c.getAttribute('data-command')));
  const switchLine = reached ? await access.locator('[data-pro-line="terminalSwitchInPage"]').innerText() : '';
  const whenClosed = page.locator('[data-setting="terminal-when-closed"]');
  const keepLine = reached ? await whenClosed.locator('[data-pro-line="terminalKeepOnClose"]').innerText() : '';
  const keep = whenClosed.getByRole('radio', { name: /^Keep the session/ });
  const end = whenClosed.getByRole('radio', { name: /^End the session/ });
  check(
    'terminal settings (free): the position shown with the three commands and «Changing terminal permissions from here is part of Pro.»; no radio button raises it; «Keep» inactive with its line, «End» in force',
    reached &&
      JSON.stringify(commands) ===
        JSON.stringify(['devtab terminal allow', 'devtab terminal watch', 'devtab terminal off']) &&
      switchLine === 'Changing terminal permissions from here is part of Pro.' &&
      (await access.getByRole('radio').count()) === 0 &&
      keepLine === 'Keeping sessions after closing is part of Pro.' &&
      (await keep.isDisabled()) &&
      (await end.isChecked()),
    `${JSON.stringify(commands)}; ${switchLine}; ${keepLine}`,
  );
  await shoot(page, 'terminal-settings-04-free.png');
  await page.close();
};
