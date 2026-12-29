/**
 * Which key a press with ⌘, Ctrl or Alt means, on any keyboard layout — one rule for the shortcuts, the terminal, the
 * editor and the names a shortcut is shown by:
 *
 *   1. the layout writes a Latin letter, a digit or an ASCII sign on the key: the key is that character (a German Z, a
 *      Dvorak C, whatever their places);
 *   2. it writes something else («р», «ψ», «ü»), or a sign that does not say what the key is: the key is what a US
 *      layout has in that place (`KeyboardEvent.code`; «р» is H).
 *
 * A sign does not say what the key is when it was typed with Shift or Alt (what is written on the key alone is not
 * known then), on the digits' row (a French «&» is the 1 key), and where a layout without Latin letters writes it
 * (`SIGNS_OF_OTHER_SCRIPTS`). On a US layout both rules name the same key. Only for chords: what a person types is
 * never read through this.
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

/**
 * The signs layouts without Latin letters write on other keys: Ctrl+/ on a Russian layout writes «.», Ctrl+W on a
 * Hebrew one «'», and both mean the key of the place. (Read from the layouts macOS ships: Russian, Ukrainian, Hebrew,
 * Greek, Bulgarian, Bangla.) A Latin layout with the same sign there goes by the place as well.
 */
const SIGNS_OF_OTHER_SCRIPTS: Readonly<Record<string, string>> = {
  KeyQ: '/;,',
  KeyW: "'",
  Backquote: "];'",
  Equal: '.',
  BracketLeft: ']',
  BracketRight: '[;',
  Backslash: '(/',
  Quote: ',',
  Slash: '.',
};

export interface PressedKey {
  /** `KeyboardEvent.key`, lower case (`chordKey`). */
  key: string;
  /** `KeyboardEvent.code`. */
  code?: string;
  shift: boolean;
  alt?: boolean;
}

/**
 * The key a chord means: a character of the US layout, or a sign it has only with Shift («+» on a German key); for a
 * key that writes no character (an arrow, F5) and for the numeric pad's, its `code`.
 */
export const keyMeant = ({ key, code = '', shift, alt }: PressedKey): string => {
  if (/^[a-z]$/.test(key)) return key;
  const place = physicalCharacter(code, false);
  if (place !== null && /^[0-9]$/.test(key)) return key;
  const says = place
    ? !/[0-9]/.test(place) && !SIGNS_OF_OTHER_SCRIPTS[code]?.includes(key)
    : // The keys only some keyboards have (`IntlBackslash`, `IntlRo`), and a press that names no place.
      !code || code.startsWith('Intl');
  if (says && !shift && !alt && /^[!-~]$/.test(key)) return key;
  return place ?? (code || key);
};

/**
 * `KeyboardEvent.key` as a chord is compared by it, lower case. With ⌥ on a Mac the character is Option's own — «†» on T, and
 * «z» on the S key of a Russian layout — and says nothing of the key, so there it is the place's.
 */
export const chordKey = (event: { key: string; code?: string; altKey?: boolean }, mac: boolean): string =>
  (mac && event.altKey && physicalCharacter(event.code ?? '', false)) || event.key.toLowerCase();
