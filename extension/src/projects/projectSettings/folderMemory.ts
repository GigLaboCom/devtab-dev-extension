/**
 * A folder's memory, shared or a project's own (project-settings §4.11; D99, folder memory — the owner: «общая дефолт
 * но переключение на кастом индивид»): the open file, the recent files, the open folders (`projects.state.`), the
 * bottom panel's tiles (`projects.tiles.` and its localStorage copy), the last visit (`projects.lastSeen.`) and the
 * terminal panel's layouts (`terminalLayouts.`) of a folder are kept under the folder's id — shared by every project
 * that holds it — or under `<project>~<folder>`, that project's own (the key's form: ../projectId.ts `folderMemoryKey`;
 * which one a page reads: ../folderMemory.ts `folderMemoryKeyOf`, by the setting).
 *
 *   copy     own chosen and no own copy kept yet: the shared records are copied — the terminal's layouts without their
 *            sessions (its own tiles open new shells in the folder, as D95 does after a closed tab: one shell, one
 *            layout that started it). An own copy kept from before is taken as it is, never copied again.
 *   forget   «Forget this project’s own memory of {folder}»: the pair's own records go, at once, with «Undo».
 *   parts    the part `folder-memory` of a project (seam `ProjectPartHandlers`, ../projectParts.ts): in a merge, a folder
 *            the surviving project has no own copy of takes the other's (its keys moved); the other's own copies go with
 *            it; a folder taken from the project takes the pair's own records with it, «Undo» brings them back.
 *
 * Shared memory is never touched here. Never by time: an own copy kept while shared is chosen stays until it is
 * forgotten, its folder taken away, its project removed or merged, or its folder gone from the companion (the sweep,
 * ../projectRecords.ts). No React; the page's localStorage only for the tiles' copy.
 */
import { changedProjectSettings, folderMemoryFor } from './settings';
import { folderMemoryKeyOf } from '../folderMemory';
import { folderMemoryKeyParts } from '../projectId';
import { PROJECT_FOLDER_RECORD_PREFIXES } from '../projectRecords';
import { TILES_CACHE_PREFIX, TILES_PREFIX } from '../tilesMemory';
import type { ProjectPartHandler } from '../projectParts';
import type { ProjectFolderMemory, ProjectSettingsChange } from './settings';
import type { ProjectSettingsStore, ProjectSettingsWrite } from './store';

/** The terminal panel's records of a folder (src/terminal/layout/store.ts `projectLayoutsKey`). */
const TERMINAL_LAYOUTS_PREFIX = 'terminalLayouts.';

/** What the folder's memory is kept in. */
export interface FolderMemoryDeps {
  area: Pick<chrome.storage.StorageArea, 'get' | 'set' | 'remove'> & { getKeys?: () => Promise<string[]> };
  /** The page's localStorage: the tiles' copy for the first render; absent — none. */
  win?: Pick<Window, 'localStorage'>;
}

const isObject = (raw: unknown): raw is Record<string, unknown> =>
  typeof raw === 'object' && raw !== null && !Array.isArray(raw);

/** A layout's node with every pane's session gone: its tile opens a new shell. */
const nodeWithoutSessions = (node: unknown): unknown => {
  if (!isObject(node)) return node;
  if ('pane' in node) return { ...node, session: null };
  return { ...node, first: nodeWithoutSessions(node['first']), second: nodeWithoutSessions(node['second']) };
};

/**
 * The terminal panel's record with every pane's session gone (the tiles, their places and titles kept); null — not a
 * record of the version it knows (then nothing is copied: the own terminal starts as on a first visit).
 */
export const layoutsWithoutSessions = (raw: unknown): unknown => {
  if (!isObject(raw) || raw['version'] !== 1 || !isObject(raw['layouts'])) return null;
  const layouts = Object.fromEntries(
    Object.entries(raw['layouts']).map(([workspace, layout]) => [
      workspace,
      isObject(layout) && Array.isArray(layout['tabs'])
        ? {
            ...layout,
            tabs: layout['tabs'].map(tab => (isObject(tab) ? { ...tab, root: nodeWithoutSessions(tab['root']) } : tab)),
          }
        : layout,
    ]),
  );
  return { ...raw, layouts };
};

const ownKeys = (project: string, folder: string): string[] =>
  PROJECT_FOLDER_RECORD_PREFIXES.map(prefix => prefix + folderMemoryKeyOf(project, folder, 'own'));

const tilesCopy = (key: string): string | null =>
  key.startsWith(TILES_PREFIX) ? TILES_CACHE_PREFIX + key.slice(TILES_PREFIX.length) : null;

const localGet = (deps: FolderMemoryDeps, key: string): string | null => {
  try {
    return deps.win?.localStorage.getItem(key) ?? null;
  } catch {
    return null;
  }
};
const localSet = (deps: FolderMemoryDeps, key: string, value: string | null): void => {
  try {
    if (value === null) deps.win?.localStorage.removeItem(key);
    else deps.win?.localStorage.setItem(key, value);
  } catch {
    // a copy only
  }
};

/** Whether the project keeps an own copy of the folder's memory (any of its records). Unreadable: none. */
export const hasOwnFolderMemory = async (deps: FolderMemoryDeps, project: string, folder: string): Promise<boolean> => {
  try {
    return Object.keys(await deps.area.get(ownKeys(project, folder))).length > 0;
  } catch {
    return false;
  }
};

/**
 * The project's own copy of the folder's memory: kept already — taken as it is; else made from the shared records (the
 * terminal's without sessions). True — there is one now (or nothing to copy); false — the storage refused it, nothing
 * half-copied is left.
 */
export const copyFolderMemory = async (deps: FolderMemoryDeps, project: string, folder: string): Promise<boolean> => {
  if (await hasOwnFolderMemory(deps, project, folder)) return true;
  const shared = PROJECT_FOLDER_RECORD_PREFIXES.map(prefix => prefix + folder);
  let found: Record<string, unknown>;
  try {
    found = await deps.area.get(shared);
  } catch {
    return false;
  }
  const own = folderMemoryKeyOf(project, folder, 'own');
  const rows: Record<string, unknown> = {};
  for (const prefix of PROJECT_FOLDER_RECORD_PREFIXES) {
    const value = found[prefix + folder];
    if (value === undefined) continue;
    const copied = prefix === TERMINAL_LAYOUTS_PREFIX ? layoutsWithoutSessions(value) : value;
    if (copied !== null) rows[prefix + own] = copied;
  }
  if (Object.keys(rows).length === 0) return true;
  try {
    await deps.area.set(rows);
  } catch {
    try {
      await deps.area.remove(Object.keys(rows));
    } catch {
      // nothing more to take back
    }
    return false;
  }
  const tiles = localGet(deps, TILES_CACHE_PREFIX + folder);
  if (tiles !== null && rows[TILES_PREFIX + own] !== undefined) localSet(deps, TILES_CACHE_PREFIX + own, tiles);
  return true;
};

/**
 * «Forget this project’s own memory of {folder}» (and a folder taken from the project): the pair's own records go;
 * the answer puts them back as they were (the «Undo»). Never rejects.
 */
export const forgetOwnFolderMemory = async (
  deps: FolderMemoryDeps,
  project: string,
  folder: string,
): Promise<() => Promise<void>> => {
  const keys = ownKeys(project, folder);
  let kept: Record<string, unknown> = {};
  try {
    kept = await deps.area.get(keys);
  } catch {
    kept = {};
  }
  const copies = Object.keys(kept).flatMap(key => {
    const copy = tilesCopy(key);
    return copy ? [[copy, localGet(deps, copy)] as const] : [];
  });
  try {
    if (Object.keys(kept).length > 0) await deps.area.remove(Object.keys(kept));
  } catch {
    // what could not go stays
  }
  for (const [copy] of copies) localSet(deps, copy, null);
  return async () => {
    try {
      if (Object.keys(kept).length > 0) await deps.area.set(kept);
    } catch {
      // not given back
    }
    for (const [copy, value] of copies) if (value !== null) localSet(deps, copy, value);
  };
};

/** The folders a project keeps own copies of (by the storage's keys; without `getKeys` — none known). */
const ownCopiesOf = async (deps: FolderMemoryDeps, project: string): Promise<Map<string, string[]>> => {
  const found = new Map<string, string[]>();
  try {
    for (const key of deps.area.getKeys ? await deps.area.getKeys() : [])
      for (const prefix of PROJECT_FOLDER_RECORD_PREFIXES)
        if (key.startsWith(prefix)) {
          const parts = folderMemoryKeyParts(key.slice(prefix.length));
          if (parts?.project === project) found.set(parts.folder, [...(found.get(parts.folder) ?? []), key]);
        }
  } catch {
    // none known
  }
  return found;
};

/** The folders of a project with an own copy kept, of these. */
export const foldersWithOwnMemory = async (
  deps: FolderMemoryDeps,
  project: string,
  folders: readonly string[],
): Promise<string[]> => {
  const kept: string[] = [];
  for (const folder of folders) if (await hasOwnFolderMemory(deps, project, folder)) kept.push(folder);
  return kept;
};

/**
 * A choice of «Folder memory» (the project's, or a folder's in `folderMemoryOf`), written in the project's turn: every
 * folder of the project it makes own gets its copy first (or keeps the one kept); a copy the storage refuses writes no
 * choice (`storage`). A folder made shared keeps its own copy.
 */
export const chooseFolderMemory = (
  store: ProjectSettingsStore,
  deps: FolderMemoryDeps | null,
  project: { id: string; folders: readonly string[] },
  change: Pick<ProjectSettingsChange, 'folderMemory' | 'folderMemoryOf'>,
): Promise<ProjectSettingsWrite> =>
  store.set(project.id, change, {
    folders: project.folders,
    first: async () => {
      const [own, section] = await Promise.all([store.get(project.id), store.defaults()]);
      const next = changedProjectSettings(own, change, project.folders);
      for (const folder of project.folders)
        if (
          folderMemoryFor(next, section, folder) === 'own' &&
          !(deps && (await copyFolderMemory(deps, project.id, folder)))
        )
          return false;
      return true;
    },
  });

/** Whose memory the folder is in the project now: `own` — the project's own copy, else the shared one. */
export const folderMemoryNow = async (
  store: ProjectSettingsStore,
  project: string,
  folder: string,
): Promise<ProjectFolderMemory> => {
  const [own, section] = await Promise.all([store.get(project), store.defaults()]);
  return folderMemoryFor(own, section, folder);
};

/**
 * The part `folder-memory` of a project (project-settings §4.11): merged (`from` into `into`), each folder `into` keeps
 * no own copy of takes `from`'s, its keys moved; `from`'s other own copies go with it (its own records). Forgotten with
 * the project's own records. A folder taken from a project: `removeFolder` takes the pair's own records and answers
 * what puts them back.
 */
export const folderMemoryPart = (
  deps: () => FolderMemoryDeps | null,
): ProjectPartHandler & {
  removeFolder(project: string, folder: string): Promise<() => Promise<void>>;
} => ({
  id: 'folder-memory',
  async merge(from, into) {
    const found = deps();
    if (!found) return;
    const [theirs, mine] = await Promise.all([ownCopiesOf(found, from), ownCopiesOf(found, into)]);
    for (const [folder, keys] of theirs) {
      if (mine.has(folder)) continue;
      const rows = await found.area.get(keys);
      const moved = Object.fromEntries(
        Object.entries(rows).map(([key, value]) => [
          key.replace(`${from}~${folder}`, folderMemoryKeyOf(into, folder, 'own')),
          value,
        ]),
      );
      if (Object.keys(moved).length === 0) continue;
      await found.area.set(moved);
      for (const key of Object.keys(rows)) {
        const copy = tilesCopy(key);
        const value = copy ? localGet(found, copy) : null;
        if (copy && value !== null) localSet(found, tilesCopy(key.replace(`${from}~`, `${into}~`))!, value);
      }
    }
  },
  // Its own copies go with the project's own records (../projectRecords.ts `forgetProjects`).
  forget: () => Promise.resolve(),
  async removeFolder(project, folder) {
    const found = deps();
    return found ? forgetOwnFolderMemory(found, project, folder) : async () => undefined;
  },
});
