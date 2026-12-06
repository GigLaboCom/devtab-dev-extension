/**
 * Every word of the JSON and CSV tool: one area, `tool-json-csv`, its catalogues in ../locales/<code>.json — English,
 * the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown
 * in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context
 * and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a refusal of this tool's own comes with a reason (`reasonWords`), the notes under the
 * result are worded here from the counts the logic gives (`noteWords`). What the shared JSON scanner refuses — JSON that
 * is not JSON — keeps the scanner's own English message (it is shared with other tools). JSON, CSV, UTF-8, BOM, RFC
 * 8259, `null`, `true`/`false` and the sample texts stay as written. The catalogue's `definition` and `history` groups
 * are the words of the definition for a host that lists the tool in another language; the definition itself stays
 * English data.
 */
import en from '../locales/en.json';
import { formatNumber } from '@workspace/i18n/format';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { Message } from '@workspace/i18n/text';
import type { CsvError, CsvLosses, CsvReason, ToCsvNotes, ToJsonNotes } from '@workspace/tool-logic-json-csv';

const area = defineArea('tool-json-csv', en, code => import(`../locales/${code}.json`));

export const WORDS = wordsOf(area, {
  status: {
    validCsv: (m: Message, table: string) => m({ table }),
    tooLarge: (m: Message, max: number) => m({ max }),
    fileTooLarge: (m: Message, max: number) => m({ max }),
    errorAt: (m: Message, line: number, column: number, message: string) =>
      m({ line: String(line), column: String(column), message }),
    stopped: (m: Message, detail: string) => m({ detail }),
  },
  units: { megabytes: (m: Message, value: string) => m({ value }) },
  summary: { result: (m: Message, size: string, count: number) => m({ size, count }) },
  table: { size: (m: Message, rows: string, columns: string) => m({ rows, columns }) },
  notes: {
    table: (m: Message, table: string) => m({ table }),
    detected: (m: Message, name: string) => m({ name }),
    renamed: (m: Message, shown: string) => m({ shown }),
    renamedMore: (m: Message, shown: string, count: number) => m({ shown, count }),
    lost: (m: Message, parts: string) => m({ parts }),
  },
  reasons: {
    mixedKinds: (m: Message, first: string, kind: string) => m({ first, kind }),
    duplicateKey: (m: Message, key: string) => m({ key }),
    duplicateColumn: (m: Message, name: string) => m({ name }),
    nestDeep: (m: Message, name: string, count: number) => m({ name, count }),
    nestConflict: (m: Message, name: string, child: string) => m({ name, child }),
    rowFields: (m: Message, fields: number, width: number) => m({ fields: String(fields), width: String(width) }),
  },
  restore: { opened: (m: Message, label: string) => m({ label }) },
  entry: {
    errorAt: (m: Message, line: number, column: number) => m({ line: String(line), column: String(column) }),
  },
});

/** The tool's words in one language. */
export type JsonCsvText = ReturnType<typeof WORDS.in>;

/** `2 rows × 3 columns` (no full stop): the size of a table. */
export const tableWords = (TEXT: JsonCsvText, rows: number, columns: number): string =>
  TEXT.table.size(TEXT.table.rows(rows), TEXT.table.columns(columns));

/** `20.0 MiB`: 1 MiB = 1,048,576 bytes, one digit after the point, in the language's notation. */
export const megabytesWords = (TEXT: JsonCsvText, locale: LocaleCode, bytes: number): string =>
  TEXT.units.megabytes(
    formatNumber(bytes / 1024 / 1024, { minimumFractionDigits: 1, maximumFractionDigits: 1 }, locale),
  );

/** Why this tool's own conversion refused a text, in the tool's language. */
export const reasonWords = (TEXT: JsonCsvText, reason: CsvReason): string => {
  const r = TEXT.reasons;
  switch (reason.code) {
    case 'unclosed-quote':
      return r.unclosedQuote;
    case 'text-after-quote':
      return r.textAfterQuote;
    case 'too-long':
      return r.tooLong;
    case 'root-shape':
      return r.rootShape;
    case 'mixed-kinds':
      return r.mixedKinds(TEXT.kinds[reason.first], TEXT.kinds[reason.kind]);
    case 'duplicate-key':
      return r.duplicateKey(reason.key);
    case 'duplicate-column':
      return r.duplicateColumn(reason.name);
    case 'nest-deep':
      return r.nestDeep(reason.name, reason.max);
    case 'nest-conflict':
      return r.nestConflict(reason.name, reason.child);
    case 'row-fields':
      return r.rowFields(reason.fields, reason.width);
  }
};

/** What an error says: this tool's own in the tool's language, the scanner's (not JSON) as the scanner writes it. */
export const errorWords = (TEXT: JsonCsvText, error: CsvError): string =>
  error.reason ? reasonWords(TEXT, error.reason) : error.message;

/** Added (§15): what reading this CSV back will not restore, or null when it restores everything. */
const lossWords = (TEXT: JsonCsvText, lost: CsvLosses): string | null => {
  const n = TEXT.notes;
  const parts = [
    lost.blanks > 0 ? n.lostBlanks(lost.blanks) : '',
    lost.typedStrings > 0 ? n.lostTyped(lost.typedStrings) : '',
    lost.jsonText > 0 ? n.lostJsonText(lost.jsonText) : '',
    lost.flattened ? n.lostFlattened : '',
    lost.emptyNames > 0 ? n.lostEmptyNames(lost.emptyNames) : '',
  ].filter(Boolean);
  return parts.length === 0 ? null : n.lost(parts.join('; '));
};

const RENAMED_SHOWN = 5;

/** The note lines of §5, in order, in the tool's language. */
export const noteWords = (TEXT: JsonCsvText, notes: ToCsvNotes | ToJsonNotes): string[] => {
  const n = TEXT.notes;
  const lines: string[] = [];
  if ('protectedCells' in notes) {
    if (notes.emptyArray) return [n.emptyArray];
    lines.push(n.table(tableWords(TEXT, notes.rows, notes.columns)));
    if (notes.protectedCells > 0) lines.push(n.protectedCells(notes.protectedCells));
    if (notes.formulaCells > 0) lines.push(n.formulaCells(notes.formulaCells));
    if (notes.inexactNumbers > 0) lines.push(n.inexact(notes.inexactNumbers));
    const losses = lossWords(TEXT, notes.lost);
    if (losses) lines.push(losses);
    return lines;
  }
  if (notes.detected)
    lines.push(
      notes.fallback
        ? n.fallback
        : n.detected(
            TEXT.names[({ ',': 'comma', ';': 'semicolon', '\t': 'tab', '|': 'pipe' } as const)[notes.delimiter]],
          ),
    );
  if (notes.shortRows > 0) lines.push(n.shortRows(notes.shortRows));
  if (notes.renamed.length > 0) {
    const shown = notes.renamed
      .slice(0, RENAMED_SHOWN)
      .map(r => `${r.column} (${r.from === '' ? n.emptyName : r.from} → ${r.to})`)
      .join(', ');
    const more = notes.renamed.length - RENAMED_SHOWN;
    lines.push(more > 0 ? n.renamedMore(shown, more) : n.renamed(shown));
  }
  if (notes.inexactNumbers > 0) lines.push(n.inexact(notes.inexactNumbers));
  return lines;
};
