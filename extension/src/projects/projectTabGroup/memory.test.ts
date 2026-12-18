/**
 * Seam `ProjectTabGroupMemory` (./memory.ts): the record as it is read, its limits, and the reader's side (the start
 * page in a group). One suite over the session area's implementation and the page's memory.
 */
import {
  memoryProjectTabGroupMemory,
  PROJECT_TAB_GROUP_MEMORY_KEY,
  PROJECT_TAB_GROUP_MEMORY_MAX,
  PROJECT_TAB_GROUP_WINDOWS_MAX,
  projectTabGroupMemoryOf,
  projectTabGroupOwner,
  storedProjectTabGroupMemory,
} from './memory';
import { describe, expect, it } from 'vitest';
import type { ProjectTabGroupMemory, ProjectTabGroupState } from './memory';

const P = 'p_abcdefgh23';
const Q = 'p_hostile001';

type Listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => void;

const sessionArea = (start: Record<string, unknown> = {}) => {
  const kept: Record<string, unknown> = { ...start };
  const listeners = new Set<Listener>();
  let sets = 0;
  const session = {
    get: async (key: string) => (key in kept ? { [key]: kept[key] } : {}),
    set: async (items: Record<string, unknown>) => {
      sets += 1;
      const copy = JSON.parse(JSON.stringify(items)) as Record<string, unknown>;
      const changes = Object.fromEntries(Object.entries(copy).map(([k, v]) => [k, { newValue: v }]));
      Object.assign(kept, copy);
      for (const listener of listeners) listener(changes, 'session');
    },
  } as unknown as Pick<chrome.storage.StorageArea, 'get' | 'set'>;
  const events = {
    addListener: (l: Listener) => void listeners.add(l),
    removeListener: (l: Listener) => void listeners.delete(l),
  } as unknown as Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;
  return {
    kept,
    sets: () => sets,
    memory: () =>
      storedProjectTabGroupMemory(
        () => session,
        () => events,
      ),
  };
};

const state = (groups: ProjectTabGroupState['groups'], forward: ProjectTabGroupState['forward'] = {}) =>
  ({ version: 1, groups, forward }) as const;

const suite = (name: string, make: (start?: unknown) => { memory: ProjectTabGroupMemory; writes(): number }) =>
  describe(`ProjectTabGroupMemory contract: ${name}`, () => {
    it('the record has its version; another version or shape is an empty memory; a bad group is dropped whole', async () => {
      expect(await make().memory.read()).toEqual(state({}));
      expect(
        await make({
          version: 2,
          groups: { 1: { project: P, how: 'made', title: 'a', colour: 'blue' } },
        }).memory.read(),
      ).toEqual(state({}));
      expect(await make('nonsense').memory.read()).toEqual(state({}));
      const read = await make({
        version: 1,
        groups: {
          1: { project: P, how: 'made', title: 'repo', colour: 'blue', extra: 'not read' },
          2: { project: Q, how: 'anchor', title: null, colour: null },
          3: { project: P, how: 'made', title: 'repo', colour: 'teal' },
          4: { project: 'nobody', how: 'made', title: 'x', colour: 'blue' },
          5: { project: P, how: 'found', title: 'x', colour: 'blue' },
          6: { project: P, how: 'guess', title: 7, colour: 'blue' },
          7: { project: P, how: 'guess', title: 'x'.repeat(1_001), colour: 'blue' },
          '-1': { project: P, how: 'made', title: 'x', colour: 'blue' },
        },
        forward: { 9: P, 10: 'nobody', x: P },
      }).memory.read();
      expect(read).toEqual(
        state(
          {
            1: { project: P, how: 'made', title: 'repo', colour: 'blue' },
            2: { project: Q, how: 'anchor', title: null, colour: null },
          },
          { 9: P },
        ),
      );
    });

    it('at most 200 groups and 50 windows; the oldest go first', async () => {
      const { memory } = make();
      const groups = Object.fromEntries(
        Array.from({ length: PROJECT_TAB_GROUP_MEMORY_MAX + 5 }, (_, i) => [
          String(1_000 + i),
          { project: P, how: 'made', title: 'repo', colour: 'blue' } as const,
        ]),
      );
      const forward = Object.fromEntries(
        Array.from({ length: PROJECT_TAB_GROUP_WINDOWS_MAX + 3 }, (_, i) => [String(10 + i), P]),
      );
      await memory.write(state(groups, forward));
      const read = await memory.read();
      expect(Object.keys(read.groups)).toHaveLength(PROJECT_TAB_GROUP_MEMORY_MAX);
      expect(read.groups['1000']).toBeUndefined();
      expect(read.groups['1004']).toBeUndefined();
      expect(read.groups['1005']).toBeDefined();
      expect(Object.keys(read.forward)).toHaveLength(PROJECT_TAB_GROUP_WINDOWS_MAX);
      expect(read.forward['12']).toBeUndefined();
      expect(read.forward['13']).toBe(P);
    });

    it('the start page reads the owner of a group; it never writes', async () => {
      const kept = { version: 1, groups: { 5: { project: P, how: 'anchor', title: 'repo', colour: 'blue', odd: 1 } } };
      const { memory, writes } = make(kept);
      const read = await memory.read();
      expect(projectTabGroupOwner(read, 5)).toBe(P);
      expect(projectTabGroupOwner(read, 6)).toBeNull();
      expect(projectTabGroupOwner(read, -1)).toBeNull();
      // Reading a record with a field it does not know leaves it as it is: the next write of the worker replaces it.
      await memory.read();
      expect(writes()).toBe(0);
      const heard: ProjectTabGroupState[] = [];
      memory.watch(next => heard.push(next));
      await memory.write(state({ 6: { project: Q, how: 'made', title: '', colour: 'grey' } }));
      expect(heard.map(s => projectTabGroupOwner(s, 6))).toEqual([Q]);
    });
  });

suite('chrome.storage.session', start => {
  const area = sessionArea(start === undefined ? {} : { [PROJECT_TAB_GROUP_MEMORY_KEY]: start });
  return { memory: area.memory(), writes: area.sets };
});

suite('the page’s memory', start => {
  const memory = memoryProjectTabGroupMemory(start);
  return { memory, writes: () => memory.writes };
});

describe('the record', () => {
  it('reads a stored record through JSON the same way', () => {
    const raw = {
      version: 1,
      groups: { 12: { project: P, how: 'guess', title: 'repo', colour: 'blue' } },
      forward: {},
    };
    expect(projectTabGroupMemoryOf(JSON.parse(JSON.stringify(raw)))).toEqual(raw);
  });

  it('memory reads adopted: a group taken on the page «New project» is kept as such', () => {
    const raw = {
      version: 1,
      groups: { 12: { project: 'e_k3m9qa2x7d', how: 'adopted', title: 'Research', colour: 'green' } },
      forward: {},
    };
    expect(projectTabGroupMemoryOf(raw)).toEqual(raw);
    // A word it does not know is still dropped.
    expect(projectTabGroupMemoryOf({ ...raw, groups: { 12: { ...raw.groups[12], how: 'taken' } } }).groups).toEqual({});
  });

  it('an e_ id is a project’s id here too', () => {
    const raw = {
      version: 1,
      groups: { 12: { project: 'e_k3m9qa2x7d', how: 'made', title: 'Docs', colour: 'cyan' } },
      forward: { 3: 'e_k3m9qa2x7d' },
    };
    expect(projectTabGroupMemoryOf(raw)).toEqual(raw);
    // Of another shape: dropped, as before.
    expect(
      projectTabGroupMemoryOf({ ...raw, groups: { 12: { ...raw.groups[12], project: 'x_k3m9qa2x7d' } }, forward: {} }),
    ).toEqual({ version: 1, groups: {}, forward: {} });
  });
});
