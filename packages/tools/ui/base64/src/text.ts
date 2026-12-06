/**
 * Every word of the Base64 tool: one area, `tool-base64`, its catalogues in ../locales/<code>.json — English, the
 * source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown in
 * it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context
 * and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The catalogue's `definition` and `history` groups are the words of the definition (title, summary, the history
 * declaration) for a host that lists the tool in another language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { Message } from '@workspace/i18n/text';
import type { DecodeReason } from '@workspace/tool-logic-base64';

const area = defineArea('tool-base64', en, code => import(`../locales/${code}.json`));

export const WORDS = wordsOf(area, {
  messages: {
    tooLarge: (m: Message, max: number) => m({ max }),
    at: (m: Message, line: number, column: number, message: string) =>
      m({ line: String(line), column: String(column), message }),
  },
  errors: {
    invalidCharacter: (m: Message, char: string) => m({ char }),
  },
  restore: {
    opened: (m: Message, label: string) => m({ label }),
  },
  entry: {
    linesOf: (m: Message, length: number) => m({ length: String(length) }),
    errorAt: (m: Message, line: number, column: number) => m({ line: String(line), column: String(column) }),
  },
});

/** The tool's words in one language. */
export type Base64Text = ReturnType<typeof WORDS.in>;

/** Why the input was refused, in the tool's language (the logic gives the reason as data). */
export const reasonWords = (TEXT: Base64Text, reason: DecodeReason): string => {
  switch (reason.code) {
    case 'invalid-character':
      return TEXT.errors.invalidCharacter(reason.char);
    case 'misplaced-padding':
      return TEXT.errors.misplacedPadding;
    case 'one-too-many':
      return TEXT.errors.oneTooMany;
    case 'data-url':
      return TEXT.errors.dataUrl;
  }
};
