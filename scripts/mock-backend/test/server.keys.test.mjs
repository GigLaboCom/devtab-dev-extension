// GET /v1/keys (D85): the mock's token keys as a list signed by its root, following the switch of the signing key; a
// token it signs verifies with the list's trusted keys; the reference check refuses what the extension refuses.
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import { keyListCheck, keyTrusted, LIMITS } from '../contract.mjs';
import { signKeyList, verifyKeyList, verifyToken } from '../jws.mjs';
import { generateKeys, rootEntries } from '../keys.mjs';
import { activate, mock, newInst, post, request } from './helpers.mjs';

let m;
before(async () => {
  m = await mock();
});
after(() => m.close());
beforeEach(() => post(m.url, '/__mock/reset'));

const keysOf = async () => {
  const answer = await request(m.url, {
    path: '/v1/keys',
    headers: { origin: `chrome-extension://${'a'.repeat(32)}` },
  });
  return { answer, verified: await verifyKeyList(answer.json?.list, rootEntries(m.keys)) };
};
const trusted = payload =>
  payload.keys.filter(k => keyTrusted(k, payload.issued)).map(({ kid, jwk }) => ({ kid, jwk }));

describe('GET /v1/keys', () => {
  test('a list signed by the root: p1 current, p2 standby; public, cacheable, small', async () => {
    const { answer, verified } = await keysOf();
    assert.equal(answer.status, 200);
    assert.equal(answer.headers['access-control-allow-origin'], '*');
    assert.equal(answer.headers['cache-control'], 'public, max-age=3600');
    assert.ok(verified.ok, JSON.stringify(verified));
    assert.deepEqual(
      verified.payload.keys.map(k => [k.kid, k.status]),
      [
        [m.keys.signing.p1.kid, 'current'],
        [m.keys.signing.p2.kid, 'standby'],
      ],
    );
    assert.ok(answer.text.length < LIMITS.keyListLength);
  });

  test('a token it signs verifies with the trusted keys of its list', async () => {
    const { verified } = await keysOf();
    const done = await activate(m.url, 'DTD-MOCK-ACTV-MNTH-0000-0000', newInst());
    assert.equal((await verifyToken(done.json.token, trusted(verified.payload))).ok, true);
  });

  test('switching the signing key signs a newer list naming p2 current', async () => {
    const before = (await keysOf()).verified.payload;
    await post(m.url, '/__mock/settings', { signingKey: 'p2' });
    const after = (await keysOf()).verified.payload;
    assert.ok(after.issued > before.issued);
    assert.equal(after.keys.find(k => k.status === 'current').kid, m.keys.signing.p2.kid);
  });

  test('faults do not touch the list unless named', async () => {
    await post(m.url, '/__mock/settings', { fault: 'http-500' });
    assert.equal((await keysOf()).answer.status, 200);
    await post(m.url, '/__mock/settings', { faultOn: ['keys'] });
    assert.equal((await keysOf()).answer.status, 500);
  });
});

describe('verifyKeyList, the reference of the extension', () => {
  test('refuses another root, a changed payload, a token key as root, v 2 and two currents', async () => {
    const other = await generateKeys();
    const { answer } = await keysOf();
    const list = answer.json.list;
    const roots = rootEntries(m.keys);
    const payload = JSON.parse(Buffer.from(list.split('.')[1], 'base64url'));
    assert.equal((await verifyKeyList(list, rootEntries(other))).reason, 'unknown-root');
    const [head, , sig] = list.split('.');
    const changed = Buffer.from(JSON.stringify({ ...payload, expires: payload.expires + 1 })).toString('base64url');
    assert.equal((await verifyKeyList(`${head}.${changed}.${sig}`, roots)).reason, 'signature');
    assert.equal((await verifyKeyList(await signKeyList(payload, m.keys.signing.p1), roots)).reason, 'unsupported');
    assert.equal(
      (await verifyKeyList(await signKeyList({ ...payload, v: 2 }, m.keys.root), roots)).reason,
      'unsupported',
    );
    const twoCurrent = { ...payload, keys: payload.keys.map(k => ({ ...k, status: 'current' })) };
    assert.equal((await verifyKeyList(await signKeyList(twoCurrent, m.keys.root), roots)).reason, 'claims');
    assert.equal(keyListCheck({ ...payload, keys: [{ ...payload.keys[0], kid: 'root-x' }] }).reason, 'claims');
  });
});
