/** A branch's name by git's rules (D73): what the page says while it is typed, as the companion checks it. */
import { branchNameProblem, typedBranchName } from './branchName';
import { describe, expect, it } from 'vitest';

describe('branchNameProblem', () => {
  it('takes the names git takes', () => {
    for (const name of ['main', 'feature/invoices', 'fix-1.2', 'release/v1.0.1', 'ünïcode', 'a@b', 'x/y/z'])
      expect(branchNameProblem(name), name).toBeNull();
  });

  it('says what is wrong with the others', () => {
    const cases: [string, string][] = [
      ['', 'empty'],
      ['x'.repeat(256), 'too-long'],
      ['é'.repeat(128), 'too-long'],
      ['HEAD', 'reserved'],
      ['@', 'reserved'],
      ['-f', 'dash'],
      ['--force', 'dash'],
      ['a b', 'space'],
      ['a\tb', 'space'],
      ['a~b', 'character'],
      ['a^b', 'character'],
      ['a:b', 'character'],
      ['a?b', 'character'],
      ['a*b', 'character'],
      ['a[b', 'character'],
      ['a\\b', 'character'],
      ['a\u0001b', 'character'],
      ['a..b', 'sequence'],
      ['a@{b', 'sequence'],
      ['a//b', 'sequence'],
      ['/a', 'slash'],
      ['a/', 'slash'],
      ['a.', 'dot'],
      ['.a', 'dot'],
      ['a/.b', 'dot'],
      ['a.lock', 'lock'],
      ['a.lock/b', 'lock'],
    ];
    for (const [name, problem] of cases) expect(branchNameProblem(name), JSON.stringify(name)).toBe(problem);
  });

  it('makes a typed space an underscore', () => {
    expect(typedBranchName('new seeds here')).toBe('new_seeds_here');
  });
});
