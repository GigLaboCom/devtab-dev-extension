/**
 * Seam `ProjectLinkPlacement` (project-links) for a project's tab group: a link's new tab goes into its project's
 * group — the service worker decides, in its one queue (project-tab-group §4.6): with the setting off, without the
 * permission or for a project whose name it does not know, it does nothing and the tab stays where the opener made it,
 * right of the project's tab. The page hands over the tab's id, the project's and the page's tab — nothing of the link.
 * It waits for the worker's word, so the tabs of «Open all» go in one after the other, but reads nothing of it; it never
 * rejects.
 *
 * No DOM, no React: only `chrome.runtime.sendMessage`, read when it is used.
 */
import type { ProjectLinkPlacement } from '../projectLinks/placement';
import type { ProjectTabGroupRequest } from './wire';

export const projectTabGroupPlacement = (
  runtime: () => Pick<typeof chrome.runtime, 'sendMessage'> | null = () =>
    typeof chrome !== 'undefined' && typeof chrome.runtime?.sendMessage === 'function' ? chrome.runtime : null,
): ProjectLinkPlacement => ({
  async place(tab, project, page) {
    const found = runtime();
    if (!found) return;
    const request: ProjectTabGroupRequest = {
      type: 'projectTabGroup/place',
      v: 1,
      tabId: tab.id,
      project: project.id,
      page: page?.id ?? null,
    };
    try {
      await found.sendMessage(request);
    } catch {
      // Nothing answered (the worker gone with the extension): the link is open all the same.
    }
  },
});
