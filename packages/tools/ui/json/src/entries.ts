/**
 * The JSON tool's history entries as the component writes and reads them: the drafts, their labels, the search
 * excerpt, and the reading of a payload of either schema — schema 1 entries, written by the first version of the tool
 * (`indent`, `sortKeys` and, for a result, `action: 'format' | 'minify'`), open with the same options they were made with.
 */
import { indentWords } from './text';
import type { JsonEditPayloadV1, JsonOptionsPayload, JsonResultPayload, JsonResultPayloadV1 } from './history';
import type { JsonText } from './text';
import type { Indent, JsonResult, Layout } from '@workspace/tool-logic-json';
import type { HistoryDraft } from '@workspace/tools-host';

export const isIndent = (v: unknown): v is Indent => v === 2 || v === 4 || v === 'tab';
export const isLayout = (v: unknown): v is Layout => isIndent(v) || v === 'minify';

/**
 * `Format · 2 spaces · sorted keys · copied`, `Minify · comments allowed · error at line 3, column 1 · ran`, in the tool's
 * language at the moment it is recorded.
 */
export const resultLabel = (TEXT: JsonText, p: JsonResultPayload): string =>
  [
    p.layout === 'minify' ? TEXT.entry.minify : `${TEXT.entry.format} · ${indentWords(TEXT, p.layout)}`,
    p.sortKeys ? TEXT.entry.sortedKeys : '',
    p.allowComments ? TEXT.entry.commentsAllowed : '',
    p.ok ? '' : TEXT.entry.errorAt(p.error?.line ?? 0, p.error?.column ?? 0),
    { copy: TEXT.entry.copied, save: TEXT.entry.saved, run: TEXT.entry.ran }[p.action],
  ]
    .filter(Boolean)
    .join(' · ');

export const editLabel = (TEXT: JsonText, length: number): string => TEXT.entry.edit(length);

/** The first characters of the text, for the History list's text search. */
export const excerpt = (text: string): string => text.slice(0, 2000);

const json = (value: string): Blob => new Blob([value], { type: 'application/json' });

export const editDraft = (TEXT: JsonText, text: string, options: JsonOptionsPayload): HistoryDraft => ({
  kind: 'edit',
  payload: { ...options },
  label: editLabel(TEXT, text.length),
  text: excerpt(text),
  blobs: { input: json(text) },
});

export const resultDraft = (
  TEXT: JsonText,
  text: string,
  options: JsonOptionsPayload,
  action: JsonResultPayload['action'],
  result: JsonResult,
): HistoryDraft => {
  const payload: JsonResultPayload = {
    ...options,
    action,
    ok: result.ok,
    ...(result.ok
      ? {}
      : { error: { line: result.error.line, column: result.error.column, message: result.error.message } }),
  };
  return {
    kind: 'result',
    payload,
    label: resultLabel(TEXT, payload),
    text: excerpt(text),
    blobs: result.ok ? { input: json(text), output: json(result.text) } : { input: json(text) },
  };
};

/**
 * The options an entry was made with, from a payload of schema 1 or 2; what is missing or not understood falls back to
 * the tool's defaults (Format, 2 spaces, keys as written, no comments).
 */
export const readEntry = (schema: number, payload: unknown): JsonOptionsPayload => {
  const p = (payload && typeof payload === 'object' ? payload : {}) as Partial<
    JsonOptionsPayload & JsonResultPayloadV1 & JsonEditPayloadV1
  >;
  const layout: Layout =
    schema >= 2 && isLayout(p.layout) ? p.layout : p.action === 'minify' ? 'minify' : isIndent(p.indent) ? p.indent : 2;
  return {
    layout,
    sortKeys: p.sortKeys === true,
    allowComments: schema >= 2 && p.allowComments === true,
    ...(schema >= 2 && typeof p.file === 'string' ? { file: p.file } : {}),
  };
};
