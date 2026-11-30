/**
 * Every word of the Password Generator: one area, `tool-password`, its catalogues in ../locales/<code>.json — English,
 * the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown
 * in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the
 * context and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a refusal comes as a reason (`reasonWords`) and the strength as its basis
 * (`strengthWords`), worded here. The catalogue's `definition` and `history` groups are the words of the definition
 * (title, summary, the history declaration) for a host that lists the tool in another language; the definition itself
 * stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { Message } from '@workspace/i18n/text';
import type { PasswordReason, StrengthBasis } from '@workspace/tool-logic-password';

const area = defineArea('tool-password', en, code => import(`../locales/${code}.json`));

const limits = (m: Message, min: number, max: number) => m({ min: String(min), max: String(max) });
// Small whole numbers that never take a separator: an index, the bits in an exponent.
const index = (m: Message, n: number) => m({ n: String(n) });

export const WORDS = wordsOf(area, {
  result: { passwordN: index, copyN: index },
  strength: {
    line: (m: Message, bits: number, basis: string) => m({ count: bits, basis }),
    chars: (m: Message, length: number, size: number) => m({ count: length, size }),
    charsEverySet: (m: Message, length: number, size: number) => m({ count: length, size }),
    words: (m: Message, words: number, size: number) => m({ count: words, size }),
    note: (m: Message, bits: number) => m({ bits: String(bits) }),
  },
  errors: {
    length: limits,
    words: limits,
    count: limits,
    symbolsInvalid: (m: Message, char: string) => m({ char }),
  },
  restore: {
    opened: (m: Message, label: string) => m({ label }),
  },
});

/** The tool's words in one language. */
export type PasswordText = ReturnType<typeof WORDS.in>;

/** Why a setting or a generation was refused, in the tool's language (the logic gives the reason as data). */
export const reasonWords = (TEXT: PasswordText, reason: PasswordReason): string => {
  switch (reason.code) {
    case 'length':
    case 'words':
    case 'count':
      return TEXT.errors[reason.code](reason.min, reason.max);
    case 'symbols-empty':
      return TEXT.errors.symbolsEmpty;
    case 'symbols-invalid':
      return TEXT.errors.symbolsInvalid(reason.char);
    case 'symbols-look-alike':
      return TEXT.errors.symbolsLookAlike;
    case 'sets':
      return TEXT.errors.sets;
    case 'random':
      return TEXT.errors.random;
    case 'generation':
      return TEXT.errors.generation;
    case 'word-list':
      return TEXT.errors.wordList;
  }
};

/** The strength line of §8 in the tool's language: the entropy rounded down, so it never overstates, and its basis. */
export const strengthWords = (TEXT: PasswordText, entropyBits: number, basis: StrengthBasis): string => {
  const from =
    basis.kind === 'words'
      ? TEXT.strength.words(basis.words, basis.listSize)
      : basis.everySet
        ? TEXT.strength.charsEverySet(basis.length, basis.setSize)
        : TEXT.strength.chars(basis.length, basis.setSize);
  return TEXT.strength.line(Math.floor(entropyBits), from);
};
