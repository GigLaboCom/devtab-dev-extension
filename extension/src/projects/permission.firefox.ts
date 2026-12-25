/**
 * The companion's permission in Firefox while the companion does not know Firefox (./permission.ts,
 * extension/build/firefox.ts): nothing is asked for. «Connect the companion», wherever it stands, opens the card that
 * says so (../app/onboarding/companion/CompanionOnboarding.firefox.tsx) — a prompt for a permission that connects to
 * nothing would be worse than no button.
 */
import { chromePermission as original } from './permission';
import { openCompanionOnboarding } from '../app/onboarding/companion/open';
import type { PermissionGate } from './permission';

export { PROJECTS_PERMISSION } from './permission';
export type { PermissionGate } from './permission';

export const chromePermission = (usable?: () => boolean): PermissionGate => ({
  ...original(usable),
  contains: () => Promise.resolve(false),
  request() {
    openCompanionOnboarding('settings');
    return Promise.resolve(false);
  },
});
