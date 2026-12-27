/**
 * The composition root of the Projects section (AGENTS.md, "Replaceable Behavior"; the companion's specification
 * §8.1): the one place that names the implementation behind each of its seams. Parts of the page receive
 * `ProjectsBehaviors` and never import an implementation.
 *
 *   ProjectBackend   where the projects come from (./backend.ts), chosen by the connection's state (./connection.ts):
 *                    no permission or no companion → the stand-in the root ./index.ts names (seam `StandIn`,
 *                    ./standIn.ts): none, or — in a build with the demo (`DEVTAB_VARIANT=projects:withDemo`) — its
 *                    invented projects (./demo) under the «Example» notice; the companion connected (or winning its
 *                    port back) → the companion (./companion)
 *   CompanionInstall this installation's number said in every `hello` (./companionInstall.ts, D42): made once, kept
 *                    as a plain string in chrome.storage.local, so the companion finds the browser profile by it
 *   OwnBrowser       this browser's name, kind and number (./ownBrowser.ts), for the question which profile it is and the
 *                    name beside the companion's version: the same in Settings and the companion's introduction
 *   Autosave         when an edit is written (./autosave.ts): a pause after the last change, at once on leaving
 *   UnsavedEdits     edits that could not be written before their editor was left (./unsaved.ts): the page's memory
 *   WorkspaceLayout  how an open project's parts are arranged (src/app/projects/workspaceLayout.ts, D35): the side
 *                    panel with Files and Commit, the editor, History and Find in files below (`SidePanels`)
 *   LayoutMemory     where that arrangement remembers its panels (./layoutMemory.ts): chrome.storage.local with a
 *                    localStorage copy for the first render
 *   TilesMemory      where each project's bottom panel keeps its tiles (./tilesMemory.ts): chrome.storage.local
 *                    `projects.tiles.<id>` with a localStorage copy for the first render
 *   ProjectMemory    what an open project's parts leave behind and take back when the person returns to it
 *                    (./projectMemory.ts, specs/project-switching.md): the page's memory for every piece, and
 *                    chrome.storage.local `projects.state.<id>` for the open file, the recent files' carets and the open
 *                    folders — never a text, a query or a commit message
 *   ProjectEntities  the projects themselves (./projectEntities.ts, project-entity, D99): one thing each, with an id of
 *                    its own and its parts — folders of the companion (many to many), links, a mark, a tab group;
 *                    chrome.storage.local `projects.entities` under the Web Lock `devtab-project-entities`, seeded from
 *                    the recent list, in step with the companion's list and the stand-in's (the demo's projects are
 *                    projects like any, demo-projects): each list speaks only for its own folders (`standInFolders`)
 *   RecentProjects   the projects opened last (./recentProjects.ts): chrome.storage.local `projects.recent`, the
 *                    switcher's first rows and the palette's projects
 *   ProjectMarks     the colour and the letter the person chose for a project's mark (./projectMarks.ts; the mark
 *                    itself ./projectMark.ts): chrome.storage.local `projects.mark.<id>`, only the parts chosen
 *   ProjectLinks     a project's links (./projectLinks/store.ts, project-links): other sites' pages kept as an address
 *                    with a name — chrome.storage.local `projects.links.<id>`, each change under a Web Lock of its
 *                    project (./projectLinks/storage.ts), the demo's projects' too; what stands for a link's site is a
 *                    letter (seam `SiteIcons`, ../start/siteIcons.ts)
 *   ProjectLinkTabs  which tab the extension opened for which link, for the browser's session (./projectLinks/tabs.ts):
 *                    chrome.storage.session `projects.projectLinkTabs`, the tabs' ids only; the one opener of links
 *                    (./projectLinks/open.ts) writes it, and the page «New project» for the tabs it saved that stay
 *                    open (project-from-open-tabs); a removed project's links are forgotten in it
 *   ProjectLinkPlacement  where a tab just made for a link belongs (./projectLinks/placement.ts): its project's tab
 *                    group (`projectTabGroupPlacement`, ./projectTabGroup/placement.ts, project-tab-group) — the
 *                    service worker puts it there while the person keeps the projects' tabs in groups; otherwise it
 *                    stays where the opener made it, right of the project's tab (as `placeBesideProject` leaves it)
 *   ProjectReopen    «Reopen project» (./projectReopen.ts, project-tab-group §4.16): the project's page brought forward
 *                    or opened, its links through the one opener, a one-shot ask in chrome.storage.session
 *                    `projectTabGroup.reopen` for a page of another tab — made with the section's links where it has
 *                    them; absent where the page has no tab (`chrome.tabs`)
 *   ProjectFromOpenTabsBrowser  what the page «New project» reads of what is open (./projectFromOpenTabs/tabs.ts,
 *                    project-from-open-tabs): ids, places and groups with no permission, the address of the tab the
 *                    toolbar button was pressed on (`activeTab`), and — after a click on «Show …» — the titles and
 *                    addresses of one window's tabs with `tabs`, asked for then and given back when the page is done;
 *                    «Create» moves, groups and closes tabs through `ProjectFromOpenTabsHands` (./projectFromOpenTabs/
 *                    create.ts), the groups through the worker's queue
 *   ShownFolders     the folder a project with several folders showed last (./shownFolder.ts, project-parts §4.3):
 *                    chrome.storage.local `projects.shownFolder.<id>`, a record of the project
 *   ProjectSettingsStore  a project's own settings and the section's defaults for every project
 *                    (./projectSettings/store.ts, project-settings): chrome.storage.local `projects.settings.<id>` and
 *                    `projects.defaults` (the tab-group switches read from their keys of today), each change under a Web
 *                    Lock; read by the page's readers through `projectSettingsOf` (own → section → built-in); with it the
 *                    permission `tabGroups` (./projectTabGroup/permission.ts) a project's «Tab group» asks for and gives
 *                    back, a folder's own memory (./projectSettings/folderMemory.ts over chrome.storage.local and the
 *                    page's localStorage) and the project's own window (`ProjectWindows`, ./projectSettings/openWhere.ts:
 *                    `runtime.getContexts`, `windows.update`, no permission)
 *   FolderViewSettings  which view a project with several folders shows — one folder at a time, or every folder in
 *                    one tree — and the page's quick switch (./folderViewSetting.ts, project-folders-tree): field
 *                    `folderView` of project-settings' records, read and written through `ProjectSettingsStore`
 *   TreeRoots        the one-tree view's collapsed roots (./treeRoots.ts): chrome.storage.local
 *                    `projects.treeRoots.<id>`, a record of the project; its tiles — `TilesMemory` under
 *                    `projects.treeTiles.<id>` (`TREE_TILES`)
 *   ProjectTabGroupMerge  one project's tab groups made another's when the two merge (./projectTabGroup/merge.ts,
 *                    project-parts §4.12): asked of the service worker's queue. What becomes of each part of a project
 *                    in a merge or a removal — seam `ProjectPartHandlers` (./projectParts.ts) — is made by the page
 *                    from these seams (src/app/projects/projectPartHandlers.ts)
 *   TerminalPanel    the project's terminal in the bottom panel (src/app/projects/ProjectTerminal.tsx,
 *                    specs/project-panels.md): the terminal page in a frame, as the project's — a chunk of its own,
 *                    loaded when the view first shows
 *   ScratchStore     where the scratch files are kept (./scratch/store.ts, D34, D58, D59): the copy in this browser,
 *                    the page's one list (./scratch/storage.ts: chrome.storage.local, the page's memory where there is
 *                    no extension storage), kept in step by the sync engine (./scratch/engine.ts) with the providers
 *                    the person turned on (./scratch/providers.ts, chrome.storage.local) — the factory
 *                    (./scratch/factory.ts) makes them: the disk through the companion's `scratch.*` (./scratch/disk.ts,
 *                    the default), Chrome sync (./scratch/sync.ts), the DevTab.Dev server's place (not built)
 *   SideSaver        how a scratch is downloaded: «Compare code»'s seam (../compare/sideSaver.ts) — Save as through the
 *                    browser's file picker, a download where it has none; and how a project's file is saved: the same
 *                    seam's `projectSaver` (./projectSaver.ts) — `file.save` from the version the edit started from
 *   Clipboard        the editor strip's Copy, Cut, Copy all and Paste: «Compare code»'s seam (../compare/clipboard.ts) —
 *                    `navigator.clipboard` with no permission: writing from the click, reading as far as Chrome allows
 *   LastSeen         where the person's last visit of a project is remembered (./lastSeen.ts, §7.5): one time per
 *                    project in chrome.storage.local, the page's memory where it has none
 *   OpenedFiles      files opened from the system (./openFiles/files.ts, D42): the companion's, over the page's backend
 *                    (./openFiles/companion.ts — the one module that knows their wire); saved through `openedFileSaver`
 *                    (./openFiles/saver.ts), Save as through the downloads' saver; what the page keeps of them —
 *                    `OpenFilesSettings` (./openFiles/settings.ts, chrome.storage.local) — and what it may do with its own
 *                    tab when one arrives — `OwnTab` (./openFiles/ownTab.ts, the extension's tabs and windows)
 *   NavigationSource where a project's editor learns where a name is declared (./navigation.ts, D64): the factory
 *                    `navigationSource` makes the source the page's setting «Code navigation» names
 *                    (src/editorSettings/navigation.ts) — none for Off, by name through the companion's symbol index
 *                    (the default; a stand-in that asks nothing until navigation is built)
 *   LogSink          where the page's log records go while the section is open (@extension/logger, docs:
 *                    research/logging.md §3.6): to the companion over the worker's one connection
 *                    (./diagnostics/forwarder.ts, the companion's method `log.write`), with the records the other parts kept in
 *                    the session area — by the page's setting «Send diagnostics to the companion» (Off by default) and
 *                    only while the companion lists `log.write`; made with each backend, let go with it
 *   ImageRenderer    how an image opened from a path in the terminal is drawn (./imageView/renderer.ts, step 22):
 *                    `createImageBitmap` in a module worker of its own file, drawn once on a `<canvas>` — no `<img>`,
 *                    `blob:` or `data:`; the bytes are checked before (./imageView/check.ts, seam `ImageKinds`)
 */
import { standIn } from './index';
import { AUTOSAVE_DELAY_MS } from './autosave';
import { awaitsProfile, companionShown } from './backend';
import { companionBackend } from './companion/backend';
import { companionConnection } from './companionLink';
import { chromeCompanionReachStore } from './companionReach';
import { companionDiagnostics } from './diagnostics/forwarder';
import { folderViewSettingsOver } from './folderViewSetting';
import { workerImageRenderer } from './imageView/renderer';
import { chromeLastSeen } from './lastSeen';
import { chromeLayoutMemory } from './layoutMemory';
import { navigationSource } from './navigation';
import { companionOpenedFiles } from './openFiles/companion';
import { extensionOwnTab } from './openFiles/ownTab';
import { openedFileSaver } from './openFiles/saver';
import { chromeOpenFilesSettings } from './openFiles/settings';
import { chromeOwnBrowser } from './ownBrowser';
import { chromeProjectEntities } from './projectEntities';
import { chromeProjectFromOpenTabsHands } from './projectFromOpenTabs/create';
import { chromeProjectFromOpenTabsPage } from './projectFromOpenTabs/tabs';
import { chromeProjectLinkBrowser, createProjectLinkOpener } from './projectLinks/open';
import { chromeProjectLinks, extensionPagesStart } from './projectLinks/storage';
import { chromeProjectLinkTabs } from './projectLinks/tabs';
import { chromeProjectMarks } from './projectMarks';
import { chromeProjectMemory } from './projectMemory';
import { projectOpenTabSaving } from './projectOpenTab/permission';
import { chromeProjectRecords } from './projectRecords';
import { chromeProjectReopen } from './projectReopen';
import { projectSaver } from './projectSaver';
import { chromeProjectWindows } from './projectSettings/openWhere';
import { projectSettingsOf } from './projectSettings/settings';
import { chromeProjectSettings } from './projectSettings/store';
import { chromeProjectTabGroupMemory, projectTabGroupOwner } from './projectTabGroup/memory';
import { projectTabGroupMerge } from './projectTabGroup/merge';
import { chromeProjectTabGroupPermission } from './projectTabGroup/permission';
import { projectTabGroupPlacement } from './projectTabGroup/placement';
import { chromeProjectTabGroupSettings } from './projectTabGroup/settings';
import { chromeRecentProjects } from './recentProjects';
import { chromeScratchProviderFactory, chromeScratchReplica } from './scratch/factory';
import { chromeScratchProviders } from './scratch/providers';
import { chromeShownFolders } from './shownFolder';
import { folderTerminalCounts, terminalCounts } from './terminalCounts';
import { chromeTilesMemory, TREE_TILES } from './tilesMemory';
import { chromeTreeRoots } from './treeRoots';
import { pageUnsavedEdits } from './unsaved';
import { SidePanels } from '../app/projects/SidePanels';
import { navigatorClipboard } from '../compare/clipboard';
import { chooseSaver } from '../compare/sideSaver';
import { chromeKeptRecords } from '../shared/diagnostics/session';
import { chromeDiagnosticsSetting } from '../shared/diagnostics/setting';
import { APP_PAGE } from '../shared/pages';
import { letterIcons } from '../start/siteIcons';
import { createDebug } from '@extension/logger';
import { lazy } from 'react';
import type { ProjectTerminalProps } from '../app/projects/ProjectTerminal';
import type { WorkspaceLayout } from '../app/projects/workspaceLayout';
import type { Clipboard } from '../compare/clipboard';
import type { SideSaver } from '../compare/sideSaver';
import type { SiteIcons } from '../start/siteIcons';
import type { ProjectBackend, ProjectBackendFactory } from './backend';
import type { CompanionReachStore } from './companionReach';
import type { CompanionConnection } from './connection';
import type { FolderViewSettings } from './folderViewSetting';
import type { ImageRenderer } from './imageView/renderer';
import type { LastSeen } from './lastSeen';
import type { LayoutMemory } from './layoutMemory';
import type { NavigationSourceFactory } from './navigation';
import type { OpenedFilesFactory } from './openFiles/files';
import type { OwnTab } from './openFiles/ownTab';
import type { OpenedFileSaverFactory } from './openFiles/saver';
import type { OpenFilesSettingsStore } from './openFiles/settings';
import type { OwnBrowser } from './ownBrowser';
import type { ProjectEntities } from './projectEntities';
import type { ProjectFromOpenTabsHands } from './projectFromOpenTabs/create';
import type { ProjectFromOpenTabsPage } from './projectFromOpenTabs/tabs';
import type { ProjectLinkOpener } from './projectLinks/open';
import type { ProjectLinks } from './projectLinks/store';
import type { ProjectLinkTabs } from './projectLinks/tabs';
import type { ProjectMarks } from './projectMarks';
import type { ProjectMemory } from './projectMemory';
import type { ProjectRecordsDeps } from './projectRecords';
import type { ProjectReopen, ProjectReopenLinks } from './projectReopen';
import type { ProjectSaverFactory } from './projectSaver';
import type { FolderMemoryDeps } from './projectSettings/folderMemory';
import type { ProjectWindows } from './projectSettings/openWhere';
import type { ProjectSettingsStore } from './projectSettings/store';
import type { ProjectTabGroupMerge } from './projectTabGroup/merge';
import type { ProjectTabGroupPermission } from './projectTabGroup/permission';
import type { RecentProjects } from './recentProjects';
import type { ScratchBehaviors } from './scratch/factory';
import type { ShownFolders } from './shownFolder';
import type { StandInFolders, StandInIntroduction, StandInNoticeProps } from './standIn';
import type { TerminalCountsProject } from './terminalCounts';
import type { TilesMemory } from './tilesMemory';
import type { TreeRoots } from './treeRoots';
import type { UnsavedEdits } from './unsaved';
import type { ComponentType } from 'react';

export interface ProjectsBehaviors {
  backend: ProjectBackendFactory;
  /** This browser's name and kind (./ownBrowser.ts); absent: neither is known, and a name is kept for the page's life. */
  ownBrowser?: OwnBrowser;
  /** What stands above the stand-in's projects while no companion is connected (the demo's notice); absent: nothing. */
  notice?: ComponentType<StandInNoticeProps>;
  /**
   * The folders the stand-in shows (the demo's projects', demo-projects): its list speaks for them alone, the
   * companion's for every other; absent: none — every folder is the companion's.
   */
  standInFolders?: StandInFolders;
  /** The stand-in's card in the section's introduction (the demo's, onboarding-projects); absent: none. */
  standInIntroduction?: StandInIntroduction;
  /** How the page starts again after «Reset the examples» (demo-projects §4.9); absent: `location.reload()`. */
  reloadPage?: () => void;
  /** How long an edit waits for the typing to pause before it is written. */
  autosaveDelayMs: number;
  /** Edits not written before their editor was left (./unsaved.ts); absent: kept while the section is open. */
  unsaved?: UnsavedEdits;
  /** How an open project's parts are arranged. */
  layout: WorkspaceLayout;
  /** Where the arrangement remembers its panels. */
  layoutMemory: LayoutMemory;
  /** Where the scratch files are kept (D34, D59): the copy, the factory of the providers and the person's choice. */
  scratches: ScratchBehaviors;
  /** How a scratch is downloaded. */
  scratchSaver: SideSaver;
  /** How a project's file is saved (row 5.4). */
  fileSaver: ProjectSaverFactory;
  /** The editor strip's clipboard; absent: the editors have no strip. */
  clipboard?: Clipboard;
  /** Where the last visit of each project is remembered (row 7.5); absent: nothing is, and no «since» is offered. */
  lastSeen?: LastSeen;
  /** Files opened from the system (D42); absent: the section has none, sends nothing for them and shows nothing. */
  openFiles?: OpenFilesBehaviors;
  /** Makes the source behind «Code navigation» from the setting's choice (D64); absent: the editor offers no jump. */
  navigation?: NavigationSourceFactory;
  /** Images opened from a path in the terminal (step 22); absent: their address opens the section's home. */
  images?: { renderer: ImageRenderer };
  /** Where each project's bottom panel keeps its tiles; absent: for the page's life only. */
  tilesMemory?: TilesMemory;
  /** The project's terminal view of the bottom panel; absent: the panel has none. */
  terminalPanel?: ComponentType<ProjectTerminalProps>;
  /** What each project's parts leave behind and take back (specs/project-switching.md); absent: nothing is kept. */
  memory?: ProjectMemory;
  /**
   * The projects (project-entity): the registry, its projects with their parts; absent: the section works by the
   * companion's list (and the recent list while none is connected), and makes no project of its own.
   */
  entities?: ProjectEntities;
  /** The projects opened last; absent: the switcher lists them by name only. */
  recent?: RecentProjects;
  /** Where a removed project's records are (null: nowhere); absent: none are removed. */
  records?: () => ProjectRecordsDeps | null;
  /**
   * The service worker's word on whether the companion is within reach, and the stand-in's folders written for the
   * toolbar menu (./companionReach.ts, projects-offline-hide); absent: the page decides from its connection alone.
   */
  companionReach?: CompanionReachStore;
  /** How many terminals run in each of these projects, over their folders (the switcher's rows); absent: not said. */
  terminalCounts?: (
    backend: ProjectBackend,
    projects: readonly TerminalCountsProject[],
  ) => Promise<ReadonlyMap<string, number>>;
  /** The marks the person chose; absent: every mark is the project's own, and none is chosen on the page. */
  projectMarks?: ProjectMarks;
  /**
   * Opens the main page at `hash` in a new normal window, focused (the switcher's Shift+Enter); absent: no window is
   * offered. Rejects when the browser gives no window.
   */
  openWindow?: (hash: string) => Promise<void>;
  /**
   * A project's links (project-links): other sites' pages kept as an address with a name; absent: the section has
   * none.
   */
  projectLinks?: ProjectLinksBehaviors;
  /**
   * «Reopen project» (project-tab-group §4.16), made with the project's links where the edition has them; absent: the
   * section offers no Reopen.
   */
  projectReopen?: (links?: ProjectReopenLinks) => ProjectReopen;
  /**
   * A new project from what is open (project-from-open-tabs): what the page «New project» reads of Chrome, how it asks
   * for `tabs` and gives it back, and what «Create» does to tabs, windows and groups; absent: the page asks for the
   * name alone.
   */
  fromOpenTabs?: ProjectFromOpenTabsBehaviors;
  /** The folder a project with several folders showed last (project-parts §4.3); absent: it opens on its first. */
  shownFolders?: ShownFolders;
  /** Asks the service worker to make one project's tab groups another's (project-parts §4.12); absent: not asked. */
  tabGroupMerge?: ProjectTabGroupMerge;
  /**
   * A project's own settings and the section's defaults (project-settings §5); absent: nothing is chosen, everything is
   * built in, «Project settings…» is not offered.
   */
  projectSettings?: ProjectSettingsStore;
  /** `tabGroups` as a project's «Tab group» asks for it and gives it back (project-settings §4.6); absent: not asked. */
  tabGroupPermission?: ProjectTabGroupPermission;
  /** Where a folder's memory is kept, for a project's own copy (project-settings §4.11); absent: none is made. */
  folderMemory?: () => FolderMemoryDeps | null;
  /** The project's own window (project-settings §4.8); absent: «Own window» changes nothing. */
  projectWindows?: ProjectWindows;
  /**
   * project-settings' setting «Folders» as the page reads and the quick switch writes it (project-folders-tree §4.1);
   * absent: every project with several folders shows one folder at a time (the first view), and no switch is offered.
   */
  folderViews?: FolderViewSettings;
  /** The one-tree view's collapsed roots of each project (project-folders-tree §4.2); absent: for the page's life only. */
  treeRoots?: TreeRoots;
  /** Where the one-tree view keeps each project's tiles (`projects.treeTiles.<id>`); absent: for the page's life only. */
  treeTilesMemory?: TilesMemory;
  /** How many terminals run in each folder of a project (the terminal panel's folder button); absent: not said. */
  folderTerminalCounts?: (
    backend: ProjectBackend,
    project: string,
    folders: readonly string[],
  ) => Promise<ReadonlyMap<string, number>>;
}

/** What stands behind a new project from what is open (project-from-open-tabs). */
export interface ProjectFromOpenTabsBehaviors {
  page: ProjectFromOpenTabsPage;
  hands: ProjectFromOpenTabsHands;
}

/** What stands behind a project's links (project-links). */
export interface ProjectLinksBehaviors {
  /** Where every project's links are kept, the demo's projects' too: chrome.storage.local `projects.links.<id>`. */
  store: ProjectLinks;
  tabs: ProjectLinkTabs;
  opener: ProjectLinkOpener;
  /** What stands for a link's site: a letter (seam `SiteIcons`, src/start/siteIcons.ts). */
  icons: SiteIcons;
}

/** What stands behind files opened from the system. */
export interface OpenFilesBehaviors {
  files: OpenedFilesFactory;
  saver: OpenedFileSaverFactory;
  settings: OpenFilesSettingsStore;
  tab: OwnTab;
}

/**
 * One backend for the page that follows the connection: the companion's while it is connected, the stand-in's (the
 * demo) otherwise — or, without a stand-in, the companion's in every state: it lists nothing until it is connected, and
 * the page says why (`companionShown`, ./backend.ts). A companion that stopped while the page was connected stays
 * behind the page until a companion answers again (`held`) — also when it is removed or the permission is taken back
 * meanwhile: what was open, and its unsaved edits, are not swapped for the demo. Its connection members (status, the
 * permission, «Check again») are always the companion connection's. `onDispose` runs when the page lets go of it (what
 * else the root made over the same connection).
 */
export const chosenBackend = (
  connection: CompanionConnection,
  demo?: ProjectBackend,
  onDispose?: () => void,
): ProjectBackend => {
  const companion = companionBackend(connection);
  const current = (): ProjectBackend => {
    const status = connection.status();
    return !demo || companionShown(status) || awaitsProfile(status.state) ? companion : demo;
  };
  return {
    get name() {
      return current().name;
    },
    connect: () => companion.connect(),
    capabilities: () => current().capabilities(),
    call: (method, params, options) => current().call(method, params, options),
    // Both are listened to and the one behind the page is heard: who subscribed while the demo stood in hears the
    // companion once it answers.
    subscribe(project, onEvent) {
      const undo = [companion, ...(demo ? [demo] : [])].map(backend =>
        backend.subscribe(project, event => {
          if (current() === backend) onEvent(event);
        }),
      );
      return () => undo.forEach(u => u());
    },
    onState: listener => companion.onState(listener),
    status: () => connection.status(),
    requestPermission: () => connection.grant(),
    retry: () => connection.retry(),
    dispose() {
      onDispose?.();
      companion.dispose();
      demo?.dispose();
    },
  };
};

const chosen: ProjectBackendFactory = Object.assign(
  () => {
    const connection = companionConnection();
    const diagnostics = companionDiagnostics({
      connection,
      setting: chromeDiagnosticsSetting(),
      kept: chromeKeptRecords(),
    });
    return chosenBackend(connection, standIn.backend?.(), () => diagnostics.dispose());
  },
  { id: standIn.backend ? 'companion-or-demo' : 'companion' },
);

/** The project's terminal, loaded when its view first shows. */
const ProjectTerminalPanel = lazy(() => import('../app/projects/ProjectTerminal'));

/** One recent list for the page (its changes go one at a time). */
const recentProjects = chromeRecentProjects();

const debug = createDebug('extension:projects');

/** A project's own settings and the section's defaults (project-settings): one store for the section's page. */
const projectSettingsStore = chromeProjectSettings(phrase => debug.warn(phrase));

/**
 * A project's links: the stored ones (every project's, the demo's too), the tabs remembered for them and their one
 * opener. `placement` puts a link's tab into its project's tab group (project-tab-group); `icons` is the line the next
 * decision changes (Chrome's site icons).
 */
const projectLinksBehaviors = (): ProjectLinksBehaviors => {
  const tabs = chromeProjectLinkTabs();
  return {
    store: chromeProjectLinks(),
    tabs,
    opener: createProjectLinkOpener({
      browser: chromeProjectLinkBrowser(),
      tabs,
      placement: projectTabGroupPlacement(),
      own: extensionPagesStart,
      // «Links open» (project-settings §4.5): the project's own word over the section's.
      placeOf: async project =>
        projectSettingsOf(await projectSettingsStore.get(project), await projectSettingsStore.defaults()).linkPlace,
      // The opener's own fixed phrases only: never an address, a name or an error.
      warn: what => debug.warn(what),
    }),
    icons: letterIcons,
  };
};

/**
 * A new project from what is open: Chrome's seams — saving tabs on is `activeTab` held (project-add-open-tab), groups
 * on is the setting kept with `tabGroups` held and chrome.tabGroups here (project-tab-group), a group's owner the
 * worker's memory, read only. The log hears the task's fixed phrases only.
 */
const projectFromOpenTabsBehaviors = (): ProjectFromOpenTabsBehaviors => {
  const settings = chromeProjectTabGroupSettings();
  const permission = chromeProjectTabGroupPermission();
  const memory = chromeProjectTabGroupMemory();
  return {
    page: chromeProjectFromOpenTabsPage({
      activeTab: () => projectOpenTabSaving(chrome.permissions),
      groupsOn: async () =>
        permission.supported() &&
        (await permission.contains()) &&
        (await settings.get().catch(() => null))?.keep === true,
      owner: async groupId => projectTabGroupOwner(await memory.read(), groupId),
      onGroupsSetting: listener => settings.subscribe(() => listener()),
      warn: what => debug.warn(what),
    }),
    hands: chromeProjectFromOpenTabsHands(),
  };
};

/** The worker's word on the companion and the stand-in's folders for the menu: where the page has chrome.storage. */
const companionReach = chromeCompanionReachStore();

/** The project's own window: where the page has `chrome.windows` and `chrome.runtime.getContexts`. */
const projectWindows = chromeProjectWindows();

export const projectsBehaviors = (): ProjectsBehaviors => ({
  backend: chosen,
  ownBrowser: chromeOwnBrowser(),
  ...(standIn.notice && { notice: standIn.notice }),
  ...(standIn.folders && { standInFolders: standIn.folders }),
  ...(standIn.introduction && { standInIntroduction: standIn.introduction }),
  autosaveDelayMs: AUTOSAVE_DELAY_MS,
  unsaved: pageUnsavedEdits(),
  layout: SidePanels,
  layoutMemory: chromeLayoutMemory(),
  scratches: {
    replica: chromeScratchReplica(),
    providers: chromeScratchProviderFactory(),
    setting: chromeScratchProviders(),
  },
  scratchSaver: chooseSaver(window),
  fileSaver: projectSaver,
  clipboard: navigatorClipboard(window.navigator.clipboard),
  lastSeen: chromeLastSeen(),
  openFiles: {
    files: companionOpenedFiles,
    saver: openedFileSaver,
    settings: chromeOpenFilesSettings(),
    tab: extensionOwnTab(),
  },
  navigation: navigationSource,
  images: { renderer: workerImageRenderer },
  tilesMemory: chromeTilesMemory(),
  terminalPanel: ProjectTerminalPanel,
  memory: chromeProjectMemory(),
  // The registry's fixed phrases only: never a name, an id or an error.
  entities: chromeProjectEntities(phrase => debug.warn(phrase)),
  recent: recentProjects,
  records: () => chromeProjectRecords(recentProjects),
  ...(companionReach && { companionReach }),
  terminalCounts: (backend, projects) =>
    typeof chrome !== 'undefined' && chrome.storage?.local
      ? terminalCounts(chrome.storage.local, backend, projects)
      : Promise.resolve(new Map()),
  projectMarks: chromeProjectMarks(),
  // A page may open a window of its own pages with no permission (../shared/pages.ts): only our page's address.
  ...(typeof chrome !== 'undefined' &&
    chrome.windows?.create && {
      openWindow: async (hash: string) => {
        await chrome.windows.create({ url: chrome.runtime.getURL(APP_PAGE) + hash, focused: true });
      },
    }),
  projectLinks: projectLinksBehaviors(),
  // A page in a tab may bring its project's tabs forward and open them with no permission (`tabs.getCurrent`, `create`,
  // `update`, `query`, `runtime.getContexts`).
  ...(typeof chrome !== 'undefined' &&
    typeof chrome.tabs?.getCurrent === 'function' && {
      projectReopen: (links?: ProjectReopenLinks) => chromeProjectReopen(links),
    }),
  // A page in a tab reads ids, places and groups with no permission; `tabs` only after a click on «Show …».
  ...(typeof chrome !== 'undefined' &&
    typeof chrome.tabs?.getCurrent === 'function' && { fromOpenTabs: projectFromOpenTabsBehaviors() }),
  shownFolders: chromeShownFolders(),
  tabGroupMerge: projectTabGroupMerge(),
  projectSettings: projectSettingsStore,
  tabGroupPermission: chromeProjectTabGroupPermission(),
  folderMemory: () =>
    typeof chrome !== 'undefined' && chrome.storage?.local
      ? { area: chrome.storage.local as FolderMemoryDeps['area'], win: window }
      : null,
  ...(projectWindows && { projectWindows }),
  folderViews: folderViewSettingsOver(projectSettingsStore),
  treeRoots: chromeTreeRoots(),
  treeTilesMemory: chromeTilesMemory(TREE_TILES),
  folderTerminalCounts: (backend, project, folders) =>
    typeof chrome !== 'undefined' && chrome.storage?.local
      ? folderTerminalCounts(chrome.storage.local, backend, project, folders)
      : Promise.resolve(new Map()),
});
