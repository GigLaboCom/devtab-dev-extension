/**
 * The description in words (docs/tools/specs/cron.md §5.6): cronstrue, given the seven-field normal form, so it never
 * guesses what six fields mean. The only module that imports the library: the tool's component is loaded lazily, and
 * `detect` (its own module, loaded with every tool's) does not reach this one.
 */
import cronstrueWithLocales from 'cronstrue/i18n';
import type { ParsedCron } from './parse';

/** The languages the description can be in: cronstrue's own locales, by the names it gives them. */
export type DescribeLocale = 'en' | 'ru' | 'de' | 'es' | 'fr' | 'pt_BR';

/**
 * cronstrue with the options of §5.6, in the host's language (its `cronstrue/i18n` build carries the locales, so the
 * words of the description are the library's; only the page's own are the tool's); null when it throws.
 */
export const describeCron = (cron: ParsedCron, locale: DescribeLocale = 'en'): string | null => {
  try {
    return cronstrueWithLocales.toString(cron.normalized, {
      use24HourTimeFormat: true,
      verbose: false,
      throwExceptionOnParseError: true,
      dayOfWeekStartIndexZero: cron.dialect !== 'quartz',
      monthStartIndexZero: false,
      locale,
    });
  } catch {
    return null;
  }
};
