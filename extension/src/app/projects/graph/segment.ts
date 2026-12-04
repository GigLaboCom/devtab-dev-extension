/**
 * The piece of a branch a row belongs to, and what the pointer over the graph lights up: the longest chain of rows
 * linked by allowed steps through the row. A step from a child `c` down to its parent `p` is allowed when `p` is the
 * only parent of `c`, `c` the only child of `p`, and no branch (local or remote) names `p` — so a chain stops at a
 * merge, a fork and a branch's head. Only the rows the page holds are walked: the companion is never asked, and a chain
 * that runs past them stops there. A chain goes down monotonously, so what it loses beyond the held rows is never back
 * in view.
 *
 * Children of a row are the rows above that name it a parent — within `L − 1` rows, among the held ones — and its
 * `longChildren` (`L` rows or more above, as the companion lists them).
 */
import { LONG_EDGE_ROWS } from './geometry';
import type { RowSource } from './geometry';
import type { GraphRow } from './types';

/** Counts the rows a walk visits (the cost tests). */
export interface SegmentWork {
  visits: number;
}

/** What the pointer is over: a commit's node, or an edge from the child `up` to the parent `down`. */
export type HoverTarget = { node: number } | { edge: { up: number; down: number } };

/** What is lit: the nodes by row, the edges as `"up-down"`. */
export interface Lit {
  nodes: ReadonlySet<number>;
  edges: ReadonlySet<string>;
}

export const edgeKey = (up: number, down: number): string => `${up}-${down}`;

/** A seam (AGENTS.md, "Replaceable Behavior"): what the pointer over a node or a line of the graph lights up. */
export interface GraphHighlight {
  lit(source: RowSource, target: HoverTarget, longEdgeRows: number, work?: SegmentWork): Lit;
}

/** The only parent of a row, or null: a root, a merge, or a row whose other parents are below the snapshot. */
const onlyParent = (row: GraphRow): number | null =>
  row.parents.length === 1 && row.outside === 0 ? row.parents[0]!.row : null;

/** Whether a branch names the row: a chain does not run down through a branch's head. */
const named = (row: GraphRow): boolean => row.refs.some(ref => ref.kind === 'local' || ref.kind === 'remote');

/**
 * The children of row `n` among the held rows, nearest first for the short ones; `unknown` the rows within `L − 1`
 * above that are not held (any of them may be a child). The scan stops once every child is found.
 */
export const childrenOf = (
  source: RowSource,
  n: number,
  longEdgeRows = LONG_EDGE_ROWS,
): { rows: number[]; unknown: number[] } => {
  const row = source.get(n);
  if (!row) return { rows: [], unknown: [] };
  const found = new Set<number>();
  for (const child of row.longChildren) if (child.row >= 0 && child.row < n) found.add(child.row);
  const unknown: number[] = [];
  const top = Math.max(0, n - Math.max(2, longEdgeRows) + 1);
  for (let u = n - 1; u >= top && found.size < row.children; u--) {
    if (found.has(u)) continue;
    const above = source.get(u);
    if (!above) unknown.push(u);
    else if (above.parents.some(edge => edge.row === n)) found.add(u);
  }
  return {
    rows: [...found].sort((a, b) => a - b),
    unknown: found.size < row.children ? unknown.sort((a, b) => a - b) : [],
  };
};

/** Whether the step from the child `c` down to the parent `p` stays in one piece of a branch. */
const allowed = (c: GraphRow, p: GraphRow): boolean => onlyParent(c) === p.row && p.children === 1 && !named(p);

/** The child of a row with one child, if it is held. */
const onlyChild = (source: RowSource, row: GraphRow, longEdgeRows: number): GraphRow | undefined => {
  const long = row.longChildren[0];
  if (long) return source.get(long.row);
  const top = Math.max(0, row.row - Math.max(2, longEdgeRows) + 1);
  for (let u = row.row - 1; u >= top; u--) {
    const above = source.get(u);
    if (above?.parents.some(edge => edge.row === row.row)) return above;
  }
  return undefined;
};

/** The rows of the piece of a branch through row `n`, top to bottom; nothing when `n` is not held. */
export const segmentOf = (
  source: RowSource,
  n: number,
  work?: SegmentWork,
  longEdgeRows = LONG_EDGE_ROWS,
): number[] => {
  const start = source.get(n);
  if (!start) return [];
  if (work) work.visits += 1;
  const above: number[] = [];
  let top = start;
  while (top.children === 1) {
    const child = onlyChild(source, top, longEdgeRows);
    if (!child || !allowed(child, top)) break;
    if (work) work.visits += 1;
    above.push(child.row);
    top = child;
  }
  const below: number[] = [];
  let bottom = start;
  for (let p = onlyParent(bottom); p !== null; p = onlyParent(bottom)) {
    const parent = source.get(p);
    if (!parent || !allowed(bottom, parent)) break;
    if (work) work.visits += 1;
    below.push(p);
    bottom = parent;
  }
  return [...above.reverse(), n, ...below];
};

/**
 * What the pointer lights up. Over a node: the piece of its branch, with the edges between its neighbours. Over an
 * edge `(u, d)`: the piece of the parent's branch, the child `u` and the edge itself — over a merge's second edge, the
 * branch it merged from its top down to where it forked.
 */
export const highlightOf = (
  source: RowSource,
  target: HoverTarget,
  work?: SegmentWork,
  longEdgeRows = LONG_EDGE_ROWS,
): { nodes: Set<number>; edges: Set<string> } => {
  const from = 'node' in target ? target.node : target.edge.down;
  const chain = segmentOf(source, from, work, longEdgeRows);
  const nodes = new Set(chain);
  const edges = new Set<string>();
  for (let i = 1; i < chain.length; i++) edges.add(edgeKey(chain[i - 1]!, chain[i]!));
  if ('edge' in target) {
    nodes.add(target.edge.up);
    edges.add(edgeKey(target.edge.up, target.edge.down));
  }
  return { nodes, edges };
};

/** The default (IDEA's, simplified: no small branches inside a piece): the piece of the branch under the pointer. */
export const branchPieceHighlight: GraphHighlight = {
  lit: (source, target, longEdgeRows, work) => highlightOf(source, target, work, longEdgeRows),
};
