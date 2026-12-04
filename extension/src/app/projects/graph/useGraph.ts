/**
 * The Git log's graph for one question (the project, the scope's path, the filters): the snapshot the companion opens
 * (`git.graph.open`), the store of its rows (./rowStore.ts) and what goes wrong. The snapshot is brought up to date
 * (./refresh.ts) after `git.changed`, when HEAD moves or the connection comes back, keeping the place and the choice. A
 * snapshot the companion dropped or that the history outran (`stale-snapshot`) is refreshed so too, silently; if the
 * new one goes stale within `STALE_AGAIN_MS`, or the refs kept changing while it was built, the view says so and offers
 * «Reload». Another order of the rows (./order.ts) opens the same question again in it, the table kept until it comes;
 * another filter or scope (./filters.ts) opens its question so too.
 */
import { filterFieldOf } from './filters';
import { byLaneGeometryWith, longEdgeRowsOf } from './geometry';
import { DEFAULT_ORDER, placeSwitched } from './order';
import { createRefresher, createTablePlace, placeAfter, placeBefore, useRefreshCauses } from './refresh';
import { MAX_GRAPH_WINDOW, createRowStore } from './rowStore';
import { branchPieceHighlight } from './segment';
import { errorLine } from '../errors';
import { isCompanionError } from '@src/projects/types';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FieldError } from './filters';
import type { GraphGeometry } from './geometry';
import type { Refresher, TablePlace } from './refresh';
import type { RowStore } from './rowStore';
import type { GraphHighlight } from './segment';
import type { ProjectBackend } from '@src/projects/backend';
import type { GraphLimits, GraphOpen, GraphOrder } from '@src/projects/types';

/** A second `stale-snapshot` within this long of the silent refresh is said, with «Reload». */
export const STALE_AGAIN_MS = 10_000;

export interface GraphQuery {
  text: string;
  author: string;
  /** The scope's path; null: the whole project. */
  path: string | null;
}

export type GraphState =
  | { kind: 'loading' }
  | { kind: 'not-repository' }
  /** `query`: the filter it was opened for (the next one's may be opening). */
  | { kind: 'open'; open: GraphOpen & { snapshot: string }; store: RowStore; query: GraphQuery };

export interface Graph {
  state: GraphState;
  /** The page's words for a failure, or null. */
  failed: string | null;
  /** The history changed while it was shown (twice), or kept changing: said, with «Reload». */
  stale: boolean;
  reload(): void;
  geometry: GraphGeometry;
  /** An edge this many rows long or more is long (`welcome.limits.graphLongEdgeRows`, or the default). */
  longEdgeRows: number;
  /** What the pointer over the graph lights up (a seam; the piece of a branch by default). */
  highlight: GraphHighlight;
  /** The row of a commit in the snapshot shown (`git.graph.find`); null: not in it. */
  find(sha: string): Promise<number | null>;
  /** Where the table is: it writes it; a refresh reads it and says where the next snapshot's table starts. */
  place: TablePlace;
  /** The order of the rows asked for (the view's, until the page closes); `ordering`: its snapshot is opening. */
  order: GraphOrder;
  ordering: boolean;
  setOrder(order: GraphOrder): void;
  /** Another filter's or scope's snapshot is opening: the table shown is the one before. */
  filtering: boolean;
  /** The companion did not take a filter: said at its field; the table stays. */
  fieldError: FieldError | null;
}

export const useGraph = ({
  backend,
  project,
  query,
  generation,
  enabled,
  limits,
  gitVersion,
  head,
  selected,
  onSelectedGone,
  onSelectedHidden,
}: {
  backend: ProjectBackend;
  project: string;
  query: GraphQuery;
  generation: number;
  /** The companion offers the methods and the scope names something: otherwise nothing is asked. */
  enabled: boolean;
  limits: GraphLimits | undefined;
  /** Bumped by every `git.changed`: the graph is brought up to date after a pause. */
  gitVersion: number;
  /** HEAD's sha (`git.status`): when it moves, the graph is brought up to date at once. */
  head: string | null;
  /** The chosen commit: still chosen in a new snapshot that has it. */
  selected: string | null;
  /** A new snapshot has not the chosen commit. */
  onSelectedGone(): void;
  /** Another filter's or scope's snapshot has not the chosen commit. */
  onSelectedHidden(): void;
}): Graph => {
  // What was opened, for which question: another project's question shows «Loading…» until its own answer comes.
  const [held, setHeld] = useState<{ asked: string; project: string; state: GraphState }>({
    asked: '',
    project: '',
    state: { kind: 'loading' },
  });
  const [failed, setFailed] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<FieldError | null>(null);
  const [stale, setStale] = useState(false);
  const reopenedAt = useRef<number | null>(null);
  // The store shown: replaced (and forgotten) only when the next state comes, so a reopening does not blank the table.
  const shown = useRef<RowStore | null>(null);
  const adopt = useCallback((asked: string, of: string, next: GraphState) => {
    const was = shown.current;
    shown.current = next.kind === 'open' ? next.store : null;
    if (was && was !== shown.current) was.invalidate();
    setHeld({ asked, project: of, state: next });
  }, []);
  useEffect(() => () => shown.current?.invalidate(), []);
  const [place] = useState(createTablePlace);
  const [order, setOrder] = useState<GraphOrder>(DEFAULT_ORDER);
  const [ordering, setOrdering] = useState(false);
  // What the last opening was for: the same question in another order is a switch, another of the project a refilter.
  const lastAsked = useRef<{ question: string; project: string; order: GraphOrder } | null>(null);
  const chosen = useRef({ selected, onSelectedGone, onSelectedHidden });
  chosen.current = { selected, onSelectedGone, onSelectedHidden };
  const refresher = useRef<Refresher | null>(null);
  const window = limits?.maxGraphWindow ?? MAX_GRAPH_WINDOW;
  const longEdges = longEdgeRowsOf(limits);
  const geometry = useMemo(() => byLaneGeometryWith(longEdges), [longEdges]);
  const { text, author, path } = query;

  /** A snapshot went stale: refreshed silently; again within the pause, said. */
  const wentStale = useCallback(() => {
    const now = Date.now();
    if (reopenedAt.current !== null && now - reopenedAt.current <= STALE_AGAIN_MS) {
      setStale(true);
      return;
    }
    reopenedAt.current = now;
    refresher.current?.now();
  }, []);

  // A new question starts afresh: the silent reopening is its own again.
  const asked = JSON.stringify([project, text, author, path]);
  const askedBefore = useRef(asked);
  useEffect(() => {
    if (askedBefore.current === asked) return;
    askedBefore.current = asked;
    reopenedAt.current = null;
    setStale(false);
    setFieldError(null);
  }, [asked]);
  // Another filter or scope of the same project: the table shown stays until the new question's snapshot comes.
  const kept = held.asked !== asked && held.project === project && held.state.kind === 'open';
  const state: GraphState = held.asked === asked || kept ? held.state : { kind: 'loading' };

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    const question = JSON.stringify([project, text, author, path]);
    const params = {
      project,
      order,
      ...(text && { text }),
      ...(author && { author }),
      ...(path !== null && { path }),
    };
    // The same question in another order: the table shown stays until the new order's snapshot comes (./order.ts).
    const before = lastAsked.current;
    lastAsked.current = { question, project, order };
    let switching = before !== null && before.question === question && before.order !== order;
    // Another filter or scope: the chosen commit is placed in its snapshot as in a switch, and let go quietly.
    let refiltering = before !== null && before.project === project && before.question !== question;
    setOrdering(switching);
    // The snapshot this question shows: the next one starts from its place.
    let current: { snapshot: string; store: RowStore } | null = null;
    const open = async (switched: 'order' | 'filter' | null): Promise<void> => {
      const was = !switched && current && placeBefore(place, current.store, chosen.current.selected);
      const choice = chosen.current.selected;
      setFailed(null);
      let opened: GraphOpen;
      try {
        opened = await backend.call('git.graph.open', params);
      } catch (error) {
        if (!live) return;
        const field = filterFieldOf(error);
        if (field) setFieldError({ field, line: errorLine(error, 'read', project) });
        else if (isCompanionError(error, 'stale-snapshot') && error.data?.reason === 'changing') setStale(true);
        else setFailed(errorLine(error, 'read', project));
        return;
      }
      if (!live) return;
      setStale(false);
      setFieldError(null);
      if (!opened.repository || opened.snapshot == null) {
        current = null;
        return adopt(question, project, { kind: 'not-repository' });
      }
      // The same question with the same refs: the same snapshot — its rows and the place stay.
      if (current && opened.reused && opened.snapshot === current.snapshot) return;
      const snapshot = opened.snapshot;
      const store = createRowStore({
        total: opened.rows,
        window,
        fetch: (start, count) => backend.call('git.graph.rows', { project, snapshot, start, count }),
        fetchList: list => backend.call('git.graph.rows', { project, snapshot, list }),
        onStale: () => live && wentStale(),
        onError: error => live && setFailed(errorLine(error, 'read', project)),
      });
      if (switched) {
        // The row found is kept for the commit's details (which branches hold it): they need no find of their own.
        let found: number | null = null;
        const placed = await placeSwitched(
          choice,
          opened.rows,
          place.height,
          async sha => (found = (await backend.call('git.graph.find', { project, snapshot, sha })).row ?? null),
        );
        if (!live) return store.invalidate();
        place.startAt.set(store, placed.scrollTop);
        if (choice !== null && (found !== null || placed.selectedGone))
          place.selectedAt.set(store, { sha: choice, row: found });
        if (placed.selectedGone && chosen.current.selected === choice)
          (switched === 'filter' ? chosen.current.onSelectedHidden : chosen.current.onSelectedGone)();
      } else if (was) {
        const placed = await placeAfter(
          was,
          opened.rows,
          async sha => (await backend.call('git.graph.find', { project, snapshot, sha })).row ?? null,
        );
        if (!live) return store.invalidate();
        place.startAt.set(store, placed.scrollTop);
        if (was.selected !== null && (placed.selectedRow !== null || placed.selectedGone))
          place.selectedAt.set(store, { sha: was.selected, row: placed.selectedRow });
        if (placed.selectedGone && chosen.current.selected === was.selected) chosen.current.onSelectedGone();
      }
      current = { snapshot, store };
      adopt(question, project, { kind: 'open', open: { ...opened, snapshot }, store, query: { text, author, path } });
    };
    // The first opening of a switch or a refilter places the table by the chosen commit; the later ones are refreshes.
    const refresh = createRefresher(async () => {
      const switched = switching ? 'order' : refiltering ? 'filter' : null;
      switching = false;
      refiltering = false;
      try {
        await open(switched);
      } finally {
        if (switched === 'order' && live) setOrdering(false);
      }
    });
    refresher.current = refresh;
    refresh.now();
    return () => {
      live = false;
      refresh.dispose();
      if (refresher.current === refresh) refresher.current = null;
    };
  }, [enabled, backend, project, text, author, path, order, window, wentStale, adopt, place]);
  useRefreshCauses(refresher, { gitVersion, head, generation });

  const snapshot = state.kind === 'open' ? state.open.snapshot : null;
  const find = useCallback(
    async (sha: string): Promise<number | null> => {
      if (snapshot === null) return null;
      try {
        return (await backend.call('git.graph.find', { project, snapshot, sha })).row ?? null;
      } catch (error) {
        if (isCompanionError(error, 'stale-snapshot')) wentStale();
        throw error;
      }
    },
    [backend, project, snapshot, wentStale],
  );

  const reload = useCallback(() => {
    reopenedAt.current = null;
    setStale(false);
    refresher.current?.now();
  }, []);

  return {
    state,
    failed,
    stale,
    reload,
    geometry,
    longEdgeRows: longEdges,
    highlight: branchPieceHighlight,
    find,
    place,
    order,
    ordering,
    setOrder,
    filtering: enabled && kept && fieldError === null && failed === null,
    fieldError,
  };
};
