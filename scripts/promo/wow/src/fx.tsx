import { C } from './brand';
import { AbsoluteFill, interpolate, random, useCurrentFrame } from 'remotion';
import type { FC } from 'react';

// Embers, bursts of sparks and light rays: everything a function of the frame (seeded random), no jitter.

const EMBERS = ['#FFB347', '#FF8A1F', '#FFD36B', '#FF6A00', '#FFE7A3', C.cyan, '#FFB347', C.lime];

/** Sparks rising from the fire, swaying; `strength` scales how bright they burn. */
export const Embers: FC<{ W: number; H: number; count?: number; strength?: number }> = ({
  W,
  H,
  count = 110,
  strength = 1,
}) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'screen' }}>
      {Array.from({ length: count }, (_, i) => {
        const speed = 1.6 + random(`s${i}`) * 3.4;
        const span = H + 200;
        const rise = (f * speed + random(`o${i}`) * span) % span;
        const y = H + 80 - rise;
        const sway = Math.sin(f / (14 + random(`p${i}`) * 18) + i) * (20 + random(`a${i}`) * 40);
        const x = random(`x${i}`) * W + sway + rise * (random(`d${i}`) - 0.5) * 0.25;
        const size = 1.5 + random(`z${i}`) * 4.5;
        const life = Math.max(0, 1 - rise / span);
        const flicker = 0.6 + 0.4 * Math.sin(f * (0.25 + random(`f${i}`) * 0.3) + i);
        const colour = EMBERS[Math.floor(random(`c${i}`) * EMBERS.length)];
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
              opacity: life * flicker * Math.min(1, strength),
              boxShadow: `0 0 ${size * 4}px ${size * 1.2}px ${colour}`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/** A burst of sparks from a point at frame `at`: they fly out, slow down, drift up and burn out. */
export const Burst: FC<{ x: number; y: number; at: number; count?: number; spread?: number; seed?: string }> = ({
  x,
  y,
  at,
  count = 70,
  spread = 1,
  seed = 'b',
}) => {
  const f = useCurrentFrame() - at;
  if (f < 0 || f > 75) return null;
  const t = f / 30;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'screen' }}>
      {Array.from({ length: count }, (_, i) => {
        const a = random(`${seed}a${i}`) * Math.PI * 2;
        const v = (160 + random(`${seed}v${i}`) * 480) * spread;
        const drag = 1 - Math.exp(-t * 2.2);
        const px = x + (Math.cos(a) * v * drag) / 2.2;
        const py = y + (Math.sin(a) * v * 0.6 * drag) / 2.2 - 80 * t * t;
        const life = 1 - f / (45 + random(`${seed}l${i}`) * 30);
        if (life <= 0) return null;
        const size = 2 + random(`${seed}z${i}`) * 4;
        const colour = EMBERS[Math.floor(random(`${seed}c${i}`) * 5)];
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: px,
              top: py,
              width: size,
              height: size,
              borderRadius: '50%',
              background: colour,
              opacity: life,
              boxShadow: `0 0 ${size * 4}px ${size}px ${colour}`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/** Volumetric light rays from (x, y), turning slowly. */
export const Rays: FC<{ x: number; y: number; r: number; strength: number }> = ({ x, y, r, strength }) => {
  const f = useCurrentFrame();
  const layer = (turn: number, step: number, colour: string) => (
    <div
      style={{
        position: 'absolute',
        left: x - r,
        top: y - r,
        width: r * 2,
        height: r * 2,
        borderRadius: '50%',
        background: `repeating-conic-gradient(from ${turn}deg at 50% 50%, ${colour} 0deg, transparent ${step * 0.4}deg, transparent ${step}deg)`,
        maskImage: 'radial-gradient(circle, #000 0%, rgba(0,0,0,0.55) 28%, transparent 70%)',
        WebkitMaskImage: 'radial-gradient(circle, #000 0%, rgba(0,0,0,0.55) 28%, transparent 70%)',
        filter: 'blur(9px)',
      }}
    />
  );
  return (
    <AbsoluteFill style={{ mixBlendMode: 'screen', opacity: strength, pointerEvents: 'none' }}>
      {layer(f * 0.22, 13, 'rgba(255,196,110,0.34)')}
      {layer(-f * 0.15 + 7, 19, 'rgba(255,140,40,0.26)')}
      {layer(f * 0.09 + 3, 29, 'rgba(0,229,255,0.18)')}
    </AbsoluteFill>
  );
};

export const Vignette: FC = () => (
  <AbsoluteFill
    style={{
      background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.5) 100%)',
      pointerEvents: 'none',
    }}
  />
);

const smooth = (t: number) => t * t * (3 - 2 * t);

/** 0 → 1 at `at` → 0, smooth, over `len` frames: the strength of a wipe. */
export const pulse = (f: number, at: number, len: number) =>
  interpolate(f, [at - len / 2, at, at + len / 2], [0, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: smooth,
  });

/** 0 → 1 from `a` to `b`, smooth. */
export const ramp01 = (f: number, a: number, b: number) =>
  interpolate(f, [a, b], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: smooth });
