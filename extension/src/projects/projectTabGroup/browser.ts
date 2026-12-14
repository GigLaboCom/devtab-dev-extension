/**
 * Seam `ProjectTabGroupBrowser` (project-tab-group): what the keeper of a project's tab group (./keeper.ts) needs of
 * Chrome. Tabs need no permission — `tabs.get`, `tabs.query`, `tabs.group`, `tabs.ungroup` —; the groups' names,
 * colours and folding need `tabGroups`, an optional permission: `chrome.tabGroups` is read at each call, never kept from
 * the start, because Chrome adds it to a running worker and page once the person allows it, and takes it away when the
 * permission goes.
 *
 * A tab here is six fields — its id, window, place, group, and whether it is pinned or active —, copied one by one from
 * what Chrome gives: a tab's address, title or icon never reaches the keeper, also where Chrome would give them. A group
 * is five. «No such tab» or «no such group» is null; every other refusal is thrown, for the keeper's queue to catch.
 *
 * Only relative imports of plain modules: the service worker loads it.
 */
import type { ProjectMarkColour } from '../projectMark';

/** A tab as the keeper sees it — never its address, title or icon (the adapter copies these six fields only). */
export interface ProjectTabGroupTab {
  readonly id: number;
  readonly windowId: number;
  readonly index: number;
  /** -1: in no group (chrome.tabGroups.TAB_GROUP_ID_NONE). */
  readonly groupId: number;
  readonly pinned: boolean;
  readonly active: boolean;
}

/** A tab group as the keeper sees it. */
export interface ProjectTabGroupLive {
  readonly id: number;
  readonly windowId: number;
  readonly title: string;
  readonly colour: string;
  readonly collapsed: boolean;
}

/** What may change of a group. */
export interface ProjectTabGroupPatch {
  title?: string;
  colour?: ProjectMarkColour;
  collapsed?: boolean;
}

/** What the keeper needs of Chrome. Tabs need no permission; groups need `tabGroups`, read at each call. */
export interface ProjectTabGroupBrowser {
  tab(id: number): Promise<ProjectTabGroupTab | null>;
  tabsIn(windowId: number): Promise<ProjectTabGroupTab[]>;
  /** Into a group, or into a new one in that window; the group's id. */
  group(tabId: number, into: { groupId: number } | { windowId: number }): Promise<number>;
  ungroup(tabId: number): Promise<void>;
  /** Whether chrome.tabGroups is there now: granted, and the browser has it. */
  groupsHere(): boolean;
  groupOf(id: number): Promise<ProjectTabGroupLive | null>;
  groupsIn(windowId: number): Promise<ProjectTabGroupLive[]>;
  update(id: number, patch: ProjectTabGroupPatch): Promise<void>;
}

/** No group: Chrome's `TAB_GROUP_ID_NONE`. */
export const PROJECT_TAB_GROUP_NONE = -1;

/** The six fields of a tab, and nothing else of what Chrome gave. */
export const projectTabGroupTabOf = (tab: chrome.tabs.Tab): ProjectTabGroupTab | null =>
  tab.id === undefined
    ? null
    : {
        id: tab.id,
        windowId: tab.windowId,
        index: tab.index,
        groupId: typeof tab.groupId === 'number' ? tab.groupId : PROJECT_TAB_GROUP_NONE,
        pinned: tab.pinned === true,
        active: tab.active === true,
      };

const liveOf = (group: chrome.tabGroups.TabGroup): ProjectTabGroupLive => ({
  id: group.id,
  windowId: group.windowId,
  title: group.title ?? '',
  colour: group.color,
  collapsed: group.collapsed === true,
});

/** Chrome's answer for a tab or a group that is not there (any more). */
const isGone = (error: unknown, what: 'tab' | 'group'): boolean =>
  new RegExp(`No ${what} with id`, 'i').test(error instanceof Error ? error.message : String(error));

/** What Chrome gives the keeper; `api` is read at each call (tests give a fake). */
export const chromeProjectTabGroupBrowser = (
  api: () => Pick<typeof chrome, 'tabs'> & { tabGroups?: typeof chrome.tabGroups } = () => chrome,
): ProjectTabGroupBrowser => {
  const groups = (): typeof chrome.tabGroups => {
    const found = api().tabGroups;
    if (typeof found?.update !== 'function') throw new Error('chrome.tabGroups is not here');
    return found;
  };
  return {
    async tab(id) {
      try {
        return projectTabGroupTabOf(await api().tabs.get(id));
      } catch (error) {
        if (isGone(error, 'tab')) return null;
        throw error;
      }
    },
    async tabsIn(windowId) {
      const tabs = await api().tabs.query({ windowId });
      return tabs.flatMap(tab => {
        const kept = projectTabGroupTabOf(tab);
        return kept ? [kept] : [];
      });
    },
    group: (tabId, into) =>
      api().tabs.group(
        'groupId' in into
          ? { tabIds: tabId, groupId: into.groupId }
          : { tabIds: tabId, createProperties: { windowId: into.windowId } },
      ),
    async ungroup(tabId) {
      await api().tabs.ungroup(tabId);
    },
    groupsHere: () => {
      try {
        return typeof api().tabGroups?.update === 'function';
      } catch {
        return false;
      }
    },
    async groupOf(id) {
      try {
        return liveOf(await groups().get(id));
      } catch (error) {
        if (isGone(error, 'group')) return null;
        throw error;
      }
    },
    async groupsIn(windowId) {
      return (await groups().query({ windowId })).map(liveOf);
    },
    async update(id, patch) {
      await groups().update(id, {
        ...(patch.title !== undefined && { title: patch.title }),
        ...(patch.colour !== undefined && { color: patch.colour as chrome.tabGroups.ColorEnum }),
        ...(patch.collapsed !== undefined && { collapsed: patch.collapsed }),
      });
    },
  };
};
