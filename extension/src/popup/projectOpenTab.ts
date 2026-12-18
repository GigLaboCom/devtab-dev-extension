/**
 * The toolbar menu's saving of the tab it was opened on to a project (project-add-open-tab §4.4, §4.6, §4.7;
 * popup-open-project): with `activeTab` held, the menu reads that one tab once, when it opens — its id, address, title
 * and whether it is incognito, nothing else. Choosing a project in the menu opens it (./openProject.ts); the tab goes
 * to a project only from the item named by the action, «Save this tab to a project…» (./allProjects.ts), whose list
 * saves through `ProjectOpenTabSaving` here: any project's state for the address (`save`, `saved`, `full`) and
 * task 2's `ProjectLinks.add`, which opens nothing. One disabled row stays in the menu: an http(s) address that cannot
 * be kept («This tab’s address cannot be saved»). The decisions are ../projects/projectOpenTab/offer.ts's. Without the
 * permission nothing of the tab is read and nothing is offered.
 *
 * The address and the title live in this page's memory while the menu is open; they are written only into the link the
 * person chose, never sent to the service worker and never logged: the log hears this module's fixed phrases only.
 *
 * Only relative imports of plain modules: no React, nothing of the main page, not ../projects/permission (Check 12,
 * Check 16).
 */
import { POPUP_TEXT } from './text';
import { chromeProjectLinks } from '../projects/projectLinks/storage';
import { projectOpenTabOffer, projectOpenTabState } from '../projects/projectOpenTab/offer';
import { projectOpenTabSaving } from '../projects/projectOpenTab/permission';
import type { ProjectLinks } from '../projects/projectLinks/store';
import type { ProjectOpenTabState, ProjectOpenTabTab } from '../projects/projectOpenTab/offer';
import type { MenuItem } from './items';

/** What this module says to the menu's log: these, and nothing else. */
export type ProjectOpenTabPhrase = 'read the tab for a project' | 'save the tab to a project';

export interface ProjectOpenTabMenuDeps {
  permissions: Pick<typeof chrome.permissions, 'contains'>;
  tabs: Pick<typeof chrome.tabs, 'query'>;
  runtime: Pick<typeof chrome.runtime, 'getURL'>;
  links: Pick<ProjectLinks, 'list' | 'add'>;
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
  /** The menu's rows of this module: «This tab’s address cannot be saved» alone, or none. */
  readonly items: readonly MenuItem[];
  /** Saving for the list of every project; absent when nothing of this tab can be saved. */
  readonly saving?: ProjectOpenTabSaving;
}

const NONE: ProjectOpenTabMenu = { items: [] };

/** A row that says why nothing can be done: shown, focused by the keys, never chosen. */
const disabled = (id: string, title: () => string): MenuItem => ({
  id,
  get title() {
    return title();
  },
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

/** What the menu can save of the tab it was opened on. Never rejects: anything failing — nothing to save. */
export const projectOpenTabMenu = async (deps: ProjectOpenTabMenuDeps): Promise<ProjectOpenTabMenu> => {
  if (!(await projectOpenTabSaving(deps.permissions))) return NONE;
  let link: { readonly url: string; readonly name?: string };
  try {
    // One query, for the tab the button was pressed on: the only tab whose address this module reads.
    const [found] = await deps.tabs.query({ active: true, currentWindow: true });
    const tab = tabOf(found);
    // The address rules alone: which projects to save to is the list's (no recent projects, no groups here).
    const offer = projectOpenTabOffer({
      saving: true,
      tab,
      own: deps.runtime.getURL(''),
      recent: [],
      groups: null,
      links: new Map(),
    });
    if (!offer.link)
      return offer.cannot
        ? { items: [disabled('project-open-tab-cannot', () => POPUP_TEXT.projectOpenTabCannot)] }
        : NONE;
    link = offer.link;
  } catch {
    deps.warn('read the tab for a project');
    return NONE;
  }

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
  const saving: ProjectOpenTabSaving = {
    states: async projects => {
      const lists = await Promise.all(
        projects.map(async id => [id, await deps.links.list(id).catch(() => [])] as const),
      );
      return new Map(lists.map(([id, list]) => [id, projectOpenTabState(list, link.url)] as const));
    },
    save,
  };
  return { items: [], saving };
};

/** Chrome's APIs and task 2's store over chrome.storage.local, read when called. */
export const chromeProjectOpenTabMenuDeps = (warn: ProjectOpenTabMenuDeps['warn']): ProjectOpenTabMenuDeps => ({
  permissions: chrome.permissions,
  tabs: chrome.tabs,
  runtime: chrome.runtime,
  links: chromeProjectLinks(),
  warn,
});
