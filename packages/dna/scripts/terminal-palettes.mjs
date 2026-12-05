#!/usr/bin/env node
// The terminal's palette of every theme: terminal-palettes.json, derived from the themes the package already has and
// never edited by hand. A theme has no terminal colours of its own, so they are taken from its tokens (background,
// text, caret, selection, tabs, ring) and its gpui-kit theme file (`base.red` … `base.cyan`), checked for contrast and
// raised where they fall short (colour.mjs `raise`: OKLCH lightness, the hue kept).
//
//   node scripts/terminal-palettes.mjs            prints the JSON
//   node scripts/terminal-palettes.mjs --write    writes terminal-palettes.json (pnpm terminal-palettes)
//   node scripts/terminal-palettes.mjs --vectors  writes tests/raise-vectors.json, the answers the module's Rust is
//                                                 checked against
//
// Reads tokens.json, themes.index.json, packages/theme/gpui-themes/*.json and, for the two built-in themes, gpui-kit's
// default-theme.json with its colour names (default-colors.json) from the prepared copy vendor/gpui-kit/checkout.
// tests/terminal-palettes.test.ts checks the file's contrast always and that it equals this script's output when that
// copy is there.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as C from './colour.mjs';

const at = path => fileURLToPath(new URL(path, import.meta.url));
export const PATHS = {
  tokens: at('../tokens.json'),
  index: at('../themes.index.json'),
  themeFiles: at('../../theme/gpui-themes/'),
  defaultTheme: at('../../../vendor/gpui-kit/checkout/crates/component/src/theme/default-theme.json'),
  defaultColors: at('../../../vendor/gpui-kit/checkout/crates/component/src/theme/default-colors.json'),
  output: at('../terminal-palettes.json'),
  vectors: at('../tests/raise-vectors.json'),
};

export const RULES = {
  /** ANSI colours that carry text, against the background (CONTRAST_MIN). */
  contrastMin: 3.0,
  /** Default text against the background. */
  foregroundMin: 4.5,
  /** The cursor against the background (a non-text element). */
  cursorMin: 3.0,
  /** Any text under the selection, against the selection (SELECTION_TEXT_MIN). */
  selectionTextMin: 4.5,
  /** OKLCH lightness between the selection and the background, so that the selection is seen (SELECTION_MIN_LIGHTNESS). */
  selectionMinLightness: 0.06,
  /** Dim text: the text moved this far toward the background … */
  dimMix: 0.5,
  /** … but not below this ratio (DIM_MIN). */
  dimMin: 3.0,
  /** The accent (focus border, active tab mark, link underline) and the muted text, non-text elements. */
  accentMin: 3.0,
  /** Tab titles against their tab. */
  tabTextMin: 4.5,
  /** Bright 9–14: the normal colour moved this far in OKLCH lightness away from the background (BRIGHT_LIGHTNESS). */
  brightLightness: 0.08,
  /** A base colour greyer than this OKLCH chroma is not a usable hue (HUE_CHROMA_MIN). */
  hueChromaMin: 0.045,
  /** Nor one whose hue is this far from its place, degrees. */
  hueMaxDistance: 90,
  /** A replacement from the theme's highlight colours must be this close to the place's hue, degrees. */
  replacementMaxDistance: 45,
  /** OKLCH lightness step of `raise` (LIGHTNESS_STEP). */
  step: 0.005,
};

/** Colours 1–6: their name in a theme file and the hue of their place, OKLCH degrees. */
const PLACES = {
  1: ['red', 25],
  2: ['green', 140],
  3: ['yellow', 85],
  4: ['blue', 260],
  5: ['magenta', 325],
  6: ['cyan', 195],
};

const read = path => JSON.parse(readFileSync(path, 'utf8'));
const opaque = hex => (hex && (hex.length === 7 || /ff$/i.test(hex)) ? hex.slice(0, 7).toLowerCase() : null);
const r2 = v => C.round(v, 2);
const hueDistance = (a, b) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};
const oklabDistance = (x, y) => {
  const a = C.oklch(x);
  const b = C.oklch(y);
  const [ax, ay] = [a.c * Math.cos((a.h * Math.PI) / 180), a.c * Math.sin((a.h * Math.PI) / 180)];
  const [bx, by] = [b.c * Math.cos((b.h * Math.PI) / 180), b.c * Math.sin((b.h * Math.PI) / 180)];
  return Math.hypot(a.l - b.l, ax - bx, ay - by);
};
const median = xs => {
  const s = [...xs].sort((a, b) => a - b);
  if (!s.length) return null;
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

/** gpui-kit's colour names of its built-in theme ('red-600', 'white') → hex. */
function colourNames() {
  const table = read(PATHS.defaultColors);
  return value => {
    if (typeof value !== 'string') return null;
    if (value.startsWith('#')) return value;
    if (value === 'white') return '#ffffff';
    if (value === 'black') return '#000000';
    const m = /^([a-z]+)-(\d+)$/.exec(value);
    const entry = m && Array.isArray(table[m[1]]) ? table[m[1]].find(e => String(e.scale) === m[2]) : null;
    return entry ? entry.hex : null;
  };
}

/** Every theme of themes.index.json with its tokens, its theme file's colours and its highlight colours. */
export function loadThemes() {
  const tokens = read(PATHS.tokens).themes;
  const files = new Map();
  let names = null;
  return read(PATHS.index).map(entry => {
    let raw;
    let resolve;
    if (entry.source === 'default-theme.json') {
      if (!existsSync(PATHS.defaultTheme))
        throw new Error(`${PATHS.defaultTheme} is missing: prepare vendor/gpui-kit/checkout first`);
      names ??= colourNames();
      raw = read(PATHS.defaultTheme).themes.find(t => t.name === entry.name);
      resolve = names;
    } else {
      const path = PATHS.themeFiles + entry.source;
      if (!files.has(path)) files.set(path, read(path));
      raw = files.get(path).themes.find(t => t.name === entry.name);
      resolve = v => (typeof v === 'string' && v.startsWith('#') ? v : (names ??= colourNames())(v));
    }
    if (!raw) throw new Error(`${entry.id}: no theme “${entry.name}” in ${entry.source}`);
    const value = v => resolve(v)?.toLowerCase() ?? null;
    const highlight = {};
    for (const [key, v] of Object.entries(raw.highlight ?? {})) {
      if (key === 'syntax') for (const [s, o] of Object.entries(v)) highlight[`syntax.${s}`] = value(o?.color);
      else highlight[key] = value(v);
    }
    return {
      id: entry.id,
      mode: entry.mode,
      tokens: tokens[entry.id].tokens,
      key: k => (k in (raw.colors ?? {}) ? value(raw.colors[k]) : null),
      highlight: Object.entries(highlight).filter(([, v]) => v),
    };
  });
}

/** Colour `index` (1–6) from the theme's `base.*`, or a replacement when that is not a usable hue. */
function placeColour(theme, index, chosen, background) {
  const [name, hue] = PLACES[index];
  const raw = theme.key(`base.${name}`);
  if (!raw) throw new Error(`${theme.id}: no base.${name}`);
  const base = opaque(raw) ?? C.over(raw, background);
  const o = C.oklch(base);
  const why =
    o.c < RULES.hueChromaMin
      ? 'grey'
      : hueDistance(o.h, hue) > RULES.hueMaxDistance
        ? 'hue'
        : chosen.some(c => oklabDistance(c.value, base) < 0.02)
          ? 'duplicate'
          : null;
  if (!why) return { value: base };
  // A colour of the theme's own highlighting (statuses, syntax): nearest in hue to the place, then most chromatic.
  const candidates = theme.highlight
    .map(([key, v]) => ({ key, value: opaque(v) }))
    .filter(c => c.value)
    .map(c => ({ ...c, o: C.oklch(c.value) }))
    .filter(c => c.o.c >= RULES.hueChromaMin && hueDistance(c.o.h, hue) <= RULES.replacementMaxDistance)
    .filter(c => !chosen.some(x => oklabDistance(x.value, c.value) < 0.02))
    .sort((a, b) => hueDistance(a.o.h, hue) - hueDistance(b.o.h, hue) || b.o.c - a.o.c || a.key.localeCompare(b.key));
  const replaced = { what: `ansi${index}`, theme: base, why };
  if (candidates.length)
    return { value: candidates[0].value, replaced: { ...replaced, by: `highlight.${candidates[0].key}` } };
  return { value: null, hue, replaced: { ...replaced, by: 'synthesis' } };
}

/** The palette of one theme: the `TerminalPalette` the module takes, what was adjusted and replaced, the replies. */
export function paletteOf(theme) {
  const t = theme.tokens;
  const dark = theme.mode === 'dark';
  const adjusted = [];
  const background = opaque(t['--background']);
  if (!background) throw new Error(`${theme.id}: --background is not an opaque colour (${t['--background']})`);
  /** A token's colour; a translucent one painted over the background (the module takes opaque colours only). */
  const token = name => opaque(t[name]) ?? C.over(t[name], background);
  /** `colour` raised to `min` against `against`; the change goes into `adjusted` as `what`. */
  const raised = (what, colour, against, min) => {
    const r = C.raise(colour, against, min, RULES.step);
    if (r.steps > 0)
      adjusted.push({
        what,
        from: colour,
        before: r2(C.contrast(colour, against)),
        after: r2(r.ratio),
        rule: 'contrast',
      });
    return r.value;
  };

  const foreground = raised('foreground', token('--foreground'), background, RULES.foregroundMin);

  const chosen = [];
  const replaced = [];
  for (const index of [1, 2, 3, 4, 5, 6]) {
    const place = placeColour(
      theme,
      index,
      chosen.filter(c => c.value),
      background,
    );
    chosen.push({ index, ...place });
  }
  const usable = chosen.filter(c => !c.replaced);
  const medianL = median(usable.map(c => C.oklch(c.value).l)) ?? (dark ? 0.7 : 0.55);
  const medianC = median(usable.map(c => C.oklch(c.value).c)) ?? 0.12;
  for (const c of chosen) {
    if (c.value === null) c.value = C.fromOklch({ l: medianL, c: medianC, h: c.hue });
    if (c.replaced) replaced.push(c.replaced);
  }

  // 0 in a dark theme and 7, 15 in a light one are the background's side: programs paint backgrounds with them.
  const exempt = dark ? [0] : [7, 15];
  const ansi = new Array(16);
  const put = (index, colour) => {
    ansi[index] = exempt.includes(index) ? colour : raised(`ansi${index}`, colour, background, RULES.contrastMin);
  };
  for (const c of chosen) put(c.index, c.value);
  if (dark) {
    put(0, C.mix(background, foreground, 0.12));
    put(7, C.mix(foreground, background, 0.2));
    put(15, foreground);
  } else {
    put(0, foreground);
    put(7, C.mix(background, foreground, 0.3));
    put(15, C.mix(background, foreground, 0.12));
  }
  put(8, token('--muted-foreground'));
  for (const index of [1, 2, 3, 4, 5, 6]) {
    const normal = ansi[index];
    const nL = C.oklch(normal).l;
    const light = opaque(theme.key(`base.${PLACES[index][0]}.light`));
    const lightFits =
      dark &&
      light &&
      !chosen[index - 1].replaced &&
      C.oklch(light).l >= nL + 0.03 &&
      hueDistance(C.oklch(light).h, C.oklch(normal).h) <= 30;
    if (lightFits) put(index + 8, light);
    else {
      const target = dark
        ? Math.min(nL + RULES.brightLightness, Math.max(nL, 0.96))
        : Math.max(nL - RULES.brightLightness, Math.min(nL, 0.25));
      put(index + 8, C.shiftLightness(normal, target - nL));
    }
  }

  const cursor = raised('cursor', token('--caret'), background, RULES.cursorMin);
  const cursorText = C.contrast(background, cursor) >= C.contrast(foreground, cursor) ? background : foreground;

  let selection = C.over(t['--selection'], background);
  const distance = C.lightnessDistance(selection, background);
  if (distance < RULES.selectionMinLightness) {
    const direction = C.oklch(selection).l >= C.oklch(background).l ? 1 : -1;
    const moved = C.shiftLightness(selection, direction * (RULES.selectionMinLightness - distance + 0.001));
    adjusted.push({
      what: 'selection',
      from: selection,
      before: r2(C.contrast(selection, background)),
      after: r2(C.contrast(moved, background)),
      rule: 'selection-lightness',
    });
    selection = moved;
  }
  const selectionForeground = raised('selectionForeground', foreground, selection, RULES.selectionTextMin);
  const dimForeground = raised('dimForeground', C.mix(foreground, background, RULES.dimMix), background, RULES.dimMin);

  const tabBar = token('--tab-bar');
  const tabActive = token('--tab-active');
  const tabForeground = raised('tabForeground', token('--tab-foreground'), tabBar, RULES.tabTextMin);
  const tabActiveForeground = raised(
    'tabActiveForeground',
    token('--tab-active-foreground'),
    tabActive,
    RULES.tabTextMin,
  );
  const ring = raised('accent', token('--ring'), background, RULES.accentMin);
  const accent = raised('accent', ring, tabActive, RULES.accentMin);
  const muted = raised('muted', token('--muted-foreground'), tabBar, RULES.accentMin);
  const border = token('--border');

  return {
    mode: theme.mode,
    foreground,
    background,
    cursor,
    selection,
    ansi,
    tabBar,
    tabActive,
    tabForeground,
    tabActiveForeground,
    border,
    accent,
    muted,
    cursorText,
    selectionForeground,
    dimForeground,
    adjusted,
    replaced,
    replies: {
      osc10: C.xtermReply(foreground),
      osc11: C.xtermReply(background),
      osc12: C.xtermReply(cursor),
      osc4: ansi.map(C.xtermReply),
    },
  };
}

/** The whole file: every theme of themes.index.json, in its order. */
export const generate = () => Object.fromEntries(loadThemes().map(theme => [theme.id, paletteOf(theme)]));

export const serialize = palettes => `${JSON.stringify(palettes, null, 2)}\n`;

/**
 * 200 pairs (text, background, threshold) for the Rust side's check, from a fixed seed: the palettes' own colours and
 * backgrounds, xterm's cube and greys, and random colours, against light, dark and mid backgrounds. At least half need
 * a raise.
 */
export function raiseVectors(palettes) {
  let seed = 0x9e3779b9;
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const randomColour = () => C.format({ r: next(), g: next(), b: next() });
  const themes = Object.values(palettes);
  const thresholds = [3, 4.5, 7];
  const pairs = [];
  while (pairs.length < 200) {
    const theme = themes[Math.floor(next() * themes.length)];
    const kind = pairs.length % 4;
    const bg = kind === 3 ? randomColour() : next() < 0.5 ? theme.background : theme.selection;
    const fg =
      kind === 0
        ? theme.ansi[Math.floor(next() * 16)]
        : kind === 1
          ? C.xtermIndexed(16 + Math.floor(next() * 240))
          : randomColour();
    const min = thresholds[Math.floor(next() * thresholds.length)];
    const raised = C.raise(fg, bg, min, RULES.step).value;
    // At most 100 pairs that need no raise.
    if (raised === fg && pairs.filter(p => p.raised === p.fg).length >= 100) continue;
    pairs.push({ fg, bg, min, raised });
  }
  return { comment: 'colour.mjs raise(fg, bg, min) — written by terminal-palettes.mjs --vectors', pairs };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const palettes = generate();
  if (process.argv.includes('--write')) {
    writeFileSync(PATHS.output, serialize(palettes));
    const touched = Object.entries(palettes).filter(([, p]) => p.adjusted.length || p.replaced.length);
    console.log(`terminal-palettes.json: ${Object.keys(palettes).length} themes, ${touched.length} with a change`);
  } else if (process.argv.includes('--vectors')) {
    writeFileSync(PATHS.vectors, `${JSON.stringify(raiseVectors(palettes), null, 2)}\n`);
    console.log('tests/raise-vectors.json: 200 pairs');
  } else process.stdout.write(serialize(palettes));
}
