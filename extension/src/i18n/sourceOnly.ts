/**
 * Another `LanguageSource` (./choice.ts): always the source language, English, whatever the person or the browser
 * says — a build whose words are not translated yet, or screenshots that must be English.
 */
import { SOURCE_LOCALE } from './languages';
import type { LanguageSource } from './choice';

export const sourceOnly: LanguageSource = {
  id: 'sourceOnly',
  pick: () => SOURCE_LOCALE,
};
