/**
 * The snapshot without a filter that comparing branches needs (`git.graph.compare` refuses a filtered one: a filter
 * may hide a branch's head). While the table's own snapshot has no filter it is that one, with its rows. When the table
 * is filtered the same order is opened again without `text`, `author` and `path` — once for each snapshot the table
 * opens, so it is brought up to date with the table — with a store of its own. If that one is filtered too (the project
 * is a folder inside its repository), branches are not compared at all.
 */
import { createRowStore } from './rowStore';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RowStore } from './rowStore';
import type { GraphState } from './useGraph';
import type { ProjectBackend } from '@src/projects/backend';
import type { GraphOrder, GraphRefAt } from '@src/projects/types';

export type PlainSnapshot =
  /** Not known yet, or no table. */
  | { kind: 'none' }
  /** Filtered even without a filter: the project is a folder inside its repository. */
  | { kind: 'hidden' }
  | {
      kind: 'open';
      snapshot: string;
      refs: readonly GraphRefAt[];
      current: string | null;
      store: RowStore;
      /** The table's own snapshot (its rows are the table's). */
      table: boolean;
    };

const NONE: PlainSnapshot = { kind: 'none' };
const HIDDEN: PlainSnapshot = { kind: 'hidden' };

export const usePlainSnapshot = ({
  backend,
  project,
  state,
  order,
  window,
  enabled,
  reloadTable,
  onError,
}: {
  backend: ProjectBackend;
  project: string;
  /** The table's graph. */
  state: GraphState;
  order: GraphOrder;
  /** `welcome.limits.maxGraphWindow`. */
  window: number;
  /** The companion compares branches. */
  enabled: boolean;
  /** The table's snapshot went stale: the table opens it again. */
  reloadTable(): void;
  onError(error: unknown): void;
}): { plain: PlainSnapshot; reopen(): void } => {
  const open = state.kind === 'open' ? state.open : null;
  const tableStore = state.kind === 'open' ? state.store : null;
  const own = enabled && open !== null && open.filtered;
  const tableSnapshot = open?.snapshot ?? null;
  const [opened, setOpened] = useState<PlainSnapshot>(NONE);
  const [attempt, setAttempt] = useState(0);
  // The store of the plain snapshot shown: forgotten once the next one comes, or when it is not needed any more.
  const kept = useRef<{ snapshot: string; store: RowStore } | null>(null);
  const tell = useRef(onError);
  tell.current = onError;
  const adopt = useCallback((next: PlainSnapshot) => {
    const store = next.kind === 'open' ? next.store : null;
    if (kept.current && kept.current.store !== store) kept.current.store.invalidate();
    kept.current = next.kind === 'open' ? { snapshot: next.snapshot, store: next.store } : null;
    setOpened(next);
  }, []);
  useEffect(() => () => kept.current?.store.invalidate(), []);

  useEffect(() => {
    if (!own) {
      adopt(NONE);
      return;
    }
    let live = true;
    backend.call('git.graph.open', { project, order }).then(
      answer => {
        if (!live) return;
        if (!answer.repository || answer.snapshot == null) return adopt(NONE);
        if (answer.filtered) return adopt(HIDDEN);
        const snapshot = answer.snapshot;
        // The same snapshot again (the companion kept it): its rows stay.
        if (answer.reused && kept.current?.snapshot === snapshot) return;
        const store = createRowStore({
          total: answer.rows,
          window,
          fetch: (start, count) => backend.call('git.graph.rows', { project, snapshot, start, count }),
          fetchList: list => backend.call('git.graph.rows', { project, snapshot, list }),
          onStale: () => live && setAttempt(n => n + 1),
          onError: error => live && tell.current(error),
        });
        adopt({ kind: 'open', snapshot, refs: answer.refs, current: answer.current ?? null, store, table: false });
      },
      (error: unknown) => live && tell.current(error),
    );
    return () => {
      live = false;
    };
  }, [own, backend, project, order, window, tableSnapshot, attempt, adopt]);

  const plain = useMemo((): PlainSnapshot => {
    if (!enabled || !open || !tableStore) return NONE;
    if (!open.filtered)
      return {
        kind: 'open',
        snapshot: open.snapshot,
        refs: open.refs,
        current: open.current ?? null,
        store: tableStore,
        table: true,
      };
    return opened;
  }, [enabled, open, tableStore, opened]);

  const table = plain.kind === 'open' && plain.table;
  const reopen = useCallback(() => (table ? reloadTable() : setAttempt(n => n + 1)), [table, reloadTable]);
  return { plain, reopen };
};
