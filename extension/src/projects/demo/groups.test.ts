/**
 * The groups of the companion's copies and the names of its marks, as the demo serves them (./groups.ts): a new group's
 * time, which groups fold, the window of a page, one group page by page, and the English name of each operation's mark
 * (history-groups-git-marks §4.1, §4.2, §4.5, §6.3). The scripted companion's copy of the rules
 * (scripts/e2e-projects/groups.mjs) answers the same.
 */
import * as demo from './groups';
import * as scripted from '../../../../scripts/e2e-projects/groups.mjs';
import { describe, expect, it } from 'vitest';
import type { ServedPoint } from './groups';

const P = (path: string, timeMs: number, group: string | null, content = true): ServedPoint => ({
  point: `c:${path}@${timeMs}`,
  path,
  label: group === null ? 'Before save' : 'Before delete',
  source: 'companion',
  size: 1,
  timeMs,
  content,
  ...(group !== null && { group }),
});

const FOLDER = 'Before deleting the folder src/legacy';

describe.each([
  ['the demo', demo as unknown as typeof scripted],
  ['the scripted companion', scripted],
])('%s', (_, rules) => {
  it('gives a new group a time no other group of the project has: now, or a millisecond after the latest', () => {
    expect(rules.groupTime([], 1000)).toBe(1000);
    // The clock standing: 1000, 1001, 1002.
    expect(rules.groupTime([P('a', 1000, FOLDER)], 1000)).toBe(1001);
    expect(rules.groupTime([P('a', 1000, FOLDER), P('b', 1001, 'Before discarding changes')], 1000)).toBe(1002);
    // The clock ahead: its time; a point of no group does not count.
    expect(rules.groupTime([P('a', 1000, FOLDER)], 5000)).toBe(5000);
    expect(rules.groupTime([P('a', 9000, null)], 5000)).toBe(5000);
  });

  it('folds a group of two served points or more; one of one stays a point; one name at two times is two groups', () => {
    const points = [
      P('src/legacy/a.ts', 100, FOLDER),
      P('src/legacy/b.ts', 100, FOLDER),
      P('src/one.ts', 90, 'Before discarding changes'),
      P('x.ts', 80, 'Before discarding changes'),
      P('y.ts', 80, 'Before discarding changes'),
      P('z.ts', 70, 'Before discarding changes'),
      P('w.ts', 70, 'Before discarding changes'),
      P('src/app.ts', 60, null),
    ];
    const folded = rules.foldedKeys(points);
    expect(points.filter(p => !rules.inFolded(folded, p)).map(p => p.path)).toEqual(['src/one.ts', 'src/app.ts']);
    expect(rules.windowGroups(points, folded, { hi: null, lo: 0 }).map(g => [g.group, g.timeMs, g.files])).toEqual([
      [FOLDER, 100, 2],
      ['Before discarding changes', 80, 2],
      ['Before discarding changes', 70, 2],
    ]);
  });

  it('sums a group up: its label, its action, how many keep a text, its first three paths by path', () => {
    const points = ['d.ts', 'b.ts', 'a.png', 'c.ts'].map(name =>
      P(`src/legacy/${name}`, 100, FOLDER, name !== 'a.png'),
    );
    const [group] = rules.windowGroups(points, rules.foldedKeys(points), { hi: null, lo: 0 });
    expect(group).toEqual({
      group: FOLDER,
      timeMs: 100,
      label: 'Before delete',
      action: 'file.delete',
      files: 4,
      withText: 3,
      paths: ['src/legacy/a.png', 'src/legacy/b.ts', 'src/legacy/c.ts'],
    });
  });

  it('puts each group on the one page of its time, within `since`; of one time, by name', () => {
    const points = [
      P('a', 300, 'B group'),
      P('b', 300, 'B group'),
      P('c', 300, 'A group'),
      P('d', 300, 'A group'),
      P('e', 200, FOLDER),
      P('f', 200, FOLDER),
    ];
    const folded = rules.foldedKeys(points);
    const names = (window: { hi: number | null; lo: number; since?: number | null }) =>
      rules.windowGroups(points, folded, window).map(g => g.group);
    expect(names({ hi: null, lo: 250 })).toEqual(['A group', 'B group']);
    expect(names({ hi: 250, lo: 0 })).toEqual([FOLDER]);
    expect(names({ hi: null, lo: 0, since: 250 })).toEqual(['A group', 'B group']);
  });

  it('lists one group by path, page by page; a cursor of another group and a group not there are said', () => {
    const points = [
      P('src/legacy/c.ts', 100, FOLDER),
      P('src/legacy/a.ts', 100, FOLDER),
      P('src/legacy/b.ts', 100, FOLDER),
    ];
    const all = [...points, P('src/other.ts', 100, null), P('src/legacy/a.ts', 101, FOLDER)];
    const first = rules.groupPage(all, FOLDER, 100, null, 2);
    expect(first).toEqual({ files: 3, next: 'c:src/legacy/b.ts@100', points: [points[1], points[2]] });
    expect(rules.groupPage(all, FOLDER, 100, 'c:src/legacy/b.ts@100', 2)).toEqual({
      files: 3,
      next: null,
      points: [points[0]],
    });
    expect(rules.groupPage(all, FOLDER, 100, 'c:src/other.ts@100', 2)).toBe('cursor');
    expect(rules.groupPage(all, FOLDER, 99, null, 2)).toBe('not-found');
  });

  it('names a mark of each operation in the companion’s English', () => {
    const sha = '3f9a1c2e5b7d9f1a3c5e7b9d1f3a5c7e9b1d3f5a';
    expect(rules.systemMarkName({ operation: 'commit', sha, branch: 'main' })).toBe('Commit 3f9a1c2 to main');
    expect(rules.systemMarkName({ operation: 'commit', sha })).toBe('Commit 3f9a1c2');
    expect(rules.systemMarkName({ operation: 'undo-commit', sha, branch: 'main' })).toBe('Undo commit 3f9a1c2');
    const push = { operation: 'push', sha, branch: 'main', from: 'main', remote: 'origin' } as const;
    expect(rules.systemMarkName({ ...push, commits: 2 })).toBe('Push of 2 commits to origin/main');
    expect(rules.systemMarkName({ ...push, commits: 1 })).toBe('Push of 1 commit to origin/main');
    expect(rules.systemMarkName({ ...push, commits: 0 })).toBe('Push to origin/main');
    expect(rules.systemMarkName({ operation: 'pull', sha, branch: 'main', from: 'origin/main', commits: 1 })).toBe(
      'Pull of 1 commit from origin/main',
    );
    expect(rules.systemMarkName({ operation: 'checkout', sha, branch: 'feature', from: 'main' })).toBe(
      'Checkout main → feature',
    );
  });
});
