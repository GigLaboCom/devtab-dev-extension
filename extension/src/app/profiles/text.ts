/**
 * The words of the browser profiles (src/projects/profiles.ts) where they are asked about: the choice of a new browser
 * profile and the sentence for a companion that cannot tell them apart — the area `profiles`
 * (src/i18n/locales/<code>/profiles.json, English the source). Working texts: the owner approves them. A profile's name
 * comes from the companion: it is shown as text, through `printable`.
 */
import en from '../../i18n/locales/en/profiles.json';
import { defineArea, textOf } from '../../i18n/text';
import type { Message } from '../../i18n/text';

const catalogue = (code: string) => import(`../../i18n/locales/${code}/profiles.json`);
// On one line: src/i18n/textModules.test.ts finds the area by `defineArea('<area>'`.
const area = defineArea('profiles', en, catalogue);

export const PROFILES_TEXT = textOf(area, {
  choose: {
    continueAs: (m: Message, name: string, count: number) => m({ name, count }),
    notRead: (m: Message, reason: string) => m({ reason }),
    notChosen: (m: Message, reason: string) => m({ reason }),
  },
});
