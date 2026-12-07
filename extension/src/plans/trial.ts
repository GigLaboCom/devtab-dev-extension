/**
 * The trial without a card (D36, D45) as the extension sees it. The token has no mark for a trial: the server signs it
 * as a licence with an end and no subscription — `paid` is its end, no `term`, `renews: false` (the site's
 * api/src/trial.rs). So does a complimentary licence with an end, and the extension shows both the same way: as a
 * trial with the days left. Where a trial starts: the site's /pro/trial/, next to its /pro/manage/ (the catalogue's
 * `manageUrl`); the trial starts there after signing in (D45). No chrome, no React.
 */
import type { LicenceFacts } from '@extension/licence';

const DAY = 24 * 60 * 60 * 1000;

/** A licence with an end and nothing that renews it: a trial (or a complimentary licence with an end). */
export const isTrial = (facts: LicenceFacts | undefined): facts is LicenceFacts & { readonly paidUntil: number } =>
  facts !== undefined && facts.term === undefined && facts.paidUntil !== null && facts.renews === false;

/** Whole days left until the end, rounded up (the last day shows 1); 0 once it has passed. */
export const trialDaysLeft = (paidUntil: number, now: number): number =>
  Math.max(0, Math.ceil((paidUntil - now) / DAY));

/** The site's trial page next to its manage page: `https://<site>/pro/manage/` → `https://<site>/pro/trial/`. */
export const trialHref = (manageUrl: string | null): string | null => {
  if (!manageUrl) return null;
  const url = new URL(manageUrl);
  if (!url.pathname.endsWith('/pro/manage/')) return null;
  url.pathname = url.pathname.replace(/\/pro\/manage\/$/, '/pro/trial/');
  url.search = '';
  return url.href;
};
