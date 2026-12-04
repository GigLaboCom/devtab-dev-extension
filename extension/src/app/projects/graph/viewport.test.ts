/**
 * What the graph's table shows, as numbers (./viewport.ts): the rows seen and drawn, the cell's width, the columns by
 * the view's width, where a row is scrolled to.
 */
import {
  centredScrollTop,
  columnsFor,
  graphCellWidth,
  graphClipped,
  pageRows,
  revealScrollTop,
  viewportRows,
} from './viewport';
import { describe, expect, it } from 'vitest';

describe('the rows of the view', () => {
  it('viewport_rows: scrolled 240 px of 1000 rows in 480 px — rows 10…29 seen, 0…39 drawn', () => {
    expect(viewportRows(240, 480, 1000)).toEqual({ first: 10, last: 29, drawFirst: 0, drawLast: 39 });
  });

  it('at the end of the table and in a view not measured yet', () => {
    expect(viewportRows(1000 * 24 - 480, 480, 1000)).toEqual({ first: 980, last: 999, drawFirst: 970, drawLast: 999 });
    expect(viewportRows(0, 0, 1000)).toEqual({ first: 0, last: -1, drawFirst: 0, drawLast: 9 });
    expect(viewportRows(0, 480, 0)).toEqual({ first: 0, last: -1, drawFirst: 0, drawLast: -1 });
  });

  it('PageUp and PageDown move by the rows seen less one, at least one', () => {
    expect(pageRows(480)).toBe(19);
    expect(pageRows(10)).toBe(1);
  });
});

describe('the graph’s cell', () => {
  it('is as wide as the widest drawn row, 16 columns at most; a wider row is cut', () => {
    expect(graphCellWidth([1, 3, 2])).toBe(3 * 16 + 8);
    expect(graphCellWidth([20])).toBe(16 * 16 + 8);
    expect(graphCellWidth([])).toBe(8);
    expect(graphClipped(16)).toBe(false);
    expect(graphClipped(17)).toBe(true);
  });
});

describe('the columns', () => {
  it('go by width: the hash below 640 px, who below 520, when below 420', () => {
    expect(columnsFor(800)).toEqual(['commit', 'author', 'date', 'hash']);
    expect(columnsFor(600)).toEqual(['commit', 'author', 'date']);
    expect(columnsFor(500)).toEqual(['commit', 'date']);
    expect(columnsFor(400)).toEqual(['commit']);
  });
});

describe('scrolling to a row', () => {
  it('in the middle of the view, within the table', () => {
    expect(centredScrollTop(300, 480, 1000)).toBe(300 * 24 - 228);
    expect(centredScrollTop(2, 480, 1000)).toBe(0);
    expect(centredScrollTop(999, 480, 1000)).toBe(1000 * 24 - 480);
  });

  it('into view moving as little as it can', () => {
    expect(revealScrollTop(5, 0, 480, 1000)).toBe(0);
    expect(revealScrollTop(20, 0, 480, 1000)).toBe(21 * 24 - 480);
    expect(revealScrollTop(3, 240, 480, 1000)).toBe(72);
  });
});
