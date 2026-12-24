/**
 * Seam `ProfileName` — the name the person gave this browser profile (Settings → Projects & Companion), with the moment
 * they gave it. It is the extension's own, kept in `chrome.storage.local` under `companionProfileName` as
 * `{name, namedMs}`, the same in every browser: it is there with no companion, before the companion knows profiles, and
 * after the companion forgot it. The companion keeps it too, and names the profile by it in its commands; there it can
 * be renamed as well (`devtab profile rename`). Of the two names the later one counts, on both sides: the connection
 * (./connection.ts) says this one in `hello.profile`, sends it (`profile.setName`) when it changes, and keeps the
 * companion's when that is later. No name given: the companion's own, `DevTabDev-xxxx`, is shown and not kept.
 *
 * A stored value that is not a name by the companion's rules (./nameRules.ts) counts as none.
 */
import { nameProblem } from './nameRules';
import type { OwnProfile } from './api/types.gen';

/** chrome.storage.local key. */
export const PROFILE_NAME_KEY = 'companionProfileName';

/** The longest name where the companion does not announce its limit (`welcome.limits.maxProfileNameChars`). */
export const PROFILE_NAME_CHARS = 100;

export interface GivenName {
  name: string;
  /** When the person gave it (ms since the epoch). */
  namedMs: number;
}

export interface ProfileName {
  /** The name kept here; null when the person gave none. */
  get(): Promise<GivenName | null>;
  /** Keeps a name; rejects when the storage does. */
  set(given: GivenName): Promise<void>;
  /** Each change, from this page or another; the undo. */
  subscribe(listener: (given: GivenName | null) => void): () => void;
}

/** A stored value as far as it reads. */
export const readGivenName = (value: unknown): GivenName | null => {
  if (typeof value !== 'object' || value === null) return null;
  const { name, namedMs } = value as Record<string, unknown>;
  if (typeof name !== 'string' || nameProblem(name, PROFILE_NAME_CHARS) !== null) return null;
  return Number.isSafeInteger(namedMs) && (namedMs as number) >= 0 ? { name, namedMs: namedMs as number } : null;
};

/** What the person typed, as it is kept: no spaces around it. */
export const typedName = (typed: string): string => typed.trim();

/** Of the name kept here and the companion's, the one in effect: the later the person gave; none given, the companion's. */
export const nameInEffect = (kept: GivenName | null, own: OwnProfile | null): string | null => {
  if (kept && (!own?.named || kept.namedMs > own.namedMs)) return kept.name;
  return own?.name ?? null;
};

type StorageEvents = Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;

/** Over an area of the extension's storage (or none: no name, nothing kept), and its change event. */
export const storedProfileName = (
  area: () => Pick<chrome.storage.StorageArea, 'get' | 'set'> | null,
  events?: () => StorageEvents | null,
): ProfileName => ({
  async get() {
    try {
      return readGivenName((await area()?.get(PROFILE_NAME_KEY))?.[PROFILE_NAME_KEY]);
    } catch {
      return null;
    }
  },
  async set(given) {
    await area()?.set({ [PROFILE_NAME_KEY]: { name: given.name, namedMs: given.namedMs } });
  },
  subscribe(listener) {
    const target = events?.();
    if (!target) return () => undefined;
    const on = (changes: Record<string, chrome.storage.StorageChange>, name: string): void => {
      if (name === 'local' && PROFILE_NAME_KEY in changes) listener(readGivenName(changes[PROFILE_NAME_KEY]!.newValue));
    };
    target.addListener(on);
    return () => target.removeListener(on);
  },
});

export const chromeProfileName = (): ProfileName =>
  storedProfileName(
    () => (typeof chrome !== 'undefined' && chrome.storage?.local ? chrome.storage.local : null),
    () => (typeof chrome !== 'undefined' && chrome.storage?.onChanged ? chrome.storage.onChanged : null),
  );

/** For the page's life only: tests, and a host without storage. */
export const memoryProfileName = (start: GivenName | null = null): ProfileName & { kept: GivenName | null } => {
  const listeners = new Set<(given: GivenName | null) => void>();
  const store: ProfileName & { kept: GivenName | null } = {
    kept: start,
    get: () => Promise.resolve(store.kept),
    set(given) {
      store.kept = { ...given };
      for (const listener of [...listeners]) listener(store.kept);
      return Promise.resolve();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return store;
};
