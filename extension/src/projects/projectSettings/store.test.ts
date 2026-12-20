/** Seam `ProjectSettingsStore` (./store.ts): one suite for the extension's storage and the page's memory (./contract.ts). */
import { projectSettingsContract } from './contract';
import { PROJECT_DEFAULTS_KEY, PROJECT_SETTINGS_PREFIX } from './settings';
import { memoryProjectSettings, storedProjectSettings } from './store';
import { fakeStorage } from '../../test/fakes';
import { PROJECT_TAB_GROUP_FOLD_KEY, PROJECT_TAB_GROUP_KEEP_KEY } from '../projectTabGroup/settings';
import { describe, expect, it } from 'vitest';

/** One queue for every page over the same place: what the Web Lock is between pages. */
const sharedLock = (): (<T>(lock: string, work: () => Promise<T>) => Promise<T>) => {
  const queues = new Map<string, Promise<unknown>>();
  return <T>(lock: string, work: () => Promise<T>): Promise<T> => {
    const next = (queues.get(lock) ?? Promise.resolve()).then(work, work);
    queues.set(
      lock,
      next.catch(() => undefined),
    );
    return next;
  };
};

const storedHarness = () => {
  const storage = fakeStorage();
  const area = { ...storage.area, getKeys: () => Promise.resolve([...storage.rows.keys()]) };
  const serially = sharedLock();
  const page = () => storedProjectSettings(() => ({ area, onChanged: storage.onChanged, serially }));
  return { storage, area, page };
};

projectSettingsContract('chrome.storage.local', () => {
  const { storage, page } = storedHarness();
  return {
    store: page(),
    other: page,
    switches: async change => {
      if (change.group !== undefined) await storage.area.set({ [PROJECT_TAB_GROUP_KEEP_KEY]: change.group });
      if (change.fold !== undefined) await storage.area.set({ [PROJECT_TAB_GROUP_FOLD_KEY]: change.fold });
    },
    raw: async (project, value) => storage.area.set({ [PROJECT_SETTINGS_PREFIX + project]: value }),
    rawOf: project => storage.rows.get(PROJECT_SETTINGS_PREFIX + project),
  };
});

projectSettingsContract('the page’s memory', () => {
  const store = memoryProjectSettings();
  return {
    store,
    other: () => store,
    switches: change => {
      store.switches(change);
      return Promise.resolve();
    },
  };
});

describe('the stored settings', () => {
  it('the section’s record is `projects.defaults`; the tab-group switches are read from their own keys only', async () => {
    const { storage, page } = storedHarness();
    const store = page();
    await storage.area.set({
      [PROJECT_TAB_GROUP_KEEP_KEY]: true,
      [PROJECT_DEFAULTS_KEY]: { version: 1, group: false },
    });
    expect(await store.defaults()).toEqual({ group: true, fold: false });
    await store.setDefaults({ linkPlace: 'end' });
    expect(storage.rows.get(PROJECT_DEFAULTS_KEY)).toEqual({ version: 1, linkPlace: 'end' });
    expect(storage.rows.get(PROJECT_TAB_GROUP_KEEP_KEY)).toBe(true);
  });

  it('a failed write answers storage when Chrome says its quota is full, and failed otherwise; it says one phrase', async () => {
    const { storage } = storedHarness();
    const said: string[] = [];
    let error = new Error('QUOTA_BYTES quota exceeded');
    const area = {
      ...storage.area,
      set: () => Promise.reject(error),
    } as unknown as typeof storage.area;
    const store = storedProjectSettings(() => ({ area, warn: what => said.push(what) }));
    expect(await store.set('e_k3m9qa2x7d', { group: 'on' })).toEqual({ ok: false, reason: 'storage' });
    error = new Error('something else');
    expect(await store.setDefaults({ askAt: 5 })).toEqual({ ok: false, reason: 'failed' });
    expect(said).toEqual(['save project settings', 'save project settings']);
  });

  it('without storage nothing is said and every write fails', async () => {
    const store = storedProjectSettings(() => null);
    expect(await store.get('e_k3m9qa2x7d')).toBeNull();
    expect(await store.defaults()).toEqual({ group: false, fold: false });
    expect(await store.set('e_k3m9qa2x7d', { group: 'on' })).toEqual({ ok: false, reason: 'failed' });
    expect(await store.anyWants('group', 'on')).toBe(false);
  });
});
