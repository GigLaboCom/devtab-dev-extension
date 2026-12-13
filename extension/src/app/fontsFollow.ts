/**
 * The main page follows the font settings (D94): the real ones from `chrome.storage` and every change made on any page
 * (Settings → Appearance → Fonts), painted on <html> as public/fonts-boot.js painted their copy before the first paint.
 * Started after the start page's first content (src/app/main.tsx), as a chunk of its own: the first frame already has
 * the fonts from the copy, so the start page's first load carries none of this (scripts/e2e-start-assembly.mjs).
 */
import { fontSettingsStore } from '@src/shared/fonts/behaviors';
import { applyFonts } from '@src/shared/fonts/store';

/** Paints the settings on `root` now and on every change; resolves with the unsubscribe. */
export const followFonts = (root: HTMLElement = document.documentElement): Promise<() => void> =>
  fontSettingsStore().watch(prefs => applyFonts(root, prefs));
