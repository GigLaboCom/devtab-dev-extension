/**
 * Saving the tab the person is on to a project (project-add-open-tab, D98): `activeTab`, optional — Chrome shows no
 * warning at install and grants it without a question. Asked for only when the person turns «Save the tab you are on to
 * a project from the toolbar menu» on (Settings → Projects & Companion → Open tabs), given back when they turn it off.
 * With it, pressing the toolbar button on a tab lets the menu read that one tab's address and title, until the tab goes
 * to another site; the menu keeps them only when the person chooses a project in «Save this tab to a project…»
 * (popup-open-project). Whether saving is on is the
 * permission itself: no key of its own.
 *
 * Only relative imports of plain modules: manifest.config.ts and scripts/permissions.mjs load this file outside the
 * app (through src/app/sectionPermissions.ts), and the popup loads it. Not ../permission: that module names the Native
 * Messaging permission, which Check 12 keeps out of the popup.
 */
import type { PartPermission } from '../../start/part';

export const PROJECT_OPEN_TAB_PERMISSION = {
  name: 'activeTab',
  optional: true,
  reason:
    "Reads the address and title of the one tab the person pressed the toolbar button on, to save it to a project's Links, when the person turns saving tabs on (Settings → Projects & Companion, D98).",
  // Chrome's warning for it alone: none (docs/research/project-tab-groups.md §4.3, probe O8).
  warning: null,
} as const satisfies PartPermission;

/** Whether saving tabs is on now: `activeTab` held. Never rejects: an error is «no». */
export const projectOpenTabSaving = async (
  permissions: Pick<typeof chrome.permissions, 'contains'>,
): Promise<boolean> => {
  try {
    return await permissions.contains({ permissions: [PROJECT_OPEN_TAB_PERMISSION.name] });
  } catch {
    return false;
  }
};
