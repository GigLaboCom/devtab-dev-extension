/**
 * The person's choice of where the scratches are kept (D58; Settings → Projects & Companion, «Scratches»): on disk
 * through the companion — the default —, in Chrome's sync, or in this browser only. One key in
 * `chrome.storage.local`, read by the Projects section (which follows a change made in another tab) and by Settings.
 * What is in force can differ from the choice: the factory (./factory.ts) falls back to this browser while the place
 * chosen cannot be had, and the page says so.
 */
import { SCRATCH_PLACES } from './store';
import type { ScratchPlace } from './store';

/** chrome.storage.local key. */
export const SCRATCH_PLACE_KEY = 'scratches.place';

/** The default (D58: «Дефолт диск»). */
export const SCRATCH_PLACE_DEFAULT: ScratchPlace = 'disk';

export const isScratchPlace = (value: unknown): value is ScratchPlace =>
  typeof value === 'string' && (SCRATCH_PLACES as readonly string[]).includes(value);

export interface ScratchPlaceSetting {
  get(): Promise<ScratchPlace>;
  set(place: ScratchPlace): Promise<void>;
  /** Each change, from this page or another; the undo. */
  subscribe?(listener: (place: ScratchPlace) => void): () => void;
}

type StorageEvents = Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;

/** Over an area of the extension's storage (or none: the default, nothing kept), and its change event. */
export const storedScratchPlace = (
  area: () => Pick<chrome.storage.StorageArea, 'get' | 'set'> | null,
  events?: () => StorageEvents | null,
): ScratchPlaceSetting => {
  const get = async (): Promise<ScratchPlace> => {
    try {
      const value = (await area()?.get(SCRATCH_PLACE_KEY))?.[SCRATCH_PLACE_KEY];
      return isScratchPlace(value) ? value : SCRATCH_PLACE_DEFAULT;
    } catch {
      return SCRATCH_PLACE_DEFAULT;
    }
  };
  return {
    get,
    async set(place) {
      if (!isScratchPlace(place)) return;
      try {
        await area()?.set({ [SCRATCH_PLACE_KEY]: place });
      } catch {
        // the memory only
      }
    },
    subscribe(listener) {
      const target = events?.();
      if (!target) return () => undefined;
      const on = (changes: Record<string, chrome.storage.StorageChange>, name: string): void => {
        if (name === 'local' && SCRATCH_PLACE_KEY in changes) void get().then(listener);
      };
      target.addListener(on);
      return () => target.removeListener(on);
    },
  };
};

export const chromeScratchPlace = (): ScratchPlaceSetting =>
  storedScratchPlace(
    () => (typeof chrome !== 'undefined' && chrome.storage?.local ? chrome.storage.local : null),
    () => (typeof chrome !== 'undefined' && chrome.storage?.onChanged ? chrome.storage.onChanged : null),
  );

/** For the page's life only: tests, and a host without storage. */
export const memoryScratchPlace = (
  start: ScratchPlace = SCRATCH_PLACE_DEFAULT,
): ScratchPlaceSetting & { readonly place: ScratchPlace } => {
  let place = start;
  const listeners = new Set<(place: ScratchPlace) => void>();
  return {
    get place() {
      return place;
    },
    get: () => Promise.resolve(place),
    set(next) {
      place = next;
      for (const listener of [...listeners]) listener(next);
      return Promise.resolve();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};
