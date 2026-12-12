/**
 * The composition root of the font settings (D94): seam `FontSettingsStore` at its default, Chrome's local storage with
 * a copy for the first paint. A page takes the store from here; a test passes its own.
 */
import { chromeFontSettingsStore } from './store';
import type { FontSettingsStore } from './store';

export const fontSettingsStore = (win: Pick<Window, 'localStorage'> = window): FontSettingsStore =>
  chromeFontSettingsStore({ area: chrome.storage.local, onChanged: chrome.storage.onChanged, win });
