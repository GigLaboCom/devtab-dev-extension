// The terminal against the REAL companion (step 19, part B), when its tree is built next to this one: run by
// ../e2e-terminal.mjs after the parts of the scripted companion, with `--real-companion=<the companion's tree>` or
// DEVTAB_COMPANION_DIR. Without either, or without `devtab-host`, `devtabd` and `devtab` in the tree's target/debug,
// the part says «real companion: not built, skipped» and nothing runs (AGENTS.md: a check that needs something from
// outside runs only when it is there).
//
// Everything lives in temporary folders, as the companion's own tests run it (its crates/devtabd/tests/e2e_browser.rs,
// docs/development.md): a home of its own (`HOME`; the companion keeps its state under ~/.local/share/devtab), the
// clock from a file (`DEVTAB_TEST_CLOCK`, a debug build's; empty — the system's clock, so the output's pieces flow),
// `SHELL=/bin/sh`, no folder of browsers (`DEVTAB_APPLICATIONS`), and stand-ins that refuse for `systemctl` and the
// relay's way to start the companion (`DEVTAB_LAUNCHCTL`): nothing is registered with the system, and the person's
// companion, its sockets and files are never touched. `devtabd` is started here; the relay (`devtab-host`) is what
// Chrome for Testing starts from the host's manifest in the throwaway profile's NativeMessagingHosts/, allowed for the
// build's copy alone (`host.toml` of the temporary home). Then: `devtab terminal allow`; the section's first pane opens
// `sh` (its prompt); `echo ok`; a red word (the pane's text, and its pixels); `stty size` is the pane's grid; the Chrome
// tab closed and the section opened again — the screen back; `devtab terminal off` — the section off, and back in
// `watch` the pane's line of the ended session; the home's action journal has `terminal-set`, `terminal.open` and
// `terminal.attach` without a byte typed or a path. Nothing is left running. A part that does not come up (the relay
// refused, no host found, Chrome not starting it) is not passed over: its failed check says what and where.
// Screenshots: terminal-real-*.png.

/* global document -- page.evaluate callbacks run in the pages */

import { installAttentionStubs } from './attention.mjs';
import { runRealPathChecks } from './links.mjs';
import { loadGranted } from './section.mjs';
import { decodePng } from './png.mjs';
import { spawn, spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const HOST_NAME = 'dev.devtab.companion';
const BINARIES = ['devtab-host', 'devtabd', 'devtab'];
/** Only against a hang: the companion's start, a state the section reaches, the shell's answer. */
const STEP_TIMEOUT_MS = 20_000;
/** Only against a hang: the module is ~10 MB of wasm and gpui starts the browser's graphics first. */
const MODULE_TIMEOUT_MS = 60_000;

/** The companion's tree the run names (the flag, else DEVTAB_COMPANION_DIR), or null. */
export const companionTree = flag => {
  const dir = flag ?? process.env.DEVTAB_COMPANION_DIR;
  return dir ? resolve(dir) : null;
};

/** The processes whose environment has this home (the companion, its relays, its shells): their pids. */
export const runningIn = home => {
  if (process.platform === 'darwin') {
    // No /proc: `ps` with each process's environment after its command.
    const listed = spawnSync('ps', ['-axeww', '-o', 'pid=,command='], { encoding: 'utf8' }).stdout ?? '';
    return listed
      .split('\n')
      .filter(line => line.includes(`HOME=${home} `) || line.endsWith(`HOME=${home}`))
      .map(line => Number(line.trim().split(/\s+/)[0]))
      .filter(pid => pid !== process.pid);
  }
  const found = [];
  for (const entry of readdirSync('/proc')) {
    if (!/^\d+$/.test(entry)) continue;
    try {
      const environ = readFileSync(`/proc/${entry}/environ`, 'utf8').split('\0');
      if (environ.includes(`HOME=${home}`)) found.push(Number(entry));
    } catch {
      // gone, or not ours
    }
  }
  return found;
};

export const runRealCompanion = async ({ chromium, dist, check, time, shoot, report, sleep, companion }) => {
  const tree = companionTree(companion);
  const bin = tree ? join(tree, 'target/debug') : null;
  if (!bin || !BINARIES.every(name => existsSync(join(bin, name)))) {
    console.log('real companion: not built, skipped');
    report.terminalReal = { skipped: tree ? `no ${BINARIES.join(', ')} in ${bin}` : 'no tree named' };
    return;
  }
  if (process.platform !== 'linux' && process.platform !== 'darwin') {
    console.log(`real companion: the part runs on Linux and macOS only (here ${process.platform}), skipped`);
    report.terminalReal = { skipped: process.platform };
    return;
  }
  const result = (report.terminalReal = { steps: [] });
  /** Where the part got to: the last step named is the one that did not come up when a check fails. */
  const step = name => result.steps.push(name);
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

  // ---- the temporary home, its state, the stand-ins -----------------------------------------------------------------
  const scratch = mkdtempSync(join(tmpdir(), 'devtab-e2e-real-'));
  const home = join(scratch, 'home');
  // The companion's state folder in a home (its STATE_IN_HOME): macOS keeps it under Library.
  const data = join(
    home,
    process.platform === 'darwin' ? 'Library/Application Support/DevTab.Dev' : '.local/share/devtab',
  );
  const stand = join(scratch, 'bin');
  const clock = join(scratch, 'clock');
  for (const dir of [data, stand, join(scratch, 'Applications')]) mkdirSync(dir, { recursive: true });
  writeFileSync(clock, '');
  writeFileSync(join(data, 'config.toml'), 'version = 1\n');
  // `systemctl` refuses: nothing is started or enabled in the person's session.
  writeFileSync(join(stand, 'systemctl'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  const env = {
    HOME: home,
    PATH: `${stand}:/usr/bin:/bin`,
    SHELL: '/bin/sh',
    LANG: 'C.UTF-8',
    DEVTAB_TEST_CLOCK: clock,
    DEVTAB_APPLICATIONS: join(scratch, 'Applications'),
    DEVTAB_LAUNCHCTL: '/usr/bin/false',
  };
  const devtab = (...args) => spawnSync(join(bin, 'devtab'), args, { env, encoding: 'utf8', timeout: STEP_TIMEOUT_MS });
  const journal = () =>
    existsSync(join(data, 'journal/actions.jsonl'))
      ? readFileSync(join(data, 'journal/actions.jsonl'), 'utf8')
          .split('\n')
          .filter(Boolean)
          .map(line => JSON.parse(line))
      : [];

  // ---- the companion started in it ------------------------------------------------------------------------------------
  step('devtabd starts in the temporary home');
  const daemon = spawn(join(bin, 'devtabd'), [], {
    env,
    cwd: home,
    stdio: ['ignore', 'ignore', 'ignore'],
  });
  let exited = null;
  daemon.on('exit', code => (exited = code));
  let ctx = null;
  let profile = null;
  try {
    const status = () => devtab('status').stdout ?? '';
    const up = await until(() => exited === null && /server\s+running/.test(status()));
    if (
      !check(
        'terminal real companion: `devtabd` starts in a temporary home (`devtab status`: server running)',
        up,
        up ? '' : `devtabd exit ${exited}; ${status().replace(/\s+/g, ' ').slice(0, 200)}`,
      )
    )
      return;

    step('devtab terminal allow');
    const allowed = devtab('terminal', 'allow');
    if (
      !check(
        'terminal real companion: `devtab terminal allow` in that home (its admin.sock)',
        allowed.status === 0 && allowed.stdout.startsWith('Terminal: allowed.'),
        `exit ${allowed.status}; ${(allowed.stdout + allowed.stderr).trim().slice(0, 200)}`,
      )
    )
      return;

    // ---- Chrome for Testing with the build's copy and the relay's manifest in its throwaway profile -----------------
    step('Chrome starts with the extension and the host’s manifest');
    const state = join(ROOT, '.state/e2e');
    mkdirSync(state, { recursive: true });
    const ext = join(state, 'real-ext');
    rmSync(ext, { recursive: true, force: true });
    cpSync(dist, ext, { recursive: true });
    profile = mkdtempSync(join(state, 'real-profile-'));
    ctx = await chromium.launchPersistentContext(profile, {
      channel: 'chromium',
      headless: true,
      ignoreDefaultArgs: ['--disable-extensions'],
      args: ['--enable-unsafe-extension-debugging', '--lang=en-US'],
      viewport: { width: 1440, height: 900 },
      colorScheme: 'light',
    });
    // No real clipboard in any frame (a stand-in that keeps nothing), no real notification or sound (step 25's
    // recording stand-ins).
    await ctx.addInitScript(() => {
      const quiet = () => Promise.resolve();
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: quiet, readText: () => Promise.resolve(''), write: quiet, read: () => Promise.resolve([]) },
      });
    });
    await installAttentionStubs(ctx);
    const errors = [];
    const cdp = await ctx.browser().newBrowserCDPSession();
    const id = await loadGranted(cdp, ext);
    const origin = `chrome-extension://${id}/`;
    writeFileSync(join(data, 'host.toml'), `allowed_origins = ["${origin}"]\nmanifests = []\n`);
    // The relay is the tree's own binary (the companion asks that its peer be the `devtab-host` next to `devtabd`).
    const wrapper = join(scratch, 'host.sh');
    writeFileSync(
      wrapper,
      `#!/bin/sh\nHOME='${home}' DEVTAB_TEST_CLOCK='${clock}' DEVTAB_LAUNCHCTL=/usr/bin/false exec '${join(bin, 'devtab-host')}' "$@"\n`,
      { mode: 0o755 },
    );
    mkdirSync(join(profile, 'NativeMessagingHosts'), { recursive: true });
    writeFileSync(
      join(profile, 'NativeMessagingHosts', `${HOST_NAME}.json`),
      JSON.stringify({
        name: HOST_NAME,
        description: 'the companion of the e2e, in a temporary home',
        path: wrapper,
        type: 'stdio',
        allowed_origins: [origin],
      }),
    );

    const open = async () => {
      const page = await ctx.newPage();
      page.on('console', m => m.type() === 'error' && errors.push(m.text()));
      page.on('pageerror', e => errors.push(String(e)));
      await page.goto(`chrome-extension://${id}/src/app/index.html#/terminal`);
      await page.locator('iframe[src*="/src/terminal/index.html"]').waitFor({ timeout: STEP_TIMEOUT_MS });
      return page;
    };
    const frameOf = page => page.frameLocator('iframe[src*="/src/terminal/index.html"]');
    const pageFrame = page => page.frames().find(f => f.url().endsWith('/src/terminal/index.html'));
    const reach = async (page, kind) => {
      const reached = await frameOf(page)
        .locator(`body[data-section="${kind}"]`)
        .waitFor({ state: 'attached', timeout: STEP_TIMEOUT_MS })
        .then(() => true)
        .catch(() => false);
      const text = await frameOf(page)
        .locator('#section')
        .innerText()
        .catch(() => '');
      return { reached, text: text.replace(/\s+/g, ' ').trim() };
    };
    const sectionKind = page =>
      frameOf(page)
        .locator('body')
        .getAttribute('data-section')
        .catch(() => null);
    const ready = async page =>
      (await frameOf(page)
        .locator('body[data-workspace] #placeholder[hidden]')
        .waitFor({ state: 'attached', timeout: MODULE_TIMEOUT_MS })
        .then(() => true)
        .catch(() => false)) &&
      (await pageFrame(page).evaluate(async () => {
        if (globalThis.__term) return true;
        const queue = [...document.querySelectorAll('script[src]')].map(script => script.src);
        const seen = new Set();
        while (queue.length > 0 && seen.size < 500) {
          const url = queue.shift();
          if (seen.has(url)) continue;
          seen.add(url);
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
    const focused = async page =>
      JSON.parse(await pageFrame(page).evaluate(() => globalThis.__term.state())).focusedPane;
    const lines = async (page, pane) =>
      (await pageFrame(page).evaluate(p => globalThis.__term.pane_text(p), pane))
        .split('\n')
        .map(line => line.trimEnd());
    const gridOf = (page, pane) =>
      pageFrame(page).evaluate(p => {
        const m = globalThis.__term;
        m.pane_take_replies(p);
        m.pane_feed(p, new TextEncoder().encode('\x1b[18t'), performance.now());
        const [, rows, columns] = /\[8;(\d+);(\d+)t/.exec(String.fromCharCode(...m.pane_take_replies(p))) ?? [];
        return { columns: +columns, rows: +rows };
      }, pane);
    const clickCanvas = async page => {
      const canvas = frameOf(page).locator('canvas');
      const box = await canvas.boundingBox();
      await canvas.click({ position: { x: Math.round(box.width / 2), y: Math.round(box.height / 2) } });
    };
    const typeLine = async (page, line) => {
      await page.keyboard.type(line);
      await page.keyboard.press('Enter');
    };
    /** The prompt of `sh`: a last line `$` (dash, /etc/profile), `sh-…$`, or macOS's `host:dir user$` (bash 3.2 as sh). */
    const prompted = async (page, pane) =>
      /(^|sh-[\w.]+|:\S+ \S+)\$$/.test((await lines(page, pane)).filter(Boolean).at(-1) ?? '');
    /** The bottom of the canvas, where a pane's line of an ended session is drawn, as PNG bytes. */
    const bottom = async page => {
      const box = await frameOf(page).locator('canvas').boundingBox();
      return (
        await page.screenshot({
          clip: { x: Math.round(box.x), y: Math.round(box.y + box.height - 28), width: 240, height: 24 },
        })
      ).toString('base64');
    };

    // ---- the section allowed: the first pane opens `sh` in the temporary home ----------------------------------------
    step('the section reaches the companion through the relay');
    let page = await open();
    const opened = Date.now();
    let seen = await reach(page, 'allow');
    if (
      !check(
        'terminal real companion: the section reaches the real companion through the relay Chrome starts — the terminal allowed',
        seen.reached,
        seen.reached ? '' : `the section shows ${await sectionKind(page)}: ${seen.text.slice(0, 200)}`,
      )
    )
      return;
    step('the first pane opens sh');
    const loaded = await ready(page);
    let pane = loaded ? await focused(page) : null;
    const prompt = loaded && (await until(async () => (pane = await focused(page)) !== null && prompted(page, pane)));
    time(
      'terminal real companion: from the section to `sh`’s first prompt (a measurement)',
      Date.now() - opened,
      5_000,
    );
    check(
      'terminal real companion: the first pane opens `sh` of the companion (`terminal.open`) — its prompt `$ `',
      prompt,
      JSON.stringify(pane === null ? null : (await lines(page, pane)).filter(Boolean).slice(-2)),
    );
    if (!prompt) return;
    await shoot(page, 'terminal-real-01-prompt.png');

    // ---- echo, a red word, the size ------------------------------------------------------------------------------------
    await clickCanvas(page);
    await typeLine(page, 'echo ok');
    const ok = await until(async () => (await lines(page, pane)).includes('ok'));
    check(
      'terminal real companion: `echo ok` and Enter — `ok` on its own line',
      ok,
      (await lines(page, pane)).filter(Boolean).slice(-3).join(' / '),
    );
    await typeLine(page, "printf '\\033[31mred\\033[0m\\n'");
    const red = await until(async () => (await lines(page, pane)).includes('red'));
    // Its pixels: on the row of `red`, the palette's red (a pixel far redder than green and blue).
    const row = (await lines(page, pane)).lastIndexOf('red');
    const { line: lineHeight } = JSON.parse(await pageFrame(page).evaluate(() => globalThis.__term.stats())).grid;
    const box = await frameOf(page).locator('canvas').boundingBox();
    const image = decodePng(
      await page.screenshot({
        clip: {
          x: Math.round(box.x),
          y: Math.round(box.y + 30 + 4 + row * lineHeight),
          width: 200,
          height: Math.ceil(lineHeight),
        },
      }),
    );
    let reddest = [0, 0, 0];
    for (let x = 0; x < image.width; x++)
      for (let y = 0; y < image.height; y++) {
        const [r, g, b] = image.at(x, y);
        if (r - Math.max(g, b) > reddest[0] - Math.max(reddest[1], reddest[2])) reddest = [r, g, b];
      }
    const isRed = reddest[0] - Math.max(reddest[1], reddest[2]) > 80;
    await shoot(page, 'terminal-real-02-red.png');
    check(
      "terminal real companion: `printf '\\033[31mred\\033[0m'` — `red` in the pane, its cells red (the screenshot’s pixels)",
      red && isRed,
      `row ${row}; the reddest pixel rgb(${reddest.join(', ')})`,
    );
    // The size the pseudo-terminal has follows the pane's grid `RESIZE_SETTLE_MS` after its last change: asked again
    // until both agree (each answer is the shell's, read from the pane), or five times.
    let asked = 0;
    let said = null;
    let grid = null;
    for (; asked < 5; asked++) {
      grid = await gridOf(page, pane);
      const marker = `size-${asked}`;
      await typeLine(page, `echo ${marker} $(stty size)`);
      await until(async () => (await lines(page, pane)).some(l => l.startsWith(`${marker} `)));
      said = (await lines(page, pane)).find(l => l.startsWith(`${marker} `))?.slice(marker.length + 1) ?? null;
      if (said === `${grid.rows} ${grid.columns}`) break;
    }
    result.size = { grid, said, asked: asked + 1 };
    check(
      'terminal real companion: `stty size` — the pseudo-terminal’s rows and columns are the pane’s grid',
      said === `${grid?.rows} ${grid?.columns}`,
      JSON.stringify(result.size),
    );

    // ---- the Chrome tab closed and the section opened again: the screen back ---------------------------------------
    step('the section opened again after its tab closed');
    await page.close();
    page = await open();
    seen = await reach(page, 'allow');
    const back = seen.reached && (await ready(page));
    pane = back ? await focused(page) : null;
    const restored =
      back &&
      (await until(async () => {
        pane = await focused(page);
        const now = pane === null ? [] : await lines(page, pane);
        return now.includes('ok') && now.includes('red');
      }));
    await shoot(page, 'terminal-real-03-restored.png');
    check(
      'terminal real companion: the Chrome tab closed, the section opened again — the same screen (`ok`, `red`), attached to the session',
      restored,
      JSON.stringify(pane === null ? null : (await lines(page, pane)).filter(Boolean).slice(-4)),
    );

    // ---- paths with blanks: the owner's screenshot path, walked by terminal.findPath in the temporary home ---------
    step('paths with blanks');
    result.paths = await runRealPathChecks({
      ctx,
      page,
      frame: pageFrame(page),
      pane,
      lines,
      typeLine,
      home,
      check,
      shoot,
      until,
      sleep,
    });

    // ---- `devtab terminal off`: the section off; back in watch, the pane's line of the ended session ---------------
    step('devtab terminal off');
    const before = await bottom(page);
    const off = devtab('terminal', 'off');
    seen = await reach(page, 'off');
    await shoot(page, 'terminal-real-04-off.png');
    const watch = devtab('terminal', 'watch');
    const watching = (await reach(page, 'watch')).reached;
    const line = watching && (await until(async () => (await bottom(page)) !== before));
    await shoot(page, 'terminal-real-05-off-line.png');
    check(
      'terminal real companion: `devtab terminal off` — the section off («The terminal is off on this computer.»); `watch` again — the pane with the line of the session the switch ended («The terminal was turned off…», drawn: the bottom’s pixels change)',
      off.status === 0 &&
        seen.reached &&
        seen.text.includes('The terminal is off on this computer.') &&
        watch.status === 0 &&
        line,
      `off exit ${off.status}, ${seen.text.slice(0, 80)}; watch exit ${watch.status}; the line drawn ${line}`,
    );
    await page.close();

    // ---- the home's action journal: what happened, without a byte or a path ----------------------------------------
    step('the action journal');
    const records = journal();
    const named = (channel, method) => records.filter(r => r.channel === channel && r.method === method);
    const raw = existsSync(join(data, 'journal/actions.jsonl'))
      ? readFileSync(join(data, 'journal/actions.jsonl'), 'utf8')
      : '';
    const leaks = ['echo ok', 'printf', 'stty', home, scratch].filter(text => raw.includes(text));
    result.journal = {
      lines: records.length,
      terminalSet: named('devtab', 'terminal-set').length,
      open: named('browser', 'terminal.open').length,
      attach: named('browser', 'terminal.attach').length,
      leaks,
    };
    check(
      'terminal real companion: the action journal of the home — `terminal-set`, `terminal.open`, `terminal.attach`; no byte typed, no path',
      result.journal.terminalSet >= 1 &&
        result.journal.open >= 1 &&
        result.journal.attach >= 1 &&
        named('browser', 'terminal.attach').every(r => typeof (r.detail?.bytes ?? 0) === 'number') &&
        leaks.length === 0,
      JSON.stringify(result.journal),
    );
    check('terminal real companion: no console error or page error', errors.length === 0, errors.join(' | '));
  } catch (error) {
    check(
      `terminal real companion: the part ran to its end (at «${result.steps.at(-1)}»)`,
      false,
      String(error?.stack ?? error),
    );
  } finally {
    result.reached = result.steps.at(-1);
    if (ctx) await ctx.close().catch(() => undefined);
    if (profile) rmSync(profile, { recursive: true, force: true });
    if (exited === null) {
      devtab('stop');
      const stopped = await until(() => exited !== null, 10_000);
      if (!stopped) daemon.kill('SIGKILL');
    }
    // The relays end with Chrome, the shells with their sessions: nothing of this home is left.
    const gone = await until(() => runningIn(home).length === 0, 10_000);
    const left = runningIn(home);
    for (const pid of left) {
      try {
        process.kill(pid, 'SIGKILL');
      } catch {
        // gone meanwhile
      }
    }
    check(
      'terminal real companion: nothing of the temporary home left running (devtabd, its relays and shells)',
      gone,
      left
        .map(
          pid =>
            `${pid} ${(() => {
              try {
                return process.platform === 'linux' ? readlinkSync(`/proc/${pid}/exe`) : '?';
              } catch {
                return '?';
              }
            })()}`,
        )
        .join(', '),
    );
    rmSync(scratch, { recursive: true, force: true });
  }
};
