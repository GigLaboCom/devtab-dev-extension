/**
 * The onboardings' words: the frame's (./OnboardingFrame.tsx — Skip, Back, Next, Done, the step's label), the line of
 * Settings → About that shows an introduction again, and the companion's onboarding (./companion/). Working texts: the
 * owner approves them. Another section's onboarding keeps its cards' words in its own area and reads the frame's here.
 *
 * The words are the catalogue `onboarding` (src/i18n/locales/<code>/onboarding.json, English the source); the `devtab`
 * commands, never translated, are `ONBOARDING_COMMANDS`, apart from the catalogue as Settings keeps its own.
 */
import en from '../../i18n/locales/en/onboarding.json';
import { defineArea, textOf } from '../../i18n/text';
import type { Message } from '../../i18n/text';

const area = defineArea('onboarding', en, code => import(`../../i18n/locales/${code}/onboarding.json`));

/** A message drawn with elements in its places (src/app/start/richText.tsx): read whole, its `{names}` kept. */
const whole = (m: Message): string => m();

/** The `devtab` commands the companion's onboarding shows: typed as they are, in every language. */
export const ONBOARDING_COMMANDS = {
  init: 'devtab init',
  add: 'cd <project> && devtab add',
  terminalAllow: 'devtab terminal allow',
  terminalOff: 'devtab terminal off',
  doctor: 'devtab doctor',
} as const;

export const ONBOARDING_TEXT = textOf(area, {
  frame: {
    /** The card's place among the cards, 1-based: «Step 2 of 4». */
    step: (m: Message, step: number, total: number) => m({ step, total }),
  },
  companion: {
    install: {
      /** `{link}`: the install page of the site, «How to install the companion» (src/shared/companionInstall.tsx). */
      byHand: whole,
    },
    folder: {
      /** `{button}`: Projects' own button's words; `{place}`: a link to the section, named as the sidebar names it. */
      orInProjects: whole,
    },
    terminal: {
      /** `{command}`: the command that turns the terminal off, drawn as code. */
      means: whole,
    },
  },
});
