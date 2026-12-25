import { CHANGELOG, changelogNotes, readChangelog } from './changelog.mjs';
import { storeProblems } from './package-guard.mjs';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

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

const CHANGES = [
  '# Changes',
  '',
  '## 1.3.0',
  '',
  'Something new.',
  '',
  '- New: a thing.',
  '',
  '## 1.2.0',
  '',
  '## 1.1.0 (preview)',
  '',
  '- Fixed: another.',
  '',
].join('\n');

test("a version's notes: its section up to the next, without the heading and the blank lines around it", () => {
  assert.equal(changelogNotes(CHANGES, '1.3.0'), 'Something new.\n\n- New: a thing.');
  assert.equal(changelogNotes(CHANGES, '1.1.0'), '- Fixed: another.');
  assert.equal(changelogNotes(CHANGES.replaceAll('\n', '\r\n'), '1.1.0'), '- Fixed: another.');
  for (const missing of ['1.2.0', '1.4.0', '1.3', '.3.0', ''])
    assert.equal(changelogNotes(CHANGES, missing), undefined, missing);
  assert.equal(changelogNotes('', '1.3.0'), undefined);
});

test('nor a build of a version without its notes in CHANGELOG.md', () => {
  assert.deepEqual(storeProblems(store, { version: '1.3.0', changelog: CHANGES }), []);
  for (const [version, changelog] of [
    ['1.2.0', CHANGES],
    ['1.4.0', CHANGES],
    ['1.3.0', ''],
  ]) {
    const problems = storeProblems(store, { version, changelog });
    assert.equal(problems.length, 1, version);
    assert.match(problems[0], new RegExp(`no section "## ${version.replaceAll('.', '\\.')}"`));
  }
});

test("the extension's own version has its notes, and the script prints them as the release takes them", () => {
  const root = join(fileURLToPath(import.meta.url), '..', '..');
  const { version } = JSON.parse(readFileSync(join(root, 'extension', 'package.json'), 'utf8'));
  const notes = changelogNotes(readChangelog(), version);
  assert.ok(notes, `CHANGELOG.md has no notes for ${version}`);
  const script = join(root, 'scripts', 'changelog.mjs');
  assert.equal(execFileSync(process.execPath, [script, version], { encoding: 'utf8' }), `${notes}\n`);
  const none = spawnSync(process.execPath, [script, '0.0.0-none'], { encoding: 'utf8' });
  assert.equal(none.status, 1);
  assert.match(none.stderr, /no section "## 0\.0\.0-none"/);
  assert.equal(readChangelog(`${CHANGELOG}.none`), '');
});

test('a store build has every link of .example.env, the GitHub ones too', () => {
  const links = name =>
    new Map(
      readFileSync(join(fileURLToPath(new URL('.', import.meta.url)), '..', name), 'utf8')
        .split('\n')
        .filter(line => line.startsWith('CEB_LINK_'))
        .map(line => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
    );
  const store = links('.store.env');
  assert.deepEqual([...store.keys()].sort(), [...links('.example.env').keys()].sort());
  // Not published on addons.mozilla.org yet.
  assert.deepEqual(
    [...store].filter(([, value]) => !value).map(([key]) => key),
    ['CEB_LINK_STORE_FIREFOX'],
  );
});
