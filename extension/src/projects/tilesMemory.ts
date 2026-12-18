/**
 * Seam `TilesMemory` — where the Projects section keeps the tiles of a project's bottom panel (./tiles.ts): what each
 * tile shows, the splits and their shares, the focused and the maximised tile. One record per project, as the last
 * visit is kept (./lastSeen.ts): `chrome.storage.local` under `projects.tiles.<id>` is the source of truth, and
 * `localStorage` keeps a copy the page reads in its first render (as the panels' layout does, ./layoutMemory.ts), so
 * a project's tiles are not drawn as one tile for a moment. What is read is checked by the panel
 * (`normalizeTiles`: the views it offers), so the memory hands back what it found as it is.
 */
import type { PanelTiles } from './tiles';

/** chrome.storage.local key of a project's tiles: this prefix and the project's id. */
export const TILES_PREFIX = 'projects.tiles.';
/** localStorage key of the copy read in the first render: this prefix and the project's id. */
export const TILES_CACHE_PREFIX = 'projects-tiles-cache.';
/**
 * The one-tree view's tiles (project-folders-tree §4.8): the project's — one bottom panel for all its folders —, under
 * this prefix and the project's id, the same record and the same check as a folder's tiles.
 */
export const TREE_TILES_PREFIX = 'projects.treeTiles.';
/** localStorage key of the one-tree view's copy: this prefix and the project's id. */
export const TREE_TILES_CACHE_PREFIX = 'projects-tree-tiles-cache.';

/** Where a kind of tiles is kept: the chrome.storage.local prefix and the localStorage copy's. */
export interface TilesKeys {
  prefix: string;
  cachePrefix: string;
}

/** A folder's tiles (the one-folder view). */
export const FOLDER_TILES: TilesKeys = { prefix: TILES_PREFIX, cachePrefix: TILES_CACHE_PREFIX };
/** A project's tiles in the one-tree view. */
export const TREE_TILES: TilesKeys = { prefix: TREE_TILES_PREFIX, cachePrefix: TREE_TILES_CACHE_PREFIX };

export interface TilesMemory {
  /** The copy the first render can read at once, or null. */
  initial(project: string): unknown;
  /** The stored tiles, or null when nothing is stored (or the storage cannot be read). */
  load(project: string): Promise<unknown>;
  /** Remembers the tiles; a failure only loses the memory. */
  save(project: string, tiles: PanelTiles): void;
}

export interface TilesMemoryDeps {
  area: Pick<chrome.storage.StorageArea, 'get' | 'set'>;
  win: Pick<Window, 'localStorage'>;
}

/** The extension's memory: chrome.storage.local, one key per project, and its localStorage copy. */
export const storedTiles = (deps: () => TilesMemoryDeps | null, keys: TilesKeys = FOLDER_TILES): TilesMemory => ({
  initial(project) {
    try {
      const raw = deps()?.win.localStorage.getItem(keys.cachePrefix + project);
      return raw ? (JSON.parse(raw) as unknown) : null;
    } catch {
      return null;
    }
  },
  async load(project) {
    try {
      const area = deps()?.area;
      if (!area) return null;
      const key = keys.prefix + project;
      return ((await area.get(key))[key] as unknown) ?? null;
    } catch {
      return null;
    }
  },
  save(project, tiles) {
    const found = deps();
    if (!found) return;
    try {
      found.win.localStorage.setItem(keys.cachePrefix + project, JSON.stringify(tiles));
    } catch {
      // a copy only
    }
    found.area.set({ [keys.prefix + project]: tiles }).catch(() => undefined);
  },
});

/** chrome.storage.local of the page, when there is one: a folder's tiles, or (`keys`) a project's in the one-tree view. */
export const chromeTilesMemory = (keys: TilesKeys = FOLDER_TILES): TilesMemory =>
  storedTiles(
    () => (typeof chrome !== 'undefined' && chrome.storage?.local ? { area: chrome.storage.local, win: window } : null),
    keys,
  );

/** Remembers for the page's life only: a host without storage, and tests. */
export const memoryTiles = (
  start: Record<string, PanelTiles> = {},
): TilesMemory & { kept: Record<string, unknown> } => {
  const kept: Record<string, unknown> = { ...start };
  return {
    kept,
    initial: project => kept[project] ?? null,
    load: project => Promise.resolve(kept[project] ?? null),
    save: (project, tiles) => {
      kept[project] = tiles;
    },
  };
};
