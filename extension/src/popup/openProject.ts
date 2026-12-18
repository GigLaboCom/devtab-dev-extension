/**
 * The toolbar menu's projects (popup-open-project, D103): choosing a project opens that project — its page and its own
 * tabs — and leaves the tab the menu was opened on as it was. Up to POPUP_OPEN_PROJECT_ROWS rows after «New project…»:
 * the first projects of the list's order (./allProjects.ts — the recent ones, then the registry's others by name), each
 * its mark and its name. No permission and no setting is needed: wherever there are projects, there are rows. The list
 * of every project opens a project the same way («All projects…», ./allProjects.ts).
 *
 *   open       a tab of ours shows the project's page in a normal window — the one used last (project-settings'
 *              `ProjectWindows`): that tab becomes the active one of its window, then the window comes forward. Its
 *              tab group unfolds as Chrome unfolds the group of an active tab. Nothing else opens
 *   not open   as «Reopen project» opens it from another page (src/projects/projectReopen.ts `hand`): the project's
 *              page in a tab, then the one-shot ask (src/projects/projectReopenAsk.ts) for that tab — the page takes it
 *              and opens the project's links, in its tab group, as its settings say. Where the page goes: a new window
 *              when the project's «Own window» says so (project-settings §4.8); the tab the menu was opened on when it
 *              is our blank new tab (src/toolbar/reuseTab.ts, step 2); otherwise a new tab right of it — from an
 *              incognito window, in a regular window Chrome picks
 *
 * The ask is written before the page's tab or window comes forward: the menu closes when the active tab or the focused
 * window changes, and nothing after that would be asked. The tab the menu was opened on is never moved, saved, grouped
 * or sent elsewhere — but our blank new tab, which is the new tab. Saving it to a project is an item of its own
 * («Save this tab to a project…», ./allProjects.ts); «New project…» takes it, as before (./projectFromOpenTabs.ts).
 *
 * Only ids, places and the addresses of our own tabs are read (`runtime.getContexts`, `tabs.get`, `windows.get`; no
 * permission), never another site's address or title. Only relative imports of plain modules: no React, nothing of the
 * main page (Check 16).
 */
import { projectMarkIconPath, projectMarkOf } from '../projects/projectMark';
import { storedProjectReopenAsk } from '../projects/projectReopenAsk';
import { chromeProjectWindows } from '../projects/projectSettings/openWhere';
import {
  PROJECT_DEFAULTS_KEY,
  PROJECT_SECTION_BUILT_IN,
  projectDefaultsRecordOf,
  projectSettingsKey,
  projectSettingsOf,
  projectSettingsRecordOf,
} from '../projects/projectSettings/settings';
import { projectTabGroupTitle } from '../projects/projectTabGroup/wire';
import { APP_PAGE } from '../shared/pages';
import { tabsOfOurs } from '../toolbar/opener';
import { isBlankStart } from '../toolbar/reuseTab';
import type { ProjectMarks } from '../projects/projectMarks';
import type { ProjectReopenAskStore } from '../projects/projectReopenAsk';
import type { ProjectWindowPlace } from '../projects/projectSettings/openWhere';
import type { FromTab } from '../shared/pages';
import type { AllProjectsProject } from './allProjects';
import type { MenuItem } from './items';

/** The rows of projects to open, at most: as many as the rows that saved the tab were (project-add-open-tab). */
export const POPUP_OPEN_PROJECT_ROWS = 5;
/** A row's `data-item`: this and the project's id. */
export const OPEN_PROJECT_ITEM = 'open-project-';

/** Where the project's page goes when it is not open: the tab the menu was opened on, a new tab, a new window. */
export type OpenProjectWhere = 'here' | 'tab' | 'window';

/** What came of a choice: its page brought forward, opened and asked to reopen, or nothing (Chrome refused). */
export type OpenProjectDone = 'forward' | OpenProjectWhere | 'failed';

/** The page's tab made for the project, not shown yet. */
export interface OpenProjectMade {
  readonly tabId: number;
  readonly windowId: number;
}

export interface OpenProjectDeps {
  /** The tab the menu was opened on (tabs.query; no permission): its id, window, place, incognito; null — none. */
  current(): Promise<FromTab | null>;
  /** The project's page open in a normal window, the one used last; null — none (`ProjectWindows.find`). */
  find(project: string): Promise<ProjectWindowPlace | null>;
  /** Brings it forward: its tab first, then its window. */
  focus(place: ProjectWindowPlace): Promise<void>;
  /** Whether the tab the menu was opened on is our blank new tab. */
  blank(from: FromTab): Promise<boolean>;
  /** Whether the project's setting says «Own window» (its word, the section's, the built-in). */
  ownWindow(project: string): Promise<boolean>;
  /**
   * Makes the page's tab, not in front yet: `here` — the tab the menu was opened on, as it is; `tab` — a new tab right of
   * it, not active (from incognito: in a regular window Chrome picks); `window` — a new normal window, not focused. Null
   * — Chrome refused.
   */
  make(hash: string, where: OpenProjectWhere, from: FromTab): Promise<OpenProjectMade | null>;
  /** Shows it: `here` — the tab goes to the page; `tab` — the tab becomes active (its window forward when another); `window` — the window forward. */
  show(hash: string, where: OpenProjectWhere, made: OpenProjectMade, from: FromTab): Promise<void>;
  /** The one-shot ask of «Reopen project». */
  ask: Pick<ProjectReopenAskStore, 'write'>;
  now(): number;
}

/** Opens the project as a choice in the menu does. Never rejects. */
export const openProjectFromMenu = async (project: string, deps: OpenProjectDeps): Promise<OpenProjectDone> => {
  try {
    const found = await deps.find(project).catch(() => null);
    if (found) {
      await deps.focus(found);
      return 'forward';
    }
    const from = await deps.current();
    if (!from) return 'failed';
    const where: OpenProjectWhere = (await deps.ownWindow(project).catch(() => false))
      ? 'window'
      : (await deps.blank(from).catch(() => false))
        ? 'here'
        : 'tab';
    const hash = `#/projects/${project}`;
    const made = await deps.make(hash, where, from);
    if (!made) return 'failed';
    await deps.ask.write({ version: 1, project, tab: made.tabId, at: deps.now() });
    await deps.show(hash, where, made, from);
    return where;
  } catch {
    return 'failed';
  }
};

/** The marks' pictures of the rows' projects (the chosen mark, or the one made from the id and the name); none on an error. */
export const openProjectIcons = async (
  projects: readonly AllProjectsProject[],
  marks: Pick<ProjectMarks, 'getMany'>,
): Promise<ReadonlyMap<string, string>> => {
  const shown = projects.slice(0, POPUP_OPEN_PROJECT_ROWS);
  const chosen = await marks.getMany(shown.map(p => p.id)).catch(() => null);
  return new Map(
    shown.map(p => [p.id, projectMarkIconPath(projectMarkOf({ id: p.id, name: p.name }, chosen?.get(p.id)))] as const),
  );
};

/** The rows of projects to open: the first of the list's order, each its mark's square and its name. */
export const openProjectItems = (
  projects: readonly AllProjectsProject[],
  icons: ReadonlyMap<string, string>,
  open: (project: string) => Promise<unknown>,
): MenuItem[] =>
  projects.slice(0, POPUP_OPEN_PROJECT_ROWS).map(project => {
    const icon = icons.get(project.id);
    return {
      id: OPEN_PROJECT_ITEM + project.id,
      get title() {
        return projectTabGroupTitle(project.name);
      },
      ...(icon !== undefined && { icon }),
      open: async () => {
        await open(project.id);
      },
    };
  });

/** The «Own window» of a project as its record and the section's say (project-settings), read when it is asked. */
export const projectOwnWindowOf = async (
  area: Pick<chrome.storage.StorageArea, 'get'>,
  project: string,
): Promise<boolean> => {
  const key = projectSettingsKey(project);
  if (!key) return false;
  const found = await area.get([key, PROJECT_DEFAULTS_KEY]);
  const section = { ...PROJECT_SECTION_BUILT_IN, ...projectDefaultsRecordOf(found[PROJECT_DEFAULTS_KEY]) };
  return projectSettingsOf(projectSettingsRecordOf(found[key]), section).ownWindow;
};

/** Chrome's, as the popup page has it. */
export const chromeOpenProjectDeps = (): OpenProjectDeps => {
  const windows = chromeProjectWindows();
  const pageAt = (hash: string): string => chrome.runtime.getURL(APP_PAGE) + hash;
  return {
    async current() {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      return tab
        ? {
            ...(tab.id !== undefined && { id: tab.id }),
            windowId: tab.windowId,
            index: tab.index,
            incognito: tab.incognito,
          }
        : null;
    },
    find: project => windows?.find(project) ?? Promise.resolve(null),
    focus: place => windows?.focus(place) ?? Promise.resolve(),
    blank: async from => isBlankStart(chrome, await tabsOfOurs(chrome), from),
    ownWindow: project => projectOwnWindowOf(chrome.storage.local, project),
    async make(hash, where, from) {
      if (where === 'here') return from.id === undefined ? null : { tabId: from.id, windowId: from.windowId };
      if (where === 'window') {
        const made = await chrome.windows.create({ url: pageAt(hash), type: 'normal', focused: false });
        const tab = made?.tabs?.[0];
        return made?.id === undefined || tab?.id === undefined ? null : { tabId: tab.id, windowId: made.id };
      }
      // Our pages never open in an incognito window: from there the tab goes to Chrome's choice of regular window.
      const tab = await chrome.tabs.create({
        url: pageAt(hash),
        active: false,
        ...(from.incognito ? {} : { windowId: from.windowId, index: from.index + 1 }),
      });
      return tab.id === undefined ? null : { tabId: tab.id, windowId: tab.windowId };
    },
    async show(hash, where, made, from) {
      if (where === 'here') {
        await chrome.tabs.update(made.tabId, { url: pageAt(hash) });
        return;
      }
      if (where === 'tab') await chrome.tabs.update(made.tabId, { active: true });
      if (where === 'window' || made.windowId !== from.windowId)
        await chrome.windows.update(made.windowId, { focused: true });
    },
    ask: storedProjectReopenAsk(
      () => chrome.storage?.session ?? null,
      () => chrome.storage?.onChanged ?? null,
    ),
    now: () => Date.now(),
  };
};
