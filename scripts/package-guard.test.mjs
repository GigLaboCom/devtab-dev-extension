import { storeProblems } from './package-guard.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const store = { editionSource: 'licensed', licence: { id: 'production', origin: 'https://example.com/api' } };

test('a licensed build with a server may go to the store', () => assert.deepEqual(storeProblems(store), []));

test('a build that gives Pro away, or cannot sell it, may not', () => {
  assert.match(storeProblems({ ...store, editionSource: 'fixedPro' })[0], /Pro for free/);
  assert.match(storeProblems({ ...store, editionSource: 'fixedFree' })[0], /nobody could buy/);
  for (const origin of [null, '', 'http://127.0.0.1:4321/api'])
    assert.equal(storeProblems({ ...store, licence: { ...store.licence, origin } }).length, 1);
  assert.equal(storeProblems({ ...store, licence: { ...store.licence, id: 'local' } }).length, 1);
});

test('nor a build of a variant, of another site, or one that was not just made', () => {
  assert.equal(storeProblems(store, { env: { DEVTAB_VARIANT: 'edition:fixedPro' } }).length, 1);
  assert.equal(storeProblems(store, { env: { DEVTAB_SITE_ORIGIN: 'http://localhost:1' } }).length, 1);
  assert.equal(storeProblems(store, { skipBuild: true }).length, 1);
});
