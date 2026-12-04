/**
 * The geometry (./geometry.ts) on rows as a companion sends them for G-REAL: rows 0…9 as the geometry's table has them.
 * Once from the layout laid out here (the demo's and the scripted companion's, ../../../projects/demo/graph.ts), and
 * once from the companion's own vector (`vectors/git.graph.rows.json`, the window `start: 0, count: 10` taken from a
 * real server on G-REAL) — which comes with the contract's copy (scripts/contract-sync.mjs); until then that one has
 * nothing to read and is skipped.
 */
import { G_REAL, namedModel } from './fakeGraph';
import { byLaneGeometry } from './geometry';
import { describe, expect, it } from 'vitest';
import type { Piece } from './geometry';
import type { GraphRow } from './types';

interface Vector {
  request?: { params?: { start?: number; count?: number } };
  response?: { result?: { rows?: GraphRow[] } };
}
const VECTORS = Object.values(
  import.meta.glob<Vector[]>('../../../projects/api/companion-api-v1/vectors/git.graph.rows.json', {
    eager: true,
    import: 'default',
  }),
);
const fromVector = VECTORS[0]?.find(v => v.request?.params?.start === 0 && v.request.params.count === 10)?.response
  ?.result?.rows;

const describePiece = (piece: Piece): string => {
  switch (piece.kind) {
    case 'node':
      return `node@${piece.col}`;
    case 'up':
    case 'down':
      return `${piece.kind} ${piece.col}→${piece.toCol}`;
    case 'stubDown':
      return `stubDown@${piece.col}`;
    case 'arrowUp':
    case 'arrowDown':
      return `${piece.kind}@${piece.col}→${piece.target}`;
  }
};

/** Rows 0…9 of G-REAL from these rows, against the geometry's table. */
const check = (rows: readonly GraphRow[]): void => {
  const byRow = new Map(rows.map(row => [row.row, row]));
  const geometry = byLaneGeometry.rows({ total: G_REAL.length, get: r => byRow.get(r) }, 0, 10);
  expect([...geometry.keys()]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const elements = (row: number) => new Set(geometry.get(row)!.pieces.map(p => p.col)).size;
  expect(geometry.get(0)!.pieces.map(describePiece).sort()).toEqual(['down 0→0', 'down 0→1', 'node@0']);
  expect(elements(1)).toBe(2);
  expect(geometry.get(1)!.pieces.map(describePiece)).toContain('arrowDown@1→37');
  expect(elements(2)).toBe(4);
  expect(geometry.get(2)!.nodeCol).toBe(3);
};

describe('the geometry on G-REAL as a companion sends it', () => {
  it('from the layout laid out here (the demo’s, the scripted companion’s)', () => {
    const model = namedModel(G_REAL);
    check(Array.from({ length: 40 }, (_, r) => model.row(r)));
  });

  it.skipIf(!fromVector)('geometry_on_real_vectors: from the companion’s vector, window start 0, count 10', () => {
    check(fromVector!);
  });
});
