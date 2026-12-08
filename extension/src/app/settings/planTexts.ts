/**
 * The extension's own words around the Pro plans (the frame; everything about a plan — its name, price, lines, badge —
 * comes from the server). Dates with the medium style, times with the short one, in the page's language; the
 * apostrophe is ’. `{host}` is the licence server's host, `{siteHost}` the first of the build's pay hosts, `{name}` a
 * plan's name from the server, `{paid}` the token's `paid`.
 *
 * The words are the catalogue `plans` (src/i18n/locales/<code>/plans.json, English the source); this module names how
 * the messages with parameters are filled (src/i18n/text.ts).
 */
import { formatDateTime } from '../../i18n/format';
import en from '../../i18n/locales/en/plans.json';
import { defineArea, textOf } from '../../i18n/text';
import type { Message } from '../../i18n/text';

const dateText = (ms: number): string => formatDateTime(ms, { dateStyle: 'medium' });
const timeText = (ms: number): string => formatDateTime(ms, { timeStyle: 'short' });

const area = defineArea('plans', en, code => import(`../../i18n/locales/${code}/plans.json`));

const TEXT = textOf(area, {
  card: {
    renewsOn: (m: Message, paidUntil: number) => m({ paid: dateText(paidUntil) }),
    cancelled: (m: Message, paidUntil: number) => m({ paid: dateText(paidUntil) }),
    endedOn: (m: Message, paidUntil: number) => m({ paid: dateText(paidUntil) }),
    choose: (m: Message, name: string) => m({ name }),
    renew: (m: Message, name: string) => m({ name }),
    switchTo: (m: Message, name: string) => m({ name }),
    startTrial: (m: Message, days: number) => m({ days }),
    /** Hidden after a pay link's text. */
    opensInNewTab: (m: Message, siteHost: string) => ` ${m({ siteHost })}`,
  },
  status: {
    renewsOn: (m: Message, paidUntil: number) => m({ paid: dateText(paidUntil) }),
    endsOn: (m: Message, paidUntil: number) => m({ paid: dateText(paidUntil) }),
    paymentFailed: (m: Message, paidUntil: number) => m({ paid: dateText(paidUntil) }),
    licence: (m: Message, last: string) => m({ last }),
  },
  part: {
    idle: (m: Message, host: string) => m({ host }),
    stale: (m: Message, fetchedAt: number) => m({ date: dateText(fetchedAt) }),
    server: (m: Message, host: string) => m({ host }),
    rateLimited: (m: Message, retryAt: number) => m({ time: timeText(retryAt) }),
    serverBusy: (m: Message, host: string, retryAt: number) => m({ host, time: timeText(retryAt) }),
    unsupported: (m: Message, siteHost: string) => m({ siteHost }),
    seePlansOn: (m: Message, siteHost: string) => m({ siteHost }),
    manageOn: (m: Message, siteHost: string) => m({ siteHost }),
  },
});

/** The words of a plan card, by the licence's state. */
export const cardTexts = TEXT.card;

/** The words of the plans part, by what the plan source shows. */
export const partTexts = TEXT.part;

/** A plan's term on its card: "per month" / "per year" / "one-time". */
export const periodTexts = TEXT.period;

/** The Pro page's own words: its title, lead and the headings of its parts (app/sections/ProPage.tsx). */
export const pageTexts = TEXT.page;

/** The words of the table of Free and Pro (src/plans/comparison.ts). */
export const compareTexts = TEXT.compare;

/** The status card at the top of the Pro page with a licence in force (app/sections/ProStatus.tsx). */
export const statusTexts = TEXT.status;

/** The Pro page's questions and answers (src/plans/comparison.ts FAQ). */
export const faqTexts = TEXT.faq;
