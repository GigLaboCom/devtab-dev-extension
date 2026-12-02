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
 */
import { isTabAddress } from '@src/shared/tabWire';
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
}

const WINDOW_ID_NONE = -1;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isId = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;

export const createTabRegistry = ({ now = Date.now }: { now?: () => number } = {}): TabRegistry => {
  const known = new Map<number, { tab: KnownTab; port: TabPort }>();
  /** The active tab of each window, as `tabs.onActivated` said (any tab, ours or not). */
  const activeIn = new Map<number, number>();

  const used = (tab: KnownTab, at: number): void => {
    tab.activeAt = Math.max(tab.activeAt, at);
  };

  return {
    attach(port) {
      const tabId = port.sender?.tab?.id;
      const windowId = port.sender?.tab?.windowId;
      if (!isId(tabId) || !isId(windowId)) return;
      const tab: KnownTab = { tabId, windowId, hash: '', visible: false, activeAt: 0, attachedAt: now() };
      const entry = { tab, port };
      known.set(tabId, entry);
      // Chrome said it became active before its page attached (a new tab of ours).
      if (activeIn.get(windowId) === tabId) used(tab, now());
      port.onMessage.addListener(raw => {
        if (known.get(tabId) !== entry || !isObject(raw)) return;
        const message = raw as TabMessage;
        if (message.t !== 'where') return;
        if (typeof message.hash === 'string') tab.hash = message.hash.slice(0, 2_048);
        tab.visible = message.visible === true;
        if (Number.isFinite(message.focusedAt)) used(tab, Math.min(message.focusedAt, now()));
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
  };
};
