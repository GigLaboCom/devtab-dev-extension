/**
 * The Data Units tool's page (docs/tools/specs/data-units.md §8): Convert (one value in every unit), Transfer time (size,
 * rate and time — any one from the other two) and Config suffixes (how programs read a suffix). All rules are in
 * @workspace/tool-logic-data-units; the host wraps the page in the kit's ToolPage.
 *
 * History (D17, docs/tools/history.md §10): an edit that reads is a snapshot (`change`), a copy a commit; an opened entry
 * comes back into its task with its fields, and its reading and digits for the visit.
 *
 * Saved parameters (settings.ts; docs/tools/settings.md §3): the task, the reading of KB, MB, GB, the digits and what
 * Transfer time solves for; a paste opens Convert for the visit.
 */
import { convertDraft, readEntry, transferDraft } from './entries';
import { dataUnitsHistory } from './history';
import { Ladder, Lines } from './Ladder';
import { dataUnitsSettings } from './settings';
import { SUFFIX_KEYS } from './suffixes';
import { WORDS, digitsWords, errorWords, ladderLines, noteWords, readingWords, solvedTitle, timeLines } from './text';
import { useLocale, useText } from '@workspace/i18n/react';
import { DIGITS, SUFFIXES, SUFFIXES_READ, ladder, parseValue, solveTransfer } from '@workspace/tool-logic-data-units';
import { ToolLanguage, useRestore, useSavedSettings, useToolHistory } from '@workspace/tools-host';
import { Input } from '@workspace/ui/input';
import { Label } from '@workspace/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@workspace/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { ToolMessage, ToolOptions } from '@workspace/ui/tool-page';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { DataUnitsText } from './text';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { Note, ReadingInfo, Solve, TextError, TransferFields } from '@workspace/tool-logic-data-units';
import type { HistoryDraft, SettingsValues, ToolProps } from '@workspace/tools-host';
import type { ReactElement } from 'react';

type Values = SettingsValues<typeof dataUnitsSettings>;
type Task = Values['task'];

const TASKS: readonly Task[] = ['convert', 'transfer', 'suffixes'];
const SOLVES: readonly Solve[] = ['time', 'rate', 'size'];
const isTask = (v: string): v is Task => TASKS.some(t => t === v);
const isSolve = (v: string): v is Solve => SOLVES.some(t => t === v);

type Fields = Omit<TransferFields, 'solve'>;
const EMPTY_FIELDS: Fields = { size: '', rate: '', time: '', overhead: '' };

/** What is said under a field, as data: a refusal, or the notes and the reading line. */
interface Reported {
  failure?: TextError;
  noteReasons?: readonly Note[];
  readingInfo?: ReadingInfo;
}

/** Under a field: its error, or its notes and the reading line (§6) — polite, it changes while typing. */
const Report = ({
  id,
  report,
  TEXT,
  code,
}: {
  id: string;
  report: Reported | null;
  TEXT: DataUnitsText;
  code: LocaleCode;
}): ReactElement => (
  <div id={id} role="status" className="flex flex-col gap-1">
    {report?.failure ? (
      <ToolMessage tone="error" role={undefined}>
        {errorWords(TEXT, report.failure)}
      </ToolMessage>
    ) : (
      <>
        {report?.noteReasons?.map(note => {
          const text = noteWords(TEXT, code, note);
          return (
            <ToolMessage key={text} role={undefined} data-note>
              {text}
            </ToolMessage>
          );
        })}
        {report?.readingInfo && (
          <ToolMessage role={undefined} data-reading>
            {readingWords(TEXT, code, report.readingInfo)}
          </ToolMessage>
        )}
      </>
    )}
  </div>
);

const DataUnitsBody = ({ input: initial, host, restore }: ToolProps): ReactElement => {
  const TEXT = useText(WORDS);
  const code = useLocale();
  // What records reads the words through a ref: a change of the language is not an edit.
  const words = useRef({ TEXT, code });
  words.current = { TEXT, code };
  const handed = initial?.trim() ? initial : undefined;
  const saved = useSavedSettings(host, 'data-units', dataUnitsSettings, {
    opening: handed ? { task: 'convert' } : undefined,
  });
  const { task, reading, digits, solve } = saved.values;
  const [value, setValue] = useState(handed ?? '');
  const [fields, setFields] = useState<Fields>(EMPTY_FIELDS);
  const [restored, setRestored] = useState<
    { kind: 'refused'; reason: 'locked' | 'newer-schema' | 'failed' } | { kind: 'opened'; label: string | null } | null
  >(null);
  const { history, recorder } = useToolHistory(host, 'data-units', dataUnitsHistory);

  const change = (draft: HistoryDraft | null): void => {
    if (draft) recorder.change(draft);
  };
  const copied = (): void => {
    const draft =
      task === 'convert'
        ? convertDraft(words.current, { value, reading, digits })
        : transferDraft(words.current, { ...fields, solve, reading, digits });
    if (draft) void recorder.commit(draft);
  };

  // Text handed over from the start page is the first edit of this visit.
  const first = useRef({ value, reading, digits });
  useEffect(() => {
    if (handed) change(convertDraft(words.current, first.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, for the text handed over
  }, [recorder]);

  useRestore(history, restore, opened => {
    if (!opened.ok) {
      setRestored({
        kind: 'refused',
        reason: opened.reason === 'locked' || opened.reason === 'newer-schema' ? opened.reason : 'failed',
      });
      return;
    }
    const entry = readEntry(opened.entry.kind, opened.payload);
    if (!entry) {
      setRestored({ kind: 'refused', reason: 'failed' });
      return;
    }
    if (entry.task === 'convert') {
      setValue(entry.value);
      saved.visit({ task: 'convert', reading: entry.reading, digits: entry.digits });
    } else {
      setFields({ size: entry.size, rate: entry.rate, time: entry.time, overhead: entry.overhead });
      saved.visit({ task: 'transfer', reading: entry.reading, digits: entry.digits, solve: entry.solve });
    }
    setRestored({ kind: 'opened', label: opened.label ?? null });
  });

  /** A person's change of a parameter: saved, and a snapshot of the task's work under it. */
  const setParameter = (next: Partial<Values>): void => {
    saved.set(next);
    setRestored(null);
    const r = next.reading ?? reading;
    const d = next.digits ?? digits;
    if (task === 'convert') change(convertDraft(words.current, { value, reading: r, digits: d }));
    if (task === 'transfer')
      change(transferDraft(words.current, { ...fields, solve: next.solve ?? solve, reading: r, digits: d }));
  };

  const converted = useMemo(() => {
    const parsed = parseValue(value, reading, digits);
    if (!parsed) return { report: null, sections: null };
    if (!parsed.ok) return { report: { failure: parsed.error }, sections: null };
    const q = parsed.value;
    return {
      report: { noteReasons: parsed.noteReasons, ...(parsed.readingInfo ? { readingInfo: parsed.readingInfo } : {}) },
      sections: ladder(q.bits, q.rate, q.unit?.base === 'bit' ? 'bit' : 'byte', digits),
    };
  }, [value, reading, digits]);

  const answer = useMemo(() => solveTransfer({ ...fields, solve }, reading, digits), [fields, solve, reading, digits]);

  const editField = (id: keyof Fields, text: string): void => {
    const next = { ...fields, [id]: text };
    setFields(next);
    setRestored(null);
    change(transferDraft(words.current, { ...next, solve, reading, digits }));
  };

  const field = (id: Exclude<keyof Fields, 'overhead'>, label: string, placeholder: string): ReactElement => (
    <div className="flex flex-col gap-1">
      <Label htmlFor={`data-units-${id}`}>{label}</Label>
      <Input
        id={`data-units-${id}`}
        className="max-w-96 font-mono text-code"
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="off"
        placeholder={placeholder}
        aria-invalid={answer.fields[id]?.failure ? true : undefined}
        aria-describedby={`data-units-${id}-message`}
        value={fields[id]}
        onChange={e => editField(id, e.target.value)}
      />
      <Report id={`data-units-${id}-message`} report={answer.fields[id] ?? null} TEXT={TEXT} code={code} />
    </div>
  );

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

  return (
    <div className="flex flex-col gap-4">
      {restoredText && <ToolMessage data-restored>{restoredText}</ToolMessage>}
      <ToolOptions>
        <ToggleGroup
          type="single"
          variant="segmented"
          aria-label={TEXT.options.task}
          value={task}
          onValueChange={v => {
            if (isTask(v) && v !== task) {
              saved.set({ task: v });
              setRestored(null);
            }
          }}>
          {TASKS.map(t => (
            <ToggleGroupItem key={t} value={t}>
              {TEXT.tasks[t]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {task !== 'suffixes' && (
          <>
            <span className="ml-2 text-muted-foreground" id="data-units-reading">
              {TEXT.options.reading}
            </span>
            <ToggleGroup
              type="single"
              variant="segmented"
              aria-labelledby="data-units-reading"
              value={reading}
              onValueChange={v => {
                if ((v === 'decimal' || v === 'binary') && v !== reading) setParameter({ reading: v });
              }}>
              <ToggleGroupItem value="decimal">{TEXT.readings.decimal}</ToggleGroupItem>
              <ToggleGroupItem value="binary">{TEXT.readings.binary}</ToggleGroupItem>
            </ToggleGroup>
            <Label htmlFor="data-units-digits" className="ml-2 text-muted-foreground">
              {TEXT.options.digits}
            </Label>
            <Select
              value={String(digits)}
              onValueChange={v => {
                const next = DIGITS.find(d => String(d) === v);
                if (next !== undefined && next !== digits) setParameter({ digits: next });
              }}>
              <SelectTrigger id="data-units-digits" className="min-w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DIGITS.map(d => (
                  <SelectItem key={String(d)} value={String(d)}>
                    {digitsWords(TEXT, d)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        )}
      </ToolOptions>

      {task === 'convert' && (
        <div className="flex flex-col gap-4" data-task="convert">
          <div className="flex flex-col gap-1">
            <Label htmlFor="data-units-value">{TEXT.fields.value}</Label>
            <Input
              id="data-units-value"
              className="max-w-96 font-mono text-code"
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              placeholder={TEXT.placeholders.value}
              aria-invalid={converted.report?.failure ? true : undefined}
              aria-describedby="data-units-value-hint data-units-value-message"
              value={value}
              onChange={e => {
                setValue(e.target.value);
                setRestored(null);
                change(convertDraft(words.current, { value: e.target.value, reading, digits }));
              }}
            />
            <p id="data-units-value-hint" className="text-muted-foreground">
              {TEXT.hints.value}
            </p>
            <Report id="data-units-value-message" report={converted.report} TEXT={TEXT} code={code} />
          </div>
          {converted.sections && <Ladder sections={converted.sections} onCopied={copied} />}
        </div>
      )}

      {task === 'transfer' && (
        <div className="flex flex-col gap-4" data-task="transfer">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground" id="data-units-solve">
              {TEXT.options.solve}
            </span>
            <ToggleGroup
              type="single"
              variant="segmented"
              aria-labelledby="data-units-solve"
              value={solve}
              onValueChange={v => {
                if (isSolve(v) && v !== solve) setParameter({ solve: v });
              }}>
              {SOLVES.map(s => (
                <ToggleGroupItem key={s} value={s}>
                  {TEXT.solves[s]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div className="flex flex-col gap-3">
            {solve !== 'size' && field('size', TEXT.fields.size, '4.7 GB')}
            {solve !== 'rate' && field('rate', TEXT.fields.rate, '100 Mbps')}
            {solve !== 'time' && field('time', TEXT.fields.time, TEXT.placeholders.time)}
            <div className="flex flex-col gap-1">
              <Label htmlFor="data-units-overhead">{TEXT.fields.overhead}</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="data-units-overhead"
                  className="w-24 font-mono text-code"
                  spellCheck={false}
                  autoComplete="off"
                  inputMode="decimal"
                  placeholder="0"
                  aria-invalid={answer.fields.overhead?.failure ? true : undefined}
                  aria-describedby="data-units-overhead-hint data-units-overhead-message"
                  value={fields.overhead}
                  onChange={e => editField('overhead', e.target.value)}
                />
                <span className="text-muted-foreground">%</span>
              </div>
              <p id="data-units-overhead-hint" className="text-muted-foreground">
                {TEXT.hints.overhead}
              </p>
              <Report
                id="data-units-overhead-message"
                report={answer.fields.overhead ?? null}
                TEXT={TEXT}
                code={code}
              />
            </div>
          </div>
          {answer.result?.kind === 'time' && (
            <Lines rows={timeLines(TEXT, code, answer.result)} label={TEXT.tasks.transfer} onCopied={copied} />
          )}
          {answer.result?.kind === 'ladder' && (
            <div className="flex flex-col gap-3" data-part="solved">
              <h3 className="font-medium">{solvedTitle(TEXT, answer.result.rate)}</h3>
              <Lines
                rows={ladderLines(TEXT, code, answer.result)}
                label={solvedTitle(TEXT, answer.result.rate)}
                onCopied={copied}
              />
              <Ladder sections={answer.result.sections} onCopied={copied} />
            </div>
          )}
        </div>
      )}

      {task === 'suffixes' && (
        <div className="flex flex-col gap-3" data-task="suffixes">
          <p className="text-muted-foreground">{TEXT.suffixes.intro(SUFFIXES_READ)}</p>
          <Table aria-label={TEXT.suffixes.label}>
            <TableHeader>
              <TableRow>
                <TableHead>{TEXT.suffixes.program}</TableHead>
                <TableHead>{TEXT.suffixes.writes}</TableHead>
                <TableHead>{TEXT.suffixes.means}</TableHead>
                <TableHead>{TEXT.suffixes.source}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {SUFFIXES.map(row => {
                const words = TEXT.suffixes.rows[SUFFIX_KEYS[row.program]!];
                return (
                  <TableRow key={row.program}>
                    <TableCell>{words.program}</TableCell>
                    <TableCell className="font-mono text-code">
                      {'writes' in words ? words.writes : row.writes}
                    </TableCell>
                    <TableCell>{words.means}</TableCell>
                    <TableCell className="text-muted-foreground">{row.source}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
};

const DataUnitsTool = (props: ToolProps): ReactElement => (
  <ToolLanguage host={props.host}>
    <DataUnitsBody {...props} />
  </ToolLanguage>
);

export default DataUnitsTool;
