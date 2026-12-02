/**
 * The scratch an address names (`#/projects/scratches/<id>`, D34, D58), opened from the store that holds it: the one in
 * force first, then the other places that can be had now (./useScratches.ts, `findScratch`) — so a scratch the
 * companion's shortcut made on disk opens wherever the person keeps scratches. Nothing is shown while the page still
 * reaches the companion (no store in force yet): a scratch on disk is never said to be missing because the companion
 * had not answered. A scratch no store holds opens in the one in force, which says it no longer exists.
 */
import { ScratchView } from './ScratchView';
import { findScratch } from './useScratches';
import { useEffect, useState } from 'react';
import type { ScratchViewProps } from './ScratchView';
import type { ScratchesNow } from './useScratches';
import type { ScratchPlace, ScratchStore } from '@src/projects/scratch/store';
import type { ReactElement } from 'react';

export type ScratchAtProps = Omit<ScratchViewProps, 'store' | 'place'> & { scratches: ScratchesNow };

export const ScratchAt = ({ scratches, id, ...view }: ScratchAtProps): ReactElement | null => {
  const [found, setFound] = useState<{ id: string; place: ScratchPlace | null; store: ScratchStore } | null>(null);
  const { store, place, others } = scratches;
  useEffect(() => {
    if (!store) return;
    let live = true;
    const candidates = [{ place, store }, ...others];
    void findScratch(candidates, id).then(hit => live && setFound({ id, ...(hit ?? { place, store }) }));
    return () => {
      live = false;
    };
  }, [id, store, place, others]);
  if (!found || found.id !== id) return <div className="kit-projects-workspace" aria-busy="true" />;
  return <ScratchView key={`${found.store.id}:${id}`} {...view} id={id} store={found.store} place={found.place} />;
};
