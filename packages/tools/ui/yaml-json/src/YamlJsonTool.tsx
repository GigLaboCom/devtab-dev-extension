/**
 * The YAML and JSON tool's page (docs/tools/specs/yaml-json.md §8): the direction, the YAML version and the indent,
 * Swap, Run and Cancel, Open file; input and result side by side, the input's state under it (an error is a link to its
 * place) and the notes under the result. The conversion runs in the tool's worker (conversion.ts): 150 ms after the last
 * edit up to LIVE_INPUT characters, by Run up to MAX_INPUT, refused above (§12). It records into the tool history
 * through its host: an edit snapshot with its result (`change`) and a commit when the result is taken — Copy, Save,
 * Swap; an entry the host asks to open comes back as the input and the options. The page frame is the host's.
 *
 * The direction, the version and both indents are saved parameters (settings.ts; docs/tools/settings.md): the tool
 * opens with what the person chose last. A handed-over text opens YAML → JSON, a file its own direction, an opened
 * entry its own options — for the visit only. Swap is the person's change of direction, saved like any other.
 */
import { createConversion } from './conversion';
import { entryLabel, excerpt, isDirection, isLayout, isVersion, isYamlIndent, kindOf, layoutLabel } from './entries';
import { yamlJsonHistory } from './history';
import { yamlJsonSettings } from './settings';
import { noteWords, reasonWords, WORDS } from './text';
import { formatNumber } from '@workspace/i18n/format';
import { useLocale, useText } from '@workspace/i18n/react';
import {
  ALIAS_BUDGET,
  LIVE_INPUT,
  MAX_DEPTH,
  MAX_INPUT,
  MAX_OUTPUT,
  SETTLE_MS,
  SHOW_RESULT_CHARS,
  SHOW_RESULT_LINES,
  decodeTextFile,
} from '@workspace/tool-logic-yaml-json';
import { ToolLanguage, useRestore, useSavedSettings, useToolHistory } from '@workspace/tools-host';
import { Button } from '@workspace/ui/button';
import { CopyButton } from '@workspace/ui/copy-button';
import { InputField } from '@workspace/ui/input-field';
import { Label } from '@workspace/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { Textarea } from '@workspace/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { ToolMessage, ToolOptions, ToolPane, ToolPanes } from '@workspace/ui/tool-page';
import { CircleAlertIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ConvertJob } from './conversion';
import type { YamlJsonPayload } from './entries';
import type { YamlJsonText } from './text';
import type { ConvertResult, Direction, Layout } from '@workspace/tool-logic-yaml-json';
import type { HistoryDraft, ToolProps } from '@workspace/tools-host';
import type { ReactElement } from 'react';

/** The indents offered; each is named in the tool's language when drawn. */
const JSON_LAYOUTS: readonly Layout[] = [2, 4, 'tab', 'minify'];
const YAML_INDENTS: readonly (2 | 4)[] = [2, 4];

const ACCEPT = '.yaml,.yml,.json,application/json,application/yaml';

interface Done {
  job: ConvertJob;
  result: ConvertResult;
}

const lineCount = (text: string): number => {
  let lines = 1;
  for (let i = text.indexOf('\n'); i !== -1; i = text.indexOf('\n', i + 1)) lines++;
  return lines;
};

const formatSize = (TEXT: YamlJsonText, locale: ReturnType<typeof useLocale>, bytes: number): string => {
  const tenths = (n: number): string => formatNumber(n, { minimumFractionDigits: 1, maximumFractionDigits: 1 }, locale);
  return bytes < 1024
    ? TEXT.messages.bytes(bytes)
    : bytes < 1024 * 1024
      ? TEXT.messages.kilobytes(tenths(bytes / 1024))
      : TEXT.messages.megabytes(tenths(bytes / 1024 / 1024));
};

const typed = (value: string, type: string): Blob => new Blob([value], { type });

const payloadOf = (job: ConvertJob, result: ConvertResult): Omit<YamlJsonPayload, 'action'> => ({
  direction: job.direction,
  version: job.version,
  layout: job.layout,
  indent: job.indent,
  ...(result.ok
    ? { outcome: 'ok', documents: result.notes.documents }
    : {
        outcome: 'error',
        error: { message: result.error.message, line: result.error.line, column: result.error.column },
      }),
});

const draftOf = (TEXT: YamlJsonText, done: Done, action?: YamlJsonPayload['action']): HistoryDraft | null => {
  const { job, result } = done;
  if (job.text.trim() === '') return null;
  const payload: YamlJsonPayload = { ...payloadOf(job, result), ...(action ? { action } : {}) };
  const output = result.ok ? result.text : '';
  const [inType, outType] =
    job.direction === 'yaml-to-json'
      ? ['application/yaml', 'application/json']
      : ['application/json', 'application/yaml'];
  return {
    kind: kindOf(job.direction),
    payload,
    label: entryLabel(TEXT, payload, job.text.length),
    text: excerpt(job.text, output),
    blobs:
      output === ''
        ? { input: typed(job.text, inType) }
        : { input: typed(job.text, inType), output: typed(output, outType) },
  };
};

const save = (text: string, direction: Direction): void => {
  if (typeof URL.createObjectURL !== 'function') return;
  const json = direction === 'yaml-to-json';
  const url = URL.createObjectURL(typed(text, json ? 'application/json' : 'application/yaml'));
  const link = document.createElement('a');
  link.href = url;
  link.download = json ? 'converted.json' : 'converted.yaml';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const YamlJsonBody = ({ input: initial, host, restore }: ToolProps): ReactElement => {
  const TEXT = useText(WORDS);
  const locale = useLocale();
  const [input, setInput] = useState(initial ?? '');
  // Text handed over from the start page was recognised as YAML (detectYaml): it is there to become JSON.
  const saved = useSavedSettings(host, 'yaml-json', yamlJsonSettings, {
    opening: initial ? { direction: 'yaml-to-json' } : undefined,
  });
  const { direction, version, jsonIndent: layout, yamlIndent: indent } = saved.values;
  const [done, setDone] = useState<Done | null>(null);
  const [working, setWorking] = useState<ConvertJob | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [restored, setRestored] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const { history, recorder } = useToolHistory(host, 'yaml-json', yamlJsonHistory);

  // The words are read through a ref where they must not restart work: a change of language is not an edit.
  const words = useRef(TEXT);
  words.current = TEXT;

  const conversion = useMemo(() => createConversion(), []);
  useEffect(() => () => conversion.dispose(), [conversion]);

  const job = useMemo<ConvertJob>(
    () => ({ direction, text: input, version, layout, indent }),
    [direction, input, version, layout, indent],
  );
  const blank = input.trim() === '';
  const tooLarge = input.length > MAX_INPUT;
  const large = !tooLarge && input.length > LIVE_INPUT;

  const latest = useRef<ConvertJob | null>(null);
  const start = useCallback(
    (next: ConvertJob, restart: boolean): void => {
      if (restart) conversion.cancel();
      latest.current = next;
      if (restart) setWorking(next);
      conversion.run(next).then(
        result => {
          if (latest.current !== next || result === null) return;
          setDone({ job: next, result });
          setWorking(null);
        },
        (error: unknown) => {
          if (latest.current !== next) return;
          // The worker died (out of memory, a crash): no result and no place, only why (§15).
          const why = error instanceof Error ? error.message : String(error);
          setMessage(why === '' ? words.current.messages.stoppedPlain : words.current.messages.stopped(why));
          setDone(null);
          setWorking(null);
        },
      );
    },
    [conversion],
  );

  const cancel = useCallback((): void => {
    conversion.cancel();
    latest.current = null;
    setWorking(null);
  }, [conversion]);

  // Live: 150 ms after the last edit, up to LIVE_INPUT. A large input waits for Run; a new edit stops a Run under way.
  const runOnce = useRef(false);
  useEffect(() => {
    if (working && working !== job) cancel();
    if (blank || tooLarge || large) {
      if (runOnce.current && large) start(job, true);
      runOnce.current = false;
      return;
    }
    runOnce.current = false;
    const timer = setTimeout(() => start(job, false), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [job, blank, tooLarge, large, working, start, cancel]);

  const cancelButton = useRef<HTMLButtonElement>(null);
  const focusCancel = useRef(false);
  useEffect(() => {
    if (working && focusCancel.current) cancelButton.current?.focus();
    focusCancel.current = false;
  }, [working]);

  const run = (): void => {
    if (blank || tooLarge) return;
    start(job, large);
  };

  const current = done && done.job === job ? done.result : null;
  // While a small input settles, the previous result stays (no flicker); a large one waits for Run.
  const shown =
    current ?? (!blank && !tooLarge && !large && done && done.job.direction === direction ? done.result : null);
  /** The previous result, shown while the new one is under way (the status says so through `data-stale`). */
  const stale = shown !== null && shown !== current;
  const output = shown?.ok ? shown.text : '';
  const fits = useMemo(() => output.length <= SHOW_RESULT_CHARS && lineCount(output) <= SHOW_RESULT_LINES, [output]);
  const summary = useMemo(
    () =>
      fits
        ? ''
        : TEXT.messages.summary(formatSize(TEXT, locale, new TextEncoder().encode(output).length), lineCount(output)),
    [fits, output, TEXT, locale],
  );
  const notes = shown?.ok && output !== '' ? noteWords(TEXT, shown.notes, direction) : [];

  // A person's edit (or text handed over from the start page) is recorded once its result is there; a change of the
  // host's language is not an edit (the words are read, not followed).
  const edited = useRef(Boolean(initial));
  useEffect(() => {
    if (!edited.current || !done) return;
    const draft = draftOf(words.current, done);
    if (draft) recorder.change(draft);
  }, [recorder, done]);

  const edit = (apply: () => void): void => {
    edited.current = true;
    setRestored(null);
    setMessage(null);
    apply();
  };

  const take = (action: 'copy' | 'save' | 'swap'): void => {
    if (!current || !done) return;
    const draft = draftOf(TEXT, done, action);
    if (draft) void recorder.commit(draft);
  };

  const swap = (): void => {
    take('swap');
    const next = output;
    edit(() => {
      setInput(next);
      saved.set({ direction: direction === 'yaml-to-json' ? 'json-to-yaml' : 'yaml-to-json' });
      // Swap is an explicit action: a large result is converted back at once.
      runOnce.current = true;
    });
  };

  const openFile = async (file: File): Promise<void> => {
    if (file.size > MAX_INPUT) {
      edit(() => setMessage(TEXT.messages.fileTooLarge(MAX_INPUT)));
      return;
    }
    const decoded = decodeTextFile(new Uint8Array(await file.arrayBuffer()));
    if (!decoded.ok) {
      edit(() => setMessage(TEXT.messages.notUtf8));
      return;
    }
    const name = file.name.toLowerCase();
    edit(() => {
      setInput(decoded.text);
      // The file's direction for this visit; what is saved stays as it was.
      if (name.endsWith('.json')) saved.visit({ direction: 'json-to-yaml' });
      else if (name.endsWith('.yaml') || name.endsWith('.yml')) saved.visit({ direction: 'yaml-to-json' });
      // Opening a file is an explicit action: a large one is converted at once.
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
    const p = (opened.payload ?? {}) as Partial<YamlJsonPayload>;
    void (opened.blobs.input?.text() ?? Promise.resolve('')).then(text => {
      edited.current = false;
      setMessage(null);
      setInput(text);
      // The entry's options for this visit; what is saved stays as it was.
      saved.visit({
        direction: isDirection(p.direction)
          ? p.direction
          : opened.entry.kind === 'to-yaml'
            ? 'json-to-yaml'
            : 'yaml-to-json',
        version: isVersion(p.version) ? p.version : '1.2',
        jsonIndent: isLayout(p.layout) ? p.layout : 2,
        yamlIndent: isYamlIndent(p.indent) ? p.indent : 2,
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

  const toJson = direction === 'yaml-to-json';
  const inputName = toJson ? TEXT.yaml : TEXT.json;
  const outputName = toJson ? TEXT.json : TEXT.yaml;

  let status: ReactElement | string = ' ';
  let tone: 'error' | 'note' | 'success' = 'note';
  if (message) [status, tone] = [message, 'error'];
  else if (blank) status = ' ';
  else if (tooLarge) [status, tone] = [TEXT.messages.tooLarge(MAX_INPUT), 'error'];
  else if (working) status = TEXT.messages.converting;
  else if (large && !current) status = TEXT.messages.large;
  else if (shown && !shown.ok) {
    const { line, column, offset } = shown.error;
    // What the tool itself refused comes as a reason and is worded here; a diagnosis of the YAML library or the JSON
    // scanner is shown as it came.
    const what = shown.reason
      ? reasonWords(TEXT, shown.reason, { aliasBudget: ALIAS_BUDGET, maxOutput: MAX_OUTPUT, maxDepth: MAX_DEPTH })
      : shown.error.message;
    tone = 'error';
    status = (
      <Button
        variant="link"
        size="sm"
        className="h-auto p-0 text-destructive"
        data-part="error"
        onClick={() => goTo(offset)}>
        <CircleAlertIcon aria-hidden="true" />
        {shown.moreErrors
          ? TEXT.messages.errorAtMore(line, column, what, shown.moreErrors)
          : TEXT.messages.errorAt(line, column, what)}
      </Button>
    );
  } else if (shown?.ok) {
    if (shown.notes.documents === 0 && toJson) status = TEXT.messages.noDocument;
    else [status, tone] = [TEXT.messages.valid(inputName), 'success'];
  }

  const code = 'h-90 resize-y font-mono text-code field-sizing-fixed [tab-size:4]';
  const taken = current?.ok === true && output !== '';
  return (
    <div className="flex flex-col gap-3">
      <ToolOptions>
        <ToggleGroup
          type="single"
          variant="segmented"
          aria-label={TEXT.options.direction}
          value={direction}
          onValueChange={value => {
            if (isDirection(value) && value !== direction) edit(() => saved.set({ direction: value }));
          }}>
          <ToggleGroupItem value="yaml-to-json">{TEXT.toJson}</ToggleGroupItem>
          <ToggleGroupItem value="json-to-yaml">{TEXT.toYaml}</ToggleGroupItem>
        </ToggleGroup>
        {toJson && (
          <>
            <Label htmlFor="yaml-json-version" className="ml-2 text-muted-foreground">
              {TEXT.options.version}
            </Label>
            <Select
              value={version}
              onValueChange={value => {
                if (isVersion(value)) edit(() => saved.set({ version: value }));
              }}>
              <SelectTrigger id="yaml-json-version" className="min-w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1.2">{TEXT.options.yamlVersion('1.2')}</SelectItem>
                <SelectItem value="1.1">{TEXT.options.yamlVersion('1.1')}</SelectItem>
              </SelectContent>
            </Select>
          </>
        )}
        <Label htmlFor="yaml-json-indent" className="ml-2 text-muted-foreground">
          {TEXT.options.indent}
        </Label>
        <Select
          value={String(toJson ? layout : indent)}
          onValueChange={value => {
            const next = value === 'tab' || value === 'minify' ? value : Number(value);
            if (toJson && isLayout(next)) edit(() => saved.set({ jsonIndent: next }));
            else if (!toJson && isYamlIndent(next)) edit(() => saved.set({ yamlIndent: next }));
          }}>
          <SelectTrigger id="yaml-json-indent" className="min-w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(toJson ? JSON_LAYOUTS : YAML_INDENTS).map(option => (
              <SelectItem key={String(option)} value={String(option)}>
                {layoutLabel(TEXT, option)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="outline" className="ml-2" disabled={!taken || working !== null} onClick={swap}>
          {TEXT.options.swap}
        </Button>
        {large && !working && (
          <Button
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
        <ToolPane label={inputName} htmlFor="yaml-json-input">
          <InputField
            ref={field}
            id="yaml-json-input"
            data-doc="input"
            className={code}
            spellCheck={false}
            placeholder={toJson ? TEXT.sampleYaml : TEXT.sampleJson}
            value={input}
            onValueChange={next => edit(() => setInput(next))}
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
          {/* Changes while typing: read out politely (status), as the JSON tool does — never as an alert. */}
          <ToolMessage tone={tone} role="status" data-part="status" data-doc="status" data-stale={stale || undefined}>
            {status}
          </ToolMessage>
        </ToolPane>
        <ToolPane
          label={outputName}
          htmlFor={fits ? 'yaml-json-output' : undefined}
          actions={
            <>
              <CopyButton value={taken ? output : ''} onCopied={() => take('copy')} />
              <Button
                variant="ghost"
                size="sm"
                disabled={!taken}
                onClick={() => {
                  save(output, direction);
                  take('save');
                }}>
                {TEXT.options.save}
              </Button>
            </>
          }>
          {fits ? (
            <Textarea
              id="yaml-json-output"
              data-doc="output"
              className={code}
              spellCheck={false}
              readOnly
              value={output}
            />
          ) : (
            <p className="m-0 text-sm text-muted-foreground" data-part="summary">
              {summary}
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

/** The tool's root: its words in the language its host hands it. */
const YamlJsonTool = (props: ToolProps): ReactElement => (
  <ToolLanguage host={props.host}>
    <YamlJsonBody {...props} />
  </ToolLanguage>
);

export default YamlJsonTool;
