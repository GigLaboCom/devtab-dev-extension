/**
 * The piece of a branch a row belongs to and what the pointer lights up (./segment.ts), on G-REAL and G5 laid out as
 * the companion lays them out (./fakeGraph.ts); the rows the store gives up the chain to the rows the page holds; the
 * splitting of rows asked for by number (./listRows.ts). Cost is counted (rows visited), never timed.
 */
import { G_REAL, chainModel, namedModel } from './fakeGraph';
import { MAX_LIST_RUNS, listBatches } from './listRows';
import { branchPieceHighlight, childrenOf, highlightOf, segmentOf } from './segment';
import { describe, expect, it } from 'vitest';
import type { NamedCommit } from './fakeGraph';
import type { RowSource } from './geometry';
import type { SegmentWork } from './segment';

/** The rows of a model the page holds: all of them, or those `held` says. */
const sourceOf = (model: ReturnType<typeof namedModel>, held: (row: number) => boolean = () => true): RowSource => ({
  total: model.total,
  get: row => (row >= 0 && row < model.total && held(row) ? model.row(row) : undefined),
});

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const sorted = (set: ReadonlySet<number | string>) => [...set].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

/** M with first parent m1 and second f1; m1 … m32 a chain to B; f1 to B (the geometry's G5). */
const G5: readonly NamedCommit[] = [
  { name: 'M', parents: ['m1', 'f1'] },
  ...range(1, 32).map(i => ({ name: `m${i}`, parents: [i < 32 ? `m${i + 1}` : 'B'] })),
  { name: 'f1', parents: ['B'] },
  { name: 'B', parents: [] },
];

describe('segmentOf on G-REAL (every row held)', () => {
  const real = sourceOf(namedModel(G_REAL));

  it('segment_main_line: the node of row 31 (c10) — rows 5 … 36', () => {
    expect(segmentOf(real, 31)).toEqual(range(5, 36));
  });

  it('segment_from_fork_top: the node of row 5 (c37, 4 children) — rows 5 … 36', () => {
    expect(segmentOf(real, 5)).toEqual(range(5, 36));
  });

  it('segment_merged_branch: the node of row 42 (f1) — rows 40, 42', () => {
    expect(segmentOf(real, 42)).toEqual([40, 42]);
  });

  it('segment_merge_alone: the node of row 38 (M1: 2 parents, 2 children) — row 38', () => {
    expect(segmentOf(real, 38)).toEqual([38]);
  });

  it('segment_long_child_branch: the node of row 37 (L1) — row 37', () => {
    expect(segmentOf(real, 37)).toEqual([37]);
  });

  it('segment_orphan_branch: the node of row 45 (p1) — rows 43, 45 (gh-pages names p2, not p1)', () => {
    expect(segmentOf(real, 45)).toEqual([43, 45]);
  });

  it('a row the page does not hold has no piece', () => {
    expect(
      segmentOf(
        sourceOf(namedModel(G_REAL), r => r !== 31),
        31,
      ),
    ).toEqual([]);
  });
});

describe('highlightOf on G-REAL', () => {
  const real = sourceOf(namedModel(G_REAL));

  it('highlight_merge_edge: the edge 38-40 (M1 → f2) — nodes 38, 40, 42; edges 38-40, 40-42', () => {
    const lit = highlightOf(real, { edge: { up: 38, down: 40 } });
    expect(sorted(lit.nodes)).toEqual([38, 40, 42]);
    expect(sorted(lit.edges)).toEqual(['38-40', '40-42']);
  });

  it('highlight_long_edge: the edge 0-37 (M2 → L1) — nodes 0, 37; the edge 0-37', () => {
    const lit = highlightOf(real, { edge: { up: 0, down: 37 } });
    expect(sorted(lit.nodes)).toEqual([0, 37]);
    expect(sorted(lit.edges)).toEqual(['0-37']);
  });

  it('a node lights up its piece and the edges between its neighbours: row 42 — 40, 42 and 40-42', () => {
    const lit = highlightOf(real, { node: 42 });
    expect(sorted(lit.nodes)).toEqual([40, 42]);
    expect(sorted(lit.edges)).toEqual(['40-42']);
  });

  it('the default of the seam is the same walk', () => {
    const lit = branchPieceHighlight.lit(real, { node: 31 }, 30);
    expect(sorted(lit.nodes)).toEqual(range(5, 36));
    expect(lit.edges.size).toBe(31);
    expect(lit.edges.has('5-6')).toBe(true);
    expect(lit.edges.has('35-36')).toBe(true);
  });
});

describe('the rows the page holds bound the walk', () => {
  it('segment_stops_at_loaded_edge: G5, rows 0 … 20 held, the node of row 10 — rows 1 … 20', () => {
    // Row 21 is not held: the chain stops at 20; at the top it stops at m1, because M has two parents.
    expect(
      segmentOf(
        sourceOf(namedModel(G5), r => r <= 20),
        10,
      ),
    ).toEqual(range(1, 20));
  });

  it('rows that come later extend the piece: all of G5 held — rows 1 … 32', () => {
    expect(segmentOf(sourceOf(namedModel(G5)), 10)).toEqual(range(1, 32));
  });

  it('segment_is_bounded_by_loaded_rows: a chain of 200 000, rows 1000 … 1100 held, row 1050 — visits ≤ 101', () => {
    const chain = chainModel(200_000);
    const source: RowSource = {
      total: chain.total,
      get: row => (row >= 1000 && row <= 1100 ? chain.row(row) : undefined),
    };
    const work: SegmentWork = { visits: 0 };
    expect(segmentOf(source, 1050, work)).toEqual(range(1000, 1100));
    expect(work.visits).toBeLessThanOrEqual(101);
  });
});

describe('the children of a row', () => {
  const real = sourceOf(namedModel(G_REAL));

  it('row 5 (c37): rows 1, 2, 3, 4 from the top; row 37 (L1): row 0, its long child; row 0: none', () => {
    expect(childrenOf(real, 5)).toEqual({ rows: [1, 2, 3, 4], unknown: [] });
    expect(childrenOf(real, 37)).toEqual({ rows: [0], unknown: [] });
    expect(childrenOf(real, 0)).toEqual({ rows: [], unknown: [] });
  });

  it('rows above that are not held may be children: named as unknown until every child is found', () => {
    const partial = sourceOf(namedModel(G_REAL), r => r === 5 || r === 1 || r === 4);
    expect(childrenOf(partial, 5)).toEqual({ rows: [1, 4], unknown: [0, 2, 3] });
  });
});

describe('rows asked for by number', () => {
  it('300 consecutive rows: 2 calls of 200 and 100', () => {
    expect(listBatches(range(0, 299), 200).map(b => b.length)).toEqual([200, 100]);
  });

  it('runs of consecutive rows: at most 16 in a call', () => {
    const scattered = range(0, 99).map(i => i * 3);
    const batches = listBatches(scattered, 200);
    expect(batches).toHaveLength(Math.ceil(100 / MAX_LIST_RUNS));
    for (const batch of batches) {
      const runs = batch.filter((r, i) => i === 0 || batch[i - 1] !== r - 1).length;
      expect(runs).toBeLessThanOrEqual(MAX_LIST_RUNS);
    }
    expect(batches.flat()).toEqual(scattered);
  });

  it('sorted, without repeats', () => {
    expect(listBatches([5, 3, 4, 3, 9], 200)).toEqual([[3, 4, 5, 9]]);
  });
});
