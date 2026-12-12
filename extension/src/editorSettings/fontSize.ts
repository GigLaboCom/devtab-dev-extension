/**
 * The editor's «Code font size» a step at a time (D94): the commands «Increase / Decrease / Reset editor font size»
 * (src/shortcuts/actions.ts, no default keys) change the Default set's value, as Settings → Editor does — every open
 * editor follows. Reset is the theme's own size (`null`, 13 px).
 */
import { FONT_SIZE_MAX, FONT_SIZE_MIN } from './model';
import type { EditorSettingsStore } from './store';

/** The size an editor draws when the set names none (gpui-kit's theme). */
export const THEME_FONT_SIZE = 13;

export type FontSizeStep = 'bigger' | 'smaller' | 'reset';

/** The next value of «Code font size» after a step; null — the theme's. */
export const steppedFontSize = (now: number | null, step: FontSizeStep): number | null => {
  if (step === 'reset') return null;
  const size = (now ?? THEME_FONT_SIZE) + (step === 'bigger' ? 1 : -1);
  return Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, size));
};

/** Takes one step on the stored Default set; resolves with the size now kept (null: the theme's). */
export const stepFontSize = async (store: EditorSettingsStore, step: FontSizeStep): Promise<number | null> => {
  const record = await store.load();
  const fontSize = steppedFontSize(record.base.fontSize, step);
  if (fontSize === record.base.fontSize) return fontSize;
  await store.save({ ...record, base: { ...record.base, fontSize } });
  return fontSize;
};
