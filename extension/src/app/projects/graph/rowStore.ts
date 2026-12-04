/**
 * The rows of one snapshot of the graph that the page holds, and the windows it asks the companion for
 * (`git.graph.rows`). The table says which rows it shows (`want`); the store asks for the window around them — the
 * companion adds `MARGIN_ROWS` above and below, which the geometry needs — unless every one of those rows is here
 * already. One call at a time: a `want` while one runs is remembered (the last one wins) and asked once it is answered.
 * At most `PAGE_ROW_CACHE` rows are kept: the ones read longest ago go first, never the rows the table shows now with
 * their margins. Rows far from the view (the other end of a long edge, a parent to choose) come by number (`load`).
 */
import { listBatches } from './listRows';
import { isCompanionError } from '@src/projects/types';
import type { RowSource } from './geometry';
import type { GraphRow } from './types';
import type { GraphRows } from '@src/projects/types';

/**
 * Why a snapshot is gone (`stale-snapshot`'s `data.reason`): the companion does not know it (dropped, restarted,
 * another project's), the history changed since it was opened, or the refs kept changing while it was built.
 */
export type StaleReason = 'unknown' | 'changed' | 'changing';

/** Rows the page keeps of one snapshot. */
export const PAGE_ROW_CACHE = 5000;
/** The largest window asked for at once, unless the companion announces another (`welcome.limits.maxGraphWindow`). */
export const MAX_GRAPH_WINDOW = 200;
/** How long the page waits before it asks again for a window the companion refused as `rate-limited`. */
export const RATE_LIMIT_RETRY_MS = 1000;
/** Rows the companion adds above and below a window. */
export const MARGIN_ROWS = 30;
/** Rows asked for beyond the seen ones, above and below (the table's overscan). */
export const WANT_AROUND_ROWS = 10;

export interface RowStore extends RowSource {
  /** The rows the table shows now (the seen ones). */
  want(first: number, last: number): void;
  /** The snapshot changed: everything is forgotten, nothing more is asked. */
  invalidate(): void;
  /**
   * These rows by number (`git.graph.rows {list}`), the ones not held yet, in as few calls as the limits allow: a commit
   * far from the view (the other end of a long edge, a parent or child to choose). Settles when they came or failed.
   */
  load(rows: readonly number[]): Promise<void>;
  /** Rows came; returns the undo. */
  subscribe(listener: () => void): () => void;
  /** The row of a commit the store holds, by its full sha. */
  rowOf(sha: string): number | undefined;
  /** Calls of `git.graph.rows` sent (for the tests). */
  readonly requests: number;
  /** Rows held now (for the tests). */
  readonly size: number;
}

export interface RowStoreOptions {
  /** Rows of the snapshot. */
  total: number;
  /** One window of `git.graph.rows`. */
  fetch(start: number, count: number): Promise<GraphRows>;
  /** Rows by number (`git.graph.rows {list}`); without it `load` asks nothing. */
  fetchList?(list: number[]): Promise<GraphRows>;
  /** The largest `count` (`welcome.limits.maxGraphWindow`). */
  window?: number;
  /** The snapshot is gone (`stale-snapshot`): the page opens it again. */
  onStale(reason: StaleReason): void;
  /** Any other failure but `cancelled` and `rate-limited`. */
  onError(error: unknown): void;
  /** The rows kept (tests make it small). */
  cache?: number;
}

/** The window for the seen rows: `WANT_AROUND_ROWS` above them, as many as fit below (`window` at most). */
export const windowFor = (first: number, last: number, window: number): { start: number; count: number } => ({
  start: Math.max(0, first - WANT_AROUND_ROWS),
  count: Math.min(window, last - first + 1 + 2 * WANT_AROUND_ROWS),
});

export const createRowStore = ({
  total,
  fetch,
  fetchList,
  window = MAX_GRAPH_WINDOW,
  onStale,
  onError,
  cache = PAGE_ROW_CACHE,
}: RowStoreOptions): RowStore => {
  // Kept in the order they were last read: a row read again moves to the end, the first ones go first.
  const rows = new Map<number, GraphRow>();
  const bySha = new Map<string, number>();
  const listeners = new Set<() => void>();
  let wanted: { start: number; count: number } | null = null;
  let busy = false;
  let alive = true;
  // A stale snapshot asks nothing more; its rows stay shown until the next snapshot replaces the store.
  let stopped = false;
  let requests = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  // Rows asked for by number and not answered yet, with the calls that bring them: asked once, awaited by every asker.
  const listed = new Map<number, Promise<void>>();

  /** The rows a window needs: itself with the margins, within the snapshot. */
  const needed = (w: { start: number; count: number }) => ({
    from: Math.max(0, w.start - MARGIN_ROWS),
    to: Math.min(total, w.start + w.count + MARGIN_ROWS),
  });

  /** The first row of the window's need that is not here, or -1. */
  const firstMissing = (w: { start: number; count: number }): number => {
    const { from, to } = needed(w);
    for (let r = from; r < to; r++) if (!rows.has(r)) return r;
    return -1;
  };

  const keep = (row: GraphRow): void => {
    const was = rows.get(row.row);
    if (was) bySha.delete(was.sha);
    rows.delete(row.row);
    rows.set(row.row, row);
    bySha.set(row.sha, row.row);
  };

  /** Over the limit: the rows read longest ago go, never the ones the table needs now. */
  const trim = (): void => {
    if (rows.size <= cache) return;
    const guard = wanted ? needed(wanted) : { from: 0, to: 0 };
    for (const [row, value] of rows) {
      if (rows.size <= cache) break;
      if (row >= guard.from && row < guard.to) continue;
      rows.delete(row);
      bySha.delete(value.sha);
    }
  };

  const tell = (): void => {
    for (const listener of [...listeners]) listener();
  };

  /** Asks for what the wanted window still lacks, unless a call runs. */
  const next = (): void => {
    if (!alive || stopped || busy || !wanted || total === 0) return;
    const missing = firstMissing(wanted);
    if (missing < 0) return;
    const { start, count } = wanted;
    // Missing above the window: start where its margin reaches it; inside or below: from where the rows end.
    const from = missing < start ? Math.min(start, missing + MARGIN_ROWS) : Math.max(start, missing - MARGIN_ROWS);
    const at = Math.min(from, total - 1);
    send(at, Math.max(1, Math.min(window, start + count - at, total - at)));
  };

  const send = (start: number, count: number): void => {
    busy = true;
    requests += 1;
    fetch(start, count).then(
      answer => {
        if (!alive) return;
        busy = false;
        for (const row of answer.rows) if (row.row >= 0 && row.row < total) keep(row);
        trim();
        next();
        tell();
      },
      (error: unknown) => {
        if (!alive) return;
        if (isCompanionError(error, 'rate-limited')) {
          // The same window again after a pause; meanwhile a new want is only remembered.
          timer = setTimeout(() => {
            timer = null;
            if (alive) send(start, count);
          }, RATE_LIMIT_RETRY_MS);
          return;
        }
        busy = false;
        if (isCompanionError(error, 'cancelled')) return;
        if (isCompanionError(error, 'stale-snapshot')) {
          stopped = true;
          const reason = error.data?.reason;
          onStale(reason === 'changed' || reason === 'changing' ? reason : 'unknown');
        } else onError(error);
      },
    );
  };

  /** The calls of one `list`: what an answer did not serve is asked by the next; `rate-limited` waits and asks again. */
  const fetchRows = async (list: number[]): Promise<void> => {
    let rest = list;
    while (rest.length && alive && !stopped && fetchList) {
      requests += 1;
      let answer: GraphRows;
      try {
        answer = await fetchList(rest);
      } catch (error) {
        if (!alive) return;
        if (isCompanionError(error, 'rate-limited')) {
          await new Promise(next => setTimeout(next, RATE_LIMIT_RETRY_MS));
          continue;
        }
        if (isCompanionError(error, 'stale-snapshot')) {
          stopped = true;
          const reason = error.data?.reason;
          onStale(reason === 'changed' || reason === 'changing' ? reason : 'unknown');
        } else if (!isCompanionError(error, 'cancelled')) onError(error);
        return;
      }
      if (!alive) return;
      for (const row of answer.rows) if (row.row >= 0 && row.row < total) keep(row);
      trim();
      tell();
      if (answer.served < 1) return;
      rest = rest.slice(answer.served);
    }
  };

  return {
    total,
    async load(list) {
      if (!alive || stopped || !fetchList) return;
      const missing = list.filter(r => Number.isInteger(r) && r >= 0 && r < total && !rows.has(r));
      const waiting = new Set(missing.flatMap(r => listed.get(r) ?? []));
      const asked = missing.filter(r => !listed.has(r));
      if (asked.length) {
        const done = (async () => {
          for (const batch of listBatches(asked, window)) await fetchRows(batch);
        })().finally(() => {
          for (const r of asked) listed.delete(r);
        });
        for (const r of asked) listed.set(r, done);
        waiting.add(done);
      }
      await Promise.all(waiting);
    },
    get(row) {
      const found = rows.get(row);
      if (found) {
        rows.delete(row);
        rows.set(row, found);
      }
      return found;
    },
    want(first, last) {
      if (!alive || total === 0) return;
      const top = Math.max(0, Math.min(first, total - 1));
      const bottom = Math.max(top, Math.min(last, total - 1));
      wanted = windowFor(top, bottom, window);
      next();
    },
    invalidate() {
      alive = false;
      if (timer) clearTimeout(timer);
      timer = null;
      rows.clear();
      bySha.clear();
      listeners.clear();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    rowOf: sha => bySha.get(sha),
    get requests() {
      return requests;
    },
    get size() {
      return rows.size;
    },
  };
};
