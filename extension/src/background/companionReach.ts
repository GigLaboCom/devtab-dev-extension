/**
 * The service worker's word on whether the companion is within reach (projects-offline-hide, D105;
 * src/projects/companionReach.ts): it follows the extension's one connection (./companion/hub.ts) by the shared rule —
 * connected, lost (settled without it, or `reconnecting` past the pause), or not known yet — and writes what it decided
 * to chrome.storage.session (`companion.reach`) with the folders of the companion's full list while it has one, read
 * again at each state the connection settles in (a new list after `projects.changed` among). The toolbar menu reads
 * the record when it opens, so it shows the same projects as the Projects page without asking first.
 *
 * Nothing is written before the first settled state: a worker started again keeps the word of the one before until it
 * knows. A list that does not come never holds back a later word (lost after it, say). No DOM.
 */
import { realTimers } from '@src/projects/companion/timers';
import {
  COMPANION_REACH_KEY,
  LOST,
  companionReachStored,
  companionReachTracker,
  fullListNow,
} from '@src/projects/companionReach';
import type { Timers } from '@src/projects/companion/timers';
import type { CompanionReach } from '@src/projects/companionReach';
import type { CompanionConnection } from '@src/projects/connection';

export interface CompanionReachDeps {
  connection: Pick<CompanionConnection, 'status' | 'onStatus' | 'client'>;
  /** chrome.storage.session; absent — nothing is written. */
  session?: Pick<chrome.storage.StorageArea, 'set'>;
  timers?: Timers;
  graceMs?: number;
  /** Fixed phrases only. */
  warn?: (what: string) => void;
}

export interface CompanionReachWriter {
  /** What was decided last; null — nothing yet. */
  now(): CompanionReach | null;
  /** Resolves once the word for the state now is written (its list read first, when there is one to read). */
  written(): Promise<void>;
  dispose(): void;
}

const folderIdsOf = (answer: unknown): string[] | null =>
  Array.isArray(answer)
    ? answer.flatMap(row =>
        typeof row === 'object' && row !== null && typeof (row as { id?: unknown }).id === 'string'
          ? [(row as { id: string }).id]
          : [],
      )
    : null;

export const startCompanionReach = (deps: CompanionReachDeps): CompanionReachWriter => {
  const { connection } = deps;
  let decided: CompanionReach | null = null;
  // Each word in its turn; a newer decision makes a list still on its way worthless.
  let turn = 0;
  let chain: Promise<void> = Promise.resolve();
  let reading: Promise<void> = Promise.resolve();
  let disposed = false;

  let stored = '';
  const write = (reach: CompanionReach): void => {
    decided = reach;
    const record = companionReachStored(reach);
    const text = JSON.stringify(record);
    if (text === stored || !deps.session) return;
    stored = text;
    chain = chain
      .then(() => deps.session?.set({ [COMPANION_REACH_KEY]: record }))
      .catch(() => deps.warn?.('write whether the companion is connected'));
  };

  const readList = (mine: number): Promise<void> =>
    (async () => {
      try {
        const client = await connection.client();
        const folders = folderIdsOf(await client.call('projects.list', {}));
        if (mine === turn && !disposed && folders) write({ connected: true, folders });
      } catch {
        // No list now: the word stays connected without one (written when the state settled).
      }
    })();

  const tracker = companionReachTracker({
    timers: deps.timers ?? realTimers,
    ...(deps.graceMs !== undefined && { graceMs: deps.graceMs }),
    onChange: connected => {
      turn++;
      if (!connected) write(LOST);
    },
  });

  const heard = (): void => {
    const status = connection.status();
    tracker.feed(status);
    if (tracker.now() !== true || status.connecting || status.state === 'reconnecting') return;
    const mine = ++turn;
    if (fullListNow(status)) {
      // Connected without its list yet: the word says so first, the folders come with the list.
      if (decided?.connected !== true) write({ connected: true, folders: null });
      reading = readList(mine);
    } else write({ connected: true, folders: null });
  };

  const undo = connection.onStatus(heard);
  heard();
  return {
    now: () => decided,
    written: async () => {
      await reading;
      await chain;
    },
    dispose() {
      disposed = true;
      undo();
      tracker.dispose();
    },
  };
};
