/**
 * Every word of the Lines tool: one area, `tool-lines`, its catalogues in ../locales/<code>.json — English, the source,
 * ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown in it
 * (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context and
 * the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a refusal of the input comes as a reason (`reasonWords`); the summary and the counters
 * under the steps are worded here from the numbers (the logic's `summaryText` and `deltaText` are the English of the
 * specification). The catalogue's `definition` and `history` groups are the words of the definition (title, summary,
 * the history declaration) for a host that lists the tool in another language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import { LIMITS } from '@workspace/tool-logic-lines';
import type { Message } from '@workspace/i18n/text';
import type { RefusalReason } from '@workspace/tool-logic-lines';

const area = defineArea('tool-lines', en, code => import(`../locales/${code}.json`));

export const WORDS = wordsOf(area, {
  messages: {
    summary: (m: Message, linesIn: number, linesOut: number) => m({ count: linesIn, out: linesOut }),
    added: (m: Message, count: number) => m({ count }),
    removed: (m: Message, count: number) => m({ count }),
  },
  errors: {
    tooLarge: (m: Message, max: number) => m({ max }),
    tooManyLines: (m: Message, lines: number, max: number) => m({ count: lines, max }),
    tooManySplit: (m: Message, lines: number, max: number) => m({ count: lines, max }),
    stopped: (m: Message, message: string) => m({ message }),
  },
  restore: {
    opened: (m: Message, label: string) => m({ label }),
  },
  entry: {
    sort: (m: Message, by: string) => m({ by }),
    sortDescending: (m: Message, by: string) => m({ by }),
  },
});

/** The tool's words in one language. */
export type LinesText = ReturnType<typeof WORDS.in>;

/** Why the input was refused, in the tool's language. */
export const reasonWords = (TEXT: LinesText, reason: RefusalReason): string => {
  switch (reason.code) {
    case 'too-large':
      return TEXT.errors.tooLarge(LIMITS.maxChars);
    case 'too-many-lines':
      return TEXT.errors.tooManyLines(reason.lines, reason.max);
    case 'too-many-split':
      return TEXT.errors.tooManySplit(reason.lines, reason.max);
  }
};

/** What a counted step added or removed, as the counter at the end of its row says it. */
export const deltaWords = (TEXT: LinesText, delta: number): string =>
  delta > 0 ? TEXT.messages.added(delta) : delta < 0 ? TEXT.messages.removed(-delta) : TEXT.messages.noChange;
