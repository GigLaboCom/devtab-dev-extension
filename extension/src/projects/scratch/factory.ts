/**
 * The factory of the providers of sync for scratches (D59; D58 named the factory): it makes each provider the copy in
 * this browser (./storage.ts) can be kept in step with — `disk` (the companion's folder of scratches, over the page's
 * backend: ./disk.ts), `sync` (Chrome sync: ./sync.ts), and `server` (the DevTab.Dev server: its place is here, the
 * provider is not built yet — the same interface, ./provider.ts, when it is). Which ones are turned on is the person's
 * setting (./providers.ts); the engine (./engine.ts) asks the factory for them at each pass.
 *
 * The section's composition root (../behaviors.ts) names the copy, the factory and the setting; tests give
 * `onlyScratches` — a copy and no provider.
 */
import { diskProvider } from './disk';
import { memoryScratchProviders } from './providers';
import { chromeScratches } from './storage';
import { chromeSyncProvider } from './sync';
import type { ScratchBackend } from './disk';
import type { ScratchSyncProvider } from './provider';
import type { ScratchProvidersSetting } from './providers';
import type { ScratchReplica } from './storage';
import type { ScratchProviderId } from './store';

export interface ScratchProviderFactory {
  readonly id: string;
  /** What Settings offers to turn on, in its order: the providers this host has (the server: not yet). */
  readonly offered: readonly ScratchProviderId[];
  /**
   * The provider over the page's backend — the same one for the same backend —, or null where this host has none (the
   * server, not built; Chrome sync on a page without it).
   */
  make(id: ScratchProviderId, backend: ScratchBackend): ScratchSyncProvider | null;
}

/** What the Projects section is given: the copy, the factory of the providers, the person's choice of them. */
export interface ScratchBehaviors {
  replica: ScratchReplica;
  providers: ScratchProviderFactory;
  setting: ScratchProvidersSetting;
}

/** The providers turned on that this host has, in their order. */
export const providersOn = (
  factory: ScratchProviderFactory,
  on: readonly ScratchProviderId[],
  backend: ScratchBackend,
): ScratchSyncProvider[] => on.flatMap(id => factory.make(id, backend) ?? []);

/**
 * The disk over each page's backend (one provider per backend), Chrome sync (or none), and the server's place — the
 * DevTab.Dev server (D59: «прольём через свои сервера») will be made here, by the same interface; until then, none.
 */
export const scratchProviders = (sync: () => ScratchSyncProvider | null): ScratchProviderFactory => {
  let synced: ScratchSyncProvider | null | undefined;
  const disks = new WeakMap<ScratchBackend, ScratchSyncProvider>();
  return {
    id: 'disk-sync',
    offered: ['disk', 'sync'],
    make(id, backend) {
      if (id === 'sync') {
        if (synced === undefined) synced = sync();
        return synced;
      }
      if (id === 'server') return null;
      let disk = disks.get(backend);
      if (!disk) disks.set(backend, (disk = diskProvider(backend)));
      return disk;
    },
  };
};

/** Chrome's: the copy in the extension's storage, the disk and Chrome sync. */
export const chromeScratchProviderFactory = (): ScratchProviderFactory => scratchProviders(chromeSyncProvider);

export const chromeScratchReplica = (): ScratchReplica => chromeScratches();

/** A copy and no provider: tests, and a host that keeps scratches in this browser only. */
export const onlyScratches = (replica: ScratchReplica): ScratchBehaviors => ({
  replica,
  providers: { id: 'none', offered: [], make: () => null },
  setting: memoryScratchProviders([]),
});
