import { C } from './brand';
import { AbsoluteFill, interpolate, random, useCurrentFrame } from 'remotion';
import type { FC } from 'react';

// The film's heat: a glowing ground, embers that rise, a flash and a shake on every hit. Everything is a function of
// the frame (seeded random), so every render and every format is the same film.

/** How hard the last hit still rings at frame f: 1 on the hit, falling to 0 over `len` frames. */
export const ring = (hits: readonly number[], f: number, len: number) => {
  let v = 0;
  for (const h of hits) if (f >= h && f < h + len) v = Math.max(v, 1 - (f - h) / len);
  return v;
};

export const shakeOf = (hits: readonly number[], f: number, amp: number) => {
  let x = 0;
  let y = 0;
  for (const h of hits) {
    const d = f - h;
    if (d < 0 || d > 9) continue;
    const a = amp * Math.exp(-d / 2.6);
    x += a * Math.sin(d * 2.4 + h);
    y += a * Math.cos(d * 3.3 + h * 0.7);
  }
  return { x, y };
};

export const Ground: FC<{ heat: number }> = ({ heat }) => {
  const f = useCurrentFrame();
  const a = 0.16 + 0.22 * heat;
  const x1 = 20 + 8 * Math.sin(f / 37);
  const x2 = 78 + 8 * Math.cos(f / 41);
  return (
    <AbsoluteFill
      style={{
        background: [
          `radial-gradient(ellipse 60% 50% at ${x1}% 30%, rgba(0,229,255,${a}) 0%, transparent 60%)`,
          `radial-gradient(ellipse 55% 60% at ${x2}% 70%, rgba(42,245,152,${a}) 0%, transparent 60%)`,
          `radial-gradient(ellipse 50% 40% at 50% 105%, rgba(180,255,57,${a * 1.2}) 0%, transparent 65%)`,
          C.ground,
        ].join(','),
      }}
    />
  );
};

const EMBER_COLOURS = [C.lime, C.green, C.lime, C.cyan, C.ember];

/** Sparks rising from the bottom; `boost` (0..1) makes them faster, bigger and brighter for a moment. */
export const Embers: FC<{ W: number; H: number; count?: number; boost: number }> = ({ W, H, count = 70, boost }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'screen' }}>
      {Array.from({ length: count }, (_, i) => {
        const speed = (2.2 + random(`s${i}`) * 5) * (1 + boost * 1.5);
        const span = H + 160;
        const y = H + 60 - ((f * speed + random(`o${i}`) * span) % span);
        const x = random(`x${i}`) * W + Math.sin(f / (9 + random(`p${i}`) * 14) + i) * (18 + random(`a${i}`) * 30);
        const size = (2 + random(`z${i}`) * 5) * (1 + boost * 0.8);
        const life = 1 - (H + 60 - y) / span;
        const flicker = 0.55 + 0.45 * Math.sin(f * (0.5 + random(`f${i}`)) + i);
        const colour = EMBER_COLOURS[Math.floor(random(`c${i}`) * EMBER_COLOURS.length)];
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: size,
              height: size,
              borderRadius: '50%',
              background: colour,
              opacity: Math.max(0, life) * flicker * (0.45 + 0.55 * boost),
              boxShadow: `0 0 ${size * 3}px ${size}px ${colour}`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/** A white-hot flash on a hit, gone in a few frames. */
export const Flash: FC<{ hits: readonly number[] }> = ({ hits }) => {
  const f = useCurrentFrame();
  const v = ring(hits, f, 4);
  if (v <= 0) return null;
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse at center, rgba(255,255,255,${0.42 * v}) 0%, rgba(180,255,57,${0.22 * v}) 55%, rgba(0,229,255,${0.1 * v}) 100%)`,
        mixBlendMode: 'screen',
      }}
    />
  );
};

/** A diagonal streak of light across the frame, from `at` for `len` frames. */
export const Streak: FC<{ at: number; len?: number; W: number; H: number }> = ({ at, len = 8, W, H }) => {
  const f = useCurrentFrame();
  if (f < at || f > at + len) return null;
  const p = interpolate(f, [at, at + len], [-0.4, 1.4]);
  return (
    <div
      style={{
        position: 'absolute',
        left: p * W - W * 0.2,
        top: -H * 0.25,
        width: W * 0.18,
        height: H * 1.5,
        transform: 'rotate(18deg)',
        background: `linear-gradient(90deg, transparent, rgba(180,255,57,0.35), rgba(255,255,255,0.55), rgba(0,229,255,0.3), transparent)`,
        mixBlendMode: 'screen',
        filter: 'blur(6px)',
      }}
    />
  );
};

export const Vignette: FC = () => (
  <AbsoluteFill
    style={{
      background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.55) 100%)',
      pointerEvents: 'none',
    }}
  />
);
