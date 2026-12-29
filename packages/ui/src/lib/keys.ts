/**
 * Which key a press with ⌘, Ctrl or Alt means, on any keyboard layout — one rule for the shortcuts, the terminal, the
 * editor and the names a shortcut is shown by, with no layout and no language named in it:
 *
 *   1. a Latin letter or a digit is the key that writes it, wherever it stands (a German Z, a Dvorak C);
 *   2. an ASCII sign is what is written when the layout has Latin letters (a German «-» is no slash);
 *   3. anything else is what a US layout has in that place (`KeyboardEvent.code`): «р» is H, and so is a sign of a
 *      layout without Latin letters, which may write one where a US layout has a letter or another sign (there Ctrl+W
 *      can come as «'», Ctrl+/ as «.»).
 *
 * Whether the layout has Latin letters is learned from the person's own typing: the last letter pressed says it
 * (`followLayout`). Until one was pressed a sign is the key of its place. A sign typed with Shift or Alt is always of
 * its place (what is written on the key alone is not known then), and so is one on the digits' row (a French «&» is
 * the 1 key) unless AltGr made it. On a US layout every rule names the same key. Only for chords: what a person types is
 * never read through this.
 *
 * On a layout with Latin letters a press may have two names more, for a chord that has no key there: the sign it makes
 * with Shift, Shift being the sign's and not the chord's (`signWithShift`), and, where a key writes one sign in the place
 * of another, that other one (`signOfPlace`). Who asks for them, and when, is the extension's (src/shared/keys.ts).
 *
 * No React and nothing else here: the start page reads it too (its first load has a budget).
 */

/** What a US layout puts on the keys that are neither letters nor digits: unshifted, shifted. */
const PUNCTUATION: Readonly<Record<string, string>> = {
  Backquote: '`~',
  Minus: '-_',
  Equal: '=+',
  BracketLeft: '[{',
  BracketRight: ']}',
  Backslash: '\\|',
  Semicolon: ';:',
  Quote: '\'"',
  Comma: ',<',
  Period: '.>',
  Slash: '/?',
  Space: '  ',
};
const DIGITS_SHIFTED = ')!@#$%^&*(';

/** The character the physical key has on a US layout, or null (not a letter, digit or punctuation key). */
export const physicalCharacter = (code: string, shift: boolean): string | null => {
  if (/^Key[A-Z]$/.test(code)) return shift ? code[3]! : code[3]!.toLowerCase();
  if (/^Digit[0-9]$/.test(code)) return shift ? DIGITS_SHIFTED[Number(code[5])]! : code[5]!;
  const pair = PUNCTUATION[code];
  return pair ? pair[shift ? 1 : 0]! : null;
};

/** An ASCII sign. */
const A_SIGN = /^[!-/:-@[-`{-~]$/;
/** A sign a US layout writes without Shift: one that a default may be written with. */
const A_BARE_SIGN = /^[-`=[\]\\;',./]$/;

/** Where a page of the extension keeps what the last letter said (localStorage: `latin` or `other`). */
export const LAYOUT_KEY = 'keyboard-letters';
/** And, on a Mac, the bare signs that Shift was seen to write: each with its place, `Digit7/ Digit0=`. */
export const SHIFT_KEY = 'keyboard-shift';

type LayoutStore = Pick<Window, 'localStorage'>;
let lastSaid: boolean | null = null;
let shiftSaid = '';
let kept: LayoutStore | null = null;

const recall = (name: string): string | null => {
  try {
    return kept?.localStorage.getItem(name) ?? null;
  } catch {
    // no storage: what this page heard itself
    return null;
  }
};
const keepSaid = (name: string, value: string): void => {
  try {
    kept?.localStorage.setItem(name, value);
  } catch {
    // what is kept is no longer the last word
    kept = null;
  }
};

/**
 * Whether the person's layout writes Latin letters; null while no letter has said it. Read anew each time: a letter
 * typed in a frame of the page (the editor, the terminal) or in another tab says it for them all.
 */
export const layoutIsLatin = (): boolean | null => {
  const said = recall(LAYOUT_KEY);
  if (said) lastSaid = said === 'latin';
  return lastSaid;
};

/** The bare sign that Shift was last seen to write in this place, if it was one. */
const shiftWrites = (code: string): string | undefined => {
  shiftSaid = recall(SHIFT_KEY) ?? shiftSaid;
  return shiftSaid
    .split(' ')
    .find(said => said.slice(0, -1) === code)
    ?.slice(-1);
};

/**
 * Hears a key typed with Shift, on a Mac: with ⌘ held the system leaves Shift out of the character (⇧⌘7 comes as «7» on
 * a layout with «/» there), so the sign is known only from when it was typed. Another character where a sign was known is
 * another layout, of which nothing is known yet.
 */
const hearShift = (event: KeyboardEvent): void => {
  const place = physicalCharacter(event.code, false);
  if (!event.shiftKey || event.metaKey || event.ctrlKey || event.altKey || event.isComposing || !place) return;
  const known = shiftWrites(event.code);
  const sign = A_BARE_SIGN.test(event.key) && event.key !== place ? event.key : undefined;
  if (sign === known) return;
  shiftSaid = [known ? '' : shiftSaid, sign ? event.code + sign : ''].filter(Boolean).join(' ');
  keepSaid(SHIFT_KEY, shiftSaid);
};

const LATIN = /\p{Script=Latin}/u;
/** One letter, and no Latin capital. */
const A_LETTER = /^(?:[\p{Ll}\p{Lo}]|(?!\p{Script=Latin})\p{Lu})$/u;

/**
 * What a press says of its layout: Latin letters or not; null, nothing. A letter says it when it stands in a letter's
 * place (the digits' row and the signs' keys of some layouts write a letter of another script) and is written by the
 * key alone. With ⌘ a Mac writes Latin letters on every layout, and with ⌃ on some; with Shift or Caps Lock many
 * layouts do (hence no Latin capital here); Option and AltGr write letters of no kind («µ» on a German key).
 */
export const saysLatin = (
  event: Pick<KeyboardEvent, 'key' | 'code' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'isComposing'> &
    Partial<Pick<KeyboardEvent, 'getModifierState'>>,
  mac: boolean,
): boolean | null =>
  /^Key[A-Z]$/.test(event.code) &&
  A_LETTER.test(event.key) &&
  !(event.metaKey || event.altKey || event.shiftKey || (mac && event.ctrlKey) || event.isComposing) &&
  !event.getModifierState?.('AltGraph')
    ? LATIN.test(event.key)
    : null;

/**
 * Listens to the letters pressed in `win`, for `layoutIsLatin`, and on a Mac to the signs Shift writes. `keep`: what they
 * say is remembered in the page's localStorage, so that it is unknown once per install and not on every page; without it
 * — on a page that is not the extension's — only while the page is open.
 */
export const followLayout = (
  win: Pick<Window, 'addEventListener' | 'removeEventListener'> & LayoutStore,
  mac: boolean,
  keep = false,
): (() => void) => {
  if (keep) kept = win;
  const onKey = (event: KeyboardEvent): void => {
    if (mac) hearShift(event);
    const latin = saysLatin(event, mac);
    if (latin === null || latin === layoutIsLatin()) return;
    lastSaid = latin;
    keepSaid(LAYOUT_KEY, latin ? 'latin' : 'other');
  };
  win.addEventListener('keydown', onKey, true);
  return () => win.removeEventListener('keydown', onKey, true);
};

export interface PressedKey {
  /** `KeyboardEvent.key`, lower case (`chordKey`). */
  key: string;
  /** `KeyboardEvent.code`. */
  code?: string;
  shift: boolean;
  alt?: boolean;
  /** AltGr is held, as a browser says it: then `key` is what it made of the key. */
  altGraph?: boolean;
}

/** The key a press means, or null when only its place is known: a key with no character, a sign of an unknown layout. */
const decided = ({ key, code = '', shift, alt, altGraph }: PressedKey, latin?: boolean | null): string | null => {
  if (/^[a-z]$/.test(key)) return key;
  const place = physicalCharacter(code, false);
  // The keys only some keyboards have (`IntlBackslash`, `IntlRo`) write signs too, and no US layout has them.
  if (place === null && !code.startsWith('Intl')) return code ? null : key;
  if (place !== null && /^[0-9]$/.test(key)) return key;
  if (shift || alt || !/^[!-~]$/.test(key) || key === place) return place;
  if (/^[0-9]$/.test(place ?? '') && !altGraph) return place;
  const isLatin = latin === undefined ? layoutIsLatin() : latin;
  return isLatin ? key : isLatin === null ? null : place;
};

/**
 * The key a press means: a character of the US layout, or a sign it has only with Shift («+» on a German key); for a
 * key that writes no character (an arrow, F5) and for the numeric pad's, its `code`. `latin`: whether the layout has
 * Latin letters (null: not known), instead of what the last letter said.
 */
export const keyMeant = (press: PressedKey, latin?: boolean | null): string =>
  decided(press, latin) ?? physicalCharacter(press.code ?? '', false) ?? (press.code || press.key);

/**
 * `KeyboardEvent.key` as a chord is compared by it, lower case. With ⌥ on a Mac the character is Option's own — «†» on
 * T, and «z» on the S key of a Russian layout — and says nothing of the key, so there it is the place's. With ⇧⌘ there it
 * is what the key writes without Shift, or neither: so the sign Shift was seen to write, else the place's too.
 */
export const chordKey = (
  event: { key: string; code?: string; altKey?: boolean; metaKey?: boolean; shiftKey?: boolean },
  mac: boolean,
): string => {
  const key = event.key.toLowerCase();
  const place = mac ? physicalCharacter(event.code ?? '', false) : null;
  if (!place) return key;
  if (event.altKey) return place;
  if (!event.metaKey || !event.shiftKey || /^[a-z]$/.test(key)) return key;
  return shiftWrites(event.code!) ?? (/^[0-9]$/.test(key) ? key : place);
};

/** The key of a chord, as it is compared and stored. */
export interface ChordKey {
  /** What the layout wrote, lower case (`chordKey`). */
  key: string;
  /** The physical key. */
  code?: string;
  /**
   * The key it meant on the layout it was pressed on (`keyMeant`), so that comparing chords needs no layout. Absent
   * where `key` and `code` say it themselves (a US layout's pair: every default), and where it is not known.
   */
  means?: string;
}

const isUsPair = (key: string, code: string, shift: boolean): boolean =>
  key === physicalCharacter(code, false) || key === physicalCharacter(code, shift);

/** The key of a chord made from a press. */
export const pressedKey = (
  event: Pick<KeyboardEvent, 'key' | 'shiftKey'> &
    Partial<Pick<KeyboardEvent, 'code' | 'altKey' | 'metaKey' | 'getModifierState'>> & { altGraph?: boolean },
  mac: boolean,
): ChordKey => {
  const key = chordKey(event, mac);
  const code = event.code;
  if (!code) return { key };
  // A Mac has no AltGr, though a browser may call ⌥ so.
  const altGraph = !mac && (event.altGraph ?? event.getModifierState?.('AltGraph'));
  const means = isUsPair(key, code, event.shiftKey)
    ? null
    : decided({ key, code, shift: event.shiftKey, alt: event.altKey, altGraph });
  return { key, code, ...(means !== null && { means }) };
};

type Modified = ChordKey & { shift: boolean; alt?: boolean };

/**
 * The bare sign Shift made of the pressed key («/» of a German ⇧7), or null: none is a US layout's, and on a layout
 * without Latin letters every sign has the key of its place already.
 */
export const signWithShift = ({ key, code = '', shift, alt }: Modified): string | null =>
  shift && !alt && A_BARE_SIGN.test(key) && key !== physicalCharacter(code, false) && layoutIsLatin() ? key : null;

/** The bare sign a US layout has in the place of a key that writes another one alone («\» for a German «#»), or null. */
export const signOfPlace = ({ code = '', means = '', shift, alt }: Modified): string | null => {
  const place = physicalCharacter(code, false) ?? '';
  return !shift && !alt && A_SIGN.test(means) && A_BARE_SIGN.test(place) && means !== place ? place : null;
};

/**
 * Whether two chords name one key. Each says which key it means, except one with another character than a US layout has
 * in its place and no word of what it meant: recorded by a version that kept none, or before any letter was pressed.
 * That one is the very key it was pressed on, under any layout.
 */
export const sameKey = (a: ChordKey & { shift: boolean }, b: ChordKey & { shift: boolean }): boolean => {
  const [x, y] = [a, b].map(({ key, code, means, shift }) =>
    means || !code ? means || key : isUsPair(key, code, shift) ? physicalCharacter(code, false) : null,
  );
  return x !== null && y !== null ? x === y : a.code && b.code ? a.code === b.code : a.key === b.key;
};
