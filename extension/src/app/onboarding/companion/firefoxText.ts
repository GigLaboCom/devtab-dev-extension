/** The words of the card Firefox shows instead of the companion's onboarding (./CompanionOnboarding.firefox.tsx). */
import en from '../../../i18n/locales/en/firefoxCompanion.json';
import { defineArea, textOf } from '../../../i18n/text';

const area = defineArea('firefoxCompanion', en, code => import(`../../../i18n/locales/${code}/firefoxCompanion.json`));

export const FIREFOX_COMPANION_TEXT = textOf(area);
