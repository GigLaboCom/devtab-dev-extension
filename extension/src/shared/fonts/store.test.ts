import { DEFAULT_FONT_PREFS, FONTS_CACHE_KEY, FONTS_STORAGE_KEY } from './model';
import { applyFonts, chromeFontSettingsStore } from './store';
import { fakeStorage } from '@src/test/fakes';
import { afterEach, describe, expect, it } from 'vitest';
import type { FontPrefs } from './model';

afterEach(() => window.localStorage.clear());

describe('font settings store (seam FontSettingsStore, its default)', () => {
  it('loads the defaults when nothing is stored, and a saved change afterwards, with its copy for fonts-boot', async () => {
    const { area, onChanged } = fakeStorage();
    const store = chromeFontSettingsStore({ area, onChanged, win: window });
    expect(await store.load()).toEqual(DEFAULT_FONT_PREFS);
    expect(await store.save({ codeFamily: 'fira-code' })).toEqual({ ...DEFAULT_FONT_PREFS, codeFamily: 'fira-code' });
    expect(await store.save({ uiScale: 125 })).toEqual({
      ...DEFAULT_FONT_PREFS,
      codeFamily: 'fira-code',
      uiScale: 125,
    });
    expect(JSON.parse(window.localStorage.getItem(FONTS_CACHE_KEY)!)).toMatchObject({
      codeFamily: 'fira-code',
      uiScale: 125,
    });
  });

  it('reads what a newer build stored as the defaults', async () => {
    const { area, onChanged } = fakeStorage();
    await area.set({ [FONTS_STORAGE_KEY]: { version: 2, codeFamily: 'comic-mono', ligatures: 1, uiScale: 200 } });
    expect(await chromeFontSettingsStore({ area, onChanged, win: window }).load()).toEqual(DEFAULT_FONT_PREFS);
  });

  it('follows a change made on any page, once per change, and stops', async () => {
    const { area, onChanged } = fakeStorage();
    const store = chromeFontSettingsStore({ area, onChanged, win: window });
    const seen: FontPrefs[] = [];
    const stop = await store.watch(prefs => seen.push(prefs));
    expect(seen).toEqual([DEFAULT_FONT_PREFS]);
    await store.save({ ligatures: true });
    await store.save({ ligatures: true });
    expect(seen).toEqual([DEFAULT_FONT_PREFS, { ...DEFAULT_FONT_PREFS, ligatures: true }]);
    stop();
    await store.save({ uiScale: 90 });
    expect(seen).toHaveLength(2);
  });

  it('paints the settings on <html>', () => {
    applyFonts(document.documentElement, { version: 1, codeFamily: 'hack', ligatures: true, uiScale: 112.5 });
    expect(document.documentElement.dataset).toMatchObject({ codeFont: 'hack', codeLigatures: 'on', uiScale: '112.5' });
  });
});
