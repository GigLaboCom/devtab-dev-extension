/**
 * The name of this browser profile, kept by the extension (seam `ProfileName`): what is stored and heard, what counts as
 * a name, and which of it and the companion's is in effect.
 */
import {
  PROFILE_NAME_CHARS,
  PROFILE_NAME_KEY,
  installHash,
  nameInEffect,
  offeredName,
  readGivenName,
  storedProfileName,
  typedName,
} from './profileName';
import { describe, expect, it } from 'vitest';
import type { GivenName } from './profileName';

const fakeStorage = (start: Record<string, unknown> = {}) => {
  const kept: Record<string, unknown> = { ...start };
  const listeners = new Set<(changes: Record<string, chrome.storage.StorageChange>, area: string) => void>();
  return {
    kept,
    listeners,
    area: {
      get: (key: string) => Promise.resolve(key in kept ? { [key]: kept[key] } : {}),
      set: (items: Record<string, unknown>) => {
        Object.assign(kept, items);
        for (const listener of listeners)
          listener(Object.fromEntries(Object.entries(items).map(([k, newValue]) => [k, { newValue }])), 'local');
        return Promise.resolve();
      },
      remove: (key: string) => {
        delete kept[key];
        for (const listener of listeners) listener({ [key]: {} }, 'local');
        return Promise.resolve();
      },
    } as unknown as chrome.storage.StorageArea,
    events: {
      addListener: (l: never) => void listeners.add(l),
      removeListener: (l: never) => void listeners.delete(l),
    } as unknown as chrome.storage.StorageChangedEvent,
  };
};

describe('the name of this browser profile', () => {
  it('none given, then given: kept with its time under the documented key, and told to who listens', async () => {
    const storage = fakeStorage();
    const store = storedProfileName(
      () => storage.area,
      () => storage.events,
    );
    expect(await store.get()).toBeNull();
    const heard: (GivenName | null)[] = [];
    const stop = store.subscribe(given => heard.push(given));
    await store.set({ name: 'Work', namedMs: 5 });
    expect(storage.kept).toEqual({ [PROFILE_NAME_KEY]: { name: 'Work', namedMs: 5 } });
    expect(await store.get()).toEqual({ name: 'Work', namedMs: 5 });
    expect(heard).toEqual([{ name: 'Work', namedMs: 5 }]);
    await store.clear();
    expect(storage.kept).toEqual({});
    expect(await store.get()).toBeNull();
    expect(heard).toEqual([{ name: 'Work', namedMs: 5 }, null]);
    stop();
    expect(storage.listeners.size).toBe(0);
  });

  it('a stored value that is no name by the companion’s rules counts as none', () => {
    expect(readGivenName({ name: 'Side projects', namedMs: 0 })).toEqual({ name: 'Side projects', namedMs: 0 });
    for (const value of [
      undefined,
      'Work',
      { name: 'Work' },
      { name: 'Work', namedMs: -1 },
      { name: '', namedMs: 1 },
      { name: ' Work', namedMs: 1 },
      { name: 'a/b', namedMs: 1 },
      { name: 'a\u202eb', namedMs: 1 },
      { name: 'x'.repeat(PROFILE_NAME_CHARS + 1), namedMs: 1 },
    ])
      expect(readGivenName(value)).toBeNull();
    expect(readGivenName({ name: 'я'.repeat(PROFILE_NAME_CHARS), namedMs: 1 })).not.toBeNull();
  });

  it('no storage, or one that fails: no name, no error to the reader', async () => {
    expect(await storedProfileName(() => null).get()).toBeNull();
    const failing = { get: () => Promise.reject(new Error('no')) } as unknown as chrome.storage.StorageArea;
    expect(await storedProfileName(() => failing).get()).toBeNull();
  });

  it('typed: without the spaces around it', () => {
    expect(typedName('  Work \n')).toBe('Work');
  });

  it('offered while there is none: the browser’s name, with characters of the installation’s number when another has it', async () => {
    // `printf 7c9e6679-7425-40de-944b-e07fc1f90ae7 | shasum -a 256`, as the companion takes it.
    const hash = await installHash('7c9e6679-7425-40de-944b-e07fc1f90ae7');
    expect(hash).toHaveLength(64);
    const [short, long] = ['6316', '6316e0'];
    expect(offeredName('firefox', hash, ['Chrome', 'Work'])).toBe('Firefox');
    expect(offeredName('firefox', hash, ['firefox'])).toBe(`Firefox-${short}`);
    expect(offeredName('firefox', hash, ['Firefox', `FIREFOX-${short}`])).toBe(`Firefox-${long}`);
    expect(offeredName(null, hash, ['Firefox'])).toBe(`DevTabDev-${short}`);
    expect(offeredName(null, hash, [`DevTabDev-${short}`])).toBe(`DevTabDev-${long}`);
  });

  it('the later of the two names is in effect; none given, the companion’s own', () => {
    const own = { id: 'b_aaaaaaaaab', name: 'DevTabDev-3f2a', named: false, namedMs: 0 };
    expect(nameInEffect(null, null)).toBeNull();
    expect(nameInEffect(null, own)).toBe('DevTabDev-3f2a');
    expect(nameInEffect({ name: 'Work', namedMs: 5 }, null)).toBe('Work');
    expect(nameInEffect({ name: 'Work', namedMs: 5 }, own)).toBe('Work');
    const named = { ...own, name: 'Office', named: true, namedMs: 7 };
    expect(nameInEffect({ name: 'Work', namedMs: 5 }, named)).toBe('Office');
    expect(nameInEffect({ name: 'Work', namedMs: 9 }, named)).toBe('Work');
  });
});
