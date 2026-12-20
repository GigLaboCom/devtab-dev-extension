/**
 * Seam `ShownFolders` (project-parts §4.3) — the folder a project with several folders showed last: the page opens the
 * project on it when the address names none. A record of the project, `projects.shownFolder.<id>` =
 * `{ version: 1, folder }` in chrome.storage.local (its prefix is among the project's own, ./projectRecords.ts: it goes
 * with the project, comes back with «Undo», stays the merged-into project's). Both views of a project's folders read it
 * (project-folders-tree: the current folder of the one-tree view is the same record).
 *
 * A record of another version reads as none, and a folder the project no longer holds is passed over (`shownFolderOf`,
 * ./projectEntities.ts): the project opens on its first folder. Never rejects; nothing is logged.
 */
import { isFolderId, isProjectId } from './projectId';

/** chrome.storage.local: the folder a project showed last, under this and the project's id. */
export const SHOWN_FOLDER_PREFIX = 'projects.shownFolder.';
/** The record's version; another one reads as none. */
export const SHOWN_FOLDER_VERSION = 1;

export interface ShownFolders {
  /** The folder the project showed last; null — none kept, or not readable. */
  get(project: string): Promise<string | null>;
  /** Keeps the folder as the one the project shows. */
  set(project: string, folder: string): Promise<void>;
}

/** A stored record as this version reads it: the folder's id, or null. */
export const shownFolderRecordOf = (raw: unknown): string | null => {
  if (typeof raw !== 'object' || raw === null) return null;
  const { version, folder } = raw as { version?: unknown; folder?: unknown };
  return version === SHOWN_FOLDER_VERSION && isFolderId(folder) ? folder : null;
};

/** Over an area of chrome.storage.local's shape, read when it is used (null: none — nothing is kept). */
export const storedShownFolders = (
  area: () => Pick<chrome.storage.StorageArea, 'get' | 'set'> | null,
): ShownFolders => ({
  async get(project) {
    const found = area();
    if (!found || !isProjectId(project)) return null;
    try {
      const key = SHOWN_FOLDER_PREFIX + project;
      return shownFolderRecordOf((await found.get(key))[key]);
    } catch {
      return null;
    }
  },
  async set(project, folder) {
    const found = area();
    if (!found || !isProjectId(project) || !isFolderId(folder)) return;
    try {
      await found.set({ [SHOWN_FOLDER_PREFIX + project]: { version: SHOWN_FOLDER_VERSION, folder } });
    } catch {
      // not kept: the project opens on its first folder next time
    }
  },
});

/** chrome.storage.local, where the page has it. */
export const chromeShownFolders = (): ShownFolders =>
  storedShownFolders(() => (typeof chrome !== 'undefined' && chrome.storage?.local) || null);

/** The page's memory: the tests. */
export const memoryShownFolders = (
  start: Readonly<Record<string, string>> = {},
): ShownFolders & {
  readonly kept: ReadonlyMap<string, string>;
} => {
  const kept = new Map(Object.entries(start));
  return {
    kept,
    get: project => Promise.resolve(kept.get(project) ?? null),
    set: (project, folder) => {
      if (isProjectId(project) && isFolderId(folder)) kept.set(project, folder);
      return Promise.resolve();
    },
  };
};
