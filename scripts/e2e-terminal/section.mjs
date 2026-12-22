// The Terminal section in the built extension (step `terminal`, run by scripts/e2e-check.mjs): a browser of its own —
// Chrome for Testing without a window, a throwaway profile under .state/e2e/, the build's copy loaded by CDP — and the
// scripted companion of the Projects e2e (scripts/e2e-projects/fake-host.mjs, its terminal: ./terminalMethods.mjs),
// registered in that profile only. The section's iframe (the terminal page) reaches the companion through the service
// worker, as Projects does (`chrome.runtime.connect` from the iframe).
//
// The step walks the section whole in named parts (step 19, ./parts.mjs), from its states to the work in it; each part
// ends with its own check of no breach of the content security policy and no console error on the extension's pages:
//   states — every state of the section (no permission, a companion without the terminal, a peer it cannot tell, off,
//     allow, watch), the position moved from the section and by the person (`terminalPosition` commands), the module
//     loaded only for the workspace;
//   the terminal page — its own checks (../e2e-terminal.mjs), opened by its address once the terminal is allowed (the
//     module starts only then), on a companion whose shell says nothing (`terminalShell: 'quiet'`: the panes get their
//     sessions and stay as the checks drew them);
//   shell — the panes and the sessions (./sessions.mjs); program keys — what a key makes, the terminal's name, a
//     program's title (./keys.mjs); clipboard (./clipboard.mjs); links in the output (./links.mjs); images from a path
//     and their viewer (./images.mjs); settings — Settings → Terminal (./settings.mjs); layout — between visits
//     (./layout.mjs); sessions without a view — step 23 (./lost.mjs); attention — a program that wants it, step 25
//     (./attention.mjs); tool palette — double Shift in the pane (./palette.mjs); help — the terminal's toolbar, cheat sheet, menus and first line (./help.mjs); measurements
//     — frames and memory, not checks (./measure.mjs);
//   free: … — the free build (`edition:fixedFree`, built here): its off state, its Settings tab, layout, sessions
//     without a view, attention and help.
// With `alone` (--check, --repeat) the step takes the short way: the permission granted, then only the parts that hold
// the checks of TERMINAL_ALONE the name matches, each cut right after its check, as many times as asked. The lines about
// the sessions' lifetime and about the help take a row each over the workspace: they are closed before the checks that
// measure the workspace; ./layout.mjs and ./help.mjs show them.
//
// The clipboard is a recording stand-in in the terminal page (an init script of the page's frames): «Copy» is pressed,
// the person's clipboard is never written, nor read. Web Notifications and Web Audio are recording stand-ins in every
// frame from the start (nothing is shown, nothing sounds). Screenshots: terminal-section-*.png.

/* global document, window, location, chrome, addEventListener -- page.evaluate callbacks run in the pages */

import { installAttentionStubs, runAttentionChecks, runFreeAttentionChecks } from './attention.mjs';
import { runClipboardChecks } from './clipboard.mjs';
import { runFreeHelpChecks, runHelpChecks } from './help.mjs';
import { runFreeLayoutChecks, runLayoutChecks } from './layout.mjs';
import { runImageChecks } from './images.mjs';
import { runLinkChecks } from './links.mjs';
import { runFreeLostChecks, runLostChecks } from './lost.mjs';
import { runKeyChecks } from './keys.mjs';
import { runMeasurements } from './measure.mjs';
import { TERMINAL_ALONE, alonePart, startParts } from './parts.mjs';
import { runFreePaletteChecks, runPaletteChecks } from './palette.mjs';
import { runSessionChecks } from './sessions.mjs';
import { runFreeSettingsChecks, runSettingsChecks } from './settings.mjs';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checksVariant } from '../e2e-helpers.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '../..');
const HOST_NAME = 'dev.devtab.companion';
/** Only against a hang: the module is ~10 MB of wasm and gpui starts the browser's graphics first. */
const MODULE_TIMEOUT_MS = 60_000;
/** Only against a hang: a state the section reaches through the worker and the host. */
const STATE_TIMEOUT_MS = 20_000;

const NO_COMPANION =
  'The terminal runs in the DevTab.Dev Companion on your computer. Connect it in Projects to use the terminal.';

/**
 * The extension's copy in `dir`, loaded in `cdp`'s browser with `nativeMessaging` granted: installed once with it
 * required, then reloaded as built (Chrome keeps the grant) — the Projects e2e's way; its id.
 */
export const loadGranted = async (cdp, dir, granted = ['nativeMessaging']) => {
  const built = readFileSync(join(dir, 'manifest.json'), 'utf8');
  const manifest = JSON.parse(built);
  const load = async () => (await cdp.send('Extensions.loadUnpacked', { path: dir })).id;
  writeFileSync(
    join(dir, 'manifest.json'),
    JSON.stringify({
      ...manifest,
      permissions: [...manifest.permissions, ...granted],
      optional_permissions: manifest.optional_permissions.filter(p => !granted.includes(p)),
    }),
  );
  await load();
  writeFileSync(join(dir, 'manifest.json'), built);
  return load();
};

export const runTerminalSection = async ({
  chromium,
  dist,
  check: stepCheck,
  time,
  shoot,
  report,
  sleep,
  moduleChecks,
  alone = null,
}) => {
  const result = (report.terminalSection = { states: [] });
  const state = join(ROOT, '.state/e2e');
  mkdirSync(state, { recursive: true });
  const ext = join(state, 'terminal-ext');
  rmSync(ext, { recursive: true, force: true });
  cpSync(dist, ext, { recursive: true });
  const host = join(state, 'terminal-host');
  rmSync(host, { recursive: true, force: true });
  mkdirSync(host, { recursive: true });
  const profile = mkdtempSync(join(state, 'terminal-profile-'));

  // The fake host and how it is steered (scripts/e2e-projects/fake-host.mjs).
  const setMode = mode => {
    // A position moved earlier and the sessions are kept by the host's folder (as the companion keeps them): a new mode
    // starts afresh.
    rmSync(join(host, 'terminal-position'), { force: true });
    rmSync(join(host, 'terminal-sessions.json'), { force: true });
    writeFileSync(join(host, 'mode.json'), JSON.stringify({ mode: 'normal', ...mode }));
  };
  let commands = 0;
  const command = c => writeFileSync(join(host, `cmd-${String(++commands).padStart(4, '0')}.json`), JSON.stringify(c));
  // The host appends while the checks read: a line without its newline yet is still being written and is left for the
  // next read.
  const logOf = () =>
    existsSync(join(host, 'log.jsonl'))
      ? readFileSync(join(host, 'log.jsonl'), 'utf8')
          .split('\n')
          .slice(0, -1)
          .filter(Boolean)
          .map(line => JSON.parse(line))
      : [];
  const starts = () => logOf().filter(r => r.event === 'start').length;
  const alive = () => {
    const running = new Set();
    for (const r of logOf())
      if (r.event === 'start') running.add(r.pid);
      else if (r.event === 'exit') running.delete(r.pid);
    return running.size;
  };
  /** Polls `test` until it holds or the time is up (only against a hang); whether it held. */
  const until = async (test, ms = STATE_TIMEOUT_MS) => {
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
  /** The host set to `mode`, and the one running let go: the worker wins its port back from a host with the new mode. */
  const freshMode = async mode => {
    setMode(mode);
    if (!alive()) return;
    const before = starts();
    command({ exit: true });
    for (let i = 0; i < 100 && starts() <= before; i++) await sleep(100);
  };
  const wrapper = join(host, 'host.sh');
  writeFileSync(
    wrapper,
    `#!/bin/sh\nDEVTAB_FAKE_HOST_DIR='${host}' exec '${process.execPath}' '${join(ROOT, 'scripts/e2e-projects/fake-host.mjs')}' "$@"\n`,
    { mode: 0o755 },
  );
  setMode({ terminal: 'off' });

  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--enable-unsafe-extension-debugging', '--lang=en-US'],
    viewport: { width: 1440, height: 900 },
    colorScheme: 'light',
  });
  // The terminal page's clipboard: a recording stand-in, in every frame of every page of this browser.
  await ctx.addInitScript(() => {
    if (!location.pathname.endsWith('/src/terminal/index.html')) return;
    window.__copied = [];
    // The clipboard's step (./clipboard.mjs): every call with the page's time, and every trusted copy, cut or paste
    // event — the browser's own, which would carry the person's clipboard; the run expects none.
    const calls = (window.__clipboardCalls = []);
    const record = op => calls.push({ op, at: performance.now() });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: text => {
          window.__copied.push(text);
          record('writeText');
          return Promise.resolve();
        },
        readText: () => {
          record('readText');
          return Promise.resolve('stub clipboard text');
        },
        write: () => {
          record('write');
          return Promise.resolve();
        },
        read: () => {
          record('read');
          return Promise.resolve([]);
        },
      },
    });
    for (const type of ['copy', 'cut', 'paste'])
      addEventListener(type, event => event.isTrusted && record(`trusted ${type}`), true);
  });
  // Step 25: no real system notification and no sound, in any frame of any page of this browser.
  await installAttentionStubs(ctx);
  const errors = [];
  const registerHost = ids => {
    mkdirSync(join(profile, 'NativeMessagingHosts'), { recursive: true });
    writeFileSync(
      join(profile, 'NativeMessagingHosts', `${HOST_NAME}.json`),
      JSON.stringify({
        name: HOST_NAME,
        description: 'fake companion for the e2e',
        path: wrapper,
        type: 'stdio',
        allowed_origins: ids.map(id => `chrome-extension://${id}/`),
      }),
    );
  };

  const { run, check } = startParts({ ctx, check: stepCheck, report });
  try {
    const cdp = await ctx.browser().newBrowserCDPSession();
    let id = (await cdp.send('Extensions.loadUnpacked', { path: ext })).id;

    /** The main page at the Terminal section; the section's frame and what it shows. */
    const open = async (extension = id, hash = '#/terminal') => {
      const page = await ctx.newPage();
      page.on('console', m => m.type() === 'error' && errors.push(m.text()));
      page.on('pageerror', e => errors.push(String(e)));
      await page.goto(`chrome-extension://${extension}/src/app/index.html${hash}`);
      await page.locator('iframe[src*="/src/terminal/index.html"]').waitFor({ timeout: STATE_TIMEOUT_MS });
      return page;
    };
    const frameOf = page => page.frameLocator('iframe[src*="/src/terminal/index.html"]');
    const pageFrame = page => page.frames().find(f => f.url().endsWith('/src/terminal/index.html'));
    /** Waits until the section's frame shows `kind` (its <body data-section>); the frame's text then. */
    const reach = async (page, kind) => {
      const reached = await frameOf(page)
        .locator(`body[data-section="${kind}"]`)
        .waitFor({ state: 'attached', timeout: STATE_TIMEOUT_MS })
        .then(() => true)
        .catch(() => false);
      const text = reached ? await frameOf(page).locator('#section').innerText() : '';
      result.states.push({ kind, reached });
      return { reached, text: text.replace(/\s+/g, ' ').trim() };
    };
    /** The module is loaded and has painted: the page's workspace, and its placeholder taken away by the module. */
    const moduleReady = page =>
      frameOf(page)
        .locator('body[data-workspace] #placeholder[hidden]')
        .waitFor({ state: 'attached', timeout: MODULE_TIMEOUT_MS })
        .then(() => true)
        .catch(() => false);
    const canvases = async page =>
      (await pageFrame(page)?.evaluate(() => document.querySelectorAll('canvas').length)) ?? -1;
    /** `fn(arg)` in a page of the extension that is not the terminal's (its storage changed without a workspace). */
    const local = async (extension, fn, arg) => {
      const other = await ctx.newPage();
      try {
        await other.goto(`chrome-extension://${extension}/src/app/index.html#/`);
        return await other.evaluate(fn, arg);
      } finally {
        await other.close();
      }
    };
    /** The permission granted to the build's copy and the scripted companion registered for it. */
    const grant = async () => {
      id = await loadGranted(cdp, ext);
      registerHost([id]);
    };
    /** The free edition (`edition:fixedFree`), built, loaded with the permission and registered next to the full one. */
    let freeId = null;
    const buildFree = async () => {
      const freeDist = join(state, 'dist-free-terminal');
      const started = Date.now();
      const built = spawnSync('pnpm', ['exec', 'vite', 'build'], {
        cwd: join(ROOT, 'extension'),
        env: {
          ...process.env,
          CLI_CEB_DEV: 'false',
          DEVTAB_VARIANT: checksVariant('edition:fixedFree'),
          DEVTAB_OUT_DIR: freeDist,
        },
        encoding: 'utf8',
        timeout: 600_000,
      });
      writeFileSync(join(state, 'free-terminal-build.log'), `${built.stdout ?? ''}\n${built.stderr ?? ''}`);
      time('terminal section: the free build', Date.now() - started, 300_000);
      if (!check('terminal section (free): the free edition builds', built.status === 0, `exit ${built.status}`))
        return;
      const freeExt = join(state, 'terminal-ext-free');
      rmSync(freeExt, { recursive: true, force: true });
      cpSync(freeDist, freeExt, { recursive: true });
      freeId = await loadGranted(cdp, freeExt);
      registerHost([id, freeId]);
      // The help's first line takes a row too (./help.mjs shows it in the Pro build).
      await local(freeId, () => chrome.storage.local.set({ terminalToldHelp: true }));
    };

    const sessionDeps = {
      check,
      time,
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
    };
    const layoutDeps = { ...sessionDeps, local, id: null };
    const lostDeps = { ...sessionDeps, ctx, id: null };
    const attentionDeps = { ...layoutDeps, ctx, cdp };
    const helpDeps = {
      ctx,
      id: null,
      check,
      shoot,
      report,
      sleep,
      freshMode,
      open,
      frameOf,
      pageFrame,
      reach,
      moduleReady,
      local,
    };
    /** The deps with the full build's id as it is now (it changes once the permission is granted). */
    const withId = deps => ({ ...deps, id });

    // ---- the parts, in order: the section's states, the terminal page, then the work in the section ------------------
    const parts = {
      // No permission, a companion without the terminal, off, allow, the position moved on the way, watch.
      states: async () => {
        // ---- no permission: the sentence and «Open Projects», over the service worker from the iframe ---------------
        let page = await open();
        let seen = await reach(page, 'no-companion');
        check(
          'terminal section: without the permission — the companion’s sentence and «Open Projects»; the module not loaded',
          seen.reached &&
            seen.text.includes(NO_COMPANION) &&
            (await frameOf(page).getByRole('button', { name: 'Open Projects' }).isVisible()) &&
            (await canvases(page)) === 0 &&
            starts() === 0,
          seen.text.slice(0, 120),
        );
        await shoot(page, 'terminal-section-01-no-permission.png');
        await frameOf(page).getByRole('button', { name: 'Open Projects' }).click();
        const toProjects = await page
          .waitForFunction(() => location.hash === '#/projects', null, { timeout: STATE_TIMEOUT_MS })
          .then(() => true)
          .catch(() => false);
        check(
          'terminal section: «Open Projects» takes the main page to Projects',
          toProjects,
          await page.evaluate(() => location.hash),
        );
        await page.close();

        // ---- the permission granted, the host registered: a companion without the terminal ------------------------
        await grant();
        setMode({ terminal: false });
        page = await open();
        seen = await reach(page, 'old-companion');
        check(
          'terminal section: a companion without the terminal’s methods (`terminal: false`) — «This companion has no terminal yet…»',
          seen.reached && seen.text === 'This companion has no terminal yet. Update the companion to use it.',
          seen.text,
        );
        check(
          'terminal section: the iframe’s `chrome.runtime.connect` reaches the companion through the worker (one host, its `hello`)',
          starts() >= 1 && logOf().some(r => r.event === 'in' && r.type === 'hello'),
          `${starts()} host(s) started`,
        );
        await page.close();

        // ---- a peer the companion cannot tell (`peerKnown: false`): no terminal for this connection -----------------
        await freshMode({ terminal: 'allow', terminalPeerKnown: false });
        const peerMark = logOf().length;
        page = await open();
        seen = await reach(page, 'unsafe-peer');
        check(
          'terminal section: a peer the companion cannot tell (`peerKnown: false`) — «The companion can’t tell whether this connection comes from a sandbox…» with `devtab doctor`; no module, no `terminal.open`',
          seen.reached &&
            seen.text.includes('The companion can’t tell whether this connection comes from a sandbox') &&
            seen.text.includes('devtab doctor') &&
            (await canvases(page)) === 0 &&
            logOf()
              .slice(peerMark)
              .every(r => !(r.event === 'in' && r.method === 'terminal.open')),
          seen.text.slice(0, 200),
        );
        await shoot(page, 'terminal-section-01b-unknown-peer.png');
        await page.close();

        // ---- off, Pro: «Allow the terminal» → terminal.setPosition, then the workspace: its first pane opens its shell
        await freshMode({ terminal: 'off' });
        page = await open();
        seen = await reach(page, 'off');
        check(
          'terminal section: off, Pro — «Allow the terminal», what it means, «Only watch…»; no command to copy; no module',
          seen.reached &&
            seen.text.includes('The terminal is off on this computer.') &&
            seen.text.includes('Allow the terminal') &&
            seen.text.includes('Only watch sessions I start myself') &&
            (await frameOf(page).locator('[data-command]').count()) === 0 &&
            (await canvases(page)) === 0,
          seen.text.slice(0, 160),
        );
        await shoot(page, 'terminal-section-02-off-pro.png');
        await pageFrame(page).evaluate(() => (window.__sameDocument = true));
        const movesBefore = logOf().filter(r => r.event === 'terminal-position').length;
        const opens = () => logOf().filter(r => r.event === 'in' && r.method === 'terminal.open').length;
        await frameOf(page).getByRole('button', { name: 'Allow the terminal' }).click();
        seen = await reach(page, 'allow');
        const moved = logOf()
          .filter(r => r.event === 'terminal-position')
          .slice(movesBefore);
        const loadedAllow = await moduleReady(page);
        // The module's first pane, once measured, opens its shell (step 14): the workspace is not empty, no «New terminal».
        for (let i = 0; i < 100 && opens() === 0; i++) await sleep(100);
        check(
          'terminal section: «Allow the terminal» → `terminal.setPosition` (log.jsonl: off → allow, by the page), the module ready, its first pane’s shell opened (`terminal.open`)',
          seen.reached &&
            moved.length === 1 &&
            moved[0].before === 'off' &&
            moved[0].after === 'allow' &&
            moved[0].via === 'page' &&
            opens() === 1 &&
            (await frameOf(page).getByRole('button', { name: 'New terminal' }).count()) === 0 &&
            loadedAllow,
          `${JSON.stringify(moved)}; ${opens()} terminal.open`,
        );
        await shoot(page, 'terminal-section-03-allowed.png');

        // ---- moved by the person on the way: allow → off → watch → allow without a reload, the module loaded once ----
        command({ terminalPosition: 'off' });
        seen = await reach(page, 'off');
        check(
          'terminal section: `devtab terminal off` on the way (cmd) — the off state without a reload',
          seen.reached && (await pageFrame(page).evaluate(() => window.__sameDocument === true)),
          seen.text.slice(0, 80),
        );
        command({ terminalPosition: 'watch' });
        seen = await reach(page, 'watch');
        const loadedWatch = await moduleReady(page);
        // The pane whose session `off` ended keeps its line (step 14): the workspace is not empty, so no «No sessions…».
        check(
          'terminal section: watch — the strip «Watch only — typing is off…», «Turn off», the module ready; no session opened',
          seen.reached &&
            seen.text.includes('Watch only — typing is off. Start a session to watch with devtab run -- <program>') &&
            (await frameOf(page).getByRole('button', { name: 'Turn off' }).isVisible()) &&
            opens() === 1 &&
            loadedWatch,
          seen.text.slice(0, 160),
        );
        await shoot(page, 'terminal-section-04-watch.png');
        const beforeAllow = logOf().length;
        command({ terminalPosition: 'allow' });
        seen = await reach(page, 'allow');
        // A shell the page would open by itself goes with its answer to the move: the page reads the sessions again
        // (`terminal.state`) as it hears `terminal.changed`, and what it sends for the move is on the port by then.
        const reread = await until(() =>
          logOf()
            .slice(beforeAllow)
            .some(r => r.event === 'in' && r.method === 'terminal.state'),
        );
        check(
          'terminal section: allow again — the pane keeps its line (no new shell by itself), the module loaded once in all (one canvas), the same document',
          seen.reached &&
            reread &&
            opens() === 1 &&
            (await canvases(page)) === 1 &&
            (await pageFrame(page).evaluate(() => window.__sameDocument === true)),
          `${await canvases(page)} canvas(es); ${opens()} terminal.open; sessions read again ${reread}`,
        );
        const kept = await page.evaluate(() => chrome.storage.local.get('terminalLastSeen'));
        check(
          'terminal section: the page keeps what it saw last (`terminalLastSeen`) for the sidebar of every page',
          kept.terminalLastSeen?.position === 'allow' && kept.terminalLastSeen?.offer === 'full',
          JSON.stringify(kept),
        );
        await page.close();
      },

      // The terminal page's own checks, the terminal allowed (the module starts only then): the module, the colours,
      // the mouse and the menu, the workspace's tabs and tiles through `act`.
      'the terminal page': async () => {
        // The shell says nothing there, and the workspace's checks open more panes than the companion's 20 sessions.
        await freshMode({ terminal: 'allow', terminalShell: 'quiet', terminalLimits: { maxTerminalSessions: 40 } });
        // The help's first line takes a row too (./help.mjs shows it).
        await local(id, () => chrome.storage.local.set({ terminalToldLifetime: true, terminalToldHelp: true }));
        if (moduleChecks) await moduleChecks({ ctx, id, check });
      },

      // The panes and the companion's sessions (step 14): the shell, the credit, the question before closing, a
      // restarted companion, watch, the Chrome tab closed.
      shell: () => runSessionChecks(sessionDeps),

      // A program's keys (step 12) and the terminal's name (step 9) as the scripted companion reads them.
      'program keys': () => runKeyChecks(sessionDeps),

      // The tool palette over the section: double Shift in the pane, a tool in the modal, the pane's keyboard back.
      'tool palette': () => runPaletteChecks(withId(sessionDeps)),

      // The clipboard: copy, paste, the permission (step 15).
      clipboard: () => runClipboardChecks({ ...sessionDeps, cdp, id, ctx }),

      // Links in the output: the gesture, the menu's items, the companion's answers (step 21).
      links: () => runLinkChecks({ ...sessionDeps, ctx, id }),

      // Images from a path: the viewer's tab, the lines of the refusals (step 22).
      images: () => runImageChecks({ ...sessionDeps, ctx }),

      // Settings → Terminal (step 17): the tab, the position, the clipboard's question, the font on an open page.
      settings: () => runSettingsChecks({ ...sessionDeps, ctx, cdp, id }),

      // The layout between visits (step 16).
      layout: () => runLayoutChecks(withId(layoutDeps)),

      // Sessions without a view: the sessions' place, the time limit, a frozen page, the setting (step 23).
      'sessions without a view': () => runLostChecks(withId(lostDeps)),

      // A program that wants attention (step 25).
      attention: () => runAttentionChecks(withId(attentionDeps)),

      // The terminal's help: the toolbar, the cheat sheet, the menus, the first line, the setting.
      help: () => runHelpChecks(withId(helpDeps)),

      // Measurements, not checks: the frame with a full-screen program in 1 and 4 panes at 1600×960, the module's memory.
      measurements: () => runMeasurements(withId({ ...sessionDeps, ctx })),

      // The free build: off — the sentence, two commands with «Copy», the quiet Pro line; «Copy» recorded.
      'free: states': async () => {
        await buildFree();
        if (freeId === null) return;
        await freshMode({ terminal: 'off' });
        const page = await open(freeId);
        const seen = await reach(page, 'off');
        const commandsShown = await frameOf(page)
          .locator('[data-command]')
          .evaluateAll(list => list.map(c => c.getAttribute('data-command')));
        const quiet = seen.reached
          ? await frameOf(page).locator('[data-pro-line="terminalSwitchInPage"]').innerText()
          : '';
        check(
          'terminal section (free): off — the sentence, `devtab terminal allow` and `… watch` with «Copy», the quiet Pro line; no «Allow the terminal»',
          seen.reached &&
            seen.text.includes('To allow it, run in a terminal:') &&
            JSON.stringify(commandsShown) === JSON.stringify(['devtab terminal allow', 'devtab terminal watch']) &&
            quiet === 'Allowing the terminal from here is part of Pro.' &&
            (await frameOf(page).getByRole('button', { name: 'Allow the terminal' }).count()) === 0,
          `${JSON.stringify(commandsShown)}; ${quiet}`,
        );
        await shoot(page, 'terminal-section-05-off-free.png');
        const movesFree = logOf().filter(r => r.event === 'terminal-position').length;
        await frameOf(page)
          .locator('[data-command="devtab terminal allow"]')
          .getByRole('button', { name: 'Copy' })
          .click();
        const copied = await pageFrame(page).evaluate(() => window.__copied);
        check(
          'terminal section (free): «Copy» writes `devtab terminal allow` (the page’s writer, a stand-in here) and moves nothing',
          JSON.stringify(copied) === JSON.stringify(['devtab terminal allow']) &&
            logOf().filter(r => r.event === 'terminal-position').length === movesFree,
          JSON.stringify(copied),
        );
        await page.close();
      },

      // Settings → Terminal in the free build (step 17).
      'free: settings': () => runFreeSettingsChecks({ ctx, id: freeId, check, shoot }),

      // The layout between visits in the free build (step 16).
      'free: layout': () => runFreeLayoutChecks(withId(layoutDeps), freeId),

      // Sessions without a view in the free build (step 23).
      'free: sessions without a view': () => runFreeLostChecks(withId(lostDeps), freeId),

      // A program that wants attention in the free build (step 25).
      'free: attention': () => runFreeAttentionChecks(withId(attentionDeps), freeId),

      // The terminal's help in the free build: the dimmed Pro items, their marks, the quiet line.
      'free: help': () => runFreeHelpChecks(withId(helpDeps), freeId),

      // The tool palette in the free build: it opens; automatic copying is Pro's.
      'free: tool palette': () => runFreePaletteChecks({ ...withId(helpDeps), ctx }, freeId),
    };

    if (alone) {
      // ---- checks alone, repeated (--check, --repeat): the short way, then the part of each, cut after it ------------
      const chosen = TERMINAL_ALONE.filter(name => name.includes(alone.check));
      await grant();
      for (let round = 0; round < alone.repeat; round++)
        for (const name of chosen) {
          const part = alonePart(name);
          if (part.startsWith('free:') && freeId === null) await buildFree();
          if (part.startsWith('free:') && freeId === null) break;
          // The lines about the sessions' lifetime and the help take a row each: closed, as the parts before leave them.
          await local(id, () => chrome.storage.local.set({ terminalToldLifetime: true, terminalToldHelp: true }));
          await run(part, parts[part], { cut: name });
        }
    } else
      for (const [name, part] of Object.entries(parts)) {
        // The free build's parts need it built (its first part builds it).
        if (name.startsWith('free:') && name !== 'free: states' && freeId === null) continue;
        await run(name, part);
      }
  } finally {
    result.hostLog = logOf().length;
    await ctx.close();
    rmSync(profile, { recursive: true, force: true });
  }
  stepCheck('terminal section: no console error or page error', errors.length === 0, errors.join(' | '));
};
