/**
 * The times of sessions without a view (./lostTime.ts) in English: a time limit as a length, an end as a time from
 * now, a moment by the clock or with its date.
 */
import { durationWords, fromNowWords, momentWords } from './lostTime';
import { describe, expect, it } from 'vitest';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

describe('the times of sessions without a view', () => {
  it('a time limit: in weeks, hours or minutes, as the companion’s choices are', () => {
    expect([15 * MINUTE, HOUR, 8 * HOUR, 24 * HOUR, 7 * 24 * HOUR].map(durationWords)).toEqual([
      '15 minutes',
      '1 hour',
      '8 hours',
      '24 hours',
      '1 week',
    ]);
    expect(durationWords(90 * MINUTE)).toBe('90 minutes');
  });

  it('an end from now: minutes within the hour, hours within two days, then days; never in the past', () => {
    const now = Date.UTC(2026, 11, 6, 12);
    expect(fromNowWords(now + 5 * MINUTE, now)).toBe('in 5 minutes');
    expect(fromNowWords(now + 3 * HOUR, now)).toBe('in 3 hours');
    expect(fromNowWords(now + 30 * HOUR, now)).toBe('in 30 hours');
    expect(fromNowWords(now + 72 * HOUR, now)).toBe('in 3 days');
    expect(fromNowWords(now - HOUR, now)).toBe('in 1 minute');
  });

  it('a moment: the time on the same day, the date with it on another', () => {
    const now = new Date(2026, 11, 6, 20, 0).getTime();
    expect(momentWords(new Date(2026, 11, 6, 18, 20).getTime(), now)).toMatch(/^6:20\sPM$/);
    expect(momentWords(new Date(2026, 11, 5, 18, 20).getTime(), now)).toMatch(/^Dec 5, 2026, 6:20\sPM$/);
  });
});
