/**
 * Every word of the Date Calculator: one area, `tool-date-calc`, its catalogues in ../locales/<code>.json — English, the
 * source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown in it
 * (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context and
 * the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: what a moment, a duration or a result says comes as data (`Say`, `sayWords`), a length
 * and a duration as parts (`lengthWords`, `partsWords`), a weekday and a month as numbers named by Intl in the host's
 * language. Dates, times, offsets, ISO 8601 durations, the names of the zones and the words of the long zone names
 * (Intl's own, English) stay as they are. The catalogue's `definition` and `history` groups are the words of the
 * definition (title, summary, the history declaration) for a host that lists the tool in another language; the
 * definition itself stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { Message } from '@workspace/i18n/text';
import type { Dst, Length, Say, WordParts } from '@workspace/tool-logic-date-calc';

const area = defineArea('tool-date-calc', en, code => import(`../locales/${code}.json`));

export const WORDS = wordsOf(area, {
  moment: {
    zoneOf: (m: Message, label: string) => m({ label }),
    nowOf: (m: Message, label: string) => m({ label }),
  },
  table: {
    copyTime: (m: Message, zone: string) => m({ zone }),
    moveUp: (m: Message, zone: string) => m({ zone }),
    moveDown: (m: Message, zone: string) => m({ zone }),
    remove: (m: Message, zone: string) => m({ zone }),
  },
  refusals: {
    already: (m: Message, zone: string) => m({ zone }),
    full: (m: Message, max: number) => m({ max: String(max) }),
  },
  rows: { result: (m: Message, zone: string) => m({ zone }) },
  copy: {
    row: (m: Message, name: string) => m({ name }),
    resultIn: (m: Message, zone: string) => m({ zone }),
  },
  units: {
    year: (m: Message, count: number, n: string) => m({ count, n }),
    month: (m: Message, count: number, n: string) => m({ count, n }),
    week: (m: Message, count: number, n: string) => m({ count, n }),
    day: (m: Message, count: number, n: string) => m({ count, n }),
    hour: (m: Message, count: number, n: string) => m({ count, n }),
    minute: (m: Message, count: number, n: string) => m({ count, n }),
    second: (m: Message, count: number, n: string) => m({ count, n }),
    millisecond: (m: Message, count: number, n: string) => m({ count, n }),
  },
  dst: {
    dst: (m: Message, length: string) => m({ length }),
    none: (m: Message, year: string) => m({ year }),
  },
  says: {
    momentTooLong: (m: Message, max: number) => m({ max: String(max) }),
    digitsTooMany: (m: Message, digits: number) => m({ digits: String(digits) }),
    monthNone: (m: Message, text: string) => m({ text }),
    dayNone: (m: Message, text: string) => m({ text }),
    notADate: (m: Message, date: string, month: string, year: string, days: number) =>
      m({ date, month, year, days: String(days) }),
    unknownZone: (m: Message, zone: string) => m({ zone }),
    offsetRange: (m: Message, text: string) => m({ text }),
    dateHint: (m: Message, date: string) => m({ date }),
    yearHint: (m: Message, year: string) => m({ year }),
    bracketZone: (m: Message, zone: string) => m({ zone }),
    offsetMismatch: (m: Message, offset: string, zone: string, real: string) => m({ offset, zone, real }),
    gapMoment: (m: Message, clock: string, zone: string, date: string, shift: string, iso: string) =>
      m({ clock, zone, date, shift, iso }),
    gapResult: (m: Message, clock: string, zone: string, date: string, shift: string, iso: string) =>
      m({ clock, zone, date, shift, iso }),
    overlapMoment: (
      m: Message,
      clock: string,
      zone: string,
      date: string,
      shift: string,
      first: string,
      second: string,
    ) => m({ clock, zone, date, shift, first, second }),
    overlapResult: (
      m: Message,
      clock: string,
      zone: string,
      date: string,
      shift: string,
      first: string,
      second: string,
    ) => m({ clock, zone, date, shift, first, second }),
    readUnixSeconds: (m: Message, digits: number, iso: string, weekday: string) =>
      m({ count: digits, digits: String(digits), iso, weekday }),
    readUnixMilliseconds: (m: Message, digits: number, iso: string, weekday: string) =>
      m({ count: digits, digits: String(digits), iso, weekday }),
    readMoment: (m: Message, iso: string, weekday: string) => m({ iso, weekday }),
    durationTooLong: (m: Message, max: number) => m({ max: String(max) }),
    unitTwice: (m: Message, field: string) => m({ field }),
    readDuration: (m: Message, iso: string, words: string) => m({ iso, words }),
    readDurationMinus: (m: Message, iso: string, words: string) => m({ iso, words }),
    dayConstrained: (m: Message, day: number, month: string, year: string, last: number) =>
      m({ day: String(day), month, year, last: String(last) }),
    clocksChangedMoments: (m: Message, zone: string, before: string, after: string) => m({ zone, before, after }),
    clocksChangedResult: (m: Message, zone: string, before: string, after: string) => m({ zone, before, after }),
    differBy: (m: Message, length: string) => m({ length }),
    clockChanges: (m: Message, list: string) => m({ list }),
    clockChangesMore: (m: Message, list: string, count: number) => m({ list, count }),
    zoneOfFrom: (m: Message, zone: string, iso: string) => m({ zone, iso }),
  },
  restore: { opened: (m: Message, label: string) => m({ label }) },
  entry: { zones: (m: Message, moment: string, zones: string) => m({ moment, zones }) },
});

/** The tool's words in one language. */
export type DateCalcText = ReturnType<typeof WORDS.in>;

const tag = (code: LocaleCode): string => code.replace('_', '-');

const plainFormats = new Map<string, Intl.NumberFormat>();
/** A count of any size without digit groups ("12345"), with the language's decimal mark when it has a fraction. */
const plain = (value: number, code: LocaleCode): string => {
  let f = plainFormats.get(code);
  if (!f)
    plainFormats.set(code, (f = new Intl.NumberFormat(tag(code), { useGrouping: false, maximumFractionDigits: 3 })));
  return f.format(value);
};

const weekdayFormats = new Map<string, Intl.DateTimeFormat>();
/** The weekday (0 = Sunday) in full, in the language. */
export const weekdayWords = (weekday: number, code: LocaleCode): string => {
  let f = weekdayFormats.get(code);
  if (!f) weekdayFormats.set(code, (f = new Intl.DateTimeFormat(tag(code), { weekday: 'long', timeZone: 'UTC' })));
  // 1 January 2023 was a Sunday.
  return f.format(Date.UTC(2023, 0, 1 + weekday));
};

const monthFormats = new Map<string, Intl.DateTimeFormat>();
/** The month (1–12) by name, in the language (standalone: "March", "Март" → "март" where the language lowers it). */
export const monthWords = (month: number, code: LocaleCode): string => {
  let f = monthFormats.get(code);
  if (!f) monthFormats.set(code, (f = new Intl.DateTimeFormat(tag(code), { month: 'long', timeZone: 'UTC' })));
  return f.format(Date.UTC(2023, month - 1, 1));
};

/** A length of whole seconds in words: "1 hour 30 minutes", "44 minutes 30 seconds", "5 milliseconds". */
export const lengthWords = (TEXT: DateCalcText, code: LocaleCode, length: Length): string => {
  const u = TEXT.units;
  if ('ms' in length) return u.millisecond(length.ms, plain(length.ms, code));
  const pieces: string[] = [];
  if (length.hours) pieces.push(u.hour(length.hours, plain(length.hours, code)));
  if (length.minutes) pieces.push(u.minute(length.minutes, plain(length.minutes, code)));
  if (length.seconds) pieces.push(u.second(length.seconds, plain(length.seconds, code)));
  return pieces.join(' ');
};

/** Seconds and milliseconds together as a number ("7.008" → 7.008). */
const secondsOf = (ms: bigint): number => Number(ms) / 1000;

/** A duration or an exact time in words: "1 month, 2 days, 7.008 seconds"; "0 seconds" when all are zero. */
export const partsWords = (TEXT: DateCalcText, code: LocaleCode, p: WordParts): string => {
  const u = TEXT.units;
  const out: string[] = [];
  const add = (n: bigint | undefined, say: (count: number, n: string) => string) => {
    if (n) out.push(say(Number(n), plain(Number(n), code)));
  };
  add(p.years, u.year);
  add(p.months, u.month);
  add(p.weeks, u.week);
  add(p.days, u.day);
  add(p.hours, u.hour);
  add(p.minutes, u.minute);
  if (p.secondsMs) out.push(u.second(secondsOf(p.secondsMs), plain(secondsOf(p.secondsMs), code)));
  return out.length ? out.join(', ') : u.zero;
};

/** A sign before words: "-1 month", "-(30 days, 23 hours)". */
export const signedWords = (negative: boolean, text: string): string =>
  !negative ? text : text.includes(',') ? `-(${text})` : `-${text}`;

/** The "daylight saving" column (§5.7), in the tool's language. */
export const dstWords = (TEXT: DateCalcText, code: LocaleCode, dst: Dst): string =>
  dst.kind === 'dst'
    ? TEXT.dst.dst(lengthWords(TEXT, code, lengthOfMs(dst.saveMs)))
    : dst.kind === 'standard'
      ? TEXT.dst.standard
      : TEXT.dst.none(String(dst.year));

const lengthOfMs = (ms: number): Length => {
  const total = Math.round(Math.abs(ms) / 1000);
  return total > 0
    ? { hours: Math.floor(total / 3600), minutes: Math.floor(total / 60) % 60, seconds: total % 60 }
    : { ms: Math.abs(ms) };
};

/** What a moment, a duration or a result says (§5, §6), in the tool's language. */
export const sayWords = (TEXT: DateCalcText, code: LocaleCode, say: Say): string => {
  const s = TEXT.says;
  switch (say.code) {
    case 'moment-too-long':
      return s.momentTooLong(say.max);
    case 'digits-too-many':
      return s.digitsTooMany(say.digits);
    case 'out-of-range':
      return s.outOfRange;
    case 'result-out-of-range':
      return s.resultOutOfRange;
    case 'slashed':
      return s.slashed;
    case 'not-a-moment':
      return s.notAMoment;
    case 'year-zero':
      return s.yearZero;
    case 'month-none':
      return s.monthNone(say.text);
    case 'day-none':
      return s.dayNone(say.text);
    case 'not-a-date':
      return s.notADate(say.date, monthWords(say.month, code), say.year, say.days);
    case 'hours':
      return s.hours;
    case 'minutes':
      return s.minutes;
    case 'seconds':
      return s.seconds;
    case 'unknown-zone':
      return s.unknownZone(say.zone);
    case 'offset-range':
      return s.offsetRange(say.text);
    case 'finer-dropped':
      return s.finerDropped;
    case 'leap-second':
      return s.leapSecond;
    case 'date-hint':
      return s.dateHint(say.date);
    case 'year-hint':
      return s.yearHint(say.year);
    case 'bracket-zone':
      return s.bracketZone(say.zone);
    case 'offset-mismatch':
      return s.offsetMismatch(say.offset, say.zone, say.real);
    case 'gap': {
      const shift = lengthWords(TEXT, code, say.shift);
      return say.part === 'moment'
        ? s.gapMoment(say.clock, say.zone, say.date, shift, say.iso)
        : s.gapResult(say.clock, say.zone, say.date, shift, say.iso);
    }
    case 'overlap': {
      const shift = lengthWords(TEXT, code, say.shift);
      return say.part === 'moment'
        ? s.overlapMoment(say.clock, say.zone, say.date, shift, say.first, say.second)
        : s.overlapResult(say.clock, say.zone, say.date, shift, say.first, say.second);
    }
    case 'read-unix':
      return (say.unit === 'seconds' ? s.readUnixSeconds : s.readUnixMilliseconds)(
        say.digits,
        say.iso,
        weekdayWords(say.weekday, code),
      );
    case 'read-moment':
      return s.readMoment(say.iso, weekdayWords(say.weekday, code));
    case 'duration-too-long':
      return s.durationTooLong(say.max);
    case 'not-a-duration':
      return s.notADuration;
    case 'sign-at-start':
      return s.signAtStart;
    case 'whole-numbers':
      return s.wholeNumbers;
    case 'finer-than-ms':
      return s.finerThanMs;
    case 'm-is-minutes':
      return s.mIsMinutes;
    case 'iso-needs-number':
      return s.isoNeedsNumber;
    case 'iso-time-after-t':
      return s.isoTimeAfterT;
    case 'iso-order':
      return s.isoOrder;
    case 'iso-fraction-last':
      return s.isoFractionLast;
    case 'too-large':
      return s.tooLarge;
    case 'unit-twice':
      return s.unitTwice(TEXT.fieldNames[say.field]);
    case 'read-duration': {
      const words = partsWords(TEXT, code, say.parts);
      return say.minus ? s.readDurationMinus(say.iso, words) : s.readDuration(say.iso, words);
    }
    case 'day-constrained':
      return s.dayConstrained(say.day, monthWords(say.month, code), say.year, say.last);
    case 'clocks-changed': {
      const main =
        say.between === 'moments'
          ? s.clocksChangedMoments(say.zone, say.before, say.after)
          : s.clocksChangedResult(say.zone, say.before, say.after);
      const list = say.changes.join('; ');
      const changes =
        say.changes.length === 0 ? '' : say.more > 0 ? s.clockChangesMore(list, say.more) : s.clockChanges(list);
      const lead = say.differBy ? `${s.differBy(lengthWords(TEXT, code, say.differBy))} ` : '';
      return `${lead}${main}${changes ? ` ${changes}` : ''}`;
    }
    case 'to-earlier':
      return s.toEarlier;
    case 'zone-of-from':
      return s.zoneOfFrom(say.zone, say.iso);
  }
};
