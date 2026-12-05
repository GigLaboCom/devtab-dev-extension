/**
 * Every word of the Cron tool: one area, `tool-cron`, its catalogues in ../locales/<code>.json — English, the source,
 * ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown in it
 * (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context and
 * the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a refusal of an expression comes as a reason (`parseWords`), how it was read, why there
 * are no runs, the weekday of a run and its distance in time as data (`readAsWords`, `noRunsWords`, `runWhenWords`,
 * `relativeWords`), worded and numbered here by Intl in the host's language. The description of the expression itself
 * is cronstrue's, in its own locale for the language (`describeLocale`). The expression, the macros (`@daily`), the
 * IANA names of the zones, the dates and offsets of the runs stay as they are. The catalogue's `definition` and
 * `history` groups are the words of the definition (title, summary, the history declaration) for a host that lists
 * the tool in another language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import { HORIZON_YEARS, columnOf, relativeParts, runWhenParts } from '@workspace/tool-logic-cron';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { Message } from '@workspace/i18n/text';
import type { CronReason, DescribeLocale, FieldName, NoRuns, ReadAsParts } from '@workspace/tool-logic-cron';

const area = defineArea('tool-cron', en, code => import(`../locales/${code}.json`));

// Counts of fields, positions and numbers in an expression are never quantities: they take no separator.
const n = (value: number): string => String(value);

export const WORDS = wordsOf(area, {
  readAs: {
    line: (m: Message, text: string) => m({ text }),
    unix: (m: Message, fields: number) => m({ fields: n(fields) }),
    seconds: (m: Message, fields: number) => m({ fields: n(fields) }),
    quartz: (m: Message, fields: number) => m({ fields: n(fields) }),
    macro: (m: Message, macro: string, expands: string) => m({ macro, expands }),
    macroCommand: (m: Message, macro: string, expands: string) => m({ macro, expands }),
  },
  runs: {
    label: (m: Message, zone: string) => m({ zone }),
    local: (m: Message, zone: string) => m({ zone }),
  },
  noRuns: {
    past: (m: Message, year: number) => m({ year: n(year) }),
    noSuchDay: (m: Message, day: number) => m({ day: n(day) }),
    never: (m: Message, years: number) => m({ years }),
    neverInYears: (m: Message, years: string) => m({ years }),
    yearsOne: (m: Message, a: number) => m({ a: n(a) }),
    yearsTwo: (m: Message, a: number, b: number) => m({ a: n(a), b: n(b) }),
    yearsThree: (m: Message, a: number, b: number, c: number) => m({ a: n(a), b: n(b), c: n(c) }),
    yearsRange: (m: Message, count: number, from: number, to: number) => m({ count, from: n(from), to: n(to) }),
  },
  errors: {
    column: (m: Message, column: number, message: string) => m({ column: n(column), message }),
    tooLong: (m: Message, max: number) => m({ max }),
    outOfRange: (m: Message, text: string, field: string, min: number, max: number) =>
      m({ text, field, min: n(min), max: n(max) }),
    notValid: (m: Message, text: string, field: string) => m({ text, field }),
    manySlashes: (m: Message, item: string) => m({ item }),
    badStep: (m: Message, step: string) => m({ step }),
    notARange: (m: Message, item: string) => m({ item }),
    backwards: (m: Message, from: string, to: string) => m({ from, to }),
    domOffset: (m: Message, text: string) => m({ text }),
    weekNumber: (m: Message, week: string) => m({ week }),
    fieldCount: (m: Message, found: number) => m({ found: n(found) }),
    unknownMacro: (m: Message, macro: string) => m({ macro }),
    unixCount: (m: Message, found: number) => m({ found: n(found) }),
    secondsCount: (m: Message, found: number) => m({ found: n(found) }),
    quartzCount: (m: Message, found: number) => m({ found: n(found) }),
  },
  restore: { opened: (m: Message, label: string) => m({ label }) },
});

/** The tool's words in one language. */
export type CronText = ReturnType<typeof WORDS.in>;

/** The languages cronstrue has locales for among the tool's six; any other language: English. */
export const describeLocale = (code: LocaleCode): DescribeLocale =>
  code === 'ru' || code === 'de' || code === 'es' || code === 'fr' || code === 'pt_BR' ? code : 'en';

/** Why an expression was refused, with the column when there is one, in the tool's language. */
export type ErrorWhy = { code: 'too-long'; max: number } | { code: 'parse'; reason: CronReason; column?: number };

const fieldWords = (TEXT: CronText, field: FieldName): string => {
  const f = TEXT.fields;
  switch (field) {
    case 'second':
      return f.second;
    case 'minute':
      return f.minute;
    case 'hour':
      return f.hour;
    case 'day-of-month':
      return f.dayOfMonth;
    case 'month':
      return f.month;
    case 'day-of-week':
      return f.dayOfWeek;
    case 'year':
      return f.year;
  }
};

const reasonWords = (TEXT: CronText, reason: CronReason): string => {
  const e = TEXT.errors;
  switch (reason.code) {
    case 'out-of-range':
      return e.outOfRange(reason.text, fieldWords(TEXT, reason.field), reason.min, reason.max);
    case 'not-valid':
      return e.notValid(reason.text, fieldWords(TEXT, reason.field));
    case 'question-days-only':
      return e.questionDaysOnly;
    case 'question-whole':
      return e.questionWhole;
    case 'empty-item':
      return e.emptyItem;
    case 'many-slashes':
      return e.manySlashes(reason.item);
    case 'bad-step':
      return e.badStep(reason.step);
    case 'not-a-range':
      return e.notARange(reason.item);
    case 'backwards':
      return e.backwards(reason.from, reason.to);
    case 'dom-offset':
      return e.domOffset(reason.text);
    case 'dom-whole':
      return e.domWhole;
    case 'dow-whole':
      return e.dowWhole;
    case 'dow-l-alone':
      return e.dowLAlone;
    case 'week-number':
      return e.weekNumber(reason.week);
    case 'quartz-needs-question':
      return e.quartzNeedsQuestion;
    case 'quartz-one-question':
      return e.quartzOneQuestion;
    case 'field-count':
      return e.fieldCount(reason.found);
    case 'reboot':
      return e.reboot;
    case 'unknown-macro':
      return e.unknownMacro(reason.macro);
    case 'unix-count':
      return e.unixCount(reason.found);
    case 'seconds-count':
      return e.secondsCount(reason.found);
    case 'quartz-count':
      return e.quartzCount(reason.found);
  }
};

/** The error under the field (§6): "Column 3: …", in the tool's language. */
export const errorWords = (TEXT: CronText, why: ErrorWhy): string =>
  why.code === 'too-long'
    ? TEXT.errors.tooLong(why.max)
    : why.column === undefined
      ? reasonWords(TEXT, why.reason)
      : TEXT.errors.column(why.column, reasonWords(TEXT, why.reason));

/** The place of an error in the expression as typed: the column, counted in characters from 1. */
export const parseFailure = (input: string, reason: CronReason, offset: number | undefined): ErrorWhy => ({
  code: 'parse',
  reason,
  ...(offset === undefined ? {} : { column: columnOf(input, offset) }),
});

/** How the expression was read (§5.1), in the tool's language: "Unix cron (5 fields)". */
export const readAsWords = (TEXT: CronText, parts: ReadAsParts): string => {
  const r = TEXT.readAs;
  if (parts.kind === 'macro')
    return parts.crontabLine ? r.macroCommand(parts.macro, parts.expands) : r.macro(parts.macro, parts.expands);
  if (parts.kind === 'crontab') return r.crontab;
  return parts.dialect === 'unix'
    ? r.unix(parts.fields)
    : parts.dialect === 'seconds'
      ? r.seconds(parts.fields)
      : r.quartz(parts.fields);
};

/** Why there is no table of runs (§5.8), in the tool's language. */
export const noRunsWords = (TEXT: CronText, why: NoRuns): string => {
  const r = TEXT.noRuns;
  switch (why.kind) {
    case 'past':
      return r.past(why.lastYear);
    case 'no-such-day':
      return r.noSuchDay(why.day);
    case 'never-in-years': {
      const y = why.years;
      const years =
        y.length === 1
          ? r.yearsOne(y[0]!)
          : y.length === 2
            ? r.yearsTwo(y[0]!, y[1]!)
            : y.length === 3
              ? r.yearsThree(y[0]!, y[1]!, y[2]!)
              : r.yearsRange(y.length, y[0]!, y[y.length - 1]!);
      return r.neverInYears(years);
    }
    case 'never':
      return r.never(HORIZON_YEARS);
  }
};

const weekdayNames = new Map<string, Intl.DateTimeFormat>();
/** The short weekday (0 = Sunday) in the language: "Fri", "пт". */
const weekdayWords = (weekday: number, code: LocaleCode): string => {
  let format = weekdayNames.get(code);
  if (!format) {
    format = new Intl.DateTimeFormat(code.replace('_', '-'), { weekday: 'short', timeZone: 'UTC' });
    weekdayNames.set(code, format);
  }
  // 1 January 2023 was a Sunday.
  return format.format(Date.UTC(2023, 0, 1 + weekday));
};

/** "Fri 2026-11-20 09:00 UTC": the weekday in the language, the date, time and offset as they are (§5.9). */
export const runWhenWords = (epochMs: number, zone: string, withSeconds: boolean, code: LocaleCode): string => {
  const parts = runWhenParts(epochMs, zone, withSeconds);
  return `${weekdayWords(parts.weekday, code)} ${parts.date} ${parts.time} ${parts.suffix}`;
};

const relativeFormats = new Map<string, Intl.RelativeTimeFormat>();
/** "in 30 minutes", "59 seconds ago", "now", in the language. */
export const relativeWords = (TEXT: CronText, code: LocaleCode, tMs: number, nowMs: number): string => {
  const parts = relativeParts(tMs, nowMs);
  if (!parts) return TEXT.runs.now;
  let format = relativeFormats.get(code);
  if (!format) {
    format = new Intl.RelativeTimeFormat(code.replace('_', '-'), { numeric: 'always' });
    relativeFormats.set(code, format);
  }
  return format.format(parts.value, parts.unit);
};
