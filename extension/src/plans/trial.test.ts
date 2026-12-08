import { isTrial, trialDaysLeft, trialHref } from './trial';
import { describe, expect, it } from 'vitest';
import type { LicenceFacts } from '@extension/licence';

const DAY = 86_400_000;
const base: LicenceFacts = {
  lid: 'lic_1',
  checkedAt: 0,
  checkAfter: 0,
  warnFrom: 0,
  validUntil: 0,
  paidUntil: 10 * DAY,
};

describe('the trial', () => {
  it('a licence with an end, no term and renews false is a trial; a subscription or no end is not', () => {
    expect(isTrial({ ...base, renews: false })).toBe(true);
    expect(isTrial({ ...base, renews: false, term: 'month' })).toBe(false);
    expect(isTrial({ ...base, renews: false, paidUntil: null })).toBe(false);
    expect(isTrial(undefined)).toBe(false);
  });
  it('days left round up and stop at 0', () => {
    expect(trialDaysLeft(10 * DAY, 9.9 * DAY)).toBe(1);
    expect(trialDaysLeft(10 * DAY, 3 * DAY)).toBe(7);
    expect(trialDaysLeft(10 * DAY, 11 * DAY)).toBe(0);
  });
  it('the trial page is next to the manage page', () => {
    expect(trialHref('https://devtab.dev/pro/manage/')).toBe('https://devtab.dev/pro/trial/');
    expect(trialHref('https://devtab.dev/other/')).toBeNull();
    expect(trialHref(null)).toBeNull();
  });
});
