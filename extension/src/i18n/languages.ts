/**
 * The languages of the pages, as data in one place: every locale Chrome knows (the goal — the pages are built for any
 * of them from the first day) and the ones that have catalogues (./locales/<code>/). A language is added by its
 * catalogues and one line in `IMPLEMENTED_LOCALE_CODES`; no other code changes (./README.md).
 *
 * Plain data and pure functions: no `chrome`, no DOM — the build, the scripts and the tests read this file too.
 */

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

/**
 * The locales with catalogues, English first (the source every other catalogue mirrors). The first six — the main
 * languages of Chrome. A new language: its catalogues in ./locales/<code>/, its line here, its native name below.
 */
export const IMPLEMENTED_LOCALE_CODES = [
  'en',
  'ru',
  'de',
  'es',
  'fr',
  'pt_BR',
] as const satisfies readonly SupportedLocaleCode[];

export type LocaleCode = (typeof IMPLEMENTED_LOCALE_CODES)[number];

/** The source language: every key exists in it, and a message missing elsewhere is read from it. */
export const SOURCE_LOCALE: LocaleCode = 'en';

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

/** Languages written right to left: the page gets `dir="rtl"` (none of them is implemented yet). */
const RTL_LANGUAGES = ['ar', 'he', 'fa'];

export const isImplemented = (code: string): code is LocaleCode =>
  (IMPLEMENTED_LOCALE_CODES as readonly string[]).includes(code);

/** Chrome's code (`pt_BR`, `es_419`) as a BCP 47 tag (`pt-BR`, `es-419`): what `Intl` and `<html lang>` take. */
export const toBcp47 = (code: string): string => code.replace(/_/g, '-');

export const isRtl = (code: string): boolean => RTL_LANGUAGES.includes(code.split('_')[0] ?? '');

/**
 * A browser's tag (`en-GB`, `pt-br`, `zh-Hant-TW`, `es-419`) in Chrome's form (`en_GB`, `pt_BR`, `zh_TW`, `es_419`):
 * the language in lower case, its region upper case; the script and other subtags dropped.
 */
export const normalizeLocale = (raw: string): string => {
  const [lang = '', ...rest] = raw.trim().split(/[-_]/);
  const region = rest.find(p => /^([a-z]{2}|\d{3})$/i.test(p));
  return region ? `${lang.toLowerCase()}_${region.toUpperCase()}` : lang.toLowerCase();
};

/** Other names browsers send for a Chrome locale's language (Norwegian Bokmål and Nynorsk, old ISO codes). */
const LANGUAGE_ALIASES: ReadonlyMap<string, string> = new Map([
  ['nb', 'no'],
  ['nn', 'no'],
  ['iw', 'he'],
  ['in', 'id'],
  ['mo', 'ro'],
  ['tl', 'fil'],
]);

/** Regions of Spanish that Chrome's own interface serves with `es_419`. */
const LATIN_AMERICAN_SPANISH_REGIONS = [
  '419',
  'AR',
  'BO',
  'CL',
  'CO',
  'CR',
  'CU',
  'DO',
  'EC',
  'GT',
  'HN',
  'MX',
  'NI',
  'PA',
  'PE',
  'PR',
  'PY',
  'SV',
  'US',
  'UY',
  'VE',
];

/** Languages Chrome has only in regional forms (`pt`, `zh`) or beside one (`es` + `es_419`). */
const regionalLocale = (lang: string, region: string | undefined, script: string | undefined): string | null => {
  if (lang === 'pt') return !region || region === 'BR' ? 'pt_BR' : 'pt_PT';
  if (lang === 'es' && region && LATIN_AMERICAN_SPANISH_REGIONS.includes(region)) return 'es_419';
  if (lang === 'zh') {
    if (script === 'hant') return 'zh_TW';
    if (script === 'hans') return 'zh_CN';
    return region && ['TW', 'HK', 'MO'].includes(region) ? 'zh_TW' : 'zh_CN';
  }
  return null;
};

/**
 * The implemented locale a browser's tag reads, or null: the regional rule (`pt` → `pt_BR`, `es-MX` → `es_419`), the
 * exact language and region (`en-GB` → `en_GB`), the language alone (`pt_BR` → `pt`, `fr-CA` → `fr`), and last
 * another region of the same language (`pt-PT` → `pt_BR` while `pt_PT` has no catalogues: closer than English).
 */
export const matchLocale = (raw: string): LocaleCode | null => {
  const [first = '', ...rest] = raw.trim().split(/[-_]/);
  if (!first) return null;
  const lang = LANGUAGE_ALIASES.get(first.toLowerCase()) ?? first.toLowerCase();
  const script = rest.find(p => /^[a-z]{4}$/i.test(p))?.toLowerCase();
  const normalized = normalizeLocale([lang, ...rest].join('-'));
  const regional = regionalLocale(lang, normalized.split('_')[1], script);
  for (const candidate of [regional, normalized, lang]) if (candidate && isImplemented(candidate)) return candidate;
  return IMPLEMENTED_LOCALE_CODES.find(code => code.split('_')[0] === lang) ?? null;
};

/** The first of the browser's languages the pages have, else English. */
export const browserLocale = (languages: readonly string[]): LocaleCode => {
  for (const tag of languages) {
    const matched = matchLocale(tag);
    if (matched) return matched;
  }
  return SOURCE_LOCALE;
};

/**
 * Where a locale's messages are read, in order: itself, its language alone when that has catalogues (`pt_BR` → `pt`),
 * then English.
 */
export const fallbackChain = (code: LocaleCode): readonly LocaleCode[] => {
  const base = code.split('_')[0] ?? code;
  return [...new Set<LocaleCode>([code, ...(base !== code && isImplemented(base) ? [base] : []), SOURCE_LOCALE])];
};
