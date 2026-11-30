/**
 * The «Language» setting's side of the choice (Settings → General): what it offers and what choosing does — kept, then
 * shown in this page. Apart from ./boot.ts and ./choice.ts, which every page loads before its first render, so the pages
 * that never offer the choice (the toolbar's popup) do not carry it.
 */
import { languageSource } from './index';
import { browserLanguages, LANGUAGE_KEY, normalizeChoice, writeCopy } from './choice';
import { IMPLEMENTED_LOCALE_CODES } from './languages';
import { setLocale } from './text';
import type { LanguageDeps } from './boot';
import type { Area, LanguageChoice, Win } from './choice';

/** Every value the setting offers, `auto` first. */
export const LANGUAGE_CHOICES: readonly LanguageChoice[] = ['auto', ...IMPLEMENTED_LOCALE_CODES];

export const saveChoice = async (area: Area, win: Win, choice: LanguageChoice): Promise<void> => {
  const normalized = normalizeChoice(choice);
  writeCopy(win, normalized);
  await area.set({ [LANGUAGE_KEY]: normalized });
};

/** The person's choice: kept, then shown in this page (its words loaded first). */
export const chooseLanguage = async (deps: LanguageDeps, choice: LanguageChoice): Promise<void> => {
  await saveChoice(deps.area, deps.win, choice);
  await setLocale(languageSource.pick(choice, browserLanguages()), deps.root);
};
