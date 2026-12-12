import { C, GRADIENT, SANS } from './brand';
import { fitText } from '@remotion/layout-utils';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Box, Format } from './layout';
import type { FC } from 'react';

// Kinetic words: a card of one big line (upper case, the mark's gradient, glowing) and an optional small one. It slams
// in — from large and blurred to its size with a spring that overshoots — rings with a colour split for a few frames,
// and leaves fast when the next card comes. The size is fitted to the band, so a longer language just gets smaller.

export type Card = { big: string; small?: string };
export type WowWords = { cards: Record<string, Card> };

const BIG = { fontFamily: SANS, fontWeight: 600, letterSpacing: '-0.02em', textTransform: 'uppercase' as const };
const SMALL = { fontFamily: SANS, fontWeight: 500, letterSpacing: '0em' };

export const fitBig = (text: string, width: number, max: number) =>
  Math.min(max, Math.floor(fitText({ text, withinWidth: width, ...BIG, validateFontIsLoaded: true }).fontSize));
export const fitSmall = (text: string, width: number, max: number) =>
  Math.min(max, Math.floor(fitText({ text, withinWidth: width, ...SMALL, validateFontIsLoaded: true }).fontSize));

/** A number at the start of the big line counts up as it lands ("40+ tools" → 0+ … 40+). */
const counting = (text: string, p: number) => {
  const m = /^(\d+)/.exec(text);
  if (!m) return text;
  return String(Math.round(Number(m[1]) * Math.min(1, p))) + text.slice(m[1].length);
};

export const Slam: FC<{
  card: Card;
  from: number;
  to: number;
  fmt: Format;
  box?: Box;
  scale?: number;
  count?: boolean;
}> = ({ card, from, to, fmt, box = fmt.band, scale = 1, count = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const f = frame - from;
  if (frame < from || frame >= to) return null;
  const inner = box.w * 0.96;
  const bigSize = fitBig(card.big, inner, fmt.bigMax * scale);
  const smallSize = card.small ? fitSmall(card.small, inner, fmt.smallMax * scale) : 0;
  const land = spring({ frame: f, fps, config: { stiffness: 260, damping: 13, mass: 0.6 } });
  const small = spring({ frame: f - 5, fps, config: { stiffness: 220, damping: 16, mass: 0.6 } });
  const out = interpolate(frame, [to - 4, to], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const split = Math.max(0, 1 - f / 9) * 10;
  const bigScale = interpolate(land, [0, 1], [2.1, 1]) * (1 + out * 0.25);
  const blur = Math.max(0, (1 - land) * 22) + out * 12;
  const opacity = Math.min(1, f / 2.5) * (1 - out);
  const text = count ? counting(card.big, (f + 1) / 14) : card.big;
  const underline = interpolate(f, [3, 11], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div
      style={{
        position: 'absolute',
        left: box.x,
        top: box.y,
        width: box.w,
        height: box.h,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: bigSize * 0.2 + smallSize * 0.15,
        opacity,
      }}>
      <div
        style={{
          position: 'relative',
          fontSize: bigSize,
          lineHeight: 1,
          whiteSpace: 'nowrap',
          transform: `scale(${bigScale})`,
          filter: `blur(${blur}px)`,
          ...BIG,
        }}>
        {/* The colour split: a cyan and a lime copy that ring out of place for a few frames after the hit. */}
        {split > 0.5 ? (
          <>
            <span style={{ position: 'absolute', left: -split, top: 0, color: C.cyan, opacity: 0.7 }}>{text}</span>
            <span style={{ position: 'absolute', left: split, top: 0, color: C.ember, opacity: 0.5 }}>{text}</span>
          </>
        ) : null}
        <span
          style={{
            position: 'relative',
            backgroundImage: GRADIENT,
            backgroundClip: 'text',
            WebkitBackgroundClip: 'text',
            color: 'transparent',
            filter: `drop-shadow(0 0 ${bigSize * 0.12}px rgba(42,245,152,0.55)) drop-shadow(0 0 ${bigSize * 0.3}px rgba(180,255,57,0.25))`,
          }}>
          {text}
        </span>
        <div
          style={{
            position: 'absolute',
            left: '50%',
            bottom: -bigSize * 0.12,
            width: `${underline * 100}%`,
            height: Math.max(4, bigSize * 0.045),
            transform: 'translateX(-50%)',
            borderRadius: 4,
            background: GRADIENT,
            boxShadow: `0 0 ${bigSize * 0.2}px rgba(180,255,57,0.8)`,
          }}
        />
      </div>
      {card.small ? (
        <div
          style={{
            fontSize: smallSize,
            lineHeight: 1.1,
            whiteSpace: 'nowrap',
            color: C.white,
            opacity: Math.min(1, Math.max(0, small)),
            transform: `translateY(${(1 - small) * smallSize * 0.8}px)`,
            textShadow: '0 2px 18px rgba(0,0,0,0.8)',
            ...SMALL,
          }}>
          {card.small}
        </div>
      ) : null}
    </div>
  );
};
