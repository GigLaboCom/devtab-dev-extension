/**
 * The one ask for a review (./reviewAsk.ts): when counting starts, what a day of use is, when the line is due — every
 * rule alone — and what its × and its link do; a build no store knows counts nothing and never asks.
 */
import {
  closeReviewAsk,
  countDayOfUse,
  followReviewAsk,
  localDay,
  readReviewAsk,
  REVIEW_ASK,
  REVIEW_ASK_KEY,
  reviewAskDue,
  reviewAskOn,
  startReviewAsk,
} from './reviewAsk';
import { describe, expect, it } from 'vitest';
import type { ReviewAskArea, ReviewAskState } from './reviewAsk';
import type { InstalledStore } from '@src/shared/productLinks';

const memoryArea = (items: Record<string, unknown> = {}): ReviewAskArea & { items: Record<string, unknown> } => ({
  items,
  get: async key => (key in items ? { [key]: items[key] } : {}),
  set: async more => void Object.assign(items, more),
});

const DAY = 24 * 60 * 60 * 1000;
/** Local noon of a day of January 2026: the same day wherever the tests run. */
const noon = (day: number) => new Date(2026, 0, day, 12).getTime();

const STORE: InstalledStore = {
  id: 'chrome',
  page: 'https://store.example/detail/x/id',
  reviews: 'https://store.example/detail/x/id/reviews',
};

/** A record that is due at `noon(20)`: counting started on the 1st, five days of use. */
const ripe = (more: Partial<ReviewAskState> = {}): ReviewAskState => ({
  since: noon(1),
  days: REVIEW_ASK.useDays,
  last: localDay(noon(19)),
  closed: 0,
  done: false,
  ...more,
});

const due = (state: ReviewAskState | undefined, now = noon(20), more: { store?: boolean; whatsNew?: boolean } = {}) =>
  reviewAskDue(state, { now, store: more.store ?? true, whatsNew: more.whatsNew ?? false });

describe('the ask for a review: the count', () => {
  it('starts on an installation or an update, never over a count already started', async () => {
    const area = memoryArea();
    await startReviewAsk(area, noon(1));
    expect(area.items[REVIEW_ASK_KEY]).toEqual({ since: noon(1), days: 0, closed: 0, done: false });
    await startReviewAsk(area, noon(9));
    expect((await readReviewAsk(area))?.since).toBe(noon(1));
  });

  it('a person who had it before, with no record, starts when the page first counts: today, the first day', async () => {
    const area = memoryArea();
    const state = await countDayOfUse(area, noon(3));
    expect(state).toEqual({ since: noon(3), days: 1, last: '2026-01-03', closed: 0, done: false });
    expect(area.items[REVIEW_ASK_KEY]).toEqual(state);
  });

  it('counts a day once: the same day twice is one day; the next calendar day, even a minute later, is another', async () => {
    const area = memoryArea();
    await startReviewAsk(area, noon(1));
    await countDayOfUse(area, new Date(2026, 0, 5, 9).getTime());
    await countDayOfUse(area, new Date(2026, 0, 5, 23, 59).getTime());
    expect((await readReviewAsk(area))?.days).toBe(1);
    await countDayOfUse(area, new Date(2026, 0, 6, 0, 0).getTime());
    expect(await readReviewAsk(area)).toMatchObject({ days: 2, last: '2026-01-06' });
  });

  it('the local calendar day, not 24 hours: late evening and early morning are two days', () => {
    expect(localDay(new Date(2026, 0, 5, 23, 59).getTime())).toBe('2026-01-05');
    expect(localDay(new Date(2026, 0, 6, 0, 1).getTime())).toBe('2026-01-06');
    expect(localDay(new Date(2026, 11, 31, 12).getTime())).toBe('2026-12-31');
  });

  it('done: a day of use changes nothing', async () => {
    const area = memoryArea({ [REVIEW_ASK_KEY]: ripe({ done: true }) });
    await countDayOfUse(area, noon(25));
    expect(area.items[REVIEW_ASK_KEY]).toEqual(ripe({ done: true }));
  });

  it('a record that is not one starts again from now', async () => {
    const area = memoryArea({ [REVIEW_ASK_KEY]: { since: 'yesterday' } });
    expect(await readReviewAsk(area)).toBeUndefined();
    expect(await countDayOfUse(area, noon(4))).toMatchObject({ since: noon(4), days: 1 });
  });
});

describe('the ask for a review: due', () => {
  it('when every rule holds', () => {
    expect(due(ripe())).toBe(true);
  });

  it('not before the days since counting started', () => {
    const started = noon(20) - REVIEW_ASK.waitDays * DAY;
    expect(due(ripe({ since: started }))).toBe(true);
    expect(due(ripe({ since: started + 1 }))).toBe(false);
  });

  it('not before the days of use', () => {
    expect(due(ripe({ days: REVIEW_ASK.useDays - 1 }))).toBe(false);
  });

  it('never in a build no store knows, nor on a page that shows the line after an update', () => {
    expect(due(ripe(), noon(20), { store: false })).toBe(false);
    expect(due(ripe(), noon(20), { whatsNew: true })).toBe(false);
  });

  it('never when done, nor without a record', () => {
    expect(due(ripe({ done: true }))).toBe(false);
    expect(due(undefined)).toBe(false);
  });

  it('after a ×, not before its time', () => {
    expect(due(ripe({ closed: 1, again: noon(21) }))).toBe(false);
    expect(due(ripe({ closed: 1, again: noon(21) }), noon(21))).toBe(true);
  });
});

describe('the ask for a review: its × and its link', () => {
  it('the first × puts it off for its days; the second ends it for good', async () => {
    const area = memoryArea({ [REVIEW_ASK_KEY]: ripe() });
    await closeReviewAsk(area, noon(20));
    const once = (await readReviewAsk(area))!;
    expect(once).toMatchObject({ closed: 1, again: noon(20) + REVIEW_ASK.againDays * DAY, done: false });
    expect(due(once, noon(20) + REVIEW_ASK.againDays * DAY - 1)).toBe(false);
    expect(due(once, noon(20) + REVIEW_ASK.againDays * DAY)).toBe(true);
    await closeReviewAsk(area, noon(20) + REVIEW_ASK.againDays * DAY);
    const twice = (await readReviewAsk(area))!;
    expect(twice).toMatchObject({ closed: 2, done: true });
    expect(due(twice, noon(20) + 1000 * DAY)).toBe(false);
  });

  it('the link ends it for good', async () => {
    const area = memoryArea({ [REVIEW_ASK_KEY]: ripe() });
    await followReviewAsk(area, noon(20));
    expect(await readReviewAsk(area)).toMatchObject({ closed: 0, done: true });
    expect(due(await readReviewAsk(area))).toBe(false);
  });
});

describe('the ask for a review on a page', () => {
  it('counts today once for the page, then answers whether it is due', async () => {
    const area = memoryArea({ [REVIEW_ASK_KEY]: ripe({ days: REVIEW_ASK.useDays - 1 }) });
    const page = reviewAskOn(area, STORE, () => noon(20));
    await page.visit();
    await page.visit();
    expect(await readReviewAsk(area)).toMatchObject({ days: REVIEW_ASK.useDays, last: '2026-01-20' });
    expect(await page.due(false)).toBe(true);
    expect(await page.due(true)).toBe(false);
    await page.close();
    expect(await readReviewAsk(area)).toMatchObject({ closed: 1 });
  });

  it('without a known store: nothing counted or kept, never due', async () => {
    const area = memoryArea();
    const page = reviewAskOn(area, undefined, () => noon(20));
    expect(await page.visit()).toBeUndefined();
    expect(await page.due(false)).toBe(false);
    expect(area.items).toEqual({});
  });
});
