/**
 * What crosses a tab's port of `chrome.runtime` to the service worker's register of our tabs (D63;
 * src/background/tabs/registry.ts; the page's side is src/app/tabPresence.ts). Types and the port's name only: both
 * sides import this file, and it imports nothing that runs but a project's id's pattern (../projects/projectId.ts).
 *
 * Every page of ours in a tab says where it is and whether it is seen (`where`: its address, `document.visibilityState`,
 * when it last had the focus) — at once, and on each change; the worker knows the tab's and the window's id from the
 * port itself (`sender.tab`), with no permission. The worker may ask a tab to show an address (`go`): a file or a
 * scratch opened from the companion, in the tab the person used last.
 *
 * A project's tab group (project-tab-group §5.3): a tab the worker gave its project's group keeps that in its own
 * sessionStorage, told by the order `projectTabGroup`, and says it with every `where` — the one thing of a tab that
 * outlives the worker's sleep and a restart of the browser, so a tab the person took out of the group stays out.
 */
import { isProjectId } from '../projects/projectId';

/** The name of a tab's port to the worker. */
export const TAB_PORT = 'devtab-tab';

export type TabMessage =
  /**
   * Where the page is now: its address (`#/…`), whether it is seen, when it last had the focus (ms, 0: never);
   * `projectTabGroup`: the project this tab was given its tab group for (its sessionStorage); `onboarding`: the purpose
   * of the companion's onboarding open on it (a restart of the extension for the companion's port opens it again).
   */
  { t: 'where'; hash: string; visible: boolean; focusedAt: number; projectTabGroup?: string; onboarding?: string };

export type TabOrder =
  /** Show this address (`#/projects/…`) in this tab. */
  | { t: 'go'; hash: string }
  /** Keep it: this tab was given its tab group for this project (project-tab-group). */
  | { t: 'projectTabGroup'; project: string };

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

/** An onboarding's purpose as a page says it: a short lowercase word (src/app/onboarding/companion/open.ts). */
export const isTabOnboarding = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z]{1,16}$/.test(value);

/** A project's id as the Projects section writes it (../projects/projectId.ts). */
export const isTabProjectId = (value: unknown): value is string => isProjectId(value);
