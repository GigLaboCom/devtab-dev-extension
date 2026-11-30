/**
 * Notes under the document (docs/tools/specs/json-schema.md §5 п. 6, §6): repeated keys — every value is checked — and
 * numbers a double cannot hold, which this tool keeps as written and compared exactly.
 */
import type { Reason } from './reason';
import type { JsonNotes } from '@workspace/tools-shared/json-scan';

/** The notes with the reason of each (D55): the English for those who show it as it is, the data for a page's words. */
export const documentNoteList = (
  notes: Pick<JsonNotes, 'duplicateKeys' | 'inexactNumbers'>,
): Array<{ message: string; reason: Reason }> => {
  const out: Array<{ message: string; reason: Reason }> = [];
  const d = notes.duplicateKeys;
  if (d.length > 0) {
    const first = d[0]!;
    const where = `${JSON.stringify(first.key)} at line ${first.line}, column ${first.column}`;
    const at = { key: first.key, line: first.line, column: first.column };
    out.push(
      d.length === 1
        ? {
            message: `Duplicate key ${where}: every value is checked.`,
            reason: { code: 'document-duplicate-key', ...at },
          }
        : {
            message: `${d.length.toLocaleString('en-US')} duplicate keys, the first: ${where}. Every value is checked.`,
            reason: { code: 'document-duplicate-keys', count: d.length, ...at },
          },
    );
  }
  const n = notes.inexactNumbers;
  if (n > 0)
    out.push({
      message: `${n === 1 ? '1 number is' : `${n.toLocaleString('en-US')} numbers are`} kept as written and compared exactly: JSON.parse in JavaScript would change ${n === 1 ? 'it' : 'them'}.`,
      reason: { code: 'inexact-numbers', count: n },
    });
  return out;
};

export const documentNotes = (notes: Pick<JsonNotes, 'duplicateKeys' | 'inexactNumbers'>): string[] =>
  documentNoteList(notes).map(n => n.message);
