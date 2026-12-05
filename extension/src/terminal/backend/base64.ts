/**
 * Base64 of the terminal's bytes (RFC 4648, the standard alphabet, with `=`): what `terminal.input` sends and what an
 * `output` part of `terminal.attach` carries. Our own, without a dependency: Chrome 116 has no `Uint8Array.fromBase64`,
 * and `btoa` / `atob` work on strings of code units, one more copy of every frame. Both directions are one pass over a
 * table.
 */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const PAD = 61; // '='

/** Each character code of the alphabet → its six bits; 255 for every other code. */
const VALUES = (() => {
  const values = new Uint8Array(128).fill(255);
  for (let i = 0; i < ALPHABET.length; i++) values[ALPHABET.charCodeAt(i)] = i;
  return values;
})();

/** How many characters of text are made in one piece before they are joined (keeps each piece a short string). */
const PIECE = 8_192;

export const toBase64 = (bytes: Uint8Array): string => {
  const pieces: string[] = [];
  let piece = '';
  const whole = bytes.length - (bytes.length % 3);
  for (let i = 0; i < whole; i += 3) {
    const n = (bytes[i]! << 16) | (bytes[i + 1]! << 8) | bytes[i + 2]!;
    piece += ALPHABET[n >> 18]! + ALPHABET[(n >> 12) & 63]! + ALPHABET[(n >> 6) & 63]! + ALPHABET[n & 63]!;
    if (piece.length >= PIECE) {
      pieces.push(piece);
      piece = '';
    }
  }
  const rest = bytes.length - whole;
  if (rest === 1) {
    const n = bytes[whole]! << 16;
    piece += `${ALPHABET[n >> 18]!}${ALPHABET[(n >> 12) & 63]!}==`;
  } else if (rest === 2) {
    const n = (bytes[whole]! << 16) | (bytes[whole + 1]! << 8);
    piece += `${ALPHABET[n >> 18]!}${ALPHABET[(n >> 12) & 63]!}${ALPHABET[(n >> 6) & 63]!}=`;
  }
  pieces.push(piece);
  return pieces.join('');
};

/** The bytes of base64 text; a `RangeError` for text that is not base64 (a wrong character, length or padding). */
export const fromBase64 = (text: string): Uint8Array => {
  if (text.length % 4 !== 0) throw new RangeError('base64 text has a length that is not a multiple of 4');
  const padding =
    text.length === 0
      ? 0
      : text.charCodeAt(text.length - 1) !== PAD
        ? 0
        : text.charCodeAt(text.length - 2) === PAD
          ? 2
          : 1;
  const bytes = new Uint8Array((text.length / 4) * 3 - padding);
  const sextet = (at: number): number => {
    const code = text.charCodeAt(at);
    const value = code < 128 ? VALUES[code]! : 255;
    if (value === 255) throw new RangeError(`base64 text has a character outside the alphabet at ${at}`);
    return value;
  };
  const whole = padding === 0 ? text.length : text.length - 4;
  let out = 0;
  for (let i = 0; i < whole; i += 4) {
    const n = (sextet(i) << 18) | (sextet(i + 1) << 12) | (sextet(i + 2) << 6) | sextet(i + 3);
    bytes[out++] = n >> 16;
    bytes[out++] = (n >> 8) & 255;
    bytes[out++] = n & 255;
  }
  if (padding > 0) {
    const n = (sextet(whole) << 18) | (sextet(whole + 1) << 12) | (padding === 1 ? sextet(whole + 2) << 6 : 0);
    bytes[out++] = n >> 16;
    if (padding === 1) bytes[out++] = (n >> 8) & 255;
  }
  return bytes;
};
