/**
 * The copy of the scratches on a web page (D59; seam `ScratchStore`, ./store.ts): the same copy as the extension's
 * (./storage.ts, `areaScratches`) over another area — IndexedDB of the page's origin instead of `chrome.storage.local` —
 * so the engine, the revisions, the limits and the refusals are the extension's own. The product site's scratches page
 * keeps them here (packages/tools/web, `mountScratches`): in this browser, on that site, and nowhere else.
 *
 *   database   `devtab-scratches` (SCRATCHES_DB), one object store `area`: a row per key, the key out of line — the
 *              list under `scratches`, each text under `scratch:<id>`, as chrome.storage.local holds them
 *   one `set`  one transaction: the list and a text change together or not at all, as Chrome's `set` does
 *   the tabs   take turns on the same Web Lock as the extension's pages (`SCRATCH_LOCK`), and each change is told to the
 *              other tabs of the origin on a BroadcastChannel (SCRATCHES_CHANNEL) in the shape of Chrome's
 *              `storage.onChanged` — the keys that changed, area `local` —, so a second tab follows the first
 *   full       the browser's quota answers `QuotaExceededError`; the copy reads any error naming a quota as `full`
 *
 * No `chrome.*` and nothing of the page: a factory of IndexedDB, and the channel, come in as parameters (tests give
 * fake-indexeddb's).
 */
import { areaScratches, webLock } from './storage';
import type { ScratchArea, ScratchReplica } from './storage';

/** The database of the scratches on a web page. */
export const SCRATCHES_DB = 'devtab-scratches';
/** Its one object store: chrome.storage.local's rows. */
const STORE = 'area';
const VERSION = 1;
/** The channel the tabs of the origin tell each other a change on. */
export const SCRATCHES_CHANNEL = 'devtab-scratches';

/** What the copy hears of another tab: Chrome's `storage.onChanged` listener's shape (the keys, area `local`). */
type ChangeListener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => void;

/** The same one as `areaScratches` takes for `chrome.storage.onChanged`. */
export interface AreaEvents {
  addListener(listener: ChangeListener): void;
  removeListener(listener: ChangeListener): void;
}

/** What the tabs say to each other: the keys one of them changed. */
interface Told {
  keys: string[];
}

const isTold = (data: unknown): data is Told =>
  typeof data === 'object' &&
  data !== null &&
  Array.isArray((data as Told).keys) &&
  (data as Told).keys.every(k => typeof k === 'string');

const done = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB refused'));
  });

const finished = (tx: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB refused'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB aborted the write'));
  });

/** Opens (and, the first time, makes) the database. */
export const openScratchesDb = (factory: IDBFactory, name = SCRATCHES_DB): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = factory.open(name, VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => {
      const db = request.result;
      // A newer page asks for another version: this one lets go rather than block it.
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error ?? new Error('IndexedDB did not open'));
    request.onblocked = () => reject(new Error('the scratches database is blocked by an older page'));
  });

export interface IndexedDbArea extends ScratchArea {
  /** The other tabs' changes, as `chrome.storage.onChanged` tells them; null without a channel. */
  readonly events: AreaEvents | null;
  /** Lets go of the database and the channel. */
  close(): void;
}

export interface IndexedDbAreaOptions {
  factory: IDBFactory;
  /** The database's name (tests give each their own). */
  name?: string;
  /** The tabs' channel; absent or null: a tab hears only itself. */
  channel?: (() => BroadcastChannel) | null;
}

const keysOf = (keys: unknown): string[] | null =>
  keys === null || keys === undefined
    ? null
    : typeof keys === 'string'
      ? [keys]
      : Array.isArray(keys)
        ? (keys as string[])
        : Object.keys(keys as object);

/**
 * An area of the three calls the copy needs (`get`, `set`, `remove`, as `chrome.storage.local` answers them) over
 * IndexedDB, with the other tabs' changes as its events. The database opens at the first call.
 */
export const indexedDbArea = (options: IndexedDbAreaOptions): IndexedDbArea => {
  let db: Promise<IDBDatabase> | null = null;
  const database = (): Promise<IDBDatabase> => {
    db ??= openScratchesDb(options.factory, options.name).catch((error: unknown) => {
      db = null;
      throw error;
    });
    return db;
  };
  const channel = options.channel ? options.channel() : null;
  const listeners = new Set<ChangeListener>();
  if (channel)
    channel.onmessage = (event: MessageEvent<unknown>) => {
      if (!isTold(event.data)) return;
      const changes = Object.fromEntries(event.data.keys.map(k => [k, {}]));
      for (const listener of [...listeners]) listener(changes, 'local');
    };
  const tell = (keys: string[]): void => {
    try {
      channel?.postMessage({ keys } satisfies Told);
    } catch {
      // A closed channel: the other tabs read the change at their next call.
    }
  };

  const get = async (keys?: unknown): Promise<Record<string, unknown>> => {
    const tx = (await database()).transaction(STORE, 'readonly');
    const store = tx.objectStore(STORE);
    const wanted = keysOf(keys);
    const names = wanted ?? ((await done(store.getAllKeys())) as string[]);
    const values = await Promise.all(names.map(k => done(store.get(k))));
    return Object.fromEntries(names.flatMap((k, i) => (values[i] === undefined ? [] : [[k, values[i]]])));
  };
  /** One transaction of writes: all of them, or — one refused — none (the transaction is aborted). */
  const write = async (names: string[], each: (store: IDBObjectStore, key: string) => void): Promise<void> => {
    const tx = (await database()).transaction(STORE, 'readwrite');
    const over = finished(tx);
    try {
      const store = tx.objectStore(STORE);
      for (const k of names) each(store, k);
    } catch (error) {
      over.catch(() => undefined);
      try {
        tx.abort();
      } catch {
        // Already over.
      }
      throw error;
    }
    await over;
    tell(names);
  };
  const set = (items: Record<string, unknown>): Promise<void> =>
    // As chrome.storage keeps a value: a copy of what was given, JSON's (no function, no class, no undefined).
    write(Object.keys(items), (store, k) => store.put(JSON.parse(JSON.stringify(items[k])) as unknown, k));
  const remove = (keys: string | string[]): Promise<void> =>
    write(typeof keys === 'string' ? [keys] : keys, (store, k) => store.delete(k));

  return {
    get: get as ScratchArea['get'],
    set: set as ScratchArea['set'],
    remove: remove as ScratchArea['remove'],
    events: channel
      ? {
          addListener: listener => void listeners.add(listener),
          removeListener: listener => void listeners.delete(listener),
        }
      : null,
    close: () => {
      channel?.close();
      void db?.then(
        d => d.close(),
        () => undefined,
      );
    },
  };
};

/** The page's IndexedDB and BroadcastChannel, where it has them. */
export interface WebScratchesOptions {
  factory?: IDBFactory;
  name?: string;
  channel?: (() => BroadcastChannel) | null;
  now?: () => number;
}

/**
 * The copy kept in this browser's IndexedDB for the page's origin: it survives a reload and the browser's restart, and
 * the tabs of the origin take turns on it and hear each other's changes.
 */
export const webScratches = (options: WebScratchesOptions = {}): ScratchReplica => {
  const factory = options.factory ?? globalThis.indexedDB;
  const channel =
    options.channel !== undefined
      ? options.channel
      : typeof BroadcastChannel === 'function'
        ? () => new BroadcastChannel(SCRATCHES_CHANNEL)
        : null;
  const area = indexedDbArea({ factory, ...(options.name && { name: options.name }), channel });
  return areaScratches(area, {
    id: 'indexeddb',
    keeps: true,
    lock: webLock(),
    events: area.events,
    ...(options.now && { now: options.now }),
  });
};
