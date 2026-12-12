/** «Increase / Decrease / Reset editor font size» (./fontSize.ts): a step on the Default set, within its limits. */
import { steppedFontSize, stepFontSize } from './fontSize';
import { memoryEditorSettings } from './storage';
import { describe, expect, it } from 'vitest';

describe('the editor font size a step at a time', () => {
  it('starts from the theme’s 13, stays within 8 to 32, and resets to the theme’s', () => {
    expect(steppedFontSize(null, 'bigger')).toBe(14);
    expect(steppedFontSize(null, 'smaller')).toBe(12);
    expect(steppedFontSize(32, 'bigger')).toBe(32);
    expect(steppedFontSize(8, 'smaller')).toBe(8);
    expect(steppedFontSize(20, 'reset')).toBeNull();
  });

  it('keeps the step in the Default set, the rest of it as it was', async () => {
    const store = memoryEditorSettings();
    expect(await stepFontSize(store, 'bigger')).toBe(14);
    expect(await stepFontSize(store, 'bigger')).toBe(15);
    const record = await store.load();
    expect(record.base).toMatchObject({ fontSize: 15, indentSize: 4 });
    expect(await stepFontSize(store, 'reset')).toBeNull();
    expect((await store.load()).base.fontSize).toBeNull();
  });
});
