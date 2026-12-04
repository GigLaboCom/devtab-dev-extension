/**
 * The String Escape tool's page (docs/tools/specs/backslash-escape.md §8): the direction, the dialect, its quote and the
 * options in one row, input and result side by side, the error under the input and the notes under the result. All
 * logic is in @workspace/tool-logic-backslash-escape. The result follows every edit up to LIVE_INPUT characters; up to
 * MAX_INPUT it comes SETTLE_MS after the last edit, from the tool's worker (compute.ts), and until it does Copy and Swap
 * wait; above that the tool refuses (§12). It records into the tool history through its host: an edit snapshot of the
 * input, the choices and the result (`change`), and a commit when the result is taken — Copy or Swap; an entry the host
 * asks to open comes back as the input and the choices. The page frame (title, summary, the history line) is the host's.
 *
 * The direction, the dialect, its quote and the options are saved parameters (settings.ts; docs/tools/settings.md): the
 * tool opens with what the person chose last. A paste from the start page opens Unescape without With quotes (in the
 * saved dialect) and an opened entry shows its own choices, both for the visit only. Swap is the person's change of
 * direction, saved like any other.
 */
import { createCompute } from './compute';
import { entryLabel, excerpt, isDialect, isMode, isQuoteOf } from './entries';
import { backslashEscapeHistory } from './history';
import { EMPTY, TOO_LARGE, toOutcome } from './outcome';
import { backslashEscapeSettings } from './settings';
import { WORDS, noteWords, problemWords } from './text';
import { runJob } from './work';
import { useLocale, useText } from '@workspace/i18n/react';
import {
  DIALECTS,
  DIALECT_NAMES,
  LIVE_INPUT,
  MAX_INPUT,
  SETTLE_MS,
  quotesFor,
} from '@workspace/tool-logic-backslash-escape';
import { ToolLanguage, useRestore, useSavedSettings, useToolHistory } from '@workspace/tools-host';
import { Button } from '@workspace/ui/button';
import { Checkbox } from '@workspace/ui/checkbox';
import { CopyButton } from '@workspace/ui/copy-button';
import { Label } from '@workspace/ui/label';
import { ResultField } from '@workspace/ui/result-field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { Textarea } from '@workspace/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { ToolMessage, ToolOptions, ToolPane, ToolPanes } from '@workspace/ui/tool-page';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { BackslashEscapePayload } from './history';
import type { Outcome } from './outcome';
import type { BackslashEscapeText } from './text';
import type { Job } from './work';
import type { Quote } from '@workspace/tool-logic-backslash-escape';
import type { HistoryDraft, ToolProps } from '@workspace/tools-host';
import type { ReactElement } from 'react';

const plain = (value: string): Blob => new Blob([value], { type: 'text/plain' });

const draftOf = (
  TEXT: BackslashEscapeText,
  input: string,
  outcome: Outcome,
  action?: 'copy' | 'swap',
): HistoryDraft | null => {
  if (input === '' || !outcome.payload) return null;
  const payload: BackslashEscapePayload = { ...outcome.payload, ...(action ? { action } : {}) };
  return {
    kind: payload.mode,
    payload,
    label: entryLabel(TEXT, payload, input.length),
    text: excerpt(input, outcome.output),
    blobs: outcome.output === '' ? { input: plain(input) } : { input: plain(input), output: plain(outcome.output) },
  };
};

/** The input is worked on as it is typed (up to LIVE_INPUT), refused at once (above MAX_INPUT), or else in the worker. */
const isLive = (input: string): boolean => input.length <= LIVE_INPUT || input.length > MAX_INPUT;

const workOnPage = (job: Job): Outcome => {
  if (job.input === '') return EMPTY;
  if (job.input.length > MAX_INPUT) return { ...EMPTY, error: TOO_LARGE };
  return toOutcome(job, runJob(job));
};

/**
 * The outcome for `job`, and whether it belongs to it. A large job is sent to the worker SETTLE_MS after the last
 * change; until its answer comes, the last outcome stays on screen, marked as not this job's (`current` false).
 */
const useOutcome = (job: Job): { outcome: Outcome; current: boolean } => {
  const live = isLive(job.input);
  const onPage = useMemo(() => (live ? workOnPage(job) : null), [live, job]);
  const compute = useMemo(() => createCompute(), []);
  useEffect(() => () => compute.dispose(), [compute]);
  const [answered, setAnswered] = useState<{ job: Job; outcome: Outcome } | null>(null);
  useEffect(() => {
    if (live) {
      compute.cancel();
      return;
    }
    const timer = setTimeout(() => {
      compute.run(job).then(
        computed => {
          if (computed) setAnswered({ job, outcome: toOutcome(job, computed) });
        },
        (error: Error) =>
          setAnswered({ job, outcome: { ...EMPTY, error: { kind: 'unfinished', message: error.message } } }),
      );
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [live, job, compute]);
  // What was last shown for a job of its own stays on screen while a large job waits for its answer.
  const shown = useRef<Outcome>(EMPTY);
  const current = onPage !== null || answered?.job === job;
  const outcome = onPage ?? (current && answered ? answered.outcome : shown.current);
  useEffect(() => {
    if (current) shown.current = outcome;
  }, [current, outcome]);
  return { outcome, current };
};

const BackslashEscapeBody = ({ input: initial, host, restore }: ToolProps): ReactElement => {
  const TEXT = useText(WORDS);
  const language = useLocale();
  // The words are read through a ref by what records, so a change of the language is not an edit.
  const words = useRef(TEXT);
  words.current = TEXT;
  const [input, setInput] = useState(initial ?? '');
  // Text handed over from the start page was recognised as escaped text (detectBackslashEscape): it is there to be read,
  // as it is (a pasted "…" keeps its quotes), in the dialect the person last chose — for this visit; what is saved stays.
  const saved = useSavedSettings(host, 'backslash-escape', backslashEscapeSettings, {
    opening: initial ? { mode: 'unescape', withQuotes: false } : undefined,
  });
  const { mode, dialect, nonAscii, withQuotes } = saved.values;
  // A quote the dialect does not have (a record written in another dialect) is shown, and used, as the double quote.
  const quote: Quote = isQuoteOf(dialect, saved.values.quote) ? saved.values.quote : '"';
  const [restored, setRestored] = useState<string | null>(null);
  const { history, recorder } = useToolHistory(host, 'backslash-escape', backslashEscapeHistory);

  const job = useMemo<Job>(
    () => ({ input, mode, dialect, quote, nonAscii, withQuotes }),
    [input, mode, dialect, quote, nonAscii, withQuotes],
  );
  const { outcome, current } = useOutcome(job);

  // A person's edit (or text handed over from the start page) is recorded once its result is there; opening an entry
  // from History is not an edit.
  const edited = useRef(Boolean(initial));
  useEffect(() => {
    if (!edited.current || !current) return;
    const draft = draftOf(words.current, job.input, outcome);
    if (draft) recorder.change(draft);
  }, [recorder, job, outcome, current]);

  const edit = (apply: () => void): void => {
    edited.current = true;
    setRestored(null);
    apply();
  };

  const take = (action: 'copy' | 'swap'): void => {
    const draft = draftOf(TEXT, job.input, outcome, action);
    if (draft) void recorder.commit(draft);
  };

  const swap = (): void => {
    take('swap');
    edit(() => {
      setInput(outcome.output);
      saved.set({ mode: mode === 'escape' ? 'unescape' : 'escape' });
    });
  };

  useRestore(history, restore, opened => {
    if (!opened.ok) {
      setRestored(
        opened.reason === 'locked'
          ? TEXT.restore.locked
          : opened.reason === 'newer-schema'
            ? TEXT.restore.newer
            : TEXT.restore.failed,
      );
      return;
    }
    const p = (opened.payload ?? {}) as Partial<BackslashEscapePayload>;
    void (opened.blobs.input?.text() ?? Promise.resolve('')).then(text => {
      edited.current = false;
      const openedDialect = isDialect(p.dialect) ? p.dialect : 'json';
      setInput(text);
      // The entry's choices for this visit; what is saved stays as it was.
      saved.visit({
        mode: isMode(p.mode) ? p.mode : opened.entry.kind === 'unescape' ? 'unescape' : 'escape',
        dialect: openedDialect,
        quote: isQuoteOf(openedDialect, p.quote) ? p.quote : '"',
        nonAscii: p.nonAscii === true,
        withQuotes: p.withQuotes === true,
      });
      setRestored(TEXT.restore.opened(opened.label ?? TEXT.restore.anEntry));
    });
  });

  const quotes = quotesFor(dialect);
  // The quotes as the Quote select shows them, with their names for a screen reader (§8).
  const quoteNames: Record<Quote, string> = {
    '"': TEXT.quotes.double,
    "'": TEXT.quotes.single,
    '`': TEXT.quotes.backtick,
  };
  const ready = current && outcome.output !== '';
  const code = 'h-90 resize-y font-mono text-code field-sizing-fixed';
  return (
    <div className="flex flex-col gap-3">
      <ToolOptions>
        <ToggleGroup
          type="single"
          variant="segmented"
          aria-label={TEXT.options.mode}
          value={mode}
          onValueChange={value => {
            if (isMode(value) && value !== mode) edit(() => saved.set({ mode: value }));
          }}>
          <ToggleGroupItem value="escape">{TEXT.options.escape}</ToggleGroupItem>
          <ToggleGroupItem value="unescape">{TEXT.options.unescape}</ToggleGroupItem>
        </ToggleGroup>
        <Label htmlFor="backslash-escape-dialect" className="ml-2 text-muted-foreground">
          {TEXT.options.dialect}
        </Label>
        <Select
          value={dialect}
          onValueChange={value => {
            if (!isDialect(value) || value === dialect) return;
            // §4: a new dialect starts from the double quote; both are the person's choice and saved.
            edit(() => saved.set({ dialect: value, quote: '"' }));
          }}>
          <SelectTrigger id="backslash-escape-dialect" className="min-w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DIALECTS.map(d => (
              <SelectItem key={d} value={d}>
                {DIALECT_NAMES[d]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {mode === 'escape' && quotes.length > 1 && (
          <>
            <Label htmlFor="backslash-escape-quote" className="ml-2 text-muted-foreground">
              {TEXT.options.quote}
            </Label>
            <Select
              value={quote}
              onValueChange={value => {
                if (isQuoteOf(dialect, value)) edit(() => saved.set({ quote: value }));
              }}>
              <SelectTrigger id="backslash-escape-quote" className="min-w-16 font-mono">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {quotes.map(q => (
                  <SelectItem key={q} value={q} textValue={quoteNames[q]}>
                    {/* The option's name is read from its text (Radix labels it by it): the quote is seen, its name heard. */}
                    <span aria-hidden="true" className="font-mono">
                      {q}
                    </span>
                    <span className="sr-only">{quoteNames[q]}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        )}
        {mode === 'escape' && (
          <div className="ml-2 flex items-center gap-2">
            <Checkbox
              id="backslash-escape-non-ascii"
              checked={nonAscii}
              onCheckedChange={checked => edit(() => saved.set({ nonAscii: checked === true }))}
            />
            <Label htmlFor="backslash-escape-non-ascii" className="font-normal">
              {TEXT.options.nonAscii}
            </Label>
          </div>
        )}
        <div className="ml-2 flex items-center gap-2">
          <Checkbox
            id="backslash-escape-with-quotes"
            checked={withQuotes}
            onCheckedChange={checked => edit(() => saved.set({ withQuotes: checked === true }))}
          />
          <Label htmlFor="backslash-escape-with-quotes" className="font-normal">
            {TEXT.options.withQuotes}
          </Label>
        </div>
        <Button variant="outline" className="ml-auto" disabled={!ready} onClick={swap}>
          {TEXT.options.swap}
        </Button>
      </ToolOptions>

      {restored && <ToolMessage data-restored>{restored}</ToolMessage>}
      <ToolPanes>
        <ToolPane label={TEXT.panes.input} htmlFor="backslash-escape-input">
          <Textarea
            id="backslash-escape-input"
            className={code}
            spellCheck={false}
            placeholder={TEXT.placeholders[mode]}
            value={input}
            onChange={e => {
              const next = e.target.value;
              edit(() => setInput(next));
            }}
          />
          {/* Changes while typing: colored as an error, read out politely (status), as the recipe says. */}
          <ToolMessage tone="error" role="status" data-part="error" data-doc="status">
            {(current && outcome.error && problemWords(TEXT, language, outcome.error)) || ' '}
          </ToolMessage>
        </ToolPane>
        <ToolPane
          label={TEXT.panes.result}
          doc="result"
          htmlFor="backslash-escape-output"
          actions={<CopyButton value={outcome.output} size="sm" disabled={!current} onCopied={() => take('copy')} />}>
          <ResultField id="backslash-escape-output" className={code} spellCheck={false} value={outcome.output} />
          {outcome.notes.length === 0 || !current ? (
            <ToolMessage data-part="note" />
          ) : (
            outcome.notes.map(note => (
              <ToolMessage key={note.kind} data-part="note">
                {noteWords(TEXT, note)}
              </ToolMessage>
            ))
          )}
        </ToolPane>
      </ToolPanes>
    </div>
  );
};

/** The tool's root: its words in the language its host hands it. */
const BackslashEscapeTool = (props: ToolProps): ReactElement => (
  <ToolLanguage host={props.host}>
    <BackslashEscapeBody {...props} />
  </ToolLanguage>
);

export default BackslashEscapeTool;
