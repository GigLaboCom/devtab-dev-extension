/**
 * The languages of the page's editor as the service worker says them in `hello.languages` (D62): each language of
 * «Compare code» and of scratches (src/compare/languageData.ts, which src/compare/languages.ts reads — the one list) with its id, its name and its file
 * extensions, the list a scratch's language is chosen from in the companion's menu bar. The names are the languages'
 * own, never translated; «Plain text» is a word, said in the extension's language: the person's choice (Settings →
 * General → Language, `chrome.storage.local`) or the browser's, as a page picks it (src/i18n/choice.ts).
 *
 * The worker cannot load a catalogue later (no `import()` in a service worker; the pages' text modules would bring Vite's
 * loader of chunks, which touches the DOM), so the list is the data alone and the one word comes with the worker from
 * every catalogue (`plainText` of each `compare.json`, a few bytes each). Read again at every `hello`: a language changed
 * while the worker lived is said on the next connection.
 */
import { LANGUAGE_DATA } from '@src/compare/languageData';
import { languageSource } from '@src/i18n';
import { LANGUAGE_KEY, browserLanguages, normalizeChoice } from '@src/i18n/choice';
import type { ScratchLanguage } from '@src/projects/api/types.gen';

/** «Plain text» in each language, by its catalogue's folder (`en`, `pt_BR`, …). */
const PLAIN_TEXT: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>('../../i18n/locales/*/compare.json', { import: 'plainText', eager: true }),
  ).map(([path, word]) => [path.split('/').at(-2)!, word]),
);

/** The list in the language `code`. */
export const scratchLanguages = (code: string): ScratchLanguage[] =>
  LANGUAGE_DATA.map(language => ({
    id: language.id,
    label: language.id === 'text' ? (PLAIN_TEXT[code] ?? PLAIN_TEXT.en ?? language.id) : language.label,
    extensions: [...language.extensions],
  }));

/** The list in the extension's language now: the person's choice, or the browser's. */
export const chromeScratchLanguages =
  (area: () => Pick<chrome.storage.StorageArea, 'get'> | null) => async (): Promise<ScratchLanguage[]> => {
    let stored: unknown;
    try {
      stored = (await area()?.get(LANGUAGE_KEY))?.[LANGUAGE_KEY];
    } catch {
      // the browser's language
    }
    return scratchLanguages(languageSource.pick(normalizeChoice(stored), browserLanguages()));
  };
