/**
 * Every word of the SQL Formatter: one area, `tool-sql-format`, its catalogues in ../locales/<code>.json — English, the
 * source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown in it
 * (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context and
 * the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: an error comes as a reason (`errorWords`; the logic's `describeError` is the English).
 * Names of dialects, SQL itself and the sample query are never translated; only `Standard SQL` is worded. The
 * catalogue's `definition` and `history` groups are the words of the definition (title, summary, the history
 * declaration) for a host that lists the tool in another language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { formatNumber } from '@workspace/i18n/format';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import { DIALECT_LABELS } from '@workspace/tool-logic-sql-format';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { Message } from '@workspace/i18n/text';
import type { SqlDialect, SqlError, SqlIndent, SqlLayout } from '@workspace/tool-logic-sql-format';

const area = defineArea('tool-sql-format', en, code => import(`../locales/${code}.json`));

export const WORDS = wordsOf(
  area,
  {
    panes: {
      summary: (m: Message, size: string, lines: number) => m({ size, count: lines }),
    },
    sizes: {
      kilobytes: (m: Message, value: string) => m({ value }),
      megabytes: (m: Message, value: string) => m({ value }),
    },
    messages: {
      stopped: (m: Message, message: string) => m({ message }),
      tooLarge: (m: Message, max: number) => m({ max }),
      loading: (m: Message, dialect: string) => m({ dialect }),
    },
    errors: {
      at: (m: Message, line: number, column: number, text: string) =>
        m({ line: String(line), column: String(column), text }),
      unexpected: (m: Message, text: string) => m({ text }),
      dialectHint: (m: Message, dialects: string) => m({ dialects }),
    },
    restore: {
      opened: (m: Message, label: string) => m({ label }),
    },
    entry: {
      errorAt: (m: Message, line: number, column: number) => m({ line: String(line), column: String(column) }),
    },
  },
  {
    // The language of the query and of the sample: never translated.
    sql: 'SQL',
    placeholder: 'select id, name from users where active = 1',
  },
);

/** The tool's words in one language. */
export type SqlFormatText = ReturnType<typeof WORDS.in>;

/** A dialect as the Dialect list names it: product names as they are, `Standard SQL` in the language. */
export const dialectName = (TEXT: SqlFormatText, dialect: SqlDialect): string =>
  dialect === 'sql' ? TEXT.dialects.standard : DIALECT_LABELS[dialect];

export const indentName = (TEXT: SqlFormatText, indent: SqlIndent): string =>
  indent === 'tab' ? TEXT.indents.tab : TEXT.indents.spaces(indent);

export const layoutName = (TEXT: SqlFormatText, layout: SqlLayout): string => TEXT.layouts[layout];

/** A size of the result in the language's notation: bytes, then KiB and MiB with one decimal. */
export const sizeWords = (TEXT: SqlFormatText, bytes: number, locale: LocaleCode): string => {
  const one = (n: number): string => formatNumber(n, { minimumFractionDigits: 1, maximumFractionDigits: 1 }, locale);
  return bytes < 1024
    ? TEXT.sizes.bytes(bytes)
    : bytes < 1024 * 1024
      ? TEXT.sizes.kilobytes(one(bytes / 1024))
      : TEXT.sizes.megabytes(one(bytes / 1024 / 1024));
};

/** What the error says, in the tool's language; the English as it came when there is no reason. */
export const errorWords = (TEXT: SqlFormatText, error: SqlError): string => {
  const { reason } = error;
  if (!reason) return 'line' in error ? TEXT.errors.at(error.line, error.column, error.message) : error.message;
  let said: string;
  let hint = '';
  switch (reason.code) {
    case 'unexpected':
      said = TEXT.errors.unexpected(reason.text);
      hint = reason.hint ?? '';
      break;
    case 'library':
      said = reason.text;
      hint = reason.hint ?? '';
      break;
    case 'ends-too-early':
      said = TEXT.errors.endsTooEarly;
      hint = reason.hint ?? '';
      break;
    case 'too-deep':
      said = TEXT.errors.tooDeep;
      break;
    case 'unclosed-comment':
      said = TEXT.errors.unclosedComment;
      break;
    case 'nested-too-deep':
      said = TEXT.errors.nestedTooDeep(reason.max);
      break;
    case 'changed':
      said = TEXT.errors.changed;
      break;
  }
  const text = said + (hint ? TEXT.errors.dialectHint(hint) : '');
  return 'line' in error ? TEXT.errors.at(error.line, error.column, text) : text;
};
