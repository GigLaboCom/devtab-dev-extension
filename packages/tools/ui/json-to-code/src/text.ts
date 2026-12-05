/**
 * Every word of the JSON to Code tool: one area, `tool-json-to-code`, its catalogues in ../locales/<code>.json —
 * English, the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool
 * is shown in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into
 * the context and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The notes under the result are worded from the logic's data (`noteWords`); the logic's `describeNotes` is the English
 * of the specification. What the shared JSON scanner says about a sample (the diagnosis in `error.message`) is its own
 * and stays as it wrote it. The catalogue's `definition` and `history` groups are the words of the definition (title,
 * summary, the history declaration) for a host that lists the tool in another language; the definition itself stays
 * English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import { shortKey } from '@workspace/tool-logic-json-to-code';
import type { Message } from '@workspace/i18n/text';
import type { CodeNotes } from '@workspace/tool-logic-json-to-code';

const area = defineArea('tool-json-to-code', en, code => import(`../locales/${code}.json`));

export const WORDS = wordsOf(
  area,
  {
    messages: {
      stopped: (m: Message, reason: string) => m({ reason }),
      tooLarge: (m: Message, max: number) => m({ max }),
      errorAt: (m: Message, line: number, column: number, message: string) =>
        m({ line: String(line), column: String(column), message }),
    },
    notes: {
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
  },
  {
    // Words of the TypeScript the tool writes, the name the root type has when none is typed, and a sample of the
    // input: never translated.
    interface: 'interface',
    type: 'type',
    defaultRoot: 'Root',
    sampleJson: '{"id": 1, "name": "Ann"}',
  },
);

/** The tool's words in one language. */
export type JsonToCodeText = ReturnType<typeof WORDS.in>;

/** The note lines under a result, in their order (the logic's `describeNotes` is the English of the specification). */
export const noteWords = (TEXT: JsonToCodeText, notes: CodeNotes): string[] => {
  const lines: string[] = [];
  if (notes.samples > 1) lines.push(TEXT.notes.samples(notes.samples));
  const first = notes.duplicates[0];
  if (first) {
    const key = shortKey(first.key);
    lines.push(
      notes.duplicates.length === 1
        ? TEXT.notes.duplicateKey(key, first.line, first.column)
        : TEXT.notes.duplicateKeys(notes.duplicates.length, key, first.line, first.column),
    );
  }
  return lines;
};
