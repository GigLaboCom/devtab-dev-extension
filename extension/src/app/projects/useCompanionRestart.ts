/**
 * The restart into a new version the companion told of (`companion.restarting`), followed until it answers again: the
 * page then says «Updating the companion to X…» instead of its reconnecting text, and after the next `welcome`
 * «Companion updated to X» — or, when another version answers, that the new one was taken back. Shared by the Projects
 * section's connection bar and Settings → Projects & Companion; each listens on its own connection.
 */
import { restartEnded, restartingTo } from '@src/projects/companionUpdate';
import { useEffect, useRef, useState } from 'react';
import type { ConnectionStatus } from '@src/projects/backend';
import type { Restart } from '@src/projects/companionUpdate';

/** Listens to the companion's events; returns the undo. */
export type ListenToCompanion = (onEvent: (event: { name: string; data?: unknown }) => void) => () => void;

/** The states in which the companion answered. */
const ANSWERED: ReadonlySet<ConnectionStatus['state']> = new Set(['ready', 'ready-empty', 'not-initialised', 'paused']);

export const useCompanionRestart = (listen: ListenToCompanion, status: ConnectionStatus): Restart | null => {
  const [restart, setRestart] = useState<Restart | null>(null);
  // Since the event: whether the companion was seen gone, and the version that answered when it came.
  const since = useRef<{ lost: boolean; before: string | undefined }>({ lost: false, before: undefined });
  useEffect(
    () =>
      listen(event => {
        const to = restartingTo(event);
        if (!to) return;
        since.current = { lost: false, before: undefined };
        setRestart({ phase: 'updating', to });
      }),
    [listen],
  );
  useEffect(() => {
    if (restart?.phase !== 'updating') return;
    const answered = !status.connecting && ANSWERED.has(status.state) && !!status.companion;
    if (!answered) {
      since.current.lost = true;
      return;
    }
    since.current.before ??= status.companion;
    // Still the companion that told of the restart, before it went: not over yet.
    if (!since.current.lost && status.companion === since.current.before) return;
    setRestart(restartEnded(restart.to, status.companion ?? ''));
  }, [restart, status]);
  return restart;
};
