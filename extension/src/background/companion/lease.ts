/**
 * The lease of the terminal's views (step 23, seam `ViewLiveness` — its side in the worker): a view of a session is
 * alive while its stream is open (`terminal.attach`), so a hidden, slowed or frozen tab keeps its sessions with a view;
 * the lease covers only what a stream cannot say — a stream still open in the companion with no page behind it any more
 * (a port the worker lost without its `onDisconnect`, a miscount). The hub (./hub.ts) gives each attachment of a page's
 * stream here as the stream's first part names it, and takes it back when the stream ends or its page goes; once every
 * LEASE_INTERVAL_MS, while any is held, the worker tells the companion the attachments its open pages hold
 * (`terminal.lease`); each one the companion answers `dropped` is cut here as the page's own cancel would be — the page
 * hears `cancelled` and attaches again, as after a cut connection.
 *
 * The worker's timer, not `chrome.alarms`: a service worker with the companion's Native Messaging port open is not put
 * to sleep, and a hidden tab does not slow it. A failed lease is nobody's: the next one comes a minute later.
 */
import { realTimers } from '@src/projects/companion/timers';
import type { Timers } from '@src/projects/companion/timers';

/** How often the worker leases its attachments (the companion's constant of the same name). */
export const LEASE_INTERVAL_MS = 60_000;

export interface ViewLeaseDeps {
  /**
   * Sends `terminal.lease` with these attachments; the attachments the companion dropped, or null when nothing was sent
   * (no connection, a companion without the method, the terminal off).
   */
  lease(attachments: string[]): Promise<string[] | null>;
  timers?: Timers;
}

export interface ViewLease {
  /** A page's stream holds this attachment; `drop` cuts the stream. Returns the release (the stream ended). */
  hold(attachment: string, drop: () => void): () => void;
  /** The attachments held now, in the order they came. */
  held(): string[];
  dispose(): void;
}

export const createViewLease = (deps: ViewLeaseDeps): ViewLease => {
  const timers = deps.timers ?? realTimers;
  /** Each attachment held and how its stream is cut. */
  const holders = new Map<string, () => void>();
  let timer: unknown = null;

  const schedule = (): void => {
    if (timer !== null || holders.size === 0) return;
    timer = timers.set(tick, LEASE_INTERVAL_MS);
  };

  const stop = (): void => {
    if (timer === null) return;
    timers.clear(timer);
    timer = null;
  };

  const tick = (): void => {
    timer = null;
    if (holders.size === 0) return;
    const listed = [...holders.keys()];
    void deps.lease(listed).then(
      dropped => {
        for (const attachment of dropped ?? []) holders.get(attachment)?.();
      },
      () => undefined,
    );
    schedule();
  };

  return {
    hold(attachment, drop) {
      holders.set(attachment, drop);
      schedule();
      return () => {
        if (holders.get(attachment) !== drop) return;
        holders.delete(attachment);
        if (holders.size === 0) stop();
      };
    },
    held: () => [...holders.keys()],
    dispose() {
      stop();
      holders.clear();
    },
  };
};
