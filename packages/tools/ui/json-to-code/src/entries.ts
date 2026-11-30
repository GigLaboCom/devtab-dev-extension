/**
 * The JSON to Code tool's history entries as the component writes and reads them: the drafts, their labels, the search
 * excerpt, and the options read back from a payload (what is missing or not understood falls back to the defaults).
 */
import { DEFAULT_OPTIONS, LANGUAGES } from '@workspace/tool-logic-json-to-code';
import type { JsonToCodeOptionsPayload, JsonToCodeResultPayload } from './history';
import type { JsonToCodeText } from './text';
import type { CodeResult, Language } from '@workspace/tool-logic-json-to-code';
import type { HistoryDraft } from '@workspace/tools-host';

export const languageLabel = (language: Language): string =>
  LANGUAGES.find(l => l.value === language)?.label ?? language;

const ACTION_WORD = { copy: 'copied', generate: 'generated' } as const;

/** The root's name as typed, or the default. */
const rootLabel = (TEXT: JsonToCodeText, rootName: string): string => rootName.trim() || TEXT.defaultRoot;

/** `TypeScript · Root · copied`, `Go · UserProfile · error at line 3, column 1 · generated`, in the tool's language. */
export const resultLabel = (TEXT: JsonToCodeText, p: JsonToCodeResultPayload): string =>
  [
    languageLabel(p.language),
    rootLabel(TEXT, p.rootName),
    p.ok ? '' : TEXT.entry.errorAt(p.error?.line ?? 0, p.error?.column ?? 0),
    TEXT.entry[ACTION_WORD[p.action]],
  ]
    .filter(Boolean)
    .join(' · ');

export const editLabel = (TEXT: JsonToCodeText, language: Language, length: number): string =>
  [TEXT.entry.edit, languageLabel(language), TEXT.entry.characters(length)].join(' · ');

/** The first characters of the sample, for the History list's text search. */
export const excerpt = (text: string): string => text.slice(0, 2000);

const json = (value: string): Blob => new Blob([value], { type: 'application/json' });
const plain = (value: string): Blob => new Blob([value], { type: 'text/plain' });

export const editDraft = (TEXT: JsonToCodeText, text: string, options: JsonToCodeOptionsPayload): HistoryDraft => ({
  kind: 'edit',
  payload: { ...options },
  label: editLabel(TEXT, options.language, text.length),
  text: excerpt(text),
  blobs: { input: json(text) },
});

export const resultDraft = (
  TEXT: JsonToCodeText,
  text: string,
  options: JsonToCodeOptionsPayload,
  action: JsonToCodeResultPayload['action'],
  result: CodeResult,
): HistoryDraft => {
  const payload: JsonToCodeResultPayload = {
    ...options,
    action,
    ok: result.ok,
    ...(result.ok
      ? { samples: result.notes.samples }
      : { error: { line: result.error.line, column: result.error.column, message: result.error.message } }),
  };
  return {
    kind: 'result',
    payload,
    label: resultLabel(TEXT, payload),
    text: excerpt(text),
    blobs: result.ok ? { input: json(text), output: plain(result.text) } : { input: json(text) },
  };
};

const isLanguage = (v: unknown): v is Language => LANGUAGES.some(l => l.value === v);

/** The options an entry was made with. */
export const readEntry = (payload: unknown): JsonToCodeOptionsPayload => {
  const p = (payload && typeof payload === 'object' ? payload : {}) as Partial<JsonToCodeOptionsPayload>;
  return {
    language: isLanguage(p.language) ? p.language : DEFAULT_OPTIONS.language,
    rootName: typeof p.rootName === 'string' ? p.rootName : DEFAULT_OPTIONS.rootName,
    declaration: p.declaration === 'type' ? 'type' : 'interface',
    exportTypes: p.exportTypes !== false,
  };
};
