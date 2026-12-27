/**
 * The words of the browser profiles (src/projects/profiles.ts): this browser's name and its field, a profile's row, the
 * question of a new browser, and the sentence for a companion that cannot tell the profiles apart — the area `profiles`
 * (src/i18n/locales/<code>/profiles.json, English the source). Working texts: the owner approves them. A profile's name
 * comes from the companion: it is shown as text, through `printable`.
 *
 * The words say «browser» where the companion says «profile»: a person who has one profile in each of two browsers has
 * never met the word. The places they name — Settings → Projects & Companion, «Add a folder…» — are written out in each
 * language as they are named there (./text.test.ts).
 */
import en from '../../i18n/locales/en/profiles.json';
import { defineArea, textOf } from '../../i18n/text';
import type { Message } from '../../i18n/text';

const catalogue = (code: string) => import(`../../i18n/locales/${code}/profiles.json`);
// On one line: src/i18n/textModules.test.ts finds the area by `defineArea('<area>'`.
const area = defineArea('profiles', en, catalogue);

export const PROFILES_TEXT = textOf(area, {
  own: {
    willBe: (m: Message, title: string) => m({ title }),
    is: (m: Message, title: string) => m({ title }),
    here: (m: Message, title: string) => m({ title }),
    problem: (m: Message, problem: 'long' | 'character' | 'ends', max: number) => m.sub(problem, { max }),
    notSaved: (m: Message, reason: string) => m({ reason }),
  },
  row: {
    /** `names`: the first few; `count`: how many more there are. */
    moreProjects: (m: Message, names: string, count: number) => m({ names, count }),
    scratches: (m: Message, count: number) => m({ count }),
    /** `when`: a time from now, as the language says it («3 days ago»). */
    lastSeen: (m: Message, when: string) => m({ when }),
  },
  choose: {
    continueAs: (m: Message, name: string) => m({ name }),
    notRead: (m: Message, reason: string) => m({ reason }),
    notChosen: (m: Message, reason: string) => m({ reason }),
  },
});
