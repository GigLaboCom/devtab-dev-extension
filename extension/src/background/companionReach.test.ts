/**
 * The worker's word on whether the companion is within reach (./companionReach.ts, projects-offline-hide), over a
 * connection played here and the session area in memory: nothing written before a settled state; lost when settled
 * without the companion and after `reconnecting` past the pause; connected with the folders of the whole list, read
 * again at each settled state; a list that comes after a newer word is dropped; `written` waits for the list.
 */
import { startCompanionReach } from './companionReach';
import { COMPANION_REACH_KEY } from '@src/projects/companionReach';
import { describe, expect, it } from 'vitest';
import type { ConnectionStatus } from '@src/projects/backend';
import type { CompanionClient } from '@src/projects/companion/client';
import type { Timers } from '@src/projects/companion/timers';

const manualTimers = () => {
  const pending = new Map<number, () => void>();
  let next = 1;
  const timers: Timers = {
    set: run => (pending.set(next, run), next++),
    clear: handle => void pending.delete(handle as number),
  };
  return {
    timers,
    fireAll: () => {
      const runs = [...pending.values()];
      pending.clear();
      for (const run of runs) run();
    },
  };
};

const settle = async (): Promise<void> => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

const played = (first: ConnectionStatus) => {
  let status = first;
  const listeners = new Set<(s: ConnectionStatus) => void>();
  let lists: Array<(value: unknown) => void> = [];
  const client = {
    call: (method: string) => {
      if (method !== 'projects.list') return Promise.reject(new Error('not played'));
      return new Promise(resolve => lists.push(resolve));
    },
  } as unknown as CompanionClient;
  const writes: unknown[] = [];
  const session = {
    set: (items: Record<string, unknown>) => {
      writes.push(items[COMPANION_REACH_KEY]);
      return Promise.resolve();
    },
  };
  return {
    connection: {
      status: () => status,
      onStatus: (listener: (s: ConnectionStatus) => void) => {
        listeners.add(listener);
        return () => void listeners.delete(listener);
      },
      client: () => Promise.resolve(client),
    },
    session,
    writes,
    go(next: ConnectionStatus) {
      status = next;
      for (const listener of [...listeners]) listener(next);
    },
    /** Answers the lists asked so far with these folders. */
    list(ids: string[]) {
      const now = lists;
      lists = [];
      for (const resolve of now) resolve(ids.map(id => ({ id, name: id })));
    },
    asked: () => lists.length,
  };
};

const lost = { version: 1, connected: false, folders: null };
const connected = (folders: string[] | null) => ({ version: 1, connected: true, folders });

describe('the worker’s word on the companion', () => {
  it('nothing during the first attempt; lost once settled without the companion', async () => {
    const p = played({ state: 'no-permission', connecting: true });
    const writer = startCompanionReach({ connection: p.connection, session: p.session });
    await settle();
    expect(p.writes).toEqual([]);
    expect(writer.now()).toBeNull();
    p.go({ state: 'no-permission', connecting: false });
    await writer.written();
    expect(p.writes).toEqual([lost]);
    // The same word again: not written again.
    p.go({ state: 'not-installed', connecting: false });
    await writer.written();
    expect(p.writes).toEqual([lost]);
  });

  it('connected: the word first, then the folders of the whole list, read again at each settled state', async () => {
    const p = played({ state: 'ready', connecting: false });
    const writer = startCompanionReach({ connection: p.connection, session: p.session });
    await settle();
    expect(p.writes).toEqual([connected(null)]);
    p.list(['p_abcdefgh23', 'p_hostile001']);
    await writer.written();
    expect(p.writes.at(-1)).toEqual(connected(['p_abcdefgh23', 'p_hostile001']));
    // `projects.changed`: the connection settles again after its own reading — the list read again.
    p.go({ state: 'ready-empty', connecting: false });
    await settle();
    p.list([]);
    await writer.written();
    expect(p.writes.at(-1)).toEqual(connected([]));
    // Not before its first project: connected, no whole list.
    p.go({ state: 'not-initialised', connecting: false });
    await writer.written();
    expect(p.writes.at(-1)).toEqual(connected(null));
  });

  it('reconnecting past the pause: lost; a list that comes after a newer word is dropped', async () => {
    const clock = manualTimers();
    const p = played({ state: 'ready', connecting: false });
    const writer = startCompanionReach({ connection: p.connection, session: p.session, timers: clock.timers });
    await settle();
    expect(p.asked()).toBe(1);
    p.go({ state: 'reconnecting', connecting: false });
    await settle();
    expect(writer.now()).toEqual({ connected: true, folders: null });
    clock.fireAll();
    await settle();
    expect(p.writes.at(-1)).toEqual(lost);
    p.list(['p_abcdefgh23']);
    await writer.written();
    expect(p.writes.at(-1)).toEqual(lost);
    expect(writer.now()).toEqual({ connected: false, folders: null });
  });

  it('`written` waits for the list being read; without a session area nothing is written', async () => {
    const p = played({ state: 'ready', connecting: false });
    const writer = startCompanionReach({ connection: p.connection, session: p.session });
    let done = false;
    void writer.written().then(() => (done = true));
    await settle();
    expect(done).toBe(false);
    p.list(['p_abcdefgh23']);
    await settle();
    expect(done).toBe(true);
    writer.dispose();

    const quiet = played({ state: 'not-running', connecting: false });
    const silent = startCompanionReach({ connection: quiet.connection });
    await silent.written();
    expect(silent.now()).toEqual({ connected: false, folders: null });
    expect(quiet.writes).toEqual([]);
  });
});
