/**
 * The person's choice of language — seam `LanguageSource` (docs: replaceable-behaviors.md): how a page picks its
 * language from that choice and the browser's languages. The choice itself is kept the way the theme is (D9):
 * `chrome.storage.local` is the source of truth, `localStorage` a copy a page reads synchronously before its first
 * render, so a page opens in its language without waiting for chrome.storage.
 *
 * The choice is `auto` (follow the browser) or the code of an implemented language. The composition root that picks the
 * source is ./index.ts.
 */
import { IMPLEMENTED_LOCALE_CODES, isImplemented } from './languages';
import type { LocaleCode } from './languages';

/** What the person chose in Settings → General → Language. */
export type LanguageChoice = 'auto' | LocaleCode;

/** The default: follow the browser. */
export const DEFAULT_LANGUAGE_CHOICE: LanguageChoice = 'auto';

/** The key in chrome.storage.local, and the copy's in localStorage. */
export const LANGUAGE_KEY = 'language';
export const LANGUAGE_CACHE_KEY = 'language-cache';

/** How a page picks its language. */
export interface LanguageSource {
  readonly id: string;
  /** The language for the person's choice and the browser's languages, in its order of preference. */
  pick(choice: LanguageChoice, browser: readonly string[]): LocaleCode;
}

export const normalizeChoice = (value: unknown): LanguageChoice =>
  typeof value === 'string' && isImplemented(value) ? value : DEFAULT_LANGUAGE_CHOICE;

/** Every value the setting offers, `auto` first. */
export const LANGUAGE_CHOICES: readonly LanguageChoice[] = ['auto', ...IMPLEMENTED_LOCALE_CODES];

type Area = Pick<chrome.storage.StorageArea, 'get' | 'set'>;
type Win = Pick<Window, 'localStorage'>;

/** The copy, or null when there is none (the first run, or a page without localStorage). */
export const readChoiceCopy = (win: Win): LanguageChoice | null => {
  try {
    const raw = win.localStorage.getItem(LANGUAGE_CACHE_KEY);
    return raw === null ? null : normalizeChoice(raw);
  } catch {
    return null;
  }
};

const writeCopy = (win: Win, choice: LanguageChoice): void => {
  try {
    win.localStorage.setItem(LANGUAGE_CACHE_KEY, choice);
  } catch {
    // a copy only: without it a page reads chrome.storage before its first render
  }
};

export const loadChoice = async (area: Area, win: Win): Promise<LanguageChoice> => {
  const choice = normalizeChoice((await area.get(LANGUAGE_KEY))[LANGUAGE_KEY]);
  writeCopy(win, choice);
  return choice;
};

export const saveChoice = async (area: Area, win: Win, choice: LanguageChoice): Promise<void> => {
  const normalized = normalizeChoice(choice);
  writeCopy(win, normalized);
  await area.set({ [LANGUAGE_KEY]: normalized });
};

/** The browser's languages, in its order: what the person set in Chrome, then Chrome's own language. */
export const browserLanguages = (): string[] => {
  const tags: string[] = [];
  if (typeof navigator !== 'undefined') tags.push(...(navigator.languages ?? []), navigator.language);
  try {
    if (typeof chrome !== 'undefined' && chrome.i18n?.getUILanguage) tags.push(chrome.i18n.getUILanguage());
  } catch {
    // not in an extension page (a test)
  }
  return tags.filter(Boolean);
};
