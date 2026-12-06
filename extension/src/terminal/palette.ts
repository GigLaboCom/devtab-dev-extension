/**
 * The terminal's palette follows the page's theme: each theme's palette is generated into @workspace/dna's
 * terminal-palettes.json (packages/dna/scripts/terminal-palettes.mjs — colours from the theme's tokens and its gpui-kit
 * file, raised where their contrast falls short). `FALLBACK_PALETTE` is only for a theme the file does not have, which
 * a test keeps from happening.
 */
import palettes from '@workspace/dna/terminal-palettes.json';
import type { TerminalPalette } from '@extension/terminal-wasm';
import type { ResolvedTheme } from '@extension/theme';

/** The fields the module takes (it refuses any other); the file's entries carry more: the generator's record. */
const FIELDS = [
  'foreground',
  'background',
  'cursor',
  'selection',
  'ansi',
  'tabBar',
  'tabActive',
  'tabForeground',
  'tabActiveForeground',
  'border',
  'accent',
  'muted',
  'cursorText',
  'selectionForeground',
  'dimForeground',
] as const satisfies readonly (keyof TerminalPalette)[];

const GENERATED = palettes as unknown as Record<string, TerminalPalette | undefined>;

/** The palette of `theme`, as the module takes it. */
export const paletteFor = (theme: Pick<ResolvedTheme, 'id' | 'dark'>): TerminalPalette => {
  const entry = GENERATED[theme.id];
  if (!entry) return FALLBACK_PALETTE[theme.dark ? 'dark' : 'light'];
  return Object.fromEntries(FIELDS.map(field => [field, entry[field]])) as unknown as TerminalPalette;
};

/** The probe's two hand-made palettes (dark and light), for a theme terminal-palettes.json does not have. */
export const FALLBACK_PALETTE: Record<'dark' | 'light', TerminalPalette> = {
  dark: {
    foreground: '#d4d7dd',
    background: '#16181c',
    cursor: '#d4d7dd',
    selection: '#304d66',
    ansi: [
      '#1e2127',
      '#e06c75',
      '#98c379',
      '#d19a66',
      '#61afef',
      '#c678dd',
      '#56b6c2',
      '#abb2bf',
      '#5c6370',
      '#ef7d86',
      '#a9d48a',
      '#e5c07b',
      '#74bdf7',
      '#d68ff0',
      '#69c9d5',
      '#e6e9ef',
    ],
    tabBar: '#23252a',
    tabActive: '#16181c',
    tabForeground: '#7f8186',
    tabActiveForeground: '#d4d7dd',
    border: '#404246',
    accent: '#61afef',
    muted: '#7f8186',
    cursorText: '#16181c',
    selectionForeground: '#d4d7dd',
    dimForeground: '#d4d7dd',
  },
  light: {
    foreground: '#383a42',
    background: '#fafafa',
    cursor: '#383a42',
    selection: '#b9cdf7',
    ansi: [
      '#383a42',
      '#e45649',
      '#50a14f',
      '#c18401',
      '#4078f2',
      '#a626a4',
      '#0184bc',
      '#a0a1a7',
      '#696c77',
      '#ca1243',
      '#3e953a',
      '#986801',
      '#2f5af3',
      '#9a1f9e',
      '#0997b3',
      '#d3d3d3',
    ],
    tabBar: '#eceded',
    tabActive: '#fafafa',
    tabForeground: '#8f9095',
    tabActiveForeground: '#383a42',
    border: '#cfd0d2',
    accent: '#4078f2',
    muted: '#8f9095',
    cursorText: '#fafafa',
    selectionForeground: '#383a42',
    dimForeground: '#383a42',
  },
};
