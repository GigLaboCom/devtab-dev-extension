// The stage of a manual film: the released companion, for real, in a temporary home with the demo world in it
// (world.yaml), and the released extension in Chrome for Testing without a window, connected to it over Native Messaging
// as a person's is. The capture (capture.mjs) gets the page and the hands of the stage; everything is taken down after.
//
// Nothing of the person whose computer this is takes part. `devtabd` runs in a sandbox (`sandbox-exec`): it writes nothing
// in their home, reads nothing of their own companion, starts neither `launchctl` nor `open`, registers nothing with
// Launch Services and reaches no address but this computer's. The relay and `devtab` cannot be in one — the companion
// refuses a sandboxed caller — but they only talk to the socket in the temporary home, and the relay, which would ask
// launchd for a companion it does not reach, finds that it has just asked (`kickstart.stamp`). The companion's programs
// are copies. Only what was started here is stopped, by its process id.

/* global navigator -- the init script runs in the pages */

import { spawn, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { homedir, hostname, tmpdir, userInfo } from 'node:os';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { loadGranted } from '../e2e-terminal/section.mjs';
import { loadPlaywright } from '../e2e-tours.mjs';
import { sleep, until } from '../promo/studio/stage.mjs';
import { ROOT } from '../tool-docs/lib.mjs';
import { DPR, PAGE } from './timeline.mjs';
import { WORLD } from './world.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const HOST = 'dev.devtab.companion';

const sandbox = `(version 1)
(allow default)
(deny process-exec (literal "/bin/launchctl") (literal "/usr/bin/open"))
(deny mach-lookup (global-name "com.apple.lsd.modifydb"))
(deny network-outbound (remote ip "*:*"))
(allow network-outbound (remote ip "localhost:*"))
(deny file-write* (subpath ${JSON.stringify(homedir())}))
(deny file-read* (subpath ${JSON.stringify(join(homedir(), 'Library/Application Support/DevTab.Dev'))}))
`;

/**
 * What must never stand in a frame: the home folder and the names of the person and the computer that film, and the
 * temporary home (a person's would be /Users/<name>, the page shows ~).
 */
export const privateWords = scratch =>
  [homedir(), userInfo().username, hostname().replace(/\.local$/, ''), scratch].filter(w => w.length > 2);

/** The private words a text has, as whole words without case. */
export const privateIn = (text, words) =>
  words.filter(w => new RegExp(`(^|[^\\p{L}\\p{N}])${w.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')}($|[^\\p{L}\\p{N}])`, 'iu').test(text));

/** Chrome for Testing names itself Chromium; the page of a person's Chrome says Chrome (runs in every page). */
const asChrome = () => {
  const brands = navigator.userAgentData?.brands;
  if (brands)
    Object.defineProperty(Object.getPrototypeOf(navigator.userAgentData), 'brands', {
      get: () => [...brands.filter(b => b.brand !== 'Google Chrome'), { brand: 'Google Chrome', version: brands[0].version }],
    });
};

/** The demo world's folders and repositories, written into `home`. */
const makeWorld = (home, run) => {
  for (const name of WORLD.home) mkdirSync(join(home, name), { recursive: true });
  for (const [name, files] of Object.entries(WORLD.repositories)) {
    const root = join(home, 'code', name);
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), text);
    }
    const git = (...args) => run('/usr/bin/git', args, root);
    git('init', '-q', '--template=');
    git('symbolic-ref', 'HEAD', 'refs/heads/main');
    git('config', 'user.name', WORLD.author.name);
    git('config', 'user.email', WORLD.author.email);
    git('config', 'commit.gpgsign', 'false');
    git('add', '-A');
    git('commit', '-q', '-m', `Start ${name}`);
  }
};

/**
 * Runs `film({ page, context, home, profile, devtab, run, windows, hidden })` on a stage of its own for the scenario's `world` in the
 * language `code`. `windows.asked` is called when the companion asks for a window of the system, with what it says and
 * a function that answers. `hidden`: the words no frame may show.
 */
export const onStage = async ({ world, code, extension, companion }, film) => {
  const { chromium } = loadPlaywright();
  const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'devtab-manual-')));
  const home = join(scratch, 'home');
  const data = join(home, 'Library/Application Support/DevTab.Dev');
  const programs = join(scratch, 'bin');
  for (const dir of [data, programs, join(scratch, 'Applications')]) mkdirSync(dir, { recursive: true });
  for (const program of ['devtab', 'devtabd', 'devtab-host'])
    copyFileSync(join(companion, program), join(programs, program));
  // The server's git, by its second name, as an installed companion has it.
  symlinkSync('devtab', join(programs, 'devtab-git'));
  // Nothing is asked about updates.
  writeFileSync(join(data, 'config.toml'), 'version = 1\n\n[update]\nmode = "off"\n');
  writeFileSync(join(scratch, 'sandbox.sb'), sandbox);
  const env = {
    HOME: home,
    PATH: `${programs}:/usr/bin:/bin`,
    SHELL: '/bin/sh',
    LANG: 'C.UTF-8',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_DATE: WORLD.date,
    GIT_COMMITTER_DATE: WORLD.date,
    // A debug build reads these besides: nothing is asked of launchd, no applications are looked at.
    DEVTAB_LAUNCHCTL: '/usr/bin/false',
    DEVTAB_APPLICATIONS: join(scratch, 'Applications'),
  };
  /** A command in the temporary home; it must succeed. */
  const run = (command, args, cwd = home) => {
    const r = spawnSync(command, args, { env, cwd, encoding: 'utf8', timeout: 60_000 });
    if (r.status !== 0)
      throw new Error(`${command.split('/').at(-1)} ${args.join(' ')}: ${r.stdout}${r.stderr}${r.error ?? ''}`);
    return r.stdout;
  };
  const devtab = (args, cwd) => run(join(programs, 'devtab'), args, cwd);
  const state = join(ROOT, '.state/manual-films');
  const contexts = [];
  const profiles = [];
  let bar = null;
  let daemon = null;
  try {
    makeWorld(home, run);
    daemon = spawn('/usr/bin/sandbox-exec', ['-f', join(scratch, 'sandbox.sb'), join(programs, 'devtabd')], {
      env,
      cwd: home,
      stdio: 'ignore',
    });
    await until('devtabd', () => existsSync(join(data, 'run/admin.sock')));
    await until('its server', () => devtab(['profile', 'list']) !== null);
    writeFileSync(join(data, 'run/kickstart.stamp'), String(Date.parse('2100-01-01') / 1000));

    // ---- the browsers -----------------------------------------------------------------------------------------------
    // The extension as people have it, a copy: `nativeMessaging` is granted by installing it once with it required.
    const ext = join(scratch, 'extension');
    cpSync(extension, ext, { recursive: true });
    const wrapper = join(scratch, 'host.sh');
    writeFileSync(
      wrapper,
      `#!/bin/sh\nHOME='${home}' DEVTAB_LAUNCHCTL=/usr/bin/false exec '${join(programs, 'devtab-host')}' "$@"\n`,
      { mode: 0o755 },
    );
    mkdirSync(state, { recursive: true });
    const locale = code === 'en' ? 'en-US' : code.replace(/_/g, '-');
    const open = async () => {
      const profile = mkdtempSync(join(state, 'profile-'));
      profiles.push(profile);
      const context = await chromium.launchPersistentContext(profile, {
        channel: 'chromium',
        headless: true,
        ignoreDefaultArgs: ['--disable-extensions'],
        args: [
          '--enable-unsafe-extension-debugging',
          `--lang=${locale}`,
          '--force-color-profile=srgb',
          '--hide-scrollbars',
        ],
        viewport: PAGE,
        deviceScaleFactor: DPR,
        locale,
        timezoneId: 'UTC',
        colorScheme: 'light',
      });
      contexts.push(context);
      await context.addInitScript(asChrome);
      const browser = await context.browser().newBrowserCDPSession();
      const id = await loadGranted(browser, ext);
      const origin = `chrome-extension://${id}/`;
      writeFileSync(join(data, 'host.toml'), `allowed_origins = ["${origin}"]\nmanifests = []\n`);
      mkdirSync(join(profile, 'NativeMessagingHosts'), { recursive: true });
      writeFileSync(
        join(profile, 'NativeMessagingHosts', `${HOST}.json`),
        JSON.stringify({
          name: HOST,
          description: 'the companion of the film, in a temporary home',
          path: wrapper,
          type: 'stdio',
          allowed_origins: [origin],
        }),
      );
      return { context, base: `${origin}src/app/index.html` };
    };
    /** The ids of the browser profiles the companion knows. */
    const known = () => devtab(['profile', 'list']).match(/b_\w+/g) ?? [];
    /** The first visit's introductions, closed as a person closes them. */
    const settle = async page => {
      for (let quiet = 0; quiet < 4;) {
        await sleep(250);
        const introduced = await page.locator('[role="dialog"][data-onboarding]').count();
        quiet = introduced ? 0 : quiet + 1;
        if (introduced) await page.keyboard.press('Escape');
      }
    };

    // The film's browser, and one more for a moment when the world has a second profile: only a browser makes one.
    const names = [world.profile, ...(world.otherProfiles ?? [])];
    const ids = {};
    let filmed = null;
    for (const [i, name] of names.entries()) {
      const browser = await open();
      const page = browser.context.pages()[0] ?? (await browser.context.newPage());
      await page.goto(`${browser.base}#/projects`);
      await settle(page);
      if (i > 0) {
        await page.locator('[data-profile-new]').click();
        await page.locator('[data-profile-choice]').waitFor({ state: 'detached' });
      }
      const id = await until(`the profile ${name}`, () => known().find(k => !Object.values(ids).includes(k)));
      ids[name] = id;
      devtab(['profile', 'rename', id, name]);
      if (i === 0) filmed = { ...browser, page };
      else await contexts.pop().close();
    }
    for (const [name, { in: where, writable }] of Object.entries(world.projects ?? {}))
      devtab(['add', ...(writable ? ['--write'] : []), ...where.flatMap(p => ['--profile', ids[p]])], join(home, 'code', name));
    for (const line of world.before ?? []) run('/bin/sh', ['-c', line], join(home, 'code'));

    // ---- the menu bar program ---------------------------------------------------------------------------------------
    const windows = { asked: null };
    if (world.menuBar !== false) {
      bar = spawn(process.execPath, [join(HERE, 'menubar.mjs')], {
        cwd: join(data, 'run'),
        stdio: ['pipe', 'pipe', 'inherit'],
      });
      const lines = createInterface({ input: bar.stdout });
      await new Promise((ok, fail) => {
        lines.on('line', line => {
          const said = JSON.parse(line);
          if (said.ready?.outcome === 'ok') ok();
          else if (said.ready || said.failed) fail(new Error(`the companion refused the menu bar: ${line}`));
          else if (said.asked)
            windows.asked?.({ window: 'folder-window', ...said.asked }, answer =>
              bar.stdin.write(`${JSON.stringify(answer)}\n`),
            );
        });
      });
    }

    const { page, context, base } = filmed;
    await page.goto(`${base}#/`);
    await settle(page);
    await page.goto(`${base}${world.starts}`);
    await settle(page);
    await film({ page, context, home, profile: world.profile, devtab, run, windows, hidden: privateWords(scratch) });
  } finally {
    for (const context of contexts) await context.close().catch(() => {});
    bar?.kill();
    daemon?.kill();
    await sleep(300);
    for (const profile of profiles) rmSync(profile, { recursive: true, force: true });
    rmSync(scratch, { recursive: true, force: true });
  }
};
