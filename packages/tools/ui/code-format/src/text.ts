/**
 * Every word of the Code Formatter: one area, `tool-code-format`, its catalogues in ../locales/<code>.json — English,
 * the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown
 * in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the
 * context and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate. What the page says of a state (a language not found, an input too large, a formatter
 * loading) is chosen here from the state; a failure of the logic's own (code nested too deeply, a result too large, a
 * file that is not UTF-8) comes with a reason (`errorWords`); the sizes of the limits are numbers worded by Intl in the
 * host's language. What the page says after a step is kept as data (`Say`) and worded when shown. The text of a
 * parser's own error (Prettier, the XML reader) stays in the language of its source. The names of the languages
 * (JavaScript, TypeScript, CSS, …) and of the option values that are the formatter's own words (ES5, CSS) stay as they
 * are. The catalogue's `definition` and `history` groups are the words of the definition (title, summary, the history
 * declaration) for a host that lists the tool in another language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { formatNumber } from '@workspace/i18n/format';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import { LANGUAGE_LABELS, MAX_INPUT, TIME_LIMIT_MS } from '@workspace/tool-logic-code-format';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { Message } from '@workspace/i18n/text';
import type { CodeLanguage, FormatError } from '@workspace/tool-logic-code-format';

const area = defineArea('tool-code-format', en, code => import(`../locales/${code}.json`));

// A line and a column are small whole numbers that never take a separator.
export const WORDS = wordsOf(area, {
  options: {
    autoOf: (m: Message, language: string) => m({ language }),
  },
  status: {
    tooLarge: (m: Message, size: string, language: string) => m({ size, language }),
    loading: (m: Message, language: string) => m({ language }),
    timedOut: (m: Message, seconds: number) => m({ seconds: String(seconds) }),
    stopped: (m: Message, reason: string) => m({ reason }),
    errorAt: (m: Message, line: number, column: number, message: string) =>
      m({ line: String(line), column: String(column), message }),
    summary: (m: Message, size: string, lines: number) => m({ size, count: lines }),
  },
  restore: {
    opened: (m: Message, label: string) => m({ label }),
  },
  size: {
    kb: (m: Message, value: string) => m({ value }),
    mb: (m: Message, value: string) => m({ value }),
  },
  entry: {
    autoOf: (m: Message, language: string) => m({ language }),
    errorAt: (m: Message, line: number, column: number) => m({ line: String(line), column: String(column) }),
  },
});

/** The tool's words in one language. */
export type CodeFormatText = ReturnType<typeof WORDS.in>;

/** What the page says after a step, as data (the words are chosen when it is shown, in the host's language). */
export type Say =
  | { kind: 'too-large'; language: CodeLanguage }
  | { kind: 'not-utf8' }
  | { kind: 'restore'; reason: 'locked' | 'newer-schema' | 'failed' }
  | { kind: 'opened'; label: string | null };

const MI = 1024 * 1024;

/** The limit of a language as people read it: «256 KB», «2 MB» (the decimal mark is the language's). */
const limitWords = (TEXT: CodeFormatText, code: LocaleCode, chars: number): string =>
  chars >= MI
    ? TEXT.size.mb(formatNumber(chars / MI, undefined, code))
    : TEXT.size.kb(formatNumber(chars / 1024, undefined, code));

/** A size in bytes as people read it: «512 bytes», «1.5 KB», «12.3 MB». */
export const sizeWords = (TEXT: CodeFormatText, code: LocaleCode, bytes: number): string => {
  const one = (value: number) => formatNumber(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 }, code);
  return bytes < 1024
    ? TEXT.size.bytes(bytes)
    : bytes < MI
      ? TEXT.size.kb(one(bytes / 1024))
      : TEXT.size.mb(one(bytes / MI));
};

/** Input over the language's limit (§6): the limit, then the language. */
export const tooLargeWords = (TEXT: CodeFormatText, code: LocaleCode, language: CodeLanguage): string => {
  const size = limitWords(TEXT, code, MAX_INPUT[language]);
  return TEXT.status.tooLarge(size, LANGUAGE_LABELS[language]);
};

/** The time the formatting is given before it is stopped, in seconds. */
export const timedOutWords = (TEXT: CodeFormatText): string => TEXT.status.timedOut(TIME_LIMIT_MS / 1000);

/** What the page says of a failure of the logic's own; a parser's error keeps its own words. */
export const errorWords = (TEXT: CodeFormatText, error: FormatError): string => {
  if ('reason' in error && error.reason === 'too-deep') return TEXT.status.tooDeep;
  if ('reason' in error && error.reason === 'result-too-large') return TEXT.status.resultTooLarge;
  return error.message;
};

/** What the page says after a step, in the host's language. */
export const sayWords = (TEXT: CodeFormatText, code: LocaleCode, say: Say): string => {
  switch (say.kind) {
    case 'too-large':
      return tooLargeWords(TEXT, code, say.language);
    case 'not-utf8':
      return TEXT.status.notUtf8;
    case 'opened':
      return TEXT.restore.opened(say.label ?? TEXT.restore.anEntry);
    case 'restore':
      return say.reason === 'locked'
        ? TEXT.restore.locked
        : say.reason === 'newer-schema'
          ? TEXT.restore.newer
          : TEXT.restore.failed;
  }
};
