/**
 * The graph of one row of the Git log's table, in SVG: the pieces ./geometry.ts gives for the row (lines to the
 * neighbouring rows, arrows of long edges, a stub where older commits are not shown, the commit's node), with the
 * coordinates of its module comment. The colours are the theme's `--kit-graph-1` … `--kit-graph-8`; nodes are drawn
 * last, over the lines. A row wider than the cell is cut at its right edge, which fades out (a mask). The SVG is
 * hidden from screen readers: the row's name says what matters.
 */
import { LANE_WIDTH_PX, ROW_HEIGHT_PX } from './viewport';
import type { Piece, RowGeometry } from './geometry';
import type { ReactElement } from 'react';

/** The circle of a commit; `HEAD`'s is a ring of radius `NODE_RADIUS_PX + 1`. */
export const NODE_RADIUS_PX = 4;
export const LINE_WIDTH_PX = 1.5;
/** Colours of the graph in a theme (`--kit-graph-1` … `--kit-graph-8`). */
export const PALETTE_SIZE = 8;

const MIDDLE = ROW_HEIGHT_PX / 2;
/** How far the right edge of a cut row fades. */
const FADE_PX = 12;

const x = (col: number): number => col * LANE_WIDTH_PX + LANE_WIDTH_PX / 2;
/** A colour of the theme's palette for the companion's colour number. */
export const graphColor = (color: number): string =>
  `var(--kit-graph-${(((color % PALETTE_SIZE) + PALETTE_SIZE) % PALETTE_SIZE) + 1})`;

export interface GraphCellProps {
  row: number;
  /** Absent while the row's geometry cannot be computed yet: an empty cell. */
  geometry: RowGeometry | undefined;
  /** The cell's width (px): one for every drawn row. */
  width: number;
  /** The row is wider than the cell: its right edge fades. */
  clipped: boolean;
  /** What a stub says on hover. */
  stubTitles: { outside: string; boundary: string };
}

const line = (key: string, piece: Piece, x1: number, y1: number, x2: number, y2: number, dashed: boolean) => (
  <line
    key={key}
    x1={x1}
    y1={y1}
    x2={x2}
    y2={y2}
    stroke={graphColor(piece.color)}
    strokeWidth={LINE_WIDTH_PX}
    strokeDasharray={dashed ? '3 3' : undefined}
  />
);

const draw = (piece: Piece, i: number, row: number, titles: GraphCellProps['stubTitles']): ReactElement => {
  const at = x(piece.col);
  switch (piece.kind) {
    case 'down':
    case 'up': {
      const edge = `${piece.edge.up}-${piece.edge.down}`;
      return (
        <g key={i} data-edge={edge} data-piece={piece.kind}>
          {line(
            'l',
            piece,
            at,
            MIDDLE,
            x((piece.col + piece.toCol) / 2),
            piece.kind === 'down' ? ROW_HEIGHT_PX : 0,
            piece.dashed,
          )}
        </g>
      );
    }
    case 'arrowDown':
    case 'arrowUp': {
      const tip = piece.kind === 'arrowDown' ? ROW_HEIGHT_PX - 2 : 2;
      const back = piece.kind === 'arrowDown' ? tip - 3 : tip + 3;
      return (
        <g key={i} data-edge={`${piece.edge.up}-${piece.edge.down}`} data-piece={piece.kind} data-target={piece.target}>
          {line('l', piece, at, MIDDLE, at, tip, piece.dashed)}
          {line('a', piece, at, tip, at - 3, back, false)}
          {line('b', piece, at, tip, at + 3, back, false)}
        </g>
      );
    }
    case 'stubDown':
      return (
        <g key={i} data-piece="stubDown" data-stub={piece.reason}>
          <title>{piece.reason === 'outside' ? titles.outside : titles.boundary}</title>
          {line('l', piece, at, MIDDLE, at, ROW_HEIGHT_PX - 4, piece.reason === 'boundary')}
        </g>
      );
    case 'node':
      return piece.head ? (
        <g key={i} data-node={row} data-head="">
          <circle
            cx={at}
            cy={MIDDLE}
            r={NODE_RADIUS_PX + 1}
            fill="var(--background)"
            stroke={graphColor(piece.color)}
            strokeWidth={2}
          />
          <circle cx={at} cy={MIDDLE} r={2} fill={graphColor(piece.color)} />
        </g>
      ) : (
        <circle key={i} data-node={row} cx={at} cy={MIDDLE} r={NODE_RADIUS_PX} fill={graphColor(piece.color)} />
      );
  }
};

export const GraphCell = ({ row, geometry, width, clipped, stubTitles }: GraphCellProps): ReactElement => {
  const pieces = geometry?.pieces ?? [];
  // Lines first, then the nodes over them (the geometry puts its nodes last already; kept whatever the order).
  const lines = pieces.filter(p => p.kind !== 'node');
  const nodes = pieces.filter(p => p.kind === 'node');
  const drawn = [...lines, ...nodes].map((piece, i) => draw(piece, i, row, stubTitles));
  const fade = `graph-fade-${row}`;
  return (
    <svg
      className="kit-projects-log-graph-cell"
      width={width}
      height={ROW_HEIGHT_PX}
      aria-hidden="true"
      data-clipped={clipped ? '' : undefined}>
      {clipped ? (
        <>
          <defs>
            <linearGradient id={`${fade}-ramp`} gradientUnits="userSpaceOnUse" x1={width - FADE_PX} x2={width}>
              <stop offset="0" stopOpacity="1" />
              <stop offset="1" stopOpacity="0" />
            </linearGradient>
            <mask id={fade} className="kit-projects-log-graph-fade">
              <rect width={width} height={ROW_HEIGHT_PX} fill={`url(#${fade}-ramp)`} />
            </mask>
          </defs>
          <g mask={`url(#${fade})`}>{drawn}</g>
        </>
      ) : (
        drawn
      )}
    </svg>
  );
};
