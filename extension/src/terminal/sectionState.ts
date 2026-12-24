/**
 * What the Terminal section shows, from what the terminal page knows of the companion (seam `TerminalBackend`): the
 * connection's state, what the companion offers (`offer()`) and its terminal's state (`terminal.state`, then each
 * `terminal.changed`). In order: no companion connected (no permission, not installed, not running, another version)
 * — `no-companion`; one connected that waits for the browser's profile — `profile-choice`, `profile-unavailable`
 * (../projects/profiles.ts: until then the terminal refuses every call) —; a companion without the terminal —
 * `old-companion`; one that cannot tell the page is not sandboxed — `unsafe-peer`; then the position: `off`, `watch` or
 * `allow` (the last two are the workspace's). Before the first of these is known — `waiting` (the page's placeholder
 * stays).
 *
 * A change of the position on the way (the person's `devtab terminal …`, the menu bar, this page) changes the state
 * without a reload. A connection that is only trying again (reconnecting, a handshake under way) keeps what was shown,
 * so a short loss of the port does not flash the stand-in.
 */
import { awaitsProfile } from '../projects/backend';
import type { ConnectionStatus } from '../projects/backend';
import type { TerminalLastSeen } from '../shared/terminalProtocol';
import type { TerminalBackend, TerminalOffer, TerminalPosition, TerminalState } from './backend/types';

export type SectionState =
  | { kind: 'waiting' }
  | { kind: 'no-companion' }
  | { kind: 'profile-choice' }
  | { kind: 'profile-unavailable' }
  | { kind: 'old-companion' }
  | { kind: 'unsafe-peer' }
  | { kind: 'off' }
  /** `sessions`: the sessions running that this page may see (the companion's count). */
  | { kind: 'watch'; sessions: number }
  | { kind: 'allow'; sessions: number };

export type SectionKind = SectionState['kind'];

/** The states that show the module's workspace (and load the module). */
export const WORKSPACE_KINDS: ReadonlySet<SectionKind> = new Set(['watch', 'allow']);

/** What the companion's terminal said last: its `terminal.state`, or its last `terminal.changed`. */
export interface TerminalKnown {
  peerKnown: boolean;
  position: TerminalPosition;
  sessions: number;
}

/** The state shown for what is known now; `previous` is what is shown (kept while the connection only tries again). */
export const sectionStateOf = (
  status: ConnectionStatus | null,
  offer: TerminalOffer,
  terminal: TerminalKnown | null,
  previous: SectionState,
): SectionState => {
  if (status === null) return previous;
  const trying = status.connecting || status.state === 'reconnecting';
  if (!trying && awaitsProfile(status.state)) return { kind: status.state as 'profile-choice' | 'profile-unavailable' };
  if (offer === 'none') return trying && previous.kind !== 'no-companion' ? previous : { kind: 'no-companion' };
  if (offer === 'old-companion') return { kind: 'old-companion' };
  if (terminal === null) return previous;
  if (!terminal.peerKnown) return { kind: 'unsafe-peer' };
  if (terminal.position === 'off') return { kind: 'off' };
  return { kind: terminal.position, sessions: terminal.sessions };
};

/** What the page keeps of a state for the sidebar of every page (`terminalLastSeen`); null: nothing known yet. */
export const lastSeenOf = (state: SectionState, offer: TerminalOffer): TerminalLastSeen | null => {
  switch (state.kind) {
    case 'waiting':
      return null;
    case 'no-companion':
    case 'profile-choice':
    case 'profile-unavailable':
      return { position: null, offer: 'none' };
    case 'old-companion':
      return { position: null, offer: 'old-companion' };
    case 'unsafe-peer':
      return { position: null, offer };
    default:
      return { position: state.kind, offer: 'full' };
  }
};

export interface SectionFollower {
  current(): SectionState;
  /** Called after each change of `current()`; returns the undo. */
  subscribe(listener: (state: SectionState) => void): () => void;
  /** The companion's terminal state read again now (null when it cannot be read): what a question counts. */
  read(): Promise<TerminalState | null>;
  dispose(): void;
}

/**
 * Follows the companion's terminal through `backend` from now on; `start` (the connection's) is called once listening,
 * and the state it resolves with counts as one more change of the connection.
 */
export const followSection = (backend: TerminalBackend, start?: () => Promise<ConnectionStatus>): SectionFollower => {
  const listeners = new Set<(state: SectionState) => void>();
  let status: ConnectionStatus | null = null;
  let terminal: TerminalKnown | null = null;
  let state: SectionState = { kind: 'waiting' };
  // Only the latest read counts: an answer to an older one (a status or an event came meanwhile) is dropped.
  let reads = 0;
  let disposed = false;

  const update = (): void => {
    if (disposed) return;
    const next = sectionStateOf(status, backend.offer(), terminal, state);
    if (JSON.stringify(next) === JSON.stringify(state)) return;
    state = next;
    for (const listener of [...listeners]) listener(state);
  };

  const read = async (): Promise<TerminalState | null> => {
    const mine = ++reads;
    try {
      const answer = await backend.state();
      if (mine === reads)
        terminal = { peerKnown: answer.peerKnown, position: answer.position, sessions: answer.sessions.length };
      return answer;
    } catch {
      if (mine === reads) terminal = null;
      return null;
    } finally {
      if (mine === reads) update();
    }
  };

  const onStatus = (next: ConnectionStatus): void => {
    if (disposed) return;
    status = next;
    if (backend.offer() === 'full') void read();
    else {
      reads++;
      terminal = null;
    }
    update();
  };
  const undoStatus = backend.onConnection(onStatus);
  const undoChanged = backend.onChanged(change => {
    if (terminal === null) {
      void read();
      return;
    }
    reads++;
    terminal = { ...terminal, position: change.position, sessions: change.sessions };
    update();
  });

  start?.().then(onStatus, () => undefined);

  return {
    current: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read,
    dispose() {
      disposed = true;
      undoStatus();
      undoChanged();
      listeners.clear();
    },
  };
};
