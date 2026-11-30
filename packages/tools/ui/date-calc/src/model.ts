/**
 * The state of the three parts (docs/tools/specs/date-calc.md §3–§5) and what each part shows for it — pure, computed on
 * every render (cheap: a few dozen Intl calls). The page keeps the state; history drafts and restoring read it here.
 * What is shown is worded in the tool's language (`Words`: its text object and the language's code).
 */
import { dstWords, partsWords, sayWords, signedWords, weekdayWords } from './text';
import {
  MAX_ZONES,
  addDuration,
  calendarWordParts,
  difference,
  exactWordParts,
  formatIsoUtc,
  isoCalendar,
  isoDuration,
  isoExact,
  parseDuration,
  parseMoment,
  rfc9557,
  total,
  zoneRow,
} from '@workspace/tool-logic-date-calc';
import type { DateCalcText } from './text';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { MomentResult, Operation, TotalUnit, ZoneRow } from '@workspace/tool-logic-date-calc';

/** The words a view is written in. */
export interface Words {
  TEXT: DateCalcText;
  code: LocaleCode;
}

/** A moment field: the text as typed and the zone chosen beside it. */
export type Field = {
  text: string;
  zone: string;
};
export interface DifferenceState {
  from: Field;
  to: Field;
}
export interface ShiftState {
  start: Field;
  duration: string;
  operation: Operation;
}
export interface ZonesState {
  moment: Field;
  zones: string[];
}

export const emptyField = (zone: string): Field => ({ text: '', zone });

/** One result row: its label, the value shown, what Copy copies, the copy button's name. */
export interface Row {
  key: string;
  label: string;
  shown: string;
  copy: string;
  copyLabel: string;
}

/** "Calendar days" → "calendar days"; names that keep their capital (ISO, Unix; every noun in German) stay. */
const lowerFirst = (text: string, code: LocaleCode): string =>
  code === 'de' || /^(?:ISO|Unix)\b/.test(text) ? text : `${text[0]!.toLowerCase()}${text.slice(1)}`;
const row = ({ TEXT, code }: Words, key: string, label: string, shown: string, copy = shown): Row => ({
  key,
  label,
  shown,
  copy,
  copyLabel: TEXT.copy.row(lowerFirst(label, code)),
});

const read = (field: Field): MomentResult => parseMoment(field.text, field.zone);

/** A decimal written with a point ("≈1234.5"), with the language's decimal mark. */
const withMark = (text: string, code: LocaleCode): string => {
  const mark = new Intl.NumberFormat(code.replace('_', '-')).formatToParts(1.1).find(p => p.type === 'decimal')?.value;
  return mark ? text.replace('.', mark) : text;
};

const TOTALS: Array<[TotalUnit, 'totalDays' | 'totalHours' | 'totalMinutes' | 'totalSeconds' | 'totalMilliseconds']> = [
  ['days', 'totalDays'],
  ['hours', 'totalHours'],
  ['minutes', 'totalMinutes'],
  ['seconds', 'totalSeconds'],
  ['milliseconds', 'totalMilliseconds'],
];

export interface DifferenceView {
  from: MomentResult;
  to: MomentResult;
  rows: Row[] | null;
  notes: string[];
  /** For history: the two ISO durations. */
  calendarIso?: string;
  exactIso?: string;
}

/** §5.6 for the Difference part. */
export const differenceView = (s: DifferenceState, w: Words): DifferenceView => {
  const { TEXT, code } = w;
  const from = read(s.from);
  const to = read(s.to);
  if (!from.ok || from.empty || !to.ok || to.empty) return { from, to, rows: null, notes: [] };
  const d = difference(from.moment, to.moment);
  const calendarIso = isoCalendar(d.calendar);
  const exactIso = isoExact(d.exactMs);
  const calendar = calendarWordParts(d.calendar);
  const calendarDays = calendarWordParts({
    years: 0,
    months: 0,
    days: d.calendarDays.days,
    timeMs: d.calendarDays.timeMs,
  });
  const exact = exactWordParts(d.exactMs);
  const rows = [
    row(w, 'calendar', TEXT.rows.calendar, signedWords(calendar.negative, partsWords(TEXT, code, calendar.parts))),
    row(
      w,
      'calendarDays',
      TEXT.rows.calendarDays,
      signedWords(calendarDays.negative, partsWords(TEXT, code, calendarDays.parts)),
    ),
    row(w, 'exact', TEXT.rows.exact, signedWords(exact.negative, partsWords(TEXT, code, exact.parts))),
    ...TOTALS.map(([unit, key]) => {
      const t = total(d.exactMs, unit);
      return row(w, `total-${unit}`, TEXT.rows[key], withMark(t.text, code), t.value);
    }),
    row(w, 'isoCalendar', TEXT.rows.isoCalendar, calendarIso),
    row(w, 'isoExact', TEXT.rows.isoExact, exactIso),
  ];
  return { from, to, rows, notes: d.noteSays.map(say => sayWords(TEXT, code, say)), calendarIso, exactIso };
};

export interface ShiftView {
  start: MomentResult;
  duration: ReturnType<typeof parseDuration>;
  rows: Row[] | null;
  notes: string[];
  error?: string;
  resultIso?: string;
  durationIso?: string;
}

/** §5.5 for the Add or subtract part. */
export const shiftView = (s: ShiftState, w: Words): ShiftView => {
  const { TEXT, code } = w;
  const start = read(s.start);
  const duration = parseDuration(s.duration);
  if (!start.ok || start.empty || !duration.ok || duration.empty) return { start, duration, rows: null, notes: [] };
  const r = addDuration(start.moment, duration.duration, s.operation);
  if (!r.ok) return { start, duration, rows: null, notes: [], error: sayWords(TEXT, code, r.say) };
  const zone = start.moment.zone;
  const here = zoneRow(r.epochMs, zone);
  const inZone = here.iso;
  const utc = formatIsoUtc(BigInt(r.epochMs) * 1_000_000n);
  const { parts, negative } = exactWordParts(r.elapsedMs);
  const rows = [
    {
      ...row(w, 'result', TEXT.rows.result(zone), inZone),
      copyLabel: TEXT.copy.resultIn(zone),
    },
    ...(zone === 'UTC' ? [] : [{ ...row(w, 'resultUtc', TEXT.rows.resultUtc, utc), copyLabel: TEXT.copy.resultUtc }]),
    row(w, 'weekday', TEXT.rows.weekday, weekdayWords(here.weekdayIndex, code)),
    row(w, 'seconds', TEXT.rows.unixSeconds, String(Math.floor(r.epochMs / 1000))),
    row(w, 'milliseconds', TEXT.rows.unixMilliseconds, String(r.epochMs)),
    {
      ...row(w, 'elapsed', TEXT.rows.elapsed, signedWords(negative, partsWords(TEXT, code, parts))),
      copyLabel: TEXT.copy.elapsed,
    },
  ];
  return {
    start,
    duration,
    rows,
    notes: r.noteSays.map(say => sayWords(TEXT, code, say)),
    resultIso: inZone,
    durationIso: isoDuration(duration.duration),
  };
};

export interface ZonesView {
  moment: MomentResult;
  rows: Array<{ zone: string; row: ZoneRow | null; weekday: string; dst: string }>;
  copyAll: string;
}

/** §5.7 for the Time zones part: rows without a moment show only the zone. */
export const zonesView = (s: ZonesState, w: Words): ZonesView => {
  const { TEXT, code } = w;
  const moment = read(s.moment);
  const at = moment.ok && !moment.empty ? moment.moment.epochMs : null;
  const rows = s.zones.map(zone => {
    const r = at === null ? null : zoneRow(at, zone);
    return {
      zone,
      row: r,
      weekday: r ? weekdayWords(r.weekdayIndex, code) : '',
      dst: r ? dstWords(TEXT, code, r.dst) : '',
    };
  });
  return { moment, rows, copyAll: at === null ? '' : s.zones.map(zone => rfc9557(at, zone)).join('\n') };
};

/** Adding a zone to the list (§5.7): the reason it is refused, in the tool's language, or null. */
export const addZoneRefusal = (TEXT: DateCalcText, zones: readonly string[], zone: string): string | null =>
  zones.includes(zone) ? TEXT.refusals.already(zone) : zones.length >= MAX_ZONES ? TEXT.refusals.full(MAX_ZONES) : null;
