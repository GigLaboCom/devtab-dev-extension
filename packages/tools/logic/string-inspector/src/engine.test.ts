/**
 * Where the answer depends on the engine's Unicode data (docs/tools/specs/string-inspector.md §15 item 1): each input
 * with the answer of Unicode 16.0 data (Node 22.20 and 22.21, ICU 77.1 — `.nvmrc` pins 22.21.1) and of Unicode 17.0
 * data (Node 22.23, ICU 78; Chrome 159 gives the same for these inputs), the answer chosen by the data the engine has —
 * found as the tool finds it (`unicodeVersion`, by characters each version added), checked against the version the
 * engine reports. Whatever Node runs the tests, they hold; none is pinned. Chrome's answers are measured by the e2e module
 * (scripts/e2e-tools/string-inspector.mjs, its list EXPECTED_DIFFERENCES) and by a probe of every code point. An engine
 * with data neither 16.0 nor 17.0 or later fails here loudly, before it quietly changes the other tests: its answers are
 * to be measured and added.
 */
import {
  categoryOf,
  inspect,
  rows,
  summarize,
  unicodeVersion,
  visibleParts,
  partsText,
  warningLines,
} from './index.ts';
import { describe, expect, it } from 'vitest';

/** The engine's Unicode data as the tool names it: `16.0`, `17.0 or later`. */
const DATA = unicodeVersion();
/** Unicode 17.0 data or later (Chrome 159, Node 22.23); otherwise 16.0. */
const U17 = DATA === '17.0 or later';
/** The answer of the engine's data. */
const byData = <T>(u16: T, u17: T): T => (U17 ? u17 : u16);

describe('the engine the unit tests run on', () => {
  it('has the Unicode data it reports, 16.0 or 17.0 or later — the answers below are measured for those', () => {
    const reported = process.versions.unicode!;
    expect(DATA, `Node ${process.version}`).toBe(Number.parseFloat(reported) >= 17 ? '17.0 or later' : reported);
    expect(['16.0', '17.0 or later'], `Node ${process.version}: no answers measured for Unicode ${DATA}`).toContain(
      DATA,
    );
  });
});

describe('Node against Chrome 159, input by input: the data of Unicode 16.0 and 17.0', () => {
  it('e-mail a@b.com: 4 words in Node; Chrome ends a word at a full stop between letters and counts 5', () => {
    expect(summarize('e-mail a@b.com').words).toBe(4);
  });

  it('p\u{430}ypal.com: one word in Node, quoted whole; Chrome quotes "p\u{430}ypal"', () => {
    expect(warningLines(inspect('p\u{430}ypal.com').warnings)).toEqual([
      'Mixed scripts in 1 word: "p\u{430}ypal.com" (Cyrillic, Latin).',
    ]);
  });

  it('\u{2605} + VS16: U+2605 is Extended_Pictographic in 16.0, so VS16 is part of it; 17.0 (Chrome) marks VS16', () => {
    expect(partsText(visibleParts('\u{2605}\u{FE0F}'))).toBe(byData('\u{2605}\u{FE0F}', '\u{2605}[VS16]'));
  });

  it('Khmer coeng \u{1780}\u{17D2}\u{1780}: two graphemes in 16.0, one in 17.0 (Chrome)', () => {
    expect(summarize('\u{1780}\u{17D2}\u{1780}').graphemes).toBe(byData(2, 1));
  });

  it('U+20C1 SAUDI RIYAL SIGN: unassigned in 16.0 (a warning), Sc Currency Symbol in 17.0 (Chrome)', () => {
    expect(categoryOf(0x20c1)).toBe(byData('Cn', 'Sc'));
    expect(warningLines(inspect('\u{20C1}').warnings)).toEqual(
      byData(['1 code point is private-use, unassigned or noncharacters: U+20C1.'], []),
    );
  });

  it('U+A7F1: unassigned in 16.0; in 17.0 (Chrome) a modifier letter that NFKC and NFKD change, and a word', () => {
    const r = inspect('\u{A7F1}');
    expect([r.summary.words, r.forms?.map(f => f.changes)]).toEqual(
      byData([0, [false, false, false, false]], [1, [false, false, true, true]]),
    );
  });

  it('U+0295: Ll in 16.0, Lo in 17.0 (Chrome)', () => {
    expect(rows('\u{295}')[0]!.category).toBe(byData('Ll', 'Lo'));
  });
});
