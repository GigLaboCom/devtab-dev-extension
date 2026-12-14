/**
 * A project's tab group's permission (project-tab-group §11.6, D98): `tabGroups`, optional — no warning at install;
 * asked for only when the person turns «Keep each project's tabs in a tab group» on (Settings → Projects & Companion →
 * Tab groups), straight from the click, and given back when they turn it off. Without it the extension may still put
 * tabs into groups (`tabs.group` needs no permission), but not name or colour them — so without it nothing is called.
 * The Projects section declares it here the way it declares the companion's permission (../permission.ts); the
 * manifest and scripts/validate-build.sh read the declaration through src/app/sectionPermissions.ts
 * (scripts/permissions.mjs).
 *
 * Only relative imports of plain modules, and not ../permission: that file names the Native Messaging permission, which
 * Check 12 of the build lets into no chunk but the service worker's and the Projects page's, and Settings loads this
 * one. Nothing touches `chrome` until a function runs.
 */
import type { PartPermission } from '../../start/part';

export const PROJECT_TAB_GROUP_PERMISSION = {
  name: 'tabGroups',
  optional: true,
  reason:
    "Names and colours the tab group that keeps a project's tabs together, when the person turns tab groups on (Settings → Projects & Companion, D98).",
  // Chrome's warning for it, word for word (docs/research/project-tab-groups.md, probe O2).
  warning: 'View and manage your tab groups',
} as const satisfies PartPermission;

interface PermissionEvent {
  addListener(listener: () => void): void;
  removeListener(listener: () => void): void;
}

/** chrome.permissions as this needs it (the page's own, src/app/useStart.ts `PermissionsApi`, is one). */
export type ProjectTabGroupPermissionsApi = Pick<typeof chrome.permissions, 'contains' | 'request' | 'remove'> & {
  onAdded: PermissionEvent;
  onRemoved: PermissionEvent;
};

/** Chrome's side of the permission, as Settings needs it; the tests give a fake. */
export interface ProjectTabGroupPermission {
  contains(): Promise<boolean>;
  /** Shows Chrome's prompt; call it straight from a click handler, before any `await`. Rejects where Chrome does. */
  request(): Promise<boolean>;
  /** Gives the permission back; true when Chrome took it. */
  remove(): Promise<boolean>;
  /** Calls `listener` when Chrome grants an optional permission (this one among them); the undo. */
  onAdded(listener: () => void): () => void;
  /** Calls `listener` when Chrome takes one back; the undo. */
  onRemoved(listener: () => void): () => void;
  /** Whether the browser lets extensions name its groups now: `chrome.tabGroups` is here (granted, and the browser has it). */
  supported(): boolean;
}

const wanted = { permissions: [PROJECT_TAB_GROUP_PERMISSION.name] };

const listen = (event: PermissionEvent | undefined, listener: () => void): (() => void) => {
  if (!event) return () => undefined;
  const on = (): void => listener();
  event.addListener(on);
  return () => event.removeListener(on);
};

/** Over a `chrome.permissions` (null: none — nothing held, nothing asked) and whether `chrome.tabGroups` is here. */
export const projectTabGroupPermissionOver = (
  api: () => ProjectTabGroupPermissionsApi | null,
  supported: () => boolean,
): ProjectTabGroupPermission => ({
  contains: async () =>
    (await api()
      ?.contains(wanted)
      .catch(() => false)) ?? false,
  request: async () => {
    const found = api();
    if (!found) return false;
    return found.request(wanted);
  },
  remove: async () =>
    (await api()
      ?.remove(wanted)
      .catch(() => false)) ?? false,
  onAdded: listener => listen(api()?.onAdded, listener),
  onRemoved: listener => listen(api()?.onRemoved, listener),
  supported: () => {
    try {
      return supported();
    } catch {
      return false;
    }
  },
});

/** Whether `chrome.tabGroups` is here now: read at each call — it comes and goes with the permission, without a reload. */
export const chromeTabGroupsHere = (): boolean =>
  typeof chrome !== 'undefined' && typeof chrome.tabGroups?.update === 'function';

/** Chrome's permission, read at each call. */
export const chromeProjectTabGroupPermission = (): ProjectTabGroupPermission =>
  projectTabGroupPermissionOver(
    () =>
      typeof chrome !== 'undefined' && chrome.permissions
        ? (chrome.permissions as unknown as ProjectTabGroupPermissionsApi)
        : null,
    chromeTabGroupsHere,
  );
