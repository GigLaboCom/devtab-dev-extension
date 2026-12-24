/**
 * The restart into a new version the companion told of (`companion.restarting`), followed until it is over: the page
 * then says «Updating the companion to X…» instead of its reconnecting text, and at the end «Companion updated to X» —
 * or that it was not. The new version answering ends it; the version before answering does not by itself
 * (../../projects/companionUpdate.ts, `restartEnded`): the page reads what the companion took back, then and at every
 * `update.changed`, and after `RESTART_LIMIT_MS` takes the version that answers for the end. With nobody answering by
 * then the bar goes back to its own words; the new version answering later still says that it was updated. Shared by
 * the Projects section's connection bar and Settings → Projects & Companion; each listens on its own connection.
 */
import { companionAnswers } from '@src/projects/backend';
import { RESTART_LIMIT_MS, restartEnded, restartingTo, updateStatusOf } from '@src/projects/companionUpdate';
import { useEffect, useRef, useState } from 'react';
import type { ConnectionStatus } from '@src/projects/backend';
import type { FollowedRestart, Restart, UpdateStatus, UpdateTakenBack } from '@src/projects/companionUpdate';

/** Listens to the companion's events; returns the undo. */
export type ListenToCompanion = (onEvent: (event: { name: string; data?: unknown }) => void) => () => void;
/** Reads `update.status` of the companion that answers now; null when it has none. */
export type ReadCompanionUpdate = () => Promise<UpdateStatus | null>;

/** The states in which the companion answered. */
const answered = (state: ConnectionStatus['state']): boolean => companionAnswers(state) || state === 'paused';
const answeredBy = (status: ConnectionStatus): string | null =>
  !status.connecting && answered(status.state) && status.companion ? status.companion : null;

interface Following extends FollowedRestart {
  /** The companion was seen gone since the event. */
  lost: boolean;
  late: boolean;
  /** Said to have failed: only the new version answering changes that. */
  failed: boolean;
}

export const useCompanionRestart = (
  listen: ListenToCompanion,
  read: ReadCompanionUpdate,
  status: ConnectionStatus,
): Restart | null => {
  const [restart, setRestart] = useState<Restart | null>(null);
  const following = useRef<Following | null>(null);
  const latest = useRef(status);
  const reading = useRef(read);
  // The timer, the events and the answers all ask the same: is it over, as far as is known now.
  const look = useRef((takenBack?: readonly UpdateTakenBack[]): void => {
    const f = following.current;
    const running = answeredBy(latest.current);
    if (!f || running === null) return;
    // Still the companion that told of the restart, before it went.
    if (!f.lost && !f.late && running === f.before) return;
    const end = restartEnded(f, running, takenBack, f.late);
    if (end?.phase === 'updated') {
      following.current = null;
      setRestart(end);
    } else if (end && !f.failed) {
      f.failed = true;
      setRestart(end);
    } else if (!end && !takenBack)
      void reading
        .current()
        .then(update => following.current === f && update && look.current(update.takenBack))
        .catch(() => undefined);
  });
  useEffect(() => {
    reading.current = read;
  }, [read]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const undo = listen(event => {
      if (event.name === 'update.changed') {
        const update = updateStatusOf(event.data);
        if (update) look.current(update.takenBack);
        return;
      }
      const to = restartingTo(event);
      if (!to) return;
      const f: Following = {
        to,
        before: latest.current.companion,
        at: Date.now(),
        lost: false,
        late: false,
        failed: false,
      };
      following.current = f;
      setRestart({ phase: 'updating', to });
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (following.current !== f) return;
        f.late = true;
        if (answeredBy(latest.current) === null) setRestart(now => (now?.phase === 'updating' ? null : now));
        else look.current();
      }, RESTART_LIMIT_MS);
    });
    return () => {
      clearTimeout(timer);
      undo();
    };
  }, [listen]);
  useEffect(() => {
    latest.current = status;
    if (following.current && answeredBy(status) === null) following.current.lost = true;
    look.current();
  }, [status]);
  return restart;
};
