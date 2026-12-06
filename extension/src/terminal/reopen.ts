/**
 * The terminals closed in this Chrome tab, for «Reopen closed terminal» (`terminal:reopen-closed`, after the prefix
 * `u`; as a browser reopens a closed tab): the tab's sessionStorage (`terminalClosed`), at most `CLOSED_STACK_MAX`
 * entries, the newest last — a closed pane is one session, a closed tab of the terminal its sessions. Only a closing
 * that kept the sessions writes here (`whenClosed: 'keep'`, which is Pro's); the page reopens the newest entry that
 * still has a session the companion keeps (./sessions.ts).
 */
import type { TerminalSession, TerminalState } from './backend/types';

/** How many closed terminals are remembered. */
export const CLOSED_STACK_MAX = 10;
/** sessionStorage key: the Chrome tab's own, gone with it. */
export const CLOSED_STACK_KEY = 'terminalClosed';

export interface ClosedEntry {
  sessions: string[];
  kind: 'pane' | 'tab';
  title: string;
}

export interface ClosedStack {
  push(entry: ClosedEntry): void;
  /** The newest entry, taken out; null when there is none. */
  pop(): ClosedEntry | null;
  entries(): ClosedEntry[];
}

const isEntry = (value: unknown): value is ClosedEntry => {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;
  return (
    Array.isArray(entry['sessions']) &&
    entry['sessions'].every(s => typeof s === 'string') &&
    (entry['kind'] === 'pane' || entry['kind'] === 'tab') &&
    typeof entry['title'] === 'string'
  );
};

export const closedStack = (storage: Pick<Storage, 'getItem' | 'setItem'>): ClosedStack => {
  const read = (): ClosedEntry[] => {
    try {
      const parsed: unknown = JSON.parse(storage.getItem(CLOSED_STACK_KEY) ?? '[]');
      return Array.isArray(parsed) ? parsed.filter(isEntry) : [];
    } catch {
      return [];
    }
  };
  const write = (entries: ClosedEntry[]): void => {
    try {
      storage.setItem(CLOSED_STACK_KEY, JSON.stringify(entries));
    } catch {
      // A full or refused storage: nothing more is remembered, nothing else breaks.
    }
  };
  return {
    push(entry) {
      if (entry.sessions.length === 0) return;
      write([...read(), entry].slice(-CLOSED_STACK_MAX));
    },
    pop() {
      const entries = read();
      const top = entries.pop() ?? null;
      if (top) write(entries);
      return top;
    },
    entries: read,
  };
};

/**
 * The sessions of an entry worth opening again, in its order: running, or exited with a code (the pane shows that it
 * exited while the terminal was closed). One the companion no longer has, or that was ended without a code (the
 * person or the companion ended it), is left out.
 */
export const reopenable = (entry: ClosedEntry, state: TerminalState): TerminalSession[] =>
  entry.sessions.flatMap(id => {
    const session = state.sessions.find(s => s.session === id);
    return session && (session.state === 'running' || typeof session.code === 'number') ? [session] : [];
  });
