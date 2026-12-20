/**
 * The checks' variant of seam `OnboardingAutoShow` (./autoShow.ts): an onboarding shows only when asked, unless the
 * stored switch `onboarding.autoShow` is `true` — what the onboardings' own end-to-end checks set to see a real first
 * visit on the same build. No other variant reads the key (scripts/validate-build.sh, Check 23, holds a store build to
 * none of it).
 */
import type { OnboardingAutoShow } from './autoShow';

/** The switch in chrome.storage.local; scripts/onboarding-config.mjs reads this line. */
export const AUTO_SHOW_KEY = 'onboarding.autoShow';

export const onRequest: OnboardingAutoShow = {
  id: 'onRequest',
  firstVisit: async () => {
    try {
      const stored = await chrome.storage.local.get(AUTO_SHOW_KEY);
      return stored[AUTO_SHOW_KEY] === true;
    } catch {
      return false;
    }
  },
};
