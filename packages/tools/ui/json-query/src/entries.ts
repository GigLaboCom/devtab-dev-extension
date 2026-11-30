/**
 * The JSON Query tool's history entries (schema 1): the drafts, their labels for the History list, the search excerpt
 * and the reading of a payload. Kept out of history.ts, which every host page that lists the tools loads.
 */
import { countInline } from './text';
import { shortQuery } from '@workspace/tool-logic-json-query';
import type { QueryEditPayload, QueryResultPayload } from './history';
import type { JsonQueryText } from './text';
import type { HistoryDraft } from '@workspace/tools-host';

export interface QueryState {
  query: string;
  document: string;
}

const ACTION = {
  'copy-values': 'copiedValues',
  'copy-paths': 'copiedPaths',
  'copy-value': 'copiedValue',
  'copy-path': 'copiedPath',
} as const satisfies Record<QueryResultPayload['action'], string>;

const outcomeLabel = (TEXT: JsonQueryText, o: QueryEditPayload['outcome']): string =>
  o === undefined ? '' : 'error' in o ? TEXT.entry.error : countInline(TEXT, o.count);

/** `$.store.book[*].author · 4 results`, `Edit · 1,234 characters` when there is no query yet. */
export const editLabel = (TEXT: JsonQueryText, p: QueryEditPayload, documentLength: number): string =>
  p.query === ''
    ? TEXT.entry.edit(documentLength)
    : [shortQuery(p.query), outcomeLabel(TEXT, p.outcome)].filter(Boolean).join(' · ');

/** `$.store.book[*].author · 4 results · copied values`. */
export const resultLabel = (TEXT: JsonQueryText, p: QueryResultPayload): string =>
  [shortQuery(p.query), countInline(TEXT, p.count), TEXT.entry[ACTION[p.action]]].join(' · ');

/** What the History list searches: the query and the start of the document. */
export const excerpt = (s: QueryState): string => `${s.query}\n${s.document}`.slice(0, 2000);

const documentBlob = (text: string): Blob => new Blob([text], { type: 'application/json' });

export const editDraft = (TEXT: JsonQueryText, s: QueryState, outcome?: QueryEditPayload['outcome']): HistoryDraft => {
  const payload: QueryEditPayload = { query: s.query, ...(outcome ? { outcome } : {}) };
  return {
    kind: 'edit',
    payload,
    label: editLabel(TEXT, payload, s.document.length),
    text: excerpt(s),
    blobs: { document: documentBlob(s.document) },
  };
};

export const resultDraft = (
  TEXT: JsonQueryText,
  s: QueryState,
  action: QueryResultPayload['action'],
  count: number,
): HistoryDraft => {
  const payload: QueryResultPayload = { query: s.query, action, count };
  return {
    kind: 'result',
    payload,
    label: resultLabel(TEXT, payload),
    text: excerpt(s),
    blobs: { document: documentBlob(s.document) },
  };
};

/** The query of a payload of either kind; what is missing or not understood is the empty query. */
export const readQuery = (payload: unknown): string => {
  const p = (payload && typeof payload === 'object' ? payload : {}) as Partial<QueryEditPayload>;
  return typeof p.query === 'string' ? p.query : '';
};
