/**
 * Seam `FolderViewSettings` (project-folders-tree §4.1) — the page's one way to project-settings' setting «Folders»
 * (`folderView`): which view a project with several folders shows, and the quick switch's write. Everything the page
 * knows of the setting's storage is here, so the join with project-settings' store (`ProjectSettingsStore`,
 * `projectSettingsOf`) is this one file.
 *
 * The records are project-settings' (its §5), version 1, in chrome.storage.local:
 *   `projects.settings.<project>` = `{ version: 1, …, folderView?: 'one' | 'tree' }` — the project's own value (none:
 *                                  «Default»); the switch writes this field alone and keeps every other one;
 *   `projects.defaults`          = `{ version: 1, …, folderView?: 'one' | 'tree' }` — the section's default (none: the
 *                                  built-in), written by Settings → «Project defaults» → «Folders», read here only.
 * Precedence: the project's own value, else the section's, else the built-in `tree` (`FOLDER_VIEW_BUILT_IN`). A record
 * of another version reads as having no value and is never written over (the switch then says the view was not
 * saved). The project's record is changed under project-settings' Web Lock `devtab-project-settings:<id>` (the page's
 * own queue where there are no Web Locks), so a write here and one from the project's settings never lose each other.
 *
 * Never rejects; nothing is logged here.
 */
import { isProjectFolderView } from './projectFolderView';
import { isProjectId } from './projectId';
import type { ProjectFolderView } from './projectFolderView';

/** chrome.storage.local: a project's own settings, under this and the project's id (project-settings §5). */
export const FOLDER_VIEW_PROJECT_PREFIX = 'projects.settings.';
/** chrome.storage.local: the section's defaults for new projects (project-settings §5). */
export const FOLDER_VIEW_DEFAULTS_KEY = 'projects.defaults';
/** Both records' version; another one reads as empty and is not written over. */
export const FOLDER_VIEW_RECORD_VERSION = 1;
/** The view where neither the project nor the section says one (project-settings `PROJECT_SETTINGS_BUILT_IN`). */
export const FOLDER_VIEW_BUILT_IN: ProjectFolderView = 'tree';
/** project-settings' lock of a project's record. */
const LOCK = 'devtab-project-settings:';

/** What is chosen for a project: its own value and the section's (null — none written). */
export interface FolderViewChoice {
  own: ProjectFolderView | null;
  section: ProjectFolderView | null;
}

/** The project's own value, over the section's, over the built-in. */
export const folderViewChosen = (choice: FolderViewChoice): ProjectFolderView =>
  choice.own ?? choice.section ?? FOLDER_VIEW_BUILT_IN;

export interface FolderViewSettings {
  /** What is chosen for the project now. */
  read(project: string): Promise<FolderViewChoice>;
  /** The project's own value written (the switch); false — not written: the storage refused, or another version. */
  setOwn(project: string, view: ProjectFolderView): Promise<boolean>;
  /** A change of any project's record or of the section's; gives back the unsubscribe. */
  watch(listener: () => void): () => void;
}

type Area = Pick<chrome.storage.StorageArea, 'get' | 'set'>;

export interface FolderViewSettingsDeps {
  area: Area;
  onChanged?: Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;
}

/** The `folderView` a record of version 1 holds; null — none, a record of another version, or not a record. */
export const folderViewOfRecord = (raw: unknown): ProjectFolderView | null => {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const { version, folderView } = raw as { version?: unknown; folderView?: unknown };
  return version === FOLDER_VIEW_RECORD_VERSION && isProjectFolderView(folderView) ? folderView : null;
};

/**
 * The project's record with `folderView` set, every other field kept; null — a record that is not this version's
 * (kept as it is). No record: a new one with the field alone.
 */
export const withFolderView = (raw: unknown, view: ProjectFolderView): Record<string, unknown> | null => {
  if (raw === undefined || raw === null) return { version: FOLDER_VIEW_RECORD_VERSION, folderView: view };
  if (typeof raw !== 'object' || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  return record.version === FOLDER_VIEW_RECORD_VERSION ? { ...record, folderView: view } : null;
};

/** The page's own queue for each project, where the browser has no Web Locks. */
const pageQueue = (): (<T>(project: string, work: () => Promise<T>) => Promise<T>) => {
  const queues = new Map<string, Promise<unknown>>();
  return <T>(project: string, work: () => Promise<T>): Promise<T> => {
    const next = (queues.get(project) ?? Promise.resolve()).then(work, work);
    queues.set(
      project,
      next.catch(() => undefined),
    );
    return next;
  };
};

/** Over an area of chrome.storage.local's shape, read when it is used (null: none — nothing is chosen or kept). */
export const storedFolderViewSettings = (deps: () => FolderViewSettingsDeps | null): FolderViewSettings => {
  const queue = pageQueue();
  const turn = <T>(project: string, work: () => Promise<T>): Promise<T> => {
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
    return locks ? (locks.request(LOCK + project, work) as Promise<T>) : queue(project, work);
  };
  return {
    async read(project) {
      const found = deps();
      if (!found || !isProjectId(project)) return { own: null, section: null };
      try {
        const key = FOLDER_VIEW_PROJECT_PREFIX + project;
        const got = await found.area.get([key, FOLDER_VIEW_DEFAULTS_KEY]);
        return { own: folderViewOfRecord(got[key]), section: folderViewOfRecord(got[FOLDER_VIEW_DEFAULTS_KEY]) };
      } catch {
        return { own: null, section: null };
      }
    },
    setOwn(project, view) {
      const found = deps();
      if (!found || !isProjectId(project) || !isProjectFolderView(view)) return Promise.resolve(false);
      const key = FOLDER_VIEW_PROJECT_PREFIX + project;
      return turn(project, async () => {
        const next = withFolderView((await found.area.get(key))[key], view);
        if (!next) return false;
        await found.area.set({ [key]: next });
        return true;
      }).catch(() => false);
    },
    watch(listener) {
      const found = deps();
      if (!found?.onChanged) return () => undefined;
      const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area?: string): void => {
        if (area !== undefined && area !== 'local') return;
        if (Object.keys(changes).some(k => k === FOLDER_VIEW_DEFAULTS_KEY || k.startsWith(FOLDER_VIEW_PROJECT_PREFIX)))
          listener();
      };
      found.onChanged.addListener(onChanged);
      return () => found.onChanged?.removeListener(onChanged);
    },
  };
};

/** chrome.storage.local, where the page has it. */
export const chromeFolderViewSettings = (): FolderViewSettings =>
  storedFolderViewSettings(() =>
    typeof chrome !== 'undefined' && chrome.storage?.local
      ? { area: chrome.storage.local, onChanged: chrome.storage.onChanged }
      : null,
  );

/** The page's memory: the tests. `refuse` — the switch's write fails (a full storage). */
export const memoryFolderViewSettings = (
  start: { own?: Readonly<Record<string, ProjectFolderView>>; section?: ProjectFolderView | null } = {},
): FolderViewSettings & {
  readonly own: Map<string, ProjectFolderView>;
  section: ProjectFolderView | null;
  refuse: boolean;
  /** The section's default changed (Settings, in a test). */
  setSection(view: ProjectFolderView | null): void;
} => {
  const listeners = new Set<() => void>();
  const tell = (): void => listeners.forEach(listener => listener());
  const store = {
    own: new Map(Object.entries(start.own ?? {})),
    section: start.section ?? null,
    refuse: false,
    read: (project: string) =>
      Promise.resolve({ own: store.own.get(project) ?? null, section: store.section } as FolderViewChoice),
    setOwn: (project: string, view: ProjectFolderView) => {
      if (store.refuse || !isProjectId(project)) return Promise.resolve(false);
      store.own.set(project, view);
      tell();
      return Promise.resolve(true);
    },
    watch: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    setSection: (view: ProjectFolderView | null) => {
      store.section = view;
      tell();
    },
  };
  return store;
};
