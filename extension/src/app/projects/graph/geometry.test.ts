/**
 * The columns and pieces of graph rows (./geometry.ts) on hand-made graphs: which elements a row has and in which
 * column, which pieces it draws, whose colour they take; long edges drawn only at their ends with arrows; nothing for a
 * row whose neighbourhood has not arrived. Cost is counted (rows read, comparisons), never timed.
 */
import { LONG_EDGE_ROWS, byLaneGeometry, byLaneGeometryWith, longEdgeRowsOf } from './geometry';
import { describe, expect, it } from 'vitest';
import type { GraphGeometry, Piece, RowGeometry, RowSource, Work } from './geometry';
import type { GraphRef, GraphRow } from './types';

/** A commit, its parents by name, and what differs from a plain row (`dashed` names parents reached by a dashed edge). */
type Commit = [name: string, parents: string[], extra?: Partial<GraphRow> & { dashed?: string[] }];

interface Graph {
  rows: GraphRow[];
  names: string[];
}

/**
 * Builds the rows from a list of commits, top first: parents with their rows, lanes and colours, `longChildren` the
 * children `L` rows above or more, `children` their number. Colours come from `keys` by name, else a number of the row's
 * own, so a piece's colour tells whose it is.
 */
const rowsOf = (
  spec: Commit[],
  lanes: Record<string, number>,
  keys: Record<string, number> = {},
  L = LONG_EDGE_ROWS,
) => {
  const names = spec.map(([name]) => name);
  const at = new Map(names.map((name, row) => [name, row]));
  const colorOf = (name: string) => keys[name] ?? 100 + (at.get(name) ?? 0);
  const rows: GraphRow[] = spec.map(([name, parents, extra], row) => {
    const { dashed = [], ...rest } = extra ?? {};
    return {
      row,
      sha: `${row}`.padStart(40, '0'),
      short: `${row}`.padStart(7, '0'),
      summary: name,
      author: 'someone',
      mine: false,
      timeMs: 0,
      lane: lanes[name],
      color: colorOf(name),
      parents: parents.map(p => ({
        row: at.get(p) ?? -1,
        lane: lanes[p],
        color: colorOf(p),
        dashed: dashed.includes(p),
      })),
      longChildren: [],
      children: 0,
      parentCount: parents.length,
      outside: 0,
      boundary: false,
      onHead: false,
      refs: [],
      refsMore: 0,
      edgesMore: 0,
      ...rest,
    };
  });
  for (const child of rows) {
    for (const edge of child.parents) {
      const parent = rows[edge.row];
      parent.children += 1;
      if (edge.row - child.row >= L) {
        parent.longChildren.push({ row: child.row, lane: child.lane, color: child.color, dashed: edge.dashed });
      }
    }
  }
  return { rows, names };
};

const sourceOf = (rows: GraphRow[], arrived: (row: number) => boolean = () => true): RowSource => ({
  total: rows.length,
  get: row => (arrived(row) ? rows[row] : undefined),
});

const layout = (graph: Graph, geometry: GraphGeometry = byLaneGeometry) =>
  geometry.rows(sourceOf(graph.rows), 0, graph.rows.length);

/** A piece in the step's notation: `node@0`, `down 0->1 to F2`, `up 1->0 from M`, `up 0->0 M-C`, `arrowDown@1 M-f1 to 33`. */
const said = (piece: Piece, row: number, names: string[]): string => {
  if (piece.kind === 'node') return `node@${piece.col}`;
  if (piece.kind === 'stubDown') return `stubDown@${piece.col} ${piece.reason}`;
  const edge = `${names[piece.edge.up]}-${names[piece.edge.down]}`;
  if ('target' in piece) return `${piece.kind}@${piece.col} ${edge} to ${piece.target}`;
  const move = `${piece.kind} ${piece.col}->${piece.toCol}`;
  if (piece.kind === 'down' && piece.edge.up === row) return `${move} to ${names[piece.edge.down]}`;
  if (piece.kind === 'up' && piece.edge.down === row) return `${move} from ${names[piece.edge.up]}`;
  return `${move} ${edge}`;
};

/** The row's elements by column, read from its pieces: `node`, or the edge `U-D`. */
const elementsOf = (geometry: RowGeometry, names: string[]): string[] => {
  const byCol = new Map<number, Set<string>>();
  for (const piece of geometry.pieces) {
    const own =
      piece.kind === 'node' ||
      piece.kind === 'stubDown' ||
      (piece.kind === 'down' && piece.edge.up === geometry.row) ||
      (piece.kind === 'up' && piece.edge.down === geometry.row);
    const label = own ? 'node' : `${names[piece.edge.up]}-${names[piece.edge.down]}`;
    byCol.set(piece.col, (byCol.get(piece.col) ?? new Set()).add(label));
  }
  const cols = [...byCol.keys()].sort((a, b) => a - b);
  expect(cols).toEqual(cols.map((_, i) => i));
  return cols.map(col => [...(byCol.get(col) ?? [])].join(' + '));
};

type Expected = Record<number, [elements: string[], pieces: string[]]>;

const expectRows = (graph: Graph, expected: Expected) => {
  const result = layout(graph);
  expect(result.size).toBe(graph.rows.length);
  for (const [key, [elements, pieces]] of Object.entries(expected)) {
    const row = Number(key);
    const geometry = result.get(row);
    if (!geometry) throw new Error(`row ${row} missing`);
    const at = `row ${row} ${graph.names[row]}`;
    expect(elementsOf(geometry, graph.names), at).toEqual(elements);
    expect(geometry.nodeCol, at).toBe(elements.indexOf('node'));
    expect(geometry.pieces.map(piece => said(piece, row, graph.names)).sort(), at).toEqual([...pieces].sort());
  }
  expectPaint(graph, result);
};

/** Whose colour every piece has (4.3) and that an edge's pieces are dashed exactly when the edge is. */
const expectPaint = (graph: Graph, result: Map<number, RowGeometry>) => {
  for (const [row, geometry] of result) {
    for (const piece of geometry.pieces) {
      if (piece.kind === 'node' || piece.kind === 'stubDown') {
        expect(piece.color).toBe(graph.rows[row].color);
        continue;
      }
      const up = graph.rows[piece.edge.up];
      const down = graph.rows[piece.edge.down];
      const edge = up.parents.find(e => e.row === piece.edge.down);
      expect(piece.color, `${said(piece, row, graph.names)} in row ${row}`).toBe(
        up.lane > down.lane ? up.color : down.color,
      );
      expect(piece.dashed).toBe(edge?.dashed);
    }
  }
};

const G1 = () =>
  rowsOf(
    [
      ['M', ['C', 'F2']],
      ['F2', ['F1']],
      ['C', ['B']],
      ['F1', ['B']],
      ['B', ['A']],
      ['A', []],
    ],
    { M: 1, F2: 2, C: 1, F1: 2, B: 1, A: 1 },
  );

const G3 = () =>
  rowsOf(
    [
      ['O', ['A1', 'B1', 'C1']],
      ['C1', ['R']],
      ['B1', ['R']],
      ['A1', ['R']],
      ['R', []],
    ],
    { O: 1, C1: 3, B1: 2, A1: 1, R: 1 },
  );

/** M with first parent m1 and second f1; m1 … m32 a chain to B; f1 to B. The edge M→f1 is 33 rows long. */
const G5 = (extra: Partial<Record<string, Commit[2]>> = {}) => {
  const spec: Commit[] = [['M', ['m1', 'f1'], extra.M]];
  for (let i = 1; i <= 32; i++) spec.push([`m${i}`, [i < 32 ? `m${i + 1}` : 'B']]);
  spec.push(['f1', ['B'], extra.f1], ['B', []]);
  const lanes: Record<string, number> = Object.fromEntries(spec.map(([name]) => [name, 1]));
  return rowsOf(spec, { ...lanes, f1: 2 });
};

/** An edge `length` rows long from M (row 0) to F, beside a chain m1 … m(length − 1); both reach B. */
const spanOf = (length: number, L = LONG_EDGE_ROWS, geometry: GraphGeometry = byLaneGeometry) => {
  const spec: Commit[] = [['M', ['m1', 'F']]];
  for (let i = 1; i < length; i++) spec.push([`m${i}`, [i < length - 1 ? `m${i + 1}` : 'B']]);
  spec.push(['F', ['B']], ['B', []]);
  const lanes: Record<string, number> = Object.fromEntries(spec.map(([name]) => [name, 1]));
  const graph = rowsOf(spec, { ...lanes, F: 2 }, {}, L);
  const result = layout(graph, geometry);
  expectPaint(graph, result);
  /** The pieces of the edge M→F, by row. */
  const pieces = new Map<number, string[]>();
  for (const [row, { pieces: all }] of result) {
    const of = all.filter(p => 'edge' in p && p.edge.up === 0 && p.edge.down === length);
    if (of.length) pieces.set(row, of.map(p => said(p, row, graph.names)).sort());
  }
  return pieces;
};

describe('byLaneGeometry: hand-made graphs', () => {
  it('G1 merge', () => {
    const graph = G1();
    expectRows(graph, {
      0: [['node'], ['node@0', 'down 0->0 to C', 'down 0->1 to F2']],
      1: [
        ['M-C', 'node'],
        ['up 0->0 M-C', 'down 0->0 M-C', 'node@1', 'down 1->1 to F1', 'up 1->0 from M'],
      ],
      2: [
        ['node', 'F2-F1'],
        ['node@0', 'down 0->0 to B', 'up 0->0 from M', 'up 1->1 F2-F1', 'down 1->1 F2-F1'],
      ],
      3: [
        ['C-B', 'node'],
        ['up 0->0 C-B', 'down 0->0 C-B', 'node@1', 'down 1->0 to B', 'up 1->1 from F2'],
      ],
      4: [['node'], ['node@0', 'down 0->0 to A', 'up 0->0 from C', 'up 0->1 from F1']],
      5: [['node'], ['node@0', 'up 0->0 from B']],
    });
    const top = layout(graph).get(0)?.pieces ?? [];
    const toF2 = top.find(p => p.kind === 'down' && p.edge.down === 1);
    const toC = top.find(p => p.kind === 'down' && p.edge.down === 2);
    // The second parent's lane (2) is greater than M's (1): the edge takes F2's colour; with equal lanes, the parent's.
    expect(toF2?.color).toBe(graph.rows[1].color);
    expect(toC?.color).toBe(graph.rows[2].color);
  });

  it('G2 criss-cross', () => {
    expectRows(
      rowsOf(
        [
          ['X', ['P', 'Q']],
          ['Y', ['Q', 'P']],
          ['P', ['R']],
          ['Q', ['R']],
          ['R', []],
        ],
        { X: 1, Y: 3, P: 1, Q: 2, R: 1 },
      ),
      {
        0: [['node'], ['node@0', 'down 0->0 to P', 'down 0->1 to Q']],
        1: [
          ['X-P', 'X-Q', 'node'],
          [
            'up 0->0 X-P',
            'down 0->0 X-P',
            'up 1->0 X-Q',
            'down 1->1 X-Q',
            'node@2',
            'down 2->2 to Q',
            'down 2->0 to P',
          ],
        ],
        2: [
          ['node', 'X-Q', 'Y-Q'],
          [
            'node@0',
            'down 0->0 to R',
            'up 0->0 from X',
            'up 0->2 from Y',
            'up 1->1 X-Q',
            'down 1->1 X-Q',
            'up 2->2 Y-Q',
            'down 2->1 Y-Q',
          ],
        ],
        3: [
          ['P-R', 'node'],
          ['up 0->0 P-R', 'down 0->0 P-R', 'node@1', 'down 1->0 to R', 'up 1->1 from X', 'up 1->2 from Y'],
        ],
        4: [['node'], ['node@0', 'up 0->0 from P', 'up 0->1 from Q']],
      },
    );
  });

  it('G3 octopus', () => {
    expectRows(G3(), {
      0: [['node'], ['node@0', 'down 0->0 to A1', 'down 0->1 to B1', 'down 0->2 to C1']],
      1: [
        ['O-A1', 'O-B1', 'node'],
        [
          'up 0->0 O-A1',
          'down 0->0 O-A1',
          'up 1->0 O-B1',
          'down 1->1 O-B1',
          'node@2',
          'down 2->2 to R',
          'up 2->0 from O',
        ],
      ],
      2: [
        ['O-A1', 'node', 'C1-R'],
        [
          'up 0->0 O-A1',
          'down 0->0 O-A1',
          'node@1',
          'down 1->1 to R',
          'up 1->1 from O',
          'up 2->2 C1-R',
          'down 2->2 C1-R',
        ],
      ],
      3: [
        ['node', 'B1-R', 'C1-R'],
        [
          'node@0',
          'down 0->0 to R',
          'up 0->0 from O',
          'up 1->1 B1-R',
          'down 1->0 B1-R',
          'up 2->2 C1-R',
          'down 2->0 C1-R',
        ],
      ],
      4: [['node'], ['node@0', 'up 0->0 from A1', 'up 0->1 from B1', 'up 0->2 from C1']],
    });
  });

  it('G4 two unconnected pieces', () => {
    expectRows(
      rowsOf(
        [
          ['P2', ['P1']],
          ['M1', ['M0']],
          ['P1', []],
          ['M0', []],
        ],
        { P2: 2, M1: 1, P1: 2, M0: 1 },
      ),
      {
        0: [['node'], ['node@0', 'down 0->1 to P1']],
        1: [
          ['node', 'P2-P1'],
          ['node@0', 'down 0->0 to M0', 'up 1->0 P2-P1', 'down 1->1 P2-P1'],
        ],
        2: [
          ['M1-M0', 'node'],
          ['up 0->0 M1-M0', 'down 0->0 M1-M0', 'node@1', 'up 1->1 from P2'],
        ],
        3: [['node'], ['node@0', 'up 0->0 from M1']],
      },
    );
  });

  it('G4b two roots of one merge', () => {
    expectRows(
      rowsOf(
        [
          ['J', ['K', 'L']],
          ['K', []],
          ['L', []],
        ],
        { J: 1, K: 1, L: 2 },
      ),
      {
        0: [['node'], ['node@0', 'down 0->0 to K', 'down 0->1 to L']],
        1: [
          ['node', 'J-L'],
          ['node@0', 'up 0->0 from J', 'up 1->0 J-L', 'down 1->0 J-L'],
        ],
        2: [['node'], ['node@0', 'up 0->1 from J']],
      },
    );
  });

  it('G6 an edge left of a node of the same lane', () => {
    expectRows(
      rowsOf(
        [
          ['W', ['V']],
          ['M', ['V', 'T']],
          ['T', ['V']],
          ['V', []],
        ],
        { W: 1, M: 2, T: 2, V: 1 },
      ),
      {
        0: [['node'], ['node@0', 'down 0->0 to V']],
        1: [
          ['W-V', 'node'],
          ['up 0->0 W-V', 'down 0->0 W-V', 'node@1', 'down 1->1 to V', 'down 1->2 to T'],
        ],
        2: [
          ['W-V', 'M-V', 'node'],
          [
            'up 0->0 W-V',
            'down 0->0 W-V',
            'up 1->1 M-V',
            'down 1->0 M-V',
            'node@2',
            'down 2->0 to V',
            'up 2->1 from M',
          ],
        ],
        3: [['node'], ['node@0', 'up 0->0 from W', 'up 0->1 from M', 'up 0->2 from T']],
      },
    );
  });

  it('G5 a long edge of 33 rows: drawn at its ends with arrows, no column between', () => {
    const graph = G5();
    const expected: Expected = {
      0: [['node'], ['node@0', 'down 0->0 to m1', 'down 0->1 to f1']],
      1: [
        ['node', 'M-f1'],
        ['node@0', 'down 0->0 to m2', 'up 0->0 from M', 'up 1->0 M-f1', 'arrowDown@1 M-f1 to 33'],
      ],
      32: [
        ['node', 'M-f1'],
        ['node@0', 'down 0->0 to B', 'up 0->0 from m31', 'arrowUp@1 M-f1 to 0', 'down 1->1 M-f1'],
      ],
      33: [
        ['m32-B', 'node'],
        ['up 0->0 m32-B', 'down 0->0 m32-B', 'node@1', 'down 1->0 to B', 'up 1->1 from M'],
      ],
      34: [['node'], ['node@0', 'up 0->0 from m32', 'up 0->1 from f1']],
    };
    for (let i = 2; i <= 31; i++)
      expected[i] = [['node'], ['node@0', `down 0->0 to m${i + 1}`, `up 0->0 from m${i - 1}`]];
    expectRows(graph, expected);
    const result = layout(graph);
    for (let i = 2; i <= 31; i++) expect(result.get(i)?.width).toBe(1);
    expect(result.get(1)?.width).toBe(2);
    expect(result.get(32)?.width).toBe(2);
  });

  it('G-REAL 49 rows, the companion’s graph in date order', () => {
    const c = (i: number) => `c${String(i).padStart(2, '0')}`;
    const spec: Commit[] = [
      ['M2', ['O', 'L1']],
      ['O', [c(37), 'a1', 'b1', 'c1']],
      ['c1', [c(37)]],
      ['b1', [c(37)]],
      ['a1', [c(37)]],
    ];
    for (let i = 37; i >= 6; i--) spec.push([c(i), [i > 6 ? c(i - 1) : 'M1']]);
    spec.push(
      ['L1', ['M1']],
      ['M1', [c(5), 'f2']],
      [c(5), [c(4)]],
      ['f2', ['f1']],
      [c(4), [c(3)]],
      ['f1', [c(3)]],
      ['p2', ['p1']],
      [c(3), [c(2)]],
      ['p1', []],
      [c(2), [c(1)]],
      [c(1), [c(0)]],
      [c(0), []],
    );
    const lanes: Record<string, number> = Object.fromEntries(spec.map(([name]) => [name, 1]));
    Object.assign(lanes, { M2: 6, L1: 6, f2: 2, f1: 2, a1: 3, b1: 4, c1: 5, p2: 7, p1: 7 });
    const graph = rowsOf(spec, lanes);
    expect(graph.rows.length).toBe(49);

    const expected: Expected = {
      0: [['node'], ['node@0', 'down 0->0 to O', 'down 0->1 to L1']],
      1: [
        ['node', 'M2-L1'],
        [
          'node@0',
          'down 0->0 to c37',
          'down 0->1 to a1',
          'down 0->2 to b1',
          'down 0->3 to c1',
          'up 0->0 from M2',
          'up 1->0 M2-L1',
          'arrowDown@1 M2-L1 to 37',
        ],
      ],
      2: [
        ['O-c37', 'O-a1', 'O-b1', 'node'],
        [
          'up 0->0 O-c37',
          'down 0->0 O-c37',
          'up 1->0 O-a1',
          'down 1->1 O-a1',
          'up 2->0 O-b1',
          'down 2->2 O-b1',
          'node@3',
          'down 3->3 to c37',
          'up 3->0 from O',
        ],
      ],
      3: [
        ['O-c37', 'O-a1', 'node', 'c1-c37'],
        [
          'up 0->0 O-c37',
          'down 0->0 O-c37',
          'up 1->1 O-a1',
          'down 1->1 O-a1',
          'node@2',
          'down 2->2 to c37',
          'up 2->2 from O',
          'up 3->3 c1-c37',
          'down 3->3 c1-c37',
        ],
      ],
      4: [
        ['O-c37', 'node', 'b1-c37', 'c1-c37'],
        [
          'up 0->0 O-c37',
          'down 0->0 O-c37',
          'node@1',
          'down 1->0 to c37',
          'up 1->1 from O',
          'up 2->2 b1-c37',
          'down 2->0 b1-c37',
          'up 3->3 c1-c37',
          'down 3->0 c1-c37',
        ],
      ],
      5: [
        ['node'],
        ['node@0', 'down 0->0 to c36', 'up 0->0 from O', 'up 0->1 from a1', 'up 0->2 from b1', 'up 0->3 from c1'],
      ],
      36: [
        ['node', 'M2-L1'],
        ['node@0', 'down 0->0 to M1', 'up 0->0 from c07', 'arrowUp@1 M2-L1 to 0', 'down 1->1 M2-L1'],
      ],
      37: [
        ['c06-M1', 'node'],
        ['up 0->0 c06-M1', 'down 0->0 c06-M1', 'node@1', 'down 1->0 to M1', 'up 1->1 from M2'],
      ],
      38: [['node'], ['node@0', 'down 0->0 to c05', 'down 0->1 to f2', 'up 0->0 from c06', 'up 0->1 from L1']],
      39: [
        ['node', 'M1-f2'],
        ['node@0', 'down 0->0 to c04', 'up 0->0 from M1', 'up 1->0 M1-f2', 'down 1->1 M1-f2'],
      ],
      40: [
        ['c05-c04', 'node'],
        ['up 0->0 c05-c04', 'down 0->0 c05-c04', 'node@1', 'down 1->1 to f1', 'up 1->1 from M1'],
      ],
      41: [
        ['node', 'f2-f1'],
        ['node@0', 'down 0->0 to c03', 'up 0->0 from c05', 'up 1->1 f2-f1', 'down 1->1 f2-f1'],
      ],
      42: [
        ['c04-c03', 'node'],
        ['up 0->0 c04-c03', 'down 0->0 c04-c03', 'node@1', 'down 1->1 to c03', 'up 1->1 from f2'],
      ],
      43: [
        ['c04-c03', 'f1-c03', 'node'],
        ['up 0->0 c04-c03', 'down 0->0 c04-c03', 'up 1->1 f1-c03', 'down 1->0 f1-c03', 'node@2', 'down 2->1 to p1'],
      ],
      44: [
        ['node', 'p2-p1'],
        ['node@0', 'down 0->0 to c02', 'up 0->0 from c04', 'up 0->1 from f1', 'up 1->2 p2-p1', 'down 1->1 p2-p1'],
      ],
      45: [
        ['c03-c02', 'node'],
        ['up 0->0 c03-c02', 'down 0->0 c03-c02', 'node@1', 'up 1->1 from p2'],
      ],
      46: [['node'], ['node@0', 'down 0->0 to c01', 'up 0->0 from c03']],
      47: [['node'], ['node@0', 'down 0->0 to c00', 'up 0->0 from c02']],
      48: [['node'], ['node@0', 'up 0->0 from c01']],
    };
    // Rows 6 … 35: c36 … c07, a chain in one column.
    for (let row = 6; row <= 35; row++) {
      const i = 37 - (row - 5);
      expected[row] = [['node'], ['node@0', `down 0->0 to ${c(i - 1)}`, `up 0->0 from ${c(i + 1)}`]];
    }
    expectRows(graph, expected);
  });
});

describe('byLaneGeometry: neighbourhood, lengths, marks', () => {
  it('missing_neighbourhood_gives_nothing', () => {
    const graph = G5();
    const result = byLaneGeometry.rows(
      sourceOf(graph.rows, row => row <= 20),
      0,
      graph.rows.length,
    );
    // Row r needs row r + 2.
    expect([...result.keys()].sort((a, b) => a - b)).toEqual(Array.from({ length: 19 }, (_, i) => i));
    const full = layout(graph);
    for (const [row, geometry] of result) expect(geometry).toEqual(full.get(row));
  });

  it('missing_top_gives_nothing', () => {
    const graph = G5();
    const rows = (arrived: (row: number) => boolean) =>
      byLaneGeometry.rows(sourceOf(graph.rows, arrived), 0, graph.rows.length);
    // Row r needs r − 30 … r + 2: with rows 10 … 34 only, no row has its neighbourhood.
    expect(rows(row => row >= 10).size).toBe(0);
    // Rows 3 … 9 arrive: 33 and 34 have theirs; 31 and 32 still need rows 1 … 2.
    const keys = (result: Map<number, RowGeometry>) => [...result.keys()].sort((a, b) => a - b);
    const without12 = rows(row => row >= 3);
    expect(keys(without12)).toEqual([33, 34]);
    // Rows 1 … 2 arrive too: rows 31 and 32 have theirs; row 30 still misses row 0.
    const later = rows(row => row >= 1);
    expect(keys(later)).toEqual([31, 32, 33, 34]);
    const full = layout(graph);
    for (const [row, geometry] of [...without12, ...later]) expect(geometry).toEqual(full.get(row));
  });

  it('edge_of_29_rows_is_short', () => {
    const pieces = spanOf(29);
    // Seen in each of the 28 rows between its ends, in column 1, joined to the rows around it: no arrow.
    expect([...pieces.keys()].sort((a, b) => a - b)).toEqual(Array.from({ length: 30 }, (_, i) => i));
    for (let row = 1; row <= 28; row++) {
      const of = pieces.get(row) ?? [];
      expect(of.length).toBe(2);
      expect(of.some(p => p.startsWith('arrow'))).toBe(false);
    }
  });

  it('edge_of_30_rows_is_long', () => {
    const pieces = spanOf(30);
    expect([...pieces.keys()].sort((a, b) => a - b)).toEqual([0, 1, 29, 30]);
    expect(pieces.get(1)).toEqual(['arrowDown@1 M-F to 30', 'up 1->0 M-F']);
    expect(pieces.get(29)).toEqual(['arrowUp@1 M-F to 0', 'down 1->1 M-F']);
  });

  it('long_edge_rows_from_welcome', () => {
    expect(longEdgeRowsOf({ graphLongEdgeRows: 5, maxTextBytes: 1 })).toBe(5);
    expect(longEdgeRowsOf(undefined)).toBe(LONG_EDGE_ROWS);
    expect(longEdgeRowsOf({})).toBe(LONG_EDGE_ROWS);
    expect(longEdgeRowsOf({ graphLongEdgeRows: '5' })).toBe(LONG_EDGE_ROWS);
    expect(longEdgeRowsOf({ graphLongEdgeRows: 1 })).toBe(LONG_EDGE_ROWS);
    const L = longEdgeRowsOf({ graphLongEdgeRows: 5 });
    const long = spanOf(5, L, byLaneGeometryWith(L));
    expect([...long.keys()].sort((a, b) => a - b)).toEqual([0, 1, 4, 5]);
    expect(long.get(1)).toEqual(['arrowDown@1 M-F to 5', 'up 1->0 M-F']);
    expect(long.get(4)).toEqual(['arrowUp@1 M-F to 0', 'down 1->1 M-F']);
    // The same edge with the default length is short.
    expect([...spanOf(5).values()].flat().some(p => p.startsWith('arrow'))).toBe(false);
  });

  it('stub_for_outside and stub_for_boundary', () => {
    const graph = rowsOf(
      [
        ['A', ['B']],
        ['B', [], { outside: 1 }],
        ['C', [], { boundary: true }],
        ['D', [], { outside: 2, boundary: true }],
      ],
      { A: 1, B: 1, C: 1, D: 1 },
    );
    const result = layout(graph);
    const stubs = (row: number) =>
      (result.get(row)?.pieces ?? []).filter(p => p.kind === 'stubDown').map(p => said(p, row, graph.names));
    expect(stubs(0)).toEqual([]);
    expect(stubs(1)).toEqual(['stubDown@0 outside']);
    expect(stubs(2)).toEqual(['stubDown@0 boundary']);
    expect(stubs(3)).toEqual(['stubDown@0 outside']);
    expectPaint(graph, result);
  });

  it('head_ring', () => {
    const head: GraphRef = { name: 'HEAD', kind: 'head', current: true };
    const main: GraphRef = { name: 'main', kind: 'local', current: true };
    const graph = rowsOf(
      [
        ['A', ['B'], { refs: [main] }],
        ['B', [], { refs: [main, head] }],
      ],
      { A: 1, B: 1 },
    );
    const result = layout(graph);
    const node = (row: number) => result.get(row)?.pieces.find(p => p.kind === 'node');
    expect(node(0)).toMatchObject({ kind: 'node', head: false });
    expect(node(1)).toMatchObject({ kind: 'node', head: true });
  });

  it('dashed_pieces', () => {
    // A short edge through a row and a long one with arrows: every piece of each is dashed, in every row it is drawn.
    const short = G1();
    short.rows[0].parents[0].dashed = true;
    const shortResult = layout(short);
    expectPaint(short, shortResult);
    const ofMC = [...shortResult.values()].flatMap(g =>
      g.pieces.filter(p => 'edge' in p && p.edge.down === 2 && p.edge.up === 0),
    );
    expect(ofMC.map(p => p.kind).sort()).toEqual(['down', 'down', 'up', 'up']);
    expect(ofMC.every(p => 'dashed' in p && p.dashed)).toBe(true);

    const long = G5({ M: { dashed: ['f1'] } });
    const longResult = layout(long);
    expectPaint(long, longResult);
    const ofMf1 = [...longResult.values()].flatMap(g =>
      g.pieces.filter(p => 'edge' in p && p.edge.up === 0 && p.edge.down === 33),
    );
    expect(ofMf1.map(p => p.kind).sort()).toEqual(['arrowDown', 'arrowUp', 'down', 'down', 'up', 'up']);
    expect(ofMf1.every(p => 'dashed' in p && p.dashed)).toBe(true);
  });

  it('width_rule', () => {
    // G3 row 0: `down 0->2` reaches the middle 1, so m = 1 and the row is 2 columns wide.
    const row0 = layout(G3()).get(0);
    expect(row0?.width).toBe(2);
    const g1 = layout(G1());
    expect(g1.get(0)?.width).toBe(2);
    expect(g1.get(5)?.width).toBe(1);
  });

  it('edges left out of the lists are not drawn and nothing fails', () => {
    // The companion left M out of f1's long children (edgesMore): the edge keeps its arrow below M only.
    const graph = G5({ f1: { edgesMore: 1 } });
    graph.rows[33].longChildren = [];
    const result = layout(graph);
    expect(result.size).toBe(graph.rows.length);
    const ofMf1 = (row: number) =>
      (result.get(row)?.pieces ?? [])
        .filter(p => 'edge' in p && p.edge.up === 0 && p.edge.down === 33)
        .map(p => p.kind);
    expect(ofMf1(1).sort()).toEqual(['arrowDown', 'up']);
    expect(ofMf1(32)).toEqual([]);
    expect(ofMf1(33)).toEqual([]);
  });

  it('an empty snapshot and a window outside the rows give nothing', () => {
    expect(byLaneGeometry.rows(sourceOf([]), 0, 100).size).toBe(0);
    const graph = G1();
    expect(byLaneGeometry.rows(sourceOf(graph.rows), 6, 20).size).toBe(0);
    expect([...byLaneGeometry.rows(sourceOf(graph.rows), -5, 2).keys()]).toEqual([0, 1]);
  });
});

describe('byLaneGeometry: cost by counts', () => {
  /** 1000 rows: a chain, and every fifth row also has a parent 7 rows below it (a branch of 7 rows). */
  const branched = () => {
    const spec: Commit[] = [];
    const lanes: Record<string, number> = {};
    for (let r = 0; r < 1000; r++) {
      const parents = r < 999 ? [`r${r + 1}`] : [];
      if (r % 5 === 0 && r + 7 < 1000) parents.push(`r${r + 7}`);
      spec.push([`r${r}`, parents]);
      lanes[`r${r}`] = 1 + (r % 7 === 3 ? 1 : 0);
    }
    return rowsOf(spec, lanes);
  };

  it('reads_are_bounded_per_row', () => {
    const graph = branched();
    const work: Work = { reads: 0, compares: 0 };
    const result = byLaneGeometry.rows(sourceOf(graph.rows), 400, 500, work);
    expect(result.size).toBe(100);
    expect(work.reads).toBeLessThanOrEqual((100 + 2) * 30);
  });

  it('elements_are_computed_once', () => {
    const graph = branched();
    const work: Work = { reads: 0, compares: 0 };
    byLaneGeometry.rows(sourceOf(graph.rows), 400, 500, work);
    // A row needs its neighbours' elements too; found again for each row, that would be 3 × 100 × 29 reads.
    expect(work.reads).toBeLessThan(3 * 100 * 29);
  });

  it('compares_are_bounded', () => {
    // O merges 40 parents, each a row of its own lane, all back into R; a chain below.
    const spec: Commit[] = [];
    const lanes: Record<string, number> = { O: 1, R: 1 };
    const parents = Array.from({ length: 40 }, (_, i) => `P${i + 1}`);
    spec.push(['O', parents]);
    for (let i = 40; i >= 1; i--) {
      spec.push([`P${i}`, ['R']]);
      lanes[`P${i}`] = i;
    }
    spec.push(['R', ['c1']]);
    for (let i = 1; i <= 20; i++) {
      spec.push([`c${i}`, i < 20 ? [`c${i + 1}`] : []]);
      lanes[`c${i}`] = 1;
    }
    const graph = rowsOf(spec, lanes);
    const work: Work = { reads: 0, compares: 0 };
    const result = byLaneGeometry.rows(sourceOf(graph.rows), 0, 50, work);
    expect(result.size).toBe(50);
    expect(result.get(0)?.pieces.filter(p => p.kind === 'down').length).toBe(40);
    expect(result.get(41)?.pieces.filter(p => p.kind === 'up').length).toBe(40);
    expect(work.compares).toBeLessThanOrEqual(50 * 42 * Math.ceil(Math.log2(42)) * 2);
  });
});
