/**
 * A press that no chord is bound to (`answersTo`): asked for again by the sign it makes with Shift, then by the place of
 * its key. Made-up layouts and made-up bindings: a bound chord is never shadowed, a key the browser may need is never
 * taken, and on a US layout nothing changes at all.
 */
import { answersTo, chordOf, heldBy, isAmong, sameChord } from './keys';
import { typeLetter } from '@src/test/typeLetter';
import { physicalCharacter } from '@workspace/ui/keys';
import { describe, expect, it } from 'vitest';
import type { KeyChord } from './keys';

const CODES = [
  ...'1234567890'.split('').map(d => `Digit${d}`),
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(l => `Key${l}`),
  ...['Backquote', 'Minus', 'Equal', 'BracketLeft', 'BracketRight', 'Backslash'],
  ...['Semicolon', 'Quote', 'Comma', 'Period', 'Slash'],
];
const BARE = [..."`-=[]\\;',./"];
const SIGNS = [...'!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~'];
const at = (code: string): string => physicalCharacter(code, false)!;
const press = (key: string, code: string, shiftKey = false, more: Partial<KeyboardEventInit> = {}): KeyChord =>
  chordOf({ key, code, shiftKey, ctrlKey: true, metaKey: false, ...more }, false);
const usual = (code: string, shift = false): KeyChord => ({ key: at(code), code, mod: true, shift });
/** A number below `n`, the same in every run. */
const pick = (seed: number, n: number): number => ((Math.imul(seed + 7, 0x9e3779b1) >>> 7) ^ (seed * 31)) % n;

describe('a press no chord is bound to', () => {
  it('is never asked about while one is: on any layout, with any chords bound', () => {
    let second = 0;
    for (let seed = 1; seed <= 200; seed++) {
      typeLetter(seed % 3 ? 'a' : 'ф');
      const bound = new Map(
        CODES.filter((_, i) => pick(seed * 101 + i, 3)).map(c => [c, usual(c, !pick(seed + 3, 2))]),
      );
      CODES.forEach((code, i) => {
        for (const shift of [false, true]) {
          const pressed = press(SIGNS[pick(seed * 53 + i, SIGNS.length)]!, code, shift);
          const exact = heldBy(bound, pressed);
          const answers = answersTo(bound, pressed);
          if (exact.length) expect(answers).toEqual(exact);
          else if (answers.length) {
            second++;
            // Then it is the sign written with Shift, or the place of a key whose own sign no browser uses.
            const chord = bound.get(answers[0]!)!;
            expect(chord.shift).toBe(false);
            expect(chord.key).toBe(shift ? pressed.key : at(code));
            if (!shift) expect('+-=?[],.:;/`').not.toContain(pressed.key);
          }
        }
      });
    }
    expect(second).toBeGreaterThan(500);
  });

  it('every bare sign has a key where Shift makes it, wherever that is', () => {
    typeLetter('a');
    for (const sign of BARE) {
      const place = CODES.find(c => at(c) === sign)!;
      for (const code of CODES.filter(c => c !== place)) {
        const chords = new Map([['it', usual(place)]]);
        expect(answersTo(chords, press(sign, code, true))).toEqual(['it']);
        // The digit's own chord comes first: Ctrl+Shift+7 on a German layout.
        chords.set('own', usual(code, true));
        expect(answersTo(chords, press(sign, code, true))).toEqual(['own']);
        // Alt is the chord's, never the sign's.
        expect(answersTo(new Map([['it', usual(place)]]), press(sign, code, true, { altKey: true }))).toEqual([]);
      }
    }
  });

  it('on a US layout every press runs what it ran, and nothing more', () => {
    for (const letter of ['a', 'ф']) {
      typeLetter(letter);
      const bound = new Map(CODES.map(c => [c, usual(c)]));
      for (const code of CODES) {
        expect(answersTo(bound, press(at(code), code))).toEqual([code]);
        expect(answersTo(bound, press(physicalCharacter(code, true)!, code, true))).toEqual([]);
      }
    }
  });

  it('examples: a German # and a French * where a US layout has the \\; never the German - where it has the /', () => {
    typeLetter('a');
    const bound = new Map([
      ['sidebar', usual('Backslash')],
      ['help', usual('Slash')],
      ['next', usual('BracketRight')],
    ]);
    expect(answersTo(bound, press('#', 'Backslash'))).toEqual(['sidebar']);
    expect(answersTo(bound, press('*', 'Backslash'))).toEqual(['sidebar']);
    expect(answersTo(bound, press('-', 'Slash'))).toEqual([]);
    // Zoom.
    expect(answersTo(bound, press('+', 'BracketRight'))).toEqual([]);
    expect(answersTo(bound, press('/', 'Digit7', true))).toEqual(['help']);
    // The person's own Ctrl+# holds it.
    bound.set('own', { ...press('#', 'Backslash') });
    expect(answersTo(bound, press('#', 'Backslash'))).toEqual(['own']);
    // Alone and with Alt the key is no command's.
    expect(answersTo(bound, { ...press('*', 'Backslash'), mod: false, alt: true })).toEqual([]);
  });

  it('a frame takes a key by the same rule, and hands the press up as it is', () => {
    typeLetter('a');
    const up = [usual('Backslash')];
    expect(isAmong(up, press('#', 'Backslash'))).toBe(true);
    expect(isAmong(up, press('#', 'Slash'))).toBe(false);
    expect(sameChord(up[0]!, press('#', 'Backslash'))).toBe(false);
  });
});
