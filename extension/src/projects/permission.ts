/**
 * The Projects section's permission (the companion's specification §8.3, Р3): `nativeMessaging`, optional — no warning
 * at install; asked for only when the person presses «Connect the companion», because Chrome takes a request only
 * inside a user gesture. The section declares it here the way the start page's parts declare theirs
 * (src/start/part.ts); the manifest and scripts/validate-build.sh read the declaration through
 * src/app/sectionPermissions.ts (scripts/permissions.mjs), never a list of their own.
 *
 * Only relative imports of plain modules: manifest.config.ts and scripts/permissions.mjs load this file outside the
 * app. Nothing touches `chrome` until a function runs.
 */
import type { PartPermission } from '../start/part';

export const PROJECTS_PERMISSION = {
  name: 'nativeMessaging',
  optional: true,
  reason:
    'Talks to the companion app the person installs on their Mac, which reads the projects they added (Projects section).',
  // Chrome's warning for it, word for word (spikes/extension-e2e finding 8: none while it stays optional).
  warning: 'Communicate with cooperating native applications',
} as const satisfies PartPermission;

/** Chrome's side of the permission, as the connection needs it; the tests give a fake. */
export interface PermissionGate {
  contains(): Promise<boolean>;
  /** Shows Chrome's prompt; call it straight from a click handler, before any `await`. */
  request(): Promise<boolean>;
  /**
   * Whether this context can open a port now: Chrome gives the port's function only to a context started after the
   * permission was granted, never to one already running (src/background/companion/restart.ts).
   */
  usable(): boolean;
  onAdded(listener: () => void): () => void;
  onRemoved(listener: () => void): () => void;
  /** Gives the permission back (Settings → Projects & Companion); true when Chrome took it. */
  remove?(): Promise<boolean>;
}

const wanted = { permissions: [PROJECTS_PERMISSION.name] };
const names = (p: chrome.permissions.Permissions): readonly string[] => p.permissions ?? [];
/** The two events as Chrome has them (the typings lack `removeListener`). */
type PermissionEvent = {
  addListener(listener: (p: chrome.permissions.Permissions) => void): void;
  removeListener(listener: (p: chrome.permissions.Permissions) => void): void;
};
const listen = (event: unknown, listener: () => void): (() => void) => {
  const target = event as PermissionEvent;
  const on = (p: chrome.permissions.Permissions): void => {
    if (names(p).includes(PROJECTS_PERMISSION.name)) listener();
  };
  target.addListener(on);
  return () => target.removeListener(on);
};

/**
 * Chrome's permission. `usable` says whether this context can open the port: the service worker, which holds the one
 * port, passes ./companion/link.ts's answer; a page never opens one (it asks for the permission and tells the worker),
 * so by default the question does not hold it back.
 */
export const chromePermission = (usable: () => boolean = () => true): PermissionGate => ({
  contains: () => chrome.permissions.contains(wanted).catch(() => false),
  request: () => chrome.permissions.request(wanted).catch(() => false),
  usable,
  onAdded: listener => listen(chrome.permissions.onAdded, listener),
  onRemoved: listener => listen(chrome.permissions.onRemoved, listener),
  remove: () => chrome.permissions.remove(wanted).catch(() => false),
});
