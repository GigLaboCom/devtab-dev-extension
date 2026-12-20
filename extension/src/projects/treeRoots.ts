/**
 * Seam `TreeRoots` (project-folders-tree §4.2, §5) — which roots of the one-tree view a project keeps collapsed: a
 * record of the project, `projects.treeRoots.<id>` = `{ version: 1, collapsed: [<folder id>…] }` in
 * chrome.storage.local (its prefix is among the project's own, ./projectRecords.ts: it goes with the project, merges as
 * the part «folder views», comes back with «Undo»). No record: the view opens with the current folder's root expanded
 * and the others collapsed (`collapsedRootsOf`).
 *
 * A record of another version reads as none and is not written over until the person changes a root; folders that are
 * not the project's are dropped as it is read, repeats too. Never rejects; nothing is logged.
 */
import { isFolderId, isProjectId } from './projectId';

/** chrome.storage.local: a project's collapsed roots, under this and the project's id. */
export const TREE_ROOTS_PREFIX = 'projects.treeRoots.';
/** The record's version; another one reads as none. */
export const TREE_ROOTS_VERSION = 1;

export interface TreeRoots {
  /** The folders the project keeps collapsed; null — no record (or not readable). */
  get(project: string): Promise<string[] | null>;
  /** Keeps the collapsed folders; false — not kept (the storage refused). */
  set(project: string, collapsed: readonly string[]): Promise<boolean>;
}

/** A stored record as this version reads it: the folders, each once; null — none, or another version. */
export const treeRootsRecordOf = (raw: unknown): string[] | null => {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const { version, collapsed } = raw as { version?: unknown; collapsed?: unknown };
  if (version !== TREE_ROOTS_VERSION || !Array.isArray(collapsed)) return null;
  return [...new Set(collapsed.filter(isFolderId))];
};

/**
 * The roots shown collapsed: what the project kept, of its folders only; nothing kept — every folder but the current
 * one (a project of many folders does not pull them all at once).
 */
export const collapsedRootsOf = (
  kept: readonly string[] | null,
  folders: readonly string[],
  current: string | undefined,
): Set<string> =>
  kept === null ? new Set(folders.filter(f => f !== current)) : new Set(kept.filter(f => folders.includes(f)));

/** Over an area of chrome.storage.local's shape, read when it is used (null: none — nothing is kept). */
export const storedTreeRoots = (area: () => Pick<chrome.storage.StorageArea, 'get' | 'set'> | null): TreeRoots => ({
  async get(project) {
    const found = area();
    if (!found || !isProjectId(project)) return null;
    try {
      const key = TREE_ROOTS_PREFIX + project;
      return treeRootsRecordOf((await found.get(key))[key]);
    } catch {
      return null;
    }
  },
  async set(project, collapsed) {
    const found = area();
    if (!found || !isProjectId(project)) return false;
    try {
      await found.set({
        [TREE_ROOTS_PREFIX + project]: {
          version: TREE_ROOTS_VERSION,
          collapsed: [...new Set(collapsed)].filter(isFolderId),
        },
      });
      return true;
    } catch {
      return false;
    }
  },
});

/** chrome.storage.local, where the page has it. */
export const chromeTreeRoots = (): TreeRoots =>
  storedTreeRoots(() => (typeof chrome !== 'undefined' && chrome.storage?.local) || null);

/** The page's memory: the tests. */
export const memoryTreeRoots = (
  start: Readonly<Record<string, readonly string[]>> = {},
): TreeRoots & { readonly kept: Map<string, string[]> } => {
  const kept = new Map(Object.entries(start).map(([k, v]) => [k, [...v]]));
  return {
    kept,
    get: project => Promise.resolve(kept.has(project) ? [...kept.get(project)!] : null),
    set: (project, collapsed) => {
      if (!isProjectId(project)) return Promise.resolve(false);
      kept.set(project, [...new Set(collapsed)].filter(isFolderId));
      return Promise.resolve(true);
    },
  };
};
