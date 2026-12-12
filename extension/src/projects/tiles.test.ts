/**
 * The bottom panel's tiles as data (./tiles.ts): a view in one tile at most, splits and their shares, close, maximise,
 * and what a stored record becomes for the views offered.
 */
import {
  closeTile,
  focusTile,
  focusedView,
  leaves,
  maximiseTile,
  normalizeTiles,
  resizeSplit,
  showIn,
  shownViews,
  singleTile,
  splitWith,
  tileOf,
} from './tiles';
import { describe, expect, it } from 'vitest';
import type { BottomView } from './layout';

const ALL: BottomView[] = ['history', 'log', 'find', 'terminal'];
const views = (tiles: ReturnType<typeof singleTile>) => leaves(tiles.root).map(leaf => leaf.view);

describe('tiles', () => {
  it('a split puts the view beside the tile, on the side asked, and focuses the new tile', () => {
    const one = singleTile('log');
    const right = splitWith(one, 1, 'right', 'terminal');
    expect(right.root).toEqual({
      split: 'right',
      ratio: 0.5,
      first: { tile: 1, view: 'log' },
      second: { tile: 2, view: 'terminal' },
    });
    expect(right.focused).toBe(2);
    const above = splitWith(one, 1, 'up', 'find');
    expect(above.root).toMatchObject({ split: 'down', first: { view: 'find' }, second: { view: 'log' } });
    const left = splitWith(one, 1, 'left', 'find');
    expect(views(left)).toEqual(['find', 'log']);
  });

  it('a view shown elsewhere leaves its tile when split in; its own tile is never split with it', () => {
    let tiles = splitWith(singleTile('log'), 1, 'right', 'terminal');
    tiles = splitWith(tiles, 1, 'down', 'find');
    expect(views(tiles)).toEqual(['log', 'find', 'terminal']);
    // The terminal goes below the log: its old tile closes.
    const moved = splitWith(tiles, 1, 'down', 'terminal');
    expect(views(moved)).toEqual(['log', 'terminal', 'find']);
    expect(leaves(moved.root)).toHaveLength(3);
    expect(splitWith(tiles, tileOf(tiles, 'find')!, 'right', 'find')).toBe(tiles);
  });

  it('showing a view in a tile replaces its view, or changes places with the tile that shows it', () => {
    const tiles = splitWith(singleTile('log'), 1, 'right', 'terminal');
    const hidden = showIn(tiles, 1, 'history');
    expect(views(hidden)).toEqual(['history', 'terminal']);
    expect(tileOf(hidden, 'log')).toBeNull();
    const swapped = showIn(tiles, 1, 'terminal');
    expect(views(swapped)).toEqual(['terminal', 'log']);
    expect(swapped.focused).toBe(1);
  });

  it('closing a tile gives its room to its sibling; the only tile stays', () => {
    let tiles = splitWith(singleTile('log'), 1, 'right', 'terminal');
    tiles = splitWith(tiles, 2, 'down', 'find');
    const closed = closeTile(tiles, 2);
    expect(closed.root).toMatchObject({ split: 'right', first: { view: 'log' }, second: { view: 'find' } });
    expect(closed.focused).toBe(3);
    const one = singleTile('history');
    expect(closeTile(one, 1)).toBe(one);
  });

  it('a maximised tile shows alone until restored; it ends with its tile, and one tile is never maximised', () => {
    const tiles = splitWith(singleTile('log'), 1, 'right', 'terminal');
    const max = maximiseTile(tiles, 2);
    expect(shownViews(max)).toEqual(['terminal']);
    expect(maximiseTile(max, null).maximised).toBeNull();
    expect(closeTile(max, 2).maximised).toBeNull();
    expect(maximiseTile(singleTile('log'), 1).maximised).toBeNull();
    // Another view shown in another tile restores the tiles.
    expect(showIn(max, 1, 'find').maximised).toBeNull();
  });

  it('a border moves within its limits; focus follows the person', () => {
    const tiles = splitWith(singleTile('log'), 1, 'right', 'terminal');
    expect(resizeSplit(tiles, '', 0.7).root).toMatchObject({ ratio: 0.7 });
    expect(resizeSplit(tiles, '', 0.99).root).toMatchObject({ ratio: 0.9 });
    expect(resizeSplit(tiles, 'a', 0.3)).toBe(tiles);
    expect(focusedView(focusTile(tiles, 1))).toBe('log');
    expect(focusTile(tiles, 9)).toBe(tiles);
  });

  it('a stored record keeps the views offered, each once; nothing readable is one tile with the fallback', () => {
    const stored = {
      version: 1,
      root: {
        split: 'right',
        ratio: 0.4,
        first: { tile: 1, view: 'log' },
        second: {
          split: 'down',
          ratio: 2,
          first: { tile: 2, view: 'terminal' },
          second: { tile: 3, view: 'log' },
        },
      },
      focused: 3,
      maximised: 2,
    };
    const all = normalizeTiles(stored, ALL, 'history');
    expect(views(all)).toEqual(['log', 'terminal']);
    expect(all.focused).toBe(1);
    expect(all.maximised).toBe(2);
    // The terminal not offered: its tile goes, the log takes the room; a maximised tile that went is no more.
    const noTerminal = normalizeTiles(stored, ['history', 'log', 'find'], 'history');
    expect(noTerminal.root).toEqual({ tile: 1, view: 'log' });
    expect(noTerminal.maximised).toBeNull();
    expect(normalizeTiles(null, ALL, 'find')).toEqual(singleTile('find'));
    expect(normalizeTiles({ version: 2, root: { tile: 1, view: 'log' } }, ALL, 'log')).toEqual(singleTile('log'));
    expect(normalizeTiles({ version: 1, root: { tile: 1, view: 'terminal' } }, ['history'], 'log')).toEqual(
      singleTile('history'),
    );
  });
});
