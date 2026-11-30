/**
 * The names of the languages: every locale Chrome accepts (the goal — the pages are built for any of them) with its
 * English name, and how each implemented language names itself in the «Language» setting. Apart from ./languages.ts so
 * that a page that never lists the languages does not carry the table.
 */
import { IMPLEMENTED_LOCALE_CODES } from './languages';
import type { LocaleCode } from './languages';

/** Every locale Chrome accepts in `_locales` (https://developer.chrome.com/docs/extensions/reference/api/i18n). */
export const SUPPORTED_LANGUAGES = {
  ar: 'Arabic',
  am: 'Amharic',
  bg: 'Bulgarian',
  bn: 'Bengali',
  ca: 'Catalan',
  cs: 'Czech',
  da: 'Danish',
  de: 'German',
  el: 'Greek',
  en: 'English',
  en_AU: 'English (Australia)',
  en_GB: 'English (Great Britain)',
  en_US: 'English (USA)',
  es: 'Spanish',
  es_419: 'Spanish (Latin America and Caribbean)',
  et: 'Estonian',
  fa: 'Persian',
  fi: 'Finnish',
  fil: 'Filipino',
  fr: 'French',
  gu: 'Gujarati',
  he: 'Hebrew',
  hi: 'Hindi',
  hr: 'Croatian',
  hu: 'Hungarian',
  id: 'Indonesian',
  it: 'Italian',
  ja: 'Japanese',
  kn: 'Kannada',
  ko: 'Korean',
  lt: 'Lithuanian',
  lv: 'Latvian',
  ml: 'Malayalam',
  mr: 'Marathi',
  ms: 'Malay',
  nl: 'Dutch',
  no: 'Norwegian',
  pl: 'Polish',
  pt_BR: 'Portuguese (Brazil)',
  pt_PT: 'Portuguese (Portugal)',
  ro: 'Romanian',
  ru: 'Russian',
  sk: 'Slovak',
  sl: 'Slovenian',
  sr: 'Serbian',
  sv: 'Swedish',
  sw: 'Swahili',
  ta: 'Tamil',
  te: 'Telugu',
  th: 'Thai',
  tr: 'Turkish',
  uk: 'Ukrainian',
  vi: 'Vietnamese',
  zh_CN: 'Chinese (China)',
  zh_TW: 'Chinese (Taiwan)',
} as const;

export type SupportedLocaleCode = keyof typeof SUPPORTED_LANGUAGES;

/** How each language names itself — what the «Language» setting lists. */
export const LOCALE_NATIVE_NAMES: Readonly<Partial<Record<SupportedLocaleCode, string>>> = {
  en: 'English',
  ru: 'Русский',
  de: 'Deutsch',
  es: 'Español',
  fr: 'Français',
  pt_BR: 'Português (Brasil)',
};

/** The implemented locales with the name the setting shows (the native one, or Chrome's English one without it). */
export const IMPLEMENTED_LOCALES: readonly { code: LocaleCode; name: string }[] = IMPLEMENTED_LOCALE_CODES.map(
  code => ({
    code,
    name: LOCALE_NATIVE_NAMES[code] ?? SUPPORTED_LANGUAGES[code],
  }),
);
