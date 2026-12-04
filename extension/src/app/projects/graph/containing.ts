/**
 * Which branches hold the chosen commit (`git.graph.containing`) — «was this merged into main?» — for its details.
 * Asked `DETAIL_PAUSE_MS` after the choice settles (the keys running down the table ask once, for the last row), and
 * again for each new snapshot of the table (a refresh). The companion counts it, on a snapshot without filters: the
 * table's own when it has none, the row known; otherwise one opened with the table's order alone (once per snapshot of
 * the table), the commit's row found in it. A project inside its repository has no such snapshot (`filtered` still):
 * nothing is said. A snapshot gone (`stale-snapshot`) is opened again and asked once more; an answer for a commit no
 * longer chosen is dropped.
 */
import { errorLine } from '../errors';
import { isCompanionError } from '@src/projects/types';
import { useEffect, useRef, useState } from 'react';
import type { TablePlace } from './refresh';
import type { RowStore } from './rowStore';
import type { ProjectBackend } from '@src/projects/backend';
import type { GraphBranch, GraphOpen } from '@src/projects/types';

/** After the choice settles this long, the companion is asked. */
export const DETAIL_PAUSE_MS = 150;

/** What the table shows: the snapshot to start from. */
export interface ContainingSource {
  backend: ProjectBackend;
  project: string;
  open: GraphOpen & { snapshot: string };
  store: RowStore;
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

interface Plain {
  snapshot: string;
  current: string | null;
  /** The table's own snapshot: its rows are known. */
  own: boolean;
}

/** The snapshot without filters opened for a filtered table's, by its store: once, then kept while it is shown. */
const opened = new WeakMap<RowStore, Promise<Plain | null>>();

const plainOf = (source: ContainingSource, again: boolean): Promise<Plain | null> => {
  const { open, store } = source;
  if (!open.filtered && !again)
    return Promise.resolve({ snapshot: open.snapshot, current: open.current ?? null, own: true });
  let plain = again ? undefined : opened.get(store);
  if (!plain) {
    plain = source.backend
      .call('git.graph.open', { project: source.project, order: open.order })
      .then(answer =>
        !answer.repository || answer.snapshot == null || answer.filtered
          ? null
          : { snapshot: answer.snapshot, current: answer.current ?? null, own: false },
      );
    opened.set(store, plain);
    // A failure is not kept: the next choice asks again.
    plain.catch(() => opened.get(store) === plain && opened.delete(store));
  }
  return plain;
};

/** The commit's row in the table's own snapshot when the page knows it: a row that came, or the one a refresh found. */
const knownRow = (source: ContainingSource, sha: string): number | undefined => {
  const row = source.store.rowOf(sha);
  if (row !== undefined) return row;
  const found = source.place.selectedAt.get(source.store);
  return found?.sha === sha ? found.row : undefined;
};

/** Asks which branches hold `sha`: a snapshot without filters, the row, the branches; a stale snapshot once again. */
export const askContaining = async (source: ContainingSource, sha: string): Promise<InBranches> => {
  const { backend, project } = source;
  for (let again = false; ; again = true) {
    const plain = await plainOf(source, again);
    if (!plain) return { kind: 'hidden' };
    try {
      const row =
        (plain.own ? knownRow(source, sha) : undefined) ??
        (await backend.call('git.graph.find', { project, snapshot: plain.snapshot, sha })).row ??
        null;
      if (row === null) return { kind: 'branches', branches: [], total: 0, current: plain.current };
      const { branches, total } = await backend.call('git.graph.containing', {
        project,
        snapshot: plain.snapshot,
        row,
      });
      return { kind: 'branches', branches, total, current: plain.current };
    } catch (error) {
      if (again || !isCompanionError(error, 'stale-snapshot')) throw error;
    }
  }
};

/**
 * Which branches hold the commit `sha`, for its details: asked `pause` after the details are shown (the choice
 * settled), again for each new snapshot of the table; the last answer stays shown while the next is asked.
 */
export const useInBranches = (
  source: ContainingSource | undefined,
  sha: string,
  pause = DETAIL_PAUSE_MS,
): InBranches => {
  const [state, setState] = useState<InBranches>({ kind: 'idle' });
  const latest = useRef(source);
  latest.current = source;
  const snapshot = source?.open.snapshot ?? null;
  useEffect(() => {
    if (snapshot === null) return;
    let live = true;
    const timer = setTimeout(() => {
      const asked = latest.current;
      if (!asked) return;
      askContaining(asked, sha).then(
        answer => live && setState(answer),
        (error: unknown) => live && setState({ kind: 'failed', text: errorLine(error, 'read', asked.project) }),
      );
    }, pause);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [snapshot, sha, pause]);
  if (snapshot === null && state.kind === 'idle') return state;
  return state.kind === 'idle' ? { kind: 'loading' } : state;
};
