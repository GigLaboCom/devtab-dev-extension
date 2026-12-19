/**
 * Whether a section's onboarding is shown now, and how it ended before. A section draws `<OnboardingFrame id …>` while
 * `shown`; the frame writes the outcome (./store.ts), and the record ends the showing here — in this page and in any
 * other page that showed the same onboarding.
 *
 *   const intro = useOnboarding('projects');
 *   useEffect(() => intro.start(), [intro.start]);            // the first visit: once, as the build's seam says
 *   {intro.shown && <OnboardingFrame id="projects" cards={…} />}
 *   <Button onClick={intro.replay}>{ONBOARDING_TEXT.replay}</Button>   // the section's help
 *
 * `start()` shows it only while it never ended (finished or skipped) and the seam `OnboardingAutoShow` says a first
 * visit shows it (src/onboarding: always in the builds people get); it waits for the record when called before it was
 * read. `replay()` shows it whatever the record says. A request from elsewhere (./requests.ts — Settings → About) shows
 * it when the section mounts, or at once while it is mounted.
 */
import { useOnboardingEnvironment } from './context';
import { onOnboardingRequest, takeOnboardingRequest } from './requests';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { OnboardingRecord } from './store';

export interface OnboardingState {
  /** Draw the frame now. */
  shown: boolean;
  /** The stored outcome was «finished». */
  finished: boolean;
  /** The stored outcome was «skipped». */
  skipped: boolean;
  /** The card it last ended on, 0-based (0 while it never ended). */
  step: number;
  /** Whether the record has been read (before, `finished` and `skipped` are false for want of knowing). */
  known: boolean;
  /** The first visit: shows it once, while it never ended, as the build's seam says. */
  start(): void;
  /** Shows it again, whatever the record says. */
  replay(): void;
}

export const useOnboarding = (id: string): OnboardingState => {
  const { store, autoShow } = useOnboardingEnvironment();
  // undefined: no record; null: not read yet.
  const [record, setRecord] = useState<OnboardingRecord | undefined | null>(null);
  const [shown, setShown] = useState(false);
  const wantsStart = useRef(false);
  const live = useRef(true);
  const last = useRef<number | null>(null);

  const decideStart = useCallback(
    (now: OnboardingRecord | undefined) => {
      if (now) return;
      void autoShow.firstVisit().then(show => {
        if (show && live.current) setShown(true);
      });
    },
    [autoShow],
  );

  useEffect(() => {
    live.current = true;
    void store.read().then(records => {
      if (!live.current) return;
      const now = records[id];
      last.current = now?.at ?? null;
      setRecord(now);
      if (wantsStart.current) {
        wantsStart.current = false;
        decideStart(now);
      }
    });
    const stop = store.subscribe(records => {
      const now = records[id];
      // Another onboarding's record changed: nothing for this one.
      if ((now?.at ?? null) === last.current) return;
      last.current = now?.at ?? null;
      setRecord(now);
      // It ended (here or on another page): the showing ends.
      if (now) setShown(false);
    });
    return () => {
      live.current = false;
      stop();
    };
  }, [store, id, decideStart]);

  // Asked for from elsewhere: before the section was here, or while it is.
  useEffect(() => {
    if (takeOnboardingRequest(id)) setShown(true);
    return onOnboardingRequest(asked => {
      if (asked === id && takeOnboardingRequest(id)) setShown(true);
    });
  }, [id]);

  const recordRef = useRef(record);
  recordRef.current = record;
  const start = useCallback(() => {
    if (recordRef.current === null) wantsStart.current = true;
    else decideStart(recordRef.current);
  }, [decideStart]);
  const replay = useCallback(() => setShown(true), []);

  return {
    shown,
    finished: record?.outcome === 'finished',
    skipped: record?.outcome === 'skipped',
    step: record?.step ?? 0,
    known: record !== null,
    start,
    replay,
  };
};
