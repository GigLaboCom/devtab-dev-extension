/**
 * Every word of the Case Converter: one area, `tool-case`, its catalogues in ../locales/<code>.json — English, the
 * source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown in it
 * (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the context and
 * the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic has no words. The names of the thirteen cases (camelCase, snake_case, Title Case, …) are the cases
 * themselves — each shows what it makes — and stay as they are. The catalogue's `definition` and `history` groups are
 * the words of the definition (title, summary, the history declaration) for a host that lists the tool in another
 * language; the definition itself stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { Message } from '@workspace/i18n/text';

const area = defineArea('tool-case', en, code => import(`../locales/${code}.json`));

export const WORDS = wordsOf(area, {
  messages: {
    copy: (m: Message, name: string) => m({ name }),
    tooLarge: (m: Message, max: number) => m({ max }),
    copied: (m: Message, name: string) => m({ name }),
  },
  restore: {
    opened: (m: Message, label: string) => m({ label }),
  },
  entry: {
    copiedForm: (m: Message, form: string) => m({ form }),
  },
});

/** The tool's words in one language. */
export type CaseText = ReturnType<typeof WORDS.in>;
