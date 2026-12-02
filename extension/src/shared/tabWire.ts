/**
 * What crosses a tab's port of `chrome.runtime` to the service worker's register of our tabs (D63;
 * src/background/tabs/registry.ts; the page's side is src/app/tabPresence.ts). Types and the port's name only: both
 * sides import this file, and it imports nothing that runs.
 *
 * Every page of ours in a tab says where it is and whether it is seen (`where`: its address, `document.visibilityState`,
 * when it last had the focus) — at once, and on each change; the worker knows the tab's and the window's id from the
 * port itself (`sender.tab`), with no permission. The worker may ask a tab to show an address (`go`): a file or a
 * scratch opened from the companion, in the tab the person used last.
 */

/** The name of a tab's port to the worker. */
export const TAB_PORT = 'devtab-tab';

export type TabMessage =
  /** Where the page is now: its address (`#/…`), whether it is seen, when it last had the focus (ms, 0: never). */
  { t: 'where'; hash: string; visible: boolean; focusedAt: number };

export type TabOrder =
  /** Show this address (`#/projects/…`) in this tab. */
  { t: 'go'; hash: string };

/** The part of `chrome.runtime.Port` both sides use; the tests give a pair in memory. */
export interface TabPort {
  postMessage(message: unknown): void;
  disconnect(): void;
  onMessage: { addListener(listener: (message: unknown) => void): void };
  onDisconnect: { addListener(listener: () => void): void };
  /** Who opened it, as Chrome says on the worker's side: the tab and its window (no permission needed). */
  sender?: { tab?: { id?: number; windowId?: number } };
}

/** An address the worker may send a tab to: the Projects section's, nothing else. */
export const isTabAddress = (hash: unknown): hash is string =>
  typeof hash === 'string' && /^#\/projects(\/[A-Za-z0-9_%.~-]+)*$/.test(hash) && hash.length <= 2_048;
