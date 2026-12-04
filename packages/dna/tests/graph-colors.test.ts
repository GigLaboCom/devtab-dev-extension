/**
 * The commit graph's eight colours (theme.css: `[data-mode]` blocks, a theme's own `[data-theme]` block where needed)
 * against every theme's background: at least 3:1 (WCAG 2.x, non-text contrast) for each colour of the theme's mode.
 * A theme gets its own lightness only where the mode's falls short, and the list of those themes is written here.
 */
import tokensJson from '../tokens.json';
import { describe, expect, it } from 'vitest';

interface Tokens {
  themes: Record<string, { mode: 'light' | 'dark'; tokens: Record<string, string> }>;
  modes: Record<string, Record<string, string>>;
  themeOverrides: Record<string, Record<string, string>>;
}

const TOKENS = tokensJson as unknown as Tokens;
const NAMES = Array.from({ length: 8 }, (_, i) => `--kit-graph-${i + 1}`);

/** The themes whose background needs a lightness of their own (every light one: 42 % is too light for them). */
const OWN_LIGHTNESS = [
  'default-light',
  'hybrid-light',
  'macos-classic-light',
  'mellifluous-light',
  'molokai-light',
  'solarized-light',
];

const channel = (value: number): number => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const luminance = ([r, g, b]: number[]): number => 0.2126 * channel(r!) + 0.7152 * channel(g!) + 0.0722 * channel(b!);
const contrast = (a: number[], b: number[]): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

const fromHex = (hex: string): number[] => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
/** `hsl(H S% L%)` → sRGB channels 0…1 (CSS Color 4). */
const fromHsl = (value: string): number[] => {
  const m = /^hsl\((\d+(?:\.\d+)?) (\d+(?:\.\d+)?)% (\d+(?:\.\d+)?)%\)$/.exec(value);
  if (!m) throw new Error(`not hsl(H S% L%): ${value}`);
  const [h, s, l] = [Number(m[1]), Number(m[2]) / 100, Number(m[3]) / 100];
  const f = (n: number): number => {
    const k = (n + h / 30) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return [f(0), f(8), f(4)];
};

const colours = (id: string, own = true): Record<string, string> => ({
  ...TOKENS.modes[TOKENS.themes[id]!.mode],
  ...(own ? TOKENS.themeOverrides[id] : {}),
});

describe('the commit graph’s colours', () => {
  it('are eight in each mode, by the specification’s hues and lightness', () => {
    const hues = [210, 30, 140, 280, 0, 175, 50, 320];
    for (const [mode, s, l] of [
      ['light', 65, 42],
      ['dark', 60, 66],
    ] as const)
      expect(NAMES.map(name => TOKENS.modes[mode]![name])).toEqual(hues.map(h => `hsl(${h} ${s}% ${l}%)`));
  });

  it.each(Object.keys(TOKENS.themes))('%s: every colour of its mode is 3:1 against its background', id => {
    const background = fromHex(TOKENS.themes[id]!.tokens['--background']!);
    const own = colours(id);
    for (const name of NAMES)
      expect(contrast(fromHsl(own[name]!), background), `${id} ${name}`).toBeGreaterThanOrEqual(3);
  });

  it('a theme has its own lightness exactly where the mode’s falls short', () => {
    // The themes' blocks hold other colours too (the labels', tests/ref-colors.test.ts): only the graph's count here.
    const graphed = Object.keys(TOKENS.themeOverrides).filter(id =>
      NAMES.some(name => name in TOKENS.themeOverrides[id]!),
    );
    expect(graphed.sort()).toEqual(OWN_LIGHTNESS);
    for (const id of Object.keys(TOKENS.themes)) {
      const background = fromHex(TOKENS.themes[id]!.tokens['--background']!);
      const modeOnly = colours(id, false);
      const short = NAMES.some(name => contrast(fromHsl(modeOnly[name]!), background) < 3);
      expect(short, id).toBe(OWN_LIGHTNESS.includes(id));
    }
  });
});
