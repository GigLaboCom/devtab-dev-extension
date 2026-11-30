/**
 * What the logic says about a moment, a duration or a result, as data a host's words are chosen by (the tool
 * translates it; every `message`, `readAs` and note is the English sentence, for callers that show it as it is): what
 * is wrong or worth a note, and what fills the sentence. Dates, times and offsets are written as the standards write
 * them and are the same in every language; counts, weekdays (0 = Sunday), months (1–12) and lengths are numbers a host
 * words and writes itself.
 */

/** A length of whole seconds as hours, minutes and seconds, or — under a second — in milliseconds (`lengthWords`). */
export type Length = { hours: number; minutes: number; seconds: number } | { ms: number };

/** A duration or an exact time in parts: `secondsMs` is the seconds and the milliseconds together, as milliseconds. */
export interface WordParts {
  years?: bigint;
  months?: bigint;
  weeks?: bigint;
  days?: bigint;
  hours?: bigint;
  minutes?: bigint;
  secondsMs?: bigint;
}

export type Say =
  // A moment
  | { code: 'moment-too-long'; max: number }
  | { code: 'digits-too-many'; digits: number }
  | { code: 'out-of-range' }
  | { code: 'result-out-of-range' }
  | { code: 'slashed' }
  | { code: 'not-a-moment' }
  | { code: 'year-zero' }
  | { code: 'month-none'; text: string }
  | { code: 'day-none'; text: string }
  | { code: 'not-a-date'; date: string; month: number; year: string; days: number }
  | { code: 'hours' }
  | { code: 'minutes' }
  | { code: 'seconds' }
  | { code: 'unknown-zone'; zone: string }
  | { code: 'offset-range'; text: string }
  | { code: 'finer-dropped' }
  | { code: 'leap-second' }
  | { code: 'date-hint'; date: string }
  | { code: 'year-hint'; year: string }
  | { code: 'bracket-zone'; zone: string }
  | { code: 'offset-mismatch'; offset: string; zone: string; real: string }
  | { code: 'gap'; clock: string; zone: string; date: string; shift: Length; part: 'moment' | 'result'; iso: string }
  | {
      code: 'overlap';
      clock: string;
      zone: string;
      date: string;
      shift: Length;
      part: 'moment' | 'result';
      first: string;
      second: string;
    }
  | { code: 'read-unix'; unit: 'seconds' | 'milliseconds'; digits: number; iso: string; weekday: number }
  | { code: 'read-moment'; iso: string; weekday: number }
  // A duration
  | { code: 'duration-too-long'; max: number }
  | { code: 'not-a-duration' }
  | { code: 'sign-at-start' }
  | { code: 'whole-numbers' }
  | { code: 'finer-than-ms' }
  | { code: 'm-is-minutes' }
  | { code: 'iso-needs-number' }
  | { code: 'iso-time-after-t' }
  | { code: 'iso-order' }
  | { code: 'iso-fraction-last' }
  | { code: 'too-large' }
  | {
      code: 'unit-twice';
      field: 'years' | 'months' | 'weeks' | 'days' | 'hours' | 'minutes' | 'seconds' | 'milliseconds';
    }
  | { code: 'read-duration'; iso: string; minus: boolean; parts: WordParts }
  // A result
  | { code: 'day-constrained'; day: number; month: number; year: string; last: number }
  | {
      code: 'clocks-changed';
      zone: string;
      /** Between From and To, or between Start and the result. */
      between: 'moments' | 'result';
      before: string;
      after: string;
      /** "Calendar days and exact time differ by …: " goes before the sentence. */
      differBy: Length | null;
      /** The changes found between the two, up to five, and how many more there were. */
      changes: string[];
      more: number;
    }
  | { code: 'to-earlier' }
  | { code: 'zone-of-from'; zone: string; iso: string };
