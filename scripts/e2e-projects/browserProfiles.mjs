// Projects and scratches by browser profile, in the built extension, run by scripts/e2e-projects.mjs in browsers of its
// own (each Chrome profile a throwaway one).
//
// With the scripted companion (./companion.mjs, ./profileMethods.mjs; one browser): the companion has the projects of a
// profile «Work» in Firefox and does not know this one — the Projects page says what this browser is going to be called,
// asks whether it has projects of its own, shows «Firefox · Work» as a row, and neither `projects.list` nor
// `scratch.list` is sent before the answer; a scratch made meanwhile stays here; «New profile» — an empty list, the
// scratch goes to the companion; «Add a folder…» adds Work's folder with one click (`profile.addProject`, no path);
// «Choose a folder…» (./folderWindow.mjs, the test is the person in the companion's window) — the folder chosen opens, a
// page loaded again with the window open says where to look for it, without a menu bar the path is asked for at once;
// Settings → Projects & Companion keeps the profile's name in chrome.storage.local and the next `hello` says it; a
// companion that cannot read its record — an error, not an empty list; a companion before profiles refuses `hello` with
// the field — the page connects without it, as always.
//
// With the REAL companion, when its tree is named (`--real-companion=<dir>` or DEVTAB_COMPANION_DIR, as
// ../e2e-terminal/real.mjs; without it a line says it was skipped): two Chrome for Testing profiles on one `devtabd` in a
// temporary home. The first gets the folder added in the terminal; the second is asked, is new and lists nothing; what
// each makes stays its own; the second takes the folder by a click; the names given on the page are what `devtab profile
// list` prints; the folder removed in the second stays in the first; the companion stopped and started again — each has
// what it had. Where that companion has a window for choosing a folder, the test plays its menu bar program (./menuBar.mjs;
// nothing shows on the screen): the entry comes and goes with it, a folder chosen opens and is the first profile's only,
// a folder refused is said, one that is there already opens, and the ways it can end without a folder. Screenshots:
// browser-profiles-*.png.
//
// With a second tree besides, of a companion before profiles (DEVTAB_COMPANION_BEFORE_DIR; without it a line says it was
// skipped): one browser and one home, the real companion updated, put back and updated again — every scratch with its
// text and the project are there each time, once.

/* global document, location, chrome -- page.evaluate callbacks run in the pages */

import { playedMenuBar } from './menuBar.mjs';
import { companionTree, runningIn } from '../e2e-terminal/real.mjs';
import { spawn, spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const REPO = 'p_abcdefgh23';
const WORK = 'b_workaaaaaa';
/** Only against a hang: a page connecting, the companion starting, the scratches' sync a moment after a change. */
const LIMIT_MS = 60_000;

/** The check of this step that also runs alone (PROJECTS_ALONE): it runs the whole part. */
export const BROWSER_PROFILES_ALONE =
  'browser profiles: a companion with another profile’s projects — the page asks which profile this is, and asks for no list before the answer';

const until = async (sleep, probe, limit = LIMIT_MS) => {
  const started = Date.now();
  for (;;) {
    const value = await Promise.resolve()
      .then(probe)
      .catch(() => undefined);
    if (value) return value;
    if (Date.now() - started > limit) return null;
    await sleep(100);
  }
};

/**
 * A Chrome of its own with the build's copy, `nativeMessaging` granted, and the host's manifest in its profile. Two of
 * them on one companion load the same copy: one extension's id in two Chrome profiles, as from the store.
 */
const browser = async ({ chromium, dist, state, hostName, name, copy = name, wrapper, errors, allow }) => {
  const ext = join(state, `browser-profiles-ext-${copy}`);
  rmSync(ext, { recursive: true, force: true });
  cpSync(dist, ext, { recursive: true });
  const profile = mkdtempSync(join(state, `browser-profiles-${name}-`));
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--enable-unsafe-extension-debugging', '--lang=en-US'],
    viewport: { width: 1280, height: 860 },
    colorScheme: 'light',
  });
  const cdp = await ctx.browser().newBrowserCDPSession();
  const load = async () => (await cdp.send('Extensions.loadUnpacked', { path: ext })).id;
  const built = readFileSync(join(ext, 'manifest.json'), 'utf8');
  const manifest = JSON.parse(built);
  writeFileSync(
    join(ext, 'manifest.json'),
    JSON.stringify({
      ...manifest,
      permissions: [...manifest.permissions, 'nativeMessaging'],
      optional_permissions: manifest.optional_permissions.filter(p => p !== 'nativeMessaging'),
    }),
  );
  await load();
  writeFileSync(join(ext, 'manifest.json'), built);
  const id = await load();
  const origin = `chrome-extension://${id}/`;
  // The companion is told of the extension before Chrome can start its relay: one refused is not tried again soon.
  allow?.(origin);
  mkdirSync(join(profile, 'NativeMessagingHosts'), { recursive: true });
  writeFileSync(
    join(profile, 'NativeMessagingHosts', `${hostName}.json`),
    JSON.stringify({
      name: hostName,
      description: 'the companion of the e2e',
      path: wrapper,
      type: 'stdio',
      allowed_origins: [origin],
    }),
  );
  const open = async hash => {
    const page = await ctx.newPage();
    page.on('console', m => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
    page.on('pageerror', e => errors.push(`${name}: ${e}`));
    await page.goto(`${origin}src/app/index.html${hash}`);
    return page;
  };
  return {
    origin,
    open,
    close: async () => {
      await ctx.close().catch(() => undefined);
      rmSync(profile, { recursive: true, force: true });
      rmSync(ext, { recursive: true, force: true });
    },
  };
};

/** What a Projects page shows, and the things a person does on it. */
const projectsPage = (page, sleep) => {
  const scratches = page.locator('section[aria-labelledby="scratches-title"]');
  const names = async (locator, attribute) =>
    (await locator.evaluateAll((all, a) => all.map(e => e.getAttribute(a)), attribute)).filter(Boolean);
  return {
    page,
    state: wanted =>
      page
        .waitForFunction(
          w => w.includes(document.querySelector('.kit-projects')?.getAttribute('data-connection')),
          [wanted].flat(),
          { timeout: LIMIT_MS },
        )
        .then(() => true)
        .catch(() => false),
    connection: () => page.locator('.kit-projects').getAttribute('data-connection'),
    question: page.locator('[data-profile-choice]'),
    /** The folders' projects listed, by their addresses. */
    projects: () => names(page.locator('.kit-projects-home-part a[href^="#/projects/p_"]'), 'href'),
    /** The scratches listed, by file name. */
    scratches: async () =>
      (await scratches.locator('a[href^="#/projects/scratches/"]').allInnerTexts()).map(t => t.split('\n')[0].trim()),
    synced: () =>
      until(sleep, () => scratches.locator('[data-scratch-sync="disk"][data-state="synced"]').isVisible(), LIMIT_MS),
    waitsFor: why => scratches.locator(`[data-scratch-sync="disk"][data-unavailable="${why}"]`).isVisible(),
    async newScratch(language) {
      await page.evaluate(() => void (location.hash = '#/projects'));
      await scratches.getByRole('button', { name: 'New scratch…' }).click();
      const popup = page.getByRole('dialog', { name: 'New scratch file' });
      await popup.getByRole('combobox', { name: 'Filter languages' }).fill(language);
      await popup.getByRole('option', { name: language }).first().waitFor({ timeout: LIMIT_MS });
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => /^#\/projects\/scratches\/./.test(location.hash), null, { timeout: LIMIT_MS });
      await page.evaluate(() => void (location.hash = '#/projects'));
    },
    /** «Add a folder…»; its dialog with the folders of other profiles, or null. */
    async addFolder() {
      await page
        .getByRole('button', { name: /^Add (project|a folder)/ })
        .first()
        .click();
      const dialog = page.locator('[data-add-folder-dialog]');
      return (await until(sleep, () => dialog.isVisible(), 15_000)) ? dialog : null;
    },
  };
};

const named = async (page, name) => {
  const field = page.locator('[data-own-name] input');
  await field.waitFor({ timeout: LIMIT_MS });
  await field.fill(name);
  await field.press('Enter');
};

const scripted = async ({ chromium, dist, root, hostName, check, shoot, sleep, state, errors }) => {
  const host = join(state, 'browser-profiles-host');
  rmSync(host, { recursive: true, force: true });
  mkdirSync(host, { recursive: true });
  const setMode = mode =>
    writeFileSync(join(host, 'mode.json'), JSON.stringify({ mode: 'normal', scratches: true, ...mode }));
  const others = {
    profiles: { others: [{ id: WORK, name: 'Work', browsers: ['firefox'], projects: [REPO], scratches: [] }] },
  };
  setMode({ ...others, folderWindow: true });
  let commands = 0;
  const command = c => writeFileSync(join(host, `cmd-${String(++commands).padStart(4, '0')}.json`), JSON.stringify(c));
  const logOf = () =>
    existsSync(join(host, 'log.jsonl'))
      ? readFileSync(join(host, 'log.jsonl'), 'utf8')
          .split('\n')
          .slice(0, -1)
          .filter(Boolean)
          .map(line => JSON.parse(line))
      : [];
  const sent = method => logOf().filter(r => r.event === 'in' && r.method === method);
  const hellos = () => logOf().filter(r => r.event === 'in' && r.type === 'hello');
  const wrapper = join(host, 'host.sh');
  writeFileSync(
    wrapper,
    `#!/bin/sh\nDEVTAB_FAKE_HOST_DIR='${host}' exec '${process.execPath}' '${join(root, 'scripts/e2e-projects/fake-host.mjs')}' "$@"\n`,
    { mode: 0o755 },
  );
  const chrome1 = await browser({ chromium, dist, state, hostName, name: 'scripted', wrapper, errors });
  try {
    const page = await chrome1.open('#/projects');
    const projects = projectsPage(page, sleep);
    const asked = await projects.state('profile-choice');
    const offered = await until(sleep, () => projects.question.locator(`[data-profile="${WORK}"]`).innerText());
    const own = await projects.question.locator('[data-own-name]').innerText();
    const button = await projects.question.locator(`[data-profile-continue="${WORK}"]`).getAttribute('aria-label');
    await projects.newScratch('Rust');
    // Longer than the sync waits after a change: were a list to be asked for, it would have been.
    await sleep(3_000);
    const early = ['projects.list', 'scratch.list', 'scratch.write'].filter(m => sent(m).length > 0);
    const listed = await projects.projects();
    check(
      BROWSER_PROFILES_ALONE,
      asked &&
        /^Firefox · Work\n/.test(offered ?? '') &&
        button === 'Continue as Firefox · Work' &&
        /This browser will be called “Chromium”\./.test(own) &&
        early.length === 0 &&
        listed.length === 0,
      `${own.replace(/\s+/g, ' ')}; ${offered?.replace(/\s+/g, ' ')}; asked early: ${early.join(', ') || 'none'}; listed: ${listed.length}`,
    );
    await shoot(page, 'browser-profiles-choice.png');

    await projects.question.getByRole('button', { name: 'New profile' }).click();
    const empty = await projects.state('ready-empty');
    const written = await until(sleep, () => sent('scratch.write').length > 0);
    check(
      'browser profiles: «New profile» — no projects; the scratch made before the answer stays here and goes to the companion',
      empty && !!written && (await projects.scratches()).length === 1 && (await projects.projects()).length === 0,
      `scratches here: ${(await projects.scratches()).join(', ')}`,
    );

    const dialog = await projects.addFolder();
    const whose = dialog ? await dialog.locator('[data-in-profiles]').first().innerText() : 'no dialog';
    if (dialog) {
      await shoot(page, 'browser-profiles-known-folders.png');
      await dialog.locator(`[data-add-known="${REPO}"]`).click();
    }
    const added = await until(sleep, () => page.evaluate(id => location.hash.includes(id), REPO));
    check(
      'browser profiles: «Add a folder…» lists the folders of other profiles; one click adds one, no path typed or sent',
      !!added && sent('profile.addProject').length === 1 && sent('project.requestAdd').length === 0,
      whose,
    );

    const folders = page.locator('.kit-projects-home-part a[href^="#/projects/p_"]');
    const entry = page.locator('[data-choose-folder]');
    const runEntry = page.locator('[data-choose-folder-run]');
    const toList = async () => {
      await page.evaluate(() => void (location.hash = '#/projects'));
      await folders.first().waitFor({ timeout: LIMIT_MS });
    };
    /** «Choose a folder…» asked for: the window is open in the companion. */
    const askWindow = async () => {
      const asked = sent('project.chooseFolder').length;
      await toList();
      await projects.addFolder();
      await runEntry.click({ timeout: LIMIT_MS });
      return until(sleep, () => sent('project.chooseFolder').length > asked);
    };
    const inWindow = await askWindow();
    const openNote = await page
      .locator('[data-choose-folder-open]')
      .innerText({ timeout: LIMIT_MS })
      .catch(() => '');
    await shoot(page, 'browser-profiles-choose-folder.png');
    const byPathToo = await page.locator('[data-add-by-path]').isEnabled();
    command({ folderWindow: { choose: { folder: 'site' } } });
    const chosen = await until(sleep, () =>
      page.evaluate(id => /^#\/projects\/p_/.test(location.hash) && !location.hash.includes(id), REPO),
    );
    await toList();
    const two = await until(sleep, async () => (await folders.count()) === 2);
    check(
      'browser profiles: «Choose a folder…» — the page says where the window is, the other ways stay; the folder chosen there opens and is in the list, no path sent',
      !!inWindow &&
        openNote.includes('The companion shows a window') &&
        byPathToo &&
        !!chosen &&
        !!two &&
        JSON.stringify(sent('project.chooseFolder').map(r => r.params ?? {})) === '[{}]' &&
        sent('project.requestAdd').length === 0,
      `${openNote}; folders: ${await folders.count()}`,
    );

    await askWindow();
    await page.locator('[data-choose-folder-open]').waitFor({ timeout: LIMIT_MS });
    await page.reload();
    await projects.state('ready');
    await askWindow();
    const busy = await until(sleep, () => entry.locator('[data-said="choose-folder"]').innerText());
    command({ folderWindow: { choose: { folder: 'notes' } } });
    const three = await until(sleep, async () => (await folders.count()) === 3);
    const stayed = await page.evaluate(() => location.hash);
    command({ folderWindow: { available: false } });
    const withdrawn = await until(sleep, async () => (await runEntry.count()) === 0);
    await page.keyboard.press('Escape');
    await page
      .getByRole('button', { name: /^Add (project|a folder)/ })
      .first()
      .click();
    const path = await until(sleep, () => page.getByRole('textbox', { name: 'Full path of the folder' }).isVisible());
    await page.keyboard.press('Escape');
    check(
      'browser profiles: the page loaded again with the window open — it says to look for it, and the folder chosen shows in the list; no menu bar to show a window — the path at once',
      !!busy?.includes('already has a window open') && !!three && stayed === '#/projects' && !!withdrawn && !!path,
      `${busy}; folders: ${await folders.count()}; ${stayed}`,
    );

    const settings = await chrome1.open('#/settings/projects');
    await named(settings, 'Laptop');
    const kept = await until(sleep, () =>
      settings.evaluate(
        async () => (await chrome.storage.local.get('companionProfileName')).companionProfileName?.name,
      ),
    );
    const told = await until(sleep, () => sent('profile.setName').length > 0);
    // The field's colours change over a moment once its name is read.
    await sleep(600);
    await shoot(settings, 'browser-profiles-settings.png');
    const before = hellos().length;
    // The next companion knows nobody: the name comes with the handshake.
    setMode({ profiles: {} });
    command({ exit: true });
    const next = await until(sleep, () => hellos()[before]);
    check(
      'browser profiles: the name given in Settings is kept in this browser, said to the companion, and said again in the next `hello`',
      kept === 'Laptop' && !!told && next?.profile?.name === 'Laptop' && next.profile.namedMs > 0,
      `kept ${kept}; hello ${JSON.stringify(next?.profile)}`,
    );

    setMode({ profiles: { unavailable: true } });
    command({ exit: true });
    await page.evaluate(() => void (location.hash = '#/projects'));
    const unavailable = await projects.state('profile-unavailable');
    const alert = await page
      .getByRole('group', { name: 'Companion' })
      .getByRole('alert')
      .innerText({ timeout: LIMIT_MS })
      .catch(() => '');
    const waits = await until(sleep, () => projects.waitsFor('profile-unavailable'));
    check(
      'browser profiles: the companion cannot read whose projects are whose — an error with what to run, no empty list; the scratch is still here, its sync waits',
      unavailable && alert.includes('could not read') && !!waits && (await projects.scratches()).length === 1,
      alert,
    );
    await shoot(page, 'browser-profiles-unavailable.png');

    const refusedFrom = hellos().length;
    setMode({ profiles: false });
    command({ exit: true });
    const old = await projects.state('ready');
    const said = hellos()
      .slice(refusedFrom)
      .map(h => (h.profile ? 'with' : 'without'));
    const everything = await until(sleep, async () => (await projects.projects()).length === 1);
    check(
      'browser profiles: a companion before profiles refuses the field — the page connects without it and lists everything, as always',
      old && said[0] === 'with' && said.at(-1) === 'without' && !!everything,
      said.join(', '),
    );
  } finally {
    await chrome1.close();
  }
};

/** The folder of a companion's binaries, or null with a line why the part does not run. */
const binariesOf = (tree, part) => {
  const bin = tree ? join(tree, 'target/debug') : null;
  if (!bin || !['devtab-host', 'devtabd', 'devtab'].every(name => existsSync(join(bin, name)))) {
    console.log(`browser profiles, ${part}: not built, skipped`);
    return null;
  }
  if (process.platform !== 'linux' && process.platform !== 'darwin') {
    console.log(`browser profiles, ${part}: runs on Linux and macOS only (here ${process.platform}), skipped`);
    return null;
  }
  return bin;
};

/**
 * A companion of its own: everything it reads and writes is in a temporary home, as in ../e2e-terminal/real.mjs. `use`
 * names the binaries started next, Chrome's relay among them; `end` stops it, whatever of the home still runs, and
 * takes the home away.
 */
const temporaryCompanion = (sleep, binaries) => {
  let bin = binaries;
  // By its real path: on macOS the folder of temporary files is behind a link, and changes are told by the real one.
  const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'devtab-e2e-profiles-')));
  const home = join(scratch, 'home');
  const data = join(
    home,
    process.platform === 'darwin' ? 'Library/Application Support/DevTab.Dev' : '.local/share/devtab',
  );
  const stand = join(scratch, 'bin');
  const repo = join(home, 'fx');
  for (const dir of [data, stand, repo, join(scratch, 'Applications')]) mkdirSync(dir, { recursive: true });
  writeFileSync(join(data, 'config.toml'), 'version = 1\n');
  // Nothing is started or enabled in the person's session.
  writeFileSync(join(stand, 'systemctl'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  const env = {
    HOME: home,
    PATH: `${stand}:/usr/bin:/bin`,
    SHELL: '/bin/sh',
    LANG: 'C.UTF-8',
    DEVTAB_APPLICATIONS: join(scratch, 'Applications'),
    DEVTAB_LAUNCHCTL: '/usr/bin/false',
  };
  const run = (program, args, cwd = home) =>
    spawnSync(program, args, { env, cwd, encoding: 'utf8', timeout: LIMIT_MS });
  const devtab = (...args) => run(join(bin, 'devtab'), args);
  writeFileSync(join(repo, 'README.md'), 'one repository\n');
  run('/usr/bin/git', ['init', '-q', repo]);
  const wrapper = join(scratch, 'host.sh');
  const use = next => {
    bin = next;
    writeFileSync(
      wrapper,
      `#!/bin/sh\nHOME='${home}' DEVTAB_LAUNCHCTL=/usr/bin/false exec '${join(bin, 'devtab-host')}' "$@"\n`,
      { mode: 0o755 },
    );
  };
  use(bin);
  // Its sockets by a short path: the system takes about a hundred bytes of one.
  symlinkSync(join(data, 'run'), join(scratch, 'run'));

  let daemon = null;
  const start = async () => {
    const started = spawn(join(bin, 'devtabd'), [], { env, cwd: home, stdio: ['ignore', 'ignore', 'ignore'] });
    daemon = { process: started, exited: false };
    const mine = daemon;
    started.on('exit', () => (mine.exited = true));
    return !!(await until(sleep, () => !mine.exited && /server\s+running/.test(devtab('status').stdout ?? '')));
  };
  const stop = async () => {
    if (!daemon || daemon.exited) return;
    devtab('stop');
    const mine = daemon;
    if (!(await until(sleep, () => mine.exited, 10_000))) mine.process.kill('SIGKILL');
  };
  return {
    home,
    data,
    repo,
    adminSocket: join(scratch, 'run/admin.sock'),
    /** A repository with one file in the home; its path. */
    repository(name) {
      const path = join(home, name);
      mkdirSync(path, { recursive: true });
      writeFileSync(join(path, 'README.md'), `${name}\n`);
      run('/usr/bin/git', ['init', '-q', path]);
      return path;
    },
    wrapper,
    devtab,
    use,
    start,
    stop,
    allow: origin => writeFileSync(join(data, 'host.toml'), `allowed_origins = ["${origin}"]\nmanifests = []\n`),
    /** The processes that were still running, by their pids. */
    async end() {
      await stop();
      await until(sleep, () => runningIn(home).length === 0, 10_000);
      const left = runningIn(home);
      for (const pid of left) {
        try {
          process.kill(pid, 'SIGKILL');
        } catch {
          // gone meanwhile
        }
      }
      rmSync(scratch, { recursive: true, force: true });
      return left;
    },
  };
};

/**
 * «Choose a folder…» on the first browser's page against the real companion, its menu bar program played by the test:
 * `one` lists `mine` alone and `two` nothing.
 */
const choosesFolders = async ({ own, one, two, mine, check, shoot, sleep }) => {
  const part = 'browser profiles, real companion, «Choose a folder…»';
  let bar = await playedMenuBar(own.adminSocket).catch(() => null);
  if (!bar) return console.log(`${part}: this companion has no such window, skipped`);
  const { page } = one;
  const entry = page.locator('[data-choose-folder]');
  const button = page.locator('[data-choose-folder-run]');
  const said = () =>
    until(sleep, async () => (await entry.locator('[data-said="choose-folder"]').innerText()).replace(/\s+/g, ' '));
  const list = async () => {
    await page.keyboard.press('Escape');
    await page.evaluate(() => void (location.hash = '#/projects'));
    await until(sleep, async () => (await one.projects()).length > 0);
  };
  const folders = async () => (await one.projects()).length;
  /** Asked for in the dialog, open already or opened; the played program has heard of it. */
  const ask = async () => {
    const heard = bar.asks.length;
    if (!(await button.isVisible())) await one.addFolder();
    await button.click({ timeout: LIMIT_MS });
    return until(sleep, () => bar.asks.length > heard);
  };
  try {
    const plain = join(own.home, 'plain');
    mkdirSync(plain);

    await list();
    await one.addFolder();
    const shown = await until(sleep, () => button.isVisible());
    await bar.close();
    const gone = await until(sleep, async () => (await button.count()) === 0);
    await list();
    await page
      .getByRole('button', { name: /^Add (project|a folder)/ })
      .first()
      .click();
    const path = await until(sleep, () => page.getByRole('textbox', { name: 'Full path of the folder' }).isVisible());
    check(
      `${part}: offered while the menu bar program runs, gone when it ends — then the path at once`,
      !!shown && !!gone && !!path,
      `shown ${shown}, gone ${gone}, path ${path}`,
    );

    bar = await playedMenuBar(own.adminSocket);
    await list();
    await ask();
    const note = await page
      .locator('[data-choose-folder-open]')
      .innerText({ timeout: LIMIT_MS })
      .catch(() => '');
    await shoot(page, 'browser-profiles-real-choose-folder.png');
    bar.answer({ outcome: 'chosen', path: own.repository('site') });
    const opened = await until(sleep, () =>
      page.evaluate(had => /^#\/projects\/p_/.test(location.hash) && !location.hash.startsWith(had), mine[0]),
    );
    await list();
    const both = await until(sleep, async () => (await folders()) === 2);
    // Time for it to reach the other profile, were it to.
    await sleep(2_000);
    check(
      `${part}: the page says where the window is; the folder chosen opens, is in this profile and not in the other`,
      note.includes('The companion shows a window') &&
        !!opened &&
        !!both &&
        (await two.projects()).length === 0 &&
        /site/.test(own.devtab('list').stdout ?? ''),
      `asked with ${JSON.stringify(bar.asks)}; here ${await folders()}, in the other ${(await two.projects()).length}`,
    );

    const refusals = [];
    for (const [folder, words] of [
      [plain, 'not the folder of a git repository'],
      [own.home, 'neither your home folder'],
    ]) {
      await list();
      await ask();
      bar.answer({ outcome: 'chosen', path: folder });
      refusals.push([await said(), words]);
    }
    check(
      `${part}: a folder that is no repository, and the home folder — each refused in its own words`,
      refusals.every(([text, words]) => text?.includes(words)) && (await folders()) === 2,
      refusals.map(([text]) => text).join(' | '),
    );

    await list();
    await ask();
    bar.answer({ outcome: 'chosen', path: own.repo });
    const there = await until(sleep, () => page.evaluate(had => location.hash.startsWith(had), mine[0]));
    await list();
    check(`${part}: a folder this profile has already opens, and is there once`, !!there && (await folders()) === 2);

    await ask();
    await page.reload();
    await one.state('ready');
    await list();
    await one.addFolder();
    await button.click({ timeout: LIMIT_MS });
    const busy = await said();
    await bar.close();
    await until(sleep, async () => (await button.count()) === 0);
    bar = await playedMenuBar(own.adminSocket);
    await list();
    await ask();
    await bar.close();
    const without = await said();
    check(
      `${part}: loaded again with the window open, the page says to look for it; the program ended with the window open — what to run instead`,
      !!busy?.includes('already has a window open') &&
        !!without?.includes('cannot show its window now') &&
        /devtab add/.test(without),
      `${busy} | ${without}`,
    );

    bar = await playedMenuBar(own.adminSocket);
    await list();
    let closed = 0;
    let wait = null;
    while (closed < 12 && !wait) {
      const heard = bar.asks.length;
      if (!(await button.isVisible())) await one.addFolder();
      await button.click({ timeout: LIMIT_MS });
      const next = await until(sleep, async () =>
        bar.asks.length > heard ? 'open' : (await entry.locator('[data-said="choose-folder"]').count()) > 0 && 'said',
      );
      if (next !== 'open') wait = await said();
      else {
        bar.answer({ outcome: 'cancelled' });
        closed++;
        await until(sleep, () => button.isEnabled());
      }
    }
    check(
      `${part}: closed without a choice it opens again at once; closed many times — how long to wait, in minutes`,
      closed > 1 && /Try again in \d+ min\./.test(wait ?? ''),
      `closed ${closed} times; ${wait}`,
    );
  } finally {
    await bar.close();
  }
};

const real = async ({ chromium, dist, hostName, check, shoot, sleep, state, errors, companion }) => {
  const bin = binariesOf(companionTree(companion), 'real companion');
  if (!bin) return;
  const own = temporaryCompanion(sleep, bin);
  const { repo, wrapper, devtab, start, stop, allow, end } = own;
  const browsers = [];
  try {
    if (!check('browser profiles, real companion: `devtabd` starts in a temporary home', await start())) return;
    const add = devtab('add', repo);
    for (const name of ['one', 'two'])
      browsers.push(await browser({ chromium, dist, state, hostName, name, copy: 'real', wrapper, errors, allow }));
    const [first, second] = browsers;

    const one = projectsPage(await first.open('#/projects'), sleep);
    const ready = await one.state('ready');
    const mine = await until(sleep, async () => ((await one.projects()).length === 1 ? one.projects() : null));
    check(
      'browser profiles, real companion: the first browser is asked nothing and has the folder added in the terminal',
      ready && mine?.length === 1,
      `devtab add: exit ${add.status}; ${mine?.join(', ') ?? 'none'}; the page: ${await one.connection()}`,
    );
    await one.newScratch('Rust');
    await one.synced();
    await until(sleep, () => devtab('scratch', 'list').stdout.includes('scratch'));

    const two = projectsPage(await second.open('#/projects'), sleep);
    const asked = await two.state('profile-choice');
    await until(sleep, () => two.question.locator('[data-profile-continue]').isVisible());
    const theOther = await two.question.locator('[data-profile]').innerText();
    const ownName = await two.question.locator('[data-own-title]').innerText();
    await shoot(two.page, 'browser-profiles-real-choice.png');
    await two.question.getByRole('button', { name: 'New profile' }).click({ timeout: LIMIT_MS });
    const empty = await two.state('ready-empty');
    await two.newScratch('Python');
    await two.synced();
    await until(sleep, async () => (devtab('scratch', 'list').stdout.match(/scratch/g) ?? []).length >= 2);
    // Time for what one makes to reach the other, were it to.
    await sleep(3_000);
    const theirs = {
      one: await one.scratches(),
      two: await two.scratches(),
      projects: await two.projects(),
      state: await two.connection(),
    };
    check(
      'browser profiles, real companion: the second Chrome profile is asked, is new and has neither the folder nor the scratch of the first; what each makes stays its own',
      asked &&
        empty &&
        theirs.projects.length === 0 &&
        theirs.one.join() === 'scratch.rs' &&
        theirs.two.join() === 'scratch.py' &&
        /^Chromium/.test(theOther) &&
        /Chromium-/.test(ownName),
      `${theOther.replace(/\s+/g, ' ')}; ${ownName}; ${JSON.stringify(theirs)}`,
    );

    const dialog = await two.addFolder();
    if (dialog) await dialog.locator('[data-add-known]').first().click();
    await two.page.waitForFunction(() => /^#\/projects\/p_/.test(location.hash), null, { timeout: LIMIT_MS });
    await two.page.evaluate(() => void (location.hash = '#/projects'));
    const taken = await until(sleep, async () => ((await two.projects()).length === 1 ? two.projects() : null));
    check(
      'browser profiles, real companion: the second adds the folder of the first with one click — the same project',
      !!dialog && taken?.join() === mine?.join(),
      `${taken?.join()} / ${mine?.join()}`,
    );

    for (const [which, name] of [
      [first, 'Work'],
      [second, 'Home'],
    ])
      await named(await which.open('#/settings/projects'), name);
    const listed = await until(sleep, () => {
      const said = devtab('profile', 'list').stdout ?? '';
      return /Work +Chromium/.test(said) && /Home +Chromium/.test(said) ? said : null;
    });
    check(
      'browser profiles, real companion: the names given in the two browsers are what `devtab profile list` prints, with the browser',
      !!listed,
      (listed ?? devtab('profile', 'list').stdout ?? '').replace(/\s+/g, ' ').slice(0, 300),
    );

    // Taken out of the second only: by the terminal, as a page's removal does (the same rule in the companion).
    const removed = devtab('remove', '--profile', 'Home', repo);
    const gone = await until(sleep, async () => (await two.projects()).length === 0);
    check(
      'browser profiles, real companion: the folder taken out of the second profile leaves its page and stays on the first’s',
      removed.status === 0 && !!gone && (await one.projects()).join() === mine?.join(),
      `exit ${removed.status} ${(removed.stdout + removed.stderr).trim().slice(0, 200)}`,
    );

    await stop();
    const again = await start();
    const back = (await one.state('ready')) && (await two.state('ready-empty'));
    await sleep(3_000);
    const after = {
      one: [await one.projects(), await one.scratches()],
      two: [await two.projects(), await two.scratches()],
    };
    check(
      'browser profiles, real companion: stopped and started again — nobody is asked, and each has what it had',
      again &&
        back &&
        JSON.stringify(after) === JSON.stringify({ one: [mine, ['scratch.rs']], two: [[], ['scratch.py']] }),
      JSON.stringify(after),
    );
    await choosesFolders({ own, one, two, mine, check, shoot, sleep });
  } finally {
    for (const b of browsers) await b.close();
    const left = await end();
    check(
      'browser profiles, real companion: nothing of the temporary home left running',
      left.length === 0,
      left.join(),
    );
  }
};

/**
 * The companion updated, put back and updated again, on one home and one browser: the real one before profiles
 * (DEVTAB_COMPANION_BEFORE_DIR) and the real one with them take turns.
 */
const updated = async ({ chromium, dist, hostName, check, sleep, state, errors, companion }) => {
  const part = 'real companion updated';
  const before = binariesOf(
    companionTree(process.env.DEVTAB_COMPANION_BEFORE_DIR),
    `${part} (the one before profiles)`,
  );
  const after = before && binariesOf(companionTree(companion), part);
  if (!before || !after) return;
  const { data, repo, wrapper, devtab, use, start, stop, allow, end } = temporaryCompanion(sleep, before);
  const folder = join(data, 'scratches');
  let chrome1 = null;
  try {
    const started = await start();
    const added = devtab('add', repo);
    const made = devtab('scratch', 'new', '--no-open', '--language', 'python');
    chrome1 = await browser({ chromium, dist, state, hostName, name: 'updated', wrapper, errors, allow });
    const page = await chrome1.open('#/projects');
    const projects = projectsPage(page, sleep);
    const ready = await projects.state('ready');
    check(
      `browser profiles, ${part}: a real companion before profiles refuses the field; the page connects without it and lists all`,
      started && added.status === 0 && made.status === 0 && ready && devtab('profile', 'list').status !== 0,
      `${await projects.connection()}; ${made.stderr.trim()}`,
    );
    await projects.newScratch('Rust');
    await projects.synced();
    // A text in each of the two, written in their files (each named by its id): the page takes it from there.
    const files = () =>
      readdirSync(folder)
        .filter(f => /^s_\w+\.(py|rs)$/.test(f))
        .sort();
    await until(sleep, () => files().length === 2);
    const whole = files();
    for (const file of whole) writeFileSync(join(folder, file), `kept in ${file}\n`);
    /** What this browser keeps, from its storage; what the folder has, and what the companion took out of it. */
    const all = async () => ({
      here: await page.evaluate(async () => {
        const stored = await chrome.storage.local.get(null);
        return stored.scratches.items.map(i => (stored[`scratch:${i.id}`] ?? '').trim()).sort();
      }),
      disk: files().map(f => readFileSync(join(folder, f), 'utf8').trim()),
      deleted: existsSync(join(folder, '.deleted')) ? readdirSync(join(folder, '.deleted')) : [],
      projects: (await projects.projects()).length,
    });
    const texts = whole.map(f => `kept in ${f}`);
    const wanted = JSON.stringify({ here: texts, disk: texts, deleted: [], projects: 1 });
    const same = async () => JSON.stringify(await all()) === wanted;
    await until(sleep, same);
    check(
      `browser profiles, ${part}: two scratches with a text each, here and on the disk`,
      whole.length === 2 && (await same()),
      JSON.stringify(await all()),
    );

    for (const [what, binaries] of [
      ['updated to the one with profiles', after],
      ['put back to the one before', before],
      ['updated again', after],
    ]) {
      await stop();
      await until(sleep, async () => (await projects.connection()) !== 'ready');
      use(binaries);
      const again = await start();
      const back = await projects.state('ready');
      const profiles = devtab('profile', 'list');
      // The page's own list comes a moment after the connection, a pass of the scratches after that.
      await sleep(5_000);
      await projects.synced();
      const now = await all();
      check(
        `browser profiles, ${part}: ${what} — nobody is asked; each scratch and its text is here and on the disk once, the project is there`,
        again && back && (binaries === after) === (profiles.status === 0) && JSON.stringify(now) === wanted,
        `${JSON.stringify(now)}; devtab profile list: ${(profiles.stdout || profiles.stderr).replace(/\s+/g, ' ').trim().slice(0, 160)}`,
      );
    }
  } finally {
    if (chrome1) await chrome1.close();
    const left = await end();
    check(`browser profiles, ${part}: nothing of the temporary home left running`, left.length === 0, left.join());
  }
};

export const runBrowserProfiles = async deps => {
  const state = join(deps.root, '.state/e2e');
  mkdirSync(state, { recursive: true });
  const errors = [];
  await scripted({ ...deps, state, errors });
  await real({ ...deps, state, errors });
  await updated({ ...deps, state, errors });
  deps.check('browser profiles: no console error or page error', errors.length === 0, errors.join(' | '));
};
