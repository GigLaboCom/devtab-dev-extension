/**
 * The Cron tool's page (docs/tools/specs/cron.md §8): the expression with how it was read (Read as) or why not (the
 * error, with its column), Dialect, Time zone and Runs, the description in words with its notes, and the next runs. All
 * rules are in @workspace/tool-logic-cron; the host wraps the page in the kit's ToolPage.
 *
 * The page does not follow the clock: only the next runs do (Runs.tsx), so typing and the description are not
 * rendered again every second.
 *
 * History (D17, docs/tools/history.md §10): an edit of the expression, the dialect, the zone or the number of runs that
 * reads is a snapshot (`change`); Copy description and Copy runs are commits; an entry the host opens comes back as the
 * expression and the three options.
 *
 * Dialect, Time zone and Runs are saved parameters (settings.ts; docs/tools/settings.md): the tool opens with what the
 * person chose last. An opened entry shows its own options for the visit only; a handed-over expression keeps them.
 */
import { explainDraft, readExplainPayload } from './entries';
import { cronHistory } from './history';
import { NextRuns } from './Runs';
import { cronSettings } from './settings';
import { WORDS, describeLocale, errorWords, parseFailure, readAsWords } from './text';
import { useLocale, useText } from '@workspace/i18n/react';
import {
  browserTimeZone,
  describeCron,
  MAX_INPUT,
  parseCron,
  readAsParts,
  resolveTimeZone,
  RUN_COUNTS,
  zoneOptions,
} from '@workspace/tool-logic-cron';
import { ToolLanguage, useRestore, useSavedSettings, useToolHistory } from '@workspace/tools-host';
import { Combobox } from '@workspace/ui/combobox';
import { CopyButton } from '@workspace/ui/copy-button';
import { Input } from '@workspace/ui/input';
import { Label } from '@workspace/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { ToolMessage, ToolOptions } from '@workspace/ui/tool-page';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ExplainPayload } from './entries';
import type { CronText, ErrorWhy } from './text';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { DialectOption, ParsedCron } from '@workspace/tool-logic-cron';
import type { HistoryDraft, ToolProps } from '@workspace/tools-host';
import type { ComboboxRows } from '@workspace/ui/combobox';
import type { ReactElement } from 'react';

const DIALECTS: readonly DialectOption[] = ['auto', 'unix', 'seconds', 'quartz'];

type State = { input: string; dialect: DialectOption; zone: string; runs: number };

/** What the field holds: nothing, an error to show, or an expression read. */
type Reading =
  | { kind: 'empty' }
  | { kind: 'error'; why: ErrorWhy }
  | { kind: 'read'; cron: ParsedCron; readAs: string; description: string | null };

/** The words an expression is read with: the tool's, and the language's code for the description. */
interface Words {
  TEXT: CronText;
  code: LocaleCode;
}

const read = (input: string, dialect: DialectOption, { TEXT, code }: Words): Reading => {
  if (input.trim() === '') return { kind: 'empty' };
  if (input.length > MAX_INPUT) return { kind: 'error', why: { code: 'too-long', max: MAX_INPUT } };
  const parsed = parseCron(input, dialect);
  if (!parsed.ok) return { kind: 'error', why: parseFailure(input, parsed.reason, parsed.offset) };
  return {
    kind: 'read',
    cron: parsed.cron,
    readAs: readAsWords(TEXT, readAsParts(parsed.cron)),
    description: describeCron(parsed.cron, describeLocale(code)),
  };
};

const draftOf = (state: State, reading: Reading): HistoryDraft | null => {
  if (reading.kind !== 'read') return null;
  const payload: ExplainPayload = {
    expression: state.input,
    dialect: state.dialect,
    timeZone: state.zone,
    runs: state.runs,
    readAs: reading.readAs,
    description: reading.description,
  };
  return explainDraft(payload);
};

const CronBody = ({ input: initial, host, restore }: ToolProps): ReactElement => {
  const TEXT = useText(WORDS);
  const code = useLocale();
  // What records reads the words through a ref: a change of the language is not an edit.
  const words = useRef<Words>({ TEXT, code });
  words.current = { TEXT, code };
  const [input, setInput] = useState(initial ?? '');
  const saved = useSavedSettings(host, 'cron', cronSettings);
  const { dialect, timeZone: zone, runs } = saved.values;
  const [restored, setRestored] = useState<
    { kind: 'refused'; reason: 'locked' | 'newer-schema' | 'failed' } | { kind: 'opened'; label: string | null } | null
  >(null);
  const { history, recorder } = useToolHistory(host, 'cron', cronHistory);

  // A few microseconds to a millisecond (cronstrue included): once per change of the field or the dialect.
  const reading = useMemo(() => read(input, dialect, { TEXT, code }), [input, dialect, TEXT, code]);
  const state: State = { input, dialect, zone, runs };

  const edit = (next: Partial<State>): void => {
    const after = { ...state, ...next };
    if (next.input !== undefined) setInput(next.input);
    // The options the person chose: shown and saved.
    if (next.dialect !== undefined) saved.set({ dialect: next.dialect });
    if (next.zone !== undefined) saved.set({ timeZone: next.zone });
    if (next.runs !== undefined) saved.set({ runs: next.runs as (typeof RUN_COUNTS)[number] });
    setRestored(null);
    const draft = draftOf(after, read(after.input, after.dialect, words.current));
    if (draft) recorder.change(draft);
  };

  // Text handed over from the start page is the first edit of this visit.
  const handed = useRef<State>({ input: initial ?? '', dialect, zone, runs });
  useEffect(() => {
    const first = handed.current;
    const draft = draftOf(first, read(first.input, first.dialect, words.current));
    if (draft) recorder.change(draft);
  }, [recorder]);

  const copied = (): void => {
    const draft = draftOf(state, reading);
    if (draft) void recorder.commit(draft);
  };

  useRestore(history, restore, opened => {
    if (!opened.ok) {
      setRestored({
        kind: 'refused',
        reason: opened.reason === 'locked' || opened.reason === 'newer-schema' ? opened.reason : 'failed',
      });
      return;
    }
    const p = readExplainPayload(opened.payload);
    setInput(p.expression);
    // The entry's options for this visit; what is saved stays as it was.
    saved.visit({
      dialect: p.dialect,
      timeZone: (p.timeZone && resolveTimeZone(p.timeZone)) || cronSettings.fields.timeZone.default,
      runs: p.runs as (typeof RUN_COUNTS)[number],
    });
    setRestored({ kind: 'opened', label: opened.label ?? null });
  });

  // The zone picker's rows, with their offsets now (§8): the browser's zone and UTC first.
  const zoneRows = (): ComboboxRows => {
    const options = zoneOptions(Date.now());
    const mine = browserTimeZone();
    const find = (value: string) => options.find(o => o.value === value);
    const pinned = [{ ...find(mine)!, badge: TEXT.zones.yours }, ...(mine === 'UTC' ? [] : [find('UTC')!])].filter(
      item => item.value !== undefined,
    );
    return { pinned, rest: options };
  };

  const description = reading.kind === 'read' ? (reading.description ?? TEXT.description.none) : '';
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
  const NOTES = {
    or: TEXT.notes.or,
    'and-star': TEXT.notes.andStar,
    'quartz-dow-numbers': TEXT.notes.quartzDowNumbers,
    'seconds-dow-numbers': TEXT.notes.secondsDowNumbers,
  } as const;
  const DIALECT_LABELS = {
    auto: TEXT.dialects.auto,
    unix: TEXT.dialects.unix,
    seconds: TEXT.dialects.seconds,
    quartz: TEXT.dialects.quartz,
  } as const;
  return (
    <div className="flex flex-col gap-4">
      {restoredText && <ToolMessage data-restored>{restoredText}</ToolMessage>}
      <div className="flex flex-col gap-1">
        <Label htmlFor="cron-input">{TEXT.options.expression}</Label>
        <Input
          id="cron-input"
          className="font-mono text-code"
          placeholder="0 9 * * 1-5"
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          aria-describedby="cron-read-as"
          aria-invalid={reading.kind === 'error' ? true : undefined}
          value={input}
          onChange={e => edit({ input: e.target.value })}
        />
        {/* Changes while typing: read out politely (status), as the recipe says — never an alert per keystroke. */}
        <div id="cron-read-as" role="status" className="flex flex-col" data-doc="status">
          {reading.kind === 'error' ? (
            <ToolMessage tone="error" role={undefined}>
              {errorWords(TEXT, reading.why)}
            </ToolMessage>
          ) : reading.kind === 'read' ? (
            <ToolMessage role={undefined}>{TEXT.readAs.line(reading.readAs)}</ToolMessage>
          ) : (
            <ToolMessage role={undefined} />
          )}
        </div>
      </div>

      <ToolOptions className="items-start">
        <div className="flex items-center gap-2">
          <Label htmlFor="cron-dialect" className="text-muted-foreground">
            {TEXT.options.dialect}
          </Label>
          <Select value={dialect} onValueChange={value => edit({ dialect: value as DialectOption })}>
            <SelectTrigger id="cron-dialect" className="min-w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DIALECTS.map(d => (
                <SelectItem key={d} value={d}>
                  {DIALECT_LABELS[d]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="ml-2 flex items-center gap-2">
          <Label htmlFor="cron-zone" className="text-muted-foreground">
            {TEXT.options.timeZone}
          </Label>
          <Combobox
            id="cron-zone"
            className="w-72 max-w-full"
            value={zone}
            onValueChange={value => edit({ zone: value })}
            items={zoneRows}
            listLabel={TEXT.zones.list}
            empty={TEXT.zones.noMatch}
          />
        </div>
        <div className="ml-2 flex items-center gap-2">
          <Label htmlFor="cron-runs" className="text-muted-foreground">
            {TEXT.options.runs}
          </Label>
          <Select value={String(runs)} onValueChange={value => edit({ runs: Number(value) })}>
            <SelectTrigger id="cron-runs" className="min-w-20">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RUN_COUNTS.map(n => (
                <SelectItem key={n} value={String(n)}>
                  {n}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </ToolOptions>

      <div className="flex flex-col gap-1" data-description-block="">
        <div className="flex min-h-8 items-start justify-between gap-3">
          <p data-description="" data-doc="description" className="m-0 min-w-0 text-base text-foreground">
            {description}
          </p>
          <CopyButton label={TEXT.buttons.copyDescription} value={description} onCopied={copied} />
        </div>
        {/* The notes change with the expression: read out politely, once. */}
        <div role="status" className="flex flex-col" data-notes="" data-doc="notes">
          {reading.kind === 'read' &&
            reading.cron.notes.map(note => (
              <ToolMessage key={note} role={undefined}>
                {NOTES[note]}
              </ToolMessage>
            ))}
        </div>
      </div>

      <NextRuns cron={reading.kind === 'read' ? reading.cron : null} zone={zone} count={runs} onCopied={copied} />
    </div>
  );
};

const CronTool = (props: ToolProps): ReactElement => (
  <ToolLanguage host={props.host}>
    <CronBody {...props} />
  </ToolLanguage>
);

export default CronTool;
