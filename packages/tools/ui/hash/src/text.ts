/**
 * Every word of the Hash tool: one area, `tool-hash`, its catalogues in ../locales/<code>.json — English, the source,
 * ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown in it
 * (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context and
 * the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a refusal of Hex or Base64 comes as a reason (`reasonWords`), a size, a rate and a time
 * left as numbers and units (`sizeWords`, `rateWords`, `leftWords`), worded here. Algorithm names, the output formats
 * and the names Hex and Base64 are standards' names and stay as they are. The catalogue's `definition` and `history`
 * groups are the words of the definition (title, summary, the history declaration) for a host that lists the tool in
 * another language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { formatNumber } from '@workspace/i18n/format';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import { rateMegabytes, remainingParts, sizeParts } from '@workspace/tool-logic-hash';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { Message } from '@workspace/i18n/text';
import type { DecodeReason } from '@workspace/tool-logic-hash';

const area = defineArea('tool-hash', en, code => import(`../locales/${code}.json`));

// Positions and counts of digits are small whole numbers that never take a separator.
const at = (m: Message, position: number, char: string) => m({ position: String(position), char });

export const WORDS = wordsOf(area, {
  messages: {
    progress: (m: Message, percent: number) => m({ percent: String(percent) }),
    progressWithRate: (m: Message, percent: number, rate: string, left: string) =>
      m({ percent: String(percent), rate, left }),
  },
  compare: {
    matches: (m: Message, algorithm: string) => m({ algorithm }),
  },
  errors: {
    notHex: at,
    hexOdd: (m: Message, digits: number) => m({ digits: String(digits) }),
    paddingCount: (m: Message, position: number) => m({ position: String(position) }),
    paddingMiddle: (m: Message, position: number) => m({ position: String(position) }),
    notBase64: at,
    alphabetMix: (m: Message, position: number, char: string, alphabet: string, first: string) =>
      m({ position: String(position), char, alphabet, first }),
  },
  size: {
    kb: (m: Message, value: string) => m({ value }),
    mb: (m: Message, value: string) => m({ value }),
    rate: (m: Message, value: string) => m({ value }),
    leftSeconds: (m: Message, value: string) => m({ value }),
    leftMinutes: (m: Message, value: string) => m({ value }),
  },
  restore: {
    opened: (m: Message, label: string) => m({ label }),
    openedFile: (m: Message, label: string) => m({ label }),
  },
});

/** The tool's words in one language. */
export type HashText = ReturnType<typeof WORDS.in>;

/** Why a text was refused, in the tool's language (the logic gives the reason as data). */
export const reasonWords = (TEXT: HashText, reason: DecodeReason): string => {
  const e = TEXT.errors;
  switch (reason.code) {
    case 'not-hex':
      return e.notHex(reason.position, reason.char);
    case 'hex-odd':
      return e.hexOdd(reason.digits);
    case 'padding-count':
      return e.paddingCount(reason.position);
    case 'padding-middle':
      return e.paddingMiddle(reason.position);
    case 'not-base64':
      return e.notBase64(reason.position, reason.char);
    case 'alphabet-mix':
      return e.alphabetMix(
        reason.position,
        reason.char,
        reason.alphabet === 'standard' ? e.alphabets.standard : e.alphabets.urlSafe,
        reason.first,
      );
    case 'base64-length':
      return e.base64Length;
  }
};

/** A number with at most `digits` decimals in the language (`code`). */
const number = (value: number, digits: number, code: LocaleCode): string =>
  formatNumber(value, { maximumFractionDigits: digits }, code);

/** A file's size for people (§8): base 1 024, as the logic's `formatSize` counts, in the tool's language. */
export const sizeWords = (TEXT: HashText, code: LocaleCode, bytes: number): string => {
  const { value, unit } = sizeParts(bytes);
  return unit === 'byte'
    ? TEXT.size.bytes(value)
    : unit === 'KiB'
      ? TEXT.size.kb(number(value, 1, code))
      : TEXT.size.mb(number(value, 1, code));
};

/** The throughput while a file is hashed (§8), in the tool's language. */
export const rateWords = (TEXT: HashText, code: LocaleCode, bytesPerSecond: number): string =>
  TEXT.size.rate(number(rateMegabytes(bytesPerSecond), 0, code));

/** The time left while a file is hashed (§8), in the tool's language. */
export const leftWords = (TEXT: HashText, code: LocaleCode, seconds: number): string => {
  const { value, unit } = remainingParts(seconds);
  return unit === 's' ? TEXT.size.leftSeconds(number(value, 0, code)) : TEXT.size.leftMinutes(number(value, 0, code));
};

/** The label of a history entry for a text: "HMAC · Text · 12 characters". */
export const textLabel = (TEXT: HashText, format: 'text' | 'hex' | 'base64', length: number, hmac: boolean): string =>
  [
    hmac ? 'HMAC' : '',
    format === 'text' ? TEXT.options.modeText : format === 'hex' ? 'Hex' : 'Base64',
    TEXT.entry.characters(length),
  ]
    .filter(Boolean)
    .join(' · ');

/** The label of a history entry for a file: "HMAC · File · name · 1.5 MiB". */
export const fileLabel = (TEXT: HashText, name: string, size: string, hmac: boolean): string =>
  [hmac ? 'HMAC' : '', TEXT.options.modeFile, name, size].filter(Boolean).join(' · ');
