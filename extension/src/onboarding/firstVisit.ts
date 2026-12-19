/** The default of seam `OnboardingAutoShow` (./autoShow.ts): a section's first visit shows its onboarding, once. */
import type { OnboardingAutoShow } from './autoShow';

export const firstVisit: OnboardingAutoShow = {
  id: 'firstVisit',
  firstVisit: () => Promise.resolve(true),
};
