/**
 * The service worker's part of a project's tab group (project-tab-group §8.3): the keeper
 * (src/projects/projectTabGroup/ keeper.ts) and what feeds it — all listened to at the script's first run, before any
 * await, so the event that woke the worker reaches its listener:
 *
 * - the register of our tabs (./tabs): a page's first `where` (it opened, reloaded, or attached again after the worker
 *   slept), or a change of the project its address names — the page is looked at (§4.2); its visibility, its focus or
 *   another file of the same project are not;
 * - the settings (`projectTabGroup.keep`, `.fold`; chrome.storage.onChanged): turned on — every page of ours; - each
 * project's own settings (`projects.settings.<id>`, project-settings §4.5; chrome.storage.onChanged): kept in the
 *   worker's memory, read again before a request about the project is answered; «Tab group» turned on for a project —
 *   its pages;
 * - `permissions.onAdded` / `onRemoved` with `tabGroups`: taken back — nothing more is called; given again while on —
 *   every page of ours;
 * - the projects' marks and the recent list (a name known or changed): their groups follow, their pages are looked at;
 *   a project the recent list does not have is named by the registry (popup-all-projects §4.4: the toolbar menu offers
 *   every project of the registry);
 * - `tabs.onActivated`: a project comes forward (§4.8);
 * - `runtime.onMessage` (./../projects/projectTabGroup/wire.ts): the toolbar menu and our main page — nobody else —,
 *   answered when the keeper's queue gets to them; a group taken as a new project's (`adopt`) and a merge of two
 *   projects (`merge`, project-parts §4.12) from the main page only.
 *
 * Until the settings and the permission are read after the start, nothing is done: what arrives meanwhile waits for
 * them. Every one of these events already wakes the worker for another part (the register, the diagnostics, the
 * licence, the terminals' count), but the permission's two. No `tabs.onUpdated`, no event of `chrome.tabGroups`
 * (§4.9). No DOM.
 */
import { PROJECT_ENTITIES_KEY, projectEntitiesOf } from '@src/projects/projectEntities';
import { projectMarkIconPath, projectMarkOf, projectOfHash } from '@src/projects/projectMark';
import { storedProjectMarks } from '@src/projects/projectMarks';
import { projectSettingsOf } from '@src/projects/projectSettings/settings';
import { storedProjectSettings } from '@src/projects/projectSettings/store';
import { chromeProjectTabGroupBrowser } from '@src/projects/projectTabGroup/browser';
import { createProjectTabGroupKeeper } from '@src/projects/projectTabGroup/keeper';
import { storedProjectTabGroupMemory } from '@src/projects/projectTabGroup/memory';
import { storedProjectTabGroupSettings } from '@src/projects/projectTabGroup/settings';
import {
  isProjectTabGroupMessage,
  isProjectTabGroupRequest,
  projectTabGroupSender,
} from '@src/projects/projectTabGroup/wire';
import { storedRecentProjects } from '@src/projects/recentProjects';
import type { TabRegistry } from './tabs/registry';
import type { ProjectMarks } from '@src/projects/projectMarks';
import type { OwnProjectSettings } from '@src/projects/projectSettings/settings';
import type { ProjectSettingsStore } from '@src/projects/projectSettings/store';
import type { ProjectTabGroupBrowser } from '@src/projects/projectTabGroup/browser';
import type { ProjectTabGroupKeeper, ProjectTabGroupPhrase } from '@src/projects/projectTabGroup/keeper';
import type { ProjectTabGroupMemory } from '@src/projects/projectTabGroup/memory';
import type { ProjectTabGroupSettingsStore } from '@src/projects/projectTabGroup/settings';
import type {
  ProjectTabGroupAdoptAnswer,
  ProjectTabGroupAnswer,
  ProjectTabGroupMenuAnswer,
  ProjectTabGroupRequest,
} from '@src/projects/projectTabGroup/wire';
import type { RecentProjects } from '@src/projects/recentProjects';

/** The permission that names and colours a group (D98): optional, asked for when the person turns the setting on. */
const TAB_GROUPS = 'tabGroups';

interface PermissionEvent {
  addListener(listener: (permissions: chrome.permissions.Permissions) => void): void;
}

/** What the worker's part needs: Chrome's events and the seams the keeper reads (tests give fakes of each). */
export interface ProjectTabGroupWorkerApi {
  runtime: Pick<typeof chrome.runtime, 'onMessage' | 'id' | 'getURL'>;
  permissions: Pick<typeof chrome.permissions, 'contains'> & { onAdded: PermissionEvent; onRemoved: PermissionEvent };
  tabs: Pick<typeof chrome.tabs, 'onActivated'>;
  browser: ProjectTabGroupBrowser;
  settings: ProjectTabGroupSettingsStore;
  /** Each project's own settings (project-settings): its «Tab group» and «Fold the others». */
  projectSettings: Pick<ProjectSettingsStore, 'get' | 'all' | 'watch'>;
  memory: ProjectTabGroupMemory;
  marks: Pick<ProjectMarks, 'get' | 'watch'>;
  recent: Pick<RecentProjects, 'list' | 'watch'>;
  /**
   * A project's name in the registry (project-entity, chrome.storage.local `projects.entities`), or null: for a project
   * the recent list does not have — never opened here, or older than its last ones (popup-all-projects §4.4). Read
   * when asked; absent: the recent list alone.
   */
  registryName?: (project: string) => Promise<string | null>;
  /** The toolbar menu's page (src/toolbar's chosen button): heard besides the main page; absent: no menu. */
  popup?: string;
  sleep?(ms: number): Promise<void>;
}

/** Chrome's, as the worker has it. */
export const chromeProjectTabGroupWorker = (popup?: string): ProjectTabGroupWorkerApi => {
  const local = () => chrome.storage.local;
  const changes = () => chrome.storage.onChanged;
  return {
    runtime: chrome.runtime,
    permissions: chrome.permissions as ProjectTabGroupWorkerApi['permissions'],
    tabs: chrome.tabs,
    browser: chromeProjectTabGroupBrowser(),
    settings: storedProjectTabGroupSettings(local, changes),
    projectSettings: storedProjectSettings(() => ({ area: local(), onChanged: changes() })),
    memory: storedProjectTabGroupMemory(() => chrome.storage.session, changes),
    marks: storedProjectMarks(() => ({ area: chrome.storage.local, onChanged: chrome.storage.onChanged })),
    recent: storedRecentProjects(() => ({ area: chrome.storage.local, onChanged: chrome.storage.onChanged })),
    registryName: async project => {
      const raw: unknown = (await local().get(PROJECT_ENTITIES_KEY))[PROJECT_ENTITIES_KEY];
      return projectEntitiesOf(raw)?.projects.find(p => p.id === project)?.name ?? null;
    },
    ...(popup !== undefined && { popup }),
  };
};

const names = (permissions: chrome.permissions.Permissions): readonly string[] => permissions?.permissions ?? [];

/** Starts the part; the keeper, and when the settings and the permission were first read. */
export const startProjectTabGroups = (
  api: ProjectTabGroupWorkerApi,
  registry: TabRegistry,
  warn: (what: ProjectTabGroupPhrase) => void,
): { keeper: ProjectTabGroupKeeper; ready: Promise<void> } => {
  const state = { keep: false, fold: false, held: false, projects: new Map<string, OwnProjectSettings>() };
  /** A project's settings as the worker knows them: its own word over the section's (project-settings §4.1). */
  const settingsOf = (project: string) =>
    projectSettingsOf(state.projects.get(project) ?? null, { group: state.keep, fold: state.fold });
  const anyWants = (): boolean => state.keep || [...state.projects.values()].some(own => own.group === 'on');
  /** A project's record read again (a request about it may come before the change's event). */
  const fresh = async (project: string): Promise<void> => {
    const own = await api.projectSettings.get(project).catch(() => null);
    if (own) state.projects.set(project, own);
    else state.projects.delete(project);
  };
  let recent: Promise<ReadonlyMap<string, string>> | null = null;
  const recentNames = (): Promise<ReadonlyMap<string, string>> =>
    (recent ??= api.recent.list().then(
      list => new Map(list.map(p => [p.id, p.name])),
      () => new Map(),
    ));
  const keeper = createProjectTabGroupKeeper({
    browser: api.browser,
    held: () => state.held && api.browser.groupsHere(),
    wants: project => settingsOf(project).group,
    anyWants,
    fold: project => settingsOf(project).fold,
    // The recent list's name first (as before the registry), else the registry's.
    name: async id => (await recentNames()).get(id) || (await api.registryName?.(id).catch(() => null)) || null,
    colour: async project => projectMarkOf(project, await api.marks.get(project.id)).colour,
    icon: async project => projectMarkIconPath(projectMarkOf(project, await api.marks.get(project.id))),
    memory: api.memory,
    own: id => {
      const tab = registry.tabs().find(t => t.tabId === id);
      return tab ? { hash: tab.hash, projectTabGroup: tab.projectTabGroup } : null;
    },
    ownTabs: () => registry.tabs().map(t => t.tabId),
    tell: (id, project) => void registry.tellProjectTabGroup(id, project),
    sleep: api.sleep ?? (ms => new Promise(done => setTimeout(done, ms))),
    warn,
  });

  // Read once after the start; what arrives before waits for it (the event that woke the worker among it).
  let begin: () => void = () => undefined;
  const ready = new Promise<void>(done => (begin = done));
  const after = (work: () => Promise<unknown>): void => void ready.then(work);

  // ---- every listener at the first run, before any await ----------------------------------------------------------
  registry.watch((tab, before) => {
    if (before === null || projectOfHash(before.hash) !== projectOfHash(tab.hash))
      after(() => keeper.ownTab(tab.tabId));
  });
  api.settings.subscribe(next => {
    const turnedOn = next.keep && !state.keep;
    state.keep = next.keep;
    state.fold = next.fold;
    if (turnedOn) after(() => keeper.everything());
  });
  api.projectSettings.watch(heard => {
    if (!('project' in heard)) return;
    const { project } = heard;
    after(async () => {
      const before = settingsOf(project).group;
      await fresh(project);
      if (!before && settingsOf(project).group) await keeper.everything(project);
    });
  });
  api.permissions.onAdded.addListener(permissions => {
    if (!names(permissions).includes(TAB_GROUPS)) return;
    state.held = true;
    if (anyWants()) after(() => keeper.everything());
  });
  api.permissions.onRemoved.addListener(permissions => {
    if (names(permissions).includes(TAB_GROUPS)) state.held = false;
  });
  api.marks.watch(id => after(() => keeper.follow(id)));
  api.recent.watch(list => {
    const next = new Map(list.map(p => [p.id, p.name]));
    after(async () => {
      const before = await recentNames();
      recent = Promise.resolve(next);
      for (const [id, name] of next)
        if (before.get(id) !== name) await Promise.all([keeper.everything(id), keeper.follow(id)]);
    });
  });
  api.tabs.onActivated.addListener(({ tabId, windowId }) => after(() => keeper.forward(tabId, windowId)));
  api.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
    if (!isProjectTabGroupMessage(message)) return undefined;
    const menu = message.type === 'projectTabGroup/menu';
    // A group taken as a project's (the page «New project») and a merge of two projects (project-parts §4.12): the main
    // page only, never the toolbar menu.
    const popup =
      message.type === 'projectTabGroup/adopt' || message.type === 'projectTabGroup/merge' ? undefined : api.popup;
    if (!isProjectTabGroupRequest(message) || !projectTabGroupSender(sender, api.runtime, popup)) {
      sendResponse(menu ? ({ v: 1, on: false } satisfies ProjectTabGroupMenuAnswer) : refused);
      return undefined;
    }
    void ready
      .then(() => freshFor(message))
      .then(() => answer(keeper, message))
      .then(sendResponse, () => sendResponse(menu ? { v: 1, on: false } : failed));
    return true;
  });

  /** The project a request is about, read again first: the page may have just written its «Tab group». */
  const freshFor = async (request: ProjectTabGroupRequest): Promise<void> => {
    if (request.type === 'projectTabGroup/merge') await fresh(request.into);
    else if ('project' in request && typeof request.project === 'string') await fresh(request.project);
  };

  // ---- then the settings and the permission -------------------------------------------------------------------------
  void Promise.all([
    api.settings.get(),
    api.permissions.contains({ permissions: [TAB_GROUPS] }).catch(() => false),
    api.projectSettings.all().catch(() => new Map<string, OwnProjectSettings>()),
  ]).then(
    ([settings, held, projects]) => {
      state.keep = settings.keep;
      state.fold = settings.fold;
      state.held = held;
      for (const [project, own] of projects) if (!state.projects.has(project)) state.projects.set(project, own);
      begin();
      if (anyWants() && state.held) void keeper.everything();
    },
    () => begin(),
  );
  return { keeper, ready };
};

const refused: ProjectTabGroupAnswer = { v: 1, did: 'refused' };
const failed: ProjectTabGroupAnswer = { v: 1, did: 'failed' };

const answer = async (
  keeper: ProjectTabGroupKeeper,
  request: ProjectTabGroupRequest,
): Promise<ProjectTabGroupMenuAnswer | ProjectTabGroupAnswer | ProjectTabGroupAdoptAnswer> => {
  switch (request.type) {
    case 'projectTabGroup/menu':
      return keeper.menu(request.tabId);
    case 'projectTabGroup/add':
      return { v: 1, did: await keeper.add(request.tabId, request.project) };
    case 'projectTabGroup/remove':
      return { v: 1, did: await keeper.remove(request.tabId) };
    case 'projectTabGroup/place':
      return { v: 1, did: await keeper.place(request.tabId, request.project, request.page) };
    case 'projectTabGroup/adopt':
      return { v: 1, did: await keeper.adopt(request.groupId, request.project, request.take === true) };
    case 'projectTabGroup/merge':
      return { v: 1, did: await keeper.merge(request.from, request.into) };
  }
};
