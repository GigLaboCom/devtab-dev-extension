/**
 * The start page's one ask for a review (src/start/reviewAsk.ts): when it is due, a quiet line in the place and look of
 * the line after an update, naming the store the extension came from and linking its reviews in a new tab; the link
 * ends it for good, the × puts it off. Not due, in a build no store knows, or on a page that shows the line after an
 * update — closed or not — no line.
 */
import { StartPage } from './StartPage';
import { startBehaviors } from '@src/start/behaviors';
import { localDay, readReviewAsk, REVIEW_ASK, REVIEW_ASK_KEY, reviewAskOn } from '@src/start/reviewAsk';
import { initialState } from '@src/start/store';
import { WHATS_NEW_KEY } from '@src/start/whatsNew';
import { fakeChrome } from '@src/test/fakes';
import { idle, settle } from '@src/test/settle';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { InstalledStore } from '@src/shared/productLinks';
import type { ReviewAskArea, ReviewAskState } from '@src/start/reviewAsk';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 0, 20, 12).getTime();
const RELEASE = 'https://code.example/extension/releases/v1.2.3';

const CHROME: InstalledStore = {
  id: 'chrome',
  page: 'https://store.example/detail/name/id',
  reviews: 'https://store.example/detail/name/id/reviews',
};
const EDGE: InstalledStore = {
  id: 'edge',
  page: 'https://edge-store.example/addons/detail/id',
  reviews: 'https://edge-store.example/addons/detail/id',
};

/** Due today: counting started long enough ago, enough days of use before today. */
const RIPE: ReviewAskState = {
  since: NOW - REVIEW_ASK.waitDays * DAY,
  days: REVIEW_ASK.useDays - 1,
  last: localDay(NOW - DAY),
  closed: 0,
  done: false,
};

const page = async ({
  kept,
  store = CHROME,
  whatsNew,
}: { kept?: ReviewAskState; store?: InstalledStore | null; whatsNew?: boolean } = {}) => {
  const { storage, permissions, api } = fakeChrome();
  vi.stubGlobal('chrome', api);
  if (kept) await storage.area.set({ [REVIEW_ASK_KEY]: kept });
  if (whatsNew) await storage.area.set({ [WHATS_NEW_KEY]: { version: '1.2.3' } });
  const area = storage.area as unknown as ReviewAskArea;
  const behaviors = startBehaviors(api as unknown as typeof chrome);
  render(
    <StartPage
      newTab
      state={initialState({ localStorage: window.localStorage })}
      held={permissions.held}
      parts={behaviors.parts}
      code={behaviors.code}
      keys={{ area: storage.area, onChanged: storage.onChanged } as never}
      news={{ area: storage.area as never, version: '1.2.3' }}
      links={{ release: RELEASE }}
      review={reviewAskOn(area, store ?? undefined, () => NOW)}
    />,
  );
  return area;
};

const line = () => document.querySelector<HTMLElement>('[data-review-ask]');
const shown = () =>
  settle(() => {
    expect(line()).not.toBeNull();
    return line()!;
  });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('the ask for a review on the start page', () => {
  it('names the Chrome Web Store and links its reviews in a new tab; the link ends it for good', async () => {
    const area = await page({ kept: RIPE });
    expect((await shown()).textContent).toBe(
      'Finding DevTab.Dev useful? A review in the Chrome Web Store helps other developers find it. Leave a review',
    );
    const link = screen.getByRole('link', { name: 'Leave a review' });
    expect([link.getAttribute('href'), link.getAttribute('target'), link.getAttribute('rel')]).toEqual([
      CHROME.reviews,
      '_blank',
      'noopener noreferrer',
    ]);
    act(() => link.click());
    expect(line()).toBeNull();
    await settle(async () => expect(await readReviewAsk(area)).toMatchObject({ done: true, closed: 0 }));
  });

  it('in Edge, names Microsoft Edge Add-ons and links the extension’s page there', async () => {
    await page({ kept: RIPE, store: EDGE });
    expect((await shown()).textContent).toBe(
      'Finding DevTab.Dev useful? A review on Microsoft Edge Add-ons helps other developers find it. Leave a review',
    );
    expect(line()!.dataset.reviewAsk).toBe('edge');
    expect(screen.getByRole('link', { name: 'Leave a review' }).getAttribute('href')).toBe(EDGE.page);
  });

  it('its × puts it off', async () => {
    const area = await page({ kept: RIPE });
    await shown();
    act(() => screen.getByRole('button', { name: 'Close' }).click());
    expect(line()).toBeNull();
    await settle(async () =>
      expect(await readReviewAsk(area)).toMatchObject({ closed: 1, again: NOW + REVIEW_ASK.againDays * DAY }),
    );
  });

  it('not due — a first day of use — no line; the day is counted', async () => {
    const area = await page();
    await settle(async () => expect(await readReviewAsk(area)).toMatchObject({ since: NOW, days: 1 }));
    await idle();
    expect(line()).toBeNull();
  });

  it('a build no store knows: no line, nothing kept', async () => {
    const area = await page({ kept: RIPE, store: null });
    await idle();
    expect(line()).toBeNull();
    expect(await readReviewAsk(area)).toEqual(RIPE);
  });

  it('never on a page that shows the line after an update, even once that line is closed', async () => {
    await page({ kept: RIPE, whatsNew: true });
    const close = await settle(() => {
      expect(document.querySelector('[data-whats-new]')).not.toBeNull();
      return screen.getByRole('button', { name: 'Close' });
    });
    expect(line()).toBeNull();
    act(() => close.click());
    await idle();
    expect(document.querySelector('[data-whats-new]')).toBeNull();
    expect(line()).toBeNull();
  });
});
