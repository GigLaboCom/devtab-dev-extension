/**
 * Seam `ProjectSettingsStore` (project-settings §5) — where a project's own settings and the section's defaults are
 * kept:
 *
 *   storedProjectSettings  over an area of chrome.storage.local's shape: a project's record `projects.settings.<id>`,
 *                          the section's `projects.defaults` (./settings.ts), and the tab-group switches of Settings read
 *                          from their keys of today (`projectTabGroup.keep`, `.fold` — written by their own block, never
 *                          here). Each change is one field: read, changed and written in one turn — a Web Lock
 *                          `devtab-project-settings:<id>` for a project, `devtab-project-defaults` for the section (shared
 *                          by every page of the extension), or the page's own queue where there are no locks. A record of
 *                          another version reads as nothing said and is not written over until the person chooses; a
 *                          record with nothing said is not kept (its key goes)
 *   chromeProjectSettings  the same over chrome.storage.local, read when it is called
 *   memoryProjectSettings  the page's memory: the tests
 *
 * No promise rejects: a failed write answers with its reason, a failed read is nothing said. Nothing goes to
 * chrome.storage.sync, nothing to the companion. The log hears only `'read project settings'`, `'save project
 * settings'`.
 */
import {
  PROJECT_DEFAULTS_KEY,
  PROJECT_SECTION_BUILT_IN,
  changedProjectDefaults,
  changedProjectSettings,
  projectDefaultsRecordOf,
  projectDefaultsStored,
  projectOfSettingsKey,
  projectSettingsKey,
  projectSettingsRecordOf,
  projectSettingsStored,
} from './settings';
import { PROJECT_TAB_GROUP_FOLD_KEY, PROJECT_TAB_GROUP_KEEP_KEY } from '../projectTabGroup/settings';
import type {
  OwnProjectSettings,
  ProjectDefaultsChange,
  ProjectDefaultsRecord,
  ProjectSettingsChange,
  SectionProjectSettings,
} from './settings';

/** The Web Lock a project's changes take turns on: this and the project's id. */
export const PROJECT_SETTINGS_LOCK = 'devtab-project-settings:';
/** The Web Lock the section's changes take turns on. */
export const PROJECT_DEFAULTS_LOCK = 'devtab-project-defaults';

/** The only words the store says to the log. */
export type ProjectSettingsPhrase = 'read project settings' | 'save project settings';

/** What came of a write. */
export type ProjectSettingsWrite =
  { readonly ok: true } | { readonly ok: false; readonly reason: 'storage' | 'failed' };

/** What a change heard is of: a project's record, or the section's (its record or a tab-group switch). */
export type ProjectSettingsHeard = { readonly project: string } | { readonly section: true };

/** A switch a project may want on: whether the section or any project still wants it (`anyWants`). */
export type ProjectSettingsSwitch = 'group' | 'fold' | 'ownWindow';

export interface ProjectSettingsSetOptions {
  /** The project's folders now: a folder's word of another folder goes. */
  readonly folders?: readonly string[];
  /**
   * Done first, in the same turn: when it answers false, nothing is written and the answer is `storage` (a folder's own
   * memory that could not be copied, ./folderMemory.ts).
   */
  readonly first?: () => Promise<boolean>;
}

export interface ProjectSettingsStore {
  /** A project's own record; null — nothing said (none, another version, unreadable). */
  get(project: string): Promise<OwnProjectSettings | null>;
  /** One change of a project's record; a field to null — «Default». */
  set(
    project: string,
    change: ProjectSettingsChange,
    options?: ProjectSettingsSetOptions,
  ): Promise<ProjectSettingsWrite>;
  /** «Use the section’s settings»: the project's record goes. */
  clear(project: string): Promise<ProjectSettingsWrite>;
  /** What the section says: its tab-group switches and its record. */
  defaults(): Promise<SectionProjectSettings>;
  /** One change of the section's record; a field to null — the built-in. */
  setDefaults(change: ProjectDefaultsChange): Promise<ProjectSettingsWrite>;
  /** «Reset to defaults»: the section's record goes; the tab-group switches stay. */
  clearDefaults(): Promise<ProjectSettingsWrite>;
  /** Each change, made on this page or another; the undo. */
  watch(listener: (heard: ProjectSettingsHeard) => void): () => void;
  /** Whether the section, or any project, says `on` for the switch (groups: whether `tabGroups` is still needed). */
  anyWants(field: ProjectSettingsSwitch, value: 'on'): Promise<boolean>;
  /** Every project's record that says something, by the project's id (the service worker's memory of them). */
  all(): Promise<ReadonlyMap<string, OwnProjectSettings>>;
}

/** What the stored settings need of a storage area: `chrome.storage.local`'s promise form. */
export interface ProjectSettingsDeps {
  area: Pick<chrome.storage.StorageArea, 'get' | 'set' | 'remove'> & { getKeys?: () => Promise<string[]> };
  onChanged?: Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;
  /** One record's changes, one at a time (the lock's name); absent: a Web Lock, or the page's own queue. */
  serially?: <T>(lock: string, work: () => Promise<T>) => Promise<T>;
  warn?: (what: ProjectSettingsPhrase) => void;
}

/** Whether a refused write says the storage is full (Chrome's message names its quota; read for this only). */
const isQuota = (error: unknown): boolean =>
  /QUOTA_BYTES/.test(error instanceof Error ? error.message : typeof error === 'string' ? error : '');

/** The page's own queue for each lock, where the browser has no Web Locks. */
const pageQueue = (): (<T>(lock: string, work: () => Promise<T>) => Promise<T>) => {
  const queues = new Map<string, Promise<unknown>>();
  return <T>(lock: string, work: () => Promise<T>): Promise<T> => {
    const next = (queues.get(lock) ?? Promise.resolve()).then(work, work);
    queues.set(
      lock,
      next.catch(() => undefined),
    );
    return next;
  };
};

const sectionOf = (stored: Record<string, unknown>): SectionProjectSettings => ({
  ...(projectDefaultsRecordOf(stored[PROJECT_DEFAULTS_KEY]) ?? {}),
  group:
    typeof stored[PROJECT_TAB_GROUP_KEEP_KEY] === 'boolean'
      ? (stored[PROJECT_TAB_GROUP_KEEP_KEY] as boolean)
      : PROJECT_SECTION_BUILT_IN.group,
  fold:
    typeof stored[PROJECT_TAB_GROUP_FOLD_KEY] === 'boolean'
      ? (stored[PROJECT_TAB_GROUP_FOLD_KEY] as boolean)
      : PROJECT_SECTION_BUILT_IN.fold,
});

const SECTION_KEYS = [PROJECT_DEFAULTS_KEY, PROJECT_TAB_GROUP_KEEP_KEY, PROJECT_TAB_GROUP_FOLD_KEY];

/** Two records the same, whatever the order of their keys (chrome.storage gives a record back with its keys sorted). */
const sameRecord = (a: unknown, b: unknown): boolean => {
  const sorted = (value: unknown): unknown =>
    typeof value === 'object' && value !== null && !Array.isArray(value)
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map(key => [key, sorted((value as Record<string, unknown>)[key])]),
        )
      : value;
  return JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
};

const OK: ProjectSettingsWrite = { ok: true };
const FAILED: ProjectSettingsWrite = { ok: false, reason: 'failed' };
const FULL: ProjectSettingsWrite = { ok: false, reason: 'storage' };

const sectionWants = (section: SectionProjectSettings, field: ProjectSettingsSwitch): boolean =>
  field === 'ownWindow' ? section.ownWindow === true : section[field];

export const storedProjectSettings = (deps: () => ProjectSettingsDeps | null): ProjectSettingsStore => {
  const queue = pageQueue();
  const say = (found: ProjectSettingsDeps, what: ProjectSettingsPhrase): void => {
    try {
      found.warn?.(what);
    } catch {
      // the log is not the store's to keep
    }
  };
  const turn = <T>(found: ProjectSettingsDeps, lock: string, work: () => Promise<T>): Promise<T> => {
    if (found.serially) return found.serially(lock, work);
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
    return locks ? (locks.request(lock, work) as Promise<T>) : queue(lock, work);
  };
  /** Writes a record or, with nothing said, takes its key away. */
  const put = async (
    found: ProjectSettingsDeps,
    key: string,
    stored: Record<string, unknown> | null,
  ): Promise<ProjectSettingsWrite> => {
    try {
      if (stored) await found.area.set({ [key]: stored });
      else await found.area.remove(key);
      return OK;
    } catch (error) {
      say(found, 'save project settings');
      return isQuota(error) ? FULL : FAILED;
    }
  };
  const readOwn = async (found: ProjectSettingsDeps, key: string): Promise<OwnProjectSettings | null> => {
    try {
      return projectSettingsRecordOf((await found.area.get(key))[key]);
    } catch {
      say(found, 'read project settings');
      return null;
    }
  };
  const readSection = async (found: ProjectSettingsDeps): Promise<SectionProjectSettings> => {
    try {
      return sectionOf(await found.area.get(SECTION_KEYS));
    } catch {
      say(found, 'read project settings');
      return { ...PROJECT_SECTION_BUILT_IN };
    }
  };
  /** Every project's record that says something, by the project's id. */
  const everyOwn = async (found: ProjectSettingsDeps): Promise<Map<string, OwnProjectSettings>> => {
    const records = new Map<string, OwnProjectSettings>();
    try {
      const all = found.area.getKeys
        ? await found.area.get((await found.area.getKeys()).filter(key => projectOfSettingsKey(key) !== null))
        : await found.area.get(null);
      for (const [key, raw] of Object.entries(all)) {
        const project = projectOfSettingsKey(key);
        const record = project ? projectSettingsRecordOf(raw) : null;
        if (project && record) records.set(project, record);
      }
    } catch {
      say(found, 'read project settings');
    }
    return records;
  };

  return {
    async get(project) {
      const found = deps();
      const key = projectSettingsKey(project);
      return found && key ? readOwn(found, key) : null;
    },
    set(project, change, options = {}) {
      const found = deps();
      const key = projectSettingsKey(project);
      if (!found || !key) return Promise.resolve(FAILED);
      return turn(found, PROJECT_SETTINGS_LOCK + project, async () => {
        if (options.first && !(await options.first())) return FULL;
        let raw: unknown;
        try {
          raw = (await found.area.get(key))[key];
        } catch {
          say(found, 'read project settings');
          return FAILED;
        }
        // Another version's record reads as nothing said: the person's choice writes a record of this one anew.
        const before = projectSettingsRecordOf(raw);
        const stored = projectSettingsStored(changedProjectSettings(before, change, options.folders));
        // Nothing said before or after (another version's record among it): nothing is written.
        if (stored === null && before === null) return OK;
        if (sameRecord(stored, raw)) return OK;
        return put(found, key, stored);
      }).catch(() => FAILED);
    },
    clear(project) {
      const found = deps();
      const key = projectSettingsKey(project);
      if (!found || !key) return Promise.resolve(FAILED);
      return turn(found, PROJECT_SETTINGS_LOCK + project, () => put(found, key, null)).catch(() => FAILED);
    },
    async defaults() {
      const found = deps();
      return found ? readSection(found) : { ...PROJECT_SECTION_BUILT_IN };
    },
    setDefaults(change) {
      const found = deps();
      if (!found) return Promise.resolve(FAILED);
      return turn(found, PROJECT_DEFAULTS_LOCK, async () => {
        let raw: unknown;
        try {
          raw = (await found.area.get(PROJECT_DEFAULTS_KEY))[PROJECT_DEFAULTS_KEY];
        } catch {
          say(found, 'read project settings');
          return FAILED;
        }
        const before = projectDefaultsRecordOf(raw);
        const stored = projectDefaultsStored(changedProjectDefaults(before, change));
        if (stored === null && before === null) return OK;
        if (sameRecord(stored, raw)) return OK;
        return put(found, PROJECT_DEFAULTS_KEY, stored);
      }).catch(() => FAILED);
    },
    clearDefaults() {
      const found = deps();
      if (!found) return Promise.resolve(FAILED);
      return turn(found, PROJECT_DEFAULTS_LOCK, () => put(found, PROJECT_DEFAULTS_KEY, null)).catch(() => FAILED);
    },
    watch(listener) {
      const found = deps();
      if (!found?.onChanged) return () => undefined;
      const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area?: string): void => {
        if (area !== undefined && area !== 'local') return;
        let section = false;
        for (const key of Object.keys(changes)) {
          if (SECTION_KEYS.includes(key)) section = true;
          const project = projectOfSettingsKey(key);
          if (project) listener({ project });
        }
        if (section) listener({ section: true });
      };
      found.onChanged.addListener(onChanged);
      return () => found.onChanged?.removeListener(onChanged);
    },
    async anyWants(field, value) {
      const found = deps();
      if (!found) return false;
      if (sectionWants(await readSection(found), field)) return true;
      for (const record of (await everyOwn(found)).values()) if (record[field] === value) return true;
      return false;
    },
    async all() {
      const found = deps();
      return found ? everyOwn(found) : new Map();
    },
  };
};

/** chrome.storage.local, read when called: any page of the extension, and its worker. */
export const chromeProjectSettings = (warn?: (what: ProjectSettingsPhrase) => void): ProjectSettingsStore =>
  storedProjectSettings(() =>
    typeof chrome !== 'undefined' && chrome.storage?.local
      ? {
          area: chrome.storage.local as ProjectSettingsDeps['area'],
          onChanged: chrome.storage.onChanged,
          ...(warn && { warn }),
        }
      : null,
  );

/** The page's memory: the tests. The section's tab-group switches are kept here too (`switches` changes them). */
export const memoryProjectSettings = (
  start: {
    projects?: Readonly<Record<string, OwnProjectSettings>>;
    defaults?: ProjectDefaultsRecord;
    group?: boolean;
    fold?: boolean;
  } = {},
): ProjectSettingsStore & {
  readonly kept: ReadonlyMap<string, OwnProjectSettings>;
  readonly section: () => ProjectDefaultsRecord | null;
  switches(change: { group?: boolean; fold?: boolean }): void;
} => {
  const kept = new Map<string, OwnProjectSettings>(Object.entries(start.projects ?? {}));
  let record: ProjectDefaultsRecord | null = start.defaults ?? null;
  let switches = { group: start.group ?? false, fold: start.fold ?? false };
  const listeners = new Set<(heard: ProjectSettingsHeard) => void>();
  const tell = (heard: ProjectSettingsHeard): void => {
    for (const listener of [...listeners]) listener(heard);
  };
  const sectionNow = (): SectionProjectSettings => ({ ...(record ?? {}), ...switches });
  return {
    kept,
    section: () => record,
    switches(change) {
      switches = { ...switches, ...change };
      tell({ section: true });
    },
    get: project => Promise.resolve(kept.get(project) ?? null),
    async set(project, change, options = {}) {
      if (!projectSettingsKey(project)) return FAILED;
      if (options.first && !(await options.first())) return FULL;
      const next = changedProjectSettings(kept.get(project) ?? null, change, options.folders);
      if (JSON.stringify(next) === JSON.stringify(kept.get(project) ?? null)) return OK;
      if (next) kept.set(project, next);
      else kept.delete(project);
      tell({ project });
      return OK;
    },
    clear(project) {
      if (kept.delete(project)) tell({ project });
      return Promise.resolve(OK);
    },
    defaults: () => Promise.resolve(sectionNow()),
    setDefaults(change) {
      const next = changedProjectDefaults(record, change);
      if (JSON.stringify(next) !== JSON.stringify(record)) {
        record = next;
        tell({ section: true });
      }
      return Promise.resolve(OK);
    },
    clearDefaults() {
      if (record !== null) {
        record = null;
        tell({ section: true });
      }
      return Promise.resolve(OK);
    },
    watch(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    anyWants(field, value) {
      if (sectionWants(sectionNow(), field)) return Promise.resolve(true);
      return Promise.resolve([...kept.values()].some(own => own[field] === value));
    },
    all: () => Promise.resolve(new Map(kept)),
  };
};
