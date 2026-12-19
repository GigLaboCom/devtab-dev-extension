// The terminal's help (tasks: the help button, what is Pro), in the Terminal section of the built extension with the
// scripted companion: run by ./section.mjs in its browser, the Pro build first, then the free build.
//
// Pro: the first line «Press ? or Ctrl+/ for the terminal's keys.» (⌘/ on a Mac: the system's keys,
// ../e2e-platform.mjs) until × (kept as `terminalToldHelp`); the toolbar at the canvas's top right edge with «?» and
// «⌄»; «?» opens the cheat sheet and Escape gives the keyboard back to the canvas; the help's key and the prefix then
// `?` open it too; «More on the site» at its foot in a build with the site link; the sheet in the dark theme; a key
// after the prefix recorded in Settings → Shortcuts is the sheet's line; the actions menu by the keys (Split right
// splits) and its «Layout ▸»; a pane's menu (the module's, on the canvas) by the keys: «Terminal help» opens the
// sheet, «Layout ▸» the page's submenu; «Rename tab» by its key names the tab; «Show the terminal toolbar» off in
// Settings → Terminal takes the toolbar away from the open page, and the help's key still opens the sheet; the
// sheet's layout in every language with the languages step's spare (+5 %: ../e2e-languages.mjs). Free: the Pro items dimmed with their marks and the quiet line under the sheet (light and
// dark), and a layout of the menu says the quiet line instead of acting.
//
// Screenshots: terminal-help-*.png.

/* global document, chrome, addEventListener, requestAnimationFrame -- page.evaluate callbacks run in the pages */

import { LANGUAGES, SPARE_EM, WIDTHS, measurePage, widenWords } from '../e2e-languages.mjs';
import { MAC, MOD, keyLabel } from '../e2e-platform.mjs';
import { themeMode, withSettings } from '../e2e-theme.mjs';

/** Only against a hang: what the page and the companion do in a few turns. */
const STEP_TIMEOUT_MS = 10_000;

/** The help's key (extension/src/terminal/keys/actions.ts, `help`): ⌘/ on a Mac, Ctrl+/ elsewhere — pressed and read. */
const HELP_KEY = `${MOD}+Slash`;
const HELP_LABEL = keyLabel({ key: '/', mod: true });
/** «Split right»'s direct key as the sheet writes it (the same table): ⌘D on a Mac, Alt+Shift+= elsewhere. */
const SPLIT_RIGHT_LABEL = MAC ? keyLabel({ key: 'D', mod: true }) : keyLabel({ key: '=', alt: true, shift: true });
/** The prefix: ⌃⇧Space on a Mac, Ctrl+Shift+Space elsewhere — the same keys pressed. */
const PREFIX = 'Control+Shift+Space';

const FIRST_LINE = `Press ? or ${HELP_LABEL} for the terminal’s keys.`;
const PRO_LINE =
  'Ready-made layouts, keeping sessions after closing, bringing back a closed tab’s sessions and notifications are part of Pro.';
const LAYOUTS_LINE = 'Ready-made terminal layouts are part of Pro.';

const helpers = ({ sleep, open, frameOf, pageFrame, reach, moduleReady }) => {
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
  /** The section allowed and the module painted; the module's events counted in the frame from now on. */
  const ready = async page => {
    const seen = await reach(page, 'allow');
    if (!seen.reached || !(await moduleReady(page))) return false;
    await pageFrame(page).evaluate(() => {
      globalThis.__helpEvents = [];
      addEventListener('devtab-terminal-module', event => globalThis.__helpEvents.push(event.detail.name));
    });
    return true;
  };
  const events = (page, name) =>
    pageFrame(page).evaluate(n => globalThis.__helpEvents.filter(e => e === n).length, name);
  // By its mark, not its name: the name is the page's language (the sheet is measured in all six below).
  const sheet = page => frameOf(page).locator('[role="dialog"][data-terminal-help]');
  const sheetShown = async page => (await sheet(page).count()) === 1 && (await sheet(page).isVisible());
  const sheetGone = async page => (await sheet(page).count()) === 0;
  /** Whether the keyboard is the canvas's (the terminal's pane). */
  const canvasFocused = page =>
    pageFrame(page).evaluate(() => document.activeElement === document.querySelector('body > canvas'));
  const clickCanvas = async (page, fx = 0.5, fy = 0.6) => {
    const canvas = frameOf(page).locator('canvas');
    const box = await canvas.boundingBox();
    await canvas.click({ position: { x: Math.round(box.width * fx), y: Math.round(box.height * fy) } });
  };
  const rightClickCanvas = async page => {
    const canvas = frameOf(page).locator('canvas');
    const box = await canvas.boundingBox();
    await canvas.click({
      button: 'right',
      position: { x: Math.round(box.width * 0.3), y: Math.round(box.height * 0.4) },
    });
  };
  const frames = page =>
    pageFrame(page).evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  return {
    until,
    ready,
    events,
    sheet,
    sheetShown,
    sheetGone,
    canvasFocused,
    clickCanvas,
    rightClickCanvas,
    frames,
    open,
  };
};

/** Theme: Dark in Appearance, the screenshot, then the theme as it was. */
const inDark = async ({ ctx, id, frameOf }, page, h, shot) => {
  const before = (await page.evaluate(() => chrome.storage.local.get('theme'))).theme;
  await themeMode(ctx, `chrome-extension://${id}/src/app/index.html`, 'Dark');
  const dark = await frameOf(page)
    .locator('html[data-mode="dark"]')
    .waitFor({ state: 'attached', timeout: STEP_TIMEOUT_MS })
    .then(() => true)
    .catch(() => false);
  await h.frames(page);
  await shot();
  await page.evaluate(
    was => (was === undefined ? chrome.storage.local.remove('theme') : chrome.storage.local.set({ theme: was })),
    before,
  );
  await frameOf(page).locator('html[data-mode="light"]').waitFor({ state: 'attached', timeout: STEP_TIMEOUT_MS });
  return dark;
};

export const runHelpChecks = async deps => {
  const { ctx, id, check, shoot, report, freshMode, frameOf, pageFrame, local } = deps;
  const h = helpers(deps);
  const result = (report.terminalHelp = {});
  const base = `chrome-extension://${id}/src/app/index.html`;
  await freshMode({ terminal: 'allow' });
  await local(id, () => chrome.storage.local.remove('terminalToldHelp'));
  let page = await h.open();
  if (!(await h.ready(page))) {
    check('terminal help: the section allowed, the module ready', false);
    await page.close();
    return;
  }
  const f = frameOf(page);

  // ---- the first line, until × ----------------------------------------------------------------------------------
  const line = f.locator('[data-terminal-line="help"]');
  let said = '';
  const shown = await h.until(async () => (said = (await line.locator('p').innerText()).trim()) === FIRST_LINE);
  await shoot(page, 'terminal-help-01-first-line.png');
  await line.getByRole('button', { name: 'Dismiss' }).click();
  const gone = await h.until(async () => (await line.count()) === 0);
  const kept = await page.evaluate(() => chrome.storage.local.get('terminalToldHelp'));
  check(
    `terminal help: the first line «${FIRST_LINE}» over the workspace; × takes it away and keeps \`terminalToldHelp\``,
    shown && gone && kept.terminalToldHelp === true,
    `${said}; ${JSON.stringify(kept)}`,
  );

  // ---- the toolbar at the canvas's top right edge -----------------------------------------------------------------
  const bar = await pageFrame(page).evaluate(() => {
    const canvas = document.querySelector('body > canvas').getBoundingClientRect();
    const toolbar = document.querySelector('[data-terminal-toolbar]')?.getBoundingClientRect();
    const help = document.querySelector('[data-toolbar="help"]');
    const actions = document.querySelector('[data-toolbar="actions"]');
    return {
      canvas: { top: canvas.top, right: canvas.right },
      toolbar: toolbar && { top: toolbar.top, right: toolbar.right, height: toolbar.height, width: toolbar.width },
      help: help && { label: help.getAttribute('aria-label'), title: help.title },
      actions: actions && { label: actions.getAttribute('aria-label'), popup: actions.getAttribute('aria-haspopup') },
    };
  });
  result.toolbar = bar;
  check(
    'terminal help: the toolbar at the tab strip’s right end — «?» (Terminal help, its key in the tooltip) and «⌄» (a menu)',
    !!bar.toolbar &&
      Math.abs(bar.toolbar.top - bar.canvas.top) < 1 &&
      Math.abs(bar.toolbar.right - bar.canvas.right) < 1 &&
      bar.toolbar.height === 30 &&
      bar.help?.label === 'Terminal help' &&
      bar.help?.title === `Terminal help (${HELP_LABEL})` &&
      bar.actions?.label === 'Terminal actions' &&
      bar.actions?.popup === 'menu',
    JSON.stringify(bar),
  );

  // ---- «?»: the sheet; Escape gives the keyboard back to the pane -------------------------------------------------
  await f.locator('[data-toolbar="help"]').click();
  const opened = await h.until(() => h.sheetShown(page));
  const marks = await h.sheet(page).locator('[data-help-row] [data-pro-mark]').count();
  const dimmed = await h.sheet(page).locator('[data-help-row][data-out]').count();
  const quiet = await h.sheet(page).locator('[data-help-pro]').count();
  const splitRow = opened ? await h.sheet(page).locator('[data-help-row="terminal:split-right"]').innerText() : '';
  await shoot(page, 'terminal-help-02-sheet-pro-light.png');
  // «More on the site»: the site's page about the terminal in a new tab, in a build with the site link (the manifest's
  // homepage_url is the same input, CEB_LINK_SITE); without it, no line.
  const homepage = await page.evaluate(() => chrome.runtime.getManifest().homepage_url ?? null);
  const siteLink = h.sheet(page).locator('[data-help-link="site"]');
  const siteHelp =
    opened && (await siteLink.count()) === 1
      ? {
          href: await siteLink.getAttribute('href'),
          target: await siteLink.getAttribute('target'),
          rel: await siteLink.getAttribute('rel'),
        }
      : null;
  if (siteHelp) {
    await siteLink.scrollIntoViewIfNeeded();
    await shoot(page, 'terminal-help-11-more-on-the-site.png');
  }
  result.siteHelp = { homepage, ...siteHelp };
  check(
    'terminal help: «More on the site» opens the site’s page about the terminal in a new tab; none in a build without the site',
    homepage
      ? siteHelp?.href === `${new URL(homepage).origin}/docs/terminal/` &&
          siteHelp.target === '_blank' &&
          (siteHelp.rel ?? '').split(' ').includes('noopener')
      : siteHelp === null,
    JSON.stringify(result.siteHelp),
  );
  await page.keyboard.press('Escape');
  const closed = await h.until(() => h.sheetGone(page));
  const back = await h.until(() => h.canvasFocused(page));
  result.sheet = { marks, dimmed, quiet, splitRow };
  check(
    `terminal help: «?» opens the cheat sheet (Pro: 12 marks, none dimmed, no quiet line; Split right — ${SPLIT_RIGHT_LABEL} or prefix, then %); Escape closes it and the canvas has the keyboard`,
    opened &&
      marks === 12 &&
      dimmed === 0 &&
      quiet === 0 &&
      splitRow.replace(/\s+/g, ' ').includes(SPLIT_RIGHT_LABEL) &&
      splitRow.includes('prefix, then %') &&
      closed &&
      back,
    JSON.stringify(result.sheet),
  );

  // ---- the keys: Ctrl+/ (⌘/), the prefix then `?` -----------------------------------------------------------------
  await h.clickCanvas(page);
  await page.keyboard.press(HELP_KEY);
  const byKey = await h.until(() => h.sheetShown(page));
  await page.keyboard.press('Escape');
  await h.until(() => h.sheetGone(page));
  await page.keyboard.press(PREFIX);
  await page.keyboard.press('Shift+Slash');
  const byPrefix = await h.until(() => h.sheetShown(page));
  check(
    `terminal help: ${HELP_LABEL} opens the sheet; so does the prefix, then \`?\``,
    byKey && byPrefix,
    `${byKey} ${byPrefix}`,
  );
  const dark = await inDark(deps, page, h, () => shoot(page, 'terminal-help-03-sheet-pro-dark.png'));
  check('terminal help: the sheet follows Appearance → Dark (screenshot light and dark)', dark);
  await page.keyboard.press('Escape');
  await h.until(() => h.sheetGone(page));

  // ---- a key recorded in Settings → Shortcuts is the sheet's line ---------------------------------------------------
  await withSettings(
    ctx,
    base,
    async settings => {
      const field = settings.locator('[data-shortcut="terminal:split-right"] [data-shortcut-after]');
      await field.click();
      await settings.keyboard.press('v');
      // Kept: the row's reset is there to press (the key after the prefix is the person's now).
      await settings.waitForFunction(
        () =>
          document.querySelector('[data-shortcut="terminal:split-right"] button[aria-label^="Reset the shortcut"]')
            ?.disabled === false,
        null,
        { timeout: STEP_TIMEOUT_MS },
      );
    },
    'shortcuts',
  );
  await h.clickCanvas(page);
  await page.keyboard.press(HELP_KEY);
  await h.until(() => h.sheetShown(page));
  let overridden = '';
  const followed = await h.until(async () =>
    (overridden = await h.sheet(page).locator('[data-help-row="terminal:split-right"]').innerText()).includes(
      'prefix, then v',
    ),
  );
  check(
    'terminal help: `v` after the prefix recorded for Split right in Settings → Shortcuts — the sheet says «prefix, then v»',
    followed,
    overridden.replace(/\s+/g, ' '),
  );
  await page.keyboard.press('Escape');
  await withSettings(
    ctx,
    base,
    settings =>
      settings
        .locator('[data-shortcut="terminal:split-right"]')
        .getByRole('button', { name: 'Reset the shortcut for Split right' })
        .click(),
    'shortcuts',
  );

  // ---- the actions menu «⌄» by the keys ---------------------------------------------------------------------------
  const actions = f.locator('[data-toolbar="actions"]');
  await actions.click();
  const menu = f.getByRole('menu', { name: 'Terminal actions' });
  const menuShown = await h.until(() => menu.isVisible());
  const items = menuShown ? await menu.locator(':scope > [role="menuitem"]').count() : 0;
  await shoot(page, 'terminal-help-04-actions-menu.png');
  const panesBefore = await h.events(page, 'pane-opened');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const split = await h.until(async () => (await h.events(page, 'pane-opened')) === panesBefore + 1);
  const menuGone = await h.until(async () => (await menu.count()) === 0);
  const focusBack = await h.until(() => h.canvasFocused(page));
  check(
    'terminal help: «⌄» opens the actions menu (20 items); ↓ and Enter run Split right — a pane opens, the menu goes, the canvas has the keyboard',
    menuShown && items === 20 && split && menuGone && focusBack,
    `${items} items; split ${split}`,
  );
  await actions.click();
  await h.until(() => menu.isVisible());
  await menu.getByRole('menuitem', { name: /^Layout/ }).hover();
  const sub = f.locator('[data-help-submenu]');
  const subShown = await h.until(() => sub.isVisible());
  const schemas = subShown ? await sub.locator('[data-schema]').count() : 0;
  await shoot(page, 'terminal-help-05-layouts-submenu.png');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  check(
    'terminal help: «Layout ▸» opens the five layouts and «Next layout», each with its schema',
    subShown && schemas === 6,
    `${schemas} schemas`,
  );
  await h.until(async () => (await menu.count()) === 0);

  // ---- a pane's menu (drawn by the module): the page's items by the keys -------------------------------------------
  // The module says `menu` when its menu opens (and when it closes): one more, a menu is open.
  const menuEvents = await h.events(page, 'menu');
  await h.rightClickCanvas(page);
  await h.until(async () => (await h.events(page, 'menu')) > menuEvents);
  await h.frames(page);
  await shoot(page, 'terminal-help-06-pane-menu.png');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  const fromMenu = await h.until(() => h.sheetShown(page));
  await page.keyboard.press('Escape');
  await h.until(() => h.sheetGone(page));
  const menuAgain = await h.events(page, 'menu');
  await h.rightClickCanvas(page);
  await h.until(async () => (await h.events(page, 'menu')) > menuAgain);
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  const layouts = f.getByRole('menu', { name: 'Layout' });
  const layoutsShown = await h.until(() => layouts.isVisible());
  await page.keyboard.press('Escape');
  check(
    'terminal help: a pane’s menu — «Terminal help» (the last item) opens the sheet; «Layout ▸» opens the page’s submenu of layouts',
    fromMenu && layoutsShown,
    `${fromMenu} ${layoutsShown}`,
  );

  // ---- «Rename tab» by its key (the prefix, then `,`) ---------------------------------------------------------------
  await h.clickCanvas(page);
  await page.keyboard.press(PREFIX);
  await page.keyboard.press('Comma');
  const field = f.getByRole('textbox', { name: 'Tab name' });
  const fieldShown = await h.until(() => field.isVisible());
  if (fieldShown) {
    await field.fill('notes');
    await page.keyboard.press('Enter');
  }
  const renamed = await h.until(async () => {
    const workspace = await pageFrame(page).evaluate(() => sessionStorage.getItem('terminalWorkspace'));
    const { terminalLayouts } = await page.evaluate(() => chrome.storage.local.get('terminalLayouts'));
    return (terminalLayouts?.layouts?.[workspace]?.tabs ?? []).some(tab => tab.manualTitle === 'notes');
  }, 20_000);
  check(
    'terminal help: «Rename tab» (the prefix, then `,`) — a field «Tab name»; Enter names the tab (its kept layout says so)',
    fieldShown && renamed,
    `${fieldShown} ${renamed}`,
  );

  // ---- «Show the terminal toolbar» off: no toolbar on the open page; the help's key still opens the sheet -----------
  const toggle = () =>
    withSettings(
      ctx,
      base,
      settings => settings.locator('[data-setting="terminal-toolbar"]').getByRole('switch').click(),
      'terminal',
    );
  await toggle();
  const hidden = await h.until(async () => (await f.locator('[data-terminal-toolbar]').count()) === 0);
  await h.frames(page);
  await shoot(page, 'terminal-help-07-toolbar-hidden.png');
  await h.clickCanvas(page);
  await page.keyboard.press(HELP_KEY);
  const stillOpens = await h.until(() => h.sheetShown(page));
  await page.keyboard.press('Escape');
  await toggle();
  const again = await h.until(async () => (await f.locator('[data-terminal-toolbar]').count()) === 1);
  check(
    `terminal help: «Show the terminal toolbar» off in Settings → Terminal — the toolbar goes from the open page, ${HELP_LABEL} still opens the sheet; on — it is back`,
    hidden && stillOpens && again,
    `${hidden} ${stillOpens} ${again}`,
  );
  await page.close();

  // ---- the sheet in every language, with the spare -----------------------------------------------------------------
  const problems = {};
  const key = p => `${p.width}|${p.kind}|${p.selector}`;
  let known = null;
  try {
    for (const code of ['en', ...LANGUAGES.filter(c => c !== 'en')]) {
      // As the languages step chooses: the choice and its copy, which a page reads before its first render.
      await local(
        id,
        async choice => {
          localStorage.setItem('language-cache', choice);
          await chrome.storage.local.set({ language: choice });
        },
        code,
      );
      const found = [];
      // One page a language (its words are chosen when it loads), the sheet open, measured at each width.
      page = await h.open();
      await page.setViewportSize(WIDTHS[0]);
      if (await h.ready(page)) {
        await h.clickCanvas(page);
        await page.keyboard.press(HELP_KEY);
        const open = await h.until(() => h.sheetShown(page));
        if (!open) found.push({ width: WIDTHS[0].width, kind: 'the sheet did not open', selector: '', text: '' });
        await pageFrame(page).evaluate(widenWords, SPARE_EM);
        await pageFrame(page).evaluate(() => document.fonts.ready);
        for (const size of open ? WIDTHS : []) {
          await page.setViewportSize(size);
          await h.frames(page);
          for (const p of await pageFrame(page).evaluate(measurePage)) found.push({ ...p, width: size.width });
          if (size.width === WIDTHS[1].width) await shoot(page, `terminal-help-languages-${code}.png`);
        }
      } else found.push({ width: WIDTHS[0].width, kind: 'not ready', selector: '', text: '' });
      await page.close();
      if (known === null) {
        known = new Set(found.map(key));
        problems.en = found;
        check(
          `terminal help: the sheet fits in English at ${WIDTHS.map(w => w.width).join(' and ')} px with the spare (+5 %)`,
          found.length === 0,
          found
            .slice(0, 6)
            .map(p => `${p.width}: ${p.kind} — ${p.selector} «${p.text}»`)
            .join(' | '),
        );
        continue;
      }
      problems[code] = found.filter(p => !known.has(key(p)));
      check(
        `terminal help: ${code} — the sheet fits as in English, with the spare`,
        problems[code].length === 0,
        problems[code]
          .slice(0, 6)
          .map(p => `${p.width}: ${p.kind} — ${p.selector} «${p.text}»`)
          .join(' | '),
      );
    }
  } finally {
    await local(id, async () => {
      localStorage.removeItem('language-cache');
      await chrome.storage.local.remove('language');
    });
  }
  result.languages = problems;
};

export const runFreeHelpChecks = async (deps, freeId) => {
  const { check, shoot, report, freshMode, frameOf, local } = deps;
  const h = helpers(deps);
  const result = (report.terminalHelpFree = {});
  await freshMode({ terminal: 'allow' });
  await local(freeId, () => chrome.storage.local.set({ terminalToldHelp: true, terminalToldLifetime: true }));
  const page = await h.open(freeId);
  if (!(await h.ready(page))) {
    check('terminal help (free): the section allowed, the module ready', false);
    await page.close();
    return;
  }
  const f = frameOf(page);
  await h.clickCanvas(page);
  await page.keyboard.press(HELP_KEY);
  const opened = await h.until(() => h.sheetShown(page));
  const dimmed = await h.sheet(page).locator('[data-help-row][data-out]').count();
  const marks = await h.sheet(page).locator('[data-help-row] [data-pro-mark]').count();
  const quiet = opened ? (await h.sheet(page).locator('[data-help-pro]').innerText()).trim() : '';
  result.sheet = { dimmed, marks, quiet };
  await shoot(page, 'terminal-help-08-sheet-free-light.png');
  check(
    'terminal help (free): the sheet — 12 Pro items dimmed with their marks, and the quiet Pro line under it',
    opened && dimmed === 12 && marks === 12 && quiet === PRO_LINE,
    JSON.stringify(result.sheet),
  );
  const dark = await inDark({ ...deps, id: freeId }, page, h, () =>
    shoot(page, 'terminal-help-09-sheet-free-dark.png'),
  );
  check('terminal help (free): the sheet in the dark theme (screenshot)', dark);
  await page.keyboard.press('Escape');
  await h.until(() => h.sheetGone(page));

  // A layout of the actions menu: dimmed, with its mark; chosen, the quiet line instead of a layout.
  await f.locator('[data-toolbar="actions"]').click();
  const menu = f.getByRole('menu', { name: 'Terminal actions' });
  await h.until(() => menu.isVisible());
  const layoutItem = menu.getByRole('menuitem', { name: /^Layout/ });
  const outMarked =
    (await layoutItem.getAttribute('data-out')) === 'true' &&
    (await layoutItem.locator('[data-pro-mark]').count()) === 1;
  await layoutItem.hover();
  await h.until(() => f.locator('[data-help-submenu]').isVisible());
  await shoot(page, 'terminal-help-10-layouts-free.png');
  const layoutsBefore = await h.events(page, 'layout-changed');
  await f.locator('[data-help-submenu]').getByRole('menuitem', { name: /^Grid/ }).click();
  let notice = '';
  const said = await h.until(
    async () => (notice = (await f.locator('[data-terminal-notice]').innerText()).trim()) === LAYOUTS_LINE,
  );
  check(
    'terminal help (free): «Layout ▸» dimmed with its mark; Grid says «Ready-made terminal layouts are part of Pro.» and changes nothing',
    outMarked && said && (await h.events(page, 'layout-changed')) === layoutsBefore,
    `${outMarked}; ${notice}`,
  );
  await page.close();
};
