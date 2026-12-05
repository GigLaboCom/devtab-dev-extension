/**
 * The US layout's characters of the physical keys: what Ctrl and Alt as Meta send whatever the layout (Ctrl+С on a
 * Russian layout is Ctrl+C), and what a key after the prefix is matched by when its typed character names nothing
 * (a Russian layout's «с» is `c`).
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
