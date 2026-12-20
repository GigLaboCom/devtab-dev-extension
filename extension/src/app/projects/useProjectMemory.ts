/**
 * The Projects section's side of the seams `ProjectMemory` and `RecentProjects` (src/projects/projectMemory.ts,
 * src/projects/recentProjects.ts; docs: specs/project-switching.md): the project opens once what it kept is read; its
 * parts get the memory bound to it; opening it puts it first among the recent projects; what waits for the disk is
 * written when the project is left, the tab hidden or the page gone; and, once a page, the records of what is no longer
 * there go — by the registry of projects (src/projects/projectEntities.ts): a project's own records by its project, a
 * folder's view by its folder (src/projects/projectRecords.ts).
 */
import { projectPartHandlers } from './projectPartHandlers';
import { STATE_PREFIX } from '@src/projects/projectMemory';
import { forgetProjectParts } from '@src/projects/projectParts';
import { forgetFolders, forgetProjects, forgetViewKeys, sweepProjectEntities } from '@src/projects/projectRecords';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ProjectKeep } from './useWorkspace';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { ProjectEntity } from '@src/projects/projectEntities';
import type { ProjectMemory } from '@src/projects/projectMemory';
import type { ProjectPartHandlers } from '@src/projects/projectParts';
import type { RecentProject, RecentProjects } from '@src/projects/recentProjects';
import type { ProjectSummary } from '@src/projects/types';
import type { UnsavedEdits } from '@src/projects/unsaved';

/** Whether what the project kept has been read (no memory, or no project: at once). */
export const useMemoryRead = (memory: ProjectMemory | undefined, project: string | undefined): boolean => {
  const [read, setRead] = useState<string | null>(null);
  useEffect(() => {
    if (!memory || project === undefined) return;
    let live = true;
    void memory.load(project).then(() => live && setRead(project));
    return () => {
      live = false;
    };
  }, [memory, project]);
  return !memory || project === undefined || read === project;
};

/**
 * The memory bound to the open project, or none (no memory given); the project goes first in the recent list. The
 * demo's projects are kept as any (demo-projects).
 */
export const useProjectKeep = (
  memory: ProjectMemory | undefined,
  project: Pick<ProjectSummary, 'id' | 'name'>,
  recent: RecentProjects | undefined,
): ProjectKeep | undefined => {
  const id = project.id;
  const keep = useMemo<ProjectKeep | undefined>(
    () => (memory ? { get: () => memory.get(id), put: pieces => memory.put(id, pieces) } : undefined),
    [memory, id],
  );
  const name = useRef(project.name);
  name.current = project.name;
  useEffect(() => {
    void recent?.visit({ id, name: name.current });
  }, [recent, id]);
  // A renamed project keeps its place with the new name.
  useEffect(() => {
    if (!recent) return;
    void recent.list().then(list => {
      const found = list.find(p => p.id === id);
      if (found && found.name !== project.name) void recent.visit({ id, name: project.name });
    });
  }, [recent, id, project.name]);
  // What waits for the disk: when the project is left, the tab hidden, the page gone.
  useEffect(() => {
    if (!memory) return;
    const flush = (): void => memory.flush();
    const hidden = (): void => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', hidden);
      flush();
    };
  }, [memory]);
  return keep;
};

/** The recent projects, followed on every page. */
export const useRecentProjects = (recent: RecentProjects | undefined): readonly RecentProject[] => {
  const [list, setList] = useState<readonly RecentProject[]>([]);
  useEffect(() => {
    if (!recent) return;
    let live = true;
    void recent.list().then(next => live && setList(next));
    const undo = recent.watch(next => live && setList(next));
    return () => {
      live = false;
      undo();
    };
  }, [recent]);
  return list;
};

/**
 * A removed project's own records go (here, or the companion's list left it with nothing of its own), and every part of
 * it (project-parts §4.14, `ProjectPartHandlers`): the tabs remembered for its links in the browser's session, the
 * editor profile chosen for it where the page adds that part (`parts`). A folder's view is not the project's:
 * `forgetFolder`. Never rejects.
 */
export const forgetProject = async (
  behaviors: ProjectsBehaviors,
  ids: readonly string[],
  parts: ProjectPartHandlers = projectPartHandlers(behaviors),
): Promise<void> => {
  if (ids.length === 0) return;
  await forgetProjectParts(parts, ids);
  const records = behaviors.records?.();
  if (records) await forgetProjects(records, ids);
};

/** A folder gone (removed from the companion, or held and listed no more): its view goes, for every project. */
export const forgetFolder = async (behaviors: ProjectsBehaviors, ids: readonly string[]): Promise<void> => {
  await Promise.all(ids.map(id => behaviors.memory?.forget(id)));
  const records = behaviors.records?.();
  if (records) await forgetFolders(records, ids);
};

/** The registry as a list left it, the list, and the folders that list speaks for (absent: every folder). */
export interface SweptNow {
  entities: readonly ProjectEntity[];
  listed: readonly ProjectSummary[];
  speaksFor?: (folder: string) => boolean;
  /** The folders the person took from every project (project-parts §4.6): their views wait for them. */
  detached?: readonly string[];
}

/**
 * Once a page, with the registry as the list it follows left it (null until then; never while the registry cannot be
 * read): the records of what is no longer there go — a folder's view only where that list speaks for the folder.
 */
export const useSweptRecords = (behaviors: ProjectsBehaviors, now: SweptNow | null | undefined): void => {
  const swept = useRef(false);
  useEffect(() => {
    if (!now || swept.current) return;
    swept.current = true;
    const records = behaviors.records?.();
    if (!records) return;
    const listed = new Set(now.listed.map(p => p.id));
    const scope = {
      entities: now.entities,
      listed,
      ...(now.speaksFor && { speaksFor: now.speaksFor }),
      ...(now.detached && { detached: now.detached }),
    };
    void sweepProjectEntities(records, scope).then(async gone => {
      await forgetProject(behaviors, gone.projects);
      // The page's memory of a view gone, then its records.
      await Promise.all(
        gone.views
          .filter(key => key.startsWith(STATE_PREFIX))
          .map(key => behaviors.memory?.forget(key.slice(STATE_PREFIX.length))),
      );
      await forgetViewKeys(records, gone.views);
    });
  }, [behaviors, now]);
};

/** The projects this tab showed, the last one last (the page's memory: a reload starts again). */
const shownInTab: string[] = [];

/**
 * The project «Previous project» goes to: the one this tab showed before this one, else the newest other of the recent
 * list; null: none.
 */
export const usePreviousProject = (current: string, recent: readonly RecentProject[]): string | null => {
  useEffect(() => {
    const at = shownInTab.indexOf(current);
    if (at >= 0) shownInTab.splice(at, 1);
    shownInTab.push(current);
    if (shownInTab.length > 20) shownInTab.shift();
  }, [current]);
  const before = shownInTab.filter(id => id !== current).at(-1);
  return before ?? recent.find(p => p.id !== current)?.id ?? null;
};

/** The projects with edits not written yet (the switcher's dot), followed. */
export const useUnsavedProjects = (unsaved: UnsavedEdits): ReadonlySet<string> => {
  const of = (): Set<string> =>
    new Set(unsaved.list().flatMap(edit => (edit.project === undefined ? [] : [edit.project])));
  const [projects, setProjects] = useState<ReadonlySet<string>>(of);
  useEffect(() => {
    setProjects(of());
    return unsaved.subscribe(() => setProjects(of()));
    // `of` reads `unsaved` alone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unsaved]);
  return projects;
};
