/**
 * Which branches hold the chosen commit (`git.graph.containing`) — «was this merged into main?» — for its details.
 * Asked `DETAIL_PAUSE_MS` after the choice settles (the keys running down the table ask once, for the last row), and
 * again for each new snapshot of the table (a refresh). The companion counts it, on a snapshot without filters
 * (./usePlainSnapshot.ts, shared with comparing branches): the table's own when it has none, the row known; otherwise
 * the one opened with the table's order alone (once per snapshot of the table), the commit's row found in it. A project
 * inside its repository has no such snapshot (`filtered` still): nothing is said. A snapshot gone (`stale-snapshot`) is
 * opened again and asked once more; an answer for a commit no longer chosen is dropped.
 */
import { unfilteredOf } from './usePlainSnapshot';
import { errorLine } from '../errors';
import { isCompanionError } from '@src/projects/types';
import { useEffect, useRef, useState } from 'react';
import type { TablePlace } from './refresh';
import type { TableSnapshot } from './usePlainSnapshot';
import type { GraphBranch } from '@src/projects/types';

/** After the choice settles this long, the companion is asked. */
export const DETAIL_PAUSE_MS = 150;

/** What the table shows: the snapshot to start from. */
export interface ContainingSource extends TableSnapshot {
  place: TablePlace;
}

export type InBranches =
  /** Not asked yet, or nothing to ask (no table, an older companion). */
  | { kind: 'idle' }
  | { kind: 'loading' }
  /** No snapshot without filters (a project inside its repository): nothing is said. */
  | { kind: 'hidden' }
  /** `current`: the current branch's name, said in bold. */
  | { kind: 'branches'; branches: GraphBranch[]; total: number; current: string | null }
  | { kind: 'failed'; text: string };

/** The commit's row in the table's own snapshot when the page knows it: a row that came, or the one a refresh found. */
const knownRow = (source: ContainingSource, sha: string): number | null | undefined => {
  const row = source.store.rowOf(sha);
  if (row !== undefined) return row;
  const found = source.place.selectedAt.get(source.store);
  return found?.sha === sha ? found.row : undefined;
};

/**
 * Asks which branches hold `sha`: a snapshot without filters, the row, the branches; a stale snapshot once again.
 * `known`: its row in the table's own snapshot, when the page knew it before (its store may be forgotten since); null:
 * known not to be in it.
 */
export const askContaining = async (
  source: ContainingSource,
  sha: string,
  known?: number | null,
): Promise<InBranches> => {
  const { backend, project } = source;
  // The snapshot that went stale: opened again, once.
  let stale: string | undefined;
  for (;;) {
    const plain = await unfilteredOf(source, stale);
    if (plain.kind === 'hidden') return { kind: 'hidden' };
    try {
      // In the table's own snapshot the page may know the row already, or that the commit is not in it (null).
      const at = plain.table ? (known !== undefined ? known : knownRow(source, sha)) : undefined;
      const row =
        at !== undefined
          ? at
          : ((await backend.call('git.graph.find', { project, snapshot: plain.snapshot, sha })).row ?? null);
      if (row === null) return { kind: 'branches', branches: [], total: 0, current: plain.current };
      const { branches, total } = await backend.call('git.graph.containing', {
        project,
        snapshot: plain.snapshot,
        row,
      });
      return { kind: 'branches', branches, total, current: plain.current };
    } catch (error) {
      if (stale !== undefined || !isCompanionError(error, 'stale-snapshot')) throw error;
      stale = plain.snapshot;
    }
  }
};

/**
 * Which branches hold the commit `sha`, for its details: asked `pause` after the details are shown (the choice
 * settled), again for each new snapshot of the table of the same filter (a refresh, another order) — not for another
 * filter's, whose history without a filter is the same (asked from the table the round began on, even when the pause
 * ends after the filter's snapshot came); the last answer stays shown while the next is asked.
 */
export const useInBranches = (
  source: ContainingSource | undefined,
  sha: string,
  pause = DETAIL_PAUSE_MS,
): InBranches => {
  const [state, setState] = useState<InBranches>({ kind: 'idle' });
  const snapshot = source?.open.snapshot ?? null;
  const query = source ? JSON.stringify([source.query.text, source.query.author, source.query.path]) : null;
  // Counts the snapshots that may answer otherwise — each new one of the same filter — and keeps the table it began on,
  // with the commit's row there if known then.
  const round = useRef({ snapshot, query, n: 0, source, row: source && knownRow(source, sha) });
  if (round.current.snapshot !== snapshot) {
    const { query: before, n, snapshot: was } = round.current;
    const again = before === query;
    const begins = again || was === null;
    round.current = {
      snapshot,
      query,
      n: again ? n + 1 : n,
      source: begins ? source : round.current.source,
      row: begins ? source && knownRow(source, sha) : round.current.row,
    };
  }
  const asks = round.current.n;
  const shown = snapshot !== null;
  useEffect(() => {
    if (!shown) return;
    let live = true;
    const timer = setTimeout(() => {
      const { source: asked, row } = round.current;
      if (!asked) return;
      askContaining(asked, sha, row).then(
        answer => live && setState(answer),
        (error: unknown) => live && setState({ kind: 'failed', text: errorLine(error, 'read', asked.project) }),
      );
    }, pause);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [shown, asks, sha, pause]);
  if (snapshot === null && state.kind === 'idle') return state;
  return state.kind === 'idle' ? { kind: 'loading' } : state;
};
