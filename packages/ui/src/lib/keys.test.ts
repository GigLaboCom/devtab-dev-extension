/**
 * Which key a press means on any keyboard layout. The rule names no layout, so its proof names none either: layouts
 * are made up here, any letters and signs on any keys, and the rule holds for them all — with Latin letters each key
 * is what it writes, without them each is the one of its place, the signs included; which of the two it is, the letters
 * typed say, also when the layout is switched in the middle. A few layouts people write with stand as examples. On a US
 * layout every rule says the same, so no chord recorded there moves. And the second names of a press: the sign it makes
 * with Shift — which a Mac hides while ⌘ is held, so there it is learned from the typing — and the sign of its place.
 */
import {
  chordKey,
  followLayout,
  keyMeant,
  LAYOUT_KEY,
  physicalCharacter,
  pressedKey,
  sameKey,
  saysLatin,
  SHIFT_KEY,
  signOfPlace,
  signWithShift,
} from './keys';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as KeysModule from './keys';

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
/** What a key pressed with ⌘ or Ctrl means on a layout with Latin letters or without them (null: not known yet). */
const plain = (k: { key: string; code: string }, latin: boolean | null = true): string =>
  keyMeant({ ...k, shift: false }, latin);

describe('the key a press means: examples', () => {
  it('a US layout: what is written on it, with Shift and Alt too, and no two keys alike', () => {
    for (const { key, code } of [...keysOf(US), ...keysOf(US_SHIFTED)])
      for (const shift of [false, true])
        for (const alt of [false, true]) {
          if (!shift && !alt && key !== physicalCharacter(code, false)) continue;
          // Whatever was typed before it: nothing, Latin letters, or those of the layout just left.
          for (const latin of [null, true, false])
            expect(keyMeant({ key, code, shift, alt }, latin)).toBe(physicalCharacter(code, false));
        }
    expect(new Set(keysOf(US).map(k => plain(k))).size).toBe(keysOf(US).length);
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
      expect([code, plain({ key, code }, false)]).toEqual([code, physicalCharacter(code, false)]);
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

/** Numbers that look random and are the same in every run. */
const randomOf = (seed: number) => {
  let state = seed;
  const next = (below: number): number => {
    state = (Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0;
    return ((state ^ (state >>> 13)) >>> 0) % below;
  };
  return { next, of: <T>(list: readonly T[]): T => list[next(list.length)]! };
};
type Random = ReturnType<typeof randomOf>;
const shuffled = <T>(list: readonly T[], random: Random): T[] => {
  const left = [...list];
  return list.map(() => left.splice(random.next(left.length), 1)[0]!);
};

const CODES = PLACES.flat();
const SIGNS = [...'!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~'];
/** Every letter a key can write by itself, of the first plane's scripts, by whether it is Latin (then no capital). */
const letters = (latin: boolean): string[] =>
  Array.from({ length: 0xd800 }, (_, i) => String.fromCharCode(i)).filter(
    c => (latin ? /[\p{Ll}\p{Lo}]/u : /[\p{Ll}\p{Lo}\p{Lu}]/u).test(c) && /\p{Script=Latin}/u.test(c) === latin,
  );
const OTHER_LETTERS = letters(false);
const LATIN_LETTERS = letters(true);

type MadeUp = Array<{ key: string; code: string }>;
/** Any letters of any scripts but the Latin one on most keys, any signs on the rest; the letters' keys have some of each. */
const withoutLatin = (random: Random): MadeUp =>
  CODES.map(code => ({ code, key: random.next(3) ? random.of(OTHER_LETTERS) : random.of(SIGNS) }));
/** a–z on any keys but the digits', signs and other Latin letters on the rest. */
const withLatin = (random: Random): MadeUp => {
  const digits = CODES.filter(c => c.startsWith('Digit')).map(code => ({ code, key: random.of([...SIGNS, code[5]!]) }));
  const rest = CODES.filter(c => !c.startsWith('Digit'));
  const written = [...'abcdefghijklmnopqrstuvwxyz', ...rest.slice(26).map(() => random.of([...SIGNS, 'ü', 'ø', 'ß']))];
  return [...digits, ...shuffled(written, random).map((key, i) => ({ code: rest[i]!, key }))];
};
const SEEDS = Array.from({ length: 300 }, (_, i) => i + 1);
const at = (code: string): string => physicalCharacter(code, false)!;

describe('any layout', () => {
  /** A page of its own that listens to what is typed; the module forgets what earlier tests typed. */
  let keys: typeof KeysModule;
  let page: Window & typeof globalThis;
  const typed = (key: string, code: string, init: KeyboardEventInit = {}): void =>
    void page.dispatchEvent(new KeyboardEvent('keydown', { key, code, ...init }));
  const meant = (k: { key: string; code: string }): string => keys.keyMeant({ ...k, shift: false });

  beforeEach(async () => {
    localStorage.clear();
    vi.resetModules();
    keys = await import('./keys');
    page = new EventTarget() as Window & typeof globalThis;
    keys.followLayout(page, false);
  });

  it('without Latin letters: every sign on every key is the key of the place', () => {
    for (const code of CODES)
      for (const key of [...SIGNS, 'ф', '¤', 'dead']) {
        expect([code, key, keyMeant({ key, code, shift: false }, false)]).toEqual([code, key, at(code)]);
        // Not known yet: the same.
        expect(keyMeant({ key, code, shift: false }, null)).toBe(at(code));
      }
  });

  it('with Latin letters: any letter or sign on any key but the digits’ is what is written', () => {
    for (const code of CODES)
      for (const key of [...SIGNS, ...'abcdefghijklmnopqrstuvwxyz'])
        expect([code, key, keyMeant({ key, code, shift: false }, true)]).toEqual([
          code,
          key,
          /^[a-z]$/.test(key) || !code.startsWith('Digit') ? key : at(code),
        ]);
  });

  it('300 made-up layouts of each kind, one after the other in one page: the last letter says which it is', () => {
    for (const seed of SEEDS) {
      const random = randomOf(seed);
      const other = withoutLatin(random);
      const latin = withLatin(random);
      const letterOf = (layout: MadeUp) =>
        random.of(layout.filter(k => k.code.startsWith('Key') && /\p{L}/u.test(k.key)));
      const one = letterOf(other);
      typed(one.key, one.code);
      for (const k of other) expect([seed, k, meant(k)]).toEqual([seed, k, at(k.code)]);
      // Switched: until a letter is typed the signs are still those of the layout before, the letters are at once right.
      for (const k of latin.filter(l => /^[a-z]$/.test(l.key))) expect(meant(k)).toBe(k.key);
      const two = letterOf(latin);
      typed(two.key, two.code);
      for (const k of latin)
        expect([seed, k, meant(k)]).toEqual([
          seed,
          k,
          /^[!-~]$/.test(k.key) && !k.code.startsWith('Digit') ? k.key : at(k.code),
        ]);
    }
  });

  it('no letter typed yet: a sign is the key of its place, a Latin letter itself', () => {
    expect(keys.layoutIsLatin()).toBeNull();
    for (const k of withLatin(randomOf(7))) expect(meant(k)).toBe(/^[a-z]$/.test(k.key) ? k.key : at(k.code));
  });

  it('every letter of every script says it, Latin or not', () => {
    expect(OTHER_LETTERS.length).toBeGreaterThan(30_000);
    const wrong = (list: readonly string[], latin: boolean): string[] =>
      list.filter(key => saysLatin(new KeyboardEvent('keydown', { key, code: 'KeyF' }), false) !== latin);
    expect([wrong(OTHER_LETTERS, false), wrong(LATIN_LETTERS, true)]).toEqual([[], []]);
  });

  it('what says nothing of the layout: no letter, not a letter’s place, not written by the key alone', () => {
    const says = (key: string, init: KeyboardEventInit = {}, code = 'KeyM', mac = false): boolean | null =>
      saysLatin(new KeyboardEvent('keydown', { key, code, ...init }), mac);
    for (const key of ['/', '1', 'Dead', 'Process', 'Unidentified', 'Enter', '']) expect(says(key)).toBeNull();
    // «à» on a digit and «ऽ» on a sign's key stand among letters of another script.
    expect(says('à', {}, 'Digit0')).toBeNull();
    expect(says('ऽ', {}, 'Backslash')).toBeNull();
    // Capitals are Latin on layouts that write no others: with Shift, with Caps Lock.
    expect(says('A', { shiftKey: true })).toBeNull();
    expect(says('A')).toBeNull();
    // Some scripts have their capitals on the keys themselves.
    expect(says('Ꭰ')).toBe(false);
    // Option's and AltGr's «µ» is no Greek; ⌘ makes a Mac write Latin letters.
    expect(says('µ', { altKey: true })).toBeNull();
    expect(says('µ', { modifierAltGraph: true })).toBeNull();
    expect(says('m', { metaKey: true })).toBeNull();
    expect(says('m', { isComposing: true })).toBeNull();
    // Ctrl leaves the layout's letter where it is the command modifier.
    expect([says('ь', { ctrlKey: true }), says('m', { ctrlKey: true })]).toEqual([false, true]);
    expect(says('m', { ctrlKey: true }, 'KeyM', true)).toBeNull();
  });

  it('a page that keeps it hears the other pages, and knows it when it opens again; one that does not stores nothing', async () => {
    typed('ф', 'KeyA');
    expect([keys.layoutIsLatin(), localStorage.length]).toEqual([false, 0]);
    // The extension's page, and a frame of it: a realm of its own with the same storage.
    const stop = keys.followLayout(window, false, true);
    vi.resetModules();
    const frame = await import('./keys');
    const inFrame = new EventTarget() as Window & typeof globalThis;
    Object.defineProperty(inFrame, 'localStorage', { value: localStorage });
    frame.followLayout(inFrame, false, true);
    expect(frame.layoutIsLatin()).toBeNull();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', code: 'KeyQ' }));
    expect([localStorage.getItem(LAYOUT_KEY), frame.layoutIsLatin()]).toEqual(['latin', true]);
    inFrame.dispatchEvent(new KeyboardEvent('keydown', { key: 'й', code: 'KeyQ' }));
    expect([localStorage.getItem(LAYOUT_KEY), keys.layoutIsLatin()]).toEqual(['other', false]);
    stop();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', code: 'KeyQ' }));
    expect(keys.layoutIsLatin()).toBe(false);
  });

  it('a storage that fails is no error: the page knows what it heard itself', () => {
    const closed = new EventTarget() as Window & typeof globalThis;
    Object.defineProperty(closed, 'localStorage', {
      get: () => {
        throw new Error('closed');
      },
    });
    keys.followLayout(closed, false, true);
    expect(keys.layoutIsLatin()).toBeNull();
    closed.dispatchEvent(new KeyboardEvent('keydown', { key: 'й', code: 'KeyQ' }));
    expect(keys.layoutIsLatin()).toBe(false);
    // Full: what is kept there is older than what was heard.
    const full = new EventTarget() as Window & typeof globalThis;
    Object.defineProperty(full, 'localStorage', {
      value: {
        getItem: () => 'other',
        setItem: () => {
          throw new Error('full');
        },
      },
    });
    keys.followLayout(full, false, true);
    full.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', code: 'KeyQ' }));
    expect(keys.layoutIsLatin()).toBe(true);
  });
});

describe('the key of a chord', () => {
  const pageOf = (): { type: (key: string) => void } => {
    const page = new EventTarget() as Window & typeof globalThis;
    followLayout(page, false);
    return { type: key => void page.dispatchEvent(new KeyboardEvent('keydown', { key, code: 'KeyA' })) };
  };
  const { type } = pageOf();
  const pressed = (key: string, code: string, shiftKey = false) => ({
    ...pressedKey({ key, code, shiftKey }, false),
    shift: shiftKey,
  });
  const usual = (code: string) => ({ key: at(code), code, shift: false });

  it('says what it means where what is written and the place do not', () => {
    type('a');
    expect(pressedKey({ key: 'k', code: 'KeyK', shiftKey: false }, false)).toEqual({ key: 'k', code: 'KeyK' });
    expect(pressedKey({ key: '!', code: 'Digit1', shiftKey: true }, false)).toEqual({ key: '!', code: 'Digit1' });
    expect(pressedKey({ key: 'Enter', code: 'Enter', shiftKey: false }, false)).toEqual({
      key: 'enter',
      code: 'Enter',
    });
    expect(pressedKey({ key: 's', shiftKey: false }, false)).toEqual({ key: 's' });
    expect(pressed('z', 'KeyY')).toMatchObject({ key: 'z', code: 'KeyY', means: 'z' });
    expect(pressed('-', 'Slash')).toMatchObject({ key: '-', code: 'Slash', means: '-' });
    expect(pressed('/', 'Digit7', true)).toMatchObject({ key: '/', code: 'Digit7', means: '7' });
    type('ф');
    expect(pressed('.', 'Slash')).toMatchObject({ key: '.', code: 'Slash', means: '/' });
    expect(pressed('л', 'KeyK')).toMatchObject({ key: 'л', code: 'KeyK', means: 'k' });
  });

  it('a default is met by its character on any layout with Latin letters, by its place on any other', () => {
    for (const seed of SEEDS) {
      const random = randomOf(seed);
      for (const [layout, letter] of [
        [withLatin(random), 'a'],
        [withoutLatin(random), 'ф'],
      ] as const) {
        type(letter);
        for (const k of layout)
          for (const code of CODES) {
            const met = sameKey(usual(code), pressed(k.key, k.code));
            if (met !== (keyMeant({ ...k, shift: false }) === at(code))) expect([seed, k, code, met]).toBeNull();
          }
      }
    }
  });

  it('one that does not say it, recorded by an earlier version, is its very key and no other', () => {
    for (const seed of SEEDS.slice(0, 60)) {
      const random = randomOf(seed);
      const before = withLatin(random).filter(k => k.key !== at(k.code));
      const after = random.next(2) ? withLatin(random) : withoutLatin(random);
      type(after.find(k => k.code.startsWith('Key') && /\p{L}/u.test(k.key))!.key);
      for (const old of before)
        for (const k of after)
          expect(sameKey({ ...old, shift: false }, pressed(k.key, k.code))).toBe(k.code === old.code);
    }
  });
});

/** The signs a US layout writes without Shift. */
const BARE = [..."`-=[]\\;',./"];

describe('the sign made with Shift, and the sign of the place', () => {
  let keys: typeof KeysModule;
  let page: Window & typeof globalThis;
  const type = (key: string, code: string, init: KeyboardEventInit = {}): void =>
    void page.dispatchEvent(new KeyboardEvent('keydown', { key, code, ...init }));
  const open = async (mac: boolean, keep = false): Promise<void> => {
    vi.resetModules();
    keys = await import('./keys');
    page = new EventTarget() as Window & typeof globalThis;
    Object.defineProperty(page, 'localStorage', { value: localStorage });
    keys.followLayout(page, mac, keep);
  };
  /** The chord of a press: Ctrl with it, or ⌘ on a Mac. */
  const chord = (key: string, code: string, shiftKey = false, mac = false) => ({
    ...keys.pressedKey({ key, code, shiftKey, metaKey: mac, altKey: false }, mac),
    shift: shiftKey,
  });
  beforeEach(async () => {
    localStorage.clear();
    await open(false);
  });

  it('a US layout has none, whatever was typed: no press gets a second name there', () => {
    for (const letter of ['', 'a', 'ф']) {
      if (letter) type(letter, 'KeyA');
      for (const [rows, shift] of [
        [US, false],
        [US_SHIFTED, true],
      ] as const)
        for (const { key, code } of keysOf(rows))
          expect([keys.signWithShift(chord(key, code, shift)), keys.signOfPlace(chord(key, code, shift))]).toEqual([
            null,
            null,
          ]);
    }
  });

  it('any bare sign Shift makes on any key is that sign, on a layout with Latin letters and on no other', () => {
    for (const [letter, latin] of [
      ['', false],
      ['a', true],
      ['ф', false],
    ] as const) {
      if (letter) type(letter, 'KeyA');
      for (const code of CODES)
        for (const key of [...SIGNS, 'ü', 'dead', '7']) {
          const bare = BARE.includes(key) && key !== at(code);
          expect([letter, code, key, keys.signWithShift(chord(key, code, true))]).toEqual([
            letter,
            code,
            key,
            latin && bare ? key : null,
          ]);
          // Alone, or with Alt, it is not Shift's.
          expect(keys.signWithShift(chord(key, code))).toBeNull();
          expect(keys.signWithShift({ ...chord(key, code, true), alt: true })).toBeNull();
        }
    }
  });

  it('the sign of the place: of a key that writes another sign alone, on a layout with Latin letters', () => {
    type('a', 'KeyA');
    for (const code of CODES)
      for (const key of [...SIGNS, 'q', 'ü', 'dead']) {
        const other = SIGNS.includes(key) && key !== at(code) && BARE.includes(at(code));
        expect([code, key, keys.signOfPlace(chord(key, code))]).toEqual([code, key, other ? at(code) : null]);
        expect(keys.signOfPlace(chord(key, code, true))).toBeNull();
        expect(keys.signOfPlace({ ...chord(key, code), alt: true })).toBeNull();
      }
    // Without Latin letters the chord is the one of the place already.
    type('ф', 'KeyA');
    for (const code of CODES) for (const key of SIGNS) expect(keys.signOfPlace(chord(key, code))).toBeNull();
  });

  it('AltGr is the sign’s own: on the digits’ row too the sign is what is written', () => {
    type('a', 'KeyA');
    const made = (key: string, code: string, mac = false) =>
      keys.pressedKey({ key, code, shiftKey: false, altKey: false, getModifierState: k => k === 'AltGraph' }, mac)
        .means;
    expect([made('\\', 'Digit8'), made('\\', 'Minus'), made('@', 'KeyQ')]).toEqual(['\\', '\\', '@']);
    // One that is no ASCII sign says nothing; and a Mac has no AltGr.
    expect(made('²', 'Digit2')).toBe('2');
    expect(made('\\', 'Digit8', true)).toBe('8');
  });

  describe('on a Mac, where ⌘ hides what Shift writes', () => {
    /** ⇧⌘ with a key: the browser says what the key writes alone. */
    const held = (key: string, code: string) => keys.signWithShift(chord(key, code, true, true));

    it('it is known once the sign was typed, on 300 made-up layouts one after the other', async () => {
      await open(true, true);
      for (const seed of SEEDS) {
        const random = randomOf(seed);
        const layout = withLatin(random).map(k => ({ ...k, withShift: random.of([...SIGNS, ...BARE, 'Ü']) }));
        type('a', 'KeyA');
        // The person writes with the new layout: whatever was known of the one before is gone or said anew.
        for (const k of layout) type(k.withShift, k.code, { shiftKey: true });
        for (const k of layout) type(k.withShift, k.code, { shiftKey: true });
        for (const k of layout) {
          const sign = BARE.includes(k.withShift) && k.withShift !== at(k.code) && !/^[a-z]$/.test(k.key);
          expect([seed, k, held(k.key, k.code)]).toEqual([seed, k, sign ? k.withShift : null]);
          // The chord itself is the same as before: the key of its place, or its letter.
          expect(keys.pressedKey({ key: k.key, code: k.code, shiftKey: true, metaKey: true }, true).means ?? '').toBe(
            /^[a-z]$/.test(k.key) ? (k.key === at(k.code) ? '' : k.key) : sign ? at(k.code) : '',
          );
        }
      }
    });

    it('before that a press has no second name, whatever the system says the key writes', async () => {
      await open(true);
      type('a', 'KeyA');
      for (const code of CODES) for (const key of [...SIGNS, '7', 'dead']) expect(held(key, code)).toBeNull();
    });

    it('only a key typed with Shift says it; another character there is another layout', async () => {
      await open(true, true);
      type('a', 'KeyA');
      for (const init of [{}, { metaKey: true }, { ctrlKey: true }, { altKey: true }, { isComposing: true }])
        type('/', 'Digit7', { ...init, shiftKey: Object.keys(init).length > 0 });
      expect([held('7', 'Digit7'), localStorage.getItem(SHIFT_KEY)]).toEqual([null, null]);
      type('/', 'Digit7', { shiftKey: true });
      type('=', 'Digit0', { shiftKey: true });
      type('Shift', 'ShiftLeft', { shiftKey: true });
      type('!', 'Digit1', { shiftKey: true });
      expect([held('7', 'Digit7'), held('0', 'Digit0'), localStorage.getItem(SHIFT_KEY)]).toEqual([
        '/',
        '=',
        'Digit7/ Digit0=',
      ]);
      // The page opened again, and a frame of it, know it.
      await open(true, true);
      expect(held('7', 'Digit7')).toBe('/');
      // A US layout now.
      type('&', 'Digit7', { shiftKey: true });
      expect([held('7', 'Digit7'), held('0', 'Digit0')]).toEqual([null, null]);
    });

    it('elsewhere nothing is learned or kept: the key says it', async () => {
      await open(false, true);
      type('/', 'Digit7', { shiftKey: true });
      expect(localStorage.getItem(SHIFT_KEY)).toBeNull();
      // Nor on a Mac's page that is not the extension's.
      await open(true);
      type('a', 'KeyA');
      type('/', 'Digit7', { shiftKey: true });
      expect([held('7', 'Digit7'), localStorage.getItem(SHIFT_KEY)]).toEqual(['/', null]);
    });
  });

  it('without the page’s typing: the functions of the module itself answer the same', () => {
    expect(signWithShift({ key: '!', code: 'Digit1', shift: true })).toBeNull();
    expect(signOfPlace({ key: '#', code: 'Backslash', means: '#', shift: false })).toBe('\\');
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
