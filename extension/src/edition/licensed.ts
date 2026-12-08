/**
 * `EditionSource` that follows a signed licence: the record `entitlement` in chrome.storage.local, which only the
 * service worker writes (src/shared/licenceRecords.ts). The page checks the token's signature itself with the keys of
 * the stored key list (`licenceKeys`, src/shared/licenceKeys.ts), whose root signature it checks with the roots the
 * build bakes (seam LicenceConfig, src/licence; D85), and computes the state with the clock and the record's clock mark
 * (`evaluate`, @extension/licence); it never writes and never goes to the network. `unknown` until the record is read;
 * then each change of the record — activation, a check, deactivation in another tab — and each boundary of the token
 * (time to check, the warning, the end), a new key list and a key's `notAfter` reach the open page without a reload. Settings → Pro gets its controls
 * (`licence`), which ask the worker (./licenceClient.ts).
 */
import { licenceClient } from './licenceClient';
import { evaluate, nextBoundary, nextKeyBoundary, trustedKeys, verifyToken } from '@extension/licence';
import { licence as licenceConfig } from '@src/licence';
import { hostOf } from '@src/licence/config';
import { KEYS_KEY, keyListReader } from '@src/shared/licenceKeys';
import { ENTITLEMENT_KEY, readEntitlement } from '@src/shared/licenceRecords';
import type { EditionSource, EditionSourceEnvironment, EditionSourceFactory, SourceState } from './source';
import type { KeyList, PublicKeyEntry, Stored, Verified } from '@extension/licence';

/** The longest delay setTimeout keeps (about 24.8 days); a boundary further away is reached in steps. */
const MAX_DELAY_MS = 2 ** 31 - 1;

const sameState = (a: SourceState, b: SourceState): boolean => JSON.stringify(a) === JSON.stringify(b);

export const licensedSource = (
  env: EditionSourceEnvironment & {
    /** The roots the build bakes: they sign the key list. */
    readonly roots: readonly PublicKeyEntry[];
    readonly host: string | undefined;
  },
): EditionSource => {
  const now = env.now ?? Date.now;
  const { local, onChanged } = env.chrome.storage;
  const listeners = new Set<(state: SourceState) => void>();
  let state: SourceState = { kind: 'unknown' };
  let read: { readonly stored: Stored; readonly seen: number; readonly keysEnd?: number } | undefined;
  /** The records as last heard: a change of either is read again with the other. */
  const raw: { entitlement?: unknown; keys?: unknown } = {};
  const heard = new Set<string>();
  let loaded = false;
  const listOf = keyListReader(env.roots, env.subtle);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let disposed = false;
  /** Each read starts a generation; a check that finishes in an older one changes nothing. */
  let generation = 0;
  let known: (state: SourceState) => void = () => undefined;
  const ready = new Promise<SourceState>(resolve => (known = resolve));

  // The last token's check, kept by its text and the keys: a change of the mark alone needs no new check.
  let checked: { readonly token: string; readonly keys: string; readonly verified: Promise<Verified> } | undefined;
  const verifiedOf = (token: string, keys: readonly PublicKeyEntry[]): Promise<Verified> => {
    const ids = keys.map(k => k.kid).join(',');
    if (checked?.token !== token || checked.keys !== ids)
      checked = { token, keys: ids, verified: verifyToken(token, keys, env.subtle) };
    return checked.verified;
  };

  const set = (next: SourceState) => {
    if (sameState(next, state)) return;
    state = next;
    if (next.kind !== 'unknown') known(next);
    for (const listener of [...listeners]) {
      try {
        listener(next);
      } catch {
        // One listener's failure is its own: the others still hear the change.
      }
    }
  };

  const decide = () => {
    clearTimeout(timer);
    timer = undefined;
    if (disposed || !read) return;
    const at = now();
    if (read.keysEnd !== undefined && at >= read.keysEnd) {
      // A key's notAfter has come: the token is checked again with the keys trusted now.
      retake();
      return;
    }
    set(evaluate(read.stored, at, read.seen));
    const ends = [nextBoundary(read.stored, at, read.seen), read.keysEnd].filter((b): b is number => b !== undefined);
    const boundary = ends.length > 0 ? Math.min(...ends) : undefined;
    if (boundary !== undefined) timer = setTimeout(decide, Math.min(Math.max(boundary - at, 0), MAX_DELAY_MS));
  };

  const take = async () => {
    const mine = ++generation;
    const record = readEntitlement(raw.entitlement);
    let stored: Stored;
    let keysEnd: number | undefined;
    if (record === 'none') stored = { kind: 'none' };
    else if (record === 'unreadable') stored = { kind: 'unreadable' };
    else {
      const list: KeyList | undefined = await listOf(raw.keys);
      if (mine !== generation || disposed) return;
      const at = now();
      keysEnd = nextKeyBoundary(list, at);
      const verified = await verifiedOf(record.token, trustedKeys(list, at));
      if (mine !== generation || disposed) return;
      stored = verified.ok
        ? { kind: 'token', claims: verified.claims, inst: record.inst }
        : { kind: 'rejected', reason: verified.reason };
    }
    read = {
      stored,
      seen: typeof record === 'object' ? record.seen : 0,
      ...(keysEnd !== undefined ? { keysEnd } : {}),
    };
    decide();
  };

  /** A storage that cannot be read gives `invalid: unreadable` — as the free edition, never a guess. */
  const unreadable = () => {
    if (disposed) return;
    ++generation;
    read = { stored: { kind: 'unreadable' }, seen: 0 };
    decide();
  };

  /** The records as last heard, read again (a new list, a key's notAfter). */
  const retake = () => void take().catch(unreadable);

  const changed = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area !== 'local' || !(ENTITLEMENT_KEY in changes || KEYS_KEY in changes)) return;
    if (ENTITLEMENT_KEY in changes) {
      raw.entitlement = changes[ENTITLEMENT_KEY].newValue;
      heard.add(ENTITLEMENT_KEY);
    }
    if (KEYS_KEY in changes) {
      raw.keys = changes[KEYS_KEY].newValue;
      heard.add(KEYS_KEY);
    }
    // Before the first read the other record is not known yet: the first read takes both.
    if (loaded) retake();
  };
  onChanged.addListener(changed);

  // After sleep, timers run late: the state is decided again when the page is seen.
  const doc = typeof document === 'undefined' ? undefined : document;
  const visible = () => {
    if (doc?.visibilityState === 'visible') decide();
  };
  doc?.addEventListener('visibilitychange', visible);

  // The first read; a record changed meanwhile is newer and wins over what the read gives for it. A storage that never
  // answers leaves the state `unknown` (the free edition): the page does not wait for it longer than 2 s (src/app/main.tsx).
  local
    .get([ENTITLEMENT_KEY, KEYS_KEY])
    .then(rows => {
      const got = rows as Record<string, unknown>;
      if (!heard.has(ENTITLEMENT_KEY)) raw.entitlement = got[ENTITLEMENT_KEY];
      if (!heard.has(KEYS_KEY)) raw.keys = got[KEYS_KEY];
      loaded = true;
      return take();
    })
    .catch(() => {
      loaded = true;
      unreadable();
    });

  return {
    id: 'licensed',
    current: () => state,
    ready,
    subscribe: listener => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    licence: licenceClient(env.chrome.runtime, env.host),
    dispose: () => {
      disposed = true;
      clearTimeout(timer);
      timer = undefined;
      listeners.clear();
      onChanged.removeListener(changed);
      doc?.removeEventListener('visibilitychange', visible);
    },
  };
};

/** The source of a build that follows the licence: roots and host from the licence root (src/licence). */
export const licensed: EditionSourceFactory = Object.assign(
  (env: EditionSourceEnvironment) =>
    licensedSource({ ...env, roots: licenceConfig.roots, host: hostOf(licenceConfig) }),
  { id: 'licensed' as const },
);
