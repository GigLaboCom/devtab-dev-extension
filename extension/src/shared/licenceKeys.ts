/**
 * The record `licenceKeys` in chrome.storage.local: the key list the licence server published at `GET /v1/keys` (D85,
 * pro-entitlement-implementation §3.4) — a compact JWS signed by a root key the build bakes — and when the worker
 * fetched it. Only the service worker writes it (src/background/licence/keys.ts); the pages and the worker read it
 * here and check the root's signature themselves, so nothing else written into storage can add a key. Without a list
 * no token key is trusted. No chrome.
 */
import { trustedKeys, verifyKeyList } from '@extension/licence';
import type { KeyList, PublicKeyEntry } from '@extension/licence';

export const KEYS_KEY = 'licenceKeys';

export interface KeysRecord {
  readonly v: 1;
  /** The compact JWS as the server sent it. */
  readonly list: string;
  /** When the worker last fetched a list (ms), accepted or not; it paces a fetch for an unknown key. */
  readonly fetchedAt: number;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The record, or `undefined` when there is none or it is not of this shape. */
export const readKeysRecord = (raw: unknown): KeysRecord | undefined => {
  if (!isObject(raw) || raw.v !== 1 || typeof raw.list !== 'string') return undefined;
  const { fetchedAt } = raw;
  return {
    v: 1,
    list: raw.list,
    fetchedAt: typeof fetchedAt === 'number' && Number.isFinite(fetchedAt) && fetchedAt >= 0 ? fetchedAt : 0,
  };
};

/**
 * Reads the list of a stored record with the build's roots, remembering the last check by its text: `undefined` when
 * there is no record or its list does not verify (then no key is trusted).
 */
export const keyListReader = (roots: readonly PublicKeyEntry[], subtle?: SubtleCrypto) => {
  let last: { readonly list: string; readonly read: Promise<KeyList | undefined> } | undefined;
  return (raw: unknown): Promise<KeyList | undefined> => {
    const record = readKeysRecord(raw);
    if (!record) return Promise.resolve(undefined);
    if (last?.list !== record.list) {
      last = {
        list: record.list,
        read: verifyKeyList(record.list, roots, subtle).then(v => (v.ok ? v.list : undefined)),
      };
    }
    return last.read;
  };
};

/** The token keys trusted at `at` by the stored list. */
export const keysOf = (list: KeyList | undefined, at: number): readonly PublicKeyEntry[] => trustedKeys(list, at);
