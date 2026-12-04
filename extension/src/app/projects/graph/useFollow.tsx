/**
 * Following the lines of the graph's table (D71; the walk IDEA's log has): the pointer over a line or a node lights up
 * the piece of its branch (./segment.ts, at most once a frame, again when rows come); the pointer over a long edge's
 * arrow tells which commit is at its other end, and a click goes there, in the middle of the view; → goes to the
 * chosen commit's parent and ← to its child, and at a merge or a fork offers the choice (./Chooser.tsx). Only the rows
 * the page holds are walked; a commit it does not hold yet comes by number (`git.graph.rows {list}`), never because the
 * pointer moved over a line.
 */
import { Chooser } from './Chooser';
import { childrenOf } from './segment';
import { byLine } from '../commitParts';
import { TEXT, printable } from '../text';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RowStore } from './rowStore';
import type { GraphHighlight, HoverTarget, Lit } from './segment';
import type { MouseEvent, ReactElement, RefObject } from 'react';

/** Characters of the subject an arrow's tooltip shows. */
export const TOOLTIP_SUMMARY_CHARS = 50;
/** Room below an arrow for its tooltip (px); less, and it opens above. */
const TOOLTIP_ROOM_PX = 48;

export type FollowTo = 'parent' | 'child';

export interface FollowOptions {
  store: RowStore;
  /** Grows with each answer of the store: what is lit is found again. */
  version: number;
  longEdgeRows: number;
  /** What the pointer lights up (a seam); absent: nothing. */
  highlight: GraphHighlight | undefined;
  /** The table's rows, which the tooltip and the choice are placed in, and its scrolled box. */
  rowsBox: RefObject<HTMLElement | null>;
  scroller: RefObject<HTMLElement | null>;
  /** Chooses a row and shows its commit: scrolled into view, or into the middle of it. */
  go(row: number, centre?: boolean): void;
  /** The keyboard back to the table. */
  focusTable(): void;
  /** A short note (no older commit, no newer one). */
  onSay?(text: string): void;
}

export interface Follow {
  /** What the pointer lights up; null: nothing. */
  lit: Lit | null;
  onMouseMove(event: MouseEvent): void;
  onMouseLeave(): void;
  /** The table scrolled: the piece under the pointer may be another. */
  onScroll(): void;
  /** A click on a long edge's arrow goes to its other end: true; any other click is not this one's. */
  click(event: MouseEvent): boolean;
  /** → or ← from a row (the keys, the commit's menu). */
  step(to: FollowTo, row: number): void;
  /** The arrow's tooltip and the choice, placed among the rows. */
  overlay: ReactElement | null;
}

interface Hover {
  key: string;
  target: HoverTarget;
  /** Over a long edge's arrow: the row at its other end, and where the tooltip stands. */
  arrow: { row: number; x: number; y: number; above: boolean } | null;
}

interface Choice {
  to: FollowTo;
  at: number;
  rows: number[];
  active: number;
}

/** A subject cut for the tooltip: its first characters and «…». */
const cut = (text: string): string => {
  const chars = [...text];
  return chars.length > TOOLTIP_SUMMARY_CHARS ? `${chars.slice(0, TOOLTIP_SUMMARY_CHARS).join('')}…` : text;
};

export const useFollow = ({
  store,
  version,
  longEdgeRows,
  highlight,
  rowsBox,
  scroller,
  go,
  focusTable,
  onSay,
}: FollowOptions): Follow => {
  const [hover, setHover] = useState<Hover | null>(null);
  const [choice, setChoice] = useState<Choice | null>(null);
  // What the pointer is over (an element, or a point to look at again after a scroll), taken once a frame.
  const latest = useRef<Element | null>(null);
  const point = useRef<{ x: number; y: number } | null>(null);
  const again = useRef(false);
  const frame = useRef(0);
  // The last walk to a child that waits for rows: a newer one wins.
  const asked = useRef(0);

  useEffect(() => {
    setHover(null);
    setChoice(null);
  }, [store]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  /** The piece an element of the graph belongs to, with where an arrow's tooltip goes. */
  const hoverOf = useCallback(
    (element: Element | null): Hover | null => {
      const box = rowsBox.current;
      // A node, the transparent circle around it, or a piece of an edge.
      const piece = element?.closest('[data-edge], [data-node], [data-hit-node]');
      if (!box || !piece || !box.contains(piece)) return null;
      const node = piece.getAttribute('data-node') ?? piece.getAttribute('data-hit-node');
      if (node !== null) return { key: `n${node}`, target: { node: Number(node) }, arrow: null };
      const [up, down] = (piece.getAttribute('data-edge') ?? '').split('-').map(Number);
      if (!Number.isInteger(up) || !Number.isInteger(down)) return null;
      const to = piece.getAttribute('data-target');
      const target = { edge: { up: up!, down: down! } };
      if (to === null) return { key: `e${up}-${down}`, target, arrow: null };
      const at = piece.getBoundingClientRect();
      const origin = box.getBoundingClientRect();
      const bottom = scroller.current?.getBoundingClientRect().bottom ?? Infinity;
      const above = at.bottom + TOOLTIP_ROOM_PX > bottom;
      return {
        key: `e${up}-${down}>${to}`,
        target,
        arrow: {
          row: Number(to),
          x: at.left - origin.left,
          y: (above ? at.top : at.bottom) - origin.top,
          above,
        },
      };
    },
    [rowsBox, scroller],
  );

  const schedule = useCallback(() => {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const at = point.current;
      if (again.current && at && typeof document.elementFromPoint === 'function')
        latest.current = document.elementFromPoint(at.x, at.y);
      again.current = false;
      const next = hoverOf(latest.current);
      setHover(was => (was?.key === next?.key ? was : next));
    });
  }, [hoverOf]);

  const lit = useMemo(
    () => (hover && highlight ? highlight.lit(store, hover.target, longEdgeRows) : null),
    // `version`: rows came, the same target lights up what they add.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hover, highlight, store, version, longEdgeRows],
  );

  // An arrow whose other end the page does not hold: that row, by number.
  const tipRow = hover?.arrow?.row;
  useEffect(() => {
    if (tipRow !== undefined && !store.get(tipRow)) void store.load([tipRow]);
  }, [tipRow, store]);

  const choose = useCallback(
    (row: number) => {
      setChoice(null);
      focusTable();
      if (!store.get(row)) void store.load([row]);
      go(row);
    },
    [store, go, focusTable],
  );

  const step = useCallback(
    (to: FollowTo, n: number) => {
      setChoice(null);
      const ticket = ++asked.current;
      const walk = (loaded: boolean): void => {
        const row = store.get(n);
        if (!row || asked.current !== ticket) return;
        let rows: number[];
        if (to === 'parent') rows = row.parents.map(edge => edge.row);
        else {
          const found = childrenOf(store, n, longEdgeRows);
          if (found.unknown.length && !loaded) {
            // Rows above it the page does not hold may be its children: they come first, with the far ones, together.
            const far = found.rows.filter(r => !store.get(r));
            void store.load([...found.unknown, ...far]).then(() => walk(true));
            return;
          }
          rows = found.rows;
        }
        if (!rows.length) {
          onSay?.(to === 'parent' ? TEXT.log.noOlder : TEXT.log.noNewer);
          return;
        }
        const missing = rows.filter(r => !store.get(r));
        if (missing.length) void store.load(missing);
        if (rows.length === 1) go(rows[0]!);
        else setChoice({ to, at: n, rows, active: 0 });
      };
      walk(false);
    },
    [store, longEdgeRows, go, onSay],
  );

  const click = (event: MouseEvent): boolean => {
    const box = rowsBox.current;
    const arrow = event.target instanceof Element ? event.target.closest('[data-target]') : null;
    if (!box || !arrow || !box.contains(arrow)) return false;
    const row = Number(arrow.getAttribute('data-target'));
    if (!Number.isInteger(row)) return false;
    focusTable();
    go(row, true);
    return true;
  };

  const tip = hover?.arrow;
  const tipCommit = tip ? store.get(tip.row) : undefined;
  const overlay =
    tip || choice ? (
      <>
        {tip && (
          <div
            role="tooltip"
            className="kit-projects-log-graph-tip"
            style={{ transform: `translate(${tip.x}px, ${tip.y}px)${tip.above ? ' translateY(-100%)' : ''}` }}>
            {tipCommit ? (
              <>
                <span>{TEXT.log.goTo(tipCommit.short, cut(printable(tipCommit.summary)))}</span>
                <span className="kit-projects-log-graph-tip-meta">{byLine(tipCommit)}</span>
              </>
            ) : (
              <span>{TEXT.log.loading}</span>
            )}
          </div>
        )}
        {choice && (
          <Chooser
            title={choice.to === 'parent' ? TEXT.log.chooseParent : TEXT.log.chooseChild}
            rows={choice.rows}
            source={store}
            at={choice.at}
            active={choice.active}
            onActive={active => setChoice(c => c && { ...c, active })}
            onChoose={choose}
            onClose={() => {
              setChoice(null);
              focusTable();
            }}
          />
        )}
      </>
    ) : null;

  return {
    lit,
    onMouseMove: event => {
      latest.current = event.target instanceof Element ? event.target : null;
      point.current = { x: event.clientX, y: event.clientY };
      again.current = false;
      schedule();
    },
    onMouseLeave: () => {
      latest.current = null;
      point.current = null;
      again.current = false;
      schedule();
    },
    onScroll: () => {
      if (!point.current) return;
      again.current = true;
      schedule();
    },
    click,
    step,
    overlay,
  };
};
