/**
 * The Git log's graph brought up to date after a commit, a fetch or a pull — on the page or in the terminal — without
 * losing the commit chosen or the place being read. When: `REFRESH_PAUSE_MS` after the last of a burst of `git.changed`
 * (git writes many files at once), at once when HEAD moves, when the connection comes back, when a window says the
 * snapshot is gone, and on «Reload»; one at a time, the causes that come meanwhile folded into one more. How (./useGraph.ts
 * does it with what is here): the same question opened again; the same snapshot (`reused`) changes nothing; a new one
 * keeps the top at the top — the new commits come into view —, else the anchor (the commit of the first row seen and how
 * far its top is above the view's) where it was on the screen, and the chosen commit chosen if it is still in the history.
 */
import { ROW_HEIGHT_PX } from './viewport';
import { useEffect, useRef } from 'react';
import type { RowStore } from './rowStore';
import type { RefObject } from 'react';

/** After a burst of `git.changed`: one refresh this long after the last. */
export const REFRESH_PAUSE_MS = 500;
/** Scrolled less than this: at the top (the first row seen whole or nearly), where the new commits are to be seen. */
export const AT_TOP_PX = ROW_HEIGHT_PX;

export interface Refresher {
  /** At once; while one runs, once more after it. */
  now(): void;
  /** After the pause, which each call starts again; while one runs, once more after it. */
  later(): void;
  dispose(): void;
}

/** Runs `run` for each cause, one at a time: the causes that come while it runs make exactly one more run. */
export const createRefresher = (run: () => Promise<void>, pause = REFRESH_PAUSE_MS): Refresher => {
  let alive = true;
  let running = false;
  let again = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const stopTimer = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  const start = (): void => {
    stopTimer();
    if (!alive) return;
    if (running) {
      again = true;
      return;
    }
    running = true;
    void run()
      .catch(() => undefined)
      .then(() => {
        running = false;
        if (!again) return;
        again = false;
        start();
      });
  };
  return {
    now: start,
    later() {
      if (!alive) return;
      if (running) {
        again = true;
        return;
      }
      stopTimer();
      timer = setTimeout(start, pause);
    },
    dispose() {
      alive = false;
      stopTimer();
    },
  };
};

/** Where the table is: the table writes it as it draws; a refresh reads it, and says where a new snapshot's table starts. */
export interface TablePlace {
  scrollTop: number;
  height: number;
  /** The scrollTop the table of a new snapshot starts at, by the snapshot's store. */
  readonly startAt: WeakMap<RowStore, number>;
  /**
   * The chosen commit's row the refresh found in a new snapshot, by its store (before the row itself has come);
   * null: looked for and not in it.
   */
  readonly selectedAt: WeakMap<RowStore, { sha: string; row: number | null }>;
}

export const createTablePlace = (): TablePlace => ({
  scrollTop: 0,
  height: 0,
  startAt: new WeakMap(),
  selectedAt: new WeakMap(),
});

/** What a refresh remembers before it asks. */
export interface PlaceBefore {
  scrollTop: number;
  height: number;
  atTop: boolean;
  /** The first row seen's commit and how far its top is above the view's; null: that row has not come. */
  anchor: { sha: string; offset: number } | null;
  /** The chosen commit's sha. */
  selected: string | null;
}

export const placeBefore = (place: TablePlace, store: RowStore, selected: string | null): PlaceBefore => {
  const { scrollTop, height } = place;
  const row = Math.floor(scrollTop / ROW_HEIGHT_PX);
  const sha = store.get(row)?.sha;
  return {
    scrollTop,
    height,
    atTop: scrollTop < AT_TOP_PX,
    anchor: sha === undefined ? null : { sha, offset: scrollTop - row * ROW_HEIGHT_PX },
    selected,
  };
};

export interface PlaceAfter {
  /** Where the new snapshot's table starts. */
  scrollTop: number;
  /** The chosen commit is not in the new snapshot. */
  selectedGone: boolean;
  /** The chosen commit's row in the new snapshot; null: none chosen, not in it, or not known. */
  selectedRow: number | null;
}

/**
 * Where the table of a new snapshot of `rows` rows starts, and whether the chosen commit is still in it, by `find`
 * (`git.graph.find` in the new snapshot): at most two calls — the anchor's (not at the top) and the chosen one's, one
 * when they are the same commit. At the top: at the top. The anchor found: the same row on the same place of the
 * screen. Not found, none, or the call failed: the scroll as it was, but not past the new end.
 */
export const placeAfter = async (
  was: PlaceBefore,
  rows: number,
  find: (sha: string) => Promise<number | null>,
): Promise<PlaceAfter> => {
  const asked = new Map<string, Promise<number | null | undefined>>();
  // A failed call: not known (undefined), unlike a commit not in the snapshot (null).
  const rowOf = (sha: string): Promise<number | null | undefined> => {
    let row = asked.get(sha);
    if (!row) asked.set(sha, (row = find(sha).catch(() => undefined)));
    return row;
  };
  const anchor = was.atTop ? null : was.anchor;
  const [anchorRow, selectedRow] = await Promise.all([
    anchor ? rowOf(anchor.sha) : undefined,
    was.selected === null ? undefined : rowOf(was.selected),
  ]);
  const kept = Math.min(was.scrollTop, Math.max(0, rows * ROW_HEIGHT_PX - was.height));
  return {
    scrollTop: was.atTop
      ? 0
      : anchor && typeof anchorRow === 'number'
        ? anchorRow * ROW_HEIGHT_PX + anchor.offset
        : kept,
    selectedGone: was.selected !== null && selectedRow === null,
    selectedRow: typeof selectedRow === 'number' ? selectedRow : null,
  };
};

/**
 * What makes the graph out of date, told to the refresher: a `git.changed` (the workspace's `gitVersion`) after the
 * pause; HEAD moved (not its first reading) or the connection came back, at once.
 */
export const useRefreshCauses = (
  refresher: RefObject<Refresher | null>,
  { gitVersion, head, generation }: { gitVersion: number; head: string | null; generation: number },
): void => {
  const seen = useRef({ gitVersion, head, generation });
  useEffect(() => {
    const was = seen.current;
    seen.current = { gitVersion, head, generation };
    const moved = was.head !== null && head !== null && was.head !== head;
    if (moved || was.generation !== generation) refresher.current?.now();
    else if (was.gitVersion !== gitVersion) refresher.current?.later();
  }, [refresher, gitVersion, head, generation]);
};
