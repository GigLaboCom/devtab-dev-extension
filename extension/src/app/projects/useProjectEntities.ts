/**
 * The Projects section's side of seam `ProjectEntities` (src/projects/projectEntities.ts, project-entity §8.3): the
 * registry read — seeded from the recent list the first time —, followed on every page; and, with each list the page
 * may trust — the companion's (connected, not held, not before its first project) or the demo's while it is shown
 * (demo-projects §4.2) —, the registry brought in step with it for the folders that list speaks for: the projects of
 * new folders made, a folder gone left by every project, a project left with nothing of its own gone with its records
 * (and the gone folders' view) — and, once a page after that, the records of what is no longer there swept
 * (src/projects/projectRecords.ts). A project that list took away (projects-offline-hide, D105: the companion stopped
 * listing its folders, and nothing of its own was left) is offered back: its snapshot, taken before it went, waits for
 * «Undo» while the page is open, which brings it back with its records as a project without a folder, the person's.
 */
import { forgetFolder, forgetProject, useSweptRecords } from './useProjectMemory';
import { projectEntityKeeps } from '@src/projects/projectEntities';
import { projectEntitySnapshotOf, restoreProjectEntitySnapshot } from '@src/projects/projectRecords';
import { projectSettingsKeep } from '@src/projects/projectSettings/part';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { SweptNow } from './useProjectMemory';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { ProjectEntity } from '@src/projects/projectEntities';
import type { ProjectEntitySnapshot } from '@src/projects/projectRecords';
import type { ProjectSummary } from '@src/projects/types';

/** A project the list took away, as it was before it went. */
export interface GoneProject {
  readonly snapshot: ProjectEntitySnapshot;
}

export interface ProjectEntitiesNow {
  /** The registry's projects; null — the record cannot be read; undefined — none here, or not read yet. */
  registry: readonly ProjectEntity[] | null | undefined;
  /** Whether the registry has answered (at once where there is none). */
  read: boolean;
  /** The folders the person took from every project (project-parts §4.6), as the registry says now. */
  detached: readonly string[];
  /** The projects the list took away while the page is open, in the order they went: each line offers «Undo». */
  gone: readonly GoneProject[];
  /** Brings a gone project back, as a project without a folder; false — nothing came back (or not all of it). */
  undoGone(id: string): Promise<boolean>;
}

const NONE: readonly string[] = [];
const NO_GONE: readonly GoneProject[] = [];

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

  // In step with each list it follows; what it took away goes with it, its snapshot kept for «Undo».
  const [reconciled, setReconciled] = useState<SweptNow | null>(null);
  const [gone, setGone] = useState<readonly GoneProject[]>(NO_GONE);
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  useEffect(() => {
    if (!entities || !listed || !read || registry === null) return;
    let live = true;
    const store = behaviors.projectLinks?.store;
    const records = behaviors.records?.() ?? null;
    const taken = new Map<string, ProjectEntitySnapshot>();
    // Its links, or settings of its own (project-settings §4.7): a project with them stays when its folders go. One
    // without them goes: its snapshot first, while its records are still there.
    const keeps = async (entity: ProjectEntity): Promise<boolean> => {
      const keep = projectEntityKeeps(
        entity,
        store ? (await store.list(entity.id)).length : 0,
        await projectSettingsKeep(behaviors.projectSettings, entity.id),
      );
      if (!keep && records) {
        const snapshot = await projectEntitySnapshotOf({ area: records.area, ...(recent && { recent }) }, entity);
        if (snapshot) taken.set(entity.id, snapshot);
      }
      return keep;
    };
    void entities.reconcile(listed, keeps, speaksFor).then(async ({ removed, lostFolders }) => {
      const offered = removed.flatMap(id => {
        const snapshot = taken.get(id);
        return snapshot ? [{ snapshot }] : [];
      });
      if (offered.length > 0 && mounted.current)
        setGone(before => [...before.filter(g => !removed.includes(g.snapshot.entity.id)), ...offered]);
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

  const goneNow = useRef(gone);
  goneNow.current = gone;
  const undoGone = useCallback(
    async (id: string): Promise<boolean> => {
      const was = goneNow.current.find(g => g.snapshot.entity.id === id);
      setGone(before => before.filter(g => g.snapshot.entity.id !== id));
      const records = behaviors.records?.() ?? null;
      if (!was || !entities || !records) return false;
      // Back without the folders the companion no longer lists, and the person's (as a project whose last folder the
      // person took away): the next list leaves it so.
      const entity: ProjectEntity = { ...was.snapshot.entity, folders: [], named: true };
      return restoreProjectEntitySnapshot(
        { area: records.area, entities, ...(recent && { recent }) },
        { ...was.snapshot, entity },
      );
    },
    [behaviors, entities, recent],
  );
  return { registry, read, detached, gone, undoGone };
};
