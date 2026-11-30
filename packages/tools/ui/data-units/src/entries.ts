/**
 * The Data Units tool's history entries (schema 1 of `dataUnitsHistory`, docs/tools/specs/data-units.md §11): the
 * payload and label of each kind, and reading a payload back field by field (a damaged entry falls back to defaults).
 * Loaded with the component.
 */
import { durationWords, numberWords } from './text';
import { DIGITS, div, parseValue, ratio, showNumber, solveTransfer } from '@workspace/tool-logic-data-units';
import type { DataUnitsText } from './text';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { Digits, Reading, Solve, TransferFields } from '@workspace/tool-logic-data-units';
import type { HistoryDraft } from '@workspace/tools-host';

const clip = (text: string, n = 40): string => {
  const t = text.trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

/** The words a history entry is written in: the tool's, in the language of the moment, and the language's code. */
export interface EntryWords {
  TEXT: DataUnitsText;
  code: LocaleCode;
}

export interface ConvertState {
  value: string;
  reading: Reading;
  digits: Digits;
}

/** "250 MB = 250,000,000 bytes · decimal"; null while the value does not read. */
export const convertDraft = ({ TEXT, code }: EntryWords, s: ConvertState): HistoryDraft | null => {
  const parsed = parseValue(s.value, s.reading, s.digits);
  if (!parsed?.ok) return null;
  const { value } = parsed;
  const amount = numberWords(showNumber(div(value.bits, ratio(value.unit?.base === 'bit' ? 1n : 8n)), 'exact'), code);
  const bits = value.unit?.base === 'bit';
  const units = bits
    ? value.rate
      ? TEXT.units.bitsPerSecond
      : TEXT.units.bits
    : value.rate
      ? TEXT.units.bytesPerSecond
      : TEXT.units.bytes;
  const reading = s.reading === 'decimal' ? TEXT.reading.decimal : TEXT.reading.binary;
  return {
    kind: 'convert',
    payload: { value: s.value, reading: s.reading, digits: s.digits },
    label:
      value.unit?.system === 'ambiguous'
        ? TEXT.entry.convertReading(clip(s.value), amount, units, reading)
        : TEXT.entry.convert(clip(s.value), amount, units),
    text: s.value.slice(0, 2000),
  };
};

export interface TransferState extends TransferFields {
  reading: Reading;
  digits: Digits;
}

/** "4.7 GB at 100 Mbps → 6 minutes 16 seconds"; null while there is no answer. */
export const transferDraft = ({ TEXT, code }: EntryWords, s: TransferState): HistoryDraft | null => {
  const answer = solveTransfer(s, s.reading, s.digits);
  const result = answer.result;
  if (!result) return null;
  const { reading, digits, ...fields } = s;
  const at = s.overhead.trim() ? ` ${TEXT.entry.overhead(clip(s.overhead, 8).replace(/\s*%$/, ''))}` : '';
  const label =
    result.kind === 'time'
      ? TEXT.entry.transferTime(clip(s.size), clip(s.rate), at, durationWords(TEXT, code, result.parts))
      : s.solve === 'rate'
        ? TEXT.entry.transferRate(clip(s.size), clip(s.time), numberWords(showNumber(result.bits, 6), code))
        : TEXT.entry.transferSize(
            clip(s.rate),
            at,
            clip(s.time),
            numberWords(showNumber(div(result.bits, ratio(8n)), 6), code),
          );
  return {
    kind: 'transfer',
    payload: { ...fields, reading, digits },
    label,
    text: `${s.size}\n${s.rate}\n${s.time}\n${s.overhead}`.slice(0, 2000),
  };
};

export type Restored =
  | { task: 'convert'; value: string; reading: Reading; digits: Digits }
  | ({ task: 'transfer'; reading: Reading; digits: Digits } & TransferFields);

const text = (v: unknown): string => (typeof v === 'string' ? v : '');
const readingOf = (v: unknown): Reading => (v === 'binary' ? 'binary' : 'decimal');
const digitsOf = (v: unknown): Digits => ((DIGITS as readonly unknown[]).includes(v) ? (v as Digits) : 'exact');
const solveOf = (v: unknown): Solve => (v === 'rate' || v === 'size' ? v : 'time');

/** An opened entry back into its task's fields. */
export const readEntry = (kind: string, payload: unknown): Restored | null => {
  const p = (payload ?? {}) as Record<string, unknown>;
  if (kind === 'convert')
    return { task: 'convert', value: text(p.value), reading: readingOf(p.reading), digits: digitsOf(p.digits) };
  if (kind === 'transfer')
    return {
      task: 'transfer',
      solve: solveOf(p.solve),
      size: text(p.size),
      rate: text(p.rate),
      time: text(p.time),
      overhead: text(p.overhead),
      reading: readingOf(p.reading),
      digits: digitsOf(p.digits),
    };
  return null;
};
