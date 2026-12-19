/**
 * What the toolbar menu and the service worker say to each other when the menu opens with no project to list
 * (popup-projects-on-open): the menu asks (`chrome.runtime.sendMessage`, MENU_PROJECTS_QUERY); the worker reads the
 * companion's list over its one connection — connecting first, when the permission is held — makes the projects of
 * its folders in the registry as the Projects section does at its first visit, and answers how many projects the
 * registry has (`MenuProjectsAnswer`). The menu then reads the registry again, as it read it when it opened.
 *
 * Only plain data; the answer is checked on arrival, anything else counts as none.
 */

export const MENU_PROJECTS_QUERY = 'menu-projects/fill';

/** The worker's answer to MENU_PROJECTS_QUERY. */
export interface MenuProjectsAnswer {
  /** The registry's projects after it: 0 — none, the menu stays as it is. */
  projects: number;
}

export const isMenuProjectsAnswer = (value: unknown): value is MenuProjectsAnswer =>
  typeof value === 'object' &&
  value !== null &&
  Number.isSafeInteger((value as MenuProjectsAnswer).projects) &&
  (value as MenuProjectsAnswer).projects >= 0;
