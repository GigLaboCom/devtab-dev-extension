/**
 * What the extension keeps by a project's id and by a folder's id, and their removal (docs: specs/project-switching.md
 * §4.3; project-entity §4.1, §4.5). Two kinds of record:
 *
 *   a folder's view — by the folder's id, one for every project that holds the folder: the memory
 *                     (`projects.state.<id>`, ./projectMemory.ts), the bottom panel's tiles (`projects.tiles.<id>` and its
 *                     localStorage copy, ./tilesMemory.ts), the last visit (`projects.lastSeen.<id>`, ./lastSeen.ts), the
 *                     terminal panel's layouts (`terminalLayouts.<id>`, src/terminal/layout/store.ts): where the files
 *                     were left, whichever project opened the folder
 *   a project's own — by the project's id: the mark the person chose (`projects.mark.<id>`, ./projectMarks.ts), its links
 *                     (`projects.links.<id>`, ./projectLinks/storage.ts), the folder it showed last
 *                     (`projects.shownFolder.<id>`, ./shownFolder.ts, project-parts), its own settings
 *                     (`projects.settings.<id>`, ./projectSettings/settings.ts, project-settings), the one-tree view's
 *                     collapsed roots and tiles (`projects.treeRoots.<id>`, ./treeRoots.ts; `projects.treeTiles.<id>` and
 *                     its localStorage copy, ./tilesMemory.ts; project-folders-tree), and its place in the recent list
 *                     (./recentProjects.ts)
 *
 * A project the companion's folder became has the folder's id (./projectEntities.ts), so both kinds share its key, as
 * before. A folder's view is shared by its projects by default; a project may keep its own copy (D99, the owner's word)
 * under `<project>~<folder>` (./projectId.ts `folderMemoryKey`), written by project-settings
 * (./projectSettings/folderMemory.ts); both are read, checked and swept here. A removed project leaves none of its own
 * records behind — its own copies of folders' views among them; a folder's view goes with the folder — removed from the
 * companion, or no longer listed and held by no project; a project's own copy stays only while the project holds the
 * folder. A key of neither form is not ours and is left alone. The registry says what is still there
 * (`sweepProjectEntities`): a project without a folder is never swept. The terminal's sessions are the companion's:
 * they end by its own rules. `projectEntitySnapshot` keeps what a removal takes, for «Undo».
 */
import { LAST_SEEN_PREFIX } from './lastSeen';
import { folderMemoryKeyParts, isProjectId } from './projectId';
import { PROJECT_LINKS_PREFIX } from './projectLinks/store';
import { PROJECT_MARK_PREFIX } from './projectMarks';
import { STATE_PREFIX } from './projectMemory';
import { PROJECT_SETTINGS_PREFIX } from './projectSettings/settings';
import { SHOWN_FOLDER_PREFIX } from './shownFolder';
import { TILES_CACHE_PREFIX, TILES_PREFIX, TREE_TILES_CACHE_PREFIX, TREE_TILES_PREFIX } from './tilesMemory';
import { TREE_ROOTS_PREFIX } from './treeRoots';
import type { ProjectEntities, ProjectEntity } from './projectEntities';
import type { RecentProject, RecentProjects } from './recentProjects';

/** The terminal panel's record of a folder: `terminalLayouts.` and the id (src/terminal/layout/store.ts). */
const TERMINAL_LAYOUTS_PREFIX = 'terminalLayouts.';

/** The chrome.storage.local prefixes of a folder's view, each followed by the folder's id: shared by its projects. */
export const PROJECT_FOLDER_RECORD_PREFIXES = [
  STATE_PREFIX,
  TILES_PREFIX,
  LAST_SEEN_PREFIX,
  TERMINAL_LAYOUTS_PREFIX,
] as const;

/** The chrome.storage.local prefixes of a project's own records, each followed by the project's id. */
export const PROJECT_OWN_RECORD_PREFIXES = [
  PROJECT_MARK_PREFIX,
  PROJECT_LINKS_PREFIX,
  SHOWN_FOLDER_PREFIX,
  PROJECT_SETTINGS_PREFIX,
  TREE_ROOTS_PREFIX,
  TREE_TILES_PREFIX,
] as const;

/** Both: every chrome.storage.local prefix the Projects section keeps by an id. */
export const PROJECT_RECORD_PREFIXES = [...PROJECT_FOLDER_RECORD_PREFIXES, ...PROJECT_OWN_RECORD_PREFIXES] as const;

/** The keys after a folder's view prefixes that `pick` takes, read from the storage's keys (none without `getKeys`). */
const folderViewKeys = async (
  area: ProjectRecordsDeps['area'],
  pick: (parts: { folder: string; project?: string }) => boolean,
): Promise<string[]> => {
  const found: string[] = [];
  try {
    for (const key of area.getKeys ? await area.getKeys() : [])
      for (const prefix of PROJECT_FOLDER_RECORD_PREFIXES)
        if (key.startsWith(prefix)) {
          const parts = folderMemoryKeyParts(key.slice(prefix.length));
          if (parts && pick(parts)) found.push(key);
        }
  } catch {
    // the keys cannot be read: none found
  }
  return found;
};

/** The localStorage copy of a tiles record (./tilesMemory.ts), by the memory key it is of. */
const tilesCopy = (key: string): string | null =>
  key.startsWith(TILES_PREFIX)
    ? TILES_CACHE_PREFIX + key.slice(TILES_PREFIX.length)
    : key.startsWith(TREE_TILES_PREFIX)
      ? TREE_TILES_CACHE_PREFIX + key.slice(TREE_TILES_PREFIX.length)
      : null;

export interface ProjectRecordsDeps {
  area: Pick<chrome.storage.StorageArea, 'remove'> &
    Partial<Pick<chrome.storage.StorageArea, 'get' | 'set'>> & { getKeys?: () => Promise<string[]> };
  win?: Pick<Window, 'localStorage'>;
  recent?: RecentProjects;
}

/** The localStorage copies of these tiles records go too. */
const removeCopies = (deps: ProjectRecordsDeps, keys: readonly string[]): void => {
  for (const key of keys) {
    const copy = tilesCopy(key);
    if (copy)
      try {
        deps.win?.localStorage.removeItem(copy);
      } catch {
        // a copy only
      }
  }
};

/**
 * Removes these projects' own records — their marks, links, their own copies of folders' views (found by the storage's
 * keys) — and their rows of the recent list; never a folder's shared view. Never rejects.
 */
export const forgetProjects = async (deps: ProjectRecordsDeps, ids: readonly string[]): Promise<void> => {
  if (ids.length === 0) return;
  const gone = new Set(ids);
  const views = await folderViewKeys(deps.area, parts => parts.project !== undefined && gone.has(parts.project));
  const own = ids.flatMap(id => PROJECT_OWN_RECORD_PREFIXES.map(prefix => prefix + id));
  try {
    await deps.area.remove([...own, ...views]);
  } catch {
    // nothing more to lose
  }
  removeCopies(deps, [...own, ...views]);
  await deps.recent?.forget(ids);
};

/**
 * Removes these folders' views: the shared records (by the folder's id), every project's own copy of them (found by the
 * storage's keys), and the tiles' copies in the page's localStorage. Never rejects.
 */
export const forgetFolders = async (deps: ProjectRecordsDeps, ids: readonly string[]): Promise<void> => {
  if (ids.length === 0) return;
  const gone = new Set(ids);
  const shared = ids.flatMap(id => PROJECT_FOLDER_RECORD_PREFIXES.map(prefix => prefix + id));
  const own = await folderViewKeys(deps.area, parts => parts.project !== undefined && gone.has(parts.folder));
  try {
    await deps.area.remove([...shared, ...own]);
  } catch {
    // nothing more to lose
  }
  removeCopies(deps, [...shared, ...own]);
};

/** What the sweep found gone: projects whose own records go, and keys of folders' views that go. */
export interface ProjectRecordsSwept {
  projects: string[];
  /** Whole keys (the prefix with the memory key), shared or a project's own. */
  views: string[];
}

/**
 * The records kept for what is no longer there (project-entity §4.5, project-parts §4.15), by the registry read after
 * the companion's list: a project's own record whose project is neither in the registry nor listed; a folder's shared
 * view whose folder is neither listed nor held by any project nor detached (taken from its last project by the person,
 * its view waits for it to be added again); a project's own copy of a folder's view unless that project is in the registry
 * and holds the folder; a recent row whose project is not in the registry. A key of neither form is left alone, and so
 * is the shared view of a folder the list does not speak for (`speaksFor`, demo-projects §4.2: the stand-in's folders
 * for the companion's list, the companion's for the stand-in's). Needs the storage's keys (`getKeys`, Chrome 130) for
 * the records; without it, only the recent list is swept.
 */
export const sweepProjectEntities = async (
  deps: Pick<ProjectRecordsDeps, 'area' | 'recent'>,
  now: {
    entities: readonly ProjectEntity[];
    listed: ReadonlySet<string>;
    speaksFor?: (folder: string) => boolean;
    /** The folders the person took from every project (project-parts §4.6). */
    detached?: readonly string[];
  },
): Promise<ProjectRecordsSwept> => {
  const speaksFor = now.speaksFor ?? (() => true);
  const byId = new Map(now.entities.map(p => [p.id, p]));
  const held = new Set([...now.entities.flatMap(p => p.folders.map(f => f.id)), ...(now.detached ?? [])]);
  const projects = new Set<string>();
  const views: string[] = [];
  try {
    const keys = deps.area.getKeys ? await deps.area.getKeys() : [];
    for (const key of keys) {
      for (const prefix of PROJECT_OWN_RECORD_PREFIXES)
        if (key.startsWith(prefix)) {
          const id = key.slice(prefix.length);
          if (isProjectId(id) && !byId.has(id) && !now.listed.has(id)) projects.add(id);
        }
      for (const prefix of PROJECT_FOLDER_RECORD_PREFIXES)
        if (key.startsWith(prefix)) {
          const parts = folderMemoryKeyParts(key.slice(prefix.length));
          if (!parts) continue;
          const gone =
            parts.project === undefined
              ? speaksFor(parts.folder) && !held.has(parts.folder) && !now.listed.has(parts.folder)
              : !byId.get(parts.project)?.folders.some(f => f.id === parts.folder);
          if (gone) views.push(key);
        }
    }
  } catch {
    // the keys cannot be read: only the recent list below
  }
  for (const { id } of (await deps.recent?.list()) ?? []) if (!byId.has(id)) projects.add(id);
  return { projects: [...projects], views };
};

/** Removes these keys of folders' views (as the sweep found them) and their tiles' copies. Never rejects. */
export const forgetViewKeys = async (deps: ProjectRecordsDeps, keys: readonly string[]): Promise<void> => {
  if (keys.length === 0) return;
  try {
    await deps.area.remove([...keys]);
  } catch {
    // nothing more to lose
  }
  removeCopies(deps, keys);
};

/** chrome.storage.local and this page's localStorage, when there are. */
export const chromeProjectRecords = (recent?: RecentProjects): ProjectRecordsDeps | null =>
  typeof chrome !== 'undefined' && chrome.storage?.local
    ? {
        area: chrome.storage.local as ProjectRecordsDeps['area'],
        win: window,
        ...(recent && { recent }),
      }
    : null;

/** What a removal took, for «Undo»: the project as the registry had it, its own records as kept, its recent row. */
export interface ProjectEntitySnapshot {
  readonly entity: ProjectEntity;
  /** The raw values of its own records — its mark, links, own copies of folders' views — by key (the ones it had). */
  readonly rows: Readonly<Record<string, unknown>>;
  readonly recent: RecentProject | null;
}

/** What a snapshot is taken from and written back to. */
export type ProjectEntitySnapshotDeps = Pick<ProjectRecordsDeps, 'area' | 'recent'> & { entities: ProjectEntities };

/** Takes the snapshot of a project before it is removed; null — not in the registry, or nothing could be read. */
export const projectEntitySnapshot = async (
  deps: ProjectEntitySnapshotDeps,
  id: string,
): Promise<ProjectEntitySnapshot | null> => {
  try {
    const entity = await deps.entities.get(id);
    return entity ? await projectEntitySnapshotOf(deps, entity) : null;
  } catch {
    return null;
  }
};

/**
 * The snapshot of a project as given, its records read now: for a change of the registry that decides inside its own
 * turn (the companion's list taking a project away, projects-offline-hide), where the registry is not read again.
 */
export const projectEntitySnapshotOf = async (
  deps: Pick<ProjectRecordsDeps, 'area' | 'recent'>,
  entity: ProjectEntity,
): Promise<ProjectEntitySnapshot | null> => {
  try {
    if (!deps.area.get) return null;
    const id = entity.id;
    const views = await folderViewKeys(deps.area, parts => parts.project === id);
    const rows = await deps.area.get([...PROJECT_OWN_RECORD_PREFIXES.map(prefix => prefix + id), ...views]);
    const recent = ((await deps.recent?.list()) ?? []).find(p => p.id === id) ?? null;
    return { entity, rows, recent };
  } catch {
    return null;
  }
};

/**
 * Writes a snapshot back as it was: the project, its own records — one it did not have then goes (a merge may have
 * given it a mark, links, settings or a folder's own memory, project-parts §4.8, project-settings §4.11) —, its recent
 * row; `aliases` — the second names that led to it then. False when any part failed.
 */
export const restoreProjectEntitySnapshot = async (
  deps: ProjectEntitySnapshotDeps,
  snapshot: ProjectEntitySnapshot,
  options: { aliases?: readonly string[] } = {},
): Promise<boolean> => {
  const restored = await deps.entities.restore(snapshot.entity, options);
  let rows = true;
  try {
    const id = snapshot.entity.id;
    const views = await folderViewKeys(deps.area, parts => parts.project === id);
    const since = [...PROJECT_OWN_RECORD_PREFIXES.map(prefix => prefix + id), ...views].filter(
      key => !(key in snapshot.rows),
    );
    if (since.length > 0) await deps.area.remove(since);
    if (Object.keys(snapshot.rows).length > 0) {
      if (!deps.area.set) throw new Error('no storage');
      await deps.area.set({ ...snapshot.rows });
    }
  } catch {
    rows = false;
  }
  if (snapshot.recent) await deps.recent?.visit(snapshot.recent);
  return restored.ok && rows;
};
