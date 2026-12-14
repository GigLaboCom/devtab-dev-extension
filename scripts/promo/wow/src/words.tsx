import { SANS } from './brand';
import { ramp01 } from './fx';
import { fitText, measureText } from '@remotion/layout-utils';
import { useCurrentFrame } from 'remotion';
import type { Box, Format } from './layout';
import type { FC } from 'react';

// Words that catch fire: the big line (upper case, white-hot to orange) burns in from the bottom with a bright edge
// and a heat ripple that settles, the small line rises in after it, and at the end the big line burns away upwards.
// Flames rise behind the big line (fire.tsx: the box this file measures) and sparks fly off it (fx.tsx). The size is
// fitted to the band, so a longer language just gets smaller; every card holds at least its reading time.

export type Card = { big: string; small?: string };
export type WowWords = { cards: Record<string, Card> };

const BIG = { fontFamily: SANS, fontWeight: 600, letterSpacing: '-0.01em', textTransform: 'uppercase' as const };
const SMALL = { fontFamily: SANS, fontWeight: 500, letterSpacing: '0em' };

export const fitSmall = (text: string, width: number, max: number) =>
  Math.min(max, Math.floor(fitText({ text, withinWidth: width, ...SMALL, validateFontIsLoaded: true }).fontSize));

/** 15 characters a second and 600 ms to start, as the calm film and the tool pages read a caption. */
export const readingFrames = (card: Card, fps: number) =>
  Math.ceil((((card.big + (card.small ?? '')).length / 15) * 1000 + 600) / (1000 / fps));

export const cardLayout = (card: Card, fmt: Format, box: Box, scale = 1) => {
  const inner = box.w * 0.94;
  const bigSize = Math.min(
    fmt.bigMax * scale,
    Math.floor(fitText({ text: card.big, withinWidth: inner, ...BIG, validateFontIsLoaded: true }).fontSize),
  );
  const smallSize = card.small ? fitSmall(card.small, inner, fmt.smallMax * scale) : 0;
  const gap = card.small ? bigSize * 0.18 : 0;
  const blockH = bigSize + gap + smallSize * 1.15;
  const top = box.y + (box.h - blockH) / 2;
  const bigW = measureText({ text: card.big.toUpperCase(), fontSize: bigSize, ...BIG }).width;
  return {
    bigSize,
    smallSize,
    gap,
    top,
    big: { x: box.x + box.w / 2 - bigW / 2, y: top, w: bigW, h: bigSize },
  };
};

/** How strongly the big line burns at frame f: a flare as it ignites, then a steady low fire, out as it goes. */
export const burnOf = (f: number, from: number, to: number) => {
  if (f < from || f >= to) return 0;
  const flare = ramp01(f, from, from + 10) * (1 - ramp01(f, from + 12, from + 40));
  const steady = ramp01(f, from + 4, from + 20) * (1 - ramp01(f, to - 16, to));
  const outFlare = ramp01(f, to - 14, to - 6) * (1 - ramp01(f, to - 4, to));
  return Math.max(steady * 0.55, flare, outFlare * 0.9);
};

const counting = (text: string, p: number) => {
  const m = /^(\d+)/.exec(text);
  if (!m) return text;
  return String(Math.round(Number(m[1]) * p)) + text.slice(m[1].length);
};

export const BurnCard: FC<{
  id: string;
  card: Card;
  from: number;
  to: number;
  fmt: Format;
  box?: Box;
  scale?: number;
  count?: boolean;
}> = ({ id, card, from, to, fmt, box = fmt.band, scale = 1, count = false }) => {
  const frame = useCurrentFrame();
  if (frame < from || frame >= to) return null;
  const L = cardLayout(card, fmt, box, scale);
  const reveal = ramp01(frame, from, from + 22);
  const gone = ramp01(frame, to - 16, to);
  const ripple = (1 - ramp01(frame, from + 2, from + 20)) * 28;
  const small = ramp01(frame, from + 10, from + 26) * (1 - ramp01(frame, to - 12, to - 2));
  const text = count ? counting(card.big, ramp01(frame, from + 2, from + 40)) : card.big;
  // The burning front: from the bottom up as it comes, again from the bottom up as it goes.
  const inEdge = reveal * 125 - 12;
  const outEdge = gone * 125 - 12;
  const mask =
    gone > 0
      ? `linear-gradient(to top, transparent ${outEdge}%, #000 ${outEdge + 12}%)`
      : `linear-gradient(to top, #000 ${inEdge}%, transparent ${inEdge + 12}%)`;
  const edgeAt = gone > 0 ? outEdge + 6 : inEdge + 6;
  const edgeMask = `linear-gradient(to top, transparent ${edgeAt - 9}%, #000 ${edgeAt}%, transparent ${edgeAt + 9}%)`;
  const showEdge = (reveal > 0 && reveal < 1) || (gone > 0 && gone < 1);
  const filterId = `heat-${id}`;
  const bigStyle = {
    position: 'absolute' as const,
    left: 0,
    top: 0,
    width: '100%',
    fontSize: L.bigSize,
    lineHeight: 1,
    whiteSpace: 'nowrap' as const,
    textAlign: 'center' as const,
    ...BIG,
  };
  return (
    <>
      <svg width={0} height={0} style={{ position: 'absolute' }}>
        <filter id={filterId} x="-10%" y="-30%" width="120%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.05" numOctaves={2} seed={7} />
          <feDisplacementMap in="SourceGraphic" scale={ripple} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <div
        style={{
          position: 'absolute',
          left: box.x,
          top: L.top,
          width: box.w,
          height: L.bigSize,
          filter: ripple > 0.5 ? `url(#${filterId})` : undefined,
        }}>
        <div
          style={{
            ...bigStyle,
            backgroundImage: 'linear-gradient(180deg, #FFFDF5 0%, #FFE6A6 45%, #FFB04D 80%, #FF7A1F 100%)',
            backgroundClip: 'text',
            WebkitBackgroundClip: 'text',
            color: 'transparent',
            maskImage: mask,
            WebkitMaskImage: mask,
            filter: `drop-shadow(0 2px 2px rgba(20,6,0,0.85)) drop-shadow(0 0 ${L.bigSize * 0.18}px rgba(255,120,20,0.55))`,
          }}>
          {text}
        </div>
        {showEdge ? (
          <div
            style={{
              ...bigStyle,
              color: '#FFF7D6',
              maskImage: edgeMask,
              WebkitMaskImage: edgeMask,
              filter: `drop-shadow(0 0 ${L.bigSize * 0.1}px #FFB347) drop-shadow(0 0 ${L.bigSize * 0.25}px #FF6A00)`,
            }}>
            {text}
          </div>
        ) : null}
      </div>
      {card.small ? (
        <div
          style={{
            position: 'absolute',
            left: box.x,
            top: L.top + L.bigSize + L.gap,
            width: box.w,
            textAlign: 'center',
            fontSize: L.smallSize,
            lineHeight: 1.15,
            whiteSpace: 'nowrap',
            color: '#FFF8EE',
            opacity: small,
            transform: `translateY(${(1 - small) * L.smallSize * 0.5}px)`,
            textShadow: '0 2px 10px rgba(0,0,0,0.95), 0 0 24px rgba(0,0,0,0.8)',
            ...SMALL,
          }}>
          {card.small}
        </div>
      ) : null}
    </>
  );
};
