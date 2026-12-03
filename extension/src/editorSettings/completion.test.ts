/**
 * The page's setting «Code completion» (./completion.ts, D66): Words by default, Off and Words kept under one key,
 * a value it does not know read as the default and never written, a change followed from another page; the third way
 * (precise, language servers) is not offered.
 */
import {
  CODE_COMPLETION,
  CODE_COMPLETION_DEFAULT,
  CODE_COMPLETION_KEY,
  memoryCodeCompletion,
  storedCodeCompletion,
} from './completion';
import { fakeStorage } from '@src/test/fakes';
import { settle } from '@src/test/settle';
import { describe, expect, it } from 'vitest';

describe('the setting «Code completion»', () => {
  it('offers Off and Words, in that order, and Words is the default; nothing more is offered yet', () => {
    expect(CODE_COMPLETION).toEqual(['off', 'words']);
    expect(CODE_COMPLETION_DEFAULT).toBe('words');
    expect(CODE_COMPLETION).not.toContain('precise');
  });

  it('reads Words while nothing is stored, keeps a choice under its key, and reads it back', async () => {
    const { rows, area } = fakeStorage();
    const setting = storedCodeCompletion(() => area);
    expect(await setting.get()).toBe('words');
    await setting.set('off');
    expect(rows.get(CODE_COMPLETION_KEY)).toBe('off');
    expect(await setting.get()).toBe('off');
    await setting.set('words');
    expect(rows.get(CODE_COMPLETION_KEY)).toBe('words');
  });

  it('a stored value it does not know reads as the default and is not overwritten; one it is not given is not written', async () => {
    const { rows, area } = fakeStorage();
    rows.set(CODE_COMPLETION_KEY, 'precise');
    const setting = storedCodeCompletion(() => area);
    expect(await setting.get()).toBe('words');
    expect(rows.get(CODE_COMPLETION_KEY)).toBe('precise');
    await setting.set('precise' as never);
    await setting.set(42 as never);
    expect(rows.get(CODE_COMPLETION_KEY)).toBe('precise');
  });

  it('without storage, or with storage that fails, it answers the default and does not throw', async () => {
    expect(await storedCodeCompletion(() => null).get()).toBe('words');
    await expect(storedCodeCompletion(() => null).set('off')).resolves.toBeUndefined();
    const broken = {
      get: () => Promise.reject(new Error('gone')),
      set: () => Promise.reject(new Error('gone')),
    } as unknown as Pick<chrome.storage.StorageArea, 'get' | 'set'>;
    const setting = storedCodeCompletion(() => broken);
    expect(await setting.get()).toBe('words');
    await expect(setting.set('off')).resolves.toBeUndefined();
  });

  it('follows a change made on another page, and only of its own key; the undo stops it', async () => {
    const { area, onChanged, listeners } = fakeStorage();
    const setting = storedCodeCompletion(
      () => area,
      () => onChanged,
    );
    const seen: string[] = [];
    const stop = setting.subscribe!(choice => seen.push(choice));
    await area.set({ other: 1 });
    await area.set({ [CODE_COMPLETION_KEY]: 'off' });
    await settle(() => expect(seen).toEqual(['off']));
    stop();
    expect(listeners.size).toBe(0);
  });

  it('in memory: starts where it is told, tells its listeners, refuses what it does not know', async () => {
    const setting = memoryCodeCompletion('off');
    const seen: string[] = [];
    setting.subscribe!(choice => seen.push(choice));
    expect(await setting.get()).toBe('off');
    await setting.set('words');
    await setting.set('precise' as never);
    expect(setting.choice).toBe('words');
    expect(seen).toEqual(['words']);
  });
});
