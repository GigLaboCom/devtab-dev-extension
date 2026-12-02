/**
 * The factory behind seam `ScratchStore` (D58): it makes the store of each place where scratches can be kept —
 * `disk` (the companion's folder of scratches, ./disk.ts), `sync` (Chrome's sync, ./sync.ts) and `local` (the
 * extension's storage in this browser, ./storage.ts) — and `chooseScratches` picks the one in force from the person's
 * choice (./place.ts) and the connection: the place chosen when it can be had now; otherwise the extension's storage,
 * with the reason, which the page says (D58: «Компаньона нет — скретчи живут в хранилище расширения, и страница говорит
 * об этом»). While the companion is still being reached, nothing is in force yet: a scratch the companion's shortcut
 * opened (`#/projects/scratches/<id>`) waits for it instead of meeting the wrong store.
 *
 * The section's composition root (../behaviors.ts) names the factory and the setting; tests give `onlyScratches` — one
 * store, no choice.
 */
import { companionScratches } from './disk';
import { memoryScratchPlace } from './place';
import { chromeScratches } from './storage';
import { chromeSyncScratches } from './sync';
import { companionShown } from '../backend';
import type { ConnectionStatus } from '../backend';
import type { DiskScratches, ScratchBackend } from './disk';
import type { ScratchPlaceSetting } from './place';
import type { ScratchPlace, ScratchStore } from './store';

/** What a place needs to be made: the page's backend and how it stands with the companion. */
export interface ScratchContext {
  backend: ScratchBackend;
  status: Pick<ConnectionStatus, 'state' | 'connecting' | 'held'>;
}

/**
 * Why a place cannot be had now: the companion is still being reached (`connecting`); it is not connected
 * (`no-companion`); it does not keep scratches (`not-offered`: a companion before the methods `scratch.*`); the page
 * has no Chrome sync (`no-sync`).
 */
export type ScratchUnavailable = 'connecting' | 'no-companion' | 'not-offered' | 'no-sync';

export interface ScratchStoreFactory {
  readonly id: string;
  /** The places this host offers, in the order the setting lists them. */
  readonly places: readonly ScratchPlace[];
  /** The store of a place now, or why there is none. The same store for the same place (and backend). */
  make(place: ScratchPlace, context: ScratchContext): ScratchStore | { unavailable: ScratchUnavailable };
  /** The extension's storage (the page's memory where there is none): always there, the fallback. */
  readonly local: ScratchStore;
}

/** What the Projects section is given: the factory and the person's choice. */
export interface ScratchBehaviors {
  stores: ScratchStoreFactory;
  place: ScratchPlaceSetting;
}

/** Where the scratches are kept now. */
export interface ScratchChoice {
  /** What the person chose. */
  chosen: ScratchPlace;
  /** The store in force; null while the companion is still being reached (nothing is shown as missing meanwhile). */
  store: ScratchStore | null;
  /** The place of `store`: `chosen`, or `local` when it fell back. */
  place: ScratchPlace | null;
  /** Why the place chosen is not in force; absent when it is. */
  unavailable?: ScratchUnavailable;
}

const isStore = (made: ScratchStore | { unavailable: ScratchUnavailable }): made is ScratchStore =>
  !('unavailable' in made);

/** The store in force for a choice: the place chosen, or — while it cannot be had — the extension's storage. */
export const chooseScratches = (
  stores: ScratchStoreFactory,
  chosen: ScratchPlace,
  context: ScratchContext,
): ScratchChoice => {
  const made = stores.places.includes(chosen) ? stores.make(chosen, context) : stores.local;
  if (isStore(made)) return { chosen, store: made, place: stores.places.includes(chosen) ? chosen : 'local' };
  if (made.unavailable === 'connecting') return { chosen, store: null, place: null, unavailable: 'connecting' };
  return { chosen, store: stores.local, place: 'local', unavailable: made.unavailable };
};

/** The other places that can be had now, with their stores: where scratches may wait to be moved here. */
export const otherScratches = (
  stores: ScratchStoreFactory,
  context: ScratchContext,
  place: ScratchPlace | null,
): { place: ScratchPlace; store: ScratchStore }[] =>
  stores.places
    .filter(p => p !== place)
    .flatMap(p => {
      const made = stores.make(p, context);
      return isStore(made) ? [{ place: p, store: made }] : [];
    });

/**
 * The three places: the companion's folder over the page's backend (one store per backend), Chrome's sync (or none),
 * the extension's storage.
 */
export const scratchStores = (local: ScratchStore, sync: () => ScratchStore | null): ScratchStoreFactory => {
  let synced: ScratchStore | null | undefined;
  const disks = new WeakMap<ScratchBackend, DiskScratches>();
  return {
    id: 'disk-sync-local',
    places: ['disk', 'sync', 'local'],
    local,
    make(place, { backend, status }) {
      if (place === 'local') return local;
      if (place === 'sync') {
        if (synced === undefined) synced = sync();
        return synced ?? { unavailable: 'no-sync' };
      }
      if (!companionShown(status)) return { unavailable: status.connecting ? 'connecting' : 'no-companion' };
      let disk = disks.get(backend);
      if (!disk) disks.set(backend, (disk = companionScratches(backend)));
      if (disk.offered()) return disk;
      // Connected, the companion's `welcome` not here yet.
      return { unavailable: status.connecting ? 'connecting' : 'not-offered' };
    },
  };
};

/** Chrome's: the extension's storage and Chrome's sync. */
export const chromeScratchStores = (): ScratchStoreFactory => scratchStores(chromeScratches(), chromeSyncScratches);

/** One store and no choice: tests, and a host that keeps scratches in one place. */
export const onlyScratches = (store: ScratchStore): ScratchBehaviors => ({
  stores: {
    id: `only-${store.id}`,
    places: ['local'],
    local: store,
    make: place => (place === 'local' ? store : { unavailable: 'no-companion' }),
  },
  place: memoryScratchPlace('local'),
});
