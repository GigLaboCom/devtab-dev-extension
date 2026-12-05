/**
 * Every word of the RegExp tool: one area, `tool-regexp`, its catalogues in ../locales/<code>.json — English, the
 * source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown in
 * it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context
 * and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a refusal of the pattern or the flags comes as a reason (`reasonWords`; the message of
 * the engine for a pattern it refuses is shown as the engine wrote it). Regular-expression syntax, the flag letters and
 * the replacement's `$` forms are never translated; the explanations around them are. The catalogue's `definition` and
 * `history` groups are the words of the definition (title, summary, the history declaration) for a host that lists the
 * tool in another language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { formatList } from '@workspace/i18n/format';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import { MAX_PATTERN } from '@workspace/tool-logic-regexp';
import type { LocaleCode } from '@workspace/i18n/languages';
import type { Message } from '@workspace/i18n/text';
import type { Flag, RegexpReason } from '@workspace/tool-logic-regexp';

const area = defineArea('tool-regexp', en, code => import(`../locales/${code}.json`));

export const WORDS = wordsOf(
  area,
  {
    table: {
      matchNumber: (m: Message, number: number) => m({ number: String(number) }),
      matchAt: (m: Message, number: number, where: string) => m({ number: String(number), where }),
      emptyMatchAt: (m: Message, where: string) => m({ where }),
      where: (m: Message, line: number, column: number) => m({ line: String(line), column: String(column) }),
    },
    status: {
      truncated: (m: Message, max: number) => m({ max }),
      rows: (m: Message, shown: number, total: number) => m({ shown, count: total }),
      rowsMore: (m: Message, shown: number, total: number) => m({ shown, count: total }),
    },
    messages: {
      crashed: (m: Message, message: string) => m({ message }),
      textTooLong: (m: Message, max: number) => m({ max }),
      resultTooLarge: (m: Message, max: number) => m({ max }),
    },
    errors: {
      patternTooLong: (m: Message, max: number) => m({ max }),
    },
    restore: {
      opened: (m: Message, label: string) => m({ label }),
    },
  },
  {
    // Syntax of the language of the tool: never translated.
    patternPlaceholder: String.raw`\d{4}-\d{2}-\d{2}`,
    replacementPlaceholder: '$1, $<name>, $&',
  },
);

/** The tool's words in one language. */
export type RegexpText = ReturnType<typeof WORDS.in>;

/** Why the pattern or the flags were refused, in the tool's language; the message as it came when there is no reason. */
export const reasonWords = (TEXT: RegexpText, error: { message: string; reason?: RegexpReason }): string => {
  const { reason } = error;
  if (!reason) return error.message;
  switch (reason.code) {
    case 'pattern-too-long':
      return TEXT.errors.patternTooLong(MAX_PATTERN);
  }
};

/** The flags in words, as the line next to the toggles says them: `global, multiline`. */
export const flagWordsOf = (TEXT: RegexpText, locale: LocaleCode, flags: string, order: readonly Flag[]): string =>
  formatList(
    order.filter(f => flags.includes(f)).map(f => TEXT.flags[f]),
    { type: 'unit', style: 'short' },
    locale,
  );

/** The status line: `No matches`, `1 match`, `N matches`, `10,000+ matches (the first 10,000 are shown)`. */
export const statusWords = (TEXT: RegexpText, count: number, truncated: boolean, max: number): string =>
  truncated ? TEXT.status.truncated(max) : count === 0 ? TEXT.status.noMatches : TEXT.status.matches(count);
