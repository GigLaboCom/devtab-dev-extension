/**
 * The scratches of the Projects page (D59): the copy in this browser — the page's one list, always there, with the
 * companion or without — and the sync engine (src/projects/scratch/engine.ts) that keeps it in step with the providers
 * the person turned on (followed when Settings or another tab changes them), over the page's backend. The engine runs
 * while the section is open; its status is what the Scratches group says, line by line.
 *
 * `others` — the providers this host offers that are not turned on but can be reached now: the group counts the
 * scratches they keep that are not here, and offers to turn their sync on (what «Move here» of D58 became).
 *
 * `findScratch` — the scratch an address names, here: by its id, or by a provider's id it is linked to (the companion's
 * shortcut opens `#/projects/scratches/<the companion's id>`).
 */
import { scratchSync, webSyncLock } from '@src/projects/scratch/engine';
import { providersOn } from '@src/projects/scratch/factory';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ProjectBackend, ConnectionStatus } from '@src/projects/backend';
import type { ScratchSync, SyncStatus } from '@src/projects/scratch/engine';
import type { ScratchBehaviors } from '@src/projects/scratch/factory';
import type { ScratchSyncProvider } from '@src/projects/scratch/provider';
import type { ScratchReplica } from '@src/projects/scratch/storage';
import type { ScratchProviderId } from '@src/projects/scratch/store';

export interface ScratchesNow {
  /** The copy in this browser: the page's one list. */
  store: ScratchReplica;
  /** The providers turned on; null until the setting is read. */
  on: ScratchProviderId[] | null;
  /** The engine; null until the setting is read. */
  sync: ScratchSync | null;
  status: SyncStatus;
  /** Offered, not turned on, and reachable now: whose scratches the group may offer to sync here. */
  others: { id: ScratchProviderId; provider: ScratchSyncProvider }[];
  /** Turns a provider's sync on (the person's setting, as Settings sets it). */
  turnOn(id: ScratchProviderId): void;
}

const NO_STATUS: SyncStatus = { providers: [], conflicts: [] };

export const useScratches = (
  behaviors: ScratchBehaviors,
  backend: ProjectBackend,
  status: ConnectionStatus,
): ScratchesNow => {
  const { replica, providers: factory, setting } = behaviors;
  const [on, setOn] = useState<ScratchProviderId[] | null>(null);
  useEffect(() => {
    let live = true;
    void setting.get().then(next => live && setOn(next));
    const stop = setting.subscribe?.(next => live && setOn(next));
    return () => {
      live = false;
      stop?.();
    };
  }, [setting]);

  const onKey = on?.join(',') ?? null;
  const current = useRef<ScratchSyncProvider[]>([]);
  current.current = on ? providersOn(factory, on, backend) : [];
  const sync = useMemo(
    () => (onKey === null ? null : scratchSync({ replica, providers: () => current.current, lock: webSyncLock() })),
    // A new engine for a new set of providers: its status and subscriptions are theirs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [replica, factory, backend, onKey],
  );
  useEffect(() => sync?.start(), [sync]);
  const engineStatus = useSyncExternalStore(
    listener => sync?.subscribe(listener) ?? (() => undefined),
    () => sync?.status() ?? NO_STATUS,
  );

  const methods = backend.capabilities().methods.length;
  const others = useMemo(
    () =>
      on === null
        ? []
        : factory.offered.flatMap(id => {
            if (on.includes(id)) return [];
            const provider = factory.make(id, backend);
            return provider && !provider.unavailable() ? [{ id, provider }] : [];
          }),
    // `methods`: the companion's welcome came (or changed) without a new state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [factory, backend, onKey, status.state, status.connecting, methods],
  );

  return {
    store: replica,
    on,
    sync,
    status: engineStatus,
    others,
    turnOn: id => void setting.set([...(on ?? []), id]),
  };
};

/** The id here of the scratch an address names: its own, or the one linked to that id at a provider; null — none. */
export const findScratch = async (replica: ScratchReplica, id: string): Promise<string | null> => {
  const { items } = await replica.sync.state();
  if (items.some(e => e.id === id)) return id;
  return items.find(e => Object.values(e.links).some(link => link?.remoteId === id))?.id ?? null;
};
