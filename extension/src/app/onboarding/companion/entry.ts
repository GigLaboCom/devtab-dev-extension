/** The companion's onboarding in Settings → About (../entries.ts): shown again over Settings, for no section's purpose. */
import { openCompanionOnboarding } from './open';
import { ONBOARDING_TEXT } from '../text';
import type { OnboardingEntry } from '../entries';

export const entry: OnboardingEntry = {
  id: 'companion',
  order: 1,
  title: () => ONBOARDING_TEXT.companion.name,
  replay: () => openCompanionOnboarding('settings'),
};
