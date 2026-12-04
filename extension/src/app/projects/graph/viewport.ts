/**
 * What the graph's table shows of its rows, as pure numbers: which rows are seen and which are drawn (the seen ones and
 * `OVERSCAN_ROWS` around them), how wide the graph's cell is, which columns fit the view, and where to scroll to show
 * a row. The table (./GraphTable.tsx) draws only the drawn rows over a spacer as tall as all of them.
 */
import { MAX_GRAPH_COLUMNS } from './geometry';

/** A row of the table, in pixels. */
export const ROW_HEIGHT_PX = 24;
/** A column of the graph, in pixels. */
export const LANE_WIDTH_PX = 16;
/** Rows drawn beyond the seen ones, above and below. */
export const OVERSCAN_ROWS = 10;

/** A column of the table: the graph with its labels and subject, who, when, the hash. */
export type Column = 'commit' | 'author' | 'date' | 'hash';

/** Below these widths of the view (px) a column goes: the hash first, then who, then when. */
export const HIDE_HASH_BELOW_PX = 640;
export const HIDE_AUTHOR_BELOW_PX = 520;
export const HIDE_DATE_BELOW_PX = 420;

export interface Rows {
  /** The first and the last row seen; `last < first` when none is. */
  first: number;
  last: number;
  /** The first and the last row drawn; `drawLast < drawFirst` when none is. */
  drawFirst: number;
  drawLast: number;
}

/** The rows seen in a view of `height` px scrolled by `scrollTop`, and the rows drawn around them. */
export const viewportRows = (scrollTop: number, height: number, rows: number): Rows => {
  const top = Math.max(0, scrollTop);
  const first = Math.min(Math.max(0, rows - 1), Math.floor(top / ROW_HEIGHT_PX));
  const last = Math.min(rows - 1, Math.floor((top + height - 1) / ROW_HEIGHT_PX));
  return {
    first,
    last,
    drawFirst: Math.max(0, first - OVERSCAN_ROWS),
    drawLast: Math.min(rows - 1, Math.max(last, first - 1) + OVERSCAN_ROWS),
  };
};

/** How many whole rows the view shows. */
export const seenRows = (height: number): number => Math.max(0, Math.floor(height / ROW_HEIGHT_PX));

/** The rows PageUp and PageDown move by. */
export const pageRows = (height: number): number => Math.max(1, seenRows(height) - 1);

/**
 * The graph cell's width (px), one for every drawn row: the widest geometry among them, at most `MAX_GRAPH_COLUMNS`
 * columns; rows whose geometry has not come are left out.
 */
export const graphCellWidth = (widths: Iterable<number>): number => {
  let widest = 0;
  for (const width of widths) widest = Math.max(widest, width);
  return Math.min(widest, MAX_GRAPH_COLUMNS) * LANE_WIDTH_PX + LANE_WIDTH_PX / 2;
};

/** Whether a row's graph is wider than the cell: its right edge is cut and shaded. */
export const graphClipped = (width: number): boolean => width > MAX_GRAPH_COLUMNS;

/** The columns a view of `width` px shows. */
export const columnsFor = (width: number): Column[] => {
  if (width < HIDE_DATE_BELOW_PX) return ['commit'];
  if (width < HIDE_AUTHOR_BELOW_PX) return ['commit', 'date'];
  if (width < HIDE_HASH_BELOW_PX) return ['commit', 'author', 'date'];
  return ['commit', 'author', 'date', 'hash'];
};

const within = (scrollTop: number, height: number, rows: number): number =>
  Math.max(0, Math.min(scrollTop, rows * ROW_HEIGHT_PX - height));

/** The scroll that puts the row in the middle of the view, within the table. */
export const centredScrollTop = (row: number, height: number, rows: number): number =>
  within(row * ROW_HEIGHT_PX - (height - ROW_HEIGHT_PX) / 2, height, rows);

/** The scroll that shows the row whole, moving as little as it can: the same one when it already does. */
export const revealScrollTop = (row: number, scrollTop: number, height: number, rows: number): number => {
  const top = row * ROW_HEIGHT_PX;
  if (top < scrollTop) return within(top, height, rows);
  if (top + ROW_HEIGHT_PX > scrollTop + height) return within(top + ROW_HEIGHT_PX - height, height, rows);
  return scrollTop;
};
