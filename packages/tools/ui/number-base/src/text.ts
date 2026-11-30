/**
 * Every word of the Number Bases tool: one area, `tool-number-base`, its catalogues in ../locales/<code>.json —
 * English, the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool
 * is shown in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into
 * the context and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a refusal of a field comes as a reason (`errorWords`; the logic's `MESSAGES` are the
 * English of the specification). The numbers, the prefixes (`0b`, `0o`, `0x`) and the digits are never translated, and
 * neither are the written forms of a number in a field. The catalogue's `definition` and `history` groups are the words
 * of the definition (title, summary, the history declaration) for a host that lists the tool in another language; the
 * definition itself stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { Message } from '@workspace/i18n/text';
import type { FieldError } from '@workspace/tool-logic-number-base';

const area = defineArea('tool-number-base', en, code => import(`../locales/${code}.json`));

export const WORDS = wordsOf(area, {
  fields: {
    baseNumberN: (m: Message, n: number) => m({ n: String(n) }),
    copyBaseN: (m: Message, n: number) => m({ n: String(n) }),
  },
  errors: {
    column: (m: Message, column: number, message: string) => m({ column: String(column), message }),
    tooLong: (m: Message, max: number) => m({ max }),
    notADigit: (m: Message, char: string, radix: number) => m({ char, radix: String(radix) }),
    notADigitPrefix: (m: Message, char: string, radix: number, prefix: string, field: string) =>
      m({ char, radix: String(radix), prefix, field }),
    doesNotFit: (m: Message, width: number, min: string, max: string) => m({ count: width, min, max }),
  },
  restore: {
    opened: (m: Message, label: string) => m({ label }),
  },
  entry: {
    base: (m: Message, radix: string) => m({ radix }),
  },
});

/** The tool's words in one language. */
export type NumberBaseText = ReturnType<typeof WORDS.in>;

/** What a field's error says (without its column), in the tool's language. */
export const reasonWords = (TEXT: NumberBaseText, error: FieldError): string => {
  const r = error.reason;
  const e = TEXT.errors;
  switch (r.code) {
    case 'fraction':
      return e.fraction;
    case 'exponent':
      return e.exponent;
    case 'no-digits':
      return e.noDigits;
    case 'commas':
      return e.commas;
    case 'comma':
      return e.comma;
    case 'too-long':
      return e.tooLong(r.max);
    case 'not-a-digit':
      return r.hint
        ? e.notADigitPrefix(r.char, r.radix, r.hint.prefix, TEXT.fields[r.hint.field])
        : e.notADigit(r.char, r.radix);
    case 'does-not-fit':
      return e.doesNotFit(r.width, r.min, r.max);
  }
};

/** `Column 3: only whole numbers…`, in the tool's language. */
export const errorWords = (TEXT: NumberBaseText, error: FieldError): string =>
  TEXT.errors.column(error.offset + 1, reasonWords(TEXT, error));
