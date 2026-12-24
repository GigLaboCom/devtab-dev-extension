/**
 * Whether the companion is within reach (./companionReach.ts, projects-offline-hide): the record as stored and read,
 * the rule over the connection's states — nothing known during the first attempt, lost once settled without the
 * companion or `reconnecting` past the pause, a handshake later on keeping what was decided —, and which projects the
 * menu and the list leave out by it.
 */
import {
  COMPANION_REACH_GRACE_MS,
  LOST,
  companionHides,
  companionReachOf,
  companionReachStored,
  companionReachTracker,
  fullListNow,
  standInFoldersOf,
  standInFoldersStored,
} from './companionReach';
import { describe, expect, it } from 'vitest';
import type { ConnectionState } from './backend';
import type { Timers } from './companion/timers';

const manualTimers = () => {
  const pending = new Map<number, { run: () => void; ms: number }>();
  let next = 1;
  const timers: Timers = {
    set: (run, ms) => (pending.set(next, { run, ms }), next++),
    clear: handle => void pending.delete(handle as number),
  };
  return {
    timers,
    pending: () => [...pending.values()].map(p => p.ms),
    fireAll: () => {
      const runs = [...pending.values()];
      pending.clear();
      for (const { run } of runs) run();
    },
  };
};

const at = (state: ConnectionState, connecting = false) => ({ state, connecting });

describe('the record of whether the companion is within reach', () => {
  it('is read back as written; another version or shape is none; folders only while connected', () => {
    const connected = { connected: true, folders: ['p_abcdefgh23'] };
    expect(companionReachOf(companionReachStored(connected))).toEqual(connected);
    expect(companionReachOf(companionReachStored({ connected: true, folders: null }))).toEqual({
      connected: true,
      folders: null,
    });
    expect(companionReachStored({ connected: false, folders: ['p_abcdefgh23'] })).toEqual({
      version: 1,
      connected: false,
      folders: null,
    });
    expect(companionReachOf({ version: 1, connected: false, folders: ['x'] })).toEqual(LOST);
    for (const raw of [
      undefined,
      null,
      'yes',
      { version: 2, connected: true, folders: null },
      { version: 1, connected: 'yes', folders: null },
      { version: 1, connected: true, folders: [1] },
      { version: 1, connected: true },
    ])
      expect(companionReachOf(raw)).toBeNull();
  });

  it('the stand-in’s folders: read back as written, anything else none', () => {
    expect(standInFoldersOf(standInFoldersStored(['p_demo0ledgr']))).toEqual(['p_demo0ledgr']);
    for (const raw of [undefined, { version: 2, folders: [] }, { version: 1, folders: [3] }, []])
      expect(standInFoldersOf(raw)).toEqual([]);
  });
});

describe('the rule over the connection’s states', () => {
  it('nothing known during the first attempt; settled without the companion — lost; connected — connected', () => {
    const clock = manualTimers();
    const heard: boolean[] = [];
    const tracker = companionReachTracker({ timers: clock.timers, onChange: c => heard.push(c) });
    tracker.feed(at('no-permission', true));
    expect(tracker.now()).toBeNull();
    for (const state of ['no-permission', 'not-installed', 'not-running', 'version-mismatch'] as const) {
      tracker.feed(at(state));
      expect(tracker.now()).toBe(false);
    }
    for (const state of ['ready', 'ready-empty', 'not-initialised', 'paused'] as const) {
      tracker.feed(at(state));
      expect(tracker.now()).toBe(true);
    }
    // A handshake later on: what was decided stays.
    tracker.feed(at('not-running', true));
    expect(tracker.now()).toBe(true);
    expect(heard).toEqual([false, true]);
    expect(clock.pending()).toEqual([]);
  });

  it('reconnecting: connected still until the pause is over, then lost; back in time — no change at all', () => {
    const clock = manualTimers();
    const heard: boolean[] = [];
    const tracker = companionReachTracker({ timers: clock.timers, onChange: c => heard.push(c) });
    tracker.feed(at('ready'));
    tracker.feed(at('reconnecting'));
    tracker.feed(at('reconnecting', true));
    expect(clock.pending()).toEqual([COMPANION_REACH_GRACE_MS]);
    expect(tracker.now()).toBe(true);
    tracker.feed(at('ready'));
    expect(clock.pending()).toEqual([]);
    expect(heard).toEqual([true]);

    tracker.feed(at('reconnecting'));
    clock.fireAll();
    expect(tracker.now()).toBe(false);
    expect(heard).toEqual([true, false]);
    tracker.feed(at('ready'));
    expect(heard).toEqual([true, false, true]);
  });

  it('reconnecting first (a page opened meanwhile): lost after the pause; the worker’s word seeds it before', () => {
    const clock = manualTimers();
    const tracker = companionReachTracker({ timers: clock.timers, graceMs: 50 });
    tracker.feed(at('reconnecting'));
    expect(tracker.now()).toBeNull();
    tracker.seed(false);
    expect(tracker.now()).toBe(false);
    expect(clock.pending()).toEqual([50]);

    // Once a settled state was heard, a word read later changes nothing.
    const other = companionReachTracker({ timers: clock.timers });
    other.feed(at('ready'));
    other.seed(false);
    expect(other.now()).toBe(true);
    other.dispose();
    tracker.dispose();
    expect(clock.pending()).toEqual([]);
  });

  it('the companion asks which browser profile this is, or cannot tell: within reach, and nothing is hidden by its list', () => {
    for (const state of ['profile-choice', 'profile-unavailable'] as const) {
      const tracker = companionReachTracker({ timers: manualTimers().timers });
      tracker.feed(at(state));
      expect(tracker.now()).toBe(true);
      expect(fullListNow({ state, connecting: false })).toBe(false);
      expect(
        companionHides({ folders: ['p_abcdefgh23'], own: false }, { connected: true, folders: null }, () => false),
      ).toBe(false);
    }
  });

  it('the whole list: connected and settled, not held, ready or ready-empty', () => {
    expect(fullListNow({ state: 'ready', connecting: false })).toBe(true);
    expect(fullListNow({ state: 'ready-empty', connecting: false })).toBe(true);
    expect(fullListNow({ state: 'ready', connecting: true })).toBe(false);
    expect(fullListNow({ state: 'ready', connecting: false, held: true })).toBe(false);
    for (const state of ['not-initialised', 'reconnecting', 'paused', 'not-running'] as const)
      expect(fullListNow({ state, connecting: false })).toBe(false);
  });
});

describe('which projects are left out', () => {
  const demo = (folder: string) => folder.startsWith('p_demo');
  const only = { folders: ['p_abcdefgh23'], own: false };

  it('lost: one with nothing but the companion’s folders and nothing of its own', () => {
    expect(companionHides(only, LOST, demo)).toBe(true);
    expect(companionHides({ folders: ['p_abcdefgh23', 'p_other00001'], own: false }, LOST, demo)).toBe(true);
    // Something of its own, no folder, a stand-in's folder among its folders: stays.
    expect(companionHides({ ...only, own: true }, LOST, demo)).toBe(false);
    expect(companionHides({ folders: [], own: false }, LOST, demo)).toBe(false);
    expect(companionHides({ folders: ['p_demo0ledgr'], own: false }, LOST, demo)).toBe(false);
    expect(companionHides({ folders: ['p_abcdefgh23', 'p_demo0ledgr'], own: false }, LOST, demo)).toBe(false);
  });

  it('connected: only one whose folders the whole list names none of; no whole list, not known — none', () => {
    const listed = { connected: true, folders: ['p_other00001'] };
    expect(companionHides(only, listed, demo)).toBe(true);
    expect(companionHides({ folders: ['p_abcdefgh23', 'p_other00001'], own: false }, listed, demo)).toBe(false);
    expect(companionHides({ ...only, own: true }, listed, demo)).toBe(false);
    expect(companionHides(only, { connected: true, folders: null }, demo)).toBe(false);
    expect(companionHides(only, null, demo)).toBe(false);
  });
});
