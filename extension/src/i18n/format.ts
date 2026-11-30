/**
 * Numbers, dates and lists in the current language — never built by hand in a part's code: the decimal mark, the
 * thousands separator, the month's name and the order of day and month are the language's (`Intl`). Digits are Latin
 * and the calendar Gregorian in every language, as the rest of the page writes them.
 */
import { toBcp47 } from './languages';
import { getLocale } from './text';

export { formatNumber } from './text';

/** The current language as `Intl` takes it, with Gregorian dates and Latin digits. */
export const dateLocale = (): string => `${toBcp47(getLocale())}-u-ca-gregory-nu-latn`;

/** A moment as the language writes it (`{ dateStyle: 'medium' }`, `{ timeStyle: 'short' }`, …). */
export const formatDateTime = (at: Date | number, options: Intl.DateTimeFormatOptions): string =>
  new Intl.DateTimeFormat(dateLocale(), options).format(at);

/** Words as one list of the language: «a, b, and c» / «a, b и c». */
export const formatList = (items: readonly string[], options: Intl.ListFormatOptions = {}): string =>
  new Intl.ListFormat(toBcp47(getLocale()), { type: 'conjunction', style: 'long', ...options }).format(items);
