/**
 * The key list: which public keys may sign licence tokens, published by the licence server at `GET /v1/keys` and
 * signed by a ROOT key that the server never holds (decision D85; pro-entitlement-implementation §3.4). A build bakes
 * only the root public keys (one, or two while a root is replaced); the list is the source of truth for the token keys.
 *
 * The list is a compact JWS like the token (ES256, strict base64url, a 64-byte r‖s signature over the exact ASCII
 * bytes `<header>.<payload>`), with its own `typ` and a root's `kid`. The checks run in a fixed order and the first
 * break gives the reason:
 *
 *   1. at most 16 384 characters, three parts, each strict base64url, header and payload JSON objects   → malformed
 *   2. the header is exactly alg, kid, typ with alg ES256, typ devtab-keys and a kid `root-…`          → unsupported
 *   3. the signature is exactly 64 bytes                                                                 → malformed
 *   4. the kid is one of the build's roots                                                             → unknown-root
 *   5. the signature verifies                                                                             → signature
 *   6. the payload: a numeric `v` other than 1 → unsupported; any other break of the fields               → claims
 *
 * The payload (times in whole Unix seconds on the wire, milliseconds after parsing):
 *   { v: 1, keys: [{ kid, jwk: { kty: 'EC', crv: 'P-256', x, y }, status, notAfter? }], issued, expires }
 * 1–16 keys, ids by the token's rule, unique and never `root-…` (a root never signs a token); exactly one `current`.
 * Unknown extra fields are ignored. Whether a point lies on the curve is not checked here: WebCrypto refuses such a key
 * when a token is checked, and the server's tools check it before signing a list.
 *
 * A token key is trusted at a moment when its status is not `retired` and its `notAfter`, if any, has not come
 * (`trustedKeys`); a retired or removed key's tokens are `unknown-key`. A fetched list replaces the one held only when
 * it has not expired and is not older than it (`acceptKeyList`); a held list stays in use offline after it expires.
 * Pure: no clock, no storage, no network.
 */
import { base64urlDecode } from './base64url';
import type { PublicKeyEntry } from './types';

/** A longer list is `malformed`; a list of three keys is about 900 characters. */
export const MAX_KEY_LIST_LENGTH = 16_384;
/** The list's `typ`: tells it from a licence token and from any other JWT a root might sign by mistake. */
export const KEY_LIST_TYPE = 'devtab-keys';
/** Every root's id starts with this; no token key's id may. */
export const ROOT_KID_PREFIX = 'root-';
const MAX_KEYS = 16;
const SIGNATURE_BYTES = 64;

const ROOT_KID = /^root-[a-z0-9-]{1,27}$/;
const KID = /^[a-z0-9-]{1,32}$/;
const COORDINATE = /^[A-Za-z0-9_-]{43}$/;
const STATUSES: readonly KeyStatus[] = ['current', 'standby', 'retired'];

const ALGORITHM = { name: 'ECDSA', namedCurve: 'P-256' } as const;
const SIGNING = { name: 'ECDSA', hash: 'SHA-256' } as const;

/** `current` signs; `standby` is published ahead and trusted; `retired` no longer signs and is no longer trusted. */
export type KeyStatus = 'current' | 'standby' | 'retired';

export interface ListedKey extends PublicKeyEntry {
  readonly status: KeyStatus;
  /** ms: the key is not trusted from then on; absent — no end. */
  readonly notAfter?: number;
}

export interface KeyList {
  readonly v: 1;
  readonly keys: readonly ListedKey[];
  /** ms: when the root signed the list. */
  readonly issued: number;
  /** ms: a fetched list is not accepted after this; a held one stays in use. */
  readonly expires: number;
}

export type KeyListReason = 'malformed' | 'unsupported' | 'unknown-root' | 'signature' | 'claims';

export type VerifiedKeyList =
  | { readonly ok: true; readonly list: KeyList; readonly root: string }
  | { readonly ok: false; readonly reason: KeyListReason };

type JsonObject = Record<string, unknown>;

const isObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const jsonObject = (bytes: Uint8Array): JsonObject | undefined => {
  try {
    const value: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    return isObject(value) ? value : undefined;
  } catch {
    return undefined;
  }
};

const isSeconds = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && Number.isSafeInteger(value * 1000);

const headerFits = (header: JsonObject): boolean =>
  Object.keys(header).sort().join(',') === 'alg,kid,typ' &&
  header.alg === 'ES256' &&
  header.typ === KEY_LIST_TYPE &&
  typeof header.kid === 'string' &&
  ROOT_KID.test(header.kid);

const listedKey = (value: unknown): ListedKey | undefined => {
  if (!isObject(value)) return undefined;
  const { kid, jwk, status, notAfter } = value;
  if (typeof kid !== 'string' || !KID.test(kid) || kid.startsWith(ROOT_KID_PREFIX)) return undefined;
  if (!isObject(jwk) || jwk.kty !== 'EC' || jwk.crv !== 'P-256') return undefined;
  const { x, y } = jwk;
  if (typeof x !== 'string' || typeof y !== 'string' || !COORDINATE.test(x) || !COORDINATE.test(y)) return undefined;
  if (!STATUSES.includes(status as KeyStatus)) return undefined;
  if (notAfter !== undefined && !isSeconds(notAfter)) return undefined;
  return {
    kid,
    jwk: { kty: 'EC', crv: 'P-256', x, y },
    status: status as KeyStatus,
    ...(notAfter !== undefined ? { notAfter: notAfter * 1000 } : {}),
  };
};

/** The fields of an already parsed payload, or `undefined` when they break the format. */
export const parseKeyList = (payload: unknown): KeyList | undefined => {
  if (!isObject(payload)) return undefined;
  const { v, keys, issued, expires } = payload;
  if (v !== 1 || !isSeconds(issued) || !isSeconds(expires) || !(issued < expires)) return undefined;
  if (!Array.isArray(keys) || keys.length < 1 || keys.length > MAX_KEYS) return undefined;
  const listed: ListedKey[] = [];
  for (const raw of keys) {
    const key = listedKey(raw);
    if (!key || listed.some(k => k.kid === key.kid)) return undefined;
    listed.push(key);
  }
  if (listed.filter(k => k.status === 'current').length !== 1) return undefined;
  return { v: 1, keys: listed, issued: issued * 1000, expires: expires * 1000 };
};

const refuse = (reason: KeyListReason): VerifiedKeyList => ({ ok: false, reason });

const signatureHolds = async (
  given: SubtleCrypto | undefined,
  root: PublicKeyEntry,
  signature: Uint8Array<ArrayBuffer>,
  signed: string,
): Promise<boolean> => {
  try {
    const subtle = given ?? globalThis.crypto.subtle;
    const { kty, crv, x, y } = root.jwk;
    const key = await subtle.importKey('jwk', { kty, crv, x, y, ext: true }, ALGORITHM, false, ['verify']);
    return await subtle.verify(SIGNING, key, signature, new TextEncoder().encode(signed));
  } catch {
    return false;
  }
};

/** Parses and checks a key list: header, signature with one of `roots`, fields. Never rejects. */
export const verifyKeyList = async (
  compact: string,
  roots: readonly PublicKeyEntry[],
  subtle?: SubtleCrypto,
): Promise<VerifiedKeyList> => {
  try {
    if (typeof compact !== 'string' || compact.length > MAX_KEY_LIST_LENGTH) return refuse('malformed');
    const parts = compact.split('.');
    if (parts.length !== 3) return refuse('malformed');
    const [headPart, bodyPart, signaturePart] = parts as [string, string, string];
    const head = base64urlDecode(headPart);
    const body = base64urlDecode(bodyPart);
    const signature = base64urlDecode(signaturePart);
    if (!head || !body || !signature) return refuse('malformed');
    const header = jsonObject(head);
    const payload = jsonObject(body);
    if (!header || !payload) return refuse('malformed');
    if (!headerFits(header)) return refuse('unsupported');
    if (signature.length !== SIGNATURE_BYTES) return refuse('malformed');
    const kid = header.kid as string;
    const root = roots.find(r => r.kid === kid && r.kid.startsWith(ROOT_KID_PREFIX));
    if (!root) return refuse('unknown-root');
    if (!(await signatureHolds(subtle, root, signature, `${headPart}.${bodyPart}`))) return refuse('signature');
    if (typeof payload.v === 'number' && payload.v !== 1) return refuse('unsupported');
    const list = parseKeyList(payload);
    return list ? { ok: true, list, root: kid } : refuse('claims');
  } catch {
    return refuse('malformed');
  }
};

/** Whether one listed key is trusted at `at` (ms). */
export const isTrusted = (key: ListedKey, at: number): boolean =>
  key.status !== 'retired' && (key.notAfter === undefined || at < key.notAfter);

/** The keys a token is checked against at `at`: none without a list. */
export const trustedKeys = (list: KeyList | undefined, at: number): readonly PublicKeyEntry[] =>
  (list?.keys ?? []).filter(k => isTrusted(k, at)).map(({ kid, jwk }) => ({ kid, jwk }));

/** The next moment a key of the list stops being trusted (its `notAfter`), after `at`; `undefined` — none. */
export const nextKeyBoundary = (list: KeyList | undefined, at: number): number | undefined => {
  const ends = (list?.keys ?? []).flatMap(k =>
    k.status !== 'retired' && k.notAfter !== undefined && k.notAfter > at ? [k.notAfter] : [],
  );
  return ends.length > 0 ? Math.min(...ends) : undefined;
};

export type KeyListAcceptance =
  { readonly accept: true } | { readonly accept: false; readonly why: 'expired' | 'older' };

/**
 * Whether a fetched, verified list may replace the one held: not expired at `at`, and issued no earlier than the held
 * one (an old list replayed — one that still names a removed key — never comes back).
 */
export const acceptKeyList = (held: KeyList | undefined, next: KeyList, at: number): KeyListAcceptance => {
  if (!(next.expires > at)) return { accept: false, why: 'expired' };
  if (held && next.issued < held.issued) return { accept: false, why: 'older' };
  return { accept: true };
};
