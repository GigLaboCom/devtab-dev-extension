/**
 * The Projects section's side of seam `ProjectEntities` (src/projects/projectEntities.ts, project-entity §8.3): the
 * registry read — seeded from the recent list the first time —, followed on every page; and, with each list the page
 * may trust — the companion's (connected, not held, not before its first project) or the demo's while it is shown
 * (demo-projects §4.2) —, the registry brought in step with it for the folders that list speaks for: the projects of
 * new folders made, a folder gone left by every project, a project left with nothing of its own gone with its records
 * (and the gone folders' view) — and, once a page after that, the records of what is no longer there swept
 * (src/projects/projectRecords.ts).
 */
import { forgetFolder, forgetProject, useSweptRecords } from './useProjectMemory';
import { projectEntityKeeps } from '@src/projects/projectEntities';
import { projectSettingsKeep } from '@src/projects/projectSettings/part';
import { useEffect, useState } from 'react';
import type { SweptNow } from './useProjectMemory';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { ProjectEntity } from '@src/projects/projectEntities';
import type { ProjectSummary } from '@src/projects/types';

export interface ProjectEntitiesNow {
  /** The registry's projects; null — the record cannot be read; undefined — none here, or not read yet. */
  registry: readonly ProjectEntity[] | null | undefined;
  /** Whether the registry has answered (at once where there is none). */
  read: boolean;
  /** The folders the person took from every project (project-parts §4.6), as the registry says now. */
  detached: readonly string[];
}

const NONE: readonly string[] = [];

export const useProjectEntities = (
  behaviors: ProjectsBehaviors,
  /** The list the registry follows; null — none to follow now. */
  listed: readonly ProjectSummary[] | null,
  /** The folders that list speaks for (the stand-in's, or the companion's); absent: every folder. */
  speaksFor?: (folder: string) => boolean,
): ProjectEntitiesNow => {
  const { entities, recent } = behaviors;
  const [registry, setRegistry] = useState<readonly ProjectEntity[] | null | undefined>(undefined);
  const [read, setRead] = useState(!entities);
  const [detached, setDetached] = useState<readonly string[]>(NONE);
  useEffect(() => {
    if (!entities) return;
    let live = true;
    // The detached folders come with the record the list was read from (the same answer, by the record read last).
    const heard = (list: readonly ProjectEntity[] | null): void => {
      if (!live) return;
      setRegistry(list);
      const now = entities.detached();
      setDetached(before => (before.join() === now.join() ? before : now));
    };
    void (async () => {
      await entities.seed((await recent?.list()) ?? []);
      const list = await entities.list();
      if (!live) return;
      heard(list);
      setRead(true);
    })();
    const undo = entities.watch(heard);
    return () => {
      live = false;
      undo();
    };
  }, [entities, recent]);

  // In step with each list it follows; what it took away goes with it.
  const [reconciled, setReconciled] = useState<SweptNow | null>(null);
  useEffect(() => {
    if (!entities || !listed || !read || registry === null) return;
    let live = true;
    const store = behaviors.projectLinks?.store;
    // Its links, or settings of its own (project-settings §4.7): a project with them stays when its folders go.
    const keeps = async (entity: ProjectEntity): Promise<boolean> =>
      projectEntityKeeps(
        entity,
        store ? (await store.list(entity.id)).length : 0,
        await projectSettingsKeep(behaviors.projectSettings, entity.id),
      );
    void entities.reconcile(listed, keeps, speaksFor).then(async ({ removed, lostFolders }) => {
      await forgetProject(behaviors, removed);
      // A folder the list no longer names has left every project: its view goes.
      await forgetFolder(behaviors, [...new Set(lostFolders.map(l => l.folder))]);
      const after = await entities.list();
      if (live && after)
        setReconciled({ entities: after, listed, ...(speaksFor && { speaksFor }), detached: entities.detached() });
    });
    return () => {
      live = false;
    };
    // `registry` only for whether it can be read: each change of it is no new list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entities, listed, read, registry === null, behaviors, speaksFor]);
  useSweptRecords(behaviors, reconciled);
  return { registry, read, detached };
};
