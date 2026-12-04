/**
 * The snapshot without a filter that «which branches hold this commit» (./containing.ts) and comparing branches
 * (./useBranchCompare.ts) need: `git.graph.containing` and `git.graph.compare` refuse a filtered one (a filter may hide a
 * branch's head). While the table's own snapshot has no filter it is that one, with its rows. When the person filtered
 * the table, the same order is opened again without `text`, `author` and `path` — only when one of the two asks for it,
 * at most once for each snapshot the table opens (whichever asks first; the other is given the same), so it is brought
 * up to date with the table. A snapshot filtered with no filter of the person's is a project that is a folder inside its
 * repository: nothing is opened, nothing said. If the one opened is filtered too, the project is such a folder after
 * all, and is not asked about again on this connection.
 */
import { filterNoted } from './filters';
import { createRowStore } from './rowStore';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RowStore } from './rowStore';
import type { GraphQuery } from './useGraph';
import type { ProjectBackend } from '@src/projects/backend';
import type { GraphOpen, GraphRefAt } from '@src/projects/types';

/** The table's snapshot, what the snapshot without a filter is worked out from. */
export interface TableSnapshot {
  backend: ProjectBackend;
  project: string;
  open: GraphOpen & { snapshot: string };
  store: RowStore;
  /** The person's filter it was opened for. */
  query: GraphQuery;
}

/** The snapshot without a filter: none (a folder inside its repository), or its id, labels and current branch. */
export type Unfiltered =
  | { kind: 'hidden' }
  | {
      kind: 'open';
      snapshot: string;
      rows: number;
      refs: readonly GraphRefAt[];
      current: string | null;
      /** The table's own snapshot (its rows are the table's). */
      table: boolean;
    };

const HIDDEN = { kind: 'hidden' } as const;

/** Projects found to be folders inside their repositories, by connection. */
const inside = new WeakMap<ProjectBackend, Set<string>>();
interface Opened {
  promise: Promise<Unfiltered>;
  /** Once it came. */
  answer?: Unfiltered;
}
/** The snapshot without a filter opened for a filtered table's, by the table's store. */
const opened = new WeakMap<RowStore, Opened>();

const ownOf = ({ open }: TableSnapshot): Unfiltered => ({
  kind: 'open',
  snapshot: open.snapshot,
  rows: open.rows,
  refs: open.refs,
  current: open.current ?? null,
  table: true,
});

/** What is known without opening anything; undefined: the person filtered the table and nothing has opened it yet. */
export const knownUnfiltered = (table: TableSnapshot): Unfiltered | undefined => {
  if (!table.open.filtered) return ownOf(table);
  if (!filterNoted(true, table.query) || inside.get(table.backend)?.has(table.project)) return HIDDEN;
  return opened.get(table.store)?.answer;
};

/**
 * The snapshot without a filter for the table's: known, or opened once for its store and given to every feature that
 * asks. `stale`: the id of one that went stale — opened again, unless another feature has already done so.
 */
export const unfilteredOf = (table: TableSnapshot, stale?: string): Promise<Unfiltered> => {
  const { backend, project, open, store } = table;
  const entry = opened.get(store);
  if (stale === undefined) {
    const known = knownUnfiltered(table);
    if (known) return Promise.resolve(known);
    if (entry) return entry.promise;
  } else if (entry && (entry.answer === undefined || (entry.answer.kind === 'open' && entry.answer.snapshot !== stale)))
    return entry.promise;
  const next: Opened = {
    promise: backend.call('git.graph.open', { project, order: open.order }).then((answer): Unfiltered => {
      let made: Unfiltered = HIDDEN;
      if (answer.repository && answer.snapshot != null && !answer.filtered)
        made = {
          kind: 'open',
          snapshot: answer.snapshot,
          rows: answer.rows,
          refs: answer.refs,
          current: answer.current ?? null,
          table: false,
        };
      else if (answer.filtered) inside.set(backend, new Set(inside.get(backend)).add(project));
      next.answer = made;
      return made;
    }),
  };
  opened.set(store, next);
  // A failure is not kept: the next ask opens again.
  next.promise.catch(() => opened.get(store) === next && opened.delete(store));
  return next.promise;
};

export type PlainSnapshot =
  /** No table, or the companion does not compare branches. */
  | { kind: 'none' }
  /** The person filtered the table: not opened until the comparison is shown. */
  | { kind: 'unknown' }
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
const UNKNOWN: PlainSnapshot = { kind: 'unknown' };
const HIDDEN_PLAIN: PlainSnapshot = HIDDEN;

/** The snapshot without a filter, for comparing branches: through `unfilteredOf` while `wanted`, with its own rows. */
export const usePlainSnapshot = ({
  table,
  window,
  enabled,
  wanted,
  reloadTable,
  onError,
}: {
  table: TableSnapshot | undefined;
  /** `welcome.limits.maxGraphWindow`. */
  window: number;
  /** The companion compares branches. */
  enabled: boolean;
  /** The comparison is shown: the snapshot is opened if it has to be. */
  wanted: boolean;
  /** The table's snapshot went stale: the table opens it again. */
  reloadTable(): void;
  onError(error: unknown): void;
}): { plain: PlainSnapshot; reopen(): void } => {
  const open = table?.open ?? null;
  const tableStore = table?.store ?? null;
  const latest = useRef(table);
  latest.current = table;
  // Opened for the person's filter: the table's store it was opened for, and what came.
  const [held, setHeld] = useState<{ of: RowStore; plain: PlainSnapshot } | null>(null);
  const heldRef = useRef(held);
  // A plain snapshot that went stale: its id, until the next one comes.
  const stale = useRef<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const tell = useRef(onError);
  tell.current = onError;
  const keep = useCallback((next: { of: RowStore; plain: PlainSnapshot } | null) => {
    const was = heldRef.current?.plain;
    const store = next?.plain.kind === 'open' ? next.plain.store : null;
    if (was?.kind === 'open' && was.store !== store) was.store.invalidate();
    heldRef.current = next;
    setHeld(next);
  }, []);
  useEffect(
    () => () => {
      const was = heldRef.current?.plain;
      if (was?.kind === 'open') was.store.invalidate();
    },
    [],
  );

  // The table filtered by the person (or not known to be a folder inside its repository yet).
  const filtered = enabled && !!table && table.open.filtered && knownUnfiltered(table)?.kind !== 'hidden';
  // Not filtered any more: what was opened for the filter is forgotten.
  useEffect(() => {
    if (!filtered && heldRef.current) keep(null);
  }, [filtered, keep]);

  useEffect(() => {
    const asked = latest.current;
    if (!filtered || !wanted || !asked || tableStore === null) return;
    if (heldRef.current?.of === tableStore && stale.current === null) return;
    let live = true;
    unfilteredOf(asked, stale.current ?? undefined).then(
      answer => {
        if (!live) return;
        stale.current = null;
        if (answer.kind === 'hidden') return keep({ of: tableStore, plain: HIDDEN_PLAIN });
        const was = heldRef.current?.plain;
        // The same snapshot again (the companion kept it): its rows stay.
        if (was?.kind === 'open' && was.snapshot === answer.snapshot) return keep({ of: tableStore, plain: was });
        const { snapshot } = answer;
        const { backend, project } = asked;
        const isHeld = () => heldRef.current?.plain.kind === 'open' && heldRef.current.plain.store === store;
        const store: RowStore = createRowStore({
          total: answer.rows,
          window,
          fetch: (start, count) => backend.call('git.graph.rows', { project, snapshot, start, count }),
          fetchList: list => backend.call('git.graph.rows', { project, snapshot, list }),
          onStale: () => {
            if (!isHeld()) return;
            stale.current = snapshot;
            setAttempt(n => n + 1);
          },
          onError: error => isHeld() && tell.current(error),
        });
        keep({
          of: tableStore,
          plain: { kind: 'open', snapshot, refs: answer.refs, current: answer.current, store, table: false },
        });
      },
      (error: unknown) => live && tell.current(error),
    );
    return () => {
      live = false;
    };
  }, [filtered, wanted, tableStore, attempt, window, keep]);

  const own = useMemo(
    (): PlainSnapshot | null =>
      open && tableStore && !open.filtered
        ? {
            kind: 'open',
            snapshot: open.snapshot,
            refs: open.refs,
            current: open.current ?? null,
            store: tableStore,
            table: true,
          }
        : null,
    [open, tableStore],
  );
  let plain: PlainSnapshot;
  if (!enabled || !table) plain = NONE;
  else if (own) plain = own;
  else if (!filtered) plain = HIDDEN_PLAIN;
  else plain = held?.of === tableStore ? held.plain : UNKNOWN;

  const ownTable = plain.kind === 'open' && plain.table;
  const heldSnapshot = plain.kind === 'open' && !plain.table ? plain.snapshot : null;
  const reopen = useCallback(() => {
    if (ownTable) return reloadTable();
    stale.current = heldSnapshot;
    setAttempt(n => n + 1);
  }, [ownTable, heldSnapshot, reloadTable]);
  return { plain, reopen };
};
