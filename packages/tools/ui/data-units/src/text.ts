/**
 * Every word of the Data Units tool: one area, `tool-data-units`, its catalogues in ../locales/<code>.json — English,
 * the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown
 * in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the
 * context and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a refusal comes as a reason (`errorWords`), the notes beside a reading and the line on an
 * ambiguous prefix as data (`noteWords`, `readingWords`), a number in its parts (`numberWords`), a duration in its
 * parts (`durationWords`), the sections of the ladder by id (`sectionWords`) — worded and numbered here by Intl in the
 * host's language. The symbols of the units (kB, KiB, Mbps, B/s), the programs' option letters and the names of the
 * manuals stay as they are. The catalogue's `definition` and `history` groups are the words of the definition (title,
 * summary, the history declaration) for a host that lists the tool in another language; the definition itself stays
 * English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { Message } from '@workspace/i18n/text';
import type {
  Digits,
  DurationParts,
  LadderSection,
  NamedChar,
  Note,
  ReadingInfo,
  Shown,
  TextError,
  TextReason,
  TransferResult,
} from '@workspace/tool-logic-data-units';

const area = defineArea('tool-data-units', en, code => import(`../locales/${code}.json`));

// Positions, counts of characters and the like are not quantities: they take no separator.
const n = (value: number): string => String(value);

export const WORDS = wordsOf(area, {
  digits: { significant: (m: Message, count: number) => m({ count: n(count) }) },
  sections: { baseUnit: (m: Message, title: string) => m({ title }) },
  rows: {
    exactSeconds: (m: Message, value: string) => m({ value }),
    exactBitRate: (m: Message, value: string) => m({ value }),
  },
  copy: { row: (m: Message, name: string) => m({ name }) },
  durations: {
    subsecond: (m: Message, shown: string) => m({ shown }),
    subsecondUnder: (m: Message, shown: string) => m({ shown }),
    about: (m: Message, count: number, years: string) => m({ count, years }),
  },
  suffixes: { intro: (m: Message, date: string) => m({ date }) },
  notes: {
    commaThousands: (m: Message, body: string, whole: string, half: string) => m({ body, whole, half }),
    pointDecimal: (m: Message, body: string, half: string, whole: string) => m({ body, half, whole }),
    lowercaseB: (m: Message, written: string, bits: string, bytes: string, symbol: string) =>
      m({ written, bits, bytes, symbol }),
    bitsName: (m: Message, prefix: string) => m({ prefix }),
    bytesName: (m: Message, prefix: string) => m({ prefix }),
  },
  reading: {
    lineDecimal: (
      m: Message,
      unit: string,
      reading: string,
      one: string,
      words: string,
      source: string,
      otherReading: string,
      otherSource: string,
      number: string,
      other: string,
    ) => m({ unit, reading, one, words, source, otherReading, otherSource, number, other }),
    lineBinary: (
      m: Message,
      unit: string,
      reading: string,
      one: string,
      words: string,
      source: string,
      otherReading: string,
      otherSource: string,
      number: string,
      other: string,
    ) => m({ unit, reading, one, words, source, otherReading, otherSource, number, other }),
  },
  errors: {
    column: (m: Message, column: number, message: string) => m({ column: n(column), message }),
    charQuoted: (m: Message, char: string) => m({ char }),
    charInvisible: (m: Message, code: string) => m({ code }),
    tooLong: (m: Message, max: number) => m({ max: n(max) }),
    groupDigits: (m: Message, sample: string) => m({ sample }),
    exponentRange: (m: Message, max: number, value: string) => m({ max: n(max), value }),
    unexpectedStart: (m: Message, char: string) => m({ char }),
    unexpectedInUnit: (m: Message, char: string) => m({ char }),
    unexpectedAfterUnit: (m: Message, char: string) => m({ char }),
    prefixOnly: (m: Message, written: string, a: string, b: string, c: string) => m({ written, a, b, c }),
    perOther: (m: Message, stem: string) => m({ stem }),
    unknownUnit: (m: Message, written: string) => m({ written }),
    timeTooLong: (m: Message, max: number) => m({ max: n(max) }),
    unexpectedDuration: (m: Message, char: string) => m({ char }),
    unknownTimeUnit: (m: Message, word: string) => m({ word }),
    twice: (m: Message, word: string) => m({ word }),
  },
  restore: { opened: (m: Message, label: string) => m({ label }) },
  entry: {
    convert: (m: Message, value: string, amount: string, units: string) => m({ value, amount, units }),
    convertReading: (m: Message, value: string, amount: string, units: string, reading: string) =>
      m({ value, amount, units, reading }),
    transferTime: (m: Message, size: string, rate: string, overhead: string, words: string) =>
      m({ size, rate, overhead, words }),
    transferRate: (m: Message, size: string, time: string, rate: string) => m({ size, time, rate }),
    transferSize: (m: Message, rate: string, overhead: string, time: string, size: string) =>
      m({ rate, overhead, time, size }),
    overhead: (m: Message, percent: string) => m({ percent }),
  },
});

/** The tool's words in one language. */
export type DataUnitsText = ReturnType<typeof WORDS.in>;

// ----------------------------------------------------------------------------------------------------------------------
// Numbers

const marks = new Map<string, string>();
/** The decimal mark of the language. */
const decimalMark = (code: LocaleCode): string => {
  let mark = marks.get(code);
  if (mark === undefined) {
    mark =
      new Intl.NumberFormat(code.replace('_', '-')).formatToParts(1.1).find(p => p.type === 'decimal')?.value ?? '.';
    marks.set(code, mark);
  }
  return mark;
};

/** A whole number of any size, with the language's digit groups. */
export const groupedWords = (integer: string, code: LocaleCode): string =>
  new Intl.NumberFormat(code.replace('_', '-')).format(BigInt(integer));

/** A number as shown (§5 item 13): the `≈ ` mark, the integer part in the language's groups, its decimal mark. */
export const numberWords = (shown: Shown, code: LocaleCode): string =>
  `${shown.rounded ? '≈ ' : ''}${groupedWords(shown.integer, code)}${shown.fraction ? `${decimalMark(code)}${shown.fraction}` : ''}`;

/** A decimal written with a point ("3.5", "1,234.5" without groups), with the language's decimal mark. */
export const pointWords = (text: string, code: LocaleCode): string => text.replace('.', decimalMark(code));

// ----------------------------------------------------------------------------------------------------------------------
// Refusals, notes, readings

const charWords = (TEXT: DataUnitsText, char: NamedChar): string =>
  char.invisible ? TEXT.errors.charInvisible(char.text) : TEXT.errors.charQuoted(char.text);

const reasonWords = (TEXT: DataUnitsText, reason: TextReason): string => {
  const e = TEXT.errors;
  switch (reason.code) {
    case 'too-long':
      return e.tooLong(reason.max);
    case 'negative':
      return e.negative;
    case 'sign':
      return e.sign;
    case 'no-number':
      return e.noNumber;
    case 'leading-mark':
      return e.leadingMark;
    case 'trailing-mark':
      return e.trailingMark;
    case 'one-decimal':
      return e.oneDecimal;
    case 'mixed-groups':
      return e.mixedGroups;
    case 'groups-after-mark':
      return e.groupsAfterMark;
    case 'underscore':
      return e.underscore;
    case 'group-digits':
      return e.groupDigits(reason.sample);
    case 'exponent-range':
      return e.exponentRange(reason.max, reason.value);
    case 'unexpected-start':
      return e.unexpectedStart(charWords(TEXT, reason.char));
    case 'unexpected-in-unit':
      return e.unexpectedInUnit(charWords(TEXT, reason.char));
    case 'unexpected-after-unit':
      return e.unexpectedAfterUnit(charWords(TEXT, reason.char));
    case 'prefix-only':
      return e.prefixOnly(reason.written, ...reason.options);
    case 'per-other':
      return e.perOther(reason.stem);
    case 'unknown-unit':
      return e.unknownUnit(reason.written);
    case 'time-too-long':
      return e.timeTooLong(reason.max);
    case 'time-negative':
      return e.timeNegative;
    case 'time-no-number':
      return e.timeNoNumber;
    case 'clock':
      return e.clock;
    case 'clock-range':
      return e.clockRange;
    case 'unit-after':
      return e.unitAfter;
    case 'unexpected-duration':
      return e.unexpectedDuration(charWords(TEXT, reason.char));
    case 'unknown-time-unit':
      return e.unknownTimeUnit(reason.word);
    case 'twice':
      return e.twice(reason.word);
    case 'overhead':
      return e.overhead;
    case 'size-is-rate':
      return e.sizeIsRate;
    case 'rate-is-size':
      return e.rateIsSize;
    case 'rate-no-unit':
      return e.rateNoUnit;
    case 'zero-rate':
      return e.zeroRate;
    case 'zero-time':
      return e.zeroTime;
  }
};

/** An error under a field, with its column when it has a place (§6), in the tool's language. */
export const errorWords = (TEXT: DataUnitsText, error: TextError): string => {
  const said = reasonWords(TEXT, error.reason);
  return error.start < 0 ? said : TEXT.errors.column(error.start + 1, said);
};

const PREFIX_KEYS = [
  'kilo',
  'mega',
  'giga',
  'tera',
  'peta',
  'exa',
  'zetta',
  'yotta',
  'ronna',
  'quetta',
  'kibi',
  'mebi',
  'gibi',
  'tebi',
  'pebi',
  'exbi',
  'zebi',
  'yobi',
  'robi',
  'quebi',
] as const;

/** A prefix's name (`mega`, `kibi`) in the language. */
const prefixWords = (TEXT: DataUnitsText, prefix: string): string => {
  const key = PREFIX_KEYS.find(k => k === prefix);
  return key ? TEXT.prefixes[key] : prefix;
};

/** A note beside a reading, in the tool's language. */
export const noteWords = (TEXT: DataUnitsText, code: LocaleCode, note: Note): string => {
  const t = TEXT.notes;
  switch (note.code) {
    case 'comma-thousands':
      return t.commaThousands(note.body, note.whole, pointWords(note.half, code));
    case 'point-decimal':
      return t.pointDecimal(pointWords(note.body, code), pointWords(note.half, code), note.whole);
    case 'no-unit':
      return t.noUnit;
    case 'time-no-unit':
      return t.timeNoUnit;
    case 'lowercase-b': {
      const prefix = prefixWords(TEXT, note.prefix);
      return t.lowercaseB(note.written, t.bitsName(prefix), t.bytesName(prefix), note.symbol);
    }
  }
};

/** The base units' words: bytes, bits, bytes per second, bits per second. */
const unitsWords = (TEXT: DataUnitsText, base: 'byte' | 'bit', rate: boolean): string =>
  base === 'byte'
    ? rate
      ? TEXT.units.bytesPerSecond
      : TEXT.units.bytes
    : rate
      ? TEXT.units.bitsPerSecond
      : TEXT.units.bits;

/** The line on an ambiguous prefix (§5 items 8, 14), in the tool's language. */
export const readingWords = (TEXT: DataUnitsText, code: LocaleCode, info: ReadingInfo): string => {
  const r = TEXT.reading;
  const other = info.reading === 'decimal' ? 'binary' : 'decimal';
  const nameOf = (x: 'decimal' | 'binary') => (x === 'decimal' ? r.decimal : r.binary);
  const sourceOf = (x: 'decimal' | 'binary') => (x === 'decimal' ? r.siSource : r.jedecSource);
  const line = info.reading === 'decimal' ? r.lineDecimal : r.lineBinary;
  return line(
    info.written,
    nameOf(info.reading),
    groupedWords(info.one, code),
    unitsWords(TEXT, info.base, info.rate),
    sourceOf(info.reading),
    nameOf(other),
    sourceOf(other),
    info.number,
    numberWords(info.other, code),
  );
};

// ----------------------------------------------------------------------------------------------------------------------
// The ladder, the time, the rows

/** A section's title (§8): Bytes, Bits, Bytes per second, Bits per second. */
export const sectionTitle = (TEXT: DataUnitsText, section: LadderSection): string =>
  section.id === 'bytes'
    ? section.rate
      ? TEXT.sections.bytesPerSecond
      : TEXT.sections.bytes
    : section.rate
      ? TEXT.sections.bitsPerSecond
      : TEXT.sections.bits;

export const decimalTitle = (TEXT: DataUnitsText, section: LadderSection): string =>
  section.id === 'bytes' ? TEXT.sections.decimalBytes : TEXT.sections.decimalBits;
export const binaryTitle = (TEXT: DataUnitsText, section: LadderSection): string =>
  section.id === 'bytes' ? TEXT.sections.binaryBytes : TEXT.sections.binaryBits;

/** The base unit row's label of a section: `bytes`, `bits` as words, `B/s`, `bit/s` as symbols. */
export const baseLabel = (TEXT: DataUnitsText, section: LadderSection, label: string): string =>
  section.rate ? label : section.id === 'bytes' ? TEXT.units.bytes : TEXT.units.bits;

/** A duration in words (§5 item 18), in the tool's language: "6 minutes 16 seconds (about 1.5 years)". */
export const durationWords = (TEXT: DataUnitsText, code: LocaleCode, parts: DurationParts): string => {
  const d = TEXT.durations;
  if (parts.kind === 'zero') return d.zero;
  if (parts.kind === 'subsecond') {
    const shown = numberWords(parts.shown, code);
    return parts.under ? d.subsecondUnder(shown) : d.subsecond(shown);
  }
  const pieces: string[] = [];
  if (parts.days) pieces.push(d.days(Number(parts.days)));
  if (parts.hours) pieces.push(d.hours(Number(parts.hours)));
  if (parts.minutes) pieces.push(d.minutes(Number(parts.minutes)));
  if (parts.seconds)
    pieces.push(
      d.seconds(Number(`${parts.seconds.whole}${parts.seconds.fraction ? `.${parts.seconds.fraction}` : ''}`)),
    );
  let words = `${parts.approx ? '≈ ' : ''}${pieces.join(' ')}`;
  if (parts.yearsTenths !== null) {
    const whole = parts.yearsTenths / 10n;
    const tenth = parts.yearsTenths % 10n;
    const years = `${groupedWords(whole.toString(), code)}${tenth ? `${decimalMark(code)}${tenth}` : ''}`;
    // `1` year only when it is exactly one (plural forms by the number, as the language counts it).
    words += ` ${d.about(tenth ? Number(whole) + 0.5 : Number(whole), years)}`;
  }
  return words;
};

/** A line of a result: its id, its label, what is shown and what Copy copies. */
export interface Line {
  id: string;
  label: string;
  value: string;
  copy: string;
}

/** The rows of a transfer time (§5 item 17) in the tool's language. */
export const timeLines = (
  TEXT: DataUnitsText,
  code: LocaleCode,
  result: Extract<TransferResult, { kind: 'time' }>,
): Line[] => {
  const words = durationWords(TEXT, code, result.parts);
  const lines: Line[] = [
    { id: 'time', label: TEXT.rows.time, value: words, copy: words.replace(/^≈ /, '') },
    { id: 'seconds', label: TEXT.rows.seconds, value: numberWords(result.seconds, code), copy: result.seconds.copy },
    { id: 'clock', label: 'h:mm:ss', value: clockWords(result.clock, code), copy: result.clock.replace(/^≈ /, '') },
  ];
  if (result.exact !== null)
    lines.push({
      id: 'exact',
      label: TEXT.rows.exact,
      value: TEXT.rows.exactSeconds(pointWords(result.exact, code)),
      copy: result.exact,
    });
  if (result.effective)
    lines.push({
      id: 'effective',
      label: TEXT.rows.effective,
      value: `${numberWords(result.effective.shown, code)} ${result.effective.written}`,
      copy: result.effective.shown.copy,
    });
  return lines;
};

/** The clock `1:30:00.250` with the language's decimal mark (the milliseconds' point). */
const clockWords = (clock: string, code: LocaleCode): string => pointWords(clock, code);

/** The rows beside a solved ladder (§5 item 17): the exact rate when it never ends, the effective rate. */
export const ladderLines = (
  TEXT: DataUnitsText,
  code: LocaleCode,
  result: Extract<TransferResult, { kind: 'ladder' }>,
): Line[] => {
  const lines: Line[] = [];
  if (result.exact !== null)
    lines.push({
      id: 'exact',
      label: TEXT.rows.exact,
      value: TEXT.rows.exactBitRate(result.exact),
      copy: result.exact,
    });
  if (result.effective)
    lines.push({
      id: 'effective',
      label: TEXT.rows.effective,
      value: `${numberWords(result.effective.shown, code)} ${result.effective.written}`,
      copy: result.effective.shown.copy,
    });
  return lines;
};

/** The title of a solved ladder: Rate needed, Size moved. */
export const solvedTitle = (TEXT: DataUnitsText, rate: boolean): string =>
  rate ? TEXT.rows.rateNeeded : TEXT.rows.sizeMoved;

export const digitsWords = (TEXT: DataUnitsText, digits: Digits): string =>
  digits === 'exact' ? TEXT.digits.exact : TEXT.digits.significant(digits);
