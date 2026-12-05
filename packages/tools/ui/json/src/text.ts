/**
 * Every word of the JSON tool: one area, `tool-json`, its catalogues in ../locales/<code>.json — English, the source,
 * ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown in it
 * (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context and
 * the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: the notes come with a reason (`noteWords`), and an error that this tool worded itself
 * with one (`errorWords`). The scanner's own English detail of a syntax error (`unexpected "x"`, `empty input`) is the
 * shared scanner's: only the frame around it (`Line 2, column 3: …`) is worded. The catalogue's `definition` and `history`
 * groups are the words of the definition (title, summary, the history declaration) for a host that lists the tool in
 * another language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { formatList } from '@workspace/i18n/format';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { Message } from '@workspace/i18n/text';
import type { Indent, Note, PrintError } from '@workspace/tool-logic-json';

const area = defineArea('tool-json', en, code => import(`../locales/${code}.json`));

export const WORDS = wordsOf(area, {
  messages: {
    lineColumn: (m: Message, line: number, column: number, message: string) =>
      m({ line: String(line), column: String(column), message }),
    megabytes: (m: Message, size: string) => m({ size }),
    tooLarge: (m: Message, max: number) => m({ max }),
    fileTooLarge: (m: Message, max: number) => m({ max }),
    fileSize: (m: Message, name: string, size: string) => m({ name, size }),
    resultTooLarge: (m: Message, size: string, lines: number) => m({ size, count: lines }),
    checkStopped: (m: Message, message: string) => m({ message }),
  },
  notes: {
    removed: (m: Message, parts: string) => m({ parts }),
    duplicateKey: (m: Message, key: string, line: number, column: number) =>
      m({ key, line: String(line), column: String(column) }),
    duplicateKeys: (m: Message, count: number, key: string, line: number, column: number) =>
      m({ count, key, line: String(line), column: String(column) }),
  },
  restore: {
    opened: (m: Message, label: string) => m({ label }),
  },
  entry: {
    errorAt: (m: Message, line: number, column: number) => m({ line: String(line), column: String(column) }),
  },
});

/** The tool's words in one language. */
export type JsonText = ReturnType<typeof WORDS.in>;

/** The indent of a layout as the options and the history label say it. */
export const indentWords = (TEXT: JsonText, indent: Indent): string =>
  indent === 'tab' ? TEXT.indents.tab : indent === 4 ? TEXT.indents.spaces4 : TEXT.indents.spaces2;

/** One note under the result, in the tool's language. */
export const noteWords = (TEXT: JsonText, { reason }: Note, locale: LocaleCode): string => {
  const n = TEXT.notes;
  switch (reason.code) {
    case 'bom':
      return n.bom;
    case 'removed':
      return n.removed(
        formatList(
          [
            ...(reason.comments > 0 ? [n.comments(reason.comments)] : []),
            ...(reason.trailingCommas > 0 ? [n.trailingCommas(reason.trailingCommas)] : []),
          ],
          {},
          locale,
        ),
      );
    case 'duplicate-keys':
      return reason.count === 1
        ? n.duplicateKey(reason.key, reason.line, reason.column)
        : n.duplicateKeys(reason.count, reason.key, reason.line, reason.column);
    case 'inexact-numbers':
      return n.inexact(reason.count);
  }
};

/** What the scanner or this tool says about the input's error, with its place, in the tool's language. */
export const errorWords = (TEXT: JsonText, error: PrintError): string =>
  TEXT.messages.lineColumn(
    error.line,
    error.column,
    error.reason?.code === 'comments-not-allowed' ? TEXT.messages.commentsNotAllowed : error.message,
  );
