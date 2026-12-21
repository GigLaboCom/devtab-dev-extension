/**
 * «Finding DevTab.Dev useful? A review in the Chrome Web Store helps other developers find it. Leave a review», one
 * quiet line on the start page, in the place and the look of the line after an update (./whatsNew.ts), with its ×. It
 * asks once, after real use, in the store the extension came from (src/shared/productLinks.ts, `installedStore`): a
 * build no store knows by its id — unpacked, a development or a check build — never asks. No question before it, no
 * reward, no popup or notification, never in the middle of work: the start page only, and never on a start page that
 * shows the line after an update. The same for Free and Pro.
 *
 * - **Counting starts** when Chrome says the extension was installed or updated (`runtime.onInstalled`, the service
 *   worker, src/background/productLinks.ts) — for a person who had it before this, with the update that brings it — or,
 *   with no record at all, when the main page first counts a day. Never back-dated.
 * - **A day of use** is a local calendar day on which the main page (the start page, a section, Settings) was opened:
 *   counted once a day, the first time a page of the day counts.
 * - **Due** when the store is known, {@link REVIEW_ASK}`.waitDays` have passed since counting started, the person used
 *   the extension on {@link REVIEW_ASK}`.useDays` days, it is not done, the time after a × has passed, and the line after
 *   an update is not on this page.
 * - **The link** opens the store's page of reviews in a new tab and ends it for good. **The ×** puts it off for
 *   {@link REVIEW_ASK}`.againDays`; the second × ends it for good. So it shows twice at most.
 *
 * Kept in chrome.storage.local under `reviewAsk` ({@link ReviewAskState}), nothing else; nothing is sent anywhere.
 */
import type { InstalledStore } from '@src/shared/productLinks';

/** The key in chrome.storage.local. */
export const REVIEW_ASK_KEY = 'reviewAsk';

/** When the line asks and how often: the one place of these numbers. */
export const REVIEW_ASK = {
  /** Days since counting started before the line may first show. */
  waitDays: 14,
  /** Distinct days of use before the line may first show. */
  useDays: 5,
  /** After the first ×, the days before the line may show again. */
  againDays: 120,
  /** The × that ends it for good. */
  closes: 2,
} as const;

export type ReviewAskRules = { readonly [K in keyof typeof REVIEW_ASK]: number };

const DAY_MS = 24 * 60 * 60 * 1000;

/** What is kept: when counting started, the days of use, the ×s, and whether it is done. */
export interface ReviewAskState {
  /** When counting started (ms since the epoch). */
  since: number;
  /** How many distinct local days the main page was opened on. */
  days: number;
  /** The last day counted, local `YYYY-MM-DD`; absent before the first. */
  last?: string;
  /** How many times the line was closed with its ×. */
  closed: number;
  /** Not shown before this (ms since the epoch), after the first ×. */
  again?: number;
  /** Done for good: the link was followed, or the last × pressed. */
  done: boolean;
}

/** What the line needs of chrome.storage.local. */
export interface ReviewAskArea {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

/** The local calendar day of `now`, `YYYY-MM-DD`. */
export const localDay = (now: number): string => {
  const date = new Date(now);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
};

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

/** The record as kept, or undefined when there is none or it is not one (it then starts again, from now). */
export const readReviewAsk = async (area: ReviewAskArea): Promise<ReviewAskState | undefined> => {
  const kept = (await area.get(REVIEW_ASK_KEY))[REVIEW_ASK_KEY] as Partial<ReviewAskState> | undefined;
  if (!kept || typeof kept !== 'object' || !isCount(kept.since) || !isCount(kept.days) || !isCount(kept.closed))
    return undefined;
  return {
    since: kept.since,
    days: kept.days,
    ...(typeof kept.last === 'string' && { last: kept.last }),
    closed: kept.closed,
    ...(isCount(kept.again) && { again: kept.again }),
    done: kept.done === true,
  };
};

const write = (area: ReviewAskArea, state: ReviewAskState): Promise<void> => area.set({ [REVIEW_ASK_KEY]: state });

/** A record that starts counting at `now`. */
const fresh = (now: number): ReviewAskState => ({ since: now, days: 0, closed: 0, done: false });

/** Counting starts now, unless it already has (the service worker, on an installation or an update). */
export const startReviewAsk = async (area: ReviewAskArea, now: number): Promise<void> => {
  if (!(await readReviewAsk(area))) await write(area, fresh(now));
};

/**
 * Today is a day of use: counted once a day. With no record, counting starts now, today the first day. Done: nothing
 * changes. Returns the record as it is after.
 */
export const countDayOfUse = async (area: ReviewAskArea, now: number): Promise<ReviewAskState> => {
  const state = (await readReviewAsk(area)) ?? fresh(now);
  const today = localDay(now);
  if (state.done || state.last === today) return state;
  const counted = { ...state, days: state.days + 1, last: today };
  await write(area, counted);
  return counted;
};

/** Whether the line is due (the rules at the top of the module). */
export const reviewAskDue = (
  state: ReviewAskState | undefined,
  { now, store, whatsNew }: { now: number; store: boolean; whatsNew: boolean },
  rules: ReviewAskRules = REVIEW_ASK,
): boolean =>
  store &&
  !whatsNew &&
  !!state &&
  !state.done &&
  now - state.since >= rules.waitDays * DAY_MS &&
  state.days >= rules.useDays &&
  (state.again === undefined || now >= state.again);

/** The ×: put off for `againDays`, or done for good at the last one. */
export const closeReviewAsk = async (
  area: ReviewAskArea,
  now: number,
  rules: ReviewAskRules = REVIEW_ASK,
): Promise<void> => {
  const state = (await readReviewAsk(area)) ?? fresh(now);
  const closed = state.closed + 1;
  await write(
    area,
    closed >= rules.closes
      ? { ...state, closed, done: true }
      : { ...state, closed, again: now + rules.againDays * DAY_MS },
  );
};

/** The link was followed: done for good. */
export const followReviewAsk = async (area: ReviewAskArea, now: number): Promise<void> => {
  const state = (await readReviewAsk(area)) ?? fresh(now);
  await write(area, { ...state, done: true });
};

/** The line on a page: the store, today counted once, whether it is due, its × and its link. */
export interface ReviewAsk {
  /** The store the extension came from; undefined: none known, and the line never shows. */
  readonly store: InstalledStore | undefined;
  /** Counts today as a day of use, once for the page (every later call answers the first's record). */
  visit(): Promise<ReviewAskState | undefined>;
  /** Whether the line is due on this page, after today is counted; `whatsNew`: the line after an update is on it. */
  due(whatsNew: boolean): Promise<boolean>;
  close(): Promise<void>;
  follow(): Promise<void>;
}

/**
 * The line of one page over `area` (chrome.storage.local) for `store`, on the clock `now`. Without a store nothing is
 * counted or kept.
 */
export const reviewAskOn = (
  area: ReviewAskArea,
  store: InstalledStore | undefined,
  now: () => number = Date.now,
  rules: ReviewAskRules = REVIEW_ASK,
): ReviewAsk => {
  let visited: Promise<ReviewAskState | undefined> | undefined;
  const visit = (): Promise<ReviewAskState | undefined> =>
    (visited ??= store ? countDayOfUse(area, now()) : Promise.resolve(undefined));
  return {
    store,
    visit,
    due: async whatsNew => reviewAskDue(await visit(), { now: now(), store: !!store, whatsNew }, rules),
    close: () => closeReviewAsk(area, now(), rules),
    follow: () => followReviewAsk(area, now()),
  };
};
