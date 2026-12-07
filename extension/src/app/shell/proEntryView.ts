/**
 * What a «Pro» entry says (./ProEntry.tsx), from the licence's state — pure, no React. While nothing is bought it
 * offers Pro («Get Pro»); a trial says its days left with «Buy»; a licence in force turns it into a quiet «Pro». A state
 * not known yet, or a build without a licence (fixed edition), shows no entry.
 */
import { isTrial, trialDaysLeft } from '@src/plans/trial';
import type { SourceState } from '@src/edition/source';

export type ProEntryView =
  | { readonly kind: 'get' }
  | { readonly kind: 'trial'; readonly days: number }
  | { readonly kind: 'owned' }
  | { readonly kind: 'none' };

export const proEntryView = (state: SourceState | undefined, now: number): ProEntryView => {
  if (!state) return { kind: 'none' };
  switch (state.kind) {
    case 'unknown':
    case 'fixed':
      return { kind: 'none' };
    case 'active':
    case 'grace':
      return isTrial(state.licence)
        ? { kind: 'trial', days: trialDaysLeft(state.licence.paidUntil, now) }
        : { kind: 'owned' };
    default:
      return { kind: 'get' };
  }
};
