/**
 * Seam `OpenFilesSettings` — what the extension keeps about files opened from the system and scratches the companion
 * opens (docs/research/open-with.md §5.4, D63; everything else — which entries are on, which browser and profile, which
 * file types — is the companion's, set in the terminal):
 *
 *   openIn        where a file or a scratch the companion opens goes: `last-active` — the DevTab.Dev tab the person
 *                 used last (the default, as an editor's «open in the existing window»), whatever it shows; `new-tab` —
 *                 a new tab of its own. With no tab of ours open: a new tab (Chrome open), or the companion starts the
 *                 browser (Chrome closed). The service worker chooses (src/background/companion/hub.ts).
 *   bringForward  the tab and its window come forward when a file arrives
 *   opened        a file was opened here once: from then on the «Files» group shows even when its list is empty
 *
 * One key each in `chrome.storage.local`; the page's memory where there is none. A failed write only loses the memory.
 * `openIn` replaced the switch «Open it in this tab» (`openFiles.reuseTab`): a stored «off» there reads as `new-tab`
 * until `openIn` is set.
 */

/** chrome.storage.local keys. */
export const OPEN_FILES_OPEN_IN_KEY = 'openFiles.openIn';
/** The former switch, read only while `openIn` is not stored. */
export const OPEN_FILES_REUSE_TAB_KEY = 'openFiles.reuseTab';
export const OPEN_FILES_BRING_FORWARD_KEY = 'openFiles.bringForward';
export const OPEN_FILES_OPENED_KEY = 'openFiles.opened';

/** Where a file or a scratch the companion opens goes. */
export type OpenIn = 'last-active' | 'new-tab';
export const OPEN_IN: readonly OpenIn[] = ['last-active', 'new-tab'];

export interface OpenFilesSettings {
  openIn: OpenIn;
  bringForward: boolean;
  opened: boolean;
}

/** The defaults (D22, D63): the tab used last, brought forward; nothing opened yet. */
export const OPEN_FILES_DEFAULTS: Readonly<OpenFilesSettings> = {
  openIn: 'last-active',
  bringForward: true,
  opened: false,
};

export interface OpenFilesSettingsStore {
  get(): Promise<OpenFilesSettings>;
  set(change: Partial<OpenFilesSettings>): Promise<void>;
  /** Each change, from this page or another (Settings and the Projects section show the same value); the undo. */
  subscribe?(listener: (settings: OpenFilesSettings) => void): () => void;
}

const KEYS = {
  openIn: OPEN_FILES_OPEN_IN_KEY,
  bringForward: OPEN_FILES_BRING_FORWARD_KEY,
  opened: OPEN_FILES_OPENED_KEY,
} as const satisfies Record<keyof OpenFilesSettings, string>;
const READ = [...Object.values(KEYS), OPEN_FILES_REUSE_TAB_KEY];

const fromStored = (stored: Record<string, unknown>): OpenFilesSettings => {
  const flag = (name: 'bringForward' | 'opened'): boolean =>
    typeof stored[KEYS[name]] === 'boolean' ? (stored[KEYS[name]] as boolean) : OPEN_FILES_DEFAULTS[name];
  const openIn = OPEN_IN.includes(stored[KEYS.openIn] as OpenIn)
    ? (stored[KEYS.openIn] as OpenIn)
    : stored[OPEN_FILES_REUSE_TAB_KEY] === false
      ? 'new-tab'
      : OPEN_FILES_DEFAULTS.openIn;
  return { openIn, bringForward: flag('bringForward'), opened: flag('opened') };
};

/** Whether a value may be stored under the setting's key. */
const storable = (name: string, value: unknown): boolean =>
  name === 'openIn' ? OPEN_IN.includes(value as OpenIn) : name in KEYS && typeof value === 'boolean';

/** chrome.storage's change event, as the store listens to it. */
type StorageEvents = Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;

/** Over an area of the extension's storage (or none: the defaults, nothing kept), and its change event. */
export const storedOpenFilesSettings = (
  area: () => Pick<chrome.storage.StorageArea, 'get' | 'set'> | null,
  events?: () => StorageEvents | null,
): OpenFilesSettingsStore => {
  const get = async (): Promise<OpenFilesSettings> => {
    try {
      const found = area();
      return found ? fromStored(await found.get(READ)) : { ...OPEN_FILES_DEFAULTS };
    } catch {
      return { ...OPEN_FILES_DEFAULTS };
    }
  };
  return {
    get,
    async set(change) {
      const entries = Object.entries(change).filter(([k, v]) => storable(k, v));
      if (!entries.length) return;
      try {
        await area()?.set(Object.fromEntries(entries.map(([k, v]) => [KEYS[k as keyof OpenFilesSettings], v])));
      } catch {
        // the memory only
      }
    },
    subscribe(listener) {
      const target = events?.();
      if (!target) return () => undefined;
      const keys = READ;
      const on = (changes: Record<string, chrome.storage.StorageChange>, name: string): void => {
        if (name === 'local' && keys.some(k => k in changes)) void get().then(listener);
      };
      target.addListener(on);
      return () => target.removeListener(on);
    },
  };
};

export const chromeOpenFilesSettings = (): OpenFilesSettingsStore =>
  storedOpenFilesSettings(
    () => (typeof chrome !== 'undefined' && chrome.storage?.local ? chrome.storage.local : null),
    () => (typeof chrome !== 'undefined' && chrome.storage?.onChanged ? chrome.storage.onChanged : null),
  );

/** For the page's life only: tests, and a host without storage. */
export const memoryOpenFilesSettings = (
  start: Partial<OpenFilesSettings> = {},
): OpenFilesSettingsStore & { kept: OpenFilesSettings } => {
  const kept = { ...OPEN_FILES_DEFAULTS, ...start };
  const listeners = new Set<(settings: OpenFilesSettings) => void>();
  return {
    kept,
    get: () => Promise.resolve({ ...kept }),
    set(change) {
      Object.assign(kept, change);
      for (const listener of [...listeners]) listener({ ...kept });
      return Promise.resolve();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};
