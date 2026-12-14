/**
 * The project of this tab, put together for its title and icon (src/projects/tabProject.ts; App.tsx reads
 * `tabProject`): the address names it (`projectOfHash` — the rule the service worker can follow too), and its name is
 * what the Projects section says about the project it shows, else the recent list's (chrome.storage.local
 * `projects.recent`, read at once and with no companion); with neither the tab is nobody's yet, as before. Its mark is
 * the project's own with what the person chose (seam `ProjectMarks`), followed on every page: a change made on another
 * page changes this tab's icon at once, with no reload. Nothing half: the mark not read yet, the tab is nobody's.
 *
 * Used in the shell's `Part` (Shell.tsx), in the shell's chunk: a new tab's start page loads none of it, and a tab
 * that leaves the shell (the start page) is nobody's.
 */
import { routeHash } from '../route';
import { projectMarkIconPath, projectMarkOf, projectOfHash } from '@src/projects/projectMark';
import { chromeProjectMarks } from '@src/projects/projectMarks';
import { chromeRecentProjects } from '@src/projects/recentProjects';
import { sectionProject, tabProject } from '@src/projects/tabProject';
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { Route } from '../route';
import type { ChosenProjectMark } from '@src/projects/projectMark';
import type { ProjectMarks } from '@src/projects/projectMarks';
import type { RecentProject, RecentProjects } from '@src/projects/recentProjects';

export interface TabProjectDeps {
  recent: RecentProjects;
  marks: ProjectMarks;
}

/** The shell's own: the page's storage, read and followed while the shell is open. */
const shellDeps: TabProjectDeps = { recent: chromeRecentProjects(), marks: chromeProjectMarks() };

export const useTabProject = (route: Route, deps: TabProjectDeps = shellDeps): void => {
  const { recent, marks } = deps;
  const id = projectOfHash(routeHash(route));
  const said = useSyncExternalStore(sectionProject.subscribe, sectionProject.current);
  const [listed, setListed] = useState<readonly RecentProject[] | null>(null);
  useEffect(() => {
    let live = true;
    void recent.list().then(list => live && setListed(list));
    const undo = recent.watch(list => live && setListed(list));
    return () => {
      live = false;
      undo();
    };
  }, [recent]);
  // The chosen marks read or heard on this page, by project: a project shown again needs no second reading.
  const [chosen, setChosen] = useState<ReadonlyMap<string, ChosenProjectMark | null>>(() => new Map());
  useEffect(() => marks.watch((changed, next) => setChosen(known => new Map(known).set(changed, next))), [marks]);
  useEffect(() => {
    if (id === null) return;
    let live = true;
    void marks.get(id).then(
      // What a change said meanwhile is newer than this reading.
      next => live && setChosen(known => (known.has(id) ? known : new Map(known).set(id, next))),
    );
    return () => {
      live = false;
    };
  }, [marks, id]);
  const name = id === null ? null : said?.id === id ? said.name : (listed?.find(p => p.id === id)?.name ?? null);
  const read = id !== null && chosen.has(id);
  const own = id === null ? null : (chosen.get(id) ?? null);
  useEffect(() => {
    if (id === null || name === null || !read) {
      tabProject.set(null);
      return;
    }
    const mark = projectMarkOf({ id, name }, own);
    tabProject.set({ id, name, mark, icon: projectMarkIconPath(mark) });
  }, [id, name, read, own]);
  // The shell left (the start page): the tab is nobody's.
  useEffect(() => () => tabProject.set(null), []);
};
