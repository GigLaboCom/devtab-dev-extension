/**
 * The columns and the pieces of each row of the commit graph, from the lanes the companion gives. Columns are not
 * stored: a row's elements — its commit's node and the edges seen in it — are sorted by lane, and an element's place
 * in that list is its column, so the graph has no empty columns. An edge of `L` rows or more (a long edge) is drawn
 * only in the rows at its ends, with an arrow towards the other end.
 *
 * How the pieces are drawn (the table's cell): column `c` is centred at `x(c) = c × LANE_WIDTH_PX + LANE_WIDTH_PX / 2`
 * (`LANE_WIDTH_PX` = 16), the row's middle at `y = ROW_HEIGHT_PX / 2` (24 / 2 = 12).
 *
 * - `down`: from `(x(col), 12)` to `(x((col + toCol) / 2), 24)`; `up`: from `(x(col), 12)` to `(x((col + toCol) / 2), 0)`.
 *   The halves of two neighbouring rows meet on their border.
 * - `arrowDown`: from `(x(col), 12)` to `(x(col), 22)`, and a head of two strokes from `(x(col), 22)` to
 *   `(x(col) ± 3, 19)`; `arrowUp` the same mirrored at `y = 2`.
 * - `stubDown`: from `(x(col), 12)` to `(x(col), 20)`, dashed for `boundary`.
 * - Nodes are the last pieces of a row, so they are painted over the lines.
 */
import type { GraphEdge, GraphRow } from './types';

/** An edge of this many rows or more is long (as in IDEA and in the companion); `welcome.limits.graphLongEdgeRows` wins. */
export const LONG_EDGE_ROWS = 30;
/** The graph's cell is never wider than this many columns (the table applies it). */
export const MAX_GRAPH_COLUMNS = 16;

export type EdgeId = { up: number; down: number };
export type Piece =
  | { kind: 'node'; col: number; color: number; head: boolean }
  | { kind: 'up' | 'down'; col: number; toCol: number; edge: EdgeId; color: number; dashed: boolean }
  | { kind: 'arrowUp' | 'arrowDown'; col: number; edge: EdgeId; target: number; color: number; dashed: boolean }
  | { kind: 'stubDown'; col: number; reason: 'outside' | 'boundary'; color: number };
export interface RowGeometry {
  row: number;
  nodeCol: number;
  width: number;
  pieces: Piece[];
}

/** The rows the page has received. */
export interface RowSource {
  /** Rows in the snapshot. */
  readonly total: number;
  /** `undefined` while the row has not arrived. */
  get(row: number): GraphRow | undefined;
}

/** Counters for the cost tests: rows read while finding a row's elements, comparisons while sorting them. */
export interface Work {
  reads: number;
  compares: number;
}

/** A seam (AGENTS.md, "Replaceable Behavior"): how the rows of the graph become columns and pieces. */
export interface GraphGeometry {
  /**
   * The geometry of the rows `from … to − 1` that can be computed: row `r` only when every row
   * `max(0, r − L) … min(total − 1, r + 2)` has arrived. Other rows are absent; a wrong picture is never given.
   */
  rows(source: RowSource, from: number, to: number, work?: Work): Map<number, RowGeometry>;
}

/** The long-edge length the companion announced (`welcome.limits.graphLongEdgeRows`), or the default. */
export const longEdgeRowsOf = (limits: unknown): number => {
  if (typeof limits !== 'object' || limits === null || !('graphLongEdgeRows' in limits)) return LONG_EDGE_ROWS;
  const rows = limits.graphLongEdgeRows;
  return typeof rows === 'number' && Number.isInteger(rows) && rows >= 2 ? rows : LONG_EDGE_ROWS;
};

/** One element of a row: a node (`up === down`) or an edge `(up, down)`, with its sort key and how it is painted. */
interface Element {
  up: number;
  down: number;
  lane: number;
  /** 0 for an edge, 1 for a node: an edge is left of a node of the same lane. */
  tie: number;
  color: number;
  dashed: boolean;
}

/** A row's own elements, sorted, their columns by id, and the edges that end in its node from above. */
interface Line {
  elements: Element[];
  columns: Map<number, number>;
  children: Element[];
}

const edgeOf = (up: number, upLane: number, upColor: number, down: number, edge: GraphEdge): Element => ({
  up,
  down,
  lane: Math.max(upLane, edge.lane),
  tie: 0,
  // The colour of the end with the greater lane; the parent's when the lanes are equal.
  color: upLane > edge.lane ? upColor : edge.color,
  dashed: edge.dashed,
});

/** Builds the default for a given long-edge length (at least 2, so an edge is always found in the row below its top). */
export const byLaneGeometryWith = (longEdgeRows: number): GraphGeometry => {
  const L = Math.max(2, Math.floor(longEdgeRows));
  const seen = (up: number, down: number, r: number) =>
    up < r && r < down && (down - up < L || r === up + 1 || r === down - 1);

  return {
    rows(source, from, to, work) {
      const total = source.total;
      const out = new Map<number, RowGeometry>();
      const first = Math.max(0, from);
      const last = Math.min(total, to) - 1;
      if (last < first) return out;

      // Missing rows counted from the top of the neighbourhood, so a row is checked in constant time.
      const lo = Math.max(0, first - L);
      const hi = Math.min(total - 1, last + 2);
      const missing = new Int32Array(hi - lo + 2);
      for (let r = lo; r <= hi; r++) missing[r - lo + 1] = missing[r - lo] + (source.get(r) ? 0 : 1);
      const complete = (r: number) => {
        const a = Math.max(0, r - L) - lo;
        const b = Math.min(total - 1, r + 2) - lo;
        return missing[b + 1] - missing[a] === 0;
      };

      const id = (up: number, down: number) => up * total + down;
      const compare = (a: Element, b: Element) => {
        if (work) work.compares += 1;
        return a.lane - b.lane || a.tie - b.tie || a.up - b.up || b.down - a.down;
      };

      const lines = new Map<number, Line>();
      const line = (r: number): Line | undefined => {
        if (r < 0 || r >= total) return undefined;
        const known = lines.get(r);
        if (known) return known;
        const row = source.get(r);
        if (!row) return undefined;
        const elements: Element[] = [{ up: r, down: r, lane: row.lane, tie: 1, color: row.color, dashed: false }];
        const children: Element[] = [];
        for (let u = Math.max(0, r - L + 1); u < r; u++) {
          if (work) work.reads += 1;
          const above = source.get(u);
          if (!above) continue;
          for (const e of above.parents) {
            if (e.row === r) children.push(edgeOf(u, above.lane, above.color, r, e));
            else if (e.row < total && seen(u, e.row, r)) elements.push(edgeOf(u, above.lane, above.color, e.row, e));
          }
        }
        const next = r + 1 < total ? source.get(r + 1) : undefined;
        if (next) {
          for (const c of next.longChildren) {
            if (c.row >= 0 && r + 1 - c.row >= L && c.row < r - L + 1) {
              elements.push(edgeOf(c.row, c.lane, c.color, r + 1, { ...c, lane: next.lane, color: next.color }));
            }
          }
        }
        for (const c of row.longChildren) {
          if (c.row >= 0 && r - c.row >= L) {
            children.push(edgeOf(c.row, c.lane, c.color, r, { ...c, lane: row.lane, color: row.color }));
          }
        }
        elements.sort(compare);
        const columns = new Map<number, number>();
        elements.forEach((element, col) => columns.set(id(element.up, element.down), col));
        const made = { elements, columns, children };
        lines.set(r, made);
        return made;
      };

      for (let r = first; r <= last; r++) {
        if (!complete(r)) continue;
        const row = source.get(r);
        const own = line(r);
        if (!row || !own) continue;
        const above = line(r - 1);
        const below = line(r + 1);
        const pieces: Piece[] = [];
        const nodes: Piece[] = [];
        let nodeCol = 0;
        own.elements.forEach((element, col) => {
          const edge = { up: element.up, down: element.down };
          if (element.up === element.down) {
            nodeCol = col;
            nodes.push({ kind: 'node', col, color: row.color, head: row.refs.some(ref => ref.kind === 'head') });
            for (const e of row.parents) {
              const toCol = below?.columns.get(e.row === r + 1 ? id(r + 1, r + 1) : id(r, e.row));
              if (toCol === undefined) continue;
              const { color, dashed } = edgeOf(r, row.lane, row.color, e.row, e);
              pieces.push({ kind: 'down', col, toCol, edge: { up: r, down: e.row }, color, dashed });
            }
            for (const child of own.children) {
              const toCol = above?.columns.get(child.up === r - 1 ? id(r - 1, r - 1) : id(child.up, r));
              if (toCol === undefined) continue;
              const { color, dashed } = child;
              pieces.push({ kind: 'up', col, toCol, edge: { up: child.up, down: r }, color, dashed });
            }
            if (row.outside > 0) pieces.push({ kind: 'stubDown', col, reason: 'outside', color: row.color });
            else if (row.boundary) pieces.push({ kind: 'stubDown', col, reason: 'boundary', color: row.color });
            return;
          }
          const { color, dashed } = element;
          const upCol =
            r - 1 === element.up
              ? above?.columns.get(id(element.up, element.up))
              : seen(element.up, element.down, r - 1)
                ? above?.columns.get(id(element.up, element.down))
                : undefined;
          if (upCol === undefined) pieces.push({ kind: 'arrowUp', col, edge, target: element.up, color, dashed });
          else pieces.push({ kind: 'up', col, toCol: upCol, edge, color, dashed });
          const downCol =
            r + 1 === element.down
              ? below?.columns.get(id(element.down, element.down))
              : seen(element.up, element.down, r + 1)
                ? below?.columns.get(id(element.up, element.down))
                : undefined;
          if (downCol === undefined) pieces.push({ kind: 'arrowDown', col, edge, target: element.down, color, dashed });
          else pieces.push({ kind: 'down', col, toCol: downCol, edge, color, dashed });
        });
        pieces.push(...nodes);

        let widest = 0;
        for (const piece of pieces) {
          widest = Math.max(widest, piece.col);
          if (piece.kind === 'up' || piece.kind === 'down') widest = Math.max(widest, (piece.col + piece.toCol) / 2);
        }
        out.set(r, { row: r, nodeCol, width: Math.floor(widest + 0.5) + 1, pieces });
      }
      return out;
    },
  };
};

/** The default (as in IDEA): a column is the place in the row's elements sorted by lane. */
export const byLaneGeometry: GraphGeometry = byLaneGeometryWith(LONG_EDGE_ROWS);
