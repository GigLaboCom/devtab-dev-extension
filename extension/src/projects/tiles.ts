/**
 * The tiles of the Projects section's bottom panel (specs/project-panels.md in the docs): the panel's area is a tree
 * of tiles, as a terminal's tab is a tree of panes (the Terminal section, D79) — a tile shows one of the panel's views
 * (History, Git log, Find in files, Terminal), a split puts two side by side (`right`) or one over the other (`down`)
 * with the first one's share of the room (`ratio`). A view is in one tile at most; a view in no tile is hidden (its
 * state is kept). One tile may be maximised: it takes the whole panel, the others wait behind it. A tile may be
 * collapsed to its head (its view kept, not shown): its neighbours take the room, and expanded it has its share back
 * (the splits' shares do not change). One tile at least stays expanded.
 *
 * Plain data and pure functions; the panel draws them (src/app/projects/PanelTiles.tsx) and the seam `TilesMemory`
 * (./tilesMemory.ts) keeps them for each project.
 */
import type { BottomView } from './layout';

/** A tile (its number, unique in the tree) and the view it shows, or a split of two. */
export type TileNode =
  { tile: number; view: BottomView } | { split: 'right' | 'down'; ratio: number; first: TileNode; second: TileNode };

export interface PanelTiles {
  version: 1;
  root: TileNode;
  /** The tile the panel's actions act on: the one last clicked or focused. */
  focused: number;
  /** The tile that takes the whole panel, or null. */
  maximised: number | null;
  /** The tiles collapsed to their heads (absent in tiles kept before collapsing came: none). */
  collapsed?: readonly number[];
}

/** Where a new tile goes beside another: the four edges. */
export type TileSide = 'left' | 'right' | 'up' | 'down';

/** A split's first part never takes less than this share of the room, nor more than its complement. */
export const RATIO_MIN = 0.1;
export const RATIO_MAX = 0.9;

export const clampRatio = (ratio: number): number =>
  Number.isFinite(ratio) ? Math.min(RATIO_MAX, Math.max(RATIO_MIN, ratio)) : 0.5;

/** One tile showing `view`. */
export const singleTile = (view: BottomView): PanelTiles => ({
  version: 1,
  root: { tile: 1, view },
  focused: 1,
  maximised: null,
  collapsed: [],
});

/** Whether the tile is collapsed to its head. */
export const isCollapsed = (tiles: PanelTiles, tile: number): boolean => tiles.collapsed?.includes(tile) ?? false;

/** The tiles, first to last (left to right, top to bottom). */
export const leaves = (node: TileNode): { tile: number; view: BottomView }[] =>
  'tile' in node ? [node] : [...leaves(node.first), ...leaves(node.second)];

/** The tile showing `view`, or null. */
export const tileOf = (tiles: PanelTiles, view: BottomView): number | null =>
  leaves(tiles.root).find(leaf => leaf.view === view)?.tile ?? null;

/** The view a tile shows, or null when there is no such tile. */
export const viewOf = (tiles: PanelTiles, tile: number): BottomView | null =>
  leaves(tiles.root).find(leaf => leaf.tile === tile)?.view ?? null;

/** The views shown now: in every expanded tile, or the maximised one's alone. */
export const shownViews = (tiles: PanelTiles): BottomView[] => {
  const max = tiles.maximised === null ? null : viewOf(tiles, tiles.maximised);
  return max
    ? [max]
    : leaves(tiles.root)
        .filter(leaf => !isCollapsed(tiles, leaf.tile))
        .map(leaf => leaf.view);
};

/** Whether every tile of a part of the tree is collapsed (the part takes only its heads' room). */
export const allCollapsed = (tiles: PanelTiles, node: TileNode): boolean =>
  leaves(node).every(leaf => isCollapsed(tiles, leaf.tile));

/** The focused tile's view (the panel's «current» view: what the layout remembers for a project with no tiles yet). */
export const focusedView = (tiles: PanelTiles): BottomView =>
  viewOf(tiles, tiles.focused) ?? leaves(tiles.root)[0]!.view;

const nextTile = (root: TileNode): number => Math.max(...leaves(root).map(leaf => leaf.tile)) + 1;

const mapLeaf = (node: TileNode, tile: number, change: (leaf: TileNode) => TileNode): TileNode =>
  'tile' in node
    ? node.tile === tile
      ? change(node)
      : node
    : { ...node, first: mapLeaf(node.first, tile, change), second: mapLeaf(node.second, tile, change) };

/** The tree without the tile (its sibling takes its parent's place); null when it was the only one. */
const without = (node: TileNode, tile: number): TileNode | null => {
  if ('tile' in node) return node.tile === tile ? null : node;
  const first = without(node.first, tile);
  const second = without(node.second, tile);
  if (first === null) return second;
  if (second === null) return first;
  return first === node.first && second === node.second ? node : { ...node, first, second };
};

/**
 * The tiles made whole: a focused and a maximised tile that exist; collapsed tiles that exist, never the maximised one
 * nor a single tile, and one tile at least expanded (the focused one, else the first).
 */
const settle = (tiles: PanelTiles): PanelTiles => {
  const all = leaves(tiles.root);
  const focused = all.some(leaf => leaf.tile === tiles.focused) ? tiles.focused : all[0]!.tile;
  const maximised =
    tiles.maximised !== null && all.length > 1 && all.some(leaf => leaf.tile === tiles.maximised)
      ? tiles.maximised
      : null;
  let collapsed =
    all.length > 1
      ? (tiles.collapsed ?? []).filter((tile, i, list) => tile !== maximised && list.indexOf(tile) === i)
      : [];
  collapsed = collapsed.filter(tile => all.some(leaf => leaf.tile === tile));
  if (collapsed.length >= all.length) collapsed = collapsed.filter(tile => tile !== focused);
  if (collapsed.length >= all.length) collapsed = collapsed.slice(1);
  const same =
    collapsed.length === (tiles.collapsed?.length ?? 0) && collapsed.every((tile, i) => tiles.collapsed?.[i] === tile);
  return focused === tiles.focused && maximised === tiles.maximised && same
    ? tiles
    : { ...tiles, focused, maximised, collapsed };
};

/** Whether the tile can be collapsed: one of several, expanded, and another one stays expanded. */
export const canCollapse = (tiles: PanelTiles, tile: number): boolean => {
  const all = leaves(tiles.root);
  return (
    all.length > 1 &&
    all.some(leaf => leaf.tile === tile) &&
    !isCollapsed(tiles, tile) &&
    all.some(leaf => leaf.tile !== tile && !isCollapsed(tiles, leaf.tile))
  );
};

/**
 * The tile collapsed to its head (`true`; the keyboard's actions go to another expanded tile, a maximised tile is
 * restored first) or expanded again to its share (`false`; it is focused). Nothing changes when it cannot be collapsed.
 */
export const collapseTile = (tiles: PanelTiles, tile: number, collapse = true): PanelTiles => {
  if (!collapse) {
    if (!isCollapsed(tiles, tile)) return tiles;
    return settle({ ...tiles, collapsed: (tiles.collapsed ?? []).filter(t => t !== tile), focused: tile });
  }
  if (!canCollapse(tiles, tile)) return tiles;
  const collapsed = [...(tiles.collapsed ?? []), tile];
  const focused =
    tiles.focused === tile
      ? (leaves(tiles.root).find(leaf => !collapsed.includes(leaf.tile))?.tile ?? tiles.focused)
      : tiles.focused;
  return settle({ ...tiles, collapsed, focused, maximised: null });
};

/** The tile takes the keyboard's actions. */
export const focusTile = (tiles: PanelTiles, tile: number): PanelTiles =>
  tiles.focused === tile || viewOf(tiles, tile) === null ? tiles : { ...tiles, focused: tile };

/**
 * `view` shown in `tile`: a view in another tile changes places with the tile's own (both stay shown); a hidden one
 * takes the tile's place, the tile's view hidden. The tile is focused; a maximised other tile is restored.
 */
export const showIn = (tiles: PanelTiles, tile: number, view: BottomView): PanelTiles => {
  const own = viewOf(tiles, tile);
  if (own === null) return tiles;
  const from = tileOf(tiles, view);
  let root = tiles.root;
  if (from !== null && from !== tile) root = mapLeaf(root, from, leaf => ({ ...leaf, view: own }));
  root = mapLeaf(root, tile, leaf => ({ ...leaf, view }));
  return settle({
    ...tiles,
    root,
    focused: tile,
    maximised: tiles.maximised === tile ? tile : null,
    collapsed: (tiles.collapsed ?? []).filter(t => t !== tile),
  });
};

/**
 * `view` in a new tile at `side` of `tile`, half of its room. A view shown elsewhere leaves its tile (which closes);
 * the view's own tile cannot be split with it — nothing changes then. The new tile is focused.
 */
export const splitWith = (tiles: PanelTiles, tile: number, side: TileSide, view: BottomView): PanelTiles => {
  const from = tileOf(tiles, view);
  if (from === tile || viewOf(tiles, tile) === null) return tiles;
  const base = from === null ? tiles.root : (without(tiles.root, from) ?? tiles.root);
  const made = nextTile(tiles.root);
  const fresh: TileNode = { tile: made, view };
  const root = mapLeaf(base, tile, leaf => {
    const split = side === 'left' || side === 'right' ? 'right' : 'down';
    const before = side === 'left' || side === 'up';
    return { split, ratio: 0.5, first: before ? fresh : leaf, second: before ? leaf : fresh };
  });
  return settle({ ...tiles, root, focused: made, maximised: null });
};

/** The tile closed (its view hidden); the only tile stays — the panel hides instead. */
export const closeTile = (tiles: PanelTiles, tile: number): PanelTiles => {
  const root = without(tiles.root, tile);
  if (root === null || root === tiles.root) return tiles;
  return settle({ ...tiles, root, focused: tiles.focused === tile ? leaves(root)[0]!.tile : tiles.focused });
};

/** The tile maximised (expanded, if it was collapsed), or restored (`null`); a single tile is never maximised. */
export const maximiseTile = (tiles: PanelTiles, tile: number | null): PanelTiles =>
  settle({
    ...tiles,
    maximised: tile,
    ...(tile !== null && { focused: tile, collapsed: (tiles.collapsed ?? []).filter(t => t !== tile) }),
  });

/** A split's path from the root: `''` the root, then `a` (first) and `b` (second) at each level. */
export const splitAt = (node: TileNode, path: string): TileNode | null => {
  let at: TileNode = node;
  for (const step of path) {
    if ('tile' in at) return null;
    at = step === 'a' ? at.first : at.second;
  }
  return 'tile' in at ? null : at;
};

/** A split's share changed (the border between its two parts moved). */
export const resizeSplit = (tiles: PanelTiles, path: string, ratio: number): PanelTiles => {
  const change = (node: TileNode, rest: string): TileNode => {
    if ('tile' in node) return node;
    if (rest === '') return { ...node, ratio: clampRatio(ratio) };
    return rest[0] === 'a'
      ? { ...node, first: change(node.first, rest.slice(1)) }
      : { ...node, second: change(node.second, rest.slice(1)) };
  };
  return splitAt(tiles.root, path) ? { ...tiles, root: change(tiles.root, path) } : tiles;
};

/** Deeper than this is no tree of ours (there are only a few views). */
const MAX_DEPTH = 8;

/**
 * Stored tiles made safe: a tree of the right shape whose views are the ones offered (`views`), each once — a tile of
 * an unknown or repeated view goes, its sibling taking its place; nothing left, or nothing readable, is one tile with
 * `fallback`. The focused and maximised tiles are tiles of the tree.
 */
export const normalizeTiles = (raw: unknown, views: readonly BottomView[], fallback: BottomView): PanelTiles => {
  const seen = new Set<BottomView>();
  const numbers = new Set<number>();
  const node = (value: unknown, depth: number): TileNode | null => {
    if (!value || typeof value !== 'object' || depth > MAX_DEPTH) return null;
    const v = value as Record<string, unknown>;
    if ('tile' in v) {
      const tile = v['tile'];
      const view = v['view'] as BottomView;
      if (!Number.isInteger(tile) || (tile as number) < 1 || numbers.has(tile as number)) return null;
      if (!views.includes(view) || seen.has(view)) return null;
      seen.add(view);
      numbers.add(tile as number);
      return { tile: tile as number, view };
    }
    if (v['split'] !== 'right' && v['split'] !== 'down') return null;
    const first = node(v['first'], depth + 1);
    const second = node(v['second'], depth + 1);
    if (!first || !second) return first ?? second;
    return { split: v['split'], ratio: clampRatio(Number(v['ratio'])), first, second };
  };
  const source = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const root = source['version'] === 1 ? node(source['root'], 0) : null;
  const start = views.includes(fallback) ? fallback : (views[0] ?? fallback);
  if (!root) return singleTile(start);
  const focused = Number(source['focused']);
  const maximised = source['maximised'] === null ? null : Number(source['maximised']);
  const collapsed = Array.isArray(source['collapsed'])
    ? (source['collapsed'] as unknown[]).filter((tile): tile is number => Number.isInteger(tile))
    : [];
  return settle({
    version: 1,
    root,
    focused: Number.isInteger(focused) ? focused : 0,
    maximised: maximised !== null && Number.isInteger(maximised) ? maximised : null,
    collapsed,
  });
};
