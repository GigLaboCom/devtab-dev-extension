/**
 * Every word of the Lorem Ipsum tool: one area, `tool-lorem-ipsum`, its catalogues in ../locales/<code>.json — English,
 * the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown
 * in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the
 * context and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The generated text itself is Latin and never translated; the words around it are. The logic's own sentences
 * (`countMessage`, `statusLine`, `UNIT_LABELS`, `FORMAT_LABELS`, `RANDOM_FAILED`) are the English of the specification:
 * they take only data (a unit, two numbers), so the page words the same things here from that data. The catalogue's
 * `definition` and `history` groups are the words of the definition (title, summary, the history declaration) for a
 * host that lists the tool in another language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { Message } from '@workspace/i18n/text';
import type { LoremFormat, LoremResult } from '@workspace/tool-logic-lorem-ipsum';

const area = defineArea('tool-lorem-ipsum', en, code => import(`../locales/${code}.json`));

export const WORDS = wordsOf(
  area,
  {
    messages: {
      count: (m: Message, max: number) => m({ max }),
    },
    restore: {
      opened: (m: Message, label: string) => m({ label }),
    },
  },
  {
    // The name of a format: never translated.
    html: 'HTML',
  },
);

/** The tool's words in one language. */
export type LoremIpsumText = ReturnType<typeof WORDS.in>;

/** The name of a format as the options and the history label draw it. */
export const formatName = (TEXT: LoremIpsumText, format: LoremFormat): string =>
  format === 'html' ? TEXT.html : TEXT.formats.plain;

/** The line under the result: `142 words · 958 characters`. */
export const statusWords = (TEXT: LoremIpsumText, result: Pick<LoremResult, 'words' | 'characters'>): string =>
  `${TEXT.counts.words(result.words)} · ${TEXT.counts.characters(result.characters)}`;
