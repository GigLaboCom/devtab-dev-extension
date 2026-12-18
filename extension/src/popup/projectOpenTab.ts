/**
 * The toolbar menu's items that save the tab it was opened on to a project (project-add-open-tab §4.4, §4.6, §4.7):
 * with `activeTab` held, the menu reads that one tab once, when it opens — its id, address, title and whether it is
 * incognito, nothing else — and offers «Save this tab to {project}» for the newest recent projects (the project of the
 * tab's group first), disabled rows where the address is in a project already, a project's list is full, or an http(s)
 * address cannot be kept; with groups on, task 3's «Add this tab to {project}» says «… and save it» and saves after it
 * grouped the tab (its seam `ProjectTabGroupAlsoAdd`). The decisions are ./offer.ts's; a choice is task 2's
 * `ProjectLinks.add` and opens nothing. Without the permission nothing of the tab is read and nothing is offered. The
 * list of every project (popup-all-projects, ./allProjects.ts) saves the same way (`ProjectOpenTabSaving`): any
 * project's state for the address, and the same `add`.
 *
 * The address and the title live in this page's memory while the menu is open; they are written only into the link the
 * person chose, never sent to the service worker (task 3 hears the tab's id alone) and never logged: the log hears
 * this module's fixed phrases only.
 *
 * Only relative imports of plain modules: no React, nothing of the main page, not ../projects/permission (Check 12,
 * Check 16).
 */
import { POPUP_TEXT } from './text';
import { chromeProjectLinks } from '../projects/projectLinks/storage';
import { PROJECT_LINKS_MAX } from '../projects/projectLinks/store';
import { projectMarkIconPath, projectMarkOf } from '../projects/projectMark';
import { chromeProjectMarks } from '../projects/projectMarks';
import { projectOpenTabOffer, projectOpenTabState } from '../projects/projectOpenTab/offer';
import { projectOpenTabSaving } from '../projects/projectOpenTab/permission';
import { isProjectTabGroupMenuAnswer, projectTabGroupTitle } from '../projects/projectTabGroup/wire';
import { chromeRecentProjects } from '../projects/recentProjects';
import type { ProjectLink, ProjectLinks } from '../projects/projectLinks/store';
import type { ProjectMarks } from '../projects/projectMarks';
import type {
  ProjectOpenTabOffer,
  ProjectOpenTabRow,
  ProjectOpenTabState,
  ProjectOpenTabTab,
} from '../projects/projectOpenTab/offer';
import type { ProjectTabGroupMenuAnswer, ProjectTabGroupRequest } from '../projects/projectTabGroup/wire';
import type { RecentProjects } from '../projects/recentProjects';
import type { MenuItem } from './items';
import type { ProjectTabGroupAlsoAdd } from './projectTabGroup';

/** What this module says to the menu's log: these, and nothing else. */
export type ProjectOpenTabPhrase = 'read the tab for a project' | 'save the tab to a project';

export interface ProjectOpenTabMenuDeps {
  permissions: Pick<typeof chrome.permissions, 'contains'>;
  tabs: Pick<typeof chrome.tabs, 'query'>;
  runtime: Pick<typeof chrome.runtime, 'sendMessage' | 'getURL'>;
  recent: Pick<RecentProjects, 'list'>;
  links: Pick<ProjectLinks, 'list' | 'add'>;
  marks: Pick<ProjectMarks, 'getMany'>;
  /** A fixed phrase of this module's own list — never an address, a title, a name or an error (§11.4). */
  warn(what: ProjectOpenTabPhrase): void;
}

/** What the list of every project (./allProjects.ts) needs to save the tab to any project. */
export interface ProjectOpenTabSaving {
  /** Each project's state for the address read when the menu opened, its list read now. Never rejects. */
  states(projects: readonly string[]): Promise<ReadonlyMap<string, ProjectOpenTabState>>;
  /** Task 2's add of that address, as a row's choice. Never rejects. */
  save(project: string): Promise<void>;
}

export interface ProjectOpenTabMenu {
  /** Task 3's seam (ProjectTabGroupAlsoAdd); absent when nothing of this tab can be saved. */
  readonly alsoAdd?: ProjectTabGroupAlsoAdd;
  /** This task's rows, after task 3's. */
  readonly items: readonly MenuItem[];
  /** Saving for the list of every project; absent when nothing of this tab can be saved. */
  readonly saving?: ProjectOpenTabSaving;
  /** The projects this task's rows name, in their order. */
  readonly projects?: readonly string[];
}

const NONE: ProjectOpenTabMenu = { items: [] };

/** A row that says why nothing can be done: shown, focused by the keys, never chosen. */
const disabled = (id: string, title: () => string, icon?: string): MenuItem => ({
  id,
  get title() {
    return title();
  },
  ...(icon !== undefined && { icon }),
  disabled: true,
  open: () => Promise.resolve(),
});

/** The tab as the query gave it, rewritten to the four fields this module reads; null without an id. */
const tabOf = (tab: chrome.tabs.Tab | undefined): ProjectOpenTabTab | null =>
  tab?.id === undefined
    ? null
    : {
        id: tab.id,
        ...(typeof tab.url === 'string' && { url: tab.url }),
        ...(typeof tab.title === 'string' && { title: tab.title }),
        incognito: tab.incognito === true,
      };

/** What the menu offers to save of the tab it was opened on. Never rejects: anything failing — no rows, no alsoAdd. */
export const projectOpenTabMenu = async (deps: ProjectOpenTabMenuDeps): Promise<ProjectOpenTabMenu> => {
  if (!(await projectOpenTabSaving(deps.permissions))) return NONE;
  let offer: ProjectOpenTabOffer;
  let icons: ReadonlyMap<string, string>;
  try {
    const recentAsked = deps.recent.list();
    // Awaited below, or not at all when nothing of the tab can be saved: never a rejection nobody hears.
    recentAsked.catch(() => undefined);
    // One query, for the tab the button was pressed on: the only tab whose address this module reads.
    const [found] = await deps.tabs.query({ active: true, currentWindow: true });
    const tab = tabOf(found);
    const own = deps.runtime.getURL('');
    const first = projectOpenTabOffer({ saving: true, tab, own, recent: [], groups: null, links: new Map() });
    if (!first.link || !tab)
      return first.cannot
        ? { items: [disabled('project-open-tab-cannot', () => POPUP_TEXT.projectOpenTabCannot)] }
        : NONE;
    // Task 3's answer about this tab, by its id alone; no answer — groups off.
    const asked: ProjectTabGroupRequest = { type: 'projectTabGroup/menu', v: 1, tabId: tab.id };
    const groupsAsked = Promise.resolve()
      .then(() => deps.runtime.sendMessage(asked))
      .then(
        (answer: unknown): ProjectTabGroupMenuAnswer | null => (isProjectTabGroupMenuAnswer(answer) ? answer : null),
        () => null,
      );
    const [recent, groups] = await Promise.all([recentAsked, groupsAsked]);
    const { named } = projectOpenTabOffer({ saving: true, tab, own, recent, groups, links: new Map() });
    const [lists, chosen] = await Promise.all([
      Promise.all(named.map(async id => [id, await deps.links.list(id)] as const)),
      deps.marks.getMany(named),
    ]);
    offer = projectOpenTabOffer({
      saving: true,
      tab,
      own,
      recent,
      groups,
      links: new Map<string, readonly ProjectLink[]>(lists),
    });
    const names = new Map(recent.map(p => [p.id, p.name] as const));
    icons = new Map(
      offer.rows.map(row => [
        row.id,
        row.icon ??
          projectMarkIconPath(projectMarkOf({ id: row.id, name: names.get(row.id) ?? row.name }, chosen.get(row.id))),
      ]),
    );
  } catch {
    deps.warn('read the tab for a project');
    return NONE;
  }

  const link = offer.link!;
  /** Task 2's add, as the person chose it: the address read when the menu opened, the page's title or none. */
  const save = async (project: string): Promise<void> => {
    try {
      const done = await deps.links.add(project, [
        { url: link.url, ...(link.name !== undefined && { name: link.name }) },
      ]);
      if (done.added.length > 0) return;
      const reason = done.refused[0]?.reason;
      // Added meanwhile in another tab, or no room: what is wanted is there, or «Links» says it is full.
      if (reason === 'duplicate' || reason === 'full') return;
    } catch {
      // `add` never rejects; said all the same.
    }
    deps.warn('save the tab to a project');
  };
  const item = (row: ProjectOpenTabRow): MenuItem => {
    const name = () => projectTabGroupTitle(row.name);
    const icon = icons.get(row.id);
    if (row.state === 'saved')
      return disabled(`project-open-tab-saved-${row.id}`, () => POPUP_TEXT.projectOpenTabSaved(name()), icon);
    if (row.state === 'full')
      return disabled(
        `project-open-tab-full-${row.id}`,
        () => POPUP_TEXT.projectOpenTabFull(name(), PROJECT_LINKS_MAX),
        icon,
      );
    return {
      id: `project-open-tab-save-${row.id}`,
      get title() {
        return POPUP_TEXT.projectOpenTabSave(name());
      },
      ...(icon !== undefined && { icon }),
      open: () => save(row.id),
    };
  };
  const { withGroup } = offer;
  const alsoAdd: ProjectTabGroupAlsoAdd | undefined =
    withGroup.size > 0
      ? {
          // The tab this module read: task 3's copy of it is used for its id alone.
          applies: tab => tab.id === link.tabId,
          title: project => {
            const state = withGroup.get(project.id);
            const name = projectTabGroupTitle(project.name);
            return state === 'saved' || state === 'full'
              ? POPUP_TEXT.projectTabGroupAdd(name)
              : POPUP_TEXT.projectOpenTabAddAndSave(name);
          },
          // After task 3 grouped the tab, however that went: the person chose the project, and the address is known.
          run: async (_tab, project) => {
            const state = withGroup.get(project.id);
            if (state !== 'saved' && state !== 'full') await save(project.id);
          },
        }
      : undefined;
  const saving: ProjectOpenTabSaving = {
    states: async projects => {
      const lists = await Promise.all(
        projects.map(async id => [id, await deps.links.list(id).catch(() => [])] as const),
      );
      return new Map(lists.map(([id, list]) => [id, projectOpenTabState(list, link.url)] as const));
    },
    save,
  };
  return {
    ...(alsoAdd && { alsoAdd }),
    items: offer.rows.map(item),
    saving,
    projects: offer.rows.map(row => row.id),
  };
};

/** Chrome's APIs and the stores of tasks 1–3 over chrome.storage.local, read when called. */
export const chromeProjectOpenTabMenuDeps = (warn: ProjectOpenTabMenuDeps['warn']): ProjectOpenTabMenuDeps => ({
  permissions: chrome.permissions,
  tabs: chrome.tabs,
  runtime: chrome.runtime,
  recent: chromeRecentProjects(),
  links: chromeProjectLinks(),
  marks: chromeProjectMarks(),
  warn,
});
