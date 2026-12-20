/**
 * The page's side of the service worker's register of our tabs (D63; src/background/tabs/registry.ts): every page of
 * ours in a tab — on any route, not only Projects — tells the worker where it is (its address), whether it is seen
 * (`visibilitychange`) and when it last had the focus (`focus`), at once and on each change, over a port of
 * `chrome.runtime` (`TAB_PORT`). The worker may send it to an address (`go`): a file or a scratch the companion opened,
 * in the tab used last.
 *
 * The worker sleeps when nothing keeps it; the port then closes and the page attaches again — at once, and after a port
 * that lived less than a second a little later each time (0.5, 1, 2, 5 s), so as not to spin. Started after the start
 * page's first content (src/app/main.tsx): it is not part of the first load.
 *
 * A project's tab group (project-tab-group §5.3): the worker tells a tab when it gave it its project's group
 * (`projectTabGroup`); the page keeps the project's id in its sessionStorage — which outlives a reload, the worker's
 * sleep and a restart of the browser, and goes with the tab — and says it with every `where`. So does the companion's
 * onboarding open on the page (its purpose), for a restart of the extension for the companion's port to open it again.
 */
import { companionOnboarding, onCompanionOnboarding } from './onboarding/companion/open';
import { TAB_PORT, isTabAddress, isTabProjectId } from '@src/shared/tabWire';
import type { TabMessage, TabPort } from '@src/shared/tabWire';

/** Pauses before attaching again after a port that lived less than `SHORT_MS`; the last repeats. */
export const TAB_ATTACH_AGAIN_MS: readonly number[] = [0, 500, 1_000, 2_000, 5_000];
const SHORT_MS = 1_000;

export interface TabPresenceDeps {
  /** Opens a port to the worker (`chrome.runtime.connect`); throws when the extension is gone. */
  connect(): TabPort;
  win: Pick<Window, 'addEventListener' | 'removeEventListener'> & { location: Pick<Location, 'hash'> };
  doc: Pick<Document, 'addEventListener' | 'removeEventListener' | 'visibilityState' | 'hasFocus'>;
  now?: () => number;
  timers?: { set(run: () => void, ms: number): unknown; clear(timer: unknown): void };
  /** The page's sessionStorage, where the tab keeps its project's group; absent (or throwing): no record. */
  session?: Pick<Storage, 'getItem' | 'setItem'>;
  /**
   * The companion's onboarding open on the page (./onboarding/companion/open.ts): its purpose, said with `where`, so a
   * restart of the extension for the companion's port opens the page again with it; absent: never said.
   */
  onboarding?: { current(): string | null; subscribe(listener: () => void): () => void };
}

/** The tab's own record of the project whose tab group it was given (its sessionStorage). */
export const PROJECT_TAB_GROUP_TAB_KEY = 'projectTabGroup';

/** Tells the worker where this tab is, until the undo. */
export const tellWhereThisTabIs = (deps: TabPresenceDeps): (() => void) => {
  const now = deps.now ?? Date.now;
  const timers = deps.timers ?? {
    set: (run: () => void, ms: number) => setTimeout(run, ms),
    clear: (timer: unknown) => clearTimeout(timer as ReturnType<typeof setTimeout>),
  };
  let focusedAt = deps.doc.hasFocus() ? now() : 0;
  let port: TabPort | null = null;
  let stopped = false;
  let attachedAt = 0;
  let shortLived = 0;
  let timer: unknown;

  /** The project this tab was given its group for, or undefined (no storage, nothing kept, or another value). */
  const given = (): string | undefined => {
    try {
      const value = deps.session?.getItem(PROJECT_TAB_GROUP_TAB_KEY);
      return isTabProjectId(value) ? value : undefined;
    } catch {
      return undefined;
    }
  };
  const where = (): TabMessage => {
    const projectTabGroup = given();
    const onboarding = deps.onboarding?.current() ?? null;
    return {
      t: 'where',
      hash: deps.win.location.hash,
      visible: deps.doc.visibilityState === 'visible',
      focusedAt,
      ...(projectTabGroup && { projectTabGroup }),
      ...(onboarding && { onboarding }),
    };
  };
  const tell = (): void => {
    try {
      port?.postMessage(where());
    } catch {
      // A port that just closed: its onDisconnect attaches again, and the new port says it all.
    }
  };
  const focused = (): void => {
    focusedAt = now();
    tell();
  };

  const attach = (): void => {
    if (stopped || port) return;
    let opened: TabPort;
    try {
      opened = deps.connect();
    } catch {
      // No worker (the extension reloaded or removed under the page): nothing to tell.
      return;
    }
    port = opened;
    attachedAt = now();
    opened.onMessage.addListener(raw => {
      if (port !== opened || typeof raw !== 'object' || raw === null) return;
      const order = raw as { t?: unknown; hash?: unknown; project?: unknown };
      if (order.t === 'go' && isTabAddress(order.hash)) deps.win.location.hash = order.hash;
      else if (order.t === 'projectTabGroup' && isTabProjectId(order.project))
        try {
          deps.session?.setItem(PROJECT_TAB_GROUP_TAB_KEY, order.project);
        } catch {
          // No storage for it: the next `where` goes without, and the worker decides again.
        }
    });
    opened.onDisconnect.addListener(() => {
      if (port !== opened) return;
      port = null;
      if (stopped) return;
      shortLived = now() - attachedAt < SHORT_MS ? shortLived + 1 : 0;
      timer = timers.set(
        () => {
          timer = undefined;
          attach();
        },
        TAB_ATTACH_AGAIN_MS[Math.min(shortLived, TAB_ATTACH_AGAIN_MS.length - 1)]!,
      );
    });
    tell();
  };

  deps.win.addEventListener('hashchange', tell);
  deps.win.addEventListener('focus', focused);
  deps.doc.addEventListener('visibilitychange', tell);
  const undoOnboarding = deps.onboarding?.subscribe(tell);
  attach();

  return () => {
    stopped = true;
    undoOnboarding?.();
    if (timer !== undefined) timers.clear(timer);
    deps.win.removeEventListener('hashchange', tell);
    deps.win.removeEventListener('focus', focused);
    deps.doc.removeEventListener('visibilitychange', tell);
    const was = port;
    port = null;
    try {
      was?.disconnect();
    } catch {
      // already closed
    }
  };
};

/** The extension's own: `chrome.runtime.connect` on this page. */
export const chromeTabPresence = (): (() => void) =>
  tellWhereThisTabIs({
    connect: () => chrome.runtime.connect({ name: TAB_PORT }) as unknown as TabPort,
    win: window,
    doc: document,
    // Read at each use: the property itself throws where the page may not have it.
    session: {
      getItem: key => window.sessionStorage.getItem(key),
      setItem: (key, value) => window.sessionStorage.setItem(key, value),
    },
    onboarding: {
      current: () => companionOnboarding()?.purpose ?? null,
      subscribe: onCompanionOnboarding,
    },
  });
