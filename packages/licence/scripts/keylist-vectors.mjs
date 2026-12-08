#!/usr/bin/env node
// DEVTAB_LICENCE_TEST — test material only.
//
// Adds the key list vectors to packages/licence/testdata/vectors.json (fields `roots` and `lists`; the tokens are kept
// as they are): a root and three token keys made for this run, and key lists signed with the root (and one with a
// root that is not listed), each with what `verifyKeyList` must say and, when it passes, which keys `trustedKeys`
// gives at `now` (ms). The private keys are never written anywhere. The licence server's contract test runs the same
// lists through its own check.
//
// Usage: node packages/licence/scripts/keylist-vectors.mjs   (re-running makes new keys and new lists)
import { webcrypto } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const { subtle } = webcrypto;
const FILE = resolve(dirname(fileURLToPath(import.meta.url)), '../testdata/vectors.json');
const ALGORITHM = { name: 'ECDSA', namedCurve: 'P-256' };
const SIGNING = { name: 'ECDSA', hash: 'SHA-256' };
const DAY_S = 86_400;

const b64url = bytes => Buffer.from(bytes).toString('base64url');
const json = value => b64url(Buffer.from(JSON.stringify(value), 'utf8'));
const hex = n => Buffer.from(webcrypto.getRandomValues(new Uint8Array(n))).toString('hex');

const keyPair = async kid => {
  const pair = await subtle.generateKey(ALGORITHM, true, ['sign', 'verify']);
  const { x, y } = await subtle.exportKey('jwk', pair.publicKey);
  return { kid, privateKey: pair.privateKey, publicKey: { kid, jwk: { kty: 'EC', crv: 'P-256', x, y } } };
};

const sign = async (payload, root, header = {}) => {
  const signed = `${json({ alg: 'ES256', kid: root.kid, typ: 'devtab-keys', ...header })}.${json(payload)}`;
  const signature = await subtle.sign(SIGNING, root.privateKey, Buffer.from(signed, 'ascii'));
  return `${signed}.${b64url(new Uint8Array(signature))}`;
};

const stamp = hex(4);
const root = await keyPair(`root-test-${stamp}`);
const stranger = await keyPair(`root-test-${stamp}x`);
const [p1, p2, p3, p4] = await Promise.all(['p1', 'p2', 'p3', 'p4'].map(n => keyPair(`test-${stamp}-${n}`)));

// Made-up times: issued 2026-11-23T00:00:00Z, a year of validity.
const ISSUED = 1795392000;
const NOW = ISSUED * 1000 + 3_600_000;
const entry = (key, status, notAfter) => ({
  ...key.publicKey,
  status,
  ...(notAfter !== undefined ? { notAfter } : {}),
});
const payload = keys => ({ v: 1, keys, issued: ISSUED, expires: ISSUED + 365 * DAY_S });
const goodKeys = [
  entry(p2, 'current'),
  entry(p1, 'standby', ISSUED + 30 * DAY_S),
  entry(p3, 'retired'),
  entry(p4, 'standby', ISSUED - DAY_S),
];
const good = await sign(payload(goodKeys), root);
const [head, body, sig] = good.split('.');

const tamperedBody = json(payload([...goodKeys.slice(0, 3), entry(p4, 'current')]));
const lists = [
  {
    name: 'good: current, standby until notAfter, retired, standby past notAfter',
    list: good,
    now: NOW,
    verify: 'ok',
    trusted: [p2.kid, p1.kid],
  },
  {
    name: 'good, after the old key notAfter',
    list: good,
    now: (ISSUED + 30 * DAY_S) * 1000,
    verify: 'ok',
    trusted: [p2.kid],
  },
  { name: 'a changed payload', list: `${head}.${tamperedBody}.${sig}`, now: NOW, verify: 'signature' },
  {
    name: 'signed by a root the build does not have',
    list: await sign(payload(goodKeys), stranger),
    now: NOW,
    verify: 'unknown-root',
  },
  {
    name: 'typ devtab-licence',
    list: await sign(payload(goodKeys), root, { typ: 'devtab-licence' }),
    now: NOW,
    verify: 'unsupported',
  },
  { name: 'v 2', list: await sign({ ...payload(goodKeys), v: 2 }, root), now: NOW, verify: 'unsupported' },
  {
    name: 'two current keys',
    list: await sign(payload([entry(p1, 'current'), entry(p2, 'current')]), root),
    now: NOW,
    verify: 'claims',
  },
  {
    name: 'a root id among the keys',
    list: await sign(payload([{ ...entry(p1, 'current'), kid: 'root-x' }]), root),
    now: NOW,
    verify: 'claims',
  },
  { name: 'a 70-byte signature', list: `${head}.${body}.${b64url(new Uint8Array(70))}`, now: NOW, verify: 'malformed' },
  { name: 'two parts', list: `${head}.${body}`, now: NOW, verify: 'malformed' },
];

const data = JSON.parse(readFileSync(FILE, 'utf8'));
data.roots = [root.publicKey];
data.lists = lists;
data.note = `${data.note.replace(/ Key lists:.*$/, '')} Key lists: \`roots\` is a root made for one run of packages/licence/scripts/keylist-vectors.mjs (its private key was never stored); each of \`lists\` gives the outcome of verifyKeyList against \`roots\` ("ok" or the reason) and, when ok, the ids trustedKeys gives at \`now\` (ms).`;
writeFileSync(FILE, `${JSON.stringify(data, null, 2)}\n`);
process.stdout.write(`${FILE}: ${lists.length} key lists\n`);
