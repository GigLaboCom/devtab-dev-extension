// Long inputs (docs/tools/specs/backslash-escape.md §12; docs/tools/adding-a-tool.md §7): every walk is linear, and the
// tool's two regular expressions (the Windows path of detect, the surrogate check) are anchored or a single class. A
// quadratic walk or expression fails here, not in a person's tab. Counted, never timed (`growth`): the large input
// against eight inputs an eighth its size — linear about 1, quadratic about 8 — in steps and in the characters the
// regular expressions cover, each expression judged by recheck. The times measured are in the specification's §12.
import { DIALECTS, LIVE_INPUT, MAX_INPUT, detectBackslashEscape, escapeString, unescapeString } from './index';
import { GROWTH_BOUND, countWork, growth } from '@workspace/tools-shared/growth';
import { describe, expect, it } from 'vitest';
import type { Dialect } from './index';

// Heavy on purpose (thousands of generated cases, megabytes, external oracles); the limit only stops a hang.
const HEAVY = { timeout: 120_000 };

const escape =
  (dialect: Dialect, nonAscii = false) =>
  (text: string) =>
    escapeString(text, { dialect, quote: '"', nonAscii, withQuotes: false });
const unescape = (dialect: Dialect) => (text: string) => unescapeString(text, { dialect, withQuotes: false });

describe('300,000 backslashes', HEAVY, () => {
  const backslashes = '\\'.repeat(300_000);

  it('detect: too long at once; 65,536 of them, a long network name, many escapes outside its set — linear', () => {
    expect(detectBackslashEscape(backslashes)).toBe(false);
    // Past its limit by the length: no work per character.
    expect(countWork(() => detectBackslashEscape(backslashes))).toBeLessThan(1_000);
    // 65,536 backslashes are 32,768 escaped backslashes: two or more of §7's set.
    expect(detectBackslashEscape(backslashes.slice(0, 65_536))).toBe(true);
    // A network path's name runs to the end without its closing backslash: the expression backtracks once.
    const named = (n: number) => `\\\\${'a'.repeat(n - 2)}`;
    expect(detectBackslashEscape(named(65_002))).toBe(false);
    const escapes = (n: number) => `x${'\\q'.repeat(n / 2)}`;
    expect(detectBackslashEscape(escapes(60_000))).toBe(false);
    for (const make of [(n: number) => '\\'.repeat(n), named, escapes])
      expect(growth(detectBackslashEscape, make, 8_000)).toBeLessThan(GROWTH_BOUND);
  });

  it('Escape doubles them in every dialect', () => {
    for (const dialect of DIALECTS) {
      expect(escape(dialect)(backslashes).length).toBe(600_000);
      expect(growth(escape(dialect), n => '\\'.repeat(n), 37_500)).toBeLessThan(GROWTH_BOUND);
    }
  });

  it('Unescape reads them as 150,000 backslashes; one more is a lone backslash at the end', () => {
    for (const dialect of DIALECTS) {
      const even = unescape(dialect)(backslashes);
      expect(even.ok && even.text.length).toBe(150_000);
      const odd = unescape(dialect)(`${backslashes}\\`);
      expect(odd.ok ? null : odd.error).toEqual({
        message: 'lone backslash at the end',
        reason: { code: 'lone-backslash' },
        offset: 300_000,
        line: 1,
        column: 300_001,
      });
      expect(growth(unescape(dialect), n => '\\'.repeat(n), 37_500)).toBeLessThan(GROWTH_BOUND);
      expect(growth(unescape(dialect), n => '\\'.repeat(n + 1), 37_500)).toBeLessThan(GROWTH_BOUND);
    }
  });

  it('With quotes trims and checks them linearly', () => {
    const quoted = (text: string) => unescapeString(text, { dialect: 'json', withQuotes: true });
    const result = quoted(` "${backslashes}" `);
    expect(result.ok && result.text.length).toBe(150_000);
    expect(growth(quoted, n => ` "${'\\'.repeat(n)}" `, 37_500)).toBeLessThan(GROWTH_BOUND);
  });
});

describe('1 Mi of the worst input for each walk', HEAVY, () => {
  it('Escape: a control character in every position, every dialect, Escape non-ASCII on', () => {
    const controls = (n: number) => '\u0001é\u{1F600}'.repeat(n / 4);
    for (const dialect of DIALECTS) {
      expect(escape(dialect, true)(controls(LIVE_INPUT)).length).toBeGreaterThan(LIVE_INPUT - 4);
      expect(growth(escape(dialect, true), controls, LIVE_INPUT / 8)).toBeLessThan(GROWTH_BOUND);
    }
  });

  it('Unescape: an escape in every position, every dialect', () => {
    const inputs: Record<Dialect, (n: number) => string> = {
      json: n => '\\u00e9\\n'.repeat(n / 8),
      js: n => '\\u{1F600}\\x41'.repeat(n / 13),
      python: n => '\\U0001F600\\101\\q'.repeat(n / 16),
      c: n => '\\303\\251\\x41'.repeat(n / 12),
    };
    for (const dialect of DIALECTS) {
      expect(unescape(dialect)(inputs[dialect](LIVE_INPUT)).ok).toBe(true);
      expect(growth(unescape(dialect), inputs[dialect], LIVE_INPUT / 8)).toBeLessThan(GROWTH_BOUND);
    }
  });

  it('Unescape: unpaired surrogates everywhere are counted in one pass', () => {
    const lone = (n: number) => '\\ud800'.repeat(n / 6);
    const result = unescape('json')(lone(LIVE_INPUT));
    expect(result.ok && result.loneSurrogates).toBe(Math.floor(LIVE_INPUT / 6));
    expect(growth(unescape('json'), lone, LIVE_INPUT / 8)).toBeLessThan(GROWTH_BOUND);
  });
});

describe('5 Mi — the largest input the tool takes', HEAVY, () => {
  it('escapes and unescapes plain text and newline-heavy text back to the same text', () => {
    const plain = 'Lorem ipsum dolor sit amet, '.repeat(MAX_INPUT / 28 + 1).slice(0, MAX_INPUT);
    const lines = 'ab\n'.repeat(MAX_INPUT / 3 + 1).slice(0, MAX_INPUT);
    for (const dialect of DIALECTS) {
      for (const input of [plain, lines]) {
        // The shape at the 1 Mi sizes is counted above; here the largest input comes back the same.
        const back = unescape(dialect)(escape(dialect)(input));
        expect(back.ok && back.text === input).toBe(true);
      }
    }
  });
});
