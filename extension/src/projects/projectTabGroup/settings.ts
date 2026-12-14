/**
 * Seam `ProjectTabGroupSettings` (project-tab-group): the person's two choices about a project's tab group, kept for
 * the Chrome profile —
 *
 *   keep  «Keep each project's tabs in a tab group»: a project's own pages, and the links opened from its Links,
 *         stand together in a tab group named and coloured after the project. Off by default; turned on, Settings asks
 *         Chrome for `tabGroups` first (./permission.ts), and it is `on` only while Chrome holds it
 *   fold  «Fold the other projects' groups when a project comes forward». Off by default; it works only while `keep`
 *         does
 *
 * One key each in chrome.storage.local (`projectTabGroup.keep`, `projectTabGroup.fold`); no key, or a value of another
 * type, is the default. Settings writes them; the service worker and the start page in a group read them, and every
 * change reaches them through chrome.storage.onChanged. A failed write keeps nothing and throws nothing.
 *
 * No DOM and no React: the service worker loads it.
 */

/** chrome.storage.local keys. */
export const PROJECT_TAB_GROUP_KEEP_KEY = 'projectTabGroup.keep';
export const PROJECT_TAB_GROUP_FOLD_KEY = 'projectTabGroup.fold';

export interface ProjectTabGroupSettings {
  readonly keep: boolean;
  readonly fold: boolean;
}

/** The defaults (project-tab-group §19): both off. */
export const PROJECT_TAB_GROUP_DEFAULTS: Readonly<ProjectTabGroupSettings> = { keep: false, fold: false };

export interface ProjectTabGroupSettingsStore {
  get(): Promise<ProjectTabGroupSettings>;
  set(change: Partial<ProjectTabGroupSettings>): Promise<void>;
  /** Each change, from this page or another; the undo. */
  subscribe(listener: (settings: ProjectTabGroupSettings) => void): () => void;
}

const KEYS = {
  keep: PROJECT_TAB_GROUP_KEEP_KEY,
  fold: PROJECT_TAB_GROUP_FOLD_KEY,
} as const satisfies Record<keyof ProjectTabGroupSettings, string>;
const READ = Object.values(KEYS);

const fromStored = (stored: Record<string, unknown>): ProjectTabGroupSettings => ({
  keep: typeof stored[KEYS.keep] === 'boolean' ? (stored[KEYS.keep] as boolean) : PROJECT_TAB_GROUP_DEFAULTS.keep,
  fold: typeof stored[KEYS.fold] === 'boolean' ? (stored[KEYS.fold] as boolean) : PROJECT_TAB_GROUP_DEFAULTS.fold,
});

const storable = (change: Partial<ProjectTabGroupSettings>): [string, boolean][] =>
  (Object.keys(KEYS) as (keyof ProjectTabGroupSettings)[]).flatMap(name =>
    typeof change[name] === 'boolean' ? [[KEYS[name], change[name] as boolean]] : [],
  );

/** chrome.storage's change event, as the store listens to it. */
type StorageEvents = Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;

/** Over an area of the extension's storage (or none: the defaults, nothing kept) and its change event. */
export const storedProjectTabGroupSettings = (
  area: () => Pick<chrome.storage.StorageArea, 'get' | 'set'> | null,
  events?: () => StorageEvents | null,
): ProjectTabGroupSettingsStore => {
  const get = async (): Promise<ProjectTabGroupSettings> => {
    try {
      const found = area();
      return found ? fromStored(await found.get(READ)) : { ...PROJECT_TAB_GROUP_DEFAULTS };
    } catch {
      return { ...PROJECT_TAB_GROUP_DEFAULTS };
    }
  };
  return {
    get,
    async set(change) {
      const entries = storable(change);
      if (!entries.length) return;
      try {
        await area()?.set(Object.fromEntries(entries));
      } catch {
        // nothing kept
      }
    },
    subscribe(listener) {
      let target: StorageEvents | null | undefined;
      try {
        target = events?.();
      } catch {
        target = null;
      }
      if (!target) return () => undefined;
      const on = (changes: Record<string, chrome.storage.StorageChange>, name?: string): void => {
        if ((name === undefined || name === 'local') && READ.some(key => key in changes)) void get().then(listener);
      };
      target.addListener(on);
      return () => target.removeListener(on);
    },
  };
};

/** chrome.storage.local of this page or the worker. */
export const chromeProjectTabGroupSettings = (): ProjectTabGroupSettingsStore =>
  storedProjectTabGroupSettings(
    () => (typeof chrome !== 'undefined' && chrome.storage?.local ? chrome.storage.local : null),
    () => (typeof chrome !== 'undefined' && chrome.storage?.onChanged ? chrome.storage.onChanged : null),
  );

/** For the page's life only: tests, and a host without storage. */
export const memoryProjectTabGroupSettings = (
  start: Partial<ProjectTabGroupSettings> = {},
): ProjectTabGroupSettingsStore & { readonly kept: ProjectTabGroupSettings } => {
  let kept: ProjectTabGroupSettings = { ...PROJECT_TAB_GROUP_DEFAULTS, ...start };
  const listeners = new Set<(settings: ProjectTabGroupSettings) => void>();
  return {
    get kept() {
      return kept;
    },
    get: () => Promise.resolve({ ...kept }),
    set(change) {
      const entries = (Object.keys(KEYS) as (keyof ProjectTabGroupSettings)[]).filter(
        name => typeof change[name] === 'boolean',
      );
      if (!entries.length) return Promise.resolve();
      kept = { ...kept, ...Object.fromEntries(entries.map(name => [name, change[name]])) };
      for (const listener of [...listeners]) listener({ ...kept });
      return Promise.resolve();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
};
