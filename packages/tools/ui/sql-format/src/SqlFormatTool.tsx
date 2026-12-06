/**
 * The SQL Formatter's page (docs/tools/specs/sql-format.md §8): Dialect, Keyword case, Indent and Layout, Run and
 * Cancel, Open file; the query and the formatted result side by side, the query's state under it (an error is a link to
 * its place) and under the result the line that formatting does not check. Formatting runs in the worker of the chosen
 * dialect (runner.ts, workers.ts): 150 ms after the last edit up to LIVE_INPUT characters, by Run up to MAX_INPUT,
 * refused above (§12); a run past the time limit is stopped. It records into the tool history through its host: an
 * edit snapshot with its result (`change`), and a commit when the result is taken or asked for — Copy, Save, Run; an
 * entry the host asks to open comes back as the query and its options. The page frame is the host's.
 *
 * The four options are saved parameters (settings.ts; docs/tools/settings.md): the tool opens with what the person chose
 * last; an opened entry shows its own options for the visit only. A paste and an opened file bring only the text.
 */
import { entryLabel, excerpt, kindOf, payloadOf } from './entries';
import { sqlFormatHistory } from './history';
import { SqlRunner } from './runner';
import { sqlFormatSettings } from './settings';
import { dialectName, errorWords, indentName, layoutName, sizeWords, WORDS } from './text';
import { startSqlWorker } from './workers';
import { useLocale, useText } from '@workspace/i18n/react';
import {
  DEFAULT_OPTIONS,
  DIALECTS,
  LIVE_INPUT,
  MAX_INPUT,
  SETTLE_MS,
  SHOW_RESULT_CHARS,
  SHOW_RESULT_LINES,
  TIME_LIMIT_MS,
  decodeTextFile,
  isDialect,
  isIndent,
  isKeywordCase,
  isLayout,
} from '@workspace/tool-logic-sql-format';
import { ToolLanguage, useRestore, useSavedSettings, useToolHistory } from '@workspace/tools-host';
import { Button } from '@workspace/ui/button';
import { CopyButton } from '@workspace/ui/copy-button';
import { Label } from '@workspace/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { Textarea } from '@workspace/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { ToolMessage, ToolOptions, ToolPane, ToolPanes } from '@workspace/ui/tool-page';
import { CircleAlertIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SqlFormatPayload } from './entries';
import type { WorkerLike } from './runner';
import type { SqlFormatText } from './text';
import type { SqlDialect, SqlIndent, SqlLayout, SqlOptions, SqlResult } from '@workspace/tool-logic-sql-format';
import type { HistoryDraft, ToolProps } from '@workspace/tools-host';
import type { ReactElement } from 'react';

const ACCEPT = '.sql,text/plain';
const INDENTS: SqlIndent[] = [2, 4, 'tab'];
const LAYOUTS: SqlLayout[] = ['standard', 'tabularLeft', 'tabularRight'];

interface Job {
  text: string;
  options: SqlOptions;
}

interface Done {
  job: Job;
  result: SqlResult;
}

const lineCount = (text: string): number => {
  let lines = 1;
  for (let i = text.indexOf('\n'); i !== -1; i = text.indexOf('\n', i + 1)) lines++;
  return lines;
};

const sqlBlob = (value: string): Blob => new Blob([value], { type: 'application/sql' });

const draftOf = (TEXT: SqlFormatText, done: Done, action?: SqlFormatPayload['action']): HistoryDraft | null => {
  const { job, result } = done;
  if (job.text.trim() === '') return null;
  const payload = payloadOf(job.options, result, action);
  const output = result.ok ? result.text : '';
  return {
    kind: kindOf(job.text),
    payload,
    label: entryLabel(TEXT, payload, job.text.length),
    text: excerpt(job.text, output),
    blobs: output === '' ? { input: sqlBlob(job.text) } : { input: sqlBlob(job.text), output: sqlBlob(output) },
  };
};

const save = (text: string): void => {
  if (typeof URL.createObjectURL !== 'function') return;
  const url = URL.createObjectURL(sqlBlob(text));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'formatted.sql';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export interface SqlFormatToolProps extends ToolProps {
  /** Where a dialect's worker comes from: the package's files by default, a fake in a test. */
  startWorker?: (dialect: SqlDialect) => WorkerLike;
}

const SqlFormatBody = ({
  input: initial,
  host,
  restore,
  startWorker = startSqlWorker,
}: SqlFormatToolProps): ReactElement => {
  const TEXT = useText(WORDS);
  const locale = useLocale();
  // The words are read through a ref where they must not restart work: a change of language is not an edit.
  const words = useRef(TEXT);
  words.current = TEXT;
  const [input, setInput] = useState(initial ?? '');
  const saved = useSavedSettings(host, 'sql-format', sqlFormatSettings);
  const { dialect, keywordCase, indent: chosenIndent, layout } = saved.values;
  // §5 п. 3: Tabular aligns with spaces — a Tab kept with it (a record written elsewhere) is shown and used as 2 spaces.
  const options = useMemo<SqlOptions>(
    () => ({
      dialect,
      keywordCase,
      indent: layout !== 'standard' && chosenIndent === 'tab' ? 2 : chosenIndent,
      layout,
    }),
    [dialect, keywordCase, chosenIndent, layout],
  );
  const [done, setDone] = useState<Done | null>(null);
  const [working, setWorking] = useState<Job | null>(null);
  const [loading, setLoading] = useState<SqlDialect | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [restored, setRestored] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const { history, recorder } = useToolHistory(host, 'sql-format', sqlFormatHistory);

  const runner = useMemo(() => new SqlRunner(startWorker, { onLoading: setLoading }), [startWorker]);
  useEffect(() => () => runner.dispose(), [runner]);

  const job = useMemo<Job>(() => ({ text: input, options }), [input, options]);
  const blank = input.trim() === '';
  const tooLarge = input.length > MAX_INPUT;
  const large = !tooLarge && input.length > LIVE_INPUT;

  // Run (and the history's commit of it) is remembered per job: its result is committed once it is there.
  const ran = useRef<Job | null>(null);
  const latest = useRef<Job | null>(null);
  const start = useCallback(
    (next: Job, shown: boolean): void => {
      latest.current = next;
      if (shown) setWorking(next);
      void runner.run(next.text, next.options, { restart: shown }).then(outcome => {
        if (latest.current !== next || outcome.kind === 'cancelled') return;
        setWorking(null);
        if (outcome.kind === 'done') {
          setMessage(null);
          setDone({ job: next, result: outcome.result });
        } else {
          setDone(null);
          setMessage(
            outcome.kind === 'timeout'
              ? words.current.messages.timedOut(TIME_LIMIT_MS / 1000)
              : words.current.messages.stopped(outcome.message),
          );
        }
      });
    },
    [runner],
  );

  const cancel = useCallback((): void => {
    runner.cancel();
    latest.current = null;
    ran.current = null;
    setWorking(null);
  }, [runner]);

  // Live: 150 ms after the last edit, up to LIVE_INPUT. A large input waits for Run; an edit stops a Run under way.
  const runOnce = useRef(false);
  useEffect(() => {
    if (working && working !== job) cancel();
    if (blank || tooLarge || large) {
      if (runOnce.current && large) start(job, true);
      runOnce.current = false;
      if (blank || tooLarge) {
        runner.cancel();
        latest.current = null;
      }
      return;
    }
    runOnce.current = false;
    const timer = setTimeout(() => start(job, false), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [job, blank, tooLarge, large, working, start, cancel, runner]);

  const cancelButton = useRef<HTMLButtonElement>(null);
  const focusCancel = useRef(false);
  useEffect(() => {
    if (working && focusCancel.current) cancelButton.current?.focus();
    focusCancel.current = false;
  }, [working]);

  const run = (): void => {
    if (blank || tooLarge) return;
    ran.current = job;
    start(job, large);
  };

  const current = done && done.job === job ? done.result : null;
  // While a small input settles, the previous result stays (no flicker); a large one waits for Run.
  const shown = current ?? (!blank && !tooLarge && !large && done ? done.result : null);
  const stale = shown !== null && shown !== current;
  const output = !blank && shown?.ok ? shown.text : '';
  const fits = useMemo(() => output.length <= SHOW_RESULT_CHARS && lineCount(output) <= SHOW_RESULT_LINES, [output]);
  const summary = useMemo(
    () =>
      fits
        ? ''
        : TEXT.panes.summary(sizeWords(TEXT, new TextEncoder().encode(output).length, locale), lineCount(output)),
    [fits, output, TEXT, locale],
  );

  // A person's edit (or text handed over from the start page) is recorded once its result is there; a Run at once.
  const edited = useRef(Boolean(initial));
  useEffect(() => {
    if (!done) return;
    if (ran.current === done.job) {
      ran.current = null;
      const draft = draftOf(words.current, done, 'run');
      if (draft) void recorder.commit(draft);
      return;
    }
    if (!edited.current) return;
    const draft = draftOf(words.current, done);
    if (draft) recorder.change(draft);
  }, [recorder, done]);

  const edit = (apply: () => void): void => {
    edited.current = true;
    setRestored(null);
    setMessage(null);
    apply();
  };

  // The option the person chose: shown and saved.
  const setOption = (patch: Partial<SqlOptions>): void =>
    edit(() => {
      const change = { ...patch };
      // §5 п. 3: Tabular aligns with spaces; Tab is not offered with it. The Indent it resets is saved as well.
      if ((change.layout ?? layout) !== 'standard' && (change.indent ?? chosenIndent) === 'tab') change.indent = 2;
      saved.set(change);
    });

  const take = (action: 'copy' | 'save'): void => {
    if (!current || !done) return;
    const draft = draftOf(TEXT, done, action);
    if (draft) void recorder.commit(draft);
  };

  const openFile = async (file: File): Promise<void> => {
    // UTF-8 takes up to 3 bytes for a character of the BMP: a larger file cannot fit the limit in characters.
    if (file.size > MAX_INPUT * 3) {
      edit(() => setMessage(TEXT.messages.tooLarge(MAX_INPUT)));
      return;
    }
    const decoded = decodeTextFile(new Uint8Array(await file.arrayBuffer()));
    if (!decoded.ok) {
      edit(() => setMessage(TEXT.messages.notUtf8));
      return;
    }
    if (decoded.text.length > MAX_INPUT) {
      edit(() => setMessage(TEXT.messages.tooLarge(MAX_INPUT)));
      return;
    }
    edit(() => {
      setInput(decoded.text);
      // Opening a file is an explicit action: a large one is formatted at once.
      runOnce.current = true;
    });
  };

  useRestore(history, restore, opened => {
    if (!opened.ok) {
      setRestored(
        opened.reason === 'locked'
          ? TEXT.restore.locked
          : opened.reason === 'newer-schema'
            ? TEXT.restore.newerSchema
            : TEXT.restore.failed,
      );
      return;
    }
    const p = (opened.payload ?? {}) as Partial<SqlFormatPayload>;
    void (opened.blobs.input?.text() ?? Promise.resolve('')).then(text => {
      edited.current = false;
      ran.current = null;
      setMessage(null);
      setInput(text);
      const layout = isLayout(p.layout) ? p.layout : DEFAULT_OPTIONS.layout;
      const indent = isIndent(p.indent) ? p.indent : DEFAULT_OPTIONS.indent;
      // The entry's options for this visit; what is saved stays as it was.
      saved.visit({
        dialect: isDialect(p.dialect) ? p.dialect : DEFAULT_OPTIONS.dialect,
        keywordCase: isKeywordCase(p.keywordCase) ? p.keywordCase : DEFAULT_OPTIONS.keywordCase,
        indent: layout !== 'standard' && indent === 'tab' ? 2 : indent,
        layout,
      });
      runOnce.current = true;
      setRestored(TEXT.restore.opened(opened.label ?? TEXT.restore.anEntry));
    });
  });

  const goTo = (offset: number): void => {
    const el = field.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(offset, offset);
  };

  let status: ReactElement | string = ' ';
  let tone: 'error' | 'note' = 'note';
  const pending = latest.current !== null && runner.busy;
  if (message) [status, tone] = [message, 'error'];
  else if (blank) status = ' ';
  else if (tooLarge) [status, tone] = [TEXT.messages.tooLarge(MAX_INPUT), 'error'];
  else if (loading && (pending || working)) status = TEXT.messages.loading(dialectName(TEXT, loading));
  else if (working) status = TEXT.messages.formatting;
  else if (large && !current) status = TEXT.messages.large;
  else if (shown && !shown.ok) {
    tone = 'error';
    const error = shown.error;
    status =
      'offset' in error ? (
        <Button
          variant="link"
          size="sm"
          className="h-auto max-w-full p-0 text-left whitespace-normal text-destructive"
          data-part="error"
          data-doc="error"
          onClick={() => goTo(error.offset)}>
          <CircleAlertIcon aria-hidden="true" />
          {errorWords(TEXT, error)}
        </Button>
      ) : (
        errorWords(TEXT, error)
      );
  }

  const code = 'h-90 resize-y font-mono text-code field-sizing-fixed [tab-size:4]';
  const taken = current?.ok === true && output !== '';
  const tabular = options.layout !== 'standard';
  return (
    <div className="flex flex-col gap-3">
      <ToolOptions>
        <Label htmlFor="sql-format-dialect" className="text-muted-foreground">
          {TEXT.options.dialect}
        </Label>
        <Select
          value={options.dialect}
          onValueChange={value => {
            if (isDialect(value) && value !== options.dialect) setOption({ dialect: value });
          }}>
          <SelectTrigger id="sql-format-dialect" className="min-w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DIALECTS.map(d => (
              <SelectItem key={d} value={d}>
                {dialectName(TEXT, d)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span id="sql-format-case-label" className="cn-label ml-2 text-muted-foreground">
          {TEXT.options.keywordCase}
        </span>
        <ToggleGroup
          type="single"
          variant="segmented"
          aria-labelledby="sql-format-case-label"
          value={options.keywordCase}
          onValueChange={value => {
            if (isKeywordCase(value) && value !== options.keywordCase) setOption({ keywordCase: value });
          }}>
          {(['upper', 'lower', 'preserve'] as const).map(c => (
            <ToggleGroupItem key={c} value={c}>
              {TEXT.keywordCases[c]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Label htmlFor="sql-format-indent" className="ml-2 text-muted-foreground">
          {TEXT.options.indent}
        </Label>
        <Select
          value={String(options.indent)}
          onValueChange={value => {
            const next = value === 'tab' ? value : Number(value);
            if (isIndent(next)) setOption({ indent: next });
          }}>
          <SelectTrigger id="sql-format-indent" className="min-w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {INDENTS.map(i => (
              <SelectItem key={String(i)} value={String(i)} disabled={i === 'tab' && tabular}>
                {indentName(TEXT, i)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Label htmlFor="sql-format-layout" className="ml-2 text-muted-foreground">
          {TEXT.options.layout}
        </Label>
        <Select
          value={options.layout}
          onValueChange={value => {
            if (isLayout(value)) setOption({ layout: value });
          }}>
          <SelectTrigger id="sql-format-layout" className="min-w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LAYOUTS.map(l => (
              <SelectItem key={l} value={l}>
                {layoutName(TEXT, l)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {large && !working && (
          <Button
            className="ml-2"
            onClick={() => {
              // The pressed button gives way to Cancel: the focus goes there, so Esc, Enter or Space stop the Run.
              focusCancel.current = true;
              run();
            }}>
            {TEXT.options.run}
          </Button>
        )}
        {working && (
          <Button
            ref={cancelButton}
            variant="outline"
            className="ml-2"
            onClick={cancel}
            onKeyDown={e => {
              if (e.key === 'Escape') {
                e.preventDefault();
                cancel();
              }
            }}>
            {TEXT.options.cancel}
          </Button>
        )}
        <Button variant="outline" className="ml-auto" onClick={() => picker.current?.click()}>
          {TEXT.options.openFile}
        </Button>
        <input
          ref={picker}
          type="file"
          accept={ACCEPT}
          hidden
          tabIndex={-1}
          aria-hidden="true"
          onChange={e => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void openFile(file);
          }}
        />
      </ToolOptions>

      {restored && <ToolMessage data-restored>{restored}</ToolMessage>}
      <ToolPanes>
        <ToolPane label={TEXT.sql} htmlFor="sql-format-input">
          <Textarea
            ref={field}
            id="sql-format-input"
            data-doc="input"
            className={code}
            spellCheck={false}
            placeholder={TEXT.placeholder}
            value={input}
            onChange={e => {
              const next = e.target.value;
              edit(() => setInput(next));
            }}
            onKeyDown={e => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                run();
              } else if (e.key === 'Escape' && working) {
                e.preventDefault();
                cancel();
              }
            }}
          />
          {/* Changes while typing: read out politely (status), never as an alert. */}
          <ToolMessage tone={tone} role="status" data-part="status" data-doc="status" data-stale={stale || undefined}>
            {status}
          </ToolMessage>
        </ToolPane>
        <ToolPane
          label={TEXT.panes.formatted}
          htmlFor={fits ? 'sql-format-output' : undefined}
          actions={
            <>
              <CopyButton value={taken ? output : ''} onCopied={() => take('copy')} />
              <Button
                variant="ghost"
                size="sm"
                disabled={!taken}
                onClick={() => {
                  save(output);
                  take('save');
                }}>
                {TEXT.options.save}
              </Button>
            </>
          }>
          {fits ? (
            <Textarea id="sql-format-output" className={code} spellCheck={false} readOnly value={output} />
          ) : (
            <p className="m-0 text-sm text-muted-foreground" data-part="summary">
              {summary}
            </p>
          )}
          <ToolMessage role={undefined} data-part="note">
            {TEXT.panes.notChecked}
          </ToolMessage>
        </ToolPane>
      </ToolPanes>
    </div>
  );
};

/** The tool's root: its words in the language its host hands it. */
const SqlFormatTool = (props: SqlFormatToolProps): ReactElement => (
  <ToolLanguage host={props.host}>
    <SqlFormatBody {...props} />
  </ToolLanguage>
);

export default SqlFormatTool;
