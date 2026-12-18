/**
 * The toolbar menu's items about the tab it was opened on and a project's tab group (project-tab-group §4.7;
 * popup-open-project): «Remove from {project}» when the tab stands in a project's group, with its mark's square. The
 * service worker answers what to offer (`projectTabGroup/menu`) and does it (`projectTabGroup/add`, `/remove`) in its
 * one queue; the menu names the tab by its id alone and reads nothing of its address, title or icon. No items while the
 * setting is not on, on a project's own page (its group follows its address), or when the worker does not answer.
 *
 * Choosing a project in the menu opens it (./openProject.ts) and never groups the tab: the tab goes into a project's
 * group only from the item named by the action, «Add this tab to a project…» (./allProjects.ts), whose list gets the
 * same answer and the same request as `ProjectTabGroupPicking`: any project of the registry — the queue puts the tab
 * into the project's group of the window, and makes one when there is none.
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

export interface ProjectTabGroupMenuDeps {
  runtime: Pick<typeof chrome.runtime, 'sendMessage'>;
  tabs: Pick<typeof chrome.tabs, 'query'>;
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
  /** Absent when there is nothing to offer: groups off, a project's own page, no tab, no answer. */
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
  const group = async (project: string): Promise<ProjectTabGroupDid | 'refused'> => {
    const request: ProjectTabGroupRequest = { type: 'projectTabGroup/add', v: 1, tabId, project };
    const done: unknown = await deps.runtime.sendMessage(request).catch(() => undefined);
    return isProjectTabGroupAnswer(done) ? done.did : 'failed';
  };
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
    items: answer.current ? [remove(answer.current)] : [],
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
