/**
 * Numbers, dates and lists in the current language — never built by hand in a part's code: the decimal mark, the
 * thousands separator, the month's name and the order of day and month are the language's (`Intl`). Digits are Latin
 * and the calendar Gregorian in every language, as the rest of the page writes them. Each takes the language as its
 * last argument too: a tool writes in the language its host handed it (D55), not the page's.
 */
import { toBcp47 } from './languages';
import { getLocale } from './text';
import type { LocaleCode } from './languages';

export { formatNumber } from './text';

/** The language (the current one when absent) as `Intl` takes it, with Gregorian dates and Latin digits. */
export const dateLocale = (code: LocaleCode = getLocale()): string => `${toBcp47(code)}-u-ca-gregory-nu-latn`;

/** A moment as the language writes it (`{ dateStyle: 'medium' }`, `{ timeStyle: 'short' }`, …). */
export const formatDateTime = (
  at: Date | number,
  options: Intl.DateTimeFormatOptions,
  code: LocaleCode = getLocale(),
): string => new Intl.DateTimeFormat(dateLocale(code), options).format(at);

/** Words as one list of the language: «a, b, and c» / «a, b и c». */
export const formatList = (
  items: readonly string[],
  options: Intl.ListFormatOptions = {},
  code: LocaleCode = getLocale(),
): string => new Intl.ListFormat(toBcp47(code), { type: 'conjunction', style: 'long', ...options }).format(items);
