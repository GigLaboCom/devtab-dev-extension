import { base64urlDecode, base64urlEncode } from './base64url';
import { acceptKeyList, MAX_KEY_LIST_LENGTH, nextKeyBoundary, parseKeyList, trustedKeys, verifyKeyList } from './keys';
import { claimsAt, keyListAt, listed, makeTestKey, makeTestRoot, signKeyList, signToken } from './testing';
import { verifyToken } from './verify';
import { beforeAll, describe, expect, it } from 'vitest';
import type { KeyList } from './keys';

const NOW = 1_795_392_000_000;
const DAY = 86_400_000;

type Pair = Awaited<ReturnType<typeof makeTestKey>>;
let root: Pair;
let otherRoot: Pair;
let p1: Pair;
let p2: Pair;
let p3: Pair;

beforeAll(async () => {
  root = await makeTestRoot('root-test-a');
  otherRoot = await makeTestRoot('root-test-b');
  p1 = await makeTestKey('test-p1');
  p2 = await makeTestKey('test-p2');
  p3 = await makeTestKey('test-p3');
});

const signer = (pair: Pair) => ({ kid: pair.publicKey.kid, privateKey: pair.privateKey });
const roots = () => [root.publicKey];
const good = () => keyListAt(NOW, [listed(p1, 'current'), listed(p2, 'standby'), listed(p3, 'retired')]);

const encode = (value: unknown) => base64urlEncode(new TextEncoder().encode(JSON.stringify(value)));
const reasonOf = async (compact: string, given = roots()) => {
  const verified = await verifyKeyList(compact, given);
  return verified.ok ? 'ok' : verified.reason;
};

describe('verifyKeyList', () => {
  it('accepts a list signed by a build root and reads times in ms', async () => {
    const verified = await verifyKeyList(await signKeyList(good(), signer(root)), roots());
    expect(verified.ok).toBe(true);
    if (!verified.ok) return;
    expect(verified.root).toBe('root-test-a');
    expect(verified.list.issued).toBe(NOW);
    expect(verified.list.expires).toBe(NOW + 365 * DAY);
    expect(verified.list.keys.map(k => [k.kid, k.status])).toEqual([
      ['test-p1', 'current'],
      ['test-p2', 'standby'],
      ['test-p3', 'retired'],
    ]);
  });

  it('refuses a changed payload byte (signature)', async () => {
    const compact = await signKeyList(good(), signer(root));
    const [head, , sig] = compact.split('.');
    const tampered = { ...good(), keys: [listed(p1, 'current'), listed(p2, 'current')] };
    expect(await reasonOf(`${head}.${encode(tampered)}.${sig}`)).toBe('signature');
    // Even a list that only adds a key of the attacker's.
    const added = { ...good(), keys: [...good().keys, { ...listed(p3, 'standby'), kid: 'evil' }] };
    expect(await reasonOf(`${head}.${encode(added)}.${sig}`)).toBe('signature');
  });

  it('refuses a list of another root (unknown-root) and a root under a known id (signature)', async () => {
    expect(await reasonOf(await signKeyList(good(), signer(otherRoot)))).toBe('unknown-root');
    const impostor = { kid: 'root-test-a', privateKey: otherRoot.privateKey };
    expect(await reasonOf(await signKeyList(good(), impostor))).toBe('signature');
    // Two roots in the build (root rotation): either signs.
    expect(await reasonOf(await signKeyList(good(), signer(otherRoot)), [root.publicKey, otherRoot.publicKey])).toBe(
      'ok',
    );
  });

  it('never takes a token key as a root', async () => {
    // A token key in the roots list, even under a root-like header, is not a root.
    const asRoot = { kid: 'test-p1', privateKey: p1.privateKey };
    expect(await reasonOf(await signKeyList(good(), asRoot), [p1.publicKey])).toBe('unsupported');
  });

  it('checks the header before the signature size', async () => {
    const payload = encode(good());
    const none = encode({ alg: 'none', kid: 'root-test-a', typ: 'devtab-keys' });
    expect(await reasonOf(`${none}.${payload}.`)).toBe('unsupported');
    expect(await reasonOf(await signKeyList(good(), signer(root), { typ: 'devtab-licence' }))).toBe('unsupported');
    expect(await reasonOf(await signKeyList(good(), signer(root), { extra: 1 }))).toBe('unsupported');
    const head = encode({ alg: 'ES256', kid: 'root-test-a', typ: 'devtab-keys' });
    expect(await reasonOf(`${head}.${payload}.${base64urlEncode(new Uint8Array(70))}`)).toBe('malformed');
  });

  it('refuses broken encodings and an over-long list (malformed)', async () => {
    expect(await reasonOf('a.b')).toBe('malformed');
    expect(await reasonOf('x'.repeat(MAX_KEY_LIST_LENGTH + 1))).toBe('malformed');
    expect(await reasonOf(`${await signKeyList(good(), signer(root))}=`)).toBe('malformed');
  });

  it('a licence token is not a list, and a list is not a token', async () => {
    const token = await signToken(claimsAt(NOW), signer(p1));
    expect(await reasonOf(token, [p1.publicKey])).toBe('unsupported');
    const list = await signKeyList(good(), signer(root));
    expect((await verifyToken(list, [root.publicKey])).ok).toBe(false);
  });

  it('refuses v 2 as unsupported and bad fields as claims', async () => {
    const sign = (payload: Record<string, unknown>) => signKeyList(payload, signer(root));
    expect(await reasonOf(await sign({ ...good(), v: 2 }))).toBe('unsupported');
    const cases: Record<string, Record<string, unknown>> = {
      'two currents': { ...good(), keys: [listed(p1, 'current'), listed(p2, 'current')] },
      'no current': { ...good(), keys: [listed(p1, 'standby')] },
      'a root id inside': { ...good(), keys: [{ ...listed(p1, 'current'), kid: 'root-x' }] },
      'an id twice': { ...good(), keys: [listed(p1, 'current'), { ...listed(p2, 'standby'), kid: 'test-p1' }] },
      'no keys': { ...good(), keys: [] },
      'a bad status': { ...good(), keys: [{ ...listed(p1, 'current'), status: 'revoked' }] },
      'a short coordinate': {
        ...good(),
        keys: [{ ...listed(p1, 'current'), jwk: { ...p1.publicKey.jwk, x: 'AAAA' } }],
      },
      'another curve': { ...good(), keys: [{ ...listed(p1, 'current'), jwk: { ...p1.publicKey.jwk, crv: 'P-384' } }] },
      'notAfter in ms text': { ...good(), keys: [{ ...listed(p1, 'current'), notAfter: '1' }] },
      'expires before issued': { ...good(), expires: good().issued },
      'v missing': { keys: good().keys, issued: good().issued, expires: good().expires },
      'seventeen keys': {
        ...good(),
        keys: [
          listed(p1, 'current'),
          ...Array.from({ length: 16 }, (_, i) => ({ ...listed(p2, 'standby'), kid: `k${i}` })),
        ],
      },
    };
    for (const [name, payload] of Object.entries(cases))
      expect(await reasonOf(await sign(payload)), name).toBe('claims');
  });

  it('ignores unknown extra fields', async () => {
    const payload = {
      ...good(),
      note: 'x',
      keys: [{ ...listed(p1, 'current'), use: 'sig', jwk: { ...p1.publicKey.jwk, alg: 'ES256' } }],
    };
    const verified = await verifyKeyList(await signKeyList(payload, signer(root)), roots());
    expect(verified.ok && verified.list.keys[0]).toEqual({ ...p1.publicKey, status: 'current' });
  });

  it('parseKeyList keeps the decoded payload of a signed list', async () => {
    const compact = await signKeyList(good(), signer(root));
    const payload = JSON.parse(new TextDecoder().decode(base64urlDecode(compact.split('.')[1]!)));
    expect(parseKeyList(payload)?.keys).toHaveLength(3);
  });
});

describe('trustedKeys and the token', () => {
  const list = (): KeyList => ({
    v: 1,
    issued: NOW,
    expires: NOW + 365 * DAY,
    keys: [
      { ...p1.publicKey, status: 'standby', notAfter: NOW + 30 * DAY },
      { ...p2.publicKey, status: 'current' },
      { ...p3.publicKey, status: 'retired' },
    ],
  });

  it('trusts current and standby, not retired, and not after notAfter', () => {
    expect(trustedKeys(list(), NOW).map(k => k.kid)).toEqual(['test-p1', 'test-p2']);
    expect(trustedKeys(list(), NOW + 30 * DAY).map(k => k.kid)).toEqual(['test-p2']);
    expect(trustedKeys(undefined, NOW)).toEqual([]);
    expect(nextKeyBoundary(list(), NOW)).toBe(NOW + 30 * DAY);
    expect(nextKeyBoundary(list(), NOW + 30 * DAY)).toBeUndefined();
  });

  it('a token of a retired or removed key is unknown-key; of the old key valid until its notAfter', async () => {
    const old = await signToken(claimsAt(NOW), signer(p1));
    expect((await verifyToken(old, trustedKeys(list(), NOW))).ok).toBe(true);
    expect(await verifyToken(old, trustedKeys(list(), NOW + 30 * DAY))).toEqual({ ok: false, reason: 'unknown-key' });
    const retired = await signToken(claimsAt(NOW), signer(p3));
    expect(await verifyToken(retired, trustedKeys(list(), NOW))).toEqual({ ok: false, reason: 'unknown-key' });
    const removed: KeyList = { ...list(), keys: list().keys.filter(k => k.kid !== 'test-p1') };
    expect(await verifyToken(old, trustedKeys(removed, NOW))).toEqual({ ok: false, reason: 'unknown-key' });
  });
});

describe('acceptKeyList', () => {
  const at = (issued: number, expires = issued + 365 * DAY): KeyList => ({ v: 1, keys: [], issued, expires });

  it('takes a newer or equal list, refuses an expired or an older one', () => {
    expect(acceptKeyList(undefined, at(NOW), NOW)).toEqual({ accept: true });
    expect(acceptKeyList(at(NOW), at(NOW), NOW)).toEqual({ accept: true });
    expect(acceptKeyList(at(NOW), at(NOW + DAY), NOW + DAY)).toEqual({ accept: true });
    expect(acceptKeyList(at(NOW), at(NOW - DAY), NOW)).toEqual({ accept: false, why: 'older' });
    expect(acceptKeyList(undefined, at(NOW - 2 * DAY, NOW - DAY), NOW)).toEqual({ accept: false, why: 'expired' });
  });
});
