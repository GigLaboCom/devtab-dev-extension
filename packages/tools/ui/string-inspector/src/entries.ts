/**
 * How the String Inspector fills its history records (the declaration is history.ts): the payload, the label and the
 * excerpt. Imported by the component only, so none of it reaches the start page. The label is counts only — the
 * History list never shows the inspected text, which may be a secret, nor its invisible or bidirectional characters,
 * which would reorder the list's own line.
 */
import type { StringInspectorText } from './text';
import type { Inspection } from '@workspace/tool-logic-string-inspector';
import type { HistoryDraft } from '@workspace/tools-host';

export type Copied = 'summary' | 'table';

/** Payload of schema 1; the text itself is the blob `input`. `copied` is set when a result was copied (a commit). */
export type InspectPayload = {
  graphemes: number;
  codePoints: number;
  utf8Bytes: number;
  invisible: number;
  copied?: Copied;
};

export const isCopied = (v: unknown): v is Copied => v === 'summary' || v === 'table';

/** The History list's line: `10 characters · 19 UTF-8 bytes · 1 invisible · copied summary`. */
/** The history label, in the tool's language at the moment it is recorded. */
export const entryLabel = (TEXT: StringInspectorText, p: InspectPayload): string =>
  [
    TEXT.entry.characters(p.graphemes),
    TEXT.entry.utf8Bytes(p.utf8Bytes),
    p.invisible > 0 ? TEXT.entry.invisible(p.invisible) : '',
    p.copied === 'summary' ? TEXT.entry.copiedSummary : p.copied === 'table' ? TEXT.entry.copiedTable : '',
  ]
    .filter(Boolean)
    .join(' \u{B7} ');

const plain = (value: string): Blob => new Blob([value], { type: 'text/plain' });

/** The record of a text and what was found in it (null: nothing to record — an empty text). */
export const draftOf = (
  TEXT: StringInspectorText,
  text: string,
  inspection: Inspection,
  copied?: Copied,
): HistoryDraft | null => {
  if (text === '') return null;
  const { summary, warnings } = inspection;
  const payload: InspectPayload = {
    graphemes: summary.graphemes,
    codePoints: summary.codePoints,
    utf8Bytes: summary.utf8Bytes,
    invisible: warnings.invisible.reduce((n, x) => n + x.count, 0),
    ...(copied ? { copied } : {}),
  };
  return {
    kind: 'inspect',
    payload,
    label: entryLabel(TEXT, payload),
    text: text.slice(0, 2000),
    blobs: { input: plain(text) },
  };
};
