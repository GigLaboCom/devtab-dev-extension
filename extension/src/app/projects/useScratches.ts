/**
 * Where the Projects page keeps its scratches now (D58): the person's choice (followed when Settings or another tab
 * changes it) and the connection, through the factory (src/projects/scratch/factory.ts) — the store in force, the place
 * it is, why the place chosen is not in force, and the other places that can be had now (where scratches may wait to
 * be moved here). While the page holds on to a companion that stopped (`held`), the choice stays as it was: an open
 * scratch on disk is not swapped for the browser's under its unsaved edit.
 *
 * `findScratch` — which store holds a scratch the address names: the one in force first, then the others; so a scratch
 * the companion made by its shortcut (on disk) opens even where the person keeps scratches elsewhere.
 */
import { chooseScratches, otherScratches } from '@src/projects/scratch/factory';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ProjectBackend, ConnectionStatus } from '@src/projects/backend';
import type { ScratchBehaviors, ScratchChoice } from '@src/projects/scratch/factory';
import type { ScratchPlace, ScratchStore } from '@src/projects/scratch/store';

export interface ScratchesNow extends ScratchChoice {
  others: { place: ScratchPlace; store: ScratchStore }[];
}

const WAITING: ScratchesNow = { chosen: 'local', store: null, place: null, others: [] };

export const useScratches = (
  behaviors: ScratchBehaviors,
  backend: ProjectBackend,
  status: ConnectionStatus,
): ScratchesNow => {
  const [chosen, setChosen] = useState<ScratchPlace | null>(null);
  useEffect(() => {
    let live = true;
    void behaviors.place.get().then(place => live && setChosen(place));
    const stop = behaviors.place.subscribe?.(place => live && setChosen(place));
    return () => {
      live = false;
      stop?.();
    };
  }, [behaviors.place]);

  const methods = backend.capabilities().methods.length;
  const last = useRef<ScratchesNow>(WAITING);
  return useMemo(() => {
    if (chosen === null) return WAITING;
    if (status.held && last.current.store) return last.current;
    const context = { backend, status };
    const choice = chooseScratches(behaviors.stores, chosen, context);
    const now: ScratchesNow = {
      ...choice,
      others: choice.store ? otherScratches(behaviors.stores, context, choice.place) : [],
    };
    last.current = now;
    return now;
    // `methods`: the companion's welcome came (or changed) without a new state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [behaviors.stores, backend, chosen, status.state, status.connecting, status.held, methods]);
};

/** The store that holds a scratch, in order; null when none does (or none could be asked). */
export const findScratch = async (
  stores: readonly { place: ScratchPlace | null; store: ScratchStore }[],
  id: string,
): Promise<{ place: ScratchPlace | null; store: ScratchStore } | null> => {
  for (const candidate of stores) {
    const text = await candidate.store.read(id).catch(() => null);
    if (text !== null) return candidate;
  }
  return null;
};
