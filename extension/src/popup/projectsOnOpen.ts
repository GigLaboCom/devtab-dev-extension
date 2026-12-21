/**
 * The toolbar menu's ask of the service worker when it opens (popup-projects-on-open; projects-offline-hide, D105). The
 * menu lists the registry (./allProjects.ts `readAllProjects`), which the Projects section made from the companion's
 * list at its first visit — so after a fresh start, in a profile where the section was never opened, the menu had
 * nothing to list though the companion was connected —, and leaves out what the worker's word on the connection says
 * (./menuReach.ts). With no project, or with a word that says the companion is lost or with no word yet, the menu asks
 * the worker (../shared/menuProjectsWire.ts), which holds the companion's one connection, lets it settle — connecting on
 * demand, trying once more a companion not installed or not running — makes the projects of its folders in an empty
 * registry and writes its word (src/background/menuProjects.ts); with the answer the menu reads both again and, when
 * that changed its rows, draws them again (./menu.ts `replace`). Meanwhile the menu is drawn as it is — nothing to
 * wait on.
 *
 * Only relative imports of plain modules, as ./items.ts.
 */
import { MENU_PROJECTS_QUERY, isMenuProjectsAnswer } from '../shared/menuProjectsWire';

export interface ProjectsOnOpenDeps<T> {
  runtime: Pick<typeof chrome.runtime, 'sendMessage'>;
  /** What the menu's rows come from (the projects in its order and the word on the connection). Never rejects. */
  read(): Promise<T>;
}

/** What the menu's rows come from, read again once the worker answered; null — no answer. Never rejects. */
export const projectsOnOpen = async <T>(deps: ProjectsOnOpenDeps<T>): Promise<T | null> => {
  try {
    const answer: unknown = await deps.runtime.sendMessage({ type: MENU_PROJECTS_QUERY });
    if (!isMenuProjectsAnswer(answer)) return null;
    return await deps.read();
  } catch {
    // No worker to answer: the menu stays as it is.
    return null;
  }
};
