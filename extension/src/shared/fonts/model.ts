/**
 * Settings → Appearance → Fonts (D94, Free in every edition): the code font — one family for the editor, the terminal
 * and the code of the pages and tools (@workspace/dna/codeFonts) —, whether its ligatures draw (never in the terminal),
 * and the interface text size, the pages' root font size in steps. The code sizes stay where they were: the editor's
 * «Code font size» (src/editorSettings), the terminal's «Font size» (src/terminal/settings.ts).
 *
 * Kept in `chrome.storage.local` (`appearanceFonts`, not synchronised between computers: a font is often the screen's),
 * with a copy in `localStorage` (`fonts-cache`) that public/fonts-boot.js reads before the first paint (./store.ts).
 */
import { DEFAULT_CODE_FONT, isCodeFontId } from '@workspace/dna/code-fonts';
import type { CodeFontId } from '@workspace/dna/code-fonts';

export const FONTS_STORAGE_KEY = 'appearanceFonts';
/** The copy public/fonts-boot.js reads; it repeats `normalizeFontPrefs` (./fontsBoot.test.ts holds the two together). */
export const FONTS_CACHE_KEY = 'fonts-cache';

/** The interface text size, per cent of the browser's font size: the steps the layout is checked at. */
export const UI_SCALES = [90, 100, 112.5, 125] as const;
export type UiScale = (typeof UI_SCALES)[number];

export interface FontPrefs {
  version: 1;
  codeFamily: CodeFontId;
  ligatures: boolean;
  uiScale: UiScale;
}

export const DEFAULT_FONT_PREFS: FontPrefs = {
  version: 1,
  codeFamily: DEFAULT_CODE_FONT,
  ligatures: false,
  uiScale: 100,
};

/** What was stored, made whole: an unknown font (a newer build's) or step is the default, a missing field too. */
export const normalizeFontPrefs = (raw: unknown): FontPrefs => {
  const value = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    version: 1,
    codeFamily: isCodeFontId(value.codeFamily) ? value.codeFamily : DEFAULT_FONT_PREFS.codeFamily,
    ligatures: typeof value.ligatures === 'boolean' ? value.ligatures : DEFAULT_FONT_PREFS.ligatures,
    uiScale: UI_SCALES.includes(value.uiScale as UiScale) ? (value.uiScale as UiScale) : DEFAULT_FONT_PREFS.uiScale,
  };
};

export const sameFontPrefs = (a: FontPrefs, b: FontPrefs): boolean =>
  a.codeFamily === b.codeFamily && a.ligatures === b.ligatures && a.uiScale === b.uiScale;
