/**
 * Every word of the Markdown Preview tool: one area, `tool-markdown-preview`, its catalogues in ../locales/<code>.json —
 * English, the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool
 * is shown in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into
 * the context and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The catalogue's `definition` and `history` groups are the words of the definition (title, summary, the history
 * declaration) for a host that lists the tool in another language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { Message } from '@workspace/i18n/text';

const area = defineArea('tool-markdown-preview', en, code => import(`../locales/${code}.json`));

export const WORDS = wordsOf(
  area,
  {
    errors: {
      tooLarge: (m: Message, max: number) => m({ max }),
    },
    restore: {
      opened: (m: Message, label: string) => m({ label }),
    },
  },
  {
    // The name of the format: never translated.
    markdown: 'Markdown',
  },
);

/** The tool's words in one language. */
export type MarkdownPreviewText = ReturnType<typeof WORDS.in>;
