/**
 * The default grouping of a row's refs into plaques (`pairedLabels`, ./labels.ts): every case of the specification's
 * table, each with its exact groups (kind, text, who is on it), and the shortening of long names.
 */
import { pairedLabels, shorten } from './labels';
import { describe, expect, it } from 'vitest';
import type { LabelGroup } from './labels';
import type { GraphRef } from './types';

const head: GraphRef = { name: 'HEAD', kind: 'head', current: false };
const local = (name: string, current = false): GraphRef => ({ name, kind: 'local', current });
const remote = (name: string): GraphRef => ({ name, kind: 'remote', current: false });
const tag = (name: string): GraphRef => ({ name, kind: 'tag', current: false });

/** The groups as `[kind, text, names]`. */
const groups = (refs: GraphRef[], upstream: string | null = null): [string, string, string[]][] =>
  pairedLabels.groups(refs, upstream).map((g: LabelGroup) => [g.kind, g.text, g.refs.map(r => r.name)]);

describe('pairedLabels: the specification’s cases', () => {
  it('HEAD, main (current), v1.0 — main (current); v1.0 (tag)', () => {
    expect(groups([head, local('main', true), tag('v1.0')])).toEqual([
      ['current', 'main', ['main']],
      ['tag', 'v1.0', ['v1.0']],
    ]);
  });

  it('HEAD, main (current), origin/main — origin & main (current)', () => {
    expect(groups([head, local('main', true), remote('origin/main')])).toEqual([
      ['current', 'origin & main', ['main', 'origin/main']],
    ]);
  });

  it('main (current), origin/main, upstream/main; upstream "upstream/main" — upstream & main; origin/main', () => {
    expect(groups([local('main', true), remote('origin/main'), remote('upstream/main')], 'upstream/main')).toEqual([
      ['current', 'upstream & main', ['main', 'upstream/main']],
      ['remote', 'origin/main', ['origin/main']],
    ]);
  });

  it('feature, origin/feature, upstream/feature — origin & feature (local); upstream/feature (remote)', () => {
    expect(groups([local('feature'), remote('origin/feature'), remote('upstream/feature')])).toEqual([
      ['local', 'origin & feature', ['feature', 'origin/feature']],
      ['remote', 'upstream/feature', ['upstream/feature']],
    ]);
  });

  it('feature, upstream/feature — upstream & feature (local)', () => {
    expect(groups([local('feature'), remote('upstream/feature')])).toEqual([
      ['local', 'upstream & feature', ['feature', 'upstream/feature']],
    ]);
  });

  it('HEAD (detached), v2.0 — HEAD (detached); v2.0 (tag)', () => {
    expect(groups([head, tag('v2.0')])).toEqual([
      ['detached', 'HEAD', ['HEAD']],
      ['tag', 'v2.0', ['v2.0']],
    ]);
  });

  it('v1.0, v1.0.1, latest — latest (one tag plaque of three, the first by bytes)', () => {
    expect(groups([tag('v1.0'), tag('v1.0.1'), tag('latest')])).toEqual([
      ['tag', 'latest', ['latest', 'v1.0', 'v1.0.1']],
    ]);
  });

  it('origin/main — origin/main (remote)', () => {
    expect(groups([remote('origin/main')])).toEqual([['remote', 'origin/main', ['origin/main']]]);
  });

  it('feature/very-long-branch-name-x — …/very-long-branch-na…', () => {
    expect(groups([local('feature/very-long-branch-name-x')])).toEqual([
      ['local', '…/very-long-branch-na…', ['feature/very-long-branch-name-x']],
    ]);
  });

  it('origin/feature/very-long-branch-name-x with its local — origin & …/very-long-… (the name in 22 − 6 − 3 = 13)', () => {
    const [group] = groups([
      remote('origin/feature/very-long-branch-name-x'),
      local('feature/very-long-branch-name-x'),
    ]);
    expect(group).toEqual([
      'local',
      'origin & …/very-long-…',
      ['feature/very-long-branch-name-x', 'origin/feature/very-long-branch-name-x'],
    ]);
    expect([...'…/very-long-…']).toHaveLength(13);
  });

  it('40 local branches b00 … b39 — 40 plaques, in the order of their names', () => {
    const refs = Array.from({ length: 40 }, (_, i) => local(`b${String(i).padStart(2, '0')}`));
    const made = groups(refs);
    expect(made).toHaveLength(40);
    expect(made.map(([kind, text]) => `${kind}:${text}`)).toEqual(refs.map(r => `local:${r.name}`));
  });

  it('a name with a control character — kept as it came (the page shows it through printable())', () => {
    expect(groups([local('bad\u001bname')])).toEqual([['local', 'bad\u001bname', ['bad\u001bname']]]);
  });
});

describe('pairedLabels: the order', () => {
  it('sorts_input_itself: the refs in reverse order — the same groups as in order', () => {
    const inOrder = [
      head,
      local('main', true),
      local('master'),
      remote('origin/main'),
      local('feature'),
      remote('origin/feature'),
      remote('upstream/x'),
      tag('v1'),
      tag('v2'),
    ];
    expect(groups([...inOrder].reverse())).toEqual(groups(inOrder));
    expect(groups(inOrder)).toEqual([
      ['current', 'origin & main', ['main', 'origin/main']],
      ['local', 'master', ['master']],
      ['local', 'origin & feature', ['feature', 'origin/feature']],
      ['remote', 'upstream/x', ['upstream/x']],
      ['tag', 'v1', ['v1', 'v2']],
    ]);
  });

  it('a detached HEAD first, before a local main', () => {
    expect(groups([local('main'), head]).map(([kind]) => kind)).toEqual(['detached', 'local']);
  });

  it('a remote origin/main (rank 3) before another local branch (rank 4)', () => {
    expect(groups([local('feature'), remote('origin/main')]).map(([, text]) => text)).toEqual([
      'origin/main',
      'feature',
    ]);
  });

  it('names by bytes of UTF-8: "z" before "é", "é" before an emoji', () => {
    expect(groups([local('😀'), local('é'), local('z')]).map(([, text]) => text)).toEqual(['z', 'é', '😀']);
  });

  it('an upstream that is not on the row: paired by name as usual', () => {
    expect(groups([local('main', true), remote('origin/main')], 'upstream/main')).toEqual([
      ['current', 'origin & main', ['main', 'origin/main']],
    ]);
  });

  it('only the current branch takes the upstream; another local branch pairs by name', () => {
    expect(groups([local('main'), remote('upstream/main')], 'upstream/main')).toEqual([
      ['local', 'upstream & main', ['main', 'upstream/main']],
    ]);
  });
});

describe('shorten', () => {
  it('shorten_rules: 26 letters, a/b, feature/very-long-branch-name-x', () => {
    expect(shorten('abcdefghijklmnopqrstuvwxyz', 22)).toBe('abcdefghijklmnopqrstu…');
    expect(shorten('a/b', 22)).toBe('a/b');
    expect(shorten('feature/very-long-branch-name-x', 22)).toBe('…/very-long-branch-na…');
  });

  it('…/ and what follows the first / when that fits; characters are code points', () => {
    expect(shorten('a-very-long-team-prefix/short', 22)).toBe('…/short');
    expect(shorten('😀'.repeat(23), 22)).toBe(`${'😀'.repeat(21)}…`);
    expect(shorten('😀'.repeat(22), 22)).toBe('😀'.repeat(22));
  });
});
