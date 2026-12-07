/**
 * The words of Settings → Pro, of the line over the History section and of the licence's lines in Your data
 * (pro-entitlement §6.7, pro-plans-and-payment §5.7). Words only: no price and no link to buy — what a plan costs and
 * where it is bought come from the server and are drawn by the plans part (./PlansPart.tsx, ./planTexts.ts). Dates
 * with the medium style ("Nov 23, 2026"), times with the short one ("3:05 PM"), in the page's language; the apostrophe
 * is ’. `{host}` is the licence server's host.
 *
 * The words are the catalogue `licence` (src/i18n/locales/<code>/licence.json, English the source); this module names
 * how the messages with parameters are filled (src/i18n/text.ts).
 */
import { formatDateTime } from '../../i18n/format';
import en from '../../i18n/locales/en/licence.json';
import { defineArea, textOf } from '../../i18n/text';
import { isTrial, trialDaysLeft } from '../../plans/trial';
import type { SourceState } from '../../edition/source';
import type { Message } from '../../i18n/text';
import type { LicenceError } from '../../shared/licenceMessages';

const dateText = (ms: number): string => formatDateTime(ms, { dateStyle: 'medium' });
const timeText = (ms: number): string => formatDateTime(ms, { timeStyle: 'short' });

const area = defineArea('licence', en, code => import(`../../i18n/locales/${code}/licence.json`));

/**
 * The block's own words, by the licence's state (§6.7.2): `intro` is the group's hint in the free state,
 * `alreadyBought` stands over the key field in the free state, under the plans; `cannotActivate` in place of the field
 * and its button in a build without a server; `openSettings` is the link of the line over the History section.
 */
export const proTexts = textOf(
  area,
  {
    connectHint: (m: Message, host: string) => m({ host }),
    checkedOn: (m: Message, checkedAt: number) => m({ checked: dateText(checkedAt) }),
    /** Follows `checkedOn` when the licence has a paid date. */
    paidUntil: (m: Message, paidUntil: number) => ` ${m({ paid: dateText(paidUntil) })}`,
    grace: (m: Message, checkedAt: number, validUntil: number) =>
      m({ checked: dateText(checkedAt), valid: dateText(validUntil) }),
    expired: (m: Message, checkedAt: number) => m({ checked: dateText(checkedAt) }),
    ended: (m: Message, paidUntil: number) => m({ paid: dateText(paidUntil) }),
    disclosure: (m: Message, host: string) => m({ host }),
    errors: {
      'rate-limited': (m: Message, retryAt: number) => m({ time: timeText(retryAt) }),
      'server-busy': (m: Message, retryAt: number) => m({ time: timeText(retryAt) }),
    },
    yourData: {
      plans: (m: Message, host: string) => m({ host }),
      licence: (m: Message, host: string) => m({ host }),
    },
  },
  {
    /** The block's title: the plan's name, never translated. */
    title: 'Pro',
  },
);

/** The line of a state (`role="status"`); the free state has none. */
export const stateLine = (state: SourceState): string | null => {
  switch (state.kind) {
    case 'unknown':
      return proTexts.reading;
    case 'active':
      // A trial (or a complimentary licence with an end): the days left instead of the plain line.
      return isTrial(state.licence) ? proTexts.trial(trialDaysLeft(state.licence.paidUntil, Date.now())) : proTexts.active;
    case 'grace':
      return proTexts.grace(state.licence.checkedAt, state.licence.validUntil);
    case 'expired':
      return proTexts.expired(state.licence.checkedAt);
    case 'ended':
      // An ended licence has its paid date; a token without one says when the server signed the end.
      return proTexts.ended(state.licence.paidUntil ?? state.licence.validUntil);
    case 'revoked':
      return proTexts.revoked[state.reason];
    case 'invalid':
      return proTexts.invalid;
    default:
      // free, and a fixed edition (never shown: a fixed build has no block)
      return null;
  }
};

/** What an action that failed says (§6.7.4); `activating` picks the words of a server that could not be reached. */
export const errorText = (error: LicenceError, activating: boolean, retryAt: number): string => {
  const E = proTexts.errors;
  switch (error) {
    case 'malformed-key':
    case 'key-unknown':
    case 'seat-limit':
    case 'key-blocked':
    case 'licence-inactive':
    case 'bad-answer':
    case 'busy':
    case 'unavailable':
      return E[error];
    case 'offline':
    case 'server':
      return activating ? E.unreachedActivating : E.unreached;
    case 'rate-limited':
    case 'server-busy':
      return E[error](retryAt);
    default:
      // worker, version, refused
      return E.updated;
  }
};

/**
 * The words of Settings → Your data in a build that follows a licence (§6.7.5; pro-plans-and-payment §5.7):
 * `nothingSent` — the end of the paragraph today, as the fixed builds keep it; `nothingSentFree` — the same words in
 * the free state; `nothingSentLicence` — the same words with a licence that is not in the free state.
 */
export const yourDataTexts = proTexts.yourData;
