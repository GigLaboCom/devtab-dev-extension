/**
 * What the status bar under an editor says (./EditorStatus.tsx), as IDEs have it — VS Code's "Ln 12, Col 5 (3
 * selected)", "LF", "UTF-8"; JetBrains' "12:5": where the caret stands, what the selections hold, and of a file its
 * line ends and encoding as they are on disk. The numbers come from the editor (`viewer/caret`,
 * crates/review-view/src/caret.rs: 1-based, the column visual — a tab to the next stop); the file's line ends and
 * encoding from the companion's `file.read` (`lineEnding`, `encoding`, `bom`), detected when the file was read — a
 * save keeps them. A scratch is kept as UTF-8 with LF (the companion's scratches). Indentation is not here: the indent
 * indicator in the editor's bar says it and changes it (./IndentIndicator.tsx).
 */
import type { Caret } from '@extension/review-wasm';

/** A file's form on disk, as the companion read it. */
export interface FileFormat {
  /** `lf`, `crlf` or `mixed` (the companion's `LineEnding`). */
  lineEnding: 'lf' | 'crlf' | 'mixed';
  /** The companion's name, `utf-8` or `windows-1252` today. */
  encoding: string;
  bom: boolean;
}

/** What a scratch is kept as. */
export const SCRATCH_FORMAT: FileFormat = { lineEnding: 'lf', encoding: 'utf-8', bom: false };

const ENCODING_NAMES: Readonly<Record<string, string>> = {
  'utf-8': 'UTF-8',
  utf8: 'UTF-8',
  'utf-16le': 'UTF-16 LE',
  'utf-16be': 'UTF-16 BE',
  'windows-1252': 'Windows 1252',
  'iso-8859-1': 'ISO 8859-1',
};

/** An encoding's name as IDEs write it ("UTF-8", "Windows 1252"); one not known — upper case, as given. */
export const encodingName = (encoding: string): string =>
  ENCODING_NAMES[encoding.toLowerCase()] ?? encoding.toUpperCase();

/**
 * The UTF-16 column (0-based) of a caret the status bar says at `column` (1-based, visual: a tab to the next stop of
 * `tabSize`, any other character one) in a line.
 */
export const utf16Column = (line: string, column: number, tabSize: number): number => {
  const tab = Math.max(1, tabSize);
  let visual = 1;
  let units = 0;
  for (const char of line) {
    if (visual >= column) break;
    visual = char === '\t' ? (Math.floor((visual - 1) / tab) + 1) * tab + 1 : visual + 1;
    units += char.length;
  }
  return units;
};

/** What the selections add to the position: nothing, or the counts to say. */
export interface SelectionParts {
  /** More than one caret: how many. */
  cursors: number | null;
  /** Characters selected, when any. */
  chars: number | null;
  /** Lines covered, when a selection spans lines. */
  lines: number | null;
}

export const selectionParts = (caret: Caret): SelectionParts => ({
  cursors: caret.cursors > 1 ? caret.cursors : null,
  chars: caret.selectedChars > 0 ? caret.selectedChars : null,
  lines: caret.selectedLines > 1 ? caret.selectedLines : null,
});
