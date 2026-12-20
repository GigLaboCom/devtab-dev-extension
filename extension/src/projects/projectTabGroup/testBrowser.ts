/**
 * A browser in memory for the tests of a project's tab group (seam `ProjectTabGroupBrowser`, ./browser.ts): windows,
 * tabs of six fields and groups that behave as Chrome's do — a new group has an empty title and the next colour of
 * Chrome's round; an empty group goes; grouping a pinned tab unpins it, pinning a grouped tab takes it out; a tab put
 * into a group joins its end; a group moved to another window keeps its id. It can refuse edits «while the person drags
 * a tab» a given number of times, and lose the permission (`granted`): then every call of the groups throws «not
 * available in this context», as Chrome's do. Every call the keeper makes is written in `calls`; what the person does
 * by hand (`hand`) is not. A restart renumbers every group and every tab, as Chrome's does.
 *
 * For the tests only (as ../scratch/contract.ts is): nothing of the extension imports it.
 */
import { PROJECT_TAB_GROUP_NONE } from './browser';
import { PROJECT_MARK_COLOURS } from '../projectMark';
import type { ProjectTabGroupBrowser, ProjectTabGroupLive, ProjectTabGroupTab } from './browser';

interface FakeTab {
  id: number;
  windowId: number;
  groupId: number;
  pinned: boolean;
  active: boolean;
}

interface FakeGroup {
  id: number;
  windowId: number;
  title: string;
  colour: string;
  collapsed: boolean;
}

export const DRAGGING = 'Tabs cannot be edited right now (user may be dragging a tab).';

export const testProjectTabGroupBrowser = () => {
  /** Each window's tabs, in the strip's order. */
  const strips = new Map<number, number[]>();
  const tabs = new Map<number, FakeTab>();
  const groups = new Map<number, FakeGroup>();
  let nextTab = 1;
  let nextGroup = 1001;
  let nextColour = 0;
  let refusals = 0;
  let refusal = DRAGGING;
  const state = { granted: true, supported: true };
  const calls: string[] = [];

  const stripOf = (windowId: number): number[] => {
    let strip = strips.get(windowId);
    if (!strip) strips.set(windowId, (strip = []));
    return strip;
  };
  const tabOf = (id: number): FakeTab => {
    const tab = tabs.get(id);
    if (!tab) throw new Error(`No tab with id: ${id}.`);
    return tab;
  };
  const groupOf = (id: number): FakeGroup => {
    const group = groups.get(id);
    if (!group) throw new Error(`No group with id: ${id}.`);
    return group;
  };
  const indexOf = (tab: FakeTab): number => stripOf(tab.windowId).indexOf(tab.id);
  const viewOf = (tab: FakeTab): ProjectTabGroupTab => ({
    id: tab.id,
    windowId: tab.windowId,
    index: indexOf(tab),
    groupId: tab.groupId,
    pinned: tab.pinned,
    active: tab.active,
  });
  const liveOf = (group: FakeGroup): ProjectTabGroupLive => ({ ...group });
  const groupsHere = (): boolean => state.granted && state.supported;
  const needGroups = (name: string): void => {
    if (!groupsHere()) throw new Error(`'tabGroups.${name}' is not available in this context.`);
  };
  const dragged = (): void => {
    if (refusals > 0) {
      refusals -= 1;
      throw new Error(refusal);
    }
  };
  /** A group with no tab goes, as in Chrome. */
  const tidy = (): void => {
    for (const id of [...groups.keys()]) if (![...tabs.values()].some(t => t.groupId === id)) groups.delete(id);
  };
  const detach = (tab: FakeTab): void => {
    const strip = stripOf(tab.windowId);
    strip.splice(strip.indexOf(tab.id), 1);
  };
  /** Into the group (its end), or a new one where the tab stands; the group's id. */
  const putInto = (tab: FakeTab, into: { groupId: number } | { windowId: number }): number => {
    tab.pinned = false;
    if ('groupId' in into) {
      const group = groupOf(into.groupId);
      if (tab.groupId === group.id) return group.id;
      detach(tab);
      tab.windowId = group.windowId;
      tab.groupId = group.id;
      const strip = stripOf(group.windowId);
      const last = strip.reduce((at, id, i) => (tabs.get(id)!.groupId === group.id ? i : at), -1);
      strip.splice(last + 1, 0, tab.id);
      tidy();
      return group.id;
    }
    if (tab.windowId !== into.windowId) {
      detach(tab);
      tab.windowId = into.windowId;
      stripOf(into.windowId).push(tab.id);
    }
    const id = nextGroup++;
    groups.set(id, {
      id,
      windowId: into.windowId,
      title: '',
      colour: PROJECT_MARK_COLOURS[nextColour++ % PROJECT_MARK_COLOURS.length]!,
      collapsed: false,
    });
    tab.groupId = id;
    tidy();
    return id;
  };
  const takeOut = (tab: FakeTab): void => {
    if (tab.groupId === PROJECT_TAB_GROUP_NONE) return;
    const group = tab.groupId;
    // Out of the group, to its right.
    detach(tab);
    tab.groupId = PROJECT_TAB_GROUP_NONE;
    const strip = stripOf(tab.windowId);
    const last = strip.reduce((at, id, i) => (tabs.get(id)!.groupId === group ? i : at), -1);
    strip.splice(last + 1, 0, tab.id);
    tidy();
  };

  const browser: ProjectTabGroupBrowser = {
    async tab(id) {
      calls.push('tabs.get');
      const tab = tabs.get(id);
      return tab ? viewOf(tab) : null;
    },
    async tabsIn(windowId) {
      calls.push('tabs.query');
      return stripOf(windowId).map(id => viewOf(tabs.get(id)!));
    },
    async group(tabId, into) {
      calls.push('tabs.group');
      dragged();
      return putInto(tabOf(tabId), into);
    },
    async ungroup(tabId) {
      calls.push('tabs.ungroup');
      dragged();
      takeOut(tabOf(tabId));
    },
    groupsHere,
    async groupOf(id) {
      calls.push('tabGroups.get');
      needGroups('get');
      const group = groups.get(id);
      return group ? liveOf(group) : null;
    },
    async groupsIn(windowId) {
      calls.push('tabGroups.query');
      needGroups('query');
      return [...groups.values()].filter(g => g.windowId === windowId).map(liveOf);
    },
    async update(id, patch) {
      calls.push('tabGroups.update');
      needGroups('update');
      dragged();
      const group = groupOf(id);
      if (patch.title !== undefined) group.title = patch.title;
      if (patch.colour !== undefined) group.colour = patch.colour;
      if (patch.collapsed !== undefined) group.collapsed = patch.collapsed;
    },
  };

  return {
    browser,
    calls,
    state,
    /** A new tab at the end of the window's strip (active: the window's others are not); its id. */
    open(windowId: number, options: { active?: boolean; pinned?: boolean } = {}): number {
      const id = nextTab++;
      if (options.active) for (const t of tabs.values()) if (t.windowId === windowId) t.active = false;
      tabs.set(id, {
        id,
        windowId,
        groupId: PROJECT_TAB_GROUP_NONE,
        pinned: !!options.pinned,
        active: !!options.active,
      });
      stripOf(windowId).push(id);
      return id;
    },
    /** Chrome refuses the next `count` edits: the person drags a tab (or with another `message`). */
    refuseEdits(count: number, message = DRAGGING): void {
      refusals = count;
      refusal = message;
    },
    tab: (id: number): ProjectTabGroupTab | null => (tabs.has(id) ? viewOf(tabs.get(id)!) : null),
    group: (id: number): ProjectTabGroupLive | null => (groups.has(id) ? liveOf(groups.get(id)!) : null),
    groups: (): ProjectTabGroupLive[] => [...groups.values()].map(liveOf),
    /** The groups' ids in the window, in the strip's order. */
    groupsInStrip: (windowId: number): number[] => [
      ...new Set(
        stripOf(windowId)
          .map(id => tabs.get(id)!.groupId)
          .filter(id => id !== PROJECT_TAB_GROUP_NONE),
      ),
    ],
    /** What the person does with the mouse: not the keeper's calls, never refused. */
    hand: {
      group: (tabId: number, into: { groupId: number } | { windowId: number }): number => putInto(tabOf(tabId), into),
      ungroup: (tabId: number): void => takeOut(tabOf(tabId)),
      rename(groupId: number, title: string): void {
        groupOf(groupId).title = title;
      },
      recolour(groupId: number, colour: string): void {
        groupOf(groupId).colour = colour;
      },
      collapse(groupId: number, collapsed: boolean): void {
        groupOf(groupId).collapsed = collapsed;
      },
      pin(tabId: number): void {
        const tab = tabOf(tabId);
        takeOut(tab);
        detach(tab);
        tab.pinned = true;
        stripOf(tab.windowId).unshift(tab.id);
      },
      activate(tabId: number): void {
        const tab = tabOf(tabId);
        for (const t of tabs.values()) if (t.windowId === tab.windowId) t.active = t.id === tabId;
      },
      close(tabId: number): void {
        const tab = tabOf(tabId);
        detach(tab);
        tabs.delete(tabId);
        tidy();
      },
      /** «Move group to new window»: its tabs go along, its id stays. */
      moveGroup(groupId: number, windowId: number): void {
        const group = groupOf(groupId);
        for (const tab of [...tabs.values()].filter(t => t.groupId === groupId)) {
          detach(tab);
          tab.windowId = windowId;
          stripOf(windowId).push(tab.id);
        }
        group.windowId = windowId;
      },
    },
    /**
     * The browser closed and started again with its session: the same windows, tabs, groups, titles, colours, order
     * and folding — every group's and tab's id new. The old ids to the new ones.
     */
    restart(): { tabs: Map<number, number>; groups: Map<number, number> } {
      const tabIds = new Map<number, number>();
      const groupIds = new Map<number, number>();
      for (const id of [...groups.keys()]) {
        const group = groups.get(id)!;
        groups.delete(id);
        const fresh = nextGroup++;
        groupIds.set(id, fresh);
        groups.set(fresh, { ...group, id: fresh });
      }
      for (const id of [...tabs.keys()]) {
        const tab = tabs.get(id)!;
        tabs.delete(id);
        const fresh = nextTab++;
        tabIds.set(id, fresh);
        tabs.set(fresh, {
          ...tab,
          id: fresh,
          groupId: tab.groupId === PROJECT_TAB_GROUP_NONE ? tab.groupId : groupIds.get(tab.groupId)!,
        });
      }
      for (const [windowId, strip] of strips)
        strips.set(
          windowId,
          strip.map(id => tabIds.get(id)!),
        );
      calls.length = 0;
      return { tabs: tabIds, groups: groupIds };
    },
  };
};

export type TestProjectTabGroupBrowser = ReturnType<typeof testProjectTabGroupBrowser>;
