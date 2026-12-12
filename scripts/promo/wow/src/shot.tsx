import { C } from './brand';
import { createContext, useContext } from 'react';
import { Easing, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import type { Box, Format } from './layout';
import type { FC } from 'react';

// A shot: one of the product's real pictures in a glowing window, seen through a camera that whips, punches and
// drifts between keyframes. A keyframe names a point of the picture (cx, cy, in its own pixels, 2880×1800) and how
// much of its width the stage shows — `w` in a landscape frame, `pw` in a portrait one (narrower, so the UI stays
// readable on a phone), `sw` in the square one.

export type Ease = 'whip' | 'punch' | 'drift' | 'cut';
export type Key = {
  f: number;
  cx: number;
  cy: number;
  w: number;
  pw?: number;
  sw?: number;
  /** Another centre for the portrait and square frames, where less of the width fits. */
  pcx?: number;
  pcy?: number;
  ease?: Ease;
};

const EASES: Record<Exclude<Ease, 'cut'>, (t: number) => number> = {
  whip: Easing.bezier(0.8, 0, 0.12, 1),
  punch: Easing.bezier(0.2, 1.45, 0.35, 1),
  drift: Easing.bezier(0.33, 0, 0.67, 1),
};

export type Film = { width: number; height: number; frames: { t: number; file: string }[] };
export type Films = Record<string, Film>;
export const FilmsContext = createContext<Films>({});

const widthFor = (k: Key, fmt: Format) =>
  fmt.orient === 'port' ? (k.pw ?? k.w * 0.6) : fmt.orient === 'square' ? (k.sw ?? (k.pw ?? k.w * 0.6) * 1.15) : k.w;

const centreFor = (k: Key, fmt: Format) =>
  fmt.orient === 'land' ? { cx: k.cx, cy: k.cy } : { cx: k.pcx ?? k.cx, cy: k.pcy ?? k.cy };

/** The camera at frame f: centre and width of the picture's part on the stage. */
export const cameraAt = (keys: readonly Key[], f: number, fmt: Format) => {
  if (f <= keys[0].f) return { ...centreFor(keys[0], fmt), w: widthFor(keys[0], fmt) };
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (f > b.f) continue;
    const ease = b.ease ?? 'whip';
    const t = ease === 'cut' ? 1 : EASES[ease]((f - a.f) / (b.f - a.f));
    const wa = Math.log(widthFor(a, fmt));
    const wb = Math.log(widthFor(b, fmt));
    const ca = centreFor(a, fmt);
    const cb = centreFor(b, fmt);
    return { cx: ca.cx + (cb.cx - ca.cx) * t, cy: ca.cy + (cb.cy - ca.cy) * t, w: Math.exp(wa + (wb - wa) * t) };
  }
  const z = keys[keys.length - 1];
  return { ...centreFor(z, fmt), w: widthFor(z, fmt) };
};

type Source = { still: string } | { film: string; ms: (f: number) => number };

const pick = (film: Film, ms: number) => {
  let file = film.frames[0].file;
  for (const fr of film.frames) {
    if (fr.t > ms) break;
    file = fr.file;
  }
  return file;
};

export const Shot: FC<{
  src: Source;
  keys: readonly Key[];
  fmt: Format;
  stage?: Box;
  dim?: number;
  blurScale?: number;
}> = ({ src, keys, fmt, stage = fmt.stage, dim = 0, blurScale = 1 }) => {
  const f = useCurrentFrame();
  const films = useContext(FilmsContext);
  const IW = 2880;
  const IH = 1800;
  const cam = cameraAt(keys, f, fmt);
  const prev = cameraAt(keys, f - 1, fmt);
  const s = stage.w / cam.w;
  const sp = stage.w / prev.w;
  const left = stage.x + stage.w / 2 - cam.cx * s;
  const top = stage.y + stage.h / 2 - cam.cy * s;
  // Motion blur, roughly: how far the picture moved on screen since the last frame.
  const moved =
    Math.hypot(cam.cx * s - prev.cx * sp, cam.cy * s - prev.cy * sp) + Math.abs(Math.log(s / sp)) * stage.w * 0.6;
  const blur = Math.min(10, Math.max(0, (moved - 8) / 12)) * blurScale;
  const url =
    'still' in src
      ? staticFile(`still/${src.still}.png`)
      : staticFile(`film/${src.film}/${pick(films[src.film], src.ms(f))}`);
  const glow = 1 - Math.min(1, blur / 10) * 0.4;
  return (
    <div
      style={{
        position: 'absolute',
        left,
        top,
        width: IW,
        height: IH,
        transform: `scale(${s})`,
        transformOrigin: '0 0',
        borderRadius: 34,
        overflow: 'hidden',
        boxShadow: `0 0 0 4px rgba(42,245,152,${0.55 * glow}), 0 0 60px 8px rgba(0,229,255,${0.28 * glow}), 0 0 160px 30px rgba(180,255,57,${0.12 * glow})`,
        filter: `${blur > 0.3 ? `blur(${blur / s}px) ` : ''}brightness(${1 - dim * 0.65})`,
        background: C.tile,
      }}>
      <Img src={url} style={{ width: IW, height: IH, display: 'block' }} />
    </div>
  );
};

/** Darkens the bottom (landscape) or top (portrait, square) where the words stand. */
export const Scrim: FC<{ fmt: Format; strength?: number }> = ({ fmt, strength = 1 }) => {
  const { band, H } = fmt;
  const fromTop = band.y < H / 2;
  const edge = fromTop ? band.y + band.h + 40 : band.y - 60;
  const stops = fromTop
    ? `rgba(6,8,12,${0.92 * strength}) 0px, rgba(6,8,12,${0.85 * strength}) ${edge - 80}px, rgba(6,8,12,0) ${edge}px`
    : `rgba(6,8,12,0) ${edge}px, rgba(6,8,12,${0.85 * strength}) ${edge + 90}px, rgba(6,8,12,${0.94 * strength}) ${H}px`;
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background: `linear-gradient(180deg, ${stops})`,
        opacity: interpolate(strength, [0, 1], [0, 1]),
      }}
    />
  );
};
