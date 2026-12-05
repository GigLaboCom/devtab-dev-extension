// Colour arithmetic of the terminal palettes: sRGB hex, alpha painted over a background, WCAG 2.x contrast, Oklab /
// OKLCH with gamut mapping by chroma, and `raise`, the lightness walk that brings a colour to a contrast threshold.
// The terminal module has the same arithmetic in Rust (crates/terminal-view/src/contrast.rs); tests/raise-vectors.json
// holds this file's answers and both sides are checked against it. Standard library only.

/** '#rgb', '#rrggbb' or '#rrggbbaa' → { r, g, b, a } with channels 0..1. */
export function parse(hex) {
  let h = hex.trim().replace(/^#/, '');
  if (h.length === 3) h = [...h].map(c => c + c).join('');
  if (!/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(h)) throw new Error(`not a hex colour: ${hex}`);
  const n = i => parseInt(h.slice(i, i + 2), 16) / 255;
  return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) : 1 };
}

const byte = v => Math.round(Math.min(1, Math.max(0, v)) * 255);
const hex2 = v => byte(v).toString(16).padStart(2, '0');

/** { r, g, b } → '#rrggbb'. */
export const format = c => `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}`;

/** A translucent colour painted over an opaque one, per channel in sRGB (as a browser and GPUI blend). */
export function over(top, bottom) {
  const t = parse(top);
  const b = parse(bottom);
  return format({ r: t.r * t.a + b.r * (1 - t.a), g: t.g * t.a + b.g * (1 - t.a), b: t.b * t.a + b.b * (1 - t.a) });
}

/** `from` moved `by` (0..1) toward `to`, per channel in sRGB. */
export function mix(from, to, by) {
  const f = parse(from);
  const t = parse(to);
  return format({ r: f.r + (t.r - f.r) * by, g: f.g + (t.g - f.g) * by, b: f.b + (t.b - f.b) * by });
}

const toLinear = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = v => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

/** WCAG 2.x relative luminance. */
export function luminance(colour) {
  const c = parse(colour);
  return 0.2126 * toLinear(c.r) + 0.7152 * toLinear(c.g) + 0.0722 * toLinear(c.b);
}

/** WCAG 2.x contrast ratio, 1..21. */
export function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** sRGB hex → OKLCH { l, c, h } (Oklab; h in degrees). */
export function oklch(colour) {
  const p = parse(colour);
  const r = toLinear(p.r);
  const g = toLinear(p.g);
  const b = toLinear(p.b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  let H = (Math.atan2(B, A) * 180) / Math.PI;
  if (H < 0) H += 360;
  return { l: L, c: Math.hypot(A, B), h: H };
}

/** OKLCH → sRGB channels before clamping (may be out of 0..1). */
function oklchToRgb({ l: L, c: C, h: H }) {
  const A = C * Math.cos((H * Math.PI) / 180);
  const B = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return {
    r: toGamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  };
}

const inGamut = c => [c.r, c.g, c.b].every(v => Number.isFinite(v) && v >= -1e-6 && v <= 1 + 1e-6);

/** OKLCH → hex; out of sRGB the chroma is reduced (binary search) at the same lightness and hue. */
export function fromOklch({ l, c, h }) {
  const L = Math.min(1, Math.max(0, l));
  const rgb = oklchToRgb({ l: L, c, h });
  if (inGamut(rgb)) return format(rgb);
  let lo = 0;
  let hi = c;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut(oklchToRgb({ l: L, c: mid, h }))) lo = mid;
    else hi = mid;
  }
  return format(oklchToRgb({ l: L, c: lo, h }));
}

/** OKLCH lightness distance, 0..1. */
export const lightnessDistance = (a, b) => Math.abs(oklch(a).l - oklch(b).l);

/** Lightness moved by `delta` in OKLCH, hue and chroma kept (chroma reduced only to stay in sRGB). */
export function shiftLightness(colour, delta) {
  const c = oklch(colour);
  return fromOklch({ l: c.l + delta, c: c.c, h: c.h });
}

/**
 * OKLCH lightness moves away from `background` in steps of `step` (hue and chroma kept; chroma reduced only where sRGB
 * cannot hold it) until the WCAG ratio is at least `min`. If black or white comes first, the walk is repeated toward
 * the other end, and the better of the two is taken. Returns { value, ratio, steps, direction } — `steps` 0 when the
 * colour already passed. Deterministic.
 */
export function raise(colour, background, min, step = 0.005) {
  const start = contrast(colour, background);
  if (start >= min) return { value: colour, ratio: start, steps: 0, direction: 0 };
  const base = oklch(colour);
  const bgL = oklch(background).l;
  const first = base.l > bgL || (base.l === bgL && bgL < 0.5) ? 1 : -1;
  let best = { value: colour, ratio: start, steps: 0, direction: 0 };
  for (const direction of [first, -first]) {
    for (let steps = 1; steps <= Math.ceil(1 / step); steps++) {
      const l = base.l + direction * steps * step;
      if (l < 0 || l > 1) break;
      const value = fromOklch({ l, c: base.c, h: base.h });
      const ratio = contrast(value, background);
      if (ratio >= min) return { value, ratio, steps, direction };
      if (ratio > best.ratio) best = { value, ratio, steps, direction };
    }
  }
  return best;
}

/** xterm's 256-colour table beyond the 16: the 6×6×6 cube and the 24 greys. */
export function xtermIndexed(index) {
  if (index >= 16 && index <= 231) {
    const i = index - 16;
    const level = v => (v === 0 ? 0 : 55 + v * 40);
    return format({ r: level(Math.floor(i / 36)) / 255, g: level(Math.floor(i / 6) % 6) / 255, b: level(i % 6) / 255 });
  }
  if (index >= 232 && index <= 255) {
    const v = (8 + (index - 232) * 10) / 255;
    return format({ r: v, g: v, b: v });
  }
  throw new Error(`not a cube or grey index: ${index}`);
}

/** '#rrggbb' → the xterm reply form 'rgb:rrrr/gggg/bbbb' (each byte repeated to 16 bits). */
export function xtermReply(colour) {
  const h = format(parse(colour)).slice(1);
  return `rgb:${h.slice(0, 2).repeat(2)}/${h.slice(2, 4).repeat(2)}/${h.slice(4, 6).repeat(2)}`;
}

export const round = (v, digits = 2) => Math.round(v * 10 ** digits) / 10 ** digits;
