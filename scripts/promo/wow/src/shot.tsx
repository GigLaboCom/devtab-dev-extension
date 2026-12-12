import { C } from './brand';
import { createContext, useContext } from 'react';
import { Easing, Img, staticFile, useCurrentFrame } from 'remotion';
import type { Box, Format } from './layout';
import type { FC, ReactNode } from 'react';

// A shot: one of the product's real pictures (2880×1800) seen through the card, with one slow camera move — a push in,
// a pull out or a drift — from the first key to the last, eased in and out. A key names a point of the picture
// (cx, cy) and how much of its width the card shows: `w` in a landscape frame, `pw` in a portrait one (narrower, so
// the UI stays readable on a phone; `pcx`, `pcy` move the centre there), `sw` in the square one.

export type Key = {
  f: number;
  cx: number;
  cy: number;
  w: number;
  pw?: number;
  sw?: number;
  pcx?: number;
  pcy?: number;
};

const EASE = Easing.bezier(0.45, 0, 0.55, 1);

export type Film = { width: number; height: number; frames: { t: number; file: string }[] };
export type Films = Record<string, Film>;
export const FilmsContext = createContext<Films>({});

const widthFor = (k: Key, fmt: Format) =>
  fmt.orient === 'port' ? (k.pw ?? k.w * 0.6) : fmt.orient === 'square' ? (k.sw ?? (k.pw ?? k.w * 0.6) * 1.1) : k.w;
const centreFor = (k: Key, fmt: Format) =>
  fmt.orient === 'land' ? { cx: k.cx, cy: k.cy } : { cx: k.pcx ?? k.cx, cy: k.pcy ?? k.cy };

export const cameraAt = (keys: readonly Key[], f: number, fmt: Format) => {
  const a = keys[0];
  const b = keys[keys.length - 1];
  const t = EASE(Math.min(1, Math.max(0, (f - a.f) / Math.max(1, b.f - a.f))));
  const ca = centreFor(a, fmt);
  const cb = centreFor(b, fmt);
  const wa = Math.log(widthFor(a, fmt));
  const wb = Math.log(widthFor(b, fmt));
  return { cx: ca.cx + (cb.cx - ca.cx) * t, cy: ca.cy + (cb.cy - ca.cy) * t, w: Math.exp(wa + (wb - wa) * t) };
};

export type Source = { still: string } | { film: string; ms: (f: number) => number };

const pick = (film: Film, ms: number) => {
  let file = film.frames[0].file;
  for (const fr of film.frames) {
    if (fr.t > ms) break;
    file = fr.file;
  }
  return file;
};

/** The picture inside a box, under the camera; `opacity` and `dim` for dissolves and for the keys' backdrop. */
export const Shot: FC<{ src: Source; keys: readonly Key[]; fmt: Format; box: Box; opacity?: number; dim?: number }> = ({
  src,
  keys,
  fmt,
  box,
  opacity = 1,
  dim = 0,
}) => {
  const f = useCurrentFrame();
  const films = useContext(FilmsContext);
  const cam = cameraAt(keys, f, fmt);
  const s = box.w / cam.w;
  const left = box.w / 2 - cam.cx * s;
  const top = box.h / 2 - cam.cy * s;
  const url =
    'still' in src
      ? staticFile(`still/${src.still}.png`)
      : staticFile(`film/${src.film}/${pick(films[src.film], src.ms(f))}`);
  return (
    <div style={{ position: 'absolute', inset: 0, opacity }}>
      <Img
        src={url}
        style={{
          position: 'absolute',
          left,
          top,
          width: 2880,
          height: 1800,
          transform: `scale(${s})`,
          transformOrigin: '0 0',
          filter: dim ? `brightness(${1 - dim * 0.7}) blur(${dim * 3}px)` : undefined,
        }}
      />
    </div>
  );
};

/** The floating card: a rounded window with a slowly turning border of fire and the mark's cyan, and a warm glow. */
export const Card: FC<{ fmt: Format; opacity: number; lift: number; children: ReactNode }> = ({
  fmt,
  opacity,
  lift,
  children,
}) => {
  const f = useCurrentFrame();
  const { card } = fmt;
  const turn = f * 1.2;
  return (
    <div
      style={{
        position: 'absolute',
        left: card.x - 3,
        top: card.y - 3 + lift,
        width: card.w + 6,
        height: card.h + 6,
        borderRadius: 30,
        padding: 3,
        opacity,
        background: `conic-gradient(from ${turn}deg, #FF6A00, #FFC24B, #FFF1C2, ${C.cyan}, ${C.green}, #FFC24B, #FF6A00)`,
        boxShadow: '0 0 40px 6px rgba(255,120,30,0.45), 0 0 120px 30px rgba(255,90,10,0.18)',
      }}>
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          borderRadius: 27,
          overflow: 'hidden',
          background: C.tile,
        }}>
        {children}
      </div>
    </div>
  );
};
