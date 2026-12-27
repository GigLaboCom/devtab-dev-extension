/**
 * A browser profile of the companion in words, the same in the question of a new browser, in Settings and beside the
 * companion's version: which browser it is and its name, what it has, and when it was last seen.
 */
import { PROFILES_TEXT } from './text';
import { dateLocale, formatList } from '../../i18n/format';
import { nameList, printable } from '../projects/text';
import { BROWSER_NAMES } from '@src/projects/pageBrowser';
import type { PageBrowser } from '@src/projects/pageBrowser';
import type { ProfileSummary } from '@src/projects/profiles';

const T = PROFILES_TEXT.row;

/** How many of a profile's projects are named. */
const NAMED = 3;

/**
 * «Chrome · Work»: the browser, then the name — the name alone when the browser is not known, and when it says the
 * browser itself («Chrome», «Chrome-3f2a»).
 */
export const profileTitle = (browsers: readonly PageBrowser[], name: string): string => {
  const shown = printable(name);
  const kinds = browsers.map(browser => BROWSER_NAMES[browser]);
  if (kinds.length === 0) return shown;
  const [only] = kinds;
  if (kinds.length === 1 && shown.toLowerCase().startsWith(only!.toLowerCase())) {
    const next = shown.charAt(only!.length);
    if (!/[\p{L}\p{N}]/u.test(next)) return shown;
  }
  return `${nameList(kinds)} · ${shown}`;
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** A moment gone by as a time from now: «5 minutes ago», «yesterday», «2 months ago». */
export const agoWords = (at: number, now: number): string => {
  const gone = Math.max(0, now - at);
  const words = new Intl.RelativeTimeFormat(dateLocale(), { numeric: 'auto' });
  if (gone < HOUR) return words.format(-Math.max(1, Math.round(gone / MINUTE)), 'minute');
  if (gone < DAY) return words.format(-Math.round(gone / HOUR), 'hour');
  const days = Math.round(gone / DAY);
  if (days < 31) return words.format(-days, 'day');
  return days < 365
    ? words.format(-Math.max(1, Math.round(days / 30)), 'month')
    : words.format(-Math.round(days / 365), 'year');
};

/** «site, docs, api and 2 more»; «no projects» when there are none. */
const projectsOf = (profile: ProfileSummary): string => {
  const names = profile.projects.map(project => printable(project.name));
  if (names.length === 0) return T.noProjects;
  const more = names.length - NAMED;
  // A list of the language would put its «and» before the third name, and the words have one of their own.
  return more > 0 ? T.moreProjects(names.slice(0, NAMED).join(', '), more) : formatList(names);
};

/**
 * What a profile has and when it was last seen, as of `asked` — the moment before the list was asked for: the companion
 * says its own «now» for one that is connected, so that is later.
 */
export const profileAbout = (profile: ProfileSummary, asked: number): string =>
  [
    projectsOf(profile),
    ...(profile.scratches > 0 ? [T.scratches(profile.scratches)] : []),
    ...(profile.seenMs === 0
      ? []
      : [profile.seenMs >= asked ? T.openNow : T.lastSeen(agoWords(profile.seenMs, asked))]),
  ].join(' · ');
