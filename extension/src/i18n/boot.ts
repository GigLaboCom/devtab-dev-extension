/**
 * A page's language: picked before its first render, changed by the person's choice. The page that changes it shows
 * the new language at once (its root re-renders on `onLocaleChange`); other pages already open keep theirs until they
 * are reloaded — a page with unsaved edits is never re-drawn under the person's hands.
 */
import { languageSource } from './index';
import { browserLanguages, loadChoice, readChoiceCopy } from './choice';
import { setLocale } from './text';

export interface LanguageDeps {
  area: Pick<chrome.storage.StorageArea, 'get' | 'set'>;
  win: Pick<Window, 'localStorage'>;
  /** `<html>`: its `lang` and `dir` follow the language. */
  root?: { lang: string; dir: string };
}

/** Before the first render: the copy of the choice (or chrome.storage on the first run), then its words. */
export const startLanguage = async (deps: LanguageDeps): Promise<void> => {
  const choice = readChoiceCopy(deps.win) ?? (await loadChoice(deps.area, deps.win).catch(() => 'auto' as const));
  await setLocale(languageSource.pick(choice, browserLanguages()), deps.root);
};
