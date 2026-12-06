/**
 * Every word of the Hex and Text tool: one area, `tool-hex-ascii`, its catalogues in ../locales/<code>.json — English,
 * the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown
 * in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context
 * and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a text refused comes with a reason (`reasonWords`); the notes under the result are
 * worded here from the counts the logic gives. The names of the encodings, the samples of the formats (`48 65 6c`,
 * `\x48`), Hex and the code points (U+FFFD) stay as the standards write them. The catalogue's `definition` and
 * `history` groups are the words of the definition (title, summary, the history declaration) for a host that lists the
 * tool in another language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { Message } from '@workspace/i18n/text';
import type { HexReason, OutputFormat, TextEncodingId } from '@workspace/tool-logic-hex-ascii';

const area = defineArea('tool-hex-ascii', en, code => import(`../locales/${code}.json`));

export const WORDS = wordsOf(area, {
  errors: {
    placed: (m: Message, line: number, column: number, message: string) =>
      m({ line: String(line), column: String(column), message }),
    notHexDigit: (m: Message, char: string) => m({ char }),
    textTooLarge: (m: Message, max: number) => m({ max }),
    hexTooLarge: (m: Message, max: number) => m({ max }),
    hexOdd: (m: Message, chunk: string) => m({ chunk }),
    notInLatin1: (m: Message, char: string) => m({ char }),
  },
  notes: {
    invalidUtf8: (m: Message, at: number) => m({ at }),
    invalidUtf16: (m: Message, at: number) => m({ at }),
  },
  restore: { opened: (m: Message, label: string) => m({ label }) },
  entry: {
    perLine: (m: Message, count: number) => m({ count: String(count) }),
    errorAt: (m: Message, line: number, column: number) => m({ line: String(line), column: String(column) }),
    notValid: (m: Message, encoding: string, at: number) => m({ encoding, at }),
  },
});

/** The tool's words in one language. */
export type HexAsciiText = ReturnType<typeof WORDS.in>;

/** Why a text was refused, in the tool's language (the logic gives the reason as data). */
export const reasonWords = (TEXT: HexAsciiText, reason: HexReason): string => {
  const e = TEXT.errors;
  switch (reason.code) {
    case 'not-hex-digit':
      return e.notHexDigit(reason.char);
    case 'hex-odd':
      return e.hexOdd(reason.chunk);
    case 'escape-empty':
      return e.escapeEmpty;
    case 'prefix-empty':
      return e.prefixEmpty;
    case 'dump':
      return e.dump;
    case 'not-in-latin1':
      return e.notInLatin1(reason.char);
  }
};

/** A refusal with its place: "Line 1, column 5: …". */
export const placedWords = (TEXT: HexAsciiText, error: { reason: HexReason; line: number; column: number }): string =>
  TEXT.errors.placed(error.line, error.column, reasonWords(TEXT, error.reason));

/** Where the bytes stop being valid text in the chosen encoding (§6). */
export const invalidWords = (TEXT: HexAsciiText, encoding: TextEncodingId, firstInvalidByte: number): string =>
  encoding === 'utf-8' ? TEXT.notes.invalidUtf8(firstInvalidByte) : TEXT.notes.invalidUtf16(firstInvalidByte);

/** How many control characters the text has (§5): C1 has no Control Pictures, so the note says those stay invisible. */
export const controlsWords = (TEXT: HexAsciiText, count: number, c1Count: number): string =>
  c1Count === 0
    ? TEXT.notes.controls(count)
    : c1Count === count
      ? TEXT.notes.controlsC1(count)
      : TEXT.notes.controlsMixed(count);

/** The sample beside a format's name in the Format select: bytes written as the format writes them. */
const SAMPLES: Readonly<Record<Exclude<OutputFormat, 'dump'>, string>> = {
  plain: '48656c',
  spaced: '48 65 6c',
  colons: '48:65:6c',
  commas: '48, 65, 6c',
  c: '0x48, 0x65',
  escaped: '\\x48\\x65',
};

/** A format's name: "Plain", "C array". */
export const formatName = (TEXT: HexAsciiText, format: OutputFormat): string => TEXT.formats[format];

/** The Format select's label: "Plain — 48656c". */
export const formatLabel = (TEXT: HexAsciiText, format: OutputFormat): string =>
  `${TEXT.formats[format]} — ${format === 'dump' ? TEXT.formats.dumpWhat : SAMPLES[format]}`;
