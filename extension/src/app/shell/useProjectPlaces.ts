/**
 * The projects opened last as places of the shell's palette (docs: specs/project-switching.md §1): «Project: <name>»,
 * from the recent list the Projects section keeps (src/projects/recentProjects.ts, chrome.storage.local
 * `projects.recent`), followed on every page. No companion is asked: the palette finds a project even before the
 * section is open, and choosing one opens it as it was left.
 */
import { getLocale } from '../../i18n/text';
import { chromeRecentProjects } from '@src/projects/recentProjects';
import { START_TEXT } from '@src/start/text';
import { useEffect, useMemo, useState } from 'react';
import type { RecentProject } from '@src/projects/recentProjects';
import type { Destination } from '@src/shared/destinations';

/** A recent project as a place. */
export const projectPlace = (project: RecentProject): Destination => ({
  id: `projects/${project.id}`,
  kind: 'section',
  title: START_TEXT.places.project(project.name),
  keywords: [project.name, 'project', 'repository'],
  hash: `#/projects/${project.id}`,
  parent: 'projects',
});

/** The shell's one recent list. */
const shellRecent = chromeRecentProjects();

export const useProjectPlaces = (recent = shellRecent): readonly Destination[] => {
  const [list, setList] = useState<readonly RecentProject[]>([]);
  useEffect(() => {
    let live = true;
    void recent.list().then(next => live && setList(next));
    const undo = recent.watch(next => live && setList(next));
    return () => {
      live = false;
      undo();
    };
  }, [recent]);
  const locale = getLocale();
  // The titles are in the page's language: made again when it changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => list.map(projectPlace), [list, locale]);
};
