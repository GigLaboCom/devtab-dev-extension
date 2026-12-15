/**
 * The Projects section's side of seam `ProjectEntities` (src/projects/projectEntities.ts, project-entity §8.3): the
 * registry read — seeded from the recent list the first time —, followed on every page; and, with each list of the
 * companion the page may trust (connected, not held, not before its first project, not the demo), the registry brought
 * in step with it — the projects of new folders made, a folder gone left by every project, a project left with nothing
 * of its own gone with its records (and the gone folders' view) — and, once a page after that, the records of what is
 * no longer there swept (src/projects/projectRecords.ts).
 */
import { forgetFolder, forgetProject, useSweptRecords } from './useProjectMemory';
import { projectEntityKeeps } from '@src/projects/projectEntities';
import { useEffect, useState } from 'react';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { ProjectEntity } from '@src/projects/projectEntities';
import type { ProjectSummary } from '@src/projects/types';

export interface ProjectEntitiesNow {
  /** The registry's projects; null — the record cannot be read; undefined — none here, or not read yet. */
  registry: readonly ProjectEntity[] | null | undefined;
  /** Whether the registry has answered (at once where there is none). */
  read: boolean;
}

export const useProjectEntities = (
  behaviors: ProjectsBehaviors,
  /** The companion's list the registry follows; null — none to follow now. */
  listed: readonly ProjectSummary[] | null,
): ProjectEntitiesNow => {
  const { entities, recent } = behaviors;
  const [registry, setRegistry] = useState<readonly ProjectEntity[] | null | undefined>(undefined);
  const [read, setRead] = useState(!entities);
  useEffect(() => {
    if (!entities) return;
    let live = true;
    void (async () => {
      await entities.seed((await recent?.list()) ?? []);
      const list = await entities.list();
      if (!live) return;
      setRegistry(list);
      setRead(true);
    })();
    const undo = entities.watch(list => live && setRegistry(list));
    return () => {
      live = false;
      undo();
    };
  }, [entities, recent]);

  // In step with each list of the companion; what it took away goes with it.
  const [reconciled, setReconciled] = useState<{
    entities: readonly ProjectEntity[];
    listed: readonly ProjectSummary[];
  } | null>(null);
  useEffect(() => {
    if (!entities || !listed || !read || registry === null) return;
    let live = true;
    const store = behaviors.projectLinks?.store;
    const keeps = async (entity: ProjectEntity): Promise<boolean> =>
      projectEntityKeeps(entity, store ? (await store.list(entity.id)).length : 0);
    void entities.reconcile(listed, keeps).then(async ({ removed, lostFolders }) => {
      await forgetProject(behaviors, removed);
      // A folder the companion no longer lists has left every project: its view goes.
      await forgetFolder(behaviors, [...new Set(lostFolders.map(l => l.folder))]);
      const after = await entities.list();
      if (live && after) setReconciled({ entities: after, listed });
    });
    return () => {
      live = false;
    };
    // `registry` only for whether it can be read: each change of it is no new list of the companion.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entities, listed, read, registry === null, behaviors]);
  useSweptRecords(behaviors, reconciled);
  return { registry, read };
};
