/**
 * The JSON Query tool's page (docs/tools/specs/json-query.md §8): a JSONPath query (RFC 9535), a JSON document, and
 * every node the query selects — its normalized path and its value as written. The host wraps it in the kit's
 * ToolPage; this is the body.
 *
 * The query is parsed on the page at every edit (linear, at most 10,000 characters): an error shows at once, with its
 * position and an echo of the query with the place marked, and the results of the last valid query stay — the status
 * line says so. Reading the document and running the query happen in the tool's worker (runner.ts) 150 ms after the
 * last edit, with a limit of 1 s — 10 s once the person allows it — after which the worker is terminated: a query that
 * takes too long never freezes the page. The worker keeps the document's tree, so editing only the query does not read
 * the document again.
 *
 * History (D17, entries.ts): every edit is a snapshot (`recorder.change`), refreshed with the number of results when
 * the run of that edit answers; each copy is committed — the moments something was taken. An entry opened from
 * History comes back as the query and the document, and runs again.
 */
import { Echo } from './Echo';
import { editDraft, readQuery, resultDraft } from './entries';
import { jsonQueryHistory } from './history';
import { ResultRows } from './ResultRows';
import { QueryRunner } from './runner';
import { startJsonQueryWorker } from './startWorker';
import { WORDS, countInline, countWords, documentWords, patternWords, queryErrorWords, refusalWords } from './text';
import { formatNumber } from '@workspace/i18n/format';
import { useLocale, useText } from '@workspace/i18n/react';
import {
  DEBOUNCE_MS,
  detectJsonQuery,
  LONG_TIMEOUT_MS,
  MAX_COPY,
  MAX_DOCUMENT,
  MAX_ROWS,
  parseQuery,
  patternNotes,
  shortQuery,
  TIMEOUT_MS,
} from '@workspace/tool-logic-json-query';
import { ToolLanguage, useRestore, useToolHistory } from '@workspace/tools-host';
import { Button } from '@workspace/ui/button';
import { CopyButton } from '@workspace/ui/copy-button';
import { Input } from '@workspace/ui/input';
import { InputField } from '@workspace/ui/input-field';
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@workspace/ui/table';
import { ToolMessage, ToolPane, ToolPanes } from '@workspace/ui/tool-page';
import { CircleAlertIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { QueryState } from './entries';
import type { QueryEditPayload, QueryResultPayload } from './history';
import type { Taken } from './ResultRows';
import type { JobResult } from './runner';
import type { JsonErrorInfo, QueryReason } from '@workspace/tool-logic-json-query';
import type { ToolProps } from '@workspace/tools-host';
import type { ReactElement } from 'react';

type Ok = Extract<JobResult, { ok: true }>;

/** After this long without an answer the status line says `Running…` (§5 п. 27). */
const SLOW_MS = 300;

/** What the page shows of the last run that answered. */
type Shown =
  | { kind: 'none' }
  | { kind: 'result'; result: Ok; query: string; docId: number }
  | { kind: 'stopped'; ms: number }
  | { kind: 'refused'; message: string; reason?: QueryReason }
  | { kind: 'failed'; message: string };

const NONE: Shown = { kind: 'none' };

let documents = 0;

const JsonQueryBody = ({ input: initial, host, restore }: ToolProps): ReactElement => {
  const TEXT = useText(WORDS);
  const locale = useLocale();
  // What records reads the words through a ref: a change of the language is not an edit.
  const words = useRef(TEXT);
  words.current = TEXT;
  const [query, setQuery] = useState(() => (initial && detectJsonQuery(initial) ? initial : ''));
  const [document, setDocument] = useState(() => (initial && !detectJsonQuery(initial) ? initial : ''));
  const [allowLong, setAllowLong] = useState(false);
  const [shown, setShown] = useState<Shown>(NONE);
  const [docError, setDocError] = useState<{ docId: number; error: JsonErrorInfo } | null>(null);
  const [slow, setSlow] = useState(false);
  const [restored, setRestored] = useState<
    { kind: 'refused'; reason: 'locked' | 'newer-schema' | 'failed' } | { kind: 'opened'; label: string | null } | null
  >(null);
  const { history, recorder } = useToolHistory(host, 'json-query', jsonQueryHistory);

  const latest = useRef<QueryState>({ query, document });
  latest.current = { query, document };
  /** The person changed something since the last restore: their runs refresh the snapshot. */
  const edited = useRef(false);
  const queryField = useRef<HTMLInputElement>(null);
  const documentField = useRef<HTMLTextAreaElement>(null);

  const parsed = useMemo(() => (query === '' ? null : parseQuery(query)), [query]);
  const notes = useMemo(() => (parsed?.ok ? patternNotes(parsed.query) : []), [parsed]);
  const blank = useMemo(() => !/\S/.test(document), [document]);
  const docId = useMemo(() => {
    void document;
    return ++documents;
  }, [document]);
  const tooLong = document.length > MAX_DOCUMENT;
  const request = useMemo(
    () => (parsed?.ok && !blank && !tooLong ? { docId, document, query } : null),
    [parsed, blank, tooLong, docId, document, query],
  );
  /** With no request: clear the results (nothing to query) or keep them (the query is being typed). */
  const keep = parsed !== null && !parsed.ok && !blank && !tooLong;
  const limit = allowLong ? LONG_TIMEOUT_MS : TIMEOUT_MS;

  const runner = useRef<QueryRunner | null>(null);
  useEffect(() => () => runner.current?.dispose(), []);

  useEffect(() => {
    // A new edit cancels the run in flight at once (its worker is terminated).
    runner.current?.cancel();
    setSlow(false);
    if (!request) {
      if (!keep) setShown(NONE);
      return;
    }
    // A stop or a failure was about the input before this edit: it goes; results stay until the new ones come.
    setShown(s => (s.kind === 'result' || s.kind === 'none' ? s : NONE));
    let live = true;
    let slowTimer: ReturnType<typeof setTimeout> | undefined;
    const send = setTimeout(() => {
      runner.current ??= new QueryRunner(startJsonQueryWorker);
      slowTimer = setTimeout(() => live && setSlow(true), SLOW_MS);
      void runner.current.run(request, limit).then(outcome => {
        if (!live || outcome.kind === 'cancelled') return;
        clearTimeout(slowTimer);
        setSlow(false);
        let summary: QueryEditPayload['outcome'];
        if (outcome.kind === 'timeout') setShown({ kind: 'stopped', ms: limit });
        else if (outcome.kind === 'crashed') setShown({ kind: 'failed', message: outcome.message });
        else if (outcome.result.ok) {
          const result = outcome.result;
          setShown({ kind: 'result', result, query: request.query, docId: request.docId });
          setDocError(null);
          summary = { count: result.count };
        } else if (outcome.result.where === 'document') {
          setDocError({ docId: request.docId, error: outcome.result.error });
          summary = { error: outcome.result.error.message };
        } else {
          setShown({ kind: 'refused', message: outcome.result.message, reason: outcome.result.reason });
          summary = { error: outcome.result.message };
        }
        if (edited.current && summary) recorder.change(editDraft(words.current, latest.current, summary));
      });
    }, DEBOUNCE_MS);
    return () => {
      live = false;
      clearTimeout(send);
      clearTimeout(slowTimer);
    };
  }, [request, keep, limit, recorder]);

  const edit = (next: Partial<QueryState>): void => {
    const s = { ...latest.current, ...next };
    latest.current = s;
    if (next.query !== undefined) setQuery(next.query);
    if (next.document !== undefined) setDocument(next.document);
    setAllowLong(false);
    setRestored(null);
    edited.current = true;
    if (/\S/.test(s.document) && s.document.length <= MAX_DOCUMENT) {
      const p = s.query === '' ? null : s.query === query ? parsed : parseQuery(s.query);
      recorder.change(editDraft(words.current, s, p && !p.ok ? { error: p.error.message } : undefined));
    }
  };

  useRestore(history, restore, opened => {
    if (!opened.ok) {
      setRestored({
        kind: 'refused',
        reason: opened.reason === 'locked' || opened.reason === 'newer-schema' ? opened.reason : 'failed',
      });
      return;
    }
    const nextQuery = readQuery(opened.payload);
    void (opened.blobs.document?.text() ?? Promise.resolve('')).then(nextDocument => {
      edited.current = false;
      latest.current = { query: nextQuery, document: nextDocument };
      setQuery(nextQuery);
      setDocument(nextDocument);
      setAllowLong(false);
      setRestored({ kind: 'opened', label: opened.label ?? null });
    });
  });

  const result = shown.kind === 'result' ? shown : null;
  const count = result?.result.count ?? 0;

  const commit = useCallback(
    (action: QueryResultPayload['action']): void => {
      const s = latest.current;
      if (!/\S/.test(s.document) || s.document.length > MAX_DOCUMENT) return;
      void recorder.commit(resultDraft(words.current, s, action, count));
    },
    [recorder, count],
  );
  const onTaken = useCallback((action: Taken) => commit(action), [commit]);

  const selectError = (start: number, end: number): void => {
    const el = queryField.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(start, end);
  };

  const goToDocument = (error: JsonErrorInfo): void => {
    const el = documentField.current;
    if (!el) return;
    // Focus and caret on the place; the field scrolls to its line (a third from the top), as the JSON tool does.
    el.focus();
    el.setSelectionRange(error.offset, error.offset);
    const height = Number.parseFloat(getComputedStyle(el).lineHeight) || 20;
    el.scrollTop = Math.max(0, (error.line - 1) * height - el.clientHeight / 3);
  };

  const queryError = parsed && !parsed.ok ? parsed.error : null;
  const currentDocError = docError && docError.docId === docId ? docError.error : null;

  const num = (n: number): string => formatNumber(n, undefined, locale);
  let status = '';
  if (result && (request || keep)) {
    if (queryError)
      status =
        count === 0
          ? TEXT.status.staleQueryNone(shortQuery(result.query))
          : TEXT.status.staleQuery(countInline(TEXT, count), shortQuery(result.query));
    else if (currentDocError)
      status = count === 0 ? TEXT.status.staleDocumentNone : TEXT.status.staleDocument(countInline(TEXT, count));
    else status = countWords(TEXT, count);
  }

  const documentNotes =
    result && result.docId === docId && !currentDocError
      ? result.result.facts
        ? documentWords(TEXT, result.result.facts)
        : result.result.notes
      : [];
  const resultLines: string[] = [];
  if (result) {
    if (count > MAX_ROWS) resultLines.push(TEXT.status.shownRows(num(MAX_ROWS), count));
    if (count > 0 && !result.result.valuesComplete) resultLines.push(TEXT.status.valuesTooLarge(MAX_COPY));
    if (count > 0 && result.result.paths === null) resultLines.push(TEXT.status.pathsTooLarge(MAX_COPY));
    if (result.result.lonePath) resultLines.push(TEXT.status.lonePath);
  }
  const restoredText = restored
    ? restored.kind === 'opened'
      ? restored.label !== null
        ? TEXT.restore.opened(restored.label)
        : TEXT.restore.openedUnnamed
      : restored.reason === 'locked'
        ? TEXT.restore.locked
        : restored.reason === 'newer-schema'
          ? TEXT.restore.newerSchema
          : TEXT.restore.failed
    : null;
  const stoppedFor = (ms: number): string =>
    ms === TIMEOUT_MS ? TEXT.status.oneSecond : TEXT.status.seconds(ms / 1000);
  const rows = result?.result.rows ?? [];
  const values = result?.result.values ?? '';

  return (
    <div className="flex flex-col gap-3">
      {restoredText && <ToolMessage data-restored>{restoredText}</ToolMessage>}

      <ToolPane label={TEXT.fields.query} htmlFor="json-query-query">
        <Input
          ref={queryField}
          id="json-query-query"
          className="font-mono text-code"
          spellCheck={false}
          autoComplete="off"
          placeholder="$.store.book[?@.price < 10].title"
          value={query}
          onChange={e => edit({ query: e.target.value })}
          aria-invalid={queryError ? true : undefined}
          aria-describedby="json-query-hint json-query-message"
        />
        <p id="json-query-hint" className="m-0 text-sm text-muted-foreground">
          {TEXT.hint}
        </p>
        {/* Live while typing: read out politely (status), not as an alert on every keystroke (the recipe, §5). */}
        <ToolMessage id="json-query-message" tone={queryError ? 'error' : 'note'} role="status" data-field="query">
          {queryError ? (
            queryError.start < 0 ? (
              queryErrorWords(TEXT, locale, queryError)
            ) : (
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-left whitespace-normal text-destructive"
                data-part="error"
                onClick={() => selectError(queryError.start, queryError.end)}>
                <CircleAlertIcon aria-hidden="true" />
                {queryErrorWords(TEXT, locale, queryError)}
              </Button>
            )
          ) : (
            notes.map(note => patternWords(TEXT, note)).join(' ') || ' '
          )}
        </ToolMessage>
        {queryError && queryError.start >= 0 && <Echo query={query} error={queryError} />}
      </ToolPane>

      {shown.kind === 'stopped' && request ? (
        <div className="flex flex-wrap items-center gap-2" data-stopped>
          <ToolMessage tone="error">{TEXT.status.stopped(stoppedFor(shown.ms))}</ToolMessage>
          {!allowLong && (
            <Button variant="outline" size="sm" onClick={() => setAllowLong(true)}>
              {TEXT.allow(LONG_TIMEOUT_MS / 1000)}
            </Button>
          )}
          {slow && <span className="text-sm text-muted-foreground">{TEXT.running}</span>}
        </div>
      ) : shown.kind === 'failed' && request ? (
        <ToolMessage tone="error" data-failed>
          {TEXT.status.crashed(shown.message.replace(/\.$/, ''))}
        </ToolMessage>
      ) : shown.kind === 'refused' && request ? (
        <ToolMessage tone="error" data-refused>
          {refusalWords(TEXT, locale, shown)}
        </ToolMessage>
      ) : (
        <p role="status" className="m-0 flex min-h-5 items-center gap-2 text-sm" data-status data-doc="status">
          <span>{status}</span>
          {slow && <span className="text-muted-foreground">{TEXT.running}</span>}
        </p>
      )}

      <ToolPanes>
        <ToolPane label={TEXT.fields.document} htmlFor="json-query-document">
          <InputField
            ref={documentField}
            id="json-query-document"
            className="h-90 resize-y font-mono text-code field-sizing-fixed [tab-size:4]"
            spellCheck={false}
            placeholder='{"store": {"book": [{"title": "Sayings of the Century", "price": 8.95}]}}'
            value={document}
            onValueChange={next => edit({ document: next })}
          />
          <ToolMessage
            tone={tooLong || currentDocError ? 'error' : 'note'}
            role="status"
            data-field="document"
            data-doc="document-note">
            {tooLong ? (
              TEXT.status.documentTooLong(MAX_DOCUMENT)
            ) : currentDocError ? (
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-left whitespace-normal text-destructive"
                data-part="document-error"
                onClick={() => goToDocument(currentDocError)}>
                <CircleAlertIcon aria-hidden="true" />
                {TEXT.status.documentError(currentDocError.line, currentDocError.column, currentDocError.message)}
              </Button>
            ) : (
              documentNotes.join(' ') || ' '
            )}
          </ToolMessage>
        </ToolPane>
        <ToolPane
          label={TEXT.fields.results}
          actions={
            <>
              <CopyButton
                label={TEXT.options.copyValues}
                value={result && result.result.valuesComplete ? values : ''}
                onCopied={() => commit('copy-values')}
              />
              <CopyButton
                label={TEXT.options.copyPaths}
                value={result?.result.paths ?? ''}
                onCopied={() => commit('copy-paths')}
              />
            </>
          }>
          {rows.length > 0 && (
            <div className="max-h-90 overflow-y-auto" data-part="results">
              <Table aria-label={TEXT.fields.results}>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">#</TableHead>
                    <TableHead>{TEXT.table.path}</TableHead>
                    <TableHead>{TEXT.table.value}</TableHead>
                    <TableHead className="w-16">
                      <span className="sr-only">{TEXT.table.copy}</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="font-mono text-code">
                  <ResultRows rows={rows} values={values} onTaken={onTaken} />
                </TableBody>
              </Table>
            </div>
          )}
          <ToolMessage role="status" data-field="results">
            {resultLines.join(' ') || ' '}
          </ToolMessage>
        </ToolPane>
      </ToolPanes>
    </div>
  );
};

const JsonQueryTool = (props: ToolProps): ReactElement => (
  <ToolLanguage host={props.host}>
    <JsonQueryBody {...props} />
  </ToolLanguage>
);

export default JsonQueryTool;
