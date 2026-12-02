/**
 * The person's choice of the providers the scratches are synced with (D59; Settings → Projects & Companion,
 * «Scratches»): the disk through the companion — the default —, Chrome sync, both, or none (then the scratches live in
 * the copy in this browser only, as before D58). The copy is always there: this is what it is kept in step with, not
 * where the scratches are. One key in `chrome.storage.local`, read by the Projects section (which follows a change made
 * in another tab) and by Settings.
 *
 * It replaces D58's one place (`scratches.place`): read once where the new key is not there yet — `disk` → the disk,
 * `sync` → Chrome sync, `local` → none — then written under the new key and the old one removed, so the person's choice
 * stands.
 */
import { SCRATCH_PROVIDERS } from './store';
import type { ScratchProviderId } from './store';

/** chrome.storage.local key. */
export const SCRATCH_PROVIDERS_KEY = 'scratches.providers';

/** The default (D58, D59: «Дефолт диск»). */
export const SCRATCH_PROVIDERS_DEFAULT: readonly ScratchProviderId[] = ['disk'];

/** D58's one place, read once and moved to `SCRATCH_PROVIDERS_KEY`. */
export const SCRATCH_PLACE_KEY = 'scratches.place';

const FROM_PLACE: Record<string, readonly ScratchProviderId[]> = { disk: ['disk'], sync: ['sync'], local: [] };

export const isScratchProvider = (value: unknown): value is ScratchProviderId =>
  typeof value === 'string' && (SCRATCH_PROVIDERS as readonly string[]).includes(value);

/** A stored value as far as it reads: the known providers, once each, in their order; null when it is not a list. */
export const readProviders = (value: unknown): ScratchProviderId[] | null =>
  Array.isArray(value) ? SCRATCH_PROVIDERS.filter(p => value.includes(p)) : null;

export interface ScratchProvidersSetting {
  get(): Promise<ScratchProviderId[]>;
  set(providers: readonly ScratchProviderId[]): Promise<void>;
  /** Each change, from this page or another; the undo. */
  subscribe?(listener: (providers: ScratchProviderId[]) => void): () => void;
}

type StorageEvents = Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;

/** Over an area of the extension's storage (or none: the default, nothing kept), and its change event. */
export const storedScratchProviders = (
  area: () => Pick<chrome.storage.StorageArea, 'get' | 'set' | 'remove'> | null,
  events?: () => StorageEvents | null,
): ScratchProvidersSetting => {
  const get = async (): Promise<ScratchProviderId[]> => {
    try {
      const store = area();
      const rows = (await store?.get([SCRATCH_PROVIDERS_KEY, SCRATCH_PLACE_KEY])) ?? {};
      const chosen = readProviders(rows[SCRATCH_PROVIDERS_KEY]);
      if (chosen) return chosen;
      const place = rows[SCRATCH_PLACE_KEY];
      if (typeof place === 'string' && place in FROM_PLACE) {
        const moved = [...FROM_PLACE[place]!];
        // The person's choice, under the new key; the old one goes.
        await store?.set({ [SCRATCH_PROVIDERS_KEY]: moved });
        await store?.remove(SCRATCH_PLACE_KEY);
        return moved;
      }
    } catch {
      // the default
    }
    return [...SCRATCH_PROVIDERS_DEFAULT];
  };
  return {
    get,
    async set(providers) {
      try {
        await area()?.set({ [SCRATCH_PROVIDERS_KEY]: readProviders(providers) ?? [] });
      } catch {
        // the memory only
      }
    },
    subscribe(listener) {
      const target = events?.();
      if (!target) return () => undefined;
      const on = (changes: Record<string, chrome.storage.StorageChange>, name: string): void => {
        if (name === 'local' && SCRATCH_PROVIDERS_KEY in changes) void get().then(listener);
      };
      target.addListener(on);
      return () => target.removeListener(on);
    },
  };
};

export const chromeScratchProviders = (): ScratchProvidersSetting =>
  storedScratchProviders(
    () => (typeof chrome !== 'undefined' && chrome.storage?.local ? chrome.storage.local : null),
    () => (typeof chrome !== 'undefined' && chrome.storage?.onChanged ? chrome.storage.onChanged : null),
  );

/** For the page's life only: tests, and a host without storage. */
export const memoryScratchProviders = (
  start: readonly ScratchProviderId[] = SCRATCH_PROVIDERS_DEFAULT,
): ScratchProvidersSetting & { readonly providers: ScratchProviderId[] } => {
  let providers = [...start];
  const listeners = new Set<(providers: ScratchProviderId[]) => void>();
  return {
    get providers() {
      return providers;
    },
    get: () => Promise.resolve([...providers]),
    set(next) {
      providers = readProviders(next) ?? [];
      for (const listener of [...listeners]) listener([...providers]);
      return Promise.resolve();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};
