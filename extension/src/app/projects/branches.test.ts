/** The branches menu's model (D73): the groups and their order, the search, the branch chosen first, a new name. */
import { filterGroups, groupBranches, localNameOf, nameIssue, preferredBranch, shellWord } from './branches';
import { describe, expect, it } from 'vitest';
import type { GitBranch, GitRefs } from '@src/projects/types';

const local = (name: string, extra: Partial<GitBranch> = {}): GitBranch => ({
  name,
  remote: false,
  current: false,
  sha: 'a'.repeat(40),
  upstream: null,
  ...extra,
});
const remote = (name: string): GitBranch => ({ ...local(name), remote: true });
const refs = (branches: GitBranch[], recent: string[] = [], head = 'topic'): GitRefs => ({
  repository: true,
  head: { branch: head, sha: 'a'.repeat(40) },
  branches,
  tags: [],
  main: null,
  recent,
  truncated: false,
});

const ALL = refs(
  [
    local('zeta'),
    local('main'),
    local('topic', { current: true }),
    local('alpha'),
    local('master'),
    remote('origin/zeta'),
    remote('origin/main'),
    remote('origin/master'),
  ],
  ['topic', 'alpha', 'gone'],
);

describe('groupBranches', () => {
  it('Recent as the companion orders it, only branches that exist; Local without them: current, favourites, names', () => {
    const groups = groupBranches(ALL);
    expect(groups.recent.map(b => b.name)).toEqual(['topic', 'alpha']);
    expect(groups.local.map(b => b.name)).toEqual(['main', 'master', 'zeta']);
    expect(groups.remote.map(b => b.name)).toEqual(['origin/main', 'origin/master', 'origin/zeta']);
    const noRecent = groupBranches({ ...ALL, recent: undefined });
    expect(noRecent.recent).toEqual([]);
    expect(noRecent.local.map(b => b.name)).toEqual(['topic', 'main', 'master', 'alpha', 'zeta']);
  });

  it('the search narrows each group by a part of the name, without case', () => {
    const groups = filterGroups(groupBranches(ALL), 'MA');
    expect([groups.recent, groups.local, groups.remote].map(g => g.map(b => b.name))).toEqual([
      [],
      ['main', 'master'],
      ['origin/main', 'origin/master'],
    ]);
  });
});

describe('preferredBranch', () => {
  it('the branch the person came from, else the current one', () => {
    expect(preferredBranch(ALL)).toBe('alpha');
    expect(preferredBranch({ ...ALL, recent: ['topic'] })).toBe('topic');
    expect(preferredBranch({ ...ALL, recent: ['gone'] })).toBe('topic');
  });
});

describe('a new name', () => {
  it('git’s rule first, then a branch the page knows', () => {
    expect(nameIssue('', ALL)).toBe('empty');
    expect(nameIssue('main', ALL)).toBe('exists');
    expect(nameIssue('main', ALL, 'main')).toBeNull();
    expect(nameIssue('zeta/x', ALL)).toBe('clash');
    expect(nameIssue('origin/main', ALL)).toBe('remote-name');
    expect(nameIssue('fresh', ALL)).toBeNull();
    expect(nameIssue('main', null)).toBeNull();
  });

  it('a remote’s branch without its remote; a shell word quoted only when it must be', () => {
    expect(localNameOf('origin/feature/x')).toBe('feature/x');
    expect(shellWord('feature/x')).toBe('feature/x');
    expect(shellWord("it's mine")).toBe("'it'\\''s mine'");
  });
});
