/**
 * The Projects page's side of «is the companion within reach» (projects-offline-hide, D105;
 * src/projects/companionReach.ts): the rule the service worker follows for the toolbar menu, over the state the page's
 * relay hears — connected, lost (settled without it, or `reconnecting` past the pause), or not known yet —, started from
 * the worker's word while the page has heard nothing settled, so a page opened during a long `reconnecting` agrees with
 * the menu at once. And which of the registry's projects hold something of their own (project-entity, D99), read ahead,
 * so the list hides the others the moment the companion is lost; and the stand-in's folders written for the menu.
 */
import { realTimers } from '@src/projects/companion/timers';
import { companionReachTracker } from '@src/projects/companionReach';
import { projectEntityKeeps } from '@src/projects/projectEntities';
import { projectSettingsKeep } from '@src/projects/projectSettings/part';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ConnectionStatus } from '@src/projects/backend';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { Timers } from '@src/projects/companion/timers';
import type { CompanionReachStore, CompanionReachTracker } from '@src/projects/companionReach';
import type { ProjectEntity } from '@src/projects/projectEntities';

/** true — connected, false — lost, null — not known yet. */
export const useCompanionReach = (
  status: ConnectionStatus,
  store?: CompanionReachStore,
  timers: Timers = realTimers,
): boolean | null => {
  const [connected, setConnected] = useState<boolean | null>(null);
  const tracker = useRef<CompanionReachTracker | null>(null);
  const latest = useRef(status);
  latest.current = status;
  useEffect(() => {
    const mine = companionReachTracker({ timers, onChange: setConnected });
    tracker.current = mine;
    mine.feed(latest.current);
    let live = true;
    void store?.read().then(reach => {
      if (live && reach) mine.seed(reach.connected);
    });
    return () => {
      live = false;
      mine.dispose();
      if (tracker.current === mine) tracker.current = null;
    };
  }, [store, timers]);
  useEffect(() => {
    tracker.current?.feed(status);
  }, [status]);
  return connected;
};

/**
 * The registry's projects that hold something of their own — made here, named by the person, links or settings of
 * their own —, among the ones whose folders are all the companion's (the only ones the rule could hide); read again at
 * each change of the registry, of their links and of the projects' settings, on this page or another. null — not read
 * yet: the list hides nothing meanwhile.
 */
export const useOwnProjects = (
  behaviors: Pick<ProjectsBehaviors, 'projectLinks' | 'projectSettings'>,
  registry: readonly ProjectEntity[] | null | undefined,
  standIn: (folder: string) => boolean,
): ReadonlySet<string> | null => {
  const [own, setOwn] = useState<ReadonlySet<string> | null>(null);
  const [heard, setHeard] = useState(0);
  const links = behaviors.projectLinks?.store;
  const settings = behaviors.projectSettings;
  const candidates = useMemo(
    () => (registry ?? []).filter(p => p.folders.length > 0 && !p.folders.some(f => standIn(f.id))),
    [registry, standIn],
  );
  const watched = candidates.map(p => p.id).join('\n');
  useEffect(() => {
    const again = (): void => setHeard(n => n + 1);
    const undo = [
      ...(links && watched ? watched.split('\n').map(id => links.watch(id, again)) : []),
      ...(settings ? [settings.watch(again)] : []),
    ];
    return () => {
      for (const stop of undo) stop();
    };
  }, [links, settings, watched]);
  useEffect(() => {
    if (!registry) return;
    let live = true;
    void Promise.all(
      candidates.map(async entity => {
        try {
          const keeps = projectEntityKeeps(
            entity,
            links ? (await links.list(entity.id)).length : 0,
            await projectSettingsKeep(settings, entity.id),
          );
          return keeps ? entity.id : null;
        } catch {
          // Not readable: counted as its own, never hidden for it.
          return entity.id;
        }
      }),
    ).then(ids => {
      if (live) setOwn(new Set(ids.filter((id): id is string => id !== null)));
    });
    return () => {
      live = false;
    };
  }, [registry, candidates, links, settings, heard]);
  return own;
};

/** Writes the stand-in's folders for the toolbar menu (none: the record goes); once per page and change. */
export const useStandInFoldersRecord = (store: CompanionReachStore | undefined, ids: readonly string[] | undefined) => {
  const key = (ids ?? []).join('\n');
  useEffect(() => {
    void store?.standIn(key ? key.split('\n') : []);
  }, [store, key]);
};
