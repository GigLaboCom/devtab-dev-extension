import { FALLBACK_PALETTE, paletteFor } from './palette';
import { THEMES } from '@extension/theme';
import palettes from '@workspace/dna/terminal-palettes.json';
import { describe, expect, it } from 'vitest';

describe('paletteFor', () => {
  it('palette_for_every_theme: the generated entry, never the fallback', () => {
    expect(THEMES.length).toBe(30);
    const file = palettes as unknown as Record<string, Record<string, unknown>>;
    for (const theme of THEMES) {
      const palette = paletteFor({ id: theme.id, dark: theme.mode === 'dark' });
      expect(palette, theme.id).not.toEqual(FALLBACK_PALETTE.dark);
      expect(palette, theme.id).not.toEqual(FALLBACK_PALETTE.light);
      expect(palette.background, theme.id).toBe(file[theme.id]!.background);
      expect(palette.ansi, theme.id).toEqual(file[theme.id]!.ansi);
    }
  });

  it('gives the module only the fields it takes', () => {
    expect(Object.keys(paletteFor({ id: 'default-light', dark: false })).sort()).toEqual(
      Object.keys(FALLBACK_PALETTE.light).sort(),
    );
  });

  it('a theme the file does not have gets the fallback of its side', () => {
    expect(paletteFor({ id: 'no-such-theme', dark: true })).toBe(FALLBACK_PALETTE.dark);
    expect(paletteFor({ id: 'no-such-theme', dark: false })).toBe(FALLBACK_PALETTE.light);
  });
});
