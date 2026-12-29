/**
 * Which key a press means on the layouts people write with: a Latin letter is the key that writes it, wherever that is;
 * under a layout without Latin letters every key is the one of its place, the signs included; on a US layout both say
 * the same, so no chord recorded there moves.
 */
import { chordKey, keyMeant, physicalCharacter } from './keys';
import { describe, expect, it } from 'vitest';

/** The places of a keyboard's four rows, in order; a layout below is what it writes on them (`¤`: a dead key). */
const PLACES = [
  ['Backquote', ...'1234567890'.split('').map(d => `Digit${d}`), 'Minus', 'Equal'],
  [...'QWERTYUIOP'.split('').map(l => `Key${l}`), 'BracketLeft', 'BracketRight', 'Backslash'],
  [...'ASDFGHJKL'.split('').map(l => `Key${l}`), 'Semicolon', 'Quote'],
  [...'ZXCVBNM'.split('').map(l => `Key${l}`), 'Comma', 'Period', 'Slash'],
];
const US = ['`1234567890-=', 'qwertyuiop[]\\', "asdfghjkl;'", 'zxcvbnm,./'];
const US_SHIFTED = ['~!@#$%^&*()_+', 'QWERTYUIOP{}|', 'ASDFGHJKL:"', 'ZXCVBNM<>?'];

const LATIN: Record<string, string[]> = {
  German: ['¤1234567890ß¤', 'qwertzuiopü+#', 'asdfghjklöä', 'yxcvbnm,.-'],
  French: ['²&é"\'(-è_çà)=', 'azertyuiop¤$*', 'qsdfghjklmù', 'wxcvbn,;:!'],
  Spanish: ["º1234567890'¡", 'qwertyuiop¤+ç', 'asdfghjklñ¤', 'zxcvbnm,.-'],
  Brazilian: ["'1234567890-=", 'qwertyuiop¤[]', 'asdfghjklç¤', 'zxcvbnm,.;'],
  Dvorak: ['`1234567890[]', "',.pyfgcrl/=\\", 'aoeuidhtns-', ';qjkxbmwvz'],
  Colemak: ['`1234567890-=', 'qwfpgjluy;[]\\', "arstdhneio'", 'zxcvbkm,./'],
};
const WITHOUT_LATIN: Record<string, string[]> = {
  Russian: ['ё1234567890-=', 'йцукенгшщзхъ\\', 'фывапролджэ', 'ячсмитьбю.'],
  Ukrainian: ["'1234567890-=", 'йцукенгшщзхї\\', 'фівапролджє', 'ячсмитьбю.'],
  Greek: ['`1234567890-=', ';ςερτυθιοπ[]\\', "ασδφγηξκλ¤'", 'ζχψωβνμ,./'],
  Hebrew: [';1234567890-=', "/'קראטוןםפ][\\", 'שדגכעיחלךף,', 'זסבהנמצתץ.'],
};

/** Every key of a layout: what it writes, and its place. */
const keysOf = (rows: readonly string[]): Array<{ key: string; code: string }> =>
  rows.flatMap((row, i) =>
    [...row].map((c, j) => ({ key: c === '¤' ? 'dead' : c.toLowerCase(), code: PLACES[i]![j]! })),
  );
const plain = (k: { key: string; code: string }): string => keyMeant({ ...k, shift: false });

describe('the key a press means', () => {
  it('a US layout: what is written on it, with Shift and Alt too, and no two keys alike', () => {
    for (const { key, code } of [...keysOf(US), ...keysOf(US_SHIFTED)])
      for (const shift of [false, true])
        for (const alt of [false, true]) {
          if (!shift && !alt && key !== physicalCharacter(code, false)) continue;
          expect(keyMeant({ key, code, shift, alt })).toBe(physicalCharacter(code, false));
        }
    expect(new Set(keysOf(US).map(plain)).size).toBe(keysOf(US).length);
  });

  it.each(Object.entries(LATIN))(
    '%s: every Latin letter is the key that writes it, every digit its row',
    (_n, rows) => {
      const keys = keysOf(rows);
      for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
        const key = keys.find(k => k.key === letter)!;
        expect(plain(key)).toBe(letter);
        expect(keyMeant({ ...key, shift: true })).toBe(letter);
        expect(keyMeant({ ...key, shift: false, alt: true })).toBe(letter);
      }
      for (const { key, code } of keys.filter(k => k.code.startsWith('Digit')))
        expect(plain({ key, code })).toBe(code[5]);
    },
  );

  it.each(Object.entries(WITHOUT_LATIN))('%s: every key is the one of its place, the signs too', (_n, rows) => {
    for (const { key, code } of keysOf(rows))
      expect([code, plain({ key, code })]).toEqual([code, physicalCharacter(code, false)]);
  });

  it('a sign of a Latin layout is that sign: the German «-» is no slash, the Dvorak «/» no bracket', () => {
    expect(plain({ key: '-', code: 'Slash' })).toBe('-');
    expect(plain({ key: '+', code: 'BracketRight' })).toBe('+');
    expect(plain({ key: '/', code: 'BracketLeft' })).toBe('/');
    expect(plain({ key: ';', code: 'KeyZ' })).toBe(';');
    // Another letter or a dead key in a sign's place: the sign.
    expect(plain({ key: 'ü', code: 'BracketLeft' })).toBe('[');
    expect(plain({ key: 'dead', code: 'BracketLeft' })).toBe('[');
    // The keys a US keyboard has not: a Brazilian slash, a British backslash; one with no ASCII sign is its place.
    expect(plain({ key: '/', code: 'IntlRo' })).toBe('/');
    expect(plain({ key: '\\', code: 'IntlBackslash' })).toBe('\\');
    expect(plain({ key: '§', code: 'IntlBackslash' })).toBe('IntlBackslash');
  });

  it('with Shift or Alt a sign is not what is written on the key: the place says it', () => {
    expect(keyMeant({ key: '/', code: 'Digit7', shift: true })).toBe('7');
    expect(keyMeant({ key: '_', code: 'Slash', shift: true })).toBe('/');
    expect(keyMeant({ key: '1', code: 'Digit1', shift: true })).toBe('1');
    expect(keyMeant({ key: '@', code: 'KeyL', shift: false, alt: true })).toBe('l');
  });

  it('a key that writes no character, and the numeric pad’s, is its code; a chord without a place its key', () => {
    expect(plain({ key: 'enter', code: 'Enter' })).toBe('Enter');
    expect(plain({ key: 'enter', code: 'NumpadEnter' })).toBe('NumpadEnter');
    expect(plain({ key: '1', code: 'Numpad1' })).toBe('Numpad1');
    expect(plain({ key: '-', code: 'NumpadSubtract' })).toBe('NumpadSubtract');
    expect(keyMeant({ key: 's', shift: false })).toBe('s');
    expect(keyMeant({ key: 'enter', shift: false })).toBe('enter');
    // An on-screen keyboard that names no place: nothing to read the letter from.
    expect(plain({ key: 'р', code: '' })).toBe('р');
  });
});

describe('the character a chord is compared by', () => {
  it('with ⌥ on a Mac what is written is Option’s own: the place’s character', () => {
    expect(chordKey({ key: '†', code: 'KeyT', altKey: true }, true)).toBe('t');
    // «Russian — PC» writes Latin letters with ⌥, and not the keys’ own.
    expect(chordKey({ key: 'z', code: 'KeyS', altKey: true }, true)).toBe('s');
    expect(chordKey({ key: 'Enter', code: 'Enter', altKey: true }, true)).toBe('enter');
  });

  it('elsewhere, and without ⌥, it is what the layout wrote', () => {
    expect(chordKey({ key: 'Z', code: 'KeyY', altKey: true }, false)).toBe('z');
    expect(chordKey({ key: 'Р', code: 'KeyH', altKey: false }, true)).toBe('р');
  });
});
