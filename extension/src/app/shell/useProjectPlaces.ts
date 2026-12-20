/**
 * The projects as places of the shell's palette (docs: specs/project-switching.md §1; project-entity §4.11): «Project:
 * <name>» for every project of the registry (src/projects/projectEntities.ts, chrome.storage.local `projects.entities`),
 * the recent ones first (src/projects/recentProjects.ts, `projects.recent`), followed on every page — and a recent one
 * the registry does not have yet (it is made when the section first opens) too. No companion is asked: the palette finds
 * a project even before the section is open, and choosing one opens it as it was left.
 */
import { getLocale } from '../../i18n/text';
import { chromeProjectEntities } from '@src/projects/projectEntities';
import { chromeRecentProjects } from '@src/projects/recentProjects';
import { START_TEXT } from '@src/start/text';
import { useEffect, useMemo, useState } from 'react';
import type { ProjectEntities, ProjectEntity } from '@src/projects/projectEntities';
import type { RecentProject, RecentProjects } from '@src/projects/recentProjects';
import type { Destination } from '@src/shared/destinations';

/** A project as a place. */
export const projectPlace = (project: { id: string; name: string }): Destination => ({
  id: `projects/${project.id}`,
  kind: 'section',
  title: START_TEXT.places.project(project.name),
  keywords: [project.name, 'project', 'repository'],
  hash: `#/projects/${project.id}`,
  parent: 'projects',
});

/** The places' projects: the recent ones first, in their order, then the registry's others by name. */
export const placedProjects = (
  entities: readonly ProjectEntity[] | null,
  recent: readonly RecentProject[],
): { id: string; name: string }[] => {
  const known = new Map((entities ?? []).map(p => [p.id, p]));
  const first = recent.map(r => ({ id: r.id, name: known.get(r.id)?.name ?? r.name }));
  const taken = new Set(first.map(p => p.id));
  const others = (entities ?? [])
    .filter(p => !taken.has(p.id))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || (a.id < b.id ? -1 : 1))
    .map(p => ({ id: p.id, name: p.name }));
  return [...first, ...others];
};

/** The shell's one recent list and registry. */
const shellRecent = chromeRecentProjects();
const shellEntities = chromeProjectEntities();

export const useProjectPlaces = (
  recent: RecentProjects = shellRecent,
  entities: ProjectEntities = shellEntities,
): readonly Destination[] => {
  const [list, setList] = useState<readonly RecentProject[]>([]);
  const [registry, setRegistry] = useState<readonly ProjectEntity[] | null>(null);
  useEffect(() => {
    let live = true;
    void recent.list().then(next => live && setList(next));
    void entities.list().then(next => live && setRegistry(next));
    const undoRecent = recent.watch(next => live && setList(next));
    const undoEntities = entities.watch(next => live && setRegistry(next));
    return () => {
      live = false;
      undoRecent();
      undoEntities();
    };
  }, [recent, entities]);
  const locale = getLocale();
  // The titles are in the page's language: made again when it changes.
  return useMemo(
    () => placedProjects(registry, list).map(projectPlace),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [registry, list, locale],
  );
};
