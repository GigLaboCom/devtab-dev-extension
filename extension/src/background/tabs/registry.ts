/**
 * The service worker's register of our tabs (D63): which pages of ours are open in tabs, where (the tab's and the
 * window's id, the address), whether each is seen, and which one the person used last — so that a file or a scratch
 * the companion opens goes to «the last active DevTab.Dev tab» (src/projects/openFiles/settings.ts, `openIn`) instead of
 * a browser started anew.
 *
 * Each page attaches a port (`TAB_PORT`, src/app/tabPresence.ts on its side) and tells where it is on each change; the
 * tab's and the window's id come with the port (`sender.tab`). Chrome tells the rest, with no permission — the `tabs`
 * permission only opens a tab's address, title and icon, which nothing here reads (developer.chrome.com, chrome.tabs,
 * «Permissions»):
 *
 * - `tabs.onActivated` (`tabId`, `windowId`): a tab became the active one of its window — one of ours is used now;
 * - `windows.onFocusChanged` (`windowId`; `WINDOW_ID_NONE` when Chrome lost the focus, also right before a switch on
 *   some Linux window managers — nothing is concluded from it): the active tab of ours in that window is used now;
 * - `tabs.onAttached` (`newWindowId`): a tab moved to another window.
 *
 * «Last active» is the latest of these moments for each tab, with the page's own (`focus`); ties go to a tab that is
 * seen, then to the one attached last. A tab whose port closed (closed, reloaded, gone to another site) is forgotten.
 *
 * A project's tab group (project-tab-group): each `where` carries the project the tab was given its group for (its
 * sessionStorage); a watcher hears every `where` with what the register knew before, and the worker tells a tab when
 * it gave it its group (`tellProjectTabGroup`).
 */
import { isTabAddress, isTabOnboarding, isTabProjectId } from '@src/shared/tabWire';
import type { TabMessage, TabOrder, TabPort } from '@src/shared/tabWire';

/** What the register knows of one tab of ours. */
export interface KnownTab {
  tabId: number;
  windowId: number;
  /** The page's address (`#/…`). */
  hash: string;
  /** `document.visibilityState === 'visible'`: the active tab of a window that is not minimised. */
  visible: boolean;
  /** When the person last used it (ms since the epoch; 0: not since the worker started and the page never said). */
  activeAt: number;
  /** When it attached: the last tie-break. */
  attachedAt: number;
  /** The project this tab was given its tab group for, as the page keeps it (project-tab-group §5.3); null: none. */
  projectTabGroup: string | null;
  /**
   * The purpose of the companion's onboarding open on the page (src/app/onboarding/companion/open.ts); absent: none. A
   * restart of the extension for the companion's port opens the page again with it (../companion/restart.ts).
   */
  onboarding?: string;
}

export interface TabRegistry {
  /** A tab's port: from `chrome.runtime.onConnect` for `TAB_PORT`; a port from no tab (the menu) is not kept. */
  attach(port: TabPort): void;
  /** `chrome.tabs.onActivated`. */
  activated(tabId: number, windowId: number): void;
  /** `chrome.windows.onFocusChanged`; `chrome.windows.WINDOW_ID_NONE` (-1) changes nothing. */
  focused(windowId: number): void;
  /** `chrome.tabs.onAttached`. */
  moved(tabId: number, windowId: number): void;
  /** The tab of ours the person used last, or null when none is open. */
  lastActive(): KnownTab | null;
  /** Asks the tab to show `hash` (a Projects address); false when it is not one of ours or cannot be told. */
  show(tabId: number, hash: string): boolean;
  /** The tabs known now, for the tests and the diagnostics. */
  tabs(): KnownTab[];
  /**
   * Calls `listener` after each `where` taken, with a copy of the tab and of what was known before it (null: the first
   * `where` of its port — the page opened, reloaded, or attached again after the worker slept); the undo.
   */
  watch(listener: (tab: KnownTab, before: KnownTab | null) => void): () => void;
  /**
   * Tells the tab it was given its tab group for `project` (the page keeps it), and knows it at once; false when it is
   * not one of ours or cannot be told.
   */
  tellProjectTabGroup(tabId: number, project: string): boolean;
}

const WINDOW_ID_NONE = -1;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isId = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;

export const createTabRegistry = ({ now = Date.now }: { now?: () => number } = {}): TabRegistry => {
  const known = new Map<number, { tab: KnownTab; port: TabPort }>();
  /** The active tab of each window, as `tabs.onActivated` said (any tab, ours or not). */
  const activeIn = new Map<number, number>();
  const watchers = new Set<(tab: KnownTab, before: KnownTab | null) => void>();

  const used = (tab: KnownTab, at: number): void => {
    tab.activeAt = Math.max(tab.activeAt, at);
  };

  return {
    attach(port) {
      const tabId = port.sender?.tab?.id;
      const windowId = port.sender?.tab?.windowId;
      if (!isId(tabId) || !isId(windowId)) return;
      const tab: KnownTab = {
        tabId,
        windowId,
        hash: '',
        visible: false,
        activeAt: 0,
        attachedAt: now(),
        projectTabGroup: null,
      };
      const entry = { tab, port };
      known.set(tabId, entry);
      // Chrome said it became active before its page attached (a new tab of ours).
      if (activeIn.get(windowId) === tabId) used(tab, now());
      let heard = false;
      port.onMessage.addListener(raw => {
        if (known.get(tabId) !== entry || !isObject(raw)) return;
        const message = raw as TabMessage;
        if (message.t !== 'where') return;
        const before = heard ? { ...tab } : null;
        heard = true;
        if (typeof message.hash === 'string') tab.hash = message.hash.slice(0, 2_048);
        tab.visible = message.visible === true;
        if (Number.isFinite(message.focusedAt)) used(tab, Math.min(message.focusedAt, now()));
        tab.projectTabGroup = isTabProjectId(message.projectTabGroup) ? message.projectTabGroup : null;
        if (isTabOnboarding(message.onboarding)) tab.onboarding = message.onboarding;
        else delete tab.onboarding;
        for (const watcher of [...watchers]) {
          try {
            watcher({ ...tab }, before);
          } catch {
            // a watcher's trouble is its own
          }
        }
      });
      port.onDisconnect.addListener(() => {
        if (known.get(tabId) === entry) known.delete(tabId);
      });
    },
    activated(tabId, windowId) {
      activeIn.set(windowId, tabId);
      const entry = known.get(tabId);
      if (!entry) return;
      entry.tab.windowId = windowId;
      used(entry.tab, now());
    },
    focused(windowId) {
      if (windowId === WINDOW_ID_NONE) return;
      const active = activeIn.get(windowId);
      for (const { tab } of known.values())
        if (tab.windowId === windowId && (active === undefined ? tab.visible : tab.tabId === active)) used(tab, now());
    },
    moved(tabId, windowId) {
      const entry = known.get(tabId);
      if (entry) entry.tab.windowId = windowId;
    },
    lastActive() {
      let chosen: KnownTab | null = null;
      for (const { tab } of known.values()) {
        if (
          !chosen ||
          tab.activeAt > chosen.activeAt ||
          (tab.activeAt === chosen.activeAt &&
            (Number(tab.visible) > Number(chosen.visible) ||
              (tab.visible === chosen.visible && tab.attachedAt >= chosen.attachedAt)))
        )
          chosen = tab;
      }
      return chosen ? { ...chosen } : null;
    },
    show(tabId, hash) {
      const entry = known.get(tabId);
      if (!entry || !isTabAddress(hash)) return false;
      try {
        entry.port.postMessage({ t: 'go', hash } satisfies TabOrder);
        return true;
      } catch {
        // The port just closed: its onDisconnect forgets the tab.
        return false;
      }
    },
    tabs: () => [...known.values()].map(({ tab }) => ({ ...tab })),
    watch(listener) {
      watchers.add(listener);
      return () => void watchers.delete(listener);
    },
    tellProjectTabGroup(tabId, project) {
      const entry = known.get(tabId);
      if (!entry || !isTabProjectId(project)) return false;
      try {
        entry.port.postMessage({ t: 'projectTabGroup', project } satisfies TabOrder);
      } catch {
        // The port just closed: its onDisconnect forgets the tab.
        return false;
      }
      entry.tab.projectTabGroup = project;
      return true;
    },
  };
};
