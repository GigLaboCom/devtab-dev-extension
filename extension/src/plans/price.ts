/**
 * A plan's price on its card: the amount in the currency's major units by the currency's own rule (its ISO 4217
 * digits — USD 2, JPY 0, KWD 3), written the page's language's way (the currency itself is the server's). No chrome.
 */
import { periodTexts } from '../app/settings/planTexts';
import { formatNumber } from '../i18n/format';
import type { Price, Term } from './model';

/** The currency's digits: a property of the currency, the same in every language. */
const digitsOf = (currency: string): number =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;

/** The amount in the currency's major units, by the currency's own rule (ISO 4217 digits), in the page's language. */
export const formatPrice = (price: Price): string =>
  formatNumber(price.amount / 10 ** digitsOf(price.currency), {
    style: 'currency',
    currency: price.currency,
    currencyDisplay: 'symbol',
  });

/** "per month" / "per year". */
export const periodText = (term: Term): string => (term === 'month' ? periodTexts.month : periodTexts.year);
