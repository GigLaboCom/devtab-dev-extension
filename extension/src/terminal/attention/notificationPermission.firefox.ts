/**
 * The permission for notifications in Firefox (./notificationPermission.ts, extension/build/firefox.ts): asked for and
 * watched as in Chrome; the way back after a «No» is Firefox's own settings page, which an extension may not open — the
 * page shows its address to copy.
 */
import { chromeNotificationPermission as original } from './notificationPermission';
import type { NotificationPermission } from './notificationPermission';

export { notificationPermissionOf } from './notificationPermission';
export type {
  NotificationGlobal,
  NotificationPermission,
  NotificationPermissionDeps,
  NotifyPermission,
} from './notificationPermission';

export const chromeNotificationPermission: NotificationPermission = {
  ...original,
  settingsAddress: () => 'about:preferences#permissionsData',
  openSettings: () => Promise.resolve(false),
};
