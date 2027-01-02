// «Projects» with a companion, in the built extension (the companion's specification §11.4, stage 3, row 3.5): the
// store build's manifest as it is — `nativeMessaging` optional —, a fake Native Messaging host speaking the contract
// (scripts/e2e-projects/fake-host.mjs, seeded from the contract's vectors), and every state of §8.5 this stage reaches:
// no permission → the demo with «Connect the companion»; the permission granted → not installed (no host); not running
// and its retry every 5 s; another API version; no project; ready — the tree (ignored dimmed, the secret marked, a
// link out of the project not opened), a file, find in files and its cancel, the changes, a diff, the history, an event
// that reads the tree again, a long answer in pieces (a folder of 5000 names, a 2 MiB file); the port lost →
// reconnecting → back; the installation's number each `hello` says (./e2e-projects/install.mjs, the companion's step
// O3); the server restarted; the repository's strings (HTML, a terminal's escape sequences) drawn as   text (З3, S17);
// the address never triggers an action (F6); diagnostics for the companion   (./e2e-projects/diagnostics.mjs: none to a
// companion without `log.write`, an uncaught error, a rejection and another   part's record to one with it); then
// stages 4–6 (./e2e-projects/writes.mjs: trusted   folders, adding, classes, saving, conflicts, the write policy's
// refusals, committing, its errors, undo, rollback,   and an older companion with every write inactive), completion's
// level 2 (./e2e-projects/completion.mjs, D66: the   project's names and the paths in strings through the companion,
// its `rate-limited`, the time it takes), navigation   by name (./e2e-projects/navigation.mjs, D64: ⌘-click and the
// key, one declaration, several, none, the index still   being built, «Back», the file's structure, a companion without
// the methods), the git history   (./e2e-projects/gitHistory.mjs, D71: the Git log, a commit, revisions compared, blame
// drawn and clicked, a block's   history, a merge against each parent, a companion without the methods), the Git log's
// table with the commit graph   (./e2e-projects/graph.mjs: drawn, only what is seen, a scroll, the keys, ⌘-click, the
// blame's commit found in it, a   companion without the graph's methods, no repository, an empty one, 200 000 commits),
// its labels   (./e2e-projects/graphLabels.mjs: `main` and `v1.0`, `origin & main`, `+N` in a narrow view), branches
// (./e2e-projects/branches.mjs, D73: the popup and its keys, a switch refused for a changed file, a remote's branch
// checked out, a new branch, a delete asked first and restored, «Compare with Current», a companion without the
// methods) and stage 7 (./e2e-projects/history.mjs: the history, restore and   its undo, the gap, deleted files,
// clearing, «Open in Compare code» saving back, an older companion), push   (./e2e-projects/push.mjs, row 6а.3: the
// window, the first permission, every refusal, Cancel, «Commit and Push…», a   companion without push), the companion
// stopping and coming back (./e2e-projects/reconnect.mjs, D51: an interrupted   save, a long absence with an unsaved
// edit, a save that reached the disk) and files opened   from the system (./e2e-projects/openFiles.mjs, D42 step O2: a
// companion without the methods, the event, the address   and its token, a conflict, read-only reasons, the «Files»
// group, an expired token, a project's file) and such a file   when the companion stops and comes back
// (./e2e-projects/reconnectOpened.mjs: a cut-off save on the disk or not, an   edit made meanwhile, the disk changed,
// the file forgotten or replaced meanwhile) and a companion that does not come   back by itself
// (./e2e-projects/heldEnds.mjs: removed, or the permission taken back, while it is away); the permission   removed →
// the page closes its port, and a file that arrives waits beside «Connect the companion»; «Connect the   companion» →
// connected again; then the free build's opened file (read only, «Copy to a scratch») and its own   installation's
// number; then a build without the demo (./e2e-projects/noDemo.mjs): no notice and no project in each   state before a
// companion, a scratch made and edited without one, the companion's projects once connected.   A project's tab group
// (./e2e-projects/projectTabGroup.mjs, project-tab-group): `tabGroups` optional at install, then   the setting, a
// project's pages and links in its group, the toolbar menu, folding, Reopen, the permission taken back,   and a restart
// in a browser of its own.   Saving an open tab to a project (./e2e-projects/projectOpenTab.mjs, project-add-open-tab):
// `activeTab` optional at   install and warning of nothing, then turned on by the Settings switch, the toolbar menu
// saving the tab it was   opened on, what the extension sees of other sites' tabs, the line in «Links»; with tab
// groups, in a browser of its   own.   A project as one thing (./e2e-projects/projectEntity.mjs, project-entity): the
// registry over what was kept, «New   project» never asked of the companion, its parts, the switcher, the palette, the
// toolbar menu, renaming, removing   with «Undo», the projects without the companion; in a browser of its own the first
// run over an older build's   records, a project's tab group, a folder the companion stops listing.   A new project
// from what is open (./e2e-projects/projectFromOpenTabs.mjs, project-from-open-tabs): the toolbar menu's   «New
// project…», the page with the ids of what was open, the tab you were on by `activeTab`; in a browser of its own   with
// `tabs` and `tabGroups` granted, a tab group made a project's, left with or taken from another, a window's tabs
// moved, tabs ticked and closed, `tabs` taken back and asked for without a person; «Give it back» in a third.
// «Connect the companion» allowed while the extension runs (./e2e-projects/grantConnect.mjs, companion-grant-connect):
// in a browser of its own, Chrome's grant from the click in Settings and on the onboarding's connect card — the
// extension restarts once, its pages open again where they were, connected, the onboarding at its connect card.
//
// The browser is its own: Chrome for Testing without a window and a throwaway profile under .state/e2e/, the extension
// loaded by CDP (Extensions.loadUnpacked) from a copy of the build. The host's manifest goes only into that profile's
// NativeMessagingHosts/ (Chrome looks there, spikes/extension-e2e finding 5) — never into the person's folders.
//
// The permission: Chrome's prompt cannot be answered without a person (finding 8). The copy is installed once with
// `nativeMessaging` required (granted at install), then reloaded as built (optional) — Chrome keeps the grant, so the
// permission is optional and held and `permissions.remove` works. A later request is not granted by itself: Chrome
// asks again (its prompt stays open without a person, as «Connect the companion» below shows), so the grant is given
// again the same way, and the worker started by that reload connects. The click path itself is the page's real one up
// to Chrome's prompt; Chrome's own grant from the click, while the extension runs, is ./e2e-projects/grantConnect.mjs.
// A fresh install shows the not-granted state first.
// Projects and scratches by browser profile (./e2e-projects/browserProfiles.mjs), in browsers of their own; with the
// companion's tree (`--real-companion`), two Chrome profiles on one real companion.
//
// Run by scripts/e2e-check.mjs (`--only=projects`); a check of PROJECTS_ALONE runs alone and repeated with `--check`
// and `--repeat` (see there).

/* global document, window, chrome, MutationObserver -- page.evaluate callbacks run in the pages */

import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COMPLETION_METHODS, HOSTILE_STRINGS, METHODS } from './e2e-projects/companion.mjs';
import { runCompanionBranches } from './e2e-projects/branches.mjs';
import { BROWSER_PROFILES_ALONE, runBrowserProfiles } from './e2e-projects/browserProfiles.mjs';
import { runCompanionCompletion } from './e2e-projects/completion.mjs';
import { runCompanionDiagnostics } from './e2e-projects/diagnostics.mjs';
import { runContextMenus } from './e2e-projects/contextMenus.mjs';
import { runScratchesOnDisk } from './e2e-projects/scratchesOnDisk.mjs';
import { runHeldEnds } from './e2e-projects/heldEnds.mjs';
import { runCompanionGitHistory } from './e2e-projects/gitHistory.mjs';
import { runCompanionGraph } from './e2e-projects/graph.mjs';
import { runCompanionGraphCompare } from './e2e-projects/graphCompare.mjs';
import { runCompanionGraphFilters } from './e2e-projects/graphFilters.mjs';
import { runCompanionGraphFollow } from './e2e-projects/graphFollow.mjs';
import { runCompanionGraphHighlights } from './e2e-projects/graphHighlights.mjs';
import { runCompanionGraphLabels } from './e2e-projects/graphLabels.mjs';
import { runCompanionGraphOrder } from './e2e-projects/graphOrder.mjs';
import { runCompanionGraphRefresh } from './e2e-projects/graphRefresh.mjs';
import { runCompanionHistory } from './e2e-projects/history.mjs';
import { runCompanionNavigation } from './e2e-projects/navigation.mjs';
import { SHAPE as INSTALL_SHAPE, installsOf, runCompanionInstall } from './e2e-projects/install.mjs';
import {
  OPENED_FILES_ALONE,
  runCompanionOpenedFiles,
  runOpenedFilePopover,
  runOpenedFilesFree,
} from './e2e-projects/openFiles.mjs';
import { runProjectsNoDemo } from './e2e-projects/noDemo.mjs';
import { runCompanionPush } from './e2e-projects/push.mjs';
import { runProjectTerminalPanel } from './e2e-projects/terminalPanel.mjs';
import { runProjectTerminalSync } from './e2e-projects/terminalSync.mjs';
import { runProjectSwitching } from './e2e-projects/switching.mjs';
import { runProjectMarks } from './e2e-projects/projectMarks.mjs';
import { runProjectLinks } from './e2e-projects/projectLinks.mjs';
import {
  PROJECT_TAB_GROUP_ALONE,
  runProjectTabGroupAtInstall,
  runProjectTabGroupRestart,
  runProjectTabGroups,
} from './e2e-projects/projectTabGroup.mjs';
import {
  PROJECT_OPEN_TAB_ALONE,
  runProjectOpenTab,
  runProjectOpenTabAtInstall,
  runProjectOpenTabGroups,
} from './e2e-projects/projectOpenTab.mjs';
import { PROJECT_ENTITY_ALONE, runProjectEntity, runProjectEntityOwn } from './e2e-projects/projectEntity.mjs';
import {
  PROJECT_FROM_OPEN_TABS_ALONE,
  runProjectFromOpenTabs,
  runProjectFromOpenTabsOwn,
} from './e2e-projects/projectFromOpenTabs.mjs';
import { PROJECT_PARTS_ALONE, runProjectParts } from './e2e-projects/projectParts.mjs';
import { PROJECT_SETTINGS_ALONE, runProjectSettings } from './e2e-projects/projectSettings.mjs';
import { PROJECT_FOLDERS_TREE_ALONE, runProjectFoldersTree } from './e2e-projects/projectFoldersTree.mjs';
import { POPUP_ALL_PROJECTS_ALONE, runPopupAllProjects } from './e2e-projects/popupAllProjects.mjs';
import { POPUP_PROJECTS_ON_OPEN_ALONE, runPopupProjectsOnOpen } from './e2e-projects/popupProjectsOnOpen.mjs';
import { PROJECTS_OFFLINE_ALONE, runProjectsOffline } from './e2e-projects/projectsOffline.mjs';
import { GRANT_CONNECT_ALONE, runGrantConnect } from './e2e-projects/grantConnect.mjs';
import { PROJECT_SHOW_IN_PROJECTS_ALONE, runProjectTerminalReveal } from './e2e-projects/terminalReveal.mjs';
import { runCompanionReconnect } from './e2e-projects/reconnect.mjs';
import { runOpenedFileReconnect } from './e2e-projects/reconnectOpened.mjs';
import { companionArea } from './e2e-projects/settings.mjs';
import { runCompanionWrites } from './e2e-projects/writes.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const HOST_NAME = 'dev.devtab.companion';

/**
 * The checks of this step that also run alone (`pnpm test:e2e -- --only=projects --check=<part of the name>
 * --repeat=<n>`): from a short way to the companion's project — the permission granted, the host registered, the
 * project's tree with one file added by an event — instead of the whole step. Their names, as the step reports them.
 */
export const PROJECTS_ALONE = [
  'projects: `server.restarted` → reconnecting while it reads again → ready',
  'project panels: a session ended in the project’s terminal — the Terminal section follows',
  PROJECT_TAB_GROUP_ALONE,
  PROJECT_OPEN_TAB_ALONE,
  PROJECT_ENTITY_ALONE,
  PROJECT_FROM_OPEN_TABS_ALONE,
  PROJECT_PARTS_ALONE,
  PROJECT_SETTINGS_ALONE,
  PROJECT_FOLDERS_TREE_ALONE,
  POPUP_ALL_PROJECTS_ALONE,
  PROJECT_SHOW_IN_PROJECTS_ALONE,
  POPUP_PROJECTS_ON_OPEN_ALONE,
  GRANT_CONNECT_ALONE,
  PROJECTS_OFFLINE_ALONE,
  BROWSER_PROFILES_ALONE,
  OPENED_FILES_ALONE,
];

export const runProjectsChecks = async ({
  chromium,
  dist,
  check,
  shoot,
  report,
  sleep,
  time,
  companion = null,
  alone = null,
}) => {
  const chosen = alone ? PROJECTS_ALONE.filter(name => name.includes(alone.check)) : [];
  if (alone && chosen.length === 0)
    throw new Error(`--check=${alone.check} names none of the checks that run alone: ${PROJECTS_ALONE.join(' | ')}`);
  const result = (report.projects = { states: [] });
  const state = join(ROOT, '.state/e2e');
  mkdirSync(state, { recursive: true });
  const ext = join(state, 'projects-ext');
  rmSync(ext, { recursive: true, force: true });
  cpSync(dist, ext, { recursive: true });
  const built = readFileSync(join(ext, 'manifest.json'), 'utf8');
  const host = join(state, 'projects-host');
  rmSync(host, { recursive: true, force: true });
  mkdirSync(host, { recursive: true });
  const profile = mkdtempSync(join(state, 'projects-profile-'));

  // The fake host and how it is steered.
  const setMode = mode => writeFileSync(join(host, 'mode.json'), JSON.stringify({ hostile: true, big: true, ...mode }));
  let commands = 0;
  const command = c => writeFileSync(join(host, `cmd-${String(++commands).padStart(4, '0')}.json`), JSON.stringify(c));
  const logOf = () =>
    existsSync(join(host, 'log.jsonl'))
      ? readFileSync(join(host, 'log.jsonl'), 'utf8')
          .split('\n')
          .filter(Boolean)
          .map(line => JSON.parse(line))
      : [];
  /** The hosts running now: started and not exited (the log's own words). */
  const alive = () => {
    const running = new Set();
    for (const r of logOf())
      if (r.event === 'start') running.add(r.pid);
      else if (r.event === 'exit') running.delete(r.pid);
    return running.size;
  };
  const wrapper = join(host, 'host.sh');
  writeFileSync(
    wrapper,
    `#!/bin/sh\nDEVTAB_FAKE_HOST_DIR='${host}' exec '${process.execPath}' '${join(HERE, 'e2e-projects/fake-host.mjs')}' "$@"\n`,
    { mode: 0o755 },
  );
  setMode({ mode: 'normal' });

  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--enable-unsafe-extension-debugging', '--lang=en-US'],
    viewport: { width: 1440, height: 900 },
    colorScheme: 'light',
  });
  const errors = [];
  try {
    const cdp = await ctx.browser().newBrowserCDPSession();
    const load = async () => (await cdp.send('Extensions.loadUnpacked', { path: ext })).id;
    const id = await load();
    const base = `chrome-extension://${id}/src/app/index.html`;
    const registerHost = () => {
      mkdirSync(join(profile, 'NativeMessagingHosts'), { recursive: true });
      writeFileSync(
        join(profile, 'NativeMessagingHosts', `${HOST_NAME}.json`),
        JSON.stringify({
          name: HOST_NAME,
          description: 'fake companion for the e2e',
          path: wrapper,
          type: 'stdio',
          allowed_origins: [`chrome-extension://${id}/`],
        }),
      );
    };

    const open = async hash => {
      const page = await ctx.newPage();
      page.on('console', m => m.type() === 'error' && errors.push(m.text()));
      page.on('pageerror', e => errors.push(String(e)));
      await page.goto(`${base}${hash}`);
      await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
      // Every state the section passes through.
      await page.evaluate(() => {
        window.__states = [];
        const note = () => {
          const value = document.querySelector('.kit-projects')?.getAttribute('data-connection');
          if (value && window.__states.at(-1) !== value) window.__states.push(value);
        };
        note();
        new MutationObserver(note).observe(document.body, { subtree: true, attributes: true, childList: true });
      });
      return page;
    };
    const connection = page => page.locator('.kit-projects').getAttribute('data-connection');
    const waitState = (page, wanted, timeout = 20_000) =>
      page.waitForFunction(
        w => document.querySelector('.kit-projects')?.getAttribute('data-connection') === w,
        wanted,
        {
          timeout,
        },
      );
    const statesOf = page => page.evaluate(() => window.__states);
    /** A panel's switch (D35): a toggle button of the panels' groups. */
    const switchOf = (page, name) =>
      page
        .locator('.kit-projects-switches')
        .getByRole('button', { name, exact: typeof name === 'string' })
        .and(page.locator('[aria-pressed]'));
    const bar = page => page.getByRole('group', { name: 'Companion' });
    const starts = () => logOf().filter(r => r.event === 'start').length;
    /**
     * The fake host set to `mode`, and the one running now let go: the extension holds ONE connection, in its service
     * worker, whatever page opens or closes, so a page opened for another mode meets the running host unless it exits;
     * the worker then wins its port back from a host started with the new mode.
     */
    const freshMode = async mode => {
      setMode(mode);
      if (!alive()) return;
      const before = starts();
      command({ exit: true });
      for (let i = 0; i < 100 && starts() <= before; i++) await sleep(100);
    };
    /**
     * `server.restarted` → reconnecting while the page reads again → ready (a check the step also runs alone: ALONE).
     * «reconnecting» lasts as long as the list's answer takes. Answered at once, the page may take it before it draws
     * the state, and draws «ready» only (the states coalesce, nothing is missed by the page). The host holds the
     * answer, so the state is seen while the page waits for it, and only then answers.
     */
    const serverRestarted = async (page, tree) => {
      await page.evaluate(() => (window.__states = []));
      const restartedAt = logOf().length;
      command({ hold: { method: 'projects.list' }, event: { name: 'server.restarted', project: null, data: {} } });
      await waitState(page, 'reconnecting', 10_000);
      const heldSince = () =>
        logOf()
          .slice(restartedAt)
          .filter(r => r.event === 'held');
      for (let i = 0; i < 100 && heldSince().length === 0; i++) await sleep(50);
      const heldList = heldSince().some(r => r.method === 'projects.list');
      const treeKept = await tree.locator('[data-path="added-by-event.txt"]').count();
      command({ release: true });
      await waitState(page, 'ready');
      await tree.locator('[data-path="added-by-event.txt"]').waitFor({ timeout: 10_000 });
      const listedAgain = logOf()
        .slice(restartedAt)
        .filter(r => r.event === 'in' && r.method === 'projects.list').length;
      check(
        'projects: `server.restarted` → reconnecting while it reads again → ready',
        heldList && treeKept === 1 && listedAgain >= 2,
        `${(await statesOf(page)).join(' → ')}; the list asked ${listedAgain} time(s), the first one held; the tree kept meanwhile: ${treeKept === 1}`,
      );
    };

    // ---- no permission: the demo ------------------------------------------------------------------------------------
    let page = await open('#/projects');
    await waitState(page, 'no-permission');
    const note = await page.getByRole('note').innerText();
    const connect = bar(page).getByRole('button', { name: 'Connect the companion' });
    check(
      'projects: without the permission, the demo with its notice and «Connect the companion»',
      note.includes('invented projects') && (await connect.isVisible()) && starts() === 0,
      note.slice(0, 60),
    );
    const optional = await page.evaluate(async () => ({
      held: await chrome.permissions.contains({ permissions: ['nativeMessaging'] }),
      connect: typeof chrome.runtime.connectNative,
    }));
    check(
      'projects: the store build’s nativeMessaging is optional and not granted at install',
      !optional.held && optional.connect === 'undefined',
      JSON.stringify(optional),
    );
    // A project's tab group's `tabGroups` (D98): optional and not granted at install either, with Chrome's own words.
    await runProjectTabGroupAtInstall({ ctx, base, check, manifest: JSON.parse(built) });
    // Saving an open tab's `activeTab` (D98): optional, not granted, and Chrome warns at nothing for it.
    await runProjectOpenTabAtInstall({ ctx, base, check, manifest: JSON.parse(built) });
    await shoot(page, 'projects-companion-no-permission.png');
    await page.close();

    // ---- Settings → Projects & Companion without the permission (./e2e-projects/settings.mjs) -----------------------
    const areaNoPermission = await companionArea({
      ctx,
      base,
      state: 'no-permission',
      name: 'no-permission',
      shoot,
      sleep,
      errors,
      looks: true,
    });
    check(
      'settings: without the permission the companion’s tab says so quietly (the example projects meanwhile), where its settings live, «Set up the companion» (its onboarding) and «Connect the companion»; no port opened',
      areaNoPermission.intro.includes('set up in Terminal') &&
        areaNoPermission.sentence.includes('Until it is, Projects shows example projects.') &&
        areaNoPermission.buttons.join() === 'Set up the companion,Connect the companion' &&
        areaNoPermission.decides.includes('config.toml') &&
        Object.keys(areaNoPermission.lines).length === 0 &&
        starts() === 0,
      JSON.stringify(areaNoPermission),
    );

    // ---- the permission granted (installed once with it required, then as built)
    // -------------------------------------
    const manifest = JSON.parse(built);
    const grant = async () => {
      writeFileSync(
        join(ext, 'manifest.json'),
        JSON.stringify({
          ...manifest,
          permissions: [...manifest.permissions, 'nativeMessaging', 'tabGroups'],
          optional_permissions: manifest.optional_permissions.filter(p => p !== 'nativeMessaging' && p !== 'tabGroups'),
        }),
      );
      await load();
      writeFileSync(join(ext, 'manifest.json'), built);
      await load();
    };
    await grant();

    // ---- a check alone, repeated (--check, --repeat): the short way to the project, then only that check
    // ---------------
    if (alone) {
      setMode({ mode: 'normal' });
      registerHost();
      page = await open('#/projects');
      await waitState(page, 'ready');
      await page.getByRole('link', { name: /^repo/ }).click();
      const tree = page.getByRole('tree', { name: 'Files' });
      await tree.locator('[data-path="src"]').waitFor({ timeout: 10_000 });
      command({ addFile: { project: 'p_abcdefgh23', path: 'added-by-event.txt', text: 'new\n' } });
      command({
        event: { name: 'files.changed', project: 'p_abcdefgh23', data: { paths: ['added-by-event.txt'], more: false } },
      });
      await tree.locator('[data-path="added-by-event.txt"]').waitFor({ timeout: 10_000 });
      const runs = {
        [PROJECTS_ALONE[0]]: () => serverRestarted(page, tree),
        [PROJECTS_ALONE[1]]: () => runProjectTerminalSync({ ctx, base, page, check, shoot, sleep, logOf, waitState }),
        [PROJECTS_ALONE[2]]: async () => {
          page = await runProjectTabGroups({
            ctx,
            cdp,
            base,
            page,
            check,
            shoot,
            sleep,
            logOf,
            waitState,
            open,
          });
          await runProjectTabGroupRestart({
            chromium,
            dist,
            root: ROOT,
            hostName: HOST_NAME,
            check,
            shoot,
            sleep,
          });
        },
        [PROJECTS_ALONE[3]]: async () => {
          page = await runProjectOpenTab({ ctx, cdp, base, page, check, shoot, sleep, waitState, open });
          await runProjectOpenTabGroups({ chromium, dist, root: ROOT, hostName: HOST_NAME, check, shoot, sleep });
        },
        [PROJECTS_ALONE[4]]: async () => {
          page = await runProjectEntity({
            ctx,
            cdp,
            base,
            page,
            check,
            shoot,
            sleep,
            waitState,
            open,
            logOf,
          });
          await runProjectEntityOwn({ chromium, dist, root: ROOT, hostName: HOST_NAME, check, shoot, sleep });
        },
        [PROJECTS_ALONE[5]]: async () => {
          page = await runProjectFromOpenTabs({ ctx, cdp, base, page, check, shoot, sleep, waitState, open });
          await runProjectFromOpenTabsOwn({ chromium, dist, root: ROOT, check, shoot, sleep });
        },
        [PROJECTS_ALONE[6]]: async () => {
          page = await runProjectParts({ ctx, page, check, shoot, sleep, waitState, open, logOf, command });
        },
        [PROJECTS_ALONE[7]]: async () => {
          page = await runProjectSettings({ ctx, page, check, shoot, sleep, waitState, open });
        },
        [PROJECTS_ALONE[8]]: async () => {
          page = await runProjectFoldersTree({ ctx, page, check, shoot, sleep, waitState, open, logOf, command });
        },
        [PROJECTS_ALONE[9]]: () => runPopupAllProjects({ chromium, dist, root: ROOT, check, shoot, sleep }),
        [PROJECTS_ALONE[10]]: () => runProjectTerminalReveal({ ctx, page, check, shoot, sleep, waitState }),
        [PROJECTS_ALONE[11]]: () =>
          runPopupProjectsOnOpen({ chromium, dist, root: ROOT, hostName: HOST_NAME, check, shoot, sleep }),
        [PROJECTS_ALONE[12]]: () =>
          runGrantConnect({ chromium, dist, root: ROOT, hostName: HOST_NAME, check, shoot, sleep }),
        [PROJECTS_ALONE[13]]: () =>
          runProjectsOffline({ chromium, dist, root: ROOT, hostName: HOST_NAME, check, shoot, sleep }),
        [PROJECTS_ALONE[14]]: () =>
          runBrowserProfiles({ chromium, dist, root: ROOT, hostName: HOST_NAME, check, shoot, sleep, companion }),
        [PROJECTS_ALONE[15]]: () =>
          runCompanionOpenedFiles({ page, base, check, shoot, sleep, command, logOf, setMode, waitState }),
      };
      for (let i = 0; i < alone.repeat; i++) for (const name of chosen) await runs[name]();
      check('projects: no console error or page error', errors.length === 0, errors.join(' | '));
      return;
    }

    // ---- not installed: no host's manifest yet
    // --------------------------------------------------------------------------
    page = await open('#/projects');
    await waitState(page, 'not-installed');
    const notInstalled = await bar(page).innerText();
    check(
      'projects: granted, no host registered → «not installed», with Chrome’s words and «Check again»',
      notInstalled.includes('not installed') && notInstalled.includes('Check again'),
      notInstalled.replace(/\s+/g, ' '),
    );

    // ---- not running, tried again every 5 s
    // ------------------------------------------------------------------------------
    setMode({ mode: 'not-running' });
    registerHost();
    await bar(page).getByRole('button', { name: 'Check again' }).click();
    await waitState(page, 'not-running');
    const firstStarts = starts();
    await sleep(11_000);
    const retried = starts() - firstStarts;
    const notRunning = await bar(page).innerText();
    check(
      'projects: the relay’s `not-running` → «not running», `devtab doctor`, tried again every 5 s by itself',
      notRunning.includes('devtab doctor') &&
        retried >= 2 &&
        retried <= 3 &&
        (await connection(page)) === 'not-running',
      `${retried} tries in 11 s; ${notRunning.replace(/\s+/g, ' ')}`,
    );
    await shoot(page, 'projects-companion-not-running.png');

    // ---- another version: the next automatic try meets it
    // ------------------------------------------------------------
    setMode({ mode: 'version' });
    await waitState(page, 'version-mismatch', 8_000);
    const version = await bar(page).innerText();
    check(
      'projects: no API version in common → «version-mismatch», saying which side to update',
      version.includes('update the extension'),
      version.replace(/\s+/g, ' '),
    );

    // ---- connected, no project
    // ---------------------------------------------------------------------------------------
    setMode({ mode: 'empty' });
    await bar(page).getByRole('button', { name: 'Check again' }).click();
    await waitState(page, 'ready-empty');
    // The state comes with the companion's `hello`, its empty list with the answer to `projects.list` after it: until
    // then the page still shows the demo's list. The empty list's command is what it waits for, not the state.
    await page.locator('.kit-projects-empty .kit-projects-command').waitFor({ timeout: 10_000 });
    const empty = await page.locator('.kit-projects-home').innerText();
    check(
      'projects: connected without a project → «ready-empty», saying how to add one',
      empty.includes('cd <project> && devtab add') && (await page.getByRole('note').count()) === 0,
      empty.replace(/\s+/g, ' ').slice(0, 120),
    );

    // ---- ready (the empty host's port is lost: the section wins it back from a host with projects)
    // --------------------
    setMode({ mode: 'normal' });
    command({ exit: true });
    await waitState(page, 'ready');
    await page.getByRole('link', { name: /^repo/ }).waitFor({ timeout: 10_000 });
    const listed = await page.locator('.kit-projects-item-name').allInnerTexts();
    check(
      'projects: the companion’s projects listed; the lost port came back (reconnecting → ready)',
      listed.includes('repo') && (await statesOf(page)).includes('reconnecting'),
      `${listed.join(' | ')}; ${(await statesOf(page)).join(' → ')}`,
    );
    check(
      'projects: the hostile project’s name and branch are text, no element made from them (S17)',
      listed.includes(HOSTILE_STRINGS.name) &&
        // The projects' marks are images of the package's own files, named by colour and letter only.
        (await page.evaluate(
          () =>
            document.querySelectorAll('.kit-projects img:not(.kit-projects-project-mark), .kit-projects script')
              .length === 0 &&
            [...document.querySelectorAll('.kit-projects img.kit-projects-project-mark')].every(img =>
              /^\/project-marks\/[a-z]+\/([0-9a-f]{4}|none)\.svg$/.test(img.getAttribute('src')),
            ),
        )) &&
        (await page.evaluate(() => window.__pwned)) === undefined,
      listed.join(' | '),
    );
    await shoot(page, 'projects-companion-list.png');

    // ---- the demo's projects beside the companion (demo-projects §4.7): the page showed the demo before the
    // permission, so the examples are in the registry; the companion's list leaves them there — a group of their own,
    // the page of their parts — and the companion is never asked for them
    // ------------------------------------------------------------
    {
      const examples = await page.evaluate(async () => {
        const registry = (await chrome.storage.local.get('projects.entities'))['projects.entities']?.projects ?? [];
        const group = document.querySelector('[data-group="stand-in"]');
        return {
          registry: registry.filter(p => p.id.startsWith('p_demo0')).map(p => p.id),
          title: group?.querySelector('.kit-projects-group-title')?.textContent ?? null,
          rows: group ? group.querySelectorAll('[data-project-entity^="p_demo0"]').length : 0,
          line: group?.querySelector('.kit-projects-item-path')?.textContent ?? null,
        };
      });
      const mark = logOf().length;
      const ledger = await open('#/projects/p_demo0ledgr');
      const parts = await ledger
        .locator('[data-project-folders="standIn"]')
        .waitFor({ timeout: 10_000 })
        .then(
          () => true,
          () => false,
        );
      const note = await ledger
        .locator('[data-project-folder-note="standIn"]')
        .textContent({ timeout: 2_000 })
        .catch(() => null);
      await ledger.locator('[data-project-remove]').click();
      const box = ledger.locator('[data-remove-project] [data-remove-folder="p_demo0ledgr"] [role="checkbox"]');
      await box.waitFor({ timeout: 10_000 });
      const inactive = await box.isDisabled();
      await ledger.keyboard.press('Escape');
      const askedFor = logOf()
        .slice(mark)
        .filter(r => JSON.stringify(r).includes('p_demo0ledgr')).length;
      await ledger.close();
      check(
        'projects: the demo’s projects stay beside the companion — in the registry, a group «Examples» saying «Example — shows without the companion», the page of their parts with the demo’s line, the box of «Remove…» inactive; the companion is never asked for them',
        examples.registry.length === 5 &&
          examples.title === 'Examples' &&
          examples.rows === 5 &&
          examples.line === 'Example — shows without the companion' &&
          parts &&
          note === 'This is an example project: its files show while the companion is not connected.' &&
          inactive &&
          askedFor === 0,
        JSON.stringify({ ...examples, parts, note, inactive, askedFor }),
      );
    }

    // ---- three tabs: one connection (the service worker's), every tab sees the companion
    // -----------------------------
    {
      const hostsBefore = starts();
      const hellosBefore = logOf().filter(r => r.event === 'in' && r.type === 'hello').length;
      const more = [await open('#/projects'), await open('#/projects')];
      await Promise.all(more.map(p => waitState(p, 'ready')));
      const seen = await Promise.all([page, ...more].map(p => connection(p)));
      const hosts = starts() - hostsBefore;
      const hellos = logOf().filter(r => r.event === 'in' && r.type === 'hello').length - hellosBefore;
      for (const p of more) await p.close();
      check(
        'projects: three tabs — every one sees the companion, over one port (no new host, no new `hello`)',
        seen.every(s => s === 'ready') && hosts === 0 && hellos === 0,
        `${seen.join(', ')}; ${hosts} host(s) started, ${hellos} hello(s) for the two new tabs`,
      );
    }

    // ---- Settings → Projects & Companion, connected: what the companion decides, with the commands
    // ----------------------
    const areaReady = await companionArea({
      ctx,
      base,
      state: 'ready',
      name: 'ready',
      shoot,
      sleep,
      errors,
      looks: true,
      copy: true,
    });
    const said = areaReady.lines;
    check(
      'settings: connected — the companion’s version; each thing it reports in plain words with the command beside it (trusted folders, files that run by themselves, deleting, writing, the environment, limits); nothing to switch; a command copied',
      /Companion \S+ · Its server \S+/.test(areaReady.row) &&
        said.folders?.commands.includes('devtab trust <folder>') &&
        said.executes?.commands.join() === 'devtab files policy --executes read' &&
        said.deleting?.commands.length === 0 &&
        said.paused?.text.includes('Not paused.') &&
        said.environment?.commands.join() === 'devtab env capture' &&
        !!said.limits &&
        areaReady.controls === 0 &&
        areaReady.permission.includes('Allowed') &&
        JSON.stringify(areaReady.copied) === JSON.stringify(['devtab files policy --executes read']),
      JSON.stringify(areaReady),
    );
    const update = areaReady.updates;
    check(
      'settings: the companion’s update — its state in one sentence, «Check now», how it updates, the channel and where it looks first, each with the commands that change it; nothing to switch',
      /^This is \S+\. Not checked for updates yet\.$/.test(update?.sentence ?? '') &&
        JSON.stringify(update.buttons) === JSON.stringify(['Check now']) &&
        update.lines.updateMode?.join() === 'devtab update mode notify,devtab update mode off' &&
        update.lines.updateChannel?.join() === 'devtab update channel beta' &&
        update.lines.updateSource?.join() === 'devtab update source github' &&
        update.controls === 0,
      JSON.stringify(update),
    );
    // A companion that reports less: never set up, an older welcome with two limits.
    await freshMode({ mode: 'fresh', contentFlag: false });
    const areaLess = await companionArea({
      ctx,
      base,
      state: 'not-initialised',
      name: 'reports-less',
      shoot,
      sleep,
      errors,
    });
    await freshMode({ mode: 'normal' });
    check(
      'settings: a companion that reports less has those lines absent, not guessed (no rule for files that run by themselves, no second limit); `devtab init` said',
      !areaLess.lines.executes &&
        areaLess.lines.folders?.text.includes('None.') &&
        !areaLess.lines.limits?.text.includes('files opened from the system') &&
        areaLess.row.includes('devtab init'),
      JSON.stringify(areaLess),
    );
    check(
      'settings: the local history’s term and size as the companion reports them (`companion.state.history`), with `devtab history status` and the command that changes it, read only; a companion older than the setting has no such line',
      said.history?.text.includes('5 working days and up to 512 MiB per project') &&
        JSON.stringify(said.history.commands) ===
          JSON.stringify(['devtab history status', 'devtab history keep --all --days <days>']) &&
        !areaLess.lines.history,
      JSON.stringify({ ready: said.history ?? null, less: areaLess.lines.history ?? null }),
    );
    // The worker's connection is back on a host with projects before the section's next command.
    await waitState(page, 'ready');

    // ---- a project: its tree
    // ------------------------------------------------------------------------------------------------
    await page.getByRole('link', { name: /^repo/ }).click();
    const tree = page.getByRole('tree', { name: 'Files' });
    await tree.locator('[data-path="src"]').waitFor({ timeout: 10_000 });
    const marks = {
      ignored: await tree.locator('[data-path="build"]').getAttribute('data-ignored'),
      secret: await tree.locator('[data-path=".env"] [data-mark="secret"]').count(),
      linkOut: await tree.locator('[data-path="link-out"]').isDisabled(),
      linkMark: await tree.locator('[data-path="link-out"] [data-mark="link"]').count(),
      git: await tree.locator('[data-path=".git"]').count(),
    };
    check(
      'projects: the tree — ignored dimmed, the secret marked, a link out of the project shown and not opened, no .git',
      marks.ignored === '' && marks.secret === 1 && marks.linkOut && marks.linkMark === 1 && marks.git === 0,
      JSON.stringify(marks),
    );

    // ---- the page's own context menus (D65; ./e2e-projects/contextMenus.mjs)
    // --------------------------------------------
    await runContextMenus({ page, check, shoot });

    // ---- a file
    // ----------------------------------------------------------------------------------------------------------
    const frame = page.locator('iframe.kit-projects-frame');
    const shown = () => frame.evaluate(el => Number(el.dataset.shown ?? 0));
    const editorShows = (n, mode) =>
      page.waitForFunction(
        ([n, mode]) => {
          const el = document.querySelector('iframe.kit-projects-frame');
          return el && Number(el.dataset.shown ?? 0) > n && (!mode || el.dataset.mode === mode);
        },
        [n, mode],
        { timeout: 45_000 },
      );
    await tree.locator('[data-path="src"]').click();
    await tree.locator('[data-path="src/app.txt"]').click();
    await frame.and(page.locator('[data-ready]')).waitFor({ timeout: 45_000 });
    await editorShows(0, 'file');
    await page.locator('.kit-projects-save[data-state="saved"]').waitFor({ timeout: 10_000 });
    const writable = await page.locator('.kit-projects-editor-bar').innerText();
    check(
      'projects: a file of a writable project opens in the editor, editable (saved by itself)',
      !writable.includes('Read only') && writable.includes('Saved'),
      writable.replace(/\s+/g, ' '),
    );

    // ---- its diff with HEAD
    // ------------------------------------------------------------------------------------------------
    let n = await shown();
    await page.getByRole('radio', { name: 'Diff', exact: true }).click();
    await editorShows(n, 'diff');
    const changes = Number(await frame.getAttribute('data-changes'));
    check('projects: its diff with HEAD (diff.sides) shows the companion’s three hunks', changes === 3, `${changes}`);
    await shoot(page, 'projects-companion-diff.png');

    // ---- the changes
    // --------------------------------------------------------------------------------------------------
    await switchOf(page, /^Commit/).click();
    const commit = page.getByRole('region', { name: 'Commit' });
    await commit.locator('.kit-projects-change').first().waitFor({ timeout: 10_000 });
    const groups = await commit.locator('.kit-projects-change-group-title').allInnerTexts();
    const files = await commit.locator('.kit-projects-change .kit-projects-row-name').allInnerTexts();
    check(
      'projects: the changes (git.status) in «Changes» and «New files»',
      groups.includes('Changes') && groups.includes('New files') && files.includes('src/app.txt'),
      `${groups.join(', ')}: ${files.join(', ')}`,
    );
    await commit.getByRole('button', { name: /^src\/app\.txt/ }).click();
    await commit.getByRole('group', { name: 'Chunks of src/app.txt' }).waitFor({ timeout: 10_000 });
    const chunks = await commit
      .getByRole('group', { name: 'Chunks of src/app.txt' })
      .locator('.kit-projects-chunk')
      .count();
    check('projects: a changed file’s hunks (git.hunks) listed', chunks === 3, `${chunks} chunks`);
    await shoot(page, 'projects-companion-commit.png');
    await switchOf(page, 'Files').click();
    await tree.locator('[data-path="src"]').waitFor({ timeout: 10_000 });

    // ---- find in files, and its cancel
    // ---------------------------------------------------------------------------------
    await page.getByRole('button', { name: 'Find in files…', exact: true }).click();
    const field = page.getByRole('textbox', { name: 'Find in files' });
    await field.fill('line 0');
    await page.locator('.kit-projects-search-form').getByRole('button', { name: 'Find', exact: true }).click();
    const found = page.getByText(/^\d+ match(es)? in \d+ files?/);
    await found.waitFor({ timeout: 10_000 });
    check('projects: find in files streams the companion’s matches', true, await found.innerText());
    await field.fill('slow-search');
    await page.locator('.kit-projects-search-form').getByRole('button', { name: 'Find', exact: true }).click();
    await page.getByText('Searching…').waitFor({ timeout: 5_000 });
    await sleep(600);
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await page.getByText('Cancelled.').waitFor({ timeout: 5_000 });
    await sleep(500);
    const cancelSent = logOf().some(r => r.event === 'in' && r.type === 'cancel');
    check('projects: a search cancelled — the `cancel` frame sent, «Cancelled.» shown', cancelSent);

    // ---- history
    // ---------------------------------------------------------------------------------------------------------
    await tree.locator('[data-path="docs"]').click();
    await tree.locator('[data-path="docs/readme.md"]').click();
    await page.getByRole('button', { name: 'Show history', exact: true }).click();
    const history = page.getByRole('region', { name: 'History' });
    await history.getByRole('listitem').first().waitFor({ timeout: 10_000 });
    const labels = await history.locator('.kit-projects-point-label').allInnerTexts();
    n = await shown();
    await history.getByRole('listitem').first().getByRole('button', { name: 'Compare with current' }).click();
    await editorShows(n, 'diff');
    await history.getByRole('radio', { name: 'Project' }).click();
    await history.getByRole('listitem').first().waitFor({ timeout: 10_000 });
    const projectLabels = await history.locator('.kit-projects-point-label').allInnerTexts();
    check(
      'projects: the history of a file (history.file) compared with the current file (diff.sides with a point); the project’s',
      labels.join('|') === 'External change|Second commit|First commit' && projectLabels.length > 0,
      `${labels.join(' | ')}; project: ${projectLabels.join(' | ')}`,
    );

    // ---- an event reads the tree again
    // -------------------------------------------------------------------------------
    command({ addFile: { project: 'p_abcdefgh23', path: 'added-by-event.txt', text: 'new\n' } });
    command({
      event: { name: 'files.changed', project: 'p_abcdefgh23', data: { paths: ['added-by-event.txt'], more: false } },
    });
    await tree.locator('[data-path="added-by-event.txt"]').waitFor({ timeout: 10_000 });
    check('projects: `files.changed` reads the tree again (a new file appears)', true);

    // ---- the server restarted
    // ------------------------------------------------------------------------------------------
    await serverRestarted(page, tree);

    // ---- the port lost, won back
    // ------------------------------------------------------------------------------------------
    await page.evaluate(() => (window.__states = []));
    const before = starts();
    command({ exit: true });
    await page.waitForFunction(() => window.__states.includes('reconnecting'), null, { timeout: 10_000 });
    await waitState(page, 'ready');
    await tree.locator('[data-path="src/app.txt"]').waitFor({ timeout: 10_000 });
    check(
      'projects: the port lost → «reconnecting» → a new port, everything read again',
      starts() === before + 1 && (await page.getByRole('note').count()) === 0,
      `${(await statesOf(page)).join(' → ')}; ${starts() - before} new host(s)`,
    );
    await shoot(page, 'projects-companion-project.png');

    // ---- the installation's number in `hello` (D42, the companion's step O3) --------------------------------------
    const install = await runCompanionInstall({
      page,
      origin: `chrome-extension://${id}/`,
      check,
      command,
      logOf,
      waitState,
    });

    // ---- the address shows, it does not act (F6)
    // -----------------------------------------------------------------------
    const beforeAddresses = logOf().length;
    for (const hash of [
      '#/projects/p_abcdefgh23/src%2Fapp.txt%3Fsave%3D1',
      '#/projects/p_abcdefgh23/..%2F..%2Fetc%2Fhosts',
      '#/projects/p_abcdefgh23/commit',
      '#/projects/p_abcdefgh23/.git%2Fconfig',
    ]) {
      await page.goto(`${base}${hash}`);
      await page.locator('.kit-projects').waitFor({ timeout: 10_000 });
      await sleep(400);
    }
    // The reads of stage 3, the two of stages 4–6 that change nothing (the trusted folders, the recent messages),
    // what a push would send (stage 6a: read with the companion's guarded git, no network), and the companion's update
    // and the other browser profiles as Settings reads them (`update.status`, `profiles.list`). `profile.setBrowser` is
    // the greeting's: which browser this is, said after every handshake whatever the address, and nothing else.
    const reads = [
      ...METHODS,
      ...COMPLETION_METHODS,
      'locations.list',
      'git.messages',
      'git.outgoing',
      'update.status',
      'profiles.list',
      'profile.setBrowser',
    ];
    const methods = [
      ...new Set(
        logOf()
          .filter(r => r.event === 'in' && r.type === 'call')
          .map(r => r.method),
      ),
    ];
    const fromAddresses = logOf()
      .slice(beforeAddresses)
      .filter(r => r.event === 'in' && r.type === 'call' && !reads.includes(r.method));
    check(
      'projects: the address never triggers an action — only reads were ever called, none from the addresses (F6)',
      methods.every(m => reads.includes(m)) && fromAddresses.length === 0,
      methods.join(', '),
    );

    // ---- the second project: a long answer in pieces, hostile strings
    // ----------------------------------------------------
    await page.goto(`${base}#/projects/p_hostile001`);
    await tree.locator('[data-path="many"]').waitFor({ timeout: 15_000 });
    const chunkedBefore = logOf().filter(r => r.event === 'out' && r.type === 'chunk').length;
    await tree.locator('[data-path="many"]').click();
    const last = tree.locator('[data-path^="many/4999-"]');
    await last.waitFor({ timeout: 20_000 });
    const entries = await tree.locator('[data-path^="many/"]').count();
    const truncated = await tree.getByText('Not every entry is shown.').count();
    const chunkFrames = logOf().filter(r => r.event === 'out' && r.type === 'chunk').length - chunkedBefore;
    check(
      'projects: a folder answered in pieces (> 1 MiB) is joined whole: 5000 entries, the last one there, «not every entry»',
      entries === 5000 && truncated === 1 && chunkFrames >= 2,
      `${entries} entries, ${chunkFrames} chunk frames`,
    );
    n = await shown();
    await tree.locator('[data-path="large.txt"]').click();
    await editorShows(n, 'file');
    const largeFrames =
      logOf().filter(r => r.event === 'out' && r.type === 'chunk').length - chunkedBefore - chunkFrames;
    check(
      'projects: a 2 MiB file answered in pieces opens in the editor',
      largeFrames >= 2,
      `${largeFrames} chunk frames`,
    );
    const hostileTree = await tree.innerText();
    const branch = await page.locator('.kit-projects-bar-branch').innerText();
    await page.getByRole('button', { name: 'Find in files…', exact: true }).click();
    await page.getByRole('textbox', { name: 'Find in files' }).fill('hostile');
    await page.locator('.kit-projects-search-form').getByRole('button', { name: 'Find', exact: true }).click();
    await page.locator('.kit-projects-result-line').first().waitFor({ timeout: 10_000 });
    const line = await page.locator('.kit-projects-result-text').first().innerText();
    await tree.locator('[data-path="notes.txt"]').click();
    await page.getByRole('button', { name: 'Show history', exact: true }).click();
    const label = await page.locator('.kit-projects-point-label').first().innerText({ timeout: 10_000 });
    const injected = await page.evaluate(() => ({
      pwned: window.__pwned ?? null,
      // The projects' marks are images of the package's own files, named by colour and letter only.
      elements:
        document.querySelectorAll(
          '.kit-projects img:not(.kit-projects-project-mark), .kit-projects svg[onload], .kit-projects b',
        ).length +
        [...document.querySelectorAll('.kit-projects img.kit-projects-project-mark')].filter(
          img => !/^\/project-marks\/[a-z]+\/([0-9a-f]{4}|none)\.svg$/.test(img.getAttribute('src')),
        ).length,
      escapes: document.body.innerText.includes('\u001b'),
      links: [...document.querySelectorAll('.kit-projects a')].filter(a => a.href.includes('evil')).length,
    }));
    check(
      'projects: hostile file names, branch, history labels and lines are drawn as text; escape sequences as symbols (З3, S17)',
      hostileTree.includes(HOSTILE_STRINGS.file) &&
        branch === HOSTILE_STRINGS.branch &&
        line.includes('␛[31mhostile') &&
        label.includes('␛]8;;https://evil.invalid/␇click me') &&
        injected.pwned === null &&
        injected.elements === 0 &&
        !injected.escapes &&
        injected.links === 0,
      `${JSON.stringify(injected)}; ${line}; ${label}`,
    );
    await shoot(page, 'projects-companion-hostile.png');

    // ---- diagnostics for the companion (`log.write`, docs: research/logging.md §3.6): after F6, which holds that
    // nothing but reads was ever called before it
    // -------------------------------------------------------------------------
    await runCompanionDiagnostics({ ctx, base, check, sleep, logOf, setMode: freshMode });

    // ---- scratches on disk by the companion (D58, the contract's `scratch.*`)
    // -----------------------------------------
    await runScratchesOnDisk({ ctx, base, check, logOf, setMode: freshMode });

    // ---- stages 4–6: classes, adding, writing files, committing (rows 4.5, 5.4, 6.5)
    // ------------------------------------
    await runCompanionWrites({ page, check, shoot, sleep, command, logOf, setMode, waitState });

    // ---- completion's level 2 (D66): the project's names and paths through the companion
    // ------------------------------
    await runCompanionCompletion({ page, check, shoot, sleep, command, logOf, setMode, waitState, report });

    // ---- navigation by name (D64): where a name is declared, through the companion's index
    // ---------------------------
    await runCompanionNavigation({ page, check, shoot, sleep, command, logOf, setMode, waitState });

    // ---- stage 7: the local history, restore, clearing, «Open in Compare code» (row 7.5) ---------------------------
    await runCompanionHistory({ page, check, shoot, sleep, command, logOf, setMode, waitState });

    // ---- the git history (D71): the log, a commit, revisions compared, blame, a block's history ---------------------
    await runCompanionGitHistory({ page, check, shoot, sleep, command, logOf, setMode, waitState });

    // ---- the Git log's table with the commit graph (`git.graph.*`): drawn, scrolled, the keys, the blame's commit
    // ----
    await runCompanionGraph({ ctx, base, page, check, shoot, sleep, command, logOf, setMode, waitState, time });

    // ---- the graph's labels: `main` and `v1.0`, `origin & main`, `+N` in a narrow view ------------------------------
    await runCompanionGraphLabels({ ctx, base, page, check, shoot, sleep, command, setMode, waitState });

    // ---- the graph's highlights (current branch, mine, merges) and which branches hold the chosen commit
    // -------------
    await runCompanionGraphHighlights({ ctx, base, page, check, shoot, sleep, command, logOf, setMode, waitState });

    // ---- following the graph's lines: the piece of a branch lit, a long edge's arrow, → and ← with the choice
    // ---------
    await runCompanionGraphFollow({ ctx, base, page, check, shoot, sleep, command, logOf, setMode, waitState });

    // ---- the graph's order: by date or merges grouped, the chosen commit kept and in view
    // ------------------------------
    await runCompanionGraphOrder({ ctx, base, page, check, shoot, sleep, command, logOf, setMode, waitState });

    // ---- the graph's filters: only matching commits, dashed edges across the hidden ones, «Clear»
    // --------------------
    await runCompanionGraphFilters({ ctx, base, page, check, shoot, sleep, logOf });

    // ---- two branches against each other: what only each has, the commit they share
    // -----------------------------------
    await runCompanionGraphCompare({ ctx, base, page, check, shoot, sleep, command, logOf, setMode, waitState });

    // ---- the graph brought up to date after a commit: the choice and the anchor kept, the top shows the new commit
    // ----
    await runCompanionGraphRefresh({ page, check, shoot, sleep, command, logOf, setMode, waitState });
    // ---- branches (D73): the popup, a switch refused and one made, a new branch, a delete and its restore
    // -------------
    await runCompanionBranches({ page, check, shoot, command, logOf, setMode, waitState, sleep });

    // ---- the bottom panel's tiles and the project's terminal (specs/project-panels.md)
    // --------------------------------
    await runProjectTerminalPanel({ page, check, shoot, sleep, command, logOf, waitState });
    // One session, many views: an end in either place closes the other's tab; where else a session is shown.
    await runProjectTerminalSync({ ctx, base, page, check, shoot, sleep, logOf, waitState });
    // D102: «Show in Projects» from the project's terminal — the same page shows the path.
    await runProjectTerminalReveal({ ctx, page, check, shoot, sleep, waitState });

    // ---- switching between projects: each kept as left, over a reload, a new tab, a closed tab's terminal
    // ------------
    await runProjectSwitching({ ctx, base, page, check, shoot, sleep, logOf, waitState });
    // ---- a project's mark on its tabs: the title, the icon, choosing it, the new window
    // (./e2e-projects/projectMarks.mjs)
    await runProjectMarks({ ctx, base, page, ext, check, shoot, waitState });

    // ---- a project's links (project-links): paste, drop, open, bring forward, open all, edit, remove
    // ------------------
    await runProjectLinks({ ctx, base, page, check, shoot, sleep, logOf, waitState });

    // ---- a project's tab group (project-tab-group): the setting, its tabs, links, the menu, the hand, folding, Reopen
    // ----
    page = await runProjectTabGroups({
      ctx,
      cdp,
      base,
      page,
      check,
      shoot,
      sleep,
      logOf,
      waitState,
      open,
    });
    // ---- the same after a restart of the browser, in a browser of its own
    // ---------------------------------------------
    await runProjectTabGroupRestart({ chromium, dist, root: ROOT, hostName: HOST_NAME, check, shoot, sleep });

    // ---- saving an open tab to a project (project-add-open-tab): the permission, the menu, what Chrome lets it read
    // --------
    page = await runProjectOpenTab({ ctx, cdp, base, page, check, shoot, sleep, waitState, open });
    // ---- the same with tab groups on, in a browser of its own: granting tabGroups again here would reload the
    // extension --
    await runProjectOpenTabGroups({ chromium, dist, root: ROOT, hostName: HOST_NAME, check, shoot, sleep });

    // ---- a project as one thing (project-entity): nothing lost, one made here, its parts, without the companion
    // --------
    page = await runProjectEntity({ ctx, cdp, base, page, check, shoot, sleep, waitState, open, logOf });
    // ---- the first run over an older build's records, a tab group, a folder gone: in a browser of its own
    // ---------------
    await runProjectEntityOwn({ chromium, dist, root: ROOT, hostName: HOST_NAME, check, shoot, sleep });

    // ---- a new project from what is open (project-from-open-tabs): the menu's item, the tab you were on
    // ----------------
    page = await runProjectFromOpenTabs({ ctx, cdp, base, page, check, shoot, sleep, waitState, open });
    // ---- a group, a window, ticked tabs, `tabs` taken back and asked for: in browsers of their own
    // ----------------------
    await runProjectFromOpenTabsOwn({ chromium, dist, root: ROOT, check, shoot, sleep });

    // ---- a project's parts (project-parts): folders many to many, one at a time, two projects merged, old addresses
    // -----
    page = await runProjectParts({ ctx, page, check, shoot, sleep, waitState, open, logOf, command });

    // ---- a project's settings (project-settings): the section's defaults, a project's own, own window, a merge
    // -------
    page = await runProjectSettings({ ctx, page, check, shoot, sleep, waitState, open });

    // ---- all of a project's folders in one tree (project-folders-tree): both views, lazy roots, search, commit groups --
    page = await runProjectFoldersTree({ ctx, page, check, shoot, sleep, waitState, open, logOf, command });

    // ---- the toolbar menu's list of every project (popup-all-projects): in a browser of its own, no companion -----------
    await runPopupAllProjects({ chromium, dist, root: ROOT, check, shoot, sleep });
    // ---- the toolbar menu's projects with no page of ours opened before it (popup-projects-on-open): a browser of its own --
    await runPopupProjectsOnOpen({ chromium, dist, root: ROOT, hostName: HOST_NAME, check, shoot, sleep });
    // ---- without the companion, the projects that hold only its folder hidden; a folder it stops listing
    // (projects-offline-hide): a browser of its own ---------------------------------------------------------------------
    await runProjectsOffline({ chromium, dist, root: ROOT, hostName: HOST_NAME, check, shoot, sleep });
    // ---- projects and scratches by browser profile: the question, the names, two Chrome profiles on the real companion ---
    await runBrowserProfiles({ chromium, dist, root: ROOT, hostName: HOST_NAME, check, shoot, sleep, companion });
    // ---- «Connect the companion» allowed while the extension runs (companion-grant-connect): a browser of its own ------
    await runGrantConnect({ chromium, dist, root: ROOT, hostName: HOST_NAME, check, shoot, sleep });

    // ---- push: the window on the companion's data, the first permission, every refusal, Cancel (row 6а.3) -----------
    await runCompanionPush({ page, check, shoot, sleep, command, logOf, setMode, waitState });

    // ---- the companion stops and comes back (D51): unsaved edits kept, an interrupted save not repeated
    // --------------
    await runCompanionReconnect({ page, check, shoot, sleep, command, logOf, setMode, waitState });

    // ---- files opened from the system (D42, step O2)
    // -----------------------------------------------------------------
    await runCompanionOpenedFiles({ page, base, check, shoot, sleep, command, logOf, setMode, waitState });

    // ---- a file opened from the system when the companion stops and comes back (D42, D51)
    // ------------------------------
    await runOpenedFileReconnect({ page, check, shoot, sleep, command, logOf, setMode, waitState });

    // ---- the companion does not come back by itself: removed, or the permission taken back, while it is away
    // -----------
    page = await runHeldEnds({
      page,
      open,
      grant,
      registerHost,
      host,
      profile,
      hostName: HOST_NAME,
      check,
      shoot,
      sleep,
      command,
      logOf,
      setMode,
      waitState,
    });

    // ---- the permission removed: the worker closes its port
    // ------------------------------------------------------------------
    const live = logOf()
      .filter(r => r.event === 'start')
      .at(-1).pid;
    await page.evaluate(() => chrome.permissions.remove({ permissions: ['nativeMessaging'] }));
    await waitState(page, 'no-permission');
    await page.getByRole('note').waitFor({ timeout: 10_000 });
    await sleep(1_000);
    const ended = logOf().some(r => r.pid === live && r.event === 'stdin-end');
    check(
      'projects: the permission removed → «no permission», the demo, and the worker closed its port',
      ended,
      `host ${live}`,
    );
    // A file that arrives now waits beside «Connect the companion» (D42): the token leaves the address all the same.
    await page.goto(`${base}#/projects/open/ee0000000000000000000000000000ff`);
    const waiting = page.locator('[data-arrival]');
    await waiting.waitFor({ timeout: 10_000 });
    const waits = await waiting.innerText();
    check(
      'open files: without the permission a file waits — one sentence beside «Connect the companion», the token gone from the address',
      waits === 'A file waits to open here. Connect the companion to open it.' &&
        (await bar(page).getByRole('button', { name: 'Connect the companion' }).isVisible()) &&
        (await page.evaluate(() => window.location.hash)) === '#/projects',
      waits,
    );
    await shoot(page, 'open-files-waiting-permission.png');

    // ---- «Connect the companion»: the click asks Chrome; granted, the section connects
    // ----------------------------------- Chrome's prompt has no answer here (finding 8): the click's request stays
    // open, the page says Chrome asks.
    await bar(page).getByRole('button', { name: 'Connect the companion' }).click();
    const asked = await bar(page).getByText('Chrome asks whether to allow it.').isVisible();
    check(
      'projects: «Connect the companion» asks Chrome from the click (the prompt stays open without a person)',
      asked && (await connection(page)) === 'no-permission',
      await bar(page).innerText(),
    );
    result.states = await statesOf(page);
    await page.close();
    // The grant the person would give, given the way this e2e can: the section connects with it.
    await grant();
    page = await open('#/projects');
    const reconnected = await waitState(page, 'ready', 15_000).then(
      () => true,
      () => false,
    );
    check(
      'projects: granted again → the section connects and shows the companion’s projects',
      reconnected && (await page.getByRole('link', { name: /^repo/ }).count()) === 1,
      await connection(page),
    );
    // The store build's worker keeps its connection when the tab closes: given back, so the other builds' hosts below
    // take the commands (a command goes to the host that reads it first).
    await page.evaluate(() => chrome.permissions.remove({ permissions: ['nativeMessaging'] }));
    await waitState(page, 'no-permission');
    await page.close();

    // ---- the free build's opened file (D42): read only, «Copy to a scratch»
    // --------------------------------------------
    await runOpenedFilesFree({
      ctx,
      cdp,
      root: ROOT,
      profile,
      wrapper,
      storeId: id,
      check,
      shoot,
      sleep,
      command,
      setMode,
      logOf,
    });
    // The free build says its own number the same way (not a Pro feature).
    const free = installsOf(logOf).filter(h => h.origin !== null && h.origin !== `chrome-extension://${id}/`);
    check(
      'companion install (free): the free build’s page says a number of its own in `hello` too',
      free.length > 0 &&
        free.every(h => typeof h.install === 'string' && INSTALL_SHAPE.test(h.install)) &&
        new Set(free.map(h => h.install)).size === 1 &&
        free[0].install !== install,
      `${free.length} hellos, ${new Set(free.map(h => h.install)).size} number(s)`,
    );

    // ---- the opened file's Pro notice in a popover build (seam `ProNotice`)
    // -----------------------------------------------
    await runOpenedFilePopover({
      ctx,
      cdp,
      root: ROOT,
      profile,
      wrapper,
      storeId: id,
      check,
      shoot,
      sleep,
      command,
      setMode,
    });

    // ---- a build without the demo (seam `StandIn`): every state before a companion, a scratch, then connected
    // ----------
    await runProjectsNoDemo({ ctx, cdp, root: ROOT, profile, wrapper, storeId: id, check, shoot, sleep, setMode });
  } finally {
    result.hostLog = logOf().length;
    await ctx.close();
    rmSync(profile, { recursive: true, force: true });
  }
  check('projects: no console error or page error', errors.length === 0, errors.join(' | '));
};
