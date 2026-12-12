/** The rule of a label's name (./markName.ts), as the companion checks it. */
import { MARK_NAME_CHARS, markNameProblem, trimmedMarkName } from './markName';
import { describe, expect, it } from 'vitest';

describe('a label’s name', () => {
  it('is trimmed, 1 to the limit of characters, with no control or invisible character; the same name twice is fine', () => {
    expect(markNameProblem('')).toBe('empty');
    expect(markNameProblem(' \t\u{a0}\u{3000}')).toBe('empty');
    expect(trimmedMarkName('  before refactoring\u{3000}')).toBe('before refactoring');
    expect(markNameProblem('x'.repeat(MARK_NAME_CHARS))).toBeNull();
    expect(markNameProblem('x'.repeat(MARK_NAME_CHARS + 1))).toBe('too-long');
    expect(markNameProblem(`  ${'x'.repeat(MARK_NAME_CHARS)}  `)).toBeNull();
    expect(markNameProblem('x'.repeat(10), 9)).toBe('too-long');
    // A character beyond the BMP counts once, as the companion's `chars().count()`.
    expect(markNameProblem('😀'.repeat(MARK_NAME_CHARS))).toBeNull();
    expect(markNameProblem('tests pass 🎉')).toBeNull();
    for (const bad of [
      'two\nlines',
      'a\tb',
      'a\u0000b',
      'a\u{202e}b',
      'a\u{200b}b',
      'a\u{feff}b',
      'a\u{2028}b',
      'a\u0085b',
    ])
      expect(markNameProblem(bad), JSON.stringify(bad)).toBe('characters');
    expect(markNameProblem('tests pass')).toBeNull();
  });
});
