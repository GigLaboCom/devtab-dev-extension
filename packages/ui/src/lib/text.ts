/**
 * The kit's own words (Copy, Copied, Reset settings, …): one area, `kit`, its catalogues in ../../locales/<code>.json,
 * English the source (@workspace/i18n). A component reads them with `useKitText()` — in the language of the nearest
 * `InLocale` above it (a tool's root puts its host's there, D55), English with none; a word a component takes as a prop
 * (`label`) is the caller's and wins.
 */
import en from '../../locales/en.json';
import { useText } from '@workspace/i18n/react';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { Message } from '@workspace/i18n/text';

const area = defineArea('kit', en, code => import(`../../locales/${code}.json`));

export const KIT_WORDS = wordsOf(area, {
  copy: { copyName: (m: Message, name: string) => m({ name }) },
  shown: {
    characters: (m: Message, shown: number, total: number) => m({ shown, count: total }),
    lines: (m: Message, shown: number, total: number) => m({ shown, count: total }),
  },
});

export type KitText = ReturnType<typeof KIT_WORDS.in>;

/** The kit's words in the language of the context (English with none). */
export const useKitText = (): KitText => useText(KIT_WORDS);
