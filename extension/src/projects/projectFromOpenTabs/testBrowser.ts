/**
 * A browser in memory for the tests of a new project from what is open (./tabs.ts's seam `ProjectFromOpenTabsBrowser`):
 * tabs, groups, our own pages, the permissions and the start page's «Recently closed» as plain data the test sets. Like
 * Chrome, a tab's address and title are given only with `tabs` held, or for a tab `activeTab` was granted on; reading
 * without `tabs` is refused. Every call is written down in order (`calls`), so a test sees what came first.
 *
 * Not loaded by the extension: tests only.
 */
import { memoryProjectFromOpenTabsReading } from './tabs';
import type { ProjectFromOpenTabsTab } from './rules';
import type { ProjectFromOpenTabsBrowser, ProjectFromOpenTabsLiveGroup } from './tabs';

export interface TestProjectFromOpenTabsStart {
  readonly self?: { id: number; windowId: number; index: number } | null;
  readonly tabs?: readonly ProjectFromOpenTabsTab[];
  /** Tabs `activeTab` was granted on: their address is given without `tabs`. */
  readonly activeTab?: readonly number[];
  readonly groups?: readonly ProjectFromOpenTabsLiveGroup[];
  /** chrome.tabGroups here (`tabGroups` held); absent: yes. */
  readonly groupsHere?: boolean;
  readonly held?: boolean;
  /** What Chrome answers to a request: yes, no, a refusal thrown, or never (a prompt nobody answers). */
  readonly answer?: boolean | 'throws' | 'never';
  readonly recentlyClosed?: boolean;
  /** Our own pages' tabs and their hashes (`runtime.getContexts`). */
  readonly own?: readonly { tabId: number; hash: string }[];
  readonly reading?: readonly number[];
}

export const testProjectFromOpenTabsBrowser = (start: TestProjectFromOpenTabsStart = {}) => {
  const calls: string[] = [];
  const state = {
    self: start.self === undefined ? { id: 900, windowId: 1, index: 0 } : start.self,
    tabs: [...(start.tabs ?? [])],
    activeTab: new Set(start.activeTab ?? []),
    groups: [...(start.groups ?? [])],
    groupsHere: start.groupsHere ?? true,
    held: start.held ?? false,
    answer: start.answer ?? true,
    recentlyClosed: start.recentlyClosed ?? false,
    own: [...(start.own ?? [])],
  };
  const takenBack = new Set<() => void>();
  const reading = memoryProjectFromOpenTabsReading([...(start.reading ?? [])]);
  const shown = (tab: ProjectFromOpenTabsTab): ProjectFromOpenTabsTab => {
    if (state.held || state.activeTab.has(tab.id)) return { ...tab };
    const { id, windowId, index, groupId, pinned, incognito } = tab;
    return { id, windowId, index, groupId, pinned, incognito };
  };
  const browser: ProjectFromOpenTabsBrowser = {
    async self() {
      calls.push('self');
      return state.self;
    },
    async tab(id) {
      calls.push(`tab ${id}`);
      const found = state.tabs.find(t => t.id === id);
      return found ? shown(found) : null;
    },
    async idsIn(where) {
      calls.push(`ids ${JSON.stringify(where)}`);
      return state.tabs
        .filter(t => ('windowId' in where ? t.windowId === where.windowId : t.groupId === where.groupId))
        .map(t => ({ id: t.id, windowId: t.windowId, pinned: t.pinned }));
    },
    async ownTabs() {
      calls.push('own');
      return state.own.map(o => ({ ...o }));
    },
    groupsHere: () => state.groupsHere,
    async group(id) {
      calls.push(`group ${id}`);
      if (!state.groupsHere) return null;
      const found = state.groups.find(g => g.id === id);
      return found ? { ...found } : null;
    },
    async held() {
      calls.push('held');
      return state.held;
    },
    ask() {
      calls.push('ask');
      if (state.answer === 'throws') return Promise.reject(new Error('not now'));
      if (state.answer === 'never') return new Promise<boolean>(() => undefined);
      if (state.answer) state.held = true;
      return Promise.resolve(state.answer);
    },
    async giveBack() {
      calls.push('give back');
      const was = state.held;
      state.held = false;
      if (was) for (const listener of [...takenBack]) listener();
      return true;
    },
    async read(what) {
      calls.push(`read ${JSON.stringify(what)}`);
      if (!state.held) throw new Error('tabs is not held');
      return state.tabs
        .filter(t =>
          what === 'normal' ? true : 'windowId' in what ? t.windowId === what.windowId : t.groupId === what.groupId,
        )
        .map(t => ({ ...t }));
    },
    onTakenBack(listener) {
      takenBack.add(listener);
      return () => void takenBack.delete(listener);
    },
    async recentlyClosedOn() {
      calls.push('recently closed');
      return state.recentlyClosed;
    },
    reading,
  };
  return {
    browser,
    calls,
    state,
    reading,
    /** Chrome took `tabs` back (another page, chrome://extensions). */
    takeBack() {
      state.held = false;
      for (const listener of [...takenBack]) listener();
    },
  };
};
