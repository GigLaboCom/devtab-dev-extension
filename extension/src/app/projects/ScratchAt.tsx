/**
 * The scratch an address names (`#/projects/scratches/<id>`, D34, D59), opened from the copy in this browser: by its id,
 * or by the id of a provider it is linked to (./useScratches.ts, `findScratch`). One not here yet — the companion's
 * shortcut made it on disk a moment ago and opened this tab — is waited for while a provider turned on is still being
 * reached or synced, and a pass is asked for once; only then does the page say it no longer exists.
 */
import { ScratchView } from './ScratchView';
import { findScratch } from './useScratches';
import { useEffect, useRef, useState } from 'react';
import type { ScratchViewProps } from './ScratchView';
import type { ScratchesNow } from './useScratches';
import type { ReactElement } from 'react';

export type ScratchAtProps = Omit<ScratchViewProps, 'store' | 'synced' | 'id'> & {
  id: string;
  scratches: ScratchesNow;
};

export const ScratchAt = ({ scratches, id, ...view }: ScratchAtProps): ReactElement | null => {
  const [found, setFound] = useState<{ asked: string; id: string } | null>(null);
  const { store, on, sync, status } = scratches;
  const asked = useRef(new Set<string>());
  // Still to hear from: a provider turned on that is being reached or synced.
  const waiting =
    on === null ||
    status.providers.some(p => p.state === 'syncing' || (p.state === 'waiting' && p.unavailable === 'connecting'));
  const [changes, setChanges] = useState(0);
  useEffect(() => store.subscribe?.(() => setChanges(n => n + 1)), [store]);
  useEffect(() => {
    if (found?.asked === id) return;
    let live = true;
    void findScratch(store, id).then(async hit => {
      if (!live) return;
      if (hit) return setFound({ asked: id, id: hit });
      if (waiting) return;
      if (sync && on?.length && !asked.current.has(id)) {
        asked.current.add(id);
        await sync.run();
        if (live) setChanges(n => n + 1);
        return;
      }
      setFound({ asked: id, id });
    });
    return () => {
      live = false;
    };
  }, [id, store, sync, on, waiting, changes, found]);
  if (!found || found.asked !== id) return <div className="kit-projects-workspace" aria-busy="true" />;
  return <ScratchView key={found.id} {...view} id={found.id} store={store} synced={!!on?.length} />;
};
