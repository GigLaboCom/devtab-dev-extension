/**
 * The words of the Projects introduction (onboarding-projects): the area `onboardingProjects`
 * (src/i18n/locales/<code>/onboardingProjects.json, English the source). Working texts: the owner approves them. A
 * place a card names — «New project…», «All projects…», «Project settings…», «Add a folder…», Settings → Projects &
 * Companion — is not written here: the message has a `{name}` where it goes, and the card fills it from the key the
 * menu or the page says it with (./cards.tsx), so the two never differ. `places.defaults` holds a link: it is read
 * whole and the card puts the element in. The frame's words (Skip, Back, Next, the steps, «Show the introduction
 * again», «Set up the companion») are the frame's (../text.ts).
 */
import en from '../../../i18n/locales/en/onboardingProjects.json';
import { defineArea, textOf } from '../../../i18n/text';
import type { Message } from '../../../i18n/text';

const catalogue = (code: string) => import(`../../../i18n/locales/${code}/onboardingProjects.json`);
// On one line: src/i18n/textModules.test.ts finds the area by `defineArea('<area>'`.
const area = defineArea('onboardingProjects', en, catalogue);

/** A message read whole: its `{name}` places are filled with elements by the card. */
const whole = (m: Message): string => m();

export const PROJECTS_ONBOARDING_TEXT = textOf(area, {
  start: {
    body: (m: Message, newProject: string) => m({ newProject }),
    plain: (m: Message, newProject: string) => m({ newProject }),
  },
  companion: {
    connected: (m: Message, addFolder: string) => m({ addFolder }),
  },
  places: {
    menu: (m: Message, newProject: string, allProjects: string) => m({ newProject, allProjects }),
    settings: (m: Message, projectSettings: string) => m({ projectSettings }),
    defaults: whole,
  },
});
