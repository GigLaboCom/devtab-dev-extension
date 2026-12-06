/**
 * Seam `NotificationPermission` — the permission for Web Notifications that the channel «System notifications from
 * Chrome» needs (step 25): its state, the question asked when the person turns the channel on, and the way back after
 * a «No» (docs/replaceable-behaviors.md; the shape of step 15's `ClipboardPermission`: asked at the moment of the
 * choice, a refusal never a dead end). The manifest does not change: no `notifications`, no `chrome.notifications`.
 *
 * The state is `navigator.permissions.query({name: 'notifications'})`, whose `change` comes without a reload (where the
 * query fails, `Notification.permission`). `ask()` calls `Notification.requestPermission()` at once — synchronously,
 * inside the person's gesture, before anything is awaited — and only while `Notification.permission` is `default`
 * (Chrome's «ask»); a decided state is never touched. The permission belongs to the extension's origin: Settings asks
 * for it, the terminal page uses it. The way back is Chrome's site settings of this extension (Notifications → Allow);
 * whether a page of the extension may open that address in a tab is what `openSettings` finds out — where it may not,
 * the page shows the address to copy.
 *
 * The default, `chromeNotificationPermission`, reads the page's globals at each call; `notificationPermissionOf`
 * takes them (the tests' stand-ins).
 */

export type NotifyPermission = 'granted' | 'prompt' | 'denied' | 'unknown';

export interface NotificationPermission {
  /** navigator.permissions.query({name: 'notifications'}). */
  state(): Promise<NotifyPermission>;
  /** Calls `onState` now and on every change (PermissionStatus `change`, no reload). Returns the unsubscribe. */
  watch(onState: (state: NotifyPermission) => void): () => void;
  /** Inside the person's gesture: Notification.requestPermission() when the state is `prompt`. The state after. */
  ask(): Promise<NotifyPermission>;
  /** chrome://settings/content/siteDetails?site=<the extension's origin>. */
  settingsAddress(): string;
  /** chrome.tabs.create; false — the page shows the address to copy. */
  openSettings(): Promise<boolean>;
}

/** The part of the page's `Notification` the seam uses. */
export interface NotificationGlobal {
  readonly permission: NotificationGrant;
  requestPermission(): Promise<NotificationGrant>;
}

/** What `Notification.permission` says (the DOM's own type, named apart from the seam). */
type NotificationGrant = 'default' | 'granted' | 'denied';

/** What the default reads. */
export interface NotificationPermissionDeps {
  permissions(): Pick<Permissions, 'query'> | undefined;
  /** The page's `Notification`, where it has one. */
  notification(): NotificationGlobal | undefined;
  /** The page's origin, `chrome-extension://<id>`. */
  origin(): string;
  /** `chrome.tabs.create`, where the page has it. */
  openTab?: (url: string) => Promise<unknown>;
}

const NOTIFICATIONS = { name: 'notifications' } as PermissionDescriptor;

const stateOf = (value: string): NotifyPermission =>
  value === 'granted' || value === 'prompt' || value === 'denied' ? value : 'unknown';

/** `Notification.permission` in the seam's words (`default` is Chrome's «ask»). */
const fromNotification = (value: string | undefined): NotifyPermission =>
  value === 'default' ? 'prompt' : value === 'granted' || value === 'denied' ? value : 'unknown';

export const notificationPermissionOf = (deps: NotificationPermissionDeps): NotificationPermission => {
  const query = async (): Promise<PermissionStatus | null> => {
    try {
      return (await deps.permissions()?.query(NOTIFICATIONS)) ?? null;
    } catch {
      return null;
    }
  };
  const fallback = (): NotifyPermission => {
    try {
      return fromNotification(deps.notification()?.permission);
    } catch {
      return 'unknown';
    }
  };
  const state = async (): Promise<NotifyPermission> => {
    const status = await query();
    return status ? stateOf(status.state) : fallback();
  };
  const settingsAddress = (): string =>
    `chrome://settings/content/siteDetails?site=${encodeURIComponent(deps.origin())}`;
  return {
    state,
    watch(onState) {
      let stopped = false;
      let undo = (): void => undefined;
      void query().then(status => {
        if (stopped) return;
        if (!status) {
          onState(fallback());
          return;
        }
        const changed = (): void => onState(stateOf(status.state));
        status.addEventListener('change', changed);
        undo = () => status.removeEventListener('change', changed);
        changed();
      });
      return () => {
        stopped = true;
        undo();
      };
    },
    ask() {
      // Nothing is awaited before the question: Chrome asks only inside the person's gesture.
      let asked: Promise<unknown>;
      try {
        const notification = deps.notification();
        if (!notification || notification.permission !== 'default') return state();
        asked = notification.requestPermission();
      } catch {
        return state();
      }
      // Refused, or closed without an answer: the state says which.
      return asked.then(state, state);
    },
    settingsAddress,
    async openSettings() {
      if (!deps.openTab) return false;
      try {
        await deps.openTab(settingsAddress());
        return true;
      } catch {
        return false;
      }
    },
  };
};

/** The default: the page's `navigator.permissions`, `Notification` and `chrome.tabs`. */
export const chromeNotificationPermission: NotificationPermission = notificationPermissionOf({
  permissions: () => globalThis.navigator?.permissions,
  notification: () => (typeof Notification === 'undefined' ? undefined : Notification),
  origin: () => location.origin,
  openTab: url => {
    if (!globalThis.chrome?.tabs?.create) return Promise.reject(new Error('no chrome.tabs here'));
    return chrome.tabs.create({ url });
  },
});
