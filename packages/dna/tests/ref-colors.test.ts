/**
 * The commit graph's label colours (theme.css: `--kit-ref-*` in the `[data-mode]` blocks are the theme's status
 * colours; a theme's own `[data-theme]` value where its status colour falls short) against every theme's background:
 * at least 3:1 (WCAG 2.x, non-text contrast — the flag tells the label's kind). A theme has its own value exactly
 * where the status colour is under 3:1, and those values are written here.
 */
import tokensJson from '../tokens.json';
import { describe, expect, it } from 'vitest';

interface Tokens {
  themes: Record<string, { mode: 'light' | 'dark'; tokens: Record<string, string> }>;
  modes: Record<string, Record<string, string>>;
  themeOverrides: Record<string, Record<string, string>>;
}

const TOKENS = tokensJson as unknown as Tokens;

/** Each label colour and the status colour it is by default. */
const STATUS: Record<string, string> = {
  '--kit-ref-local': '--status-info',
  '--kit-ref-remote': '--status-hint',
  '--kit-ref-tag': '--status-warning',
  '--kit-ref-detached': '--status-error',
};
const NAMES = Object.keys(STATUS);

/** The themes' own values: the status colour's hue and saturation at the nearest lightness that reaches 3:1. */
const OWN: Record<string, Record<string, string>> = {
  'default-light': { '--kit-ref-tag': 'hsl(44 99% 37%)' },
  'adventure-time': { '--kit-ref-local': 'hsl(221 60% 51%)', '--kit-ref-detached': 'hsl(354 61% 49%)' },
  'catppuccin-frappe': { '--kit-ref-local': 'hsl(223 44% 52%)', '--kit-ref-detached': 'hsl(0 12% 47%)' },
  fahrenheit: { '--kit-ref-local': 'hsl(217 97% 41%)', '--kit-ref-detached': 'hsl(26 97% 30%)' },
  'flexoki-dark': {
    '--kit-ref-local': 'hsl(212 68% 40%)',
    '--kit-ref-remote': 'hsl(45 2% 37%)',
    '--kit-ref-detached': 'hsl(3 62% 43%)',
  },
  'gruvbox-dark': { '--kit-ref-detached': 'hsl(2 75% 46%)' },
  'hybrid-light': { '--kit-ref-remote': 'hsl(210 33% 52%)', '--kit-ref-detached': 'hsl(0 100% 56%)' },
  'hybrid-dark': { '--kit-ref-local': 'hsl(198 74% 34%)', '--kit-ref-detached': 'hsl(0 74% 47%)' },
  'macos-classic-light': { '--kit-ref-tag': 'hsl(51 100% 33%)' },
  'mellifluous-light': { '--kit-ref-tag': 'hsl(30 39% 48%)', '--kit-ref-detached': 'hsl(355 65% 60%)' },
  'molokai-dark': { '--kit-ref-local': 'hsl(200 90% 34%)' },
  'solarized-light': { '--kit-ref-remote': 'hsl(175 59% 39%)', '--kit-ref-tag': 'hsl(45 100% 35%)' },
  'solarized-dark': {
    '--kit-ref-local': 'hsl(204 81% 40%)',
    '--kit-ref-tag': 'hsl(47 81% 30%)',
    '--kit-ref-detached': 'hsl(18 81% 42%)',
  },
  twilight: { '--kit-ref-local': 'hsl(210 4% 39%)' },
};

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

/** A label colour in a theme as sRGB: its own value, or the status colour its mode's `var(…)` names. */
const resolved = (id: string, name: string): number[] => {
  const theme = TOKENS.themes[id]!;
  const value = TOKENS.themeOverrides[id]?.[name] ?? TOKENS.modes[theme.mode]![name]!;
  const named = /^var\((--[a-z0-9-]+)\)$/.exec(value)?.[1];
  return named ? fromHex(theme.tokens[named]!) : fromHsl(value);
};

describe('the commit graph’s label colours', () => {
  it('are the theme’s status colours in each mode', () => {
    for (const mode of ['light', 'dark'])
      for (const name of NAMES) expect(TOKENS.modes[mode]![name], `${mode} ${name}`).toBe(`var(${STATUS[name]})`);
  });

  it.each(Object.keys(TOKENS.themes))('%s: every label colour is 3:1 against its background', id => {
    const background = fromHex(TOKENS.themes[id]!.tokens['--background']!);
    for (const name of NAMES)
      expect(contrast(resolved(id, name), background), `${id} ${name}`).toBeGreaterThanOrEqual(3);
  });

  it('a theme has its own value exactly where its status colour falls short', () => {
    const own = Object.fromEntries(
      Object.entries(TOKENS.themeOverrides)
        .map(([id, tokens]) => [id, Object.fromEntries(Object.entries(tokens).filter(([name]) => name in STATUS))])
        .filter(([, tokens]) => Object.keys(tokens as object).length > 0),
    );
    expect(own).toEqual(OWN);
    for (const [id, theme] of Object.entries(TOKENS.themes)) {
      const background = fromHex(theme.tokens['--background']!);
      for (const name of NAMES) {
        const short = contrast(fromHex(theme.tokens[STATUS[name]!]!), background) < 3;
        expect(short, `${id} ${name}`).toBe(name in (OWN[id] ?? {}));
      }
    }
  });
});
