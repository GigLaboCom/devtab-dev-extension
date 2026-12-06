/**
 * The JSON and CSV tool's page (docs/tools/specs/json-csv.md §8): the direction, the delimiter, Header row, Swap and
 * Open file on the first line; the direction's options on the second; input and result side by side, the input's
 * state under it (an error is a link to its place) and the notes under the result. Up to LIVE_INPUT characters the
 * result follows every change, computed on the page; above it Run (or Ctrl+Enter) converts in the tool's worker
 * (runner.ts); above MAX_INPUT the input is refused (§12). A text too large for the input field stays in memory behind
 * a card; a result too large for the result field is a summary with Copy and Save (§3).
 *
 * It records into the tool history through its host: an edit snapshot with its result when the input or an option
 * changes (`change`), and a commit when the result is taken — Copy, Save, Swap — both only for an input up to
 * RECORD_LIMIT characters (entries.ts: a larger table is not recorded at all). An entry the host asks to open comes
 * back as the input, the direction and every option (for the visit). The direction and the options the person
 * chooses are saved parameters (settings.ts); a paste or an opened file chooses the direction for the visit only. The
 * page frame is the host's.
 */
import { convertWithSize, sameJob } from './conversion';
import { draftOf, isDirection, isLayout, readEntry } from './entries';
import { jsonCsvHistory } from './history';
import { createRunner } from './runner';
import { jsonCsvSettings, nameOfDelimiter, optionsOfSaved, savedOfOptions } from './settings';
import { WORDS, errorWords, megabytesWords, noteWords, tableWords } from './text';
import { useLocale, useText } from '@workspace/i18n/react';
import {
  LIVE_INPUT,
  MAX_INPUT,
  SHOW_RESULT_CHARS,
  SHOW_RESULT_LINES,
  decodeTextFile,
  detectCsv,
  measureText,
  withBom,
} from '@workspace/tool-logic-json-csv';
import { ToolLanguage, useRestore, useSavedSettings, useToolHistory } from '@workspace/tools-host';
import { Button } from '@workspace/ui/button';
import { Checkbox } from '@workspace/ui/checkbox';
import { CopyButton } from '@workspace/ui/copy-button';
import { Label } from '@workspace/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { Textarea } from '@workspace/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { ToolMessage, ToolOptions, ToolPane, ToolPanes } from '@workspace/ui/tool-page';
import { CircleAlertIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ConvertJob, Done } from './conversion';
import type { JsonCsvOptionsPayload, JsonCsvPayload } from './history';
import type { JsonCsvSettings } from './settings';
import type { Delimiter, Layout, ToCsvOptions, ToJsonOptions } from '@workspace/tool-logic-json-csv';
import type { ToolProps } from '@workspace/tools-host';
import type { ReactElement, ReactNode } from 'react';

const DELIMITER_ITEMS: Array<{ value: 'comma' | 'semicolon' | 'tab' | 'pipe'; delimiter: Delimiter }> = [
  { value: 'comma', delimiter: ',' },
  { value: 'semicolon', delimiter: ';' },
  { value: 'tab', delimiter: '\t' },
  { value: 'pipe', delimiter: '|' },
];
const valueOfDelimiter = (d: Delimiter | 'auto'): string =>
  d === 'auto' ? 'auto' : DELIMITER_ITEMS.find(i => i.delimiter === d)!.value;
const delimiterOfValue = (v: string): Delimiter | 'auto' | null =>
  v === 'auto' ? 'auto' : (DELIMITER_ITEMS.find(i => i.value === v)?.delimiter ?? null);

const LAYOUTS: Array<{ value: Layout; key: 'two' | 'four' | 'tab' | 'minify' }> = [
  { value: 2, key: 'two' },
  { value: 4, key: 'four' },
  { value: 'tab', key: 'tab' },
  { value: 'minify', key: 'minify' },
];
const EMPTY_ITEMS: ReadonlyArray<ToJsonOptions['empty']> = ['null', 'string', 'omit'];

/** What went wrong opening a file or running, as data: the words come with the language. */
type Problem = { kind: 'fileTooLarge' } | { kind: 'notUtf8' } | { kind: 'stopped'; detail: string };
type Restored =
  { kind: 'refused'; reason: 'locked' | 'newer-schema' | 'failed' } | { kind: 'opened'; label: string | null } | null;
const ACCEPT = '.json,.csv,.tsv,.txt,application/json,text/csv';

/** A text that does not go into the input field (§3): it stays in memory, the card shows its name and size. */
interface LoadedFile {
  name: string;
  bytes: number;
  text: string;
}

/** Does a text go into a field (§3, §12): up to SHOW_RESULT_CHARS characters and SHOW_RESULT_LINES lines. */
const fitsField = (text: string, lines?: number): boolean =>
  text.length <= SHOW_RESULT_CHARS && (lines ?? measureText(text).lines) <= SHOW_RESULT_LINES;

const save = (text: string, name: string, type: string): void => {
  if (typeof URL.createObjectURL !== 'function') return;
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** A checkbox with its label on one line of the options. */
const Option = ({
  id,
  checked,
  onChange,
  children,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}): ReactElement => (
  <div className="ml-2 flex items-center gap-2">
    <Checkbox id={id} checked={checked} onCheckedChange={value => onChange(value === true)} />
    <Label htmlFor={id} className="font-normal">
      {children}
    </Label>
  </div>
);

const JsonCsvBody = ({ input: initial, host, restore }: ToolProps): ReactElement => {
  const TEXT = useText(WORDS);
  const locale = useLocale();
  // What records reads the words through a ref: a change of the language is not an edit.
  const words = useRef(TEXT);
  words.current = TEXT;
  const [input, setInput] = useState(initial ?? '');
  const [file, setFile] = useState<LoadedFile | null>(null);
  // Text handed over from the start page was recognised as CSV (detectCsv): it is there to become JSON — for the visit.
  const [opening] = useState<Partial<JsonCsvSettings> | undefined>(() =>
    initial ? { direction: detectCsv(initial) ? 'to-json' : 'to-csv' } : undefined,
  );
  const saved = useSavedSettings(host, 'json-csv', jsonCsvSettings, { opening });
  const { direction, header, toCsv: csv, toJson: json } = useMemo(() => optionsOfSaved(saved.values), [saved.values]);
  /** What went wrong opening a file (too large, not UTF-8) or running. */
  const [message, setMessage] = useState<Problem | null>(null);
  const [restored, setRestored] = useState<Restored>(null);
  /** The last Run's job and what it gave. */
  const [ran, setRan] = useState<{ job: ConvertJob; done: Done } | null>(null);
  const [working, setWorking] = useState<ConvertJob | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const { history, recorder } = useToolHistory(host, 'json-csv', jsonCsvHistory);

  const runner = useMemo(() => createRunner(), []);
  useEffect(() => () => runner.dispose(), [runner]);

  const toCsv = direction === 'to-csv';
  const source = file?.text ?? input;
  const job = useMemo<ConvertJob>(() => {
    if (direction === 'to-csv') {
      const options: ToCsvOptions = {
        delimiter: csv.delimiter,
        header,
        flatten: csv.flatten,
        newline: csv.newline === 'lf' ? '\n' : '\r\n',
        quoteAll: csv.quoteAll,
        protectFormulas: csv.protectFormulas,
      };
      return { direction, text: source, options };
    }
    const options: ToJsonOptions = { ...json, header };
    return { direction, text: source, options };
  }, [direction, source, header, csv, json]);
  const blank = source.trim() === '';
  const tooLarge = source.length > MAX_INPUT;
  const large = !tooLarge && source.length > LIVE_INPUT;

  // Live up to LIVE_INPUT: the result follows every change, on the page (a few milliseconds, §12).
  const live = useMemo(() => (blank || tooLarge || large ? null : convertWithSize(job)), [job, blank, tooLarge, large]);
  const current = live ?? (ran && sameJob(ran.job, job) ? ran.done : null);

  // A change while Run is under way makes it out of date: stop it.
  useEffect(() => {
    if (working && !sameJob(working, job)) {
      runner.cancel();
      setWorking(null);
    }
  }, [job, working, runner]);

  /** What an entry keeps besides the texts: the direction and every option. */
  const kept = useMemo<JsonCsvOptionsPayload>(
    () => ({ direction, header, toCsv: csv, toJson: json }),
    [direction, header, csv, json],
  );

  // A person's edit — or the text handed over from the start page — is recorded with its result; opening an entry is not.
  const edited = useRef(Boolean(initial));
  useEffect(() => {
    if (!edited.current || !current) return;
    const draft = draftOf(words.current, job, current, kept);
    if (draft) recorder.change(draft);
    // A change of the language rewords the label but is not an edit: it records nothing.
  }, [recorder, job, current, kept]);

  const edit = (apply: () => void): void => {
    edited.current = true;
    setRestored(null);
    setMessage(null);
    apply();
  };
  /** The person changed a parameter: shown and saved. */
  const change = (patch: Partial<JsonCsvSettings>): void => edit(() => saved.set(patch));

  const take = (action: NonNullable<JsonCsvPayload['action']>): void => {
    if (!current) return;
    const draft = draftOf(words.current, job, current, kept, action);
    if (draft) void recorder.commit(draft);
  };

  const run = useCallback((): void => {
    if (!large || working) return;
    const next = job;
    setWorking(next);
    runner.run(next).then(
      done => {
        if (!done) return;
        setRan({ job: next, done });
        setWorking(null);
      },
      (error: unknown) => {
        // The worker died (out of memory, a crash): no result and no place, only why.
        setWorking(null);
        setMessage({ kind: 'stopped', detail: error instanceof Error ? error.message : String(error) });
      },
    );
  }, [large, working, job, runner]);

  /** A text goes into the field, or behind a card when the field would not take it (§3). */
  const place = (text: string, name: string, bytes: number): void => {
    if (fitsField(text)) {
      setFile(null);
      setInput(text);
    } else {
      setFile({ name, bytes, text });
      setInput('');
    }
  };

  const openFile = async (picked: File): Promise<void> => {
    if (picked.size > MAX_INPUT) {
      edit(() => setMessage({ kind: 'fileTooLarge' }));
      return;
    }
    const decoded = decodeTextFile(new Uint8Array(await picked.arrayBuffer()));
    if (!decoded.ok) {
      edit(() => setMessage({ kind: 'notUtf8' }));
      return;
    }
    const name = picked.name.toLowerCase();
    edit(() => {
      place(decoded.text, picked.name, picked.size);
      // The file's extension chose these, not the person: for the visit.
      if (name.endsWith('.json')) saved.visit({ direction: 'to-csv' });
      else if (name.endsWith('.csv')) saved.visit({ direction: 'to-json' });
      else if (name.endsWith('.tsv')) saved.visit({ direction: 'to-json', jsonDelimiter: 'tab' });
    });
  };

  useRestore(history, restore, opened => {
    if (!opened.ok) {
      setRestored({
        kind: 'refused',
        reason: opened.reason === 'locked' || opened.reason === 'newer-schema' ? opened.reason : 'failed',
      });
      return;
    }
    const entry = readEntry(opened.entry.kind, opened.payload);
    void (opened.blobs.input?.text() ?? Promise.resolve('')).then(text => {
      edited.current = false;
      setMessage(null);
      place(text, 'History entry', measureText(text).bytes);
      saved.visit(savedOfOptions(entry));
      setRestored({ kind: 'opened', label: opened.label ?? null });
    });
  });

  const goTo = (offset: number, line: number): void => {
    const el = field.current;
    if (!el) return;
    // Focus and caret on the place; the field scrolls to its line (a third from the top).
    el.focus();
    el.setSelectionRange(offset, offset);
    const height = Number.parseFloat(getComputedStyle(el).lineHeight) || 20;
    el.scrollTop = Math.max(0, (line - 1) * height - el.clientHeight / 3);
  };

  const result = current?.result ?? null;
  const output = result?.ok ? result.text : '';
  const fits = !current?.size || fitsField(output, current.size.lines);
  const notes = result?.ok ? noteWords(TEXT, result.notes) : [];
  const taken = output !== '';

  const swap = (): void => {
    if (!result?.ok || output === '') return;
    take('swap');
    const next = output;
    const used = 'delimiter' in result.notes ? result.notes.delimiter : csv.delimiter;
    edit(() => {
      place(next, toCsv ? 'converted.csv' : 'converted.json', measureText(next).bytes);
      // Swap is the person's choice: the new direction and the delimiter it hands over are saved.
      if (toCsv) {
        // The CSV just written goes back with the delimiter it was written with.
        saved.set({ direction: 'to-json', jsonDelimiter: nameOfDelimiter(csv.delimiter) });
      } else {
        saved.set({ direction: 'to-csv', csvDelimiter: nameOfDelimiter(used) });
      }
    });
  };

  const saveName = toCsv ? (csv.delimiter === '\t' ? 'converted.tsv' : 'converted.csv') : 'converted.json';
  const saveType = toCsv ? (csv.delimiter === '\t' ? 'text/tab-separated-values' : 'text/csv') : 'application/json';

  let status: ReactElement | string = ' ';
  let tone: 'error' | 'note' | 'success' = 'note';
  if (message)
    [status, tone] = [
      message.kind === 'fileTooLarge'
        ? TEXT.status.fileTooLarge(MAX_INPUT)
        : message.kind === 'notUtf8'
          ? TEXT.status.notUtf8
          : TEXT.status.stopped(message.detail),
      'error',
    ];
  else if (blank) status = ' ';
  else if (tooLarge) [status, tone] = [TEXT.status.tooLarge(MAX_INPUT), 'error'];
  else if (!result) status = TEXT.status.large;
  else if (!result.ok) {
    const { line, column, offset } = result.error;
    const sentence = TEXT.status.errorAt(line, column, errorWords(TEXT, result.error));
    tone = 'error';
    status = file ? (
      <span className="inline-flex items-center gap-1" data-part="error">
        <CircleAlertIcon aria-hidden="true" className="size-4" />
        {sentence}
      </span>
    ) : (
      <Button
        variant="link"
        size="sm"
        className="h-auto p-0 text-destructive"
        data-part="error"
        onClick={() => goTo(offset, line)}>
        <CircleAlertIcon aria-hidden="true" />
        {sentence}
      </Button>
    );
  } else
    [status, tone] = [
      'protectedCells' in result.notes
        ? TEXT.status.validJson
        : TEXT.status.validCsv(tableWords(TEXT, result.notes.rows, result.notes.columns)),
      'success',
    ];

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
  const inputName = toCsv ? 'JSON' : 'CSV';
  const outputName = toCsv ? 'CSV' : 'JSON';
  const delimiter = toCsv ? csv.delimiter : json.delimiter;
  const code = 'h-90 resize-y font-mono text-code field-sizing-fixed [tab-size:4]';
  return (
    <div className="flex flex-col gap-3">
      <ToolOptions>
        {large && (
          <Button disabled={working !== null} onClick={run}>
            {working ? TEXT.options.working : TEXT.options.run}
          </Button>
        )}
        <ToggleGroup
          type="single"
          variant="segmented"
          aria-label={TEXT.options.direction}
          value={direction}
          onValueChange={value => {
            if (isDirection(value) && value !== direction) change({ direction: value });
          }}>
          <ToggleGroupItem value="to-csv">JSON → CSV</ToggleGroupItem>
          <ToggleGroupItem value="to-json">CSV → JSON</ToggleGroupItem>
        </ToggleGroup>
        <Label htmlFor="json-csv-delimiter" className="ml-2 text-muted-foreground">
          {TEXT.options.delimiter}
        </Label>
        <Select
          value={valueOfDelimiter(delimiter)}
          onValueChange={value => {
            const next = delimiterOfValue(value);
            if (next === null) return;
            if (toCsv && next !== 'auto') change({ csvDelimiter: nameOfDelimiter(next) });
            else if (!toCsv) change({ jsonDelimiter: next === 'auto' ? 'auto' : nameOfDelimiter(next) });
          }}>
          <SelectTrigger id="json-csv-delimiter" className="min-w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {!toCsv && <SelectItem value="auto">{TEXT.delimiters.auto}</SelectItem>}
            {DELIMITER_ITEMS.map(item => (
              <SelectItem key={item.value} value={item.value}>
                {TEXT.delimiters[item.value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Option id="json-csv-header" checked={header} onChange={v => change({ header: v })}>
          {TEXT.options.header}
        </Option>
        <Button variant="outline" className="ml-auto" disabled={!taken || working !== null} onClick={swap}>
          {TEXT.options.swap}
        </Button>
        <Button variant="outline" onClick={() => picker.current?.click()}>
          {TEXT.options.openFile}
        </Button>
        <input
          ref={picker}
          type="file"
          accept={ACCEPT}
          hidden
          tabIndex={-1}
          aria-hidden="true"
          data-part="file-input"
          onChange={e => {
            const picked = e.target.files?.[0];
            e.target.value = '';
            if (picked) void openFile(picked);
          }}
        />
      </ToolOptions>
      <ToolOptions data-part="direction-options">
        {toCsv ? (
          <>
            <Option id="json-csv-flatten" checked={csv.flatten} onChange={v => change({ csvFlatten: v })}>
              {TEXT.options.flatten}
            </Option>
            <Label htmlFor="json-csv-newline" className="ml-2 text-muted-foreground">
              {TEXT.options.lineBreaks}
            </Label>
            <Select
              value={csv.newline}
              onValueChange={value => {
                if (value === 'crlf' || value === 'lf') change({ csvNewline: value });
              }}>
              <SelectTrigger id="json-csv-newline" className="min-w-20">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="crlf">CRLF</SelectItem>
                <SelectItem value="lf">LF</SelectItem>
              </SelectContent>
            </Select>
            <Option id="json-csv-quote-all" checked={csv.quoteAll} onChange={v => change({ csvQuoteAll: v })}>
              {TEXT.options.quoteAll}
            </Option>
            <Option
              id="json-csv-formulas"
              checked={csv.protectFormulas}
              onChange={v => change({ csvProtectFormulas: v })}>
              {TEXT.options.protect}
            </Option>
            <Option id="json-csv-bom" checked={csv.bom} onChange={v => change({ csvBom: v })}>
              {TEXT.options.bom}
            </Option>
          </>
        ) : (
          <>
            <Option id="json-csv-types" checked={json.detectTypes} onChange={v => change({ jsonDetectTypes: v })}>
              {TEXT.options.detectTypes}
            </Option>
            <Label htmlFor="json-csv-empty" className="ml-2 text-muted-foreground">
              {TEXT.options.emptyCells}
            </Label>
            <Select
              value={json.empty}
              onValueChange={value => {
                const next = EMPTY_ITEMS.find(i => i === value);
                if (next) change({ jsonEmpty: next });
              }}>
              <SelectTrigger id="json-csv-empty" className="min-w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EMPTY_ITEMS.map(item => (
                  <SelectItem key={item} value={item}>
                    {TEXT.empties[item]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Option id="json-csv-nest" checked={json.nest} onChange={v => change({ jsonNest: v })}>
              {TEXT.options.nest}
            </Option>
            <Label htmlFor="json-csv-indent" className="ml-2 text-muted-foreground">
              {TEXT.options.indent}
            </Label>
            <Select
              value={String(json.layout)}
              onValueChange={value => {
                const next = value === 'tab' || value === 'minify' ? value : Number(value);
                if (isLayout(next)) change({ jsonIndent: next });
              }}>
              <SelectTrigger id="json-csv-indent" className="min-w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LAYOUTS.map(item => (
                  <SelectItem key={String(item.value)} value={String(item.value)}>
                    {TEXT.layouts[item.key]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        )}
      </ToolOptions>

      {restoredText && <ToolMessage data-restored>{restoredText}</ToolMessage>}
      <ToolPanes>
        <ToolPane label={inputName} htmlFor={file ? undefined : 'json-csv-input'}>
          {file ? (
            <div
              className="flex h-90 flex-col items-start justify-center gap-2 rounded-md border border-dashed border-border px-4"
              data-part="file">
              <p className="m-0 font-mono text-code">{`${file.name} — ${megabytesWords(TEXT, locale, file.bytes)}`}</p>
              <Button variant="ghost" size="sm" onClick={() => edit(() => setFile(null))}>
                {TEXT.options.clear}
              </Button>
            </div>
          ) : (
            <Textarea
              ref={field}
              id="json-csv-input"
              data-doc="input"
              className={code}
              spellCheck={false}
              placeholder={toCsv ? '[{"id": 1, "name": "Ann"}]' : 'id,name\n1,Ann'}
              value={input}
              onChange={e => {
                const next = e.target.value;
                edit(() => setInput(next));
              }}
              onKeyDown={e => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && large) {
                  e.preventDefault();
                  run();
                }
              }}
            />
          )}
          {/* Changes while typing: read out politely (status), never as an alert on every keystroke. */}
          <ToolMessage tone={tone} role="status" data-part="status" data-doc="status">
            {status}
          </ToolMessage>
        </ToolPane>
        <ToolPane
          label={outputName}
          htmlFor={fits ? 'json-csv-output' : undefined}
          doc="result"
          actions={
            <>
              <CopyButton value={output} onCopied={() => take('copy')} />
              <Button
                variant="ghost"
                size="sm"
                disabled={!taken}
                onClick={() => {
                  save(toCsv && csv.bom ? withBom(output) : output, saveName, saveType);
                  take('save');
                }}>
                {TEXT.options.save}
              </Button>
            </>
          }>
          {fits ? (
            <Textarea
              id="json-csv-output"
              data-doc="result"
              className={code}
              spellCheck={false}
              readOnly
              value={output}
            />
          ) : (
            <p className="m-0 text-sm text-muted-foreground" data-part="summary">
              {TEXT.summary.result(megabytesWords(TEXT, locale, current!.size!.bytes), current!.size!.lines)}
            </p>
          )}
          {notes.length === 0 ? (
            <ToolMessage data-part="note" />
          ) : (
            notes.map(note => (
              <ToolMessage key={note} data-part="note">
                {note}
              </ToolMessage>
            ))
          )}
        </ToolPane>
      </ToolPanes>
    </div>
  );
};

const JsonCsvTool = (props: ToolProps): ReactElement => (
  <ToolLanguage host={props.host}>
    <JsonCsvBody {...props} />
  </ToolLanguage>
);

export default JsonCsvTool;
