#!/usr/bin/env node
// DEVTAB_LICENCE_TEST — makes the e2e build's licence test keys (D85): a test ROOT (`root-test-<8 hex>`) and a token
// key (`test-<8 hex>`), new ES256 (P-256) pairs from Node's WebCrypto, written to .state/licence-test/ (git-ignored,
// like all of .state/):
//   roots.json         the root's public entry, `[{ kid, jwk }]`; the build of DEVTAB_VARIANT=…,licence:test bakes it as
//                      `virtual:licence-test-roots` (extension/vite.config.ts)
//   root-private.json  the root's private JWK and kid: the tests in Node sign the key list with it (`GET /v1/keys` of
//                      the scripted server and the record `licenceKeys`)
//   public.json        the token key's public entry `{ kid, jwk }` (the key list names it `current`)
//   private.json       the token key's private JWK and kid: the tests in Node sign tokens with it
// No private half ever enters a build. Every run makes new pairs and replaces the files; nothing is written outside
// .state/. Prints the folder.
//
// Usage: node scripts/licence-test-key.mjs
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, '.state', 'licence-test');

const { subtle } = webcrypto;
const hex = () => Buffer.from(webcrypto.getRandomValues(new Uint8Array(4))).toString('hex');
const pairOf = async kid => {
  const pair = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const { x, y } = await subtle.exportKey('jwk', pair.publicKey);
  return {
    kid,
    publicEntry: { kid, jwk: { kty: 'EC', crv: 'P-256', x, y } },
    privateJwk: await subtle.exportKey('jwk', pair.privateKey),
  };
};
const writePrivate = (name, value) => {
  writeFileSync(join(DIR, name), `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
  chmodSync(join(DIR, name), 0o600);
};

const stamp = hex();
const root = await pairOf(`root-test-${stamp}`);
const token = await pairOf(`test-${stamp}`);
mkdirSync(DIR, { recursive: true, mode: 0o700 });
writeFileSync(join(DIR, 'roots.json'), `${JSON.stringify([root.publicEntry], null, 2)}\n`);
writePrivate('root-private.json', { kid: root.kid, jwk: root.privateJwk });
writeFileSync(join(DIR, 'public.json'), `${JSON.stringify(token.publicEntry, null, 2)}\n`);
writePrivate('private.json', { kid: token.kid, jwk: token.privateJwk });
process.stdout.write(`${DIR}\n`);
