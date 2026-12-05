/**
 * Every word of the Unix Time tool: one area, `tool-unix-time`, its catalogues in ../locales/<code>.json — English, the
 * source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown in it
 * (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context and
 * the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a refusal and a note of the parser come as data (`reasonWords`, `noteWords`) and the
 * names of months and weekdays, the readable date and the relative time are written by `Intl` in the host's language.
 * Standard forms (ISO 8601, RFC 2822, the HTTP date) stay as the standards write them. The catalogue's `definition`
 * and `history` groups are the words of the definition for a host that lists the tool in another language; the
 * definition itself stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import { MAX_INPUT, monthName, weekdayName } from '@workspace/tool-logic-unix-time';
import type { Message } from '@workspace/i18n/text';
import type { NoteReason, ParseReason } from '@workspace/tool-logic-unix-time';

const area = defineArea('tool-unix-time', en, code => import(`../locales/${code}.json`));

const two = (n: number): string => String(n).padStart(2, '0');

export const WORDS = wordsOf(area, {
  results: {
    isoZone: (m: Message, zone: string) => m({ zone }),
    copyIsoZone: (m: Message, zone: string) => m({ zone }),
  },
  errors: {
    tooManyDigits: (m: Message, digits: number) => m({ digits: String(digits) }),
    tooLong: (m: Message, max: number) => m({ max }),
    separators: (m: Message, fixed: string) => m({ fixed }),
    writeDashes: (m: Message, date: string) => m({ date }),
    writeIso: (m: Message, year: string, month: string, day: string) => m({ year, month, day }),
    ambiguous: (m: Message, text: string, first: string, second: string, isoFirst: string, isoSecond: string) =>
      m({ text, first, second, isoFirst, isoSecond }),
    slashedOrder: (m: Message, date: string) => m({ date }),
    month: (m: Message, month: number) => m({ month: String(month) }),
    notADate: (m: Message, date: string, month: string, year: string, days: number) =>
      m({ date, month, year, count: days }),
    unknownZone: (m: Message, zone: string) => m({ zone }),
    offsetRangeIso: (m: Message, offset: string) => m({ offset }),
    offsetRange: (m: Message, offset: string) => m({ offset }),
  },
  notes: {
    readAs: (m: Message, unit: string, digits: number) => m({ unit, count: digits }),
    ifDate: (m: Message, date: string) => m({ date }),
    noOffset: (m: Message, zone: string) => m({ zone }),
    weekday: (m: Message, written: string, date: string, weekday: string) => m({ written, date, weekday }),
    offsetMismatch: (m: Message, offset: string, zone: string, zoneOffset: string) => m({ offset, zone, zoneOffset }),
    gap: (m: Message, at: string, zone: string, on: string, shift: string, shown: string) =>
      m({ at, zone, on, shift, shown }),
    overlap: (m: Message, at: string, zone: string, on: string, shift: string, offset: string, second: string) =>
      m({ at, zone, on, shift, offset, second }),
  },
  restore: {
    opened: (m: Message, label: string) => m({ label }),
  },
});

/** The tool's words in one language. */
export type UnixTimeText = ReturnType<typeof WORDS.in>;

/** "1 hour", "44 minutes 30 seconds": a length of time in the tool's language (as the logic's `formatDuration`). */
export const durationWords = (TEXT: UnixTimeText, ms: number): string => {
  const total = Math.round(Math.abs(ms) / 1000);
  const d = TEXT.duration;
  return [
    [Math.floor(total / 3600), d.hours],
    [Math.floor(total / 60) % 60, d.minutes],
    [total % 60, d.seconds],
  ]
    .filter(([n]) => (n as number) > 0)
    .map(([n, words]) => (words as (count: number) => string)(n as number))
    .join(' ');
};

/** A month and a day as the language writes them ("January 5", "5 января"); `locale` is the date locale. */
const monthDay = (month: number, day: number, locale: string): string =>
  new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', timeZone: 'UTC' }).format(
    Date.UTC(2000, month - 1, day),
  );

/** Why the parser refused the text, in the tool's language (the logic gives the reason as data). */
export const reasonWords = (TEXT: UnixTimeText, reason: ParseReason, locale: string): string => {
  const e = TEXT.errors;
  switch (reason.code) {
    case 'too-long':
      return e.tooLong(MAX_INPUT);
    case 'out-of-range':
      return e.outOfRange;
    case 'exponent':
      return e.exponent;
    case 'decimal-comma':
      return e.decimalComma;
    case 'not-read':
      return e.notRead;
    case 'not-read-slashed':
      return e.notReadSlashed;
    case 'too-many-digits':
      return e.tooManyDigits(reason.digits);
    case 'separators':
      return e.separators(reason.fixed);
    case 'write-dashes':
      return e.writeDashes(reason.date);
    case 'write-iso':
      return e.writeIso(reason.year, reason.month, reason.day);
    case 'ambiguous':
      return e.ambiguous(
        reason.text,
        monthDay(reason.a, reason.b, locale),
        monthDay(reason.b, reason.a, locale),
        `${reason.year}-${two(reason.a)}-${two(reason.b)}`,
        `${reason.year}-${two(reason.b)}-${two(reason.a)}`,
      );
    case 'slashed-order':
      return e.slashedOrder(reason.date);
    case 'month':
      return e.month(reason.month);
    case 'not-a-date':
      return e.notADate(reason.date, monthName(reason.month, locale), reason.year, reason.days);
    case 'hours':
      return e.hours;
    case 'minutes':
      return e.minutes;
    case 'seconds':
      return e.seconds;
    case 'year-zero':
      return e.yearZero;
    case 'unknown-zone':
      return e.unknownZone(reason.zone);
    case 'offset-range-iso':
      return e.offsetRangeIso(reason.offset);
    case 'offset-range':
      return e.offsetRange(reason.offset);
  }
};

/** What a note says, in the tool's language (the logic gives the note as data). */
export const noteWords = (TEXT: UnixTimeText, note: NoteReason, locale: string): string => {
  const n = TEXT.notes;
  switch (note.code) {
    case 'read-as':
      return n.readAs(n.units[note.unit], note.digits);
    case 'finer-dropped':
      return n.finerDropped;
    case 'if-date':
      return n.ifDate(note.date);
    case 'no-offset':
      return n.noOffset(note.zone);
    case 'leap-second':
      return n.leapSecond;
    case 'weekday':
      return n.weekday(note.written, note.date, weekdayName(note.weekday, locale));
    case 'offset-mismatch':
      return n.offsetMismatch(note.offset, note.zone, note.zoneOffset);
    case 'gap':
      return n.gap(note.at, note.zone, note.on, durationWords(TEXT, note.shiftMs), note.shown);
    case 'overlap':
      return n.overlap(note.at, note.zone, note.on, durationWords(TEXT, note.shiftMs), note.offset, note.second);
  }
};
