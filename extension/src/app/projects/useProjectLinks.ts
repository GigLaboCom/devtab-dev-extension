/**
 * An open project's links (project-links; seam `ProjectLinks`, src/projects/projectLinks/store.ts), followed on every
 * page: what the store lists, then every change it hears of — made here, in another tab of the project, or by another
 * part of the extension. Null while the first reading is on its way.
 */
import { useEffect, useState } from 'react';
import type { ProjectLink, ProjectLinks } from '@src/projects/projectLinks/store';

export const useProjectLinks = (store: ProjectLinks | undefined, project: string): readonly ProjectLink[] | null => {
  const [state, setState] = useState<{ store: ProjectLinks; project: string; links: readonly ProjectLink[] } | null>(
    null,
  );
  useEffect(() => {
    if (!store) return;
    let live = true;
    // A change heard after the reading began is newer than what the reading brings.
    let heard = false;
    const undo = store.watch(project, links => {
      heard = true;
      if (live) setState({ store, project, links });
    });
    void store.list(project).then(links => {
      if (live && !heard) setState({ store, project, links });
    });
    return () => {
      live = false;
      undo();
    };
  }, [store, project]);
  return state && state.store === store && state.project === project ? state.links : null;
};
