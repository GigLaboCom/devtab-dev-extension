/**
 * Every word of the String Escape tool: one area, `tool-backslash-escape`, its catalogues in ../locales/<code>.json —
 * English, the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is
 * shown in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the
 * context and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: an unescape refused comes with a reason (`reasonWords`), the notes under the result as
 * data (`noteWords`), both worded when shown. The dialects' names (JSON, JavaScript, Python, C / C++) are the languages'
 * own and stay as they are. The catalogue's `definition` and `history` groups are the words of the definition (title,
 * summary, the history declaration) for a host that lists the tool in another language; the definition itself stays
 * English data.
 */
import en from '../locales/en.json';
import { formatList } from '@workspace/i18n/format';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import { DIALECT_NAMES, MAX_INPUT } from '@workspace/tool-logic-backslash-escape';
import type { Note, Problem } from './outcome';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { Message } from '@workspace/i18n/text';
import type { UnescapeReason } from '@workspace/tool-logic-backslash-escape';

const area = defineArea('tool-backslash-escape', en, code => import(`../locales/${code}.json`));

// A line and a column are small whole numbers that never take a separator.
export const WORDS = wordsOf(area, {
  messages: {
    tooLarge: (m: Message, max: number) => m({ max }),
    unfinished: (m: Message, message: string) => m({ message }),
    errorAt: (m: Message, line: number, column: number, message: string) =>
      m({ line: String(line), column: String(column), message }),
    kept: (m: Message, kept: string) => m({ kept }),
    keptMore: (m: Message, kept: string, count: number) => m({ kept, count }),
    surrogate: (m: Message, count: number, code: string) => m({ count, code }),
  },
  errors: {
    unknownEscape: (m: Message, char: string, dialect: string) => m({ char, dialect }),
    unknownEscapeHint: (m: Message, char: string, dialect: string, others: string) => m({ char, dialect, others }),
    notUcn: (m: Message, escape: string) => m({ escape }),
    expectedQuotes: (m: Message, quotes: string) => m({ quotes }),
  },
  restore: {
    opened: (m: Message, label: string) => m({ label }),
  },
  entry: {
    errorAt: (m: Message, line: number, column: number) => m({ line: String(line), column: String(column) }),
  },
});

/** The tool's words in one language. */
export type BackslashEscapeText = ReturnType<typeof WORDS.in>;

/** Why an unescape was refused, in the tool's language (the logic gives the reason as data). */
export const reasonWords = (TEXT: BackslashEscapeText, code: LocaleCode, reason: UnescapeReason): string => {
  const e = TEXT.errors;
  switch (reason.code) {
    case 'lone-backslash':
      return e.loneBackslash;
    case 'u4':
      return e.u4;
    case 'x2':
      return e.x2;
    case 'x-any':
      return e.xAny;
    case 'x-byte':
      return e.xByte;
    case 'octal-byte':
      return e.octalByte;
    case 'octal-js':
      return e.octalJs;
    case 'braces':
      return e.braces;
    case 'above':
      return e.above;
    case 'u8':
      return e.u8;
    case 'named':
      return e.named;
    case 'json-line-break':
      return e.jsonLineBreak;
    case 'unknown-escape':
      return reason.others.length
        ? e.unknownEscapeHint(
            reason.char,
            DIALECT_NAMES[reason.dialect],
            reason.others.map(d => DIALECT_NAMES[d]).join(', '),
          )
        : e.unknownEscape(reason.char, DIALECT_NAMES[reason.dialect]);
    case 'not-ucn':
      return e.notUcn(reason.escape);
    case 'expected-quotes':
      return e.expectedQuotes(formatList(reason.quotes, { type: 'disjunction' }, code));
  }
};

const codePoint = (unit: number): string => `U+${unit.toString(16).toUpperCase().padStart(4, '0')}`;

/** A line under the result, in the tool's language (§8): up to five kept escapes, then «and N more». */
export const noteWords = (TEXT: BackslashEscapeText, note: Note): string => {
  const m = TEXT.messages;
  switch (note.kind) {
    case 'kept': {
      const more = note.kept.length - 5;
      const kept = note.kept.slice(0, 5).join(', ');
      return more > 0 ? m.keptMore(kept, more) : m.kept(kept);
    }
    case 'surrogates':
      return m.surrogate(note.count, codePoint(note.first));
    case 'invalid-utf8':
      return m.invalidUtf8;
  }
};

/** What stops the result, in the tool's language, with its place. */
export const problemWords = (TEXT: BackslashEscapeText, code: LocaleCode, problem: Problem): string => {
  switch (problem.kind) {
    case 'too-large':
      return TEXT.messages.tooLarge(MAX_INPUT);
    case 'unfinished':
      return TEXT.messages.unfinished(problem.message);
    case 'refused':
      return TEXT.messages.errorAt(problem.line, problem.column, reasonWords(TEXT, code, problem.reason));
  }
};
