/**
 * What a «Pro» entry says (./ProEntry.tsx), from the licence's state — pure, no React. While nothing is bought it
 * offers Pro («Get Pro»); a trial says its days left with «Buy»; a licence in force turns it into a «Pro» status chip
 * (pro-badge); a licence that stopped says so with what to do: «Pro ended — Renew» (the subscription ended), «Payment
 * failed — Fix» (a subscription that renews, past its paid date: the server keeps it while the payment is retried),
 * «Pro paused — Check» (the licence could not be checked for too long). A state not known yet, or a build without a
 * licence (fixed edition), shows no entry. `badge` — whether the product's name wears the «Pro» badge (./ProBadge.tsx).
 */
import { isTrial, trialDaysLeft } from '@src/plans/trial';
import type { SourceState } from '@src/edition/source';

export type ProEntryView =
  | { readonly kind: 'get' }
  | { readonly kind: 'trial'; readonly days: number }
  | { readonly kind: 'owned' }
  | { readonly kind: 'pastDue' }
  | { readonly kind: 'ended' }
  | { readonly kind: 'paused' }
  | { readonly kind: 'none' };

export const proEntryView = (state: SourceState | undefined, now: number): ProEntryView => {
  if (!state) return { kind: 'none' };
  switch (state.kind) {
    case 'unknown':
    case 'fixed':
      return { kind: 'none' };
    case 'active':
    case 'grace': {
      const { licence } = state;
      if (isTrial(licence)) return { kind: 'trial', days: trialDaysLeft(licence.paidUntil, now) };
      if (licence.renews === true && licence.paidUntil !== null && licence.paidUntil < now) return { kind: 'pastDue' };
      return { kind: 'owned' };
    }
    case 'ended':
      return { kind: 'ended' };
    case 'expired':
      return { kind: 'paused' };
    default:
      return { kind: 'get' };
  }
};

/** Whether Pro is in force: the product's name wears the badge (a trial is Pro too, as Raycast and Arc show it). */
export const wearsBadge = (view: ProEntryView): boolean =>
  view.kind === 'owned' || view.kind === 'trial' || view.kind === 'pastDue';
