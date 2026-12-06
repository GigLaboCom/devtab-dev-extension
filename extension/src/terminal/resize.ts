/**
 * A pane's size on its way to the pseudo-terminal (probe 3, «Перетаскивание делителя»): a divider dragged changes a
 * pane's grid every frame, and a program redraws on every `SIGWINCH`. The latest size is kept; it goes at most every
 * `RESIZE_MIN_GAP_MS` while the changes go on, and `RESIZE_SETTLE_MS` after the last one — whichever comes first after
 * the first change. Whether the pane may resize its session at all (the lead, a session of the page) is the caller's.
 */
import type { Timers } from './pump';

/** A size reaches the pseudo-terminal no more often than this (probe 3). */
export const RESIZE_MIN_GAP_MS = 250;
/** … and this long after the last change. */
export const RESIZE_SETTLE_MS = 100;

export interface ResizeDeps {
  send(pane: number, columns: number, lines: number): void;
  now(): number;
  timers: Timers;
}

export interface Resizer {
  change(pane: number, columns: number, lines: number): void;
  /** The pane is gone: a size waiting for it goes too. */
  forget(pane: number): void;
  dispose(): void;
}

interface Pending {
  since: number;
  columns: number;
  lines: number;
  timer: unknown;
}

export const createResizer = (deps: ResizeDeps): Resizer => {
  const pending = new Map<number, Pending>();

  const forget = (pane: number): void => {
    const waiting = pending.get(pane);
    if (waiting?.timer != null) deps.timers.clearTimeout(waiting.timer);
    pending.delete(pane);
  };

  return {
    change(pane, columns, lines) {
      const now = deps.now();
      const waiting = pending.get(pane) ?? { since: now, columns, lines, timer: null };
      if (waiting.timer !== null) deps.timers.clearTimeout(waiting.timer);
      waiting.columns = columns;
      waiting.lines = lines;
      waiting.timer = null;
      if (now - waiting.since >= RESIZE_MIN_GAP_MS) {
        pending.delete(pane);
        deps.send(pane, columns, lines);
        return;
      }
      waiting.timer = deps.timers.setTimeout(() => {
        pending.delete(pane);
        deps.send(pane, waiting.columns, waiting.lines);
      }, RESIZE_SETTLE_MS);
      pending.set(pane, waiting);
    },
    forget,
    dispose() {
      for (const pane of [...pending.keys()]) forget(pane);
    },
  };
};
