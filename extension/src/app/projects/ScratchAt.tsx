/**
 * The scratch an address names (`#/projects/scratches/<id>`, D34, D59), opened from the copy in this browser: by its id,
 * or by the id of a provider it is linked to (./useScratches.ts, `findScratch`). One not here yet — the companion's
 * menu bar made it on disk a moment ago and sent this tab here — is asked of the providers at once (D63): a pass now,
 * after the one going on, not at the next period; again each time another provider turned on can be reached; and the
 * page says it no longer exists only once every provider turned on was reached and asked. Found later all the same (a
 * provider's event, another tab's pass), it opens.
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
  const [found, setFound] = useState<{ asked: string; id: string; hit: boolean } | null>(null);
  const { store, on, sync, status } = scratches;
  const asked = useRef(new Set<string>());
  // Still to hear from: a provider turned on that is being reached or synced.
  const waiting =
    on === null ||
    status.providers.some(p => p.state === 'syncing' || (p.state === 'waiting' && p.unavailable === 'connecting'));
  // The providers that can be reached now: a pass is asked for again when one more can.
  const reached = status.providers
    .filter(p => p.state !== 'waiting')
    .map(p => p.id)
    .join(',');
  const [changes, setChanges] = useState(0);
  useEffect(() => store.subscribe?.(() => setChanges(n => n + 1)), [store]);
  useEffect(() => {
    if (found?.asked === id && found.hit) return;
    let live = true;
    void findScratch(store, id).then(async hit => {
      if (!live) return;
      if (hit) return setFound({ asked: id, id: hit, hit: true });
      if (on === null) return;
      const key = `${id}|${reached}`;
      if (sync && on.length && !asked.current.has(key)) {
        asked.current.add(key);
        await sync.run();
        if (live) setChanges(n => n + 1);
        return;
      }
      if (waiting || found?.asked === id) return;
      setFound({ asked: id, id, hit: false });
    });
    return () => {
      live = false;
    };
  }, [id, store, sync, on, waiting, reached, changes, found]);
  if (!found || found.asked !== id) return <div className="kit-projects-workspace" aria-busy="true" />;
  // A scratch said to be gone that turns up is opened anew.
  return <ScratchView key={`${found.id}:${found.hit}`} {...view} id={found.id} store={store} synced={!!on?.length} />;
};
