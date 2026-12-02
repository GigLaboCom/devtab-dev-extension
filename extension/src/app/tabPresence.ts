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
 */
import { TAB_PORT, isTabAddress } from '@src/shared/tabWire';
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
}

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

  const where = (): TabMessage => ({
    t: 'where',
    hash: deps.win.location.hash,
    visible: deps.doc.visibilityState === 'visible',
    focusedAt,
  });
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
      const order = raw as { t?: unknown; hash?: unknown };
      if (order.t === 'go' && isTabAddress(order.hash)) deps.win.location.hash = order.hash;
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
  attach();

  return () => {
    stopped = true;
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
  });
