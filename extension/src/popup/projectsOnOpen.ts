/**
 * The toolbar menu's projects when it opens with none (popup-projects-on-open). The menu lists the registry
 * (./allProjects.ts `readAllProjects`), which the Projects section made from the companion's list at its first visit —
 * so after a fresh start, in a profile where the section was never opened, the menu had nothing to list though the
 * companion was connected. With none, the menu asks the service worker (../shared/menuProjectsWire.ts), which holds the
 * companion's one connection, connects on demand and makes the projects of its folders in the registry
 * (src/background/menuProjects.ts); when the registry has projects after it, they are read as the menu reads them and
 * become its rows (./menu.ts `replace`). Meanwhile the menu is drawn as it is without projects — nothing to wait on:
 * without a companion (no permission, not installed, not running) it stays so.
 *
 * Only relative imports of plain modules, as ./items.ts.
 */
import { MENU_PROJECTS_QUERY, isMenuProjectsAnswer } from '../shared/menuProjectsWire';
import type { AllProjectsProject } from './allProjects';

export interface ProjectsOnOpenDeps {
  runtime: Pick<typeof chrome.runtime, 'sendMessage'>;
  /** Every project in the menu's order (./allProjects.ts `readAllProjects`). Never rejects. */
  read(): Promise<AllProjectsProject[]>;
}

/** The projects the worker made, read again; null — still none, or no answer. Never rejects. */
export const projectsOnOpen = async (deps: ProjectsOnOpenDeps): Promise<AllProjectsProject[] | null> => {
  try {
    const answer: unknown = await deps.runtime.sendMessage({ type: MENU_PROJECTS_QUERY });
    if (!isMenuProjectsAnswer(answer) || answer.projects === 0) return null;
    const projects = await deps.read();
    return projects.length > 0 ? projects : null;
  } catch {
    // No worker to answer: the menu stays as it is.
    return null;
  }
};
