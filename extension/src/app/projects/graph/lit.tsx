/**
 * How the graph's cell (./GraphCell.tsx) draws what the pointer lights up (./segment.ts) and where the pointer finds a
 * piece. A lit piece is drawn twice: first an underlay in the text's colour at half opacity, wider than the line (a
 * node's a larger circle), then the piece itself, its line `LINE_WIDTH_SELECTED_PX` wide. Every piece of an edge has a
 * transparent copy `HIT_WIDTH_PX` wide and every node a transparent circle of `HIT_RADIUS_PX`, so a thin line is easy to
 * point at; the copies are paths, never lines or circles, so what is drawn stays what it was.
 */
import type { ReactElement } from 'react';

/** A lit line. */
export const LINE_WIDTH_SELECTED_PX = 2.5;
/** The underlay of a lit line, and of a lit node. */
export const UNDERLAY_WIDTH_PX = 4;
export const UNDERLAY_RADIUS_PX = 6;
const UNDERLAY_OPACITY = 0.5;
/** Where the pointer finds an edge's piece, and a node. */
export const HIT_WIDTH_PX = 8;
export const HIT_RADIUS_PX = 7;

/** A straight stroke: from `(x1, y1)` to `(x2, y2)`. */
export type Stroke = readonly [x1: number, y1: number, x2: number, y2: number];

const pathOf = (strokes: readonly Stroke[]): string => strokes.map(([a, b, c, d]) => `M${a} ${b}L${c} ${d}`).join('');
const circleOf = (cx: number, cy: number, r: number): string =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

/** The underlay of a lit edge's piece. */
export const strokesUnderlay = (strokes: readonly Stroke[]): ReactElement => (
  <path
    key="underlay"
    data-underlay=""
    d={pathOf(strokes)}
    fill="none"
    stroke="var(--foreground)"
    strokeOpacity={UNDERLAY_OPACITY}
    strokeWidth={UNDERLAY_WIDTH_PX}
    strokeLinecap="round"
  />
);

/** Where the pointer finds an edge's piece. */
export const strokesHit = (strokes: readonly Stroke[]): ReactElement => (
  <path
    key="hit"
    data-hit=""
    d={pathOf(strokes)}
    fill="none"
    stroke="var(--foreground)"
    strokeOpacity={0}
    strokeWidth={HIT_WIDTH_PX}
    pointerEvents="stroke"
  />
);

/** The underlay of a lit node. */
export const nodeUnderlay = (key: string, cx: number, cy: number): ReactElement => (
  <circle
    key={key}
    data-underlay=""
    cx={cx}
    cy={cy}
    r={UNDERLAY_RADIUS_PX}
    fill="var(--foreground)"
    fillOpacity={UNDERLAY_OPACITY}
  />
);

/** Where the pointer finds a node: it names the node's row, apart from `data-node` (by which the nodes are counted). */
export const nodeHit = (key: string, row: number, cx: number, cy: number): ReactElement => (
  <path
    key={key}
    data-hit-node={row}
    data-hit=""
    d={circleOf(cx, cy, HIT_RADIUS_PX)}
    fill="var(--foreground)"
    fillOpacity={0}
    pointerEvents="fill"
  />
);
