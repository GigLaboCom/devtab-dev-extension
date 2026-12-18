/**
 * The toolbar menu's items about the tab it was opened on (project-tab-group §4.7): «Add this tab to {project}» for each
 * project whose tab group is in the tab's window, the tab's own project aside, in the strip's order, each with its
 * mark's square; and «Remove from {project}» when the tab stands in a project's group. The service worker answers what
 * to offer (`projectTabGroup/menu`) and does it (`projectTabGroup/add`, `/remove`) in its one queue; the menu names the
 * tab by its id alone and reads nothing of its address, title or icon. No items while the setting is not on, on a
 * project's own page (its group follows its address), or when the worker does not answer.
 *
 * Task 4's seam (`ProjectTabGroupAlsoAdd`, activeTab): what «Add this tab to {project}» does besides grouping. Absent
 * here; the item waits for it before the menu closes.
 *
 * The list of every project (popup-all-projects, ./allProjects.ts) gets the same answer and the same request as
 * `ProjectTabGroupPicking`: any project of the registry — the queue puts the tab into the project's group of the window,
 * and makes one when there is none.
 *
 * Only relative imports of plain modules: no mark's module, no React, nothing of the main page (Check 16).
 */
import { POPUP_TEXT } from './text';
import {
  isProjectTabGroupAnswer,
  isProjectTabGroupMenuAnswer,
  projectTabGroupTitle,
} from '../projects/projectTabGroup/wire';
import type {
  ProjectTabGroupDid,
  ProjectTabGroupMenuEntry,
  ProjectTabGroupRequest,
} from '../projects/projectTabGroup/wire';
import type { MenuItem } from './items';

/** Task 4's part of «Add this tab to {project}» (activeTab): what the item does besides grouping the tab. */
export interface ProjectTabGroupAlsoAdd {
  /** Whether it applies to this tab now: activeTab held, and the tab's address one a project's link may keep. */
  applies(tab: chrome.tabs.Tab): boolean;
  /** The item's words when it applies (task 4's text, e.g. «Add this tab to {project} and save its address»). */
  title(project: ProjectTabGroupMenuEntry): string;
  /** Runs after the tab was grouped (`did` says how that went). Never rejects. */
  run(tab: chrome.tabs.Tab, project: ProjectTabGroupMenuEntry, did: ProjectTabGroupDid | 'refused'): Promise<void>;
}

export interface ProjectTabGroupMenuDeps {
  runtime: Pick<typeof chrome.runtime, 'sendMessage'>;
  tabs: Pick<typeof chrome.tabs, 'query'>;
  /** Task 4's seam (activeTab): what «Add this tab to {project}» does besides grouping. Absent here. */
  alsoAdd?: ProjectTabGroupAlsoAdd;
}

/** What the list of every project (./allProjects.ts) needs to put the tab into any project's group. */
export interface ProjectTabGroupPicking {
  /** The project of the group the tab stands in, or null. */
  readonly current: string | null;
  /** The projects whose groups are in the tab's window, the tab's own project aside. */
  readonly here: ReadonlySet<string>;
  /** `projectTabGroup/add` for the tab: the project's group of its window, made when there is none. Never rejects. */
  add(project: string): Promise<ProjectTabGroupDid | 'refused'>;
}

export interface ProjectTabGroupMenu {
  readonly items: MenuItem[];
  /** Absent when there are no items to offer: groups off, a project's own page, no tab, no answer. */
  readonly picking?: ProjectTabGroupPicking;
}

/**
 * The items for the tab the menu was opened on, and what the list of every project needs: none when groups are off, on
 * a project's own page, or when nothing answers. Rejects when the asking itself fails (the menu says so to its log and
 * shows none).
 */
export const projectTabGroupMenu = async (deps: ProjectTabGroupMenuDeps): Promise<ProjectTabGroupMenu> => {
  const [tab] = await deps.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined) return { items: [] };
  const tabId = tab.id;
  const asked: ProjectTabGroupRequest = { type: 'projectTabGroup/menu', v: 1, tabId };
  const answer: unknown = await deps.runtime.sendMessage(asked);
  if (!isProjectTabGroupMenuAnswer(answer) || !answer.on || answer.ownProject) return { items: [] };
  const { alsoAdd } = deps;
  const group = async (project: string): Promise<ProjectTabGroupDid | 'refused'> => {
    const request: ProjectTabGroupRequest = { type: 'projectTabGroup/add', v: 1, tabId, project };
    const done: unknown = await deps.runtime.sendMessage(request).catch(() => undefined);
    return isProjectTabGroupAnswer(done) ? done.did : 'failed';
  };
  const add = (project: ProjectTabGroupMenuEntry): MenuItem => ({
    id: `project-tab-group-add-${project.id}`,
    get title() {
      return alsoAdd?.applies(tab)
        ? alsoAdd.title(project)
        : POPUP_TEXT.projectTabGroupAdd(projectTabGroupTitle(project.name));
    },
    icon: project.icon,
    async open() {
      const did = await group(project.id);
      if (alsoAdd?.applies(tab)) await alsoAdd.run(tab, project, did);
    },
  });
  const remove = (project: ProjectTabGroupMenuEntry): MenuItem => ({
    id: 'project-tab-group-remove',
    get title() {
      return POPUP_TEXT.projectTabGroupRemove(projectTabGroupTitle(project.name));
    },
    icon: project.icon,
    async open() {
      const request: ProjectTabGroupRequest = { type: 'projectTabGroup/remove', v: 1, tabId };
      await deps.runtime.sendMessage(request).catch(() => undefined);
    },
  });
  return {
    items: [...answer.projects.map(add), ...(answer.current ? [remove(answer.current)] : [])],
    picking: {
      current: answer.current?.id ?? null,
      here: new Set(answer.projects.map(p => p.id)),
      add: group,
    },
  };
};

/** The items alone (`projectTabGroupMenu`'s). */
export const projectTabGroupItems = async (deps: ProjectTabGroupMenuDeps): Promise<MenuItem[]> =>
  (await projectTabGroupMenu(deps)).items;
