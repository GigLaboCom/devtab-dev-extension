/** A merge's files changed against all its parents: which files, and the kind each one gets. */
import { againstAll } from './mergeFiles';
import { describe, expect, it } from 'vitest';
import type { ChangedFile } from '@src/projects/types';

const file = (path: string, change: ChangedFile['change'], extra: Partial<ChangedFile> = {}): ChangedFile => ({
  path,
  change,
  renamedFrom: null,
  added: 3,
  removed: 1,
  secret: false,
  ...extra,
});
const brief = (files: ChangedFile[]) => files.map(f => [f.path, f.change, f.renamedFrom ?? null]);

describe('againstAll', () => {
  it('all_two_parents: only a file on both lists, without the lines’ numbers', () => {
    const files = againstAll([
      [file('a.txt', 'modified'), file('b.txt', 'added')],
      [file('a.txt', 'modified'), file('c.txt', 'deleted')],
    ]);
    expect(files).toEqual([
      { path: 'a.txt', change: 'modified', renamedFrom: null, added: null, removed: null, secret: false },
    ]);
  });

  it('all_mixed_kinds_deleted: deleted against one parent, deleted', () => {
    expect(brief(againstAll([[file('x', 'modified')], [file('x', 'deleted')]]))).toEqual([['x', 'deleted', null]]);
  });

  it('all_mixed_kinds_modified: added against one, modified against the other — modified', () => {
    expect(brief(againstAll([[file('x', 'added')], [file('x', 'modified')]]))).toEqual([['x', 'modified', null]]);
  });

  it('added or deleted against every parent keeps the kind', () => {
    expect(brief(againstAll([[file('n', 'added')], [file('n', 'added')]]))).toEqual([['n', 'added', null]]);
    expect(brief(againstAll([[file('d', 'deleted')], [file('d', 'deleted')]]))).toEqual([['d', 'deleted', null]]);
  });

  it('all_renamed_same: renamed from the same path against every parent — renamed', () => {
    const renamed = file('new', 'renamed', { renamedFrom: 'old' });
    expect(brief(againstAll([[renamed], [{ ...renamed }]]))).toEqual([['new', 'renamed', 'old']]);
  });

  it('all_renamed_different: renamed from two paths — modified, with no old path', () => {
    expect(
      brief(
        againstAll([
          [file('new', 'renamed', { renamedFrom: 'old1' })],
          [file('new', 'renamed', { renamedFrom: 'old2' })],
        ]),
      ),
    ).toEqual([['new', 'modified', null]]);
  });

  it('all_three_parents: a file on all three lists, not one on two', () => {
    const files = againstAll([
      [file('a', 'modified'), file('b', 'modified')],
      [file('a', 'modified'), file('b', 'modified')],
      [file('a', 'modified')],
    ]);
    expect(brief(files)).toEqual([['a', 'modified', null]]);
  });

  it('all_secret: a secret on one list is a secret', () => {
    const files = againstAll([[file('s.env', 'modified')], [file('s.env', 'modified', { secret: true })]]);
    expect(files[0]!.secret).toBe(true);
  });

  it('one list: its files; no list: none', () => {
    expect(brief(againstAll([[file('a', 'added'), file('b', 'modified')]]))).toEqual([
      ['a', 'added', null],
      ['b', 'modified', null],
    ]);
    expect(againstAll([])).toEqual([]);
  });
});
