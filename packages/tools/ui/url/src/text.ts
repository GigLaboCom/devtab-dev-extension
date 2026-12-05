/**
 * Every word of the URL tool: one area, `tool-url`, its catalogues in ../locales/<code>.json — English, the source,
 * ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown in it
 * (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context and
 * the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a refusal of Parse comes as a reason (`reasonWords`) and the parts of a URL as keys
 * (`partName`). The catalogue's `definition` and `history` groups are the words of the definition (title, summary, the
 * history declaration) for a host that lists the tool in another language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { Message } from '@workspace/i18n/text';
import type { ParseReason, PartKey } from '@workspace/tool-logic-url';

const area = defineArea('tool-url', en, code => import(`../locales/${code}.json`));

export const WORDS = wordsOf(area, {
  messages: {
    tooLarge: (m: Message, max: number) => m({ max }),
    tooLong: (m: Message, max: number) => m({ max }),
  },
  parse: {
    queryParameters: (m: Message, count: number) => m({ count }),
    copyValue: (m: Message, name: string) => m({ name }),
    showing: (m: Message, shown: number, total: number) => m({ shown, count: total }),
  },
  restore: {
    opened: (m: Message, label: string) => m({ label }),
  },
});

/** The tool's words in one language. */
export type UrlText = ReturnType<typeof WORDS.in>;

/** Why Parse refused the text, in the tool's language (the logic gives the reason as data). */
export const reasonWords = (TEXT: UrlText, reason: ParseReason): string =>
  reason === 'not-valid' ? TEXT.errors.notValid : TEXT.errors.notAbsolute;

/** The name of a part of a URL (the logic's `PART_LABELS` are the English of the specification). */
export const partName = (TEXT: UrlText, key: PartKey): string => TEXT.parse.partNames[key];
