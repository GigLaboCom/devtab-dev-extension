/**
 * The times of sessions without a view (step 23) in the page's language, by `Intl` alone: a time limit as a length
 * («24 hours», «1 week»), when a session ends as a time from now («in 3 hours»), and a moment as the clock shows it
 * today or with its date on another day.
 */
import { dateLocale, formatDateTime } from '../i18n/format';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

/** A time limit as a length: in weeks when it is whole weeks, else in hours when whole hours, else in minutes. */
export const durationWords = (ms: number): string => {
  const [value, unit] =
    ms >= WEEK && ms % WEEK === 0
      ? [ms / WEEK, 'week']
      : ms >= HOUR && ms % HOUR === 0
        ? [ms / HOUR, 'hour']
        : [Math.max(1, Math.round(ms / MINUTE)), 'minute'];
  return new Intl.NumberFormat(dateLocale(), { style: 'unit', unit, unitDisplay: 'long' }).format(value);
};

/** A moment ahead as a time from now: minutes within the hour, hours within two days, days after. */
export const fromNowWords = (at: number, now: number): string => {
  const ahead = Math.max(0, at - now);
  const words = new Intl.RelativeTimeFormat(dateLocale(), { numeric: 'always' });
  if (ahead < HOUR) return words.format(Math.max(1, Math.round(ahead / MINUTE)), 'minute');
  if (ahead < 2 * DAY) return words.format(Math.round(ahead / HOUR), 'hour');
  return words.format(Math.round(ahead / DAY), 'day');
};

/** A moment as the clock shows it: the time on the same day, the date and the time on another. */
export const momentWords = (at: number, now: number): string => {
  const sameDay = new Date(at).toDateString() === new Date(now).toDateString();
  return formatDateTime(at, sameDay ? { timeStyle: 'short' } : { dateStyle: 'medium', timeStyle: 'short' });
};
