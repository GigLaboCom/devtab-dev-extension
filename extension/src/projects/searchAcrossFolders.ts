/**
 * Find in files across a project's folders (project-folders-tree §4.5), without React: the companion runs one search
 * at a time on a connection (companion.md §4.8), so the folders are searched one after another — the current folder
 * first, then the others in the project's order, collapsed roots too ("all" is all) — each with the same switches, its
 * parts streamed as they come; the next folder starts when the one before has ended. «Only {folder}» searches that one.
 * A new query or «Stop» aborts the signal: the folder searching is cancelled and the queue ends. A folder the companion
 * asks to wait for (`rate-limited`) is asked again after `retryAfterMs`, a few times; a folder that fails is said and
 * the queue goes on. Each folder has the companion's own limits; no limit is put over them.
 */
import { isCompanionError } from './types';
import type { SearchDone, SearchHit } from './types';

/** The order the folders are searched in: `only` alone, else the current one first, then the others in order. */
export const searchOrder = (
  folders: readonly string[],
  current: string | undefined,
  only: string | null = null,
): string[] => {
  if (only !== null) return folders.includes(only) ? [only] : [];
  return current !== undefined && folders.includes(current)
    ? [current, ...folders.filter(f => f !== current)]
    : [...folders];
};

/** What the queue tells as it goes. */
export type FolderSearchEvent =
  /** A folder's search starts: `index` (1-based) of `count`. */
  | { kind: 'folder'; folder: string; index: number; count: number }
  /** A file found in it. */
  | { kind: 'hit'; folder: string; hit: SearchHit }
  /** Its search ended. */
  | { kind: 'done'; folder: string; done: SearchDone }
  /** Its search failed (not cancelled): said, and the queue goes on. */
  | { kind: 'failed'; folder: string; message: string };

/** How the queue ended: every folder searched, aborted by the page, or cancelled by the companion (another search). */
export type FolderSearchEnd = 'done' | 'aborted' | 'stopped';

export interface FolderSearchDeps {
  /** The folders in the order they are searched (`searchOrder`). */
  folders: readonly string[];
  /** One folder's search (`search.start` with its id), its parts to `onHit`; rejects as the companion refuses. */
  search(folder: string, signal: AbortSignal, onHit: (hit: SearchHit) => void): Promise<SearchDone>;
  onEvent(event: FolderSearchEvent): void;
  signal: AbortSignal;
  /** Waits (a companion that asks to wait); the default is a timer. */
  wait?: (ms: number) => Promise<void>;
  /** How often a folder is asked again after `rate-limited`; default 3. */
  retries?: number;
}

const timer = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

/** How long the companion asked to wait, within reason (none said: a second). */
const waitOf = (error: unknown): number => {
  const asked = isCompanionError(error) ? error.data?.retryAfterMs : undefined;
  return typeof asked === 'number' && Number.isFinite(asked) && asked >= 0 ? Math.min(asked, 10_000) : 1000;
};

export const searchAcrossFolders = async ({
  folders,
  search,
  onEvent,
  signal,
  wait = timer,
  retries = 3,
}: FolderSearchDeps): Promise<FolderSearchEnd> => {
  for (const [at, folder] of folders.entries()) {
    if (signal.aborted) return 'aborted';
    onEvent({ kind: 'folder', folder, index: at + 1, count: folders.length });
    for (let attempt = 0; ; attempt++) {
      try {
        const done = await search(folder, signal, hit => {
          if (!signal.aborted) onEvent({ kind: 'hit', folder, hit });
        });
        if (signal.aborted) return 'aborted';
        onEvent({ kind: 'done', folder, done });
        break;
      } catch (error) {
        if (signal.aborted) return 'aborted';
        // The companion cancelled it for another search on the connection (another tab's): the queue stops here.
        if (isCompanionError(error, 'cancelled')) return 'stopped';
        if (isCompanionError(error, 'rate-limited') && attempt < retries) {
          await wait(waitOf(error));
          continue;
        }
        onEvent({ kind: 'failed', folder, message: error instanceof Error ? error.message : String(error) });
        break;
      }
    }
  }
  return signal.aborted ? 'aborted' : 'done';
};
