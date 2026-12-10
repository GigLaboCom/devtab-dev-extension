import { collectPart } from './core.mjs';
import { EMPTY_LOCK, normalized, noticedKeys, renderLock, sha256 } from './notices.mjs';
import { npmFingerprint } from './npm.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const item = (name, version, text = `licence of ${name}\n`, extra = {}) => ({
  key: `${name} ${version}`,
  name,
  integrity: `sha512-${name}-${version}`,
  read: () => ({ licence: 'MIT', texts: text === undefined ? [] : [text] }),
  ...extra,
});
const unread = one => ({
  ...one,
  read: () => {
    throw new Error(`${one.key} was read`);
  },
});
const SHIPPED = ['zeta', 'Alpha', '@scope/beta', 'alpha', 'émile', 'b-2', 'b-10'].map(name => item(name, '1.0.0'));
const first = collectPart({ previous: {}, shipped: SHIPPED, reusable: false });
const lockOf = packages => renderLock({ ...EMPTY_LOCK, collector: 'c', npm: { fingerprint: 'f', packages } });

test('the same packages in any order, read or kept, give the same bytes', () => {
  const shuffled = [...SHIPPED].reverse();
  shuffled.push(shuffled.shift());
  const again = collectPart({ previous: {}, shipped: shuffled, reusable: false });
  const kept = collectPart({ previous: again.packages, shipped: shuffled.map(unread), reusable: true });
  assert.equal(lockOf(again.packages), lockOf(first.packages));
  assert.equal(lockOf(kept.packages), lockOf(first.packages));
  assert.equal(npmFingerprint(shuffled, 'c'), npmFingerprint(SHIPPED, 'c'));
  assert.notEqual(npmFingerprint(SHIPPED, 'another collector'), npmFingerprint(SHIPPED, 'c'));
});

test('line ends, spaces at line ends and a byte order mark are not differences', () => {
  assert.equal(normalized('﻿\r\nMIT  \r\nCopyright\r\n\r\n'), 'MIT\nCopyright\n');
  const windows = collectPart({ previous: {}, shipped: [item('a', '1', 'MIT\r\nx')], reusable: false });
  const unix = collectPart({ previous: {}, shipped: [item('a', '1', 'MIT\nx\n')], reusable: false });
  assert.deepEqual(windows.packages, unix.packages);
});

test('only what is new or changed is read; what is gone drops out', () => {
  const next = [...SHIPPED.slice(1).map(unread), item('new', '1.0.0')];
  const result = collectPart({ previous: first.packages, shipped: next, reusable: true });
  assert.deepEqual(result.read, ['new 1.0.0']);
  assert.deepEqual([result.added, result.removed], [['new 1.0.0'], ['zeta 1.0.0']]);
  const other = [...SHIPPED.slice(1).map(unread), { ...SHIPPED[0], integrity: 'sha512-other' }];
  assert.deepEqual(collectPart({ previous: first.packages, shipped: other, reusable: true }).read, ['zeta 1.0.0']);
});

test('another collector, and a text that is not in the store, read again', () => {
  assert.equal(
    collectPart({ previous: first.packages, shipped: SHIPPED, reusable: false }).read.length,
    SHIPPED.length,
  );
  const lost = first.packages['zeta 1.0.0'].texts[0];
  const hasText = hash => hash !== lost;
  assert.deepEqual(collectPart({ previous: first.packages, shipped: SHIPPED, reusable: true, hasText }).read, [
    'zeta 1.0.0',
  ]);
});

test('another text or licence of a package is told, of a new version too', () => {
  const bump = next => collectPart({ previous: first.packages, shipped: [...SHIPPED.slice(1), next], reusable: true });
  assert.deepEqual(bump(item('zeta', '1.0.1')).changes, []);
  assert.match(bump(item('zeta', '2.0.0', 'other text')).changes[0], /zeta 1\.0\.0 → zeta 2\.0\.0: the texts/);
  const relicensed = {
    ...SHIPPED[0],
    integrity: 'x',
    read: () => ({ licence: 'GPL-3.0', texts: ['licence of zeta'] }),
  };
  assert.match(bump(relicensed).changes[0], /«MIT», is «GPL-3\.0»/);
});

test('a package without a text is a problem unless excepted under its licence', () => {
  const bare = item('bare', '1.0.0', undefined);
  bare.read = () => ({ licence: 'MIT', texts: [] });
  const collect = exceptions => collectPart({ previous: {}, shipped: [bare], reusable: false, exceptions });
  assert.equal(collect({}).problems.length, 1);
  assert.equal(collect({ bare: { licence: 'ISC', reason: 'r', text: 't' } }).problems.length, 1);
  const excepted = collect({ bare: { licence: 'MIT', reason: 'r', text: 't' } });
  assert.deepEqual(excepted.problems, []);
  assert.deepEqual(excepted.packages['bare 1.0.0'].texts, [sha256('t\n')]);
  const again = collectPart({ previous: excepted.packages, shipped: [unread(bare)], reusable: true });
  assert.deepEqual([again.packages, [...again.excepted]], [excepted.packages, ['bare']]);
});

test('the packages of a notices file are read back', () => {
  assert.deepEqual(
    noticedKeys(`Title\n\n* a 1 | MIT | texts: 1\n* @s/b 2 | X | texts: NONE\n\n${'-'.repeat(80)}\n* no`),
    ['a 1', '@s/b 2'],
  );
});
