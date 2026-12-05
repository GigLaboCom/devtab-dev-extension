/**
 * Every word of the Base64 Image tool: one area, `tool-base64-image`, its catalogues in ../locales/<code>.json — English,
 * the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown
 * in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the
 * context and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate. A refusal of the input or of a file comes as a reason (`inputErrorWords`,
 * `problemWords`), a mismatch of the declared type and the preview's limit as data (`noteWords`, `Dimensions`), sizes and
 * counts as numbers (`sizeWords`) — all worded here, in the host's language, and numbered by Intl. What the page says
 * after a step is kept as data (`Say`, `Note`) and worded when shown, so a change of the language rewords it. The names
 * of the formats (PNG, JPEG, Base64, Data URI, HTML <img>, CSS url()) stay as the standards write them. The catalogue's
 * `definition` and `history` groups are the words of the definition (title, summary, the history declaration) for a
 * host that lists the tool in another language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { formatNumber } from '@workspace/i18n/format';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import { MAX_PREVIEW_MEGAPIXELS, SHOWN_OUTPUT_CHARS } from '@workspace/tool-logic-base64-image';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { Message } from '@workspace/i18n/text';
import type { Dimensions, ImageType, InputError, InputReason } from '@workspace/tool-logic-base64-image';

const area = defineArea('tool-base64-image', en, code => import(`../locales/${code}.json`));

// A line, a column and a length of a line are small whole numbers that never take a separator.
export const WORDS = wordsOf(
  area,
  {
    preview: {
      of: (m: Message, name: string) => m({ name }),
      refused: (m: Message, width: number, height: number, megapixels: number) => m({ width, height, megapixels }),
    },
    messages: {
      fileTooLarge: (m: Message, bytes: number, size: string) => m({ bytes, size }),
      inputTooLarge: (m: Message, max: number) => m({ max }),
      shown: (m: Message, shown: number, total: number) => m({ shown, total }),
      declaredMismatch: (m: Message, declared: string, type: string) => m({ declared, type }),
      errorAt: (m: Message, line: number, column: number, message: string) =>
        m({ line: String(line), column: String(column), message }),
    },
    errors: {
      invalidCharacter: (m: Message, char: string) => m({ char }),
      unsupported: (m: Message, format: string) => m({ format }),
    },
    restore: {
      opened: (m: Message, label: string) => m({ label }),
    },
    size: {
      kib: (m: Message, value: string) => m({ value }),
      mib: (m: Message, value: string) => m({ value }),
    },
    entry: {
      linesOf: (m: Message, length: number) => m({ length: String(length) }),
    },
  },
  // A sample of what to type: never translated.
  { placeholder: 'data:image/png;base64,iVBORw0KGgo…' },
);

/** The tool's words in one language. */
export type Base64ImageText = ReturnType<typeof WORDS.in>;

/** The words and the language they are in: what a function that words something outside a component takes. */
export interface Speech {
  TEXT: Base64ImageText;
  code: LocaleCode;
}

/** What the page says after a step, as data (the words are chosen when it is shown, in the host's language). */
export type Say =
  { kind: 'restore'; reason: 'locked' | 'newer-schema' | 'failed' } | { kind: 'opened'; label: string | null };

/** Why a file was not taken, as data. */
export type Problem =
  { kind: 'file-too-large'; bytes: number } | { kind: 'unreadable' } | { kind: 'refused'; error: InputError };

/** A line under the image, as data: what the declared type says against the bytes, an SVG that carries scripts. */
export type Note = { kind: 'declared'; declared: string; type: ImageType } | { kind: 'active-svg' };

const number = (value: number, code: LocaleCode): string => formatNumber(value, undefined, code);
const decimals = (value: number, code: LocaleCode): string =>
  formatNumber(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 }, code);

/** «1,269,328 bytes (1.2 MiB)»: the exact size, then the unit for people from 1 KiB up (§8). */
export const sizeWords = ({ TEXT, code }: Speech, bytes: number): string => {
  const exact = TEXT.size.bytes(bytes);
  if (bytes < 1024) return exact;
  const kib = bytes / 1024;
  // The unit follows the rounded value: 1,048,575 bytes is 1.0 MiB, not 1024.0 KiB.
  const human =
    Number(kib.toFixed(1)) < 1024 ? TEXT.size.kib(decimals(kib, code)) : TEXT.size.mib(decimals(bytes / 1048576, code));
  return `${exact} (${human})`;
};

/** The size of the image's file, for a refusal: «12.3 MiB». */
export const mebibytes = ({ TEXT, code }: Speech, bytes: number): string =>
  TEXT.size.mib(decimals(bytes / 1048576, code));

/** Why the input was refused, in the host's language (the logic gives the reason as data). */
export const reasonWords = (TEXT: Base64ImageText, reason: InputReason): string => {
  const e = TEXT.errors;
  switch (reason.code) {
    case 'invalid-character':
      return e.invalidCharacter(reason.char);
    case 'misplaced-padding':
      return e.misplacedPadding;
    case 'one-too-many':
      return e.oneTooMany;
    case 'no-comma':
      return e.noComma;
    case 'no-src':
      return e.noSrc;
    case 'address':
      return e.address;
    case 'not-an-image':
      return e.notAnImage;
    case 'unsupported':
      return e.unsupported(reason.format);
  }
};

/** The line under Decode's field for a refused text: its place, then why; an error without a reason keeps its message. */
export const inputErrorWords = (TEXT: Base64ImageText, error: InputError): string => {
  const why = error.reason ? reasonWords(TEXT, error.reason) : error.message;
  return error.line !== undefined && error.column !== undefined
    ? TEXT.messages.errorAt(error.line, error.column, why)
    : why;
};

/** Why an image was not taken in Encode, in the host's language. */
export const problemWords = (speech: Speech, problem: Problem): string => {
  switch (problem.kind) {
    case 'file-too-large':
      return speech.TEXT.messages.fileTooLarge(problem.bytes, mebibytes(speech, problem.bytes));
    case 'unreadable':
      return speech.TEXT.messages.unreadable;
    case 'refused':
      return inputErrorWords(speech.TEXT, problem.error);
  }
};

/** A line under the image, in the host's language. */
export const noteWords = (TEXT: Base64ImageText, note: Note): string =>
  note.kind === 'declared' ? TEXT.messages.declaredMismatch(note.declared, note.type.name) : TEXT.messages.activeSvg;

/** What the page says after a step, in the host's language. */
export const sayWords = (TEXT: Base64ImageText, say: Say): string => {
  if (say.kind === 'opened') return TEXT.restore.opened(say.label ?? TEXT.restore.anEntry);
  return say.reason === 'locked'
    ? TEXT.restore.locked
    : say.reason === 'newer-schema'
      ? TEXT.restore.newer
      : TEXT.restore.failed;
};

/** The note under a long output (§6): the first characters, and that Copy takes all. */
export const truncatedWords = (TEXT: Base64ImageText, length: number): string =>
  TEXT.messages.shown(SHOWN_OUTPUT_CHARS, length);

/** Why a preview is refused (the image claims too many pixels), in the host's language. */
export const refusalWords = ({ TEXT }: Speech, size: Dimensions): string =>
  TEXT.preview.refused(size.width, size.height, MAX_PREVIEW_MEGAPIXELS);

/** The width and the height as «1,200 × 800» in the host's language. */
export const dimensionsWords = ({ code }: Speech, size: Dimensions): string =>
  `${number(size.width, code)} × ${number(size.height, code)}`;
