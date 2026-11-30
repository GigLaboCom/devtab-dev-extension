/**
 * The default `LanguageSource` (./choice.ts): the language the person chose, else the first of the browser's languages
 * the pages have (with the fallbacks of ./languages.ts: `pt-PT` → `pt_BR`, `fr-CA` → `fr`), else English.
 */
import { browserLocale } from './languages';
import type { LanguageSource } from './choice';

export const browserLanguage: LanguageSource = {
  id: 'browserLanguage',
  pick: (choice, browser) => (choice === 'auto' ? browserLocale(browser) : choice),
};
