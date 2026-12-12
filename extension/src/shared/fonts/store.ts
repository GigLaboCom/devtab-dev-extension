/**
 * Seam `FontSettingsStore` (D94; docs/replaceable-behaviors.md): where the font settings live and how a page learns of a
 * change. The default keeps them as the theme is kept (src/shared/theme/store.ts): `chrome.storage.local` is the source
 * of truth and the broadcast (`storage.onChanged` reaches every page of the extension, the editor's and the terminal's
 * frames too); `localStorage` keeps a copy public/fonts-boot.js reads synchronously before the first paint.
 *
 * `applyFonts` paints them on a page: `data-code-font`, `data-code-ligatures` and `data-ui-scale` on <html>, which
 * @workspace/dna/theme.css turns into `--font-mono`, `--font-mono--font-feature-settings` and the root font size.
 */
import { FONTS_CACHE_KEY, FONTS_STORAGE_KEY, normalizeFontPrefs, sameFontPrefs } from './model';
import type { FontPrefs } from './model';

type Area = Pick<chrome.storage.StorageArea, 'get' | 'set'>;
type OnChanged = Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;

export interface FontSettingsStore {
  load(): Promise<FontPrefs>;
  /** Saves a change; what is left out stays. Resolves with the whole settings saved. */
  save(change: Partial<Omit<FontPrefs, 'version'>>): Promise<FontPrefs>;
  /** Calls `onFonts` with the settings now and again on every change (any page). Resolves with the unsubscribe. */
  watch(onFonts: (prefs: FontPrefs) => void): Promise<() => void>;
}

export interface FontStoreDeps {
  area: Area;
  onChanged: OnChanged;
  win: Pick<Window, 'localStorage'>;
}

const cache = (win: Pick<Window, 'localStorage'>, prefs: FontPrefs): void => {
  try {
    win.localStorage.setItem(FONTS_CACHE_KEY, JSON.stringify(prefs));
  } catch {
    // a copy only: a page without localStorage gets the settings from chrome.storage, one frame later
  }
};

export const chromeFontSettingsStore = (deps: FontStoreDeps): FontSettingsStore => {
  const load = async (): Promise<FontPrefs> => {
    const items = await deps.area.get(FONTS_STORAGE_KEY);
    return normalizeFontPrefs(items[FONTS_STORAGE_KEY]);
  };
  return {
    load,
    save: async change => {
      const next = normalizeFontPrefs({ ...(await load()), ...change });
      cache(deps.win, next);
      await deps.area.set({ [FONTS_STORAGE_KEY]: next });
      return next;
    },
    watch: async onFonts => {
      let now = await load();
      const onStorage = (changes: Record<string, chrome.storage.StorageChange>, areaName: string): void => {
        if (areaName !== 'local' || !(FONTS_STORAGE_KEY in changes)) return;
        const next = normalizeFontPrefs(changes[FONTS_STORAGE_KEY]!.newValue);
        if (sameFontPrefs(next, now)) return;
        now = next;
        cache(deps.win, now);
        onFonts(now);
      };
      deps.onChanged.addListener(onStorage);
      cache(deps.win, now);
      onFonts(now);
      return () => deps.onChanged.removeListener(onStorage);
    },
  };
};

/** Paints the settings on a page's <html> (what public/fonts-boot.js did from the copy, now from the source). */
export const applyFonts = (root: HTMLElement, prefs: FontPrefs): void => {
  root.dataset.codeFont = prefs.codeFamily;
  root.dataset.codeLigatures = prefs.ligatures ? 'on' : 'off';
  root.dataset.uiScale = String(prefs.uiScale);
};

/** The page's root font size in CSS pixels now (the editor's module takes it as its rem). */
export const rootFontSize = (win: Pick<Window, 'getComputedStyle'> & { document: Document }): number =>
  parseFloat(win.getComputedStyle(win.document.documentElement).fontSize) || 16;
