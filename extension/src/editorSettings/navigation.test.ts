/**
 * The page's setting «Code navigation» (./navigation.ts, D64): By name by default, Off and By name kept under one key,
 * a value it does not know read as the default and never written, a change followed from another page; the third way
 * (language servers) is not offered.
 */
import {
  CODE_NAVIGATION,
  CODE_NAVIGATION_DEFAULT,
  CODE_NAVIGATION_KEY,
  memoryCodeNavigation,
  storedCodeNavigation,
} from './navigation';
import { fakeStorage } from '@src/test/fakes';
import { settle } from '@src/test/settle';
import { describe, expect, it } from 'vitest';

describe('the setting «Code navigation»', () => {
  it('offers Off and By name, in that order, and By name is the default; nothing more is offered yet', () => {
    expect(CODE_NAVIGATION).toEqual(['off', 'byName']);
    expect(CODE_NAVIGATION_DEFAULT).toBe('byName');
    expect(CODE_NAVIGATION).not.toContain('precise');
  });

  it('reads By name while nothing is stored, keeps a choice under its key, and reads it back', async () => {
    const { rows, area } = fakeStorage();
    const setting = storedCodeNavigation(() => area);
    expect(await setting.get()).toBe('byName');
    await setting.set('off');
    expect(rows.get(CODE_NAVIGATION_KEY)).toBe('off');
    expect(await setting.get()).toBe('off');
    await setting.set('byName');
    expect(rows.get(CODE_NAVIGATION_KEY)).toBe('byName');
  });

  it('a stored value it does not know reads as the default and is not overwritten; one it is not given is not written', async () => {
    const { rows, area } = fakeStorage();
    rows.set(CODE_NAVIGATION_KEY, 'precise');
    const setting = storedCodeNavigation(() => area);
    expect(await setting.get()).toBe('byName');
    expect(rows.get(CODE_NAVIGATION_KEY)).toBe('precise');
    await setting.set('precise' as never);
    await setting.set(42 as never);
    expect(rows.get(CODE_NAVIGATION_KEY)).toBe('precise');
  });

  it('without storage, or with storage that fails, it answers the default and does not throw', async () => {
    expect(await storedCodeNavigation(() => null).get()).toBe('byName');
    await expect(storedCodeNavigation(() => null).set('off')).resolves.toBeUndefined();
    const broken = {
      get: () => Promise.reject(new Error('gone')),
      set: () => Promise.reject(new Error('gone')),
    } as unknown as Pick<chrome.storage.StorageArea, 'get' | 'set'>;
    const setting = storedCodeNavigation(() => broken);
    expect(await setting.get()).toBe('byName');
    await expect(setting.set('off')).resolves.toBeUndefined();
  });

  it('follows a change made on another page, and only of its own key; the undo stops it', async () => {
    const { area, onChanged, listeners } = fakeStorage();
    const setting = storedCodeNavigation(
      () => area,
      () => onChanged,
    );
    const seen: string[] = [];
    const stop = setting.subscribe!(choice => seen.push(choice));
    await area.set({ other: 1 });
    await area.set({ [CODE_NAVIGATION_KEY]: 'off' });
    await settle(() => expect(seen).toEqual(['off']));
    stop();
    expect(listeners.size).toBe(0);
  });

  it('in memory: starts where it is told, tells its listeners, refuses what it does not know', async () => {
    const setting = memoryCodeNavigation('off');
    const seen: string[] = [];
    setting.subscribe!(choice => seen.push(choice));
    expect(await setting.get()).toBe('off');
    await setting.set('byName');
    await setting.set('precise' as never);
    expect(setting.choice).toBe('byName');
    expect(seen).toEqual(['byName']);
  });
});
