/**
 * Seam `ProjectTabGroupSettings` (./settings.ts): one suite over every implementation — the extension's storage (an area
 * of chrome.storage.local's shape with its change event) and the page's memory.
 */
import {
  memoryProjectTabGroupSettings,
  PROJECT_TAB_GROUP_FOLD_KEY,
  PROJECT_TAB_GROUP_KEEP_KEY,
  storedProjectTabGroupSettings,
} from './settings';
import { describe, expect, it } from 'vitest';
import type { ProjectTabGroupSettings, ProjectTabGroupSettingsStore } from './settings';

type Listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => void;

/** chrome.storage.local and its change event, in memory: every page over it hears every write. */
const area = (start: Record<string, unknown> = {}) => {
  const kept: Record<string, unknown> = { ...start };
  const listeners = new Set<Listener>();
  const state = { failing: false };
  const local = {
    get: async (keys: string[]) => {
      if (state.failing) throw new Error('storage');
      return Object.fromEntries(keys.filter(k => k in kept).map(k => [k, kept[k]]));
    },
    set: async (items: Record<string, unknown>) => {
      if (state.failing) throw new Error('storage');
      const changes = Object.fromEntries(
        Object.entries(items).map(([k, v]) => [k, { newValue: v, oldValue: kept[k] }]),
      );
      Object.assign(kept, items);
      for (const listener of listeners) listener(changes, 'local');
    },
  } as unknown as Pick<chrome.storage.StorageArea, 'get' | 'set'>;
  const events = {
    addListener: (l: Listener) => void listeners.add(l),
    removeListener: (l: Listener) => void listeners.delete(l),
  } as unknown as Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;
  return {
    kept,
    state,
    page: () =>
      storedProjectTabGroupSettings(
        () => local,
        () => events,
      ),
  };
};

interface Harness {
  store: ProjectTabGroupSettingsStore;
  /** Another page over the same place. */
  other(): ProjectTabGroupSettingsStore;
  /** Starts with these raw values kept (stored implementations only). */
  raw?(values: Record<string, unknown>): ProjectTabGroupSettingsStore;
  failing?(): void;
}

const contract = (name: string, make: () => Harness): void => {
  describe(`ProjectTabGroupSettings contract: ${name}`, () => {
    it('off by default, both; kept under their own keys; a value of another type reads as the default', async () => {
      const { store, raw } = make();
      expect(await store.get()).toEqual({ keep: false, fold: false });
      await store.set({ keep: true });
      expect(await store.get()).toEqual({ keep: true, fold: false });
      await store.set({ fold: true, keep: 'yes' as unknown as boolean });
      expect(await store.get()).toEqual({ keep: true, fold: true });
      if (raw) {
        const odd = raw({ [PROJECT_TAB_GROUP_KEEP_KEY]: 'true', [PROJECT_TAB_GROUP_FOLD_KEY]: 1 });
        expect(await odd.get()).toEqual({ keep: false, fold: false });
      }
    });

    it('a change on any page reaches every subscriber; a failing storage keeps nothing and throws nothing', async () => {
      const { store, other, failing } = make();
      const heard: ProjectTabGroupSettings[] = [];
      const undo = other().subscribe(settings => heard.push(settings));
      await store.set({ keep: true });
      await Promise.resolve();
      expect(heard.at(-1)).toEqual({ keep: true, fold: false });
      undo();
      await store.set({ fold: true });
      await Promise.resolve();
      expect(heard).toHaveLength(1);
      if (failing) {
        failing();
        await expect(store.set({ keep: false })).resolves.toBeUndefined();
        await expect(store.get()).resolves.toEqual({ keep: false, fold: false });
      }
    });
  });
};

contract('chrome.storage.local', () => {
  const place = area();
  return {
    store: place.page(),
    other: () => place.page(),
    raw: values => area(values).page(),
    failing: () => void (place.state.failing = true),
  };
});

contract('the page’s memory', () => {
  const store = memoryProjectTabGroupSettings();
  return { store, other: () => store };
});

describe('the stored settings', () => {
  it('are two keys of chrome.storage.local, nothing else', async () => {
    const place = area();
    await place.page().set({ keep: true, fold: false });
    expect(place.kept).toEqual({ [PROJECT_TAB_GROUP_KEEP_KEY]: true, [PROJECT_TAB_GROUP_FOLD_KEY]: false });
  });

  it('without an area: the defaults, nothing kept, no listener', async () => {
    const store = storedProjectTabGroupSettings(() => null);
    await store.set({ keep: true });
    expect(await store.get()).toEqual({ keep: false, fold: false });
    expect(store.subscribe(() => undefined)).toBeTypeOf('function');
  });
});
