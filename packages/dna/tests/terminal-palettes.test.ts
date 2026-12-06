import vectorsJson from './raise-vectors.json';
import * as C from '../scripts/colour.mjs';
import { generate, PATHS, RULES, serialize } from '../scripts/terminal-palettes.mjs';
import palettesJson from '../terminal-palettes.json';
import tokensJson from '../tokens.json';
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';

interface Palette {
  mode: 'light' | 'dark';
  foreground: string;
  background: string;
  cursor: string;
  selection: string;
  ansi: string[];
  tabBar: string;
  tabActive: string;
  tabForeground: string;
  tabActiveForeground: string;
  border: string;
  accent: string;
  muted: string;
  cursorText: string;
  selectionForeground: string;
  dimForeground: string;
  adjusted: { what: string; from: string; before: number; after: number; rule: string }[];
  replaced: { what: string; theme: string; why: 'grey' | 'hue' | 'duplicate'; by: string }[];
  replies: { osc10: string; osc11: string; osc12: string; osc4: string[] };
}

const PALETTES = palettesJson as unknown as Record<string, Palette>;
const THEMES = (tokensJson as unknown as { themes: Record<string, { mode: 'light' | 'dark' }> }).themes;
const HEX = /^#[0-9a-f]{6}$/;
/** The hue of colours 1–6 in OKLCH degrees: red, green, yellow, blue, magenta, cyan. */
const PLACES = [25, 140, 85, 260, 325, 195];
const exempt = (p: Palette): number[] => (p.mode === 'dark' ? [0] : [7, 15]);
const hueDistance = (a: number, b: number): number => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};
/** The interface's own colours, not the terminal's: a theme whose only changes are these counts as untouched. */
const INTERFACE = new Set(['tabForeground', 'tabActiveForeground', 'muted']);
const vendored = existsSync(PATHS.defaultTheme) && existsSync(PATHS.defaultColors);

/** The theme files' `base.magenta.light`, by theme name, where it has an alpha. */
const translucentMagentaLight = (): Map<string, string> => {
  const found = new Map<string, string>();
  const index = JSON.parse(readFileSync(PATHS.index, 'utf8')) as { id: string; name: string; source: string }[];
  for (const entry of index) {
    if (entry.source === 'default-theme.json') continue;
    const file = JSON.parse(readFileSync(PATHS.themeFiles + entry.source, 'utf8')) as {
      themes: { name: string; colors?: Record<string, string> }[];
    };
    const value = file.themes.find(t => t.name === entry.name)?.colors?.['base.magenta.light'];
    if (value && /^#[0-9a-f]{8}$/i.test(value) && !/ff$/i.test(value)) found.set(entry.id, value.toLowerCase());
  }
  return found;
};

describe('terminal-palettes.json', () => {
  it('every_theme_has_a_palette', () => {
    expect(Object.keys(PALETTES).sort()).toEqual(Object.keys(THEMES).sort());
    expect(Object.keys(PALETTES)).toHaveLength(30);
    for (const [id, p] of Object.entries(PALETTES)) {
      expect(p.mode, id).toBe(THEMES[id]!.mode);
      expect(p.ansi, id).toHaveLength(16);
      const colours = [
        ...p.ansi,
        p.foreground,
        p.background,
        p.cursor,
        p.selection,
        p.tabBar,
        p.tabActive,
        p.tabForeground,
        p.tabActiveForeground,
        p.border,
        p.accent,
        p.muted,
        p.cursorText,
        p.selectionForeground,
        p.dimForeground,
      ];
      for (const colour of colours) expect(colour, id).toMatch(HEX);
      expect(p.replies.osc4, id).toHaveLength(16);
    }
  });

  it('contrast', () => {
    const failures: string[] = [];
    const fail = (id: string, what: string, ratio: number, min: number) => {
      if (ratio < min) failures.push(`${id} ${what} ${ratio.toFixed(2)} < ${min}`);
    };
    for (const [id, p] of Object.entries(PALETTES)) {
      p.ansi.forEach((colour, index) => {
        if (!exempt(p).includes(index)) fail(id, `ansi${index}`, C.contrast(colour, p.background), RULES.contrastMin);
      });
      fail(id, 'foreground', C.contrast(p.foreground, p.background), RULES.foregroundMin);
      fail(id, 'cursor', C.contrast(p.cursor, p.background), RULES.cursorMin);
      fail(id, 'tabForeground', C.contrast(p.tabForeground, p.tabBar), RULES.tabTextMin);
      fail(id, 'tabActiveForeground', C.contrast(p.tabActiveForeground, p.tabActive), RULES.tabTextMin);
      fail(id, 'accent', C.contrast(p.accent, p.background), RULES.accentMin);
      fail(id, 'accent on the active tab', C.contrast(p.accent, p.tabActive), RULES.accentMin);
      fail(id, 'dimForeground', C.contrast(p.dimForeground, p.background), RULES.dimMin);
    }
    const adjusted = Object.entries(PALETTES)
      .filter(([, p]) => p.adjusted.length > 0)
      .map(([id, p]) => `${id}: ${p.adjusted.map(a => `${a.what} ${a.before}→${a.after}`).join(', ')}`);
    // eslint-disable-next-line no-console -- the themes the generator changed, for the record
    console.log(`themes with adjusted colours (${adjusted.length}):\n  ${adjusted.join('\n  ')}`);
    expect(failures).toEqual([]);
  });

  it('selection_rules', () => {
    for (const [id, p] of Object.entries(PALETTES)) {
      expect(C.lightnessDistance(p.selection, p.background), id).toBeGreaterThanOrEqual(RULES.selectionMinLightness);
      expect(C.contrast(p.selectionForeground, p.selection), id).toBeGreaterThanOrEqual(RULES.selectionTextMin);
    }
  });

  it('exemptions_stay_light', () => {
    const p = PALETTES['default-light']!;
    const l = (index: number) => C.oklch(p.ansi[index]!).l;
    expect(l(7)).toBeGreaterThan(l(8));
    expect(l(15)).toBeGreaterThan(l(8));
    expect(Math.abs(l(15) - l(7))).toBeGreaterThanOrEqual(0.05);
  });

  it('hues_usable', () => {
    for (const [id, p] of Object.entries(PALETTES)) {
      const six = p.ansi.slice(1, 7).map(colour => C.oklch(colour));
      six.forEach((o, i) => {
        expect(o.c, `${id} ansi${i + 1} chroma`).toBeGreaterThanOrEqual(RULES.hueChromaMin);
        expect(hueDistance(o.h, PLACES[i]!), `${id} ansi${i + 1} hue`).toBeLessThanOrEqual(RULES.hueMaxDistance);
      });
      expect(new Set(p.ansi.slice(1, 7)).size, id).toBe(6);
    }
    expect(PALETTES['solarized-light']!.replaced.map(r => r.what)).toEqual([1, 2, 3, 4, 5, 6].map(i => `ansi${i}`));
  });

  it('brights_not_from_translucent_light', () => {
    // The study counted nine: the themes whose one `.light` key is a translucent magenta; harper and twilight set all
    // six and their magenta is translucent too.
    const translucent = translucentMagentaLight();
    expect(translucent.size).toBe(11);
    for (const id of ['default-light', ...translucent.keys()]) {
      const p = PALETTES[id]!;
      for (const index of [9, 10, 11, 12, 13, 14])
        expect(C.contrast(p.ansi[index]!, p.background), `${id} ansi${index}`).toBeGreaterThanOrEqual(3);
      const key = translucent.get(id);
      if (key) {
        expect(p.ansi[13], id).not.toBe(key.slice(0, 7));
        expect(p.ansi[13], id).not.toBe(C.over(key, p.background));
      }
    }
  });

  it('replies_match', () => {
    for (const [id, p] of Object.entries(PALETTES)) {
      expect(p.replies.osc11, id).toBe(C.xtermReply(p.background));
      expect(p.replies.osc10, id).toBe(C.xtermReply(p.foreground));
      expect(p.replies.osc12, id).toBe(C.xtermReply(p.cursor));
      expect(p.replies.osc4, id).toEqual(p.ansi.map(colour => C.xtermReply(colour)));
      const c = C.parse(p.background);
      const brightness = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
      if (p.mode === 'light') expect(brightness, id).toBeGreaterThanOrEqual(0.894);
      else expect(brightness, id).toBeLessThanOrEqual(0.174);
    }
  });

  it('counts', () => {
    const below = Object.entries(PALETTES).flatMap(([id, p]) =>
      p.ansi
        .map((colour, index) => ({ index, ratio: C.contrast(colour, p.background) }))
        .filter(({ index, ratio }) => !exempt(p).includes(index) && ratio < RULES.contrastMin)
        .map(({ index }) => `${id} ansi${index}`),
    );
    expect(below).toEqual([]);
    const untouched = Object.entries(PALETTES)
      .filter(([, p]) => p.replaced.length === 0 && p.adjusted.every(a => INTERFACE.has(a.what)))
      .map(([id]) => id);
    // Another number means the themes changed: the study (docs/research/terminal-themes.md) is to be redone.
    expect(untouched, `themes without a change of their terminal colours: ${untouched.join(', ')}`).toHaveLength(9);
  });

  it.runIf(vendored)('generator_matches', () => {
    expect(readFileSync(PATHS.output, 'utf8')).toBe(serialize(generate()));
  });

  it('raise vectors are the generator’s answers', () => {
    const pairs = (vectorsJson as unknown as { pairs: { fg: string; bg: string; min: number; raised: string }[] })
      .pairs;
    expect(pairs).toHaveLength(200);
    for (const pair of pairs)
      expect(C.raise(pair.fg, pair.bg, pair.min, RULES.step).value, JSON.stringify(pair)).toBe(pair.raised);
    expect(pairs.filter(pair => pair.raised !== pair.fg).length).toBeGreaterThanOrEqual(100);
  });
});
