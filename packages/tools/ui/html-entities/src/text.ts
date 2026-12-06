/**
 * Every word of the HTML Entities tool: one area, `tool-html-entities`, its catalogues in ../locales/<code>.json —
 * English, the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is
 * shown in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the
 * context and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic gives no sentences; the notes under the result are worded here from the counts and the names it gives.
 * The references in the samples (`&amp;`) and Hex stay as the standard writes them. The catalogue's `definition` and
 * `history` groups are the words of the definition for a host that lists the tool in another language; the
 * definition itself stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { Message } from '@workspace/i18n/text';

const area = defineArea('tool-html-entities', en, code => import(`../locales/${code}.json`));

export const WORDS = wordsOf(area, {
  notes: {
    unknown: (m: Message, names: string) => m({ names }),
    unknownMore: (m: Message, names: string, count: number) => m({ names, count }),
  },
  errors: { tooLarge: (m: Message, max: number) => m({ max }) },
  restore: { opened: (m: Message, label: string) => m({ label }) },
});

/** The tool's words in one language. */
export type HtmlEntitiesText = ReturnType<typeof WORDS.in>;
