import { C, fontsReady, GRADIENT, MONO, SANS } from './brand';
import { Fire } from './fire';
import { Burst, Embers, pulse, ramp01, Rays, Vignette } from './fx';
import { FORMATS } from './layout';
import { Card as Window, FilmsContext, Shot } from './shot';
import { BurnCard, burnOf, cardLayout, fitSmall, readingFrames } from './words';
import { useEffect, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import type { Box as FireBox } from './fire';
import type { Box, Format, FormatId } from './layout';
import type { Films, Key, Source } from './shot';
import type { Card, WowWords } from './words';
import type { FC } from 'react';

// The wow film, second cut: about 35 s, calm. Each scene holds long enough to read its words and see the product;
// the camera makes one slow move per shot; scenes change through a fire wipe; fire is everywhere around the product's
// real pixels and never over them or over the words. Scenes (frames at 30 fps):
//    0  shell    the card rises out of the flames: the terminal live — "Your shell", "Split panes"
//  160  review   the agent's diff, then the chunks and the commit — "Review", "Pick the chunks", "Commit" (sparks)
//  370  log      git log with its branches, then blame — "Git log / branches and blame"
//  510  palette  ⇧ ⇧ pressed, the palette over the terminal finds JWT — "Shift Shift"
//  680  jwt      a token pasted, its payload decoded — "Paste a token"
//  800  tools    a wall of the real tool list behind "40+ tools / all offline" (sparks)
//  910  end      the mark rises out of the flames under rays of light; DevTab.Dev, the store, devtab.dev
export const FPS = 30;
export const DURATION = 1040;
const WIPES = [160, 370, 510, 800, 910];
const WIPE_LEN = 34;

/** The words' cards and when each burns: [id, from, to]. calculateMetadata checks each holds its reading time. */
export const CARDS: [string, number, number][] = [
  ['shell', 10, 92],
  ['split', 92, 146],
  ['review', 174, 262],
  ['chunks', 262, 314],
  ['commit', 314, 358],
  ['log', 382, 498],
  ['palette', 522, 668],
  ['jwt', 692, 788],
  ['tools', 812, 900],
];

export const checkHolds = (cards: Record<string, Card>) =>
  CARDS.flatMap(([id, from, to]) => {
    const card = cards[id];
    if (!card) return [`no wow.cards.${id}`];
    const need = readingFrames(card, FPS);
    return to - from < need ? [`${id}: shown ${to - from} frames, reading needs ${need}`] : [];
  });

type Cut = { from: number; to: number; fade: number; src: Source; keys: Key[]; dim?: number };

const ramp = (frames: number[], ms: number[]) => (f: number) =>
  interpolate(f, frames, ms, { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

// What the card shows, shot by shot; consecutive shots dissolve over `fade` frames.
const CUTS: Cut[] = [
  {
    from: 0,
    to: 160,
    fade: 0,
    src: { film: 'terminal', ms: ramp([0, 160], [4300, 12600]) },
    keys: [
      { f: 0, cx: 1150, cy: 360, w: 1450, pw: 900, pcx: 1100, pcy: 400 },
      { f: 160, cx: 1500, cy: 480, w: 2300, pw: 1150, pcx: 1250, pcy: 470 },
    ],
  },
  {
    from: 160,
    to: 280,
    fade: 0,
    src: { still: 'projects-review' },
    keys: [
      { f: 160, cx: 2120, cy: 760, w: 2000, pw: 1150, pcx: 2150 },
      { f: 280, cx: 2300, cy: 980, w: 1300, pw: 780, pcx: 2300 },
    ],
  },
  {
    from: 262,
    to: 370,
    fade: 16,
    src: { still: 'projects-review' },
    keys: [
      { f: 262, cx: 940, cy: 980, w: 1300, pw: 720, pcx: 930 },
      { f: 370, cx: 950, cy: 1230, w: 1150, pw: 660, pcx: 950 },
    ],
  },
  {
    from: 370,
    to: 455,
    fade: 0,
    src: { still: 'projects-log' },
    keys: [
      { f: 370, cx: 1640, cy: 1250, w: 2100, pw: 1000, pcx: 1620, pcy: 1500 },
      { f: 455, cx: 1600, cy: 1570, w: 1400, pw: 760, pcx: 1600, pcy: 1640 },
    ],
  },
  {
    from: 440,
    to: 510,
    fade: 16,
    src: { still: 'projects-blame' },
    keys: [
      { f: 440, cx: 1650, cy: 620, w: 1900, pw: 1100, pcx: 1600 },
      { f: 510, cx: 1620, cy: 680, w: 1450, pw: 860, pcx: 1560 },
    ],
  },
  {
    from: 510,
    to: 566,
    fade: 0,
    dim: 0.75,
    src: { film: 'tools', ms: () => 848 },
    keys: [
      { f: 510, cx: 1440, cy: 700, w: 2600, pw: 1500 },
      { f: 566, cx: 1440, cy: 640, w: 2400, pw: 1400 },
    ],
  },
  {
    from: 552,
    to: 626,
    fade: 14,
    src: { film: 'tools', ms: ramp([552, 626], [2031, 2700]) },
    keys: [
      { f: 552, cx: 1440, cy: 760, w: 2100, pw: 1150, pcx: 1250 },
      { f: 626, cx: 1440, cy: 640, w: 1750, pw: 980, pcx: 1180 },
    ],
  },
  {
    from: 612,
    to: 694,
    fade: 14,
    src: { film: 'tools', ms: () => 3264 },
    keys: [
      { f: 612, cx: 1440, cy: 380, w: 1700, pw: 980, pcx: 1200 },
      { f: 694, cx: 1440, cy: 330, w: 1500, pw: 880, pcx: 1200 },
    ],
  },
  {
    from: 680,
    to: 800,
    fade: 14,
    src: { still: 'palette' },
    keys: [
      { f: 680, cx: 1440, cy: 680, w: 1800, pw: 1000, pcx: 1200 },
      { f: 800, cx: 1760, cy: 1330, w: 1250, pw: 720, pcx: 1760 },
    ],
  },
];

export type WowProps = {
  lang: string;
  format: FormatId;
  words: { wow: WowWords; film: { outro: string; outroChips: string } } | null;
  films: Films | null;
};

const Keycap: FC<{ x: number; y: number; size: number; at: number; press: number }> = ({ x, y, size, at, press }) => {
  const f = useCurrentFrame();
  const show = ramp01(f, at, at + 12);
  const down = ramp01(f, press, press + 4) * (1 - ramp01(f, press + 6, press + 12));
  return (
    <div
      style={{
        position: 'absolute',
        left: x - size / 2,
        top: y - size / 2 + (1 - show) * 30,
        width: size,
        height: size,
        borderRadius: size * 0.2,
        opacity: show,
        background: 'linear-gradient(180deg, #232B38, #0E131B)',
        boxShadow: `0 0 0 ${size * 0.02}px #FFB347, 0 ${size * 0.05 * (1 - down)}px 0 #05070A, 0 0 ${size * (0.3 + down * 0.5)}px rgba(255,130,30,${0.45 + down * 0.4})`,
        transform: `translateY(${down * size * 0.04}px) scale(${1 - down * 0.05})`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#FFF6E2',
        fontFamily: SANS,
        fontWeight: 600,
        fontSize: size * 0.55,
      }}>
      ⇧
    </div>
  );
};

const ToolWall: FC<{ fmt: Format; from: number }> = ({ fmt, from }) => {
  const f = useCurrentFrame() - from;
  // The real tool list of the sidebar (tools-jwt.png): x 40–620, y 200–1380 at 2880×1800.
  const CROP = { x: 40, y: 200, w: 580, h: 1180 };
  const cols = fmt.orient === 'land' ? 6 : 4;
  const colW = (fmt.W * 1.3) / cols;
  const k = colW / CROP.w;
  const tile = CROP.h * k;
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        opacity: 0.42 * ramp01(f, 0, 20),
        maskImage: 'radial-gradient(ellipse at center, #000 20%, transparent 75%)',
        WebkitMaskImage: 'radial-gradient(ellipse at center, #000 20%, transparent 75%)',
      }}>
      <div
        style={{
          position: 'absolute',
          left: -fmt.W * 0.15,
          top: -fmt.H * 0.2,
          width: fmt.W * 1.3,
          height: fmt.H * 1.4,
          display: 'flex',
          transform: `rotate(-8deg) scale(${interpolate(f, [0, 110], [1.12, 1.02])})`,
        }}>
        {Array.from({ length: cols }, (_, c) => {
          const speed = (c % 2 ? -1 : 1) * (1.6 + (c % 3) * 0.7);
          const off = (((f * speed + c * 311) % tile) + tile) % tile;
          return (
            <div key={c} style={{ position: 'relative', width: colW, height: '100%', overflow: 'hidden' }}>
              {[-1, 0, 1, 2].map(r => (
                <div
                  key={r}
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: r * tile + off - tile,
                    width: colW,
                    height: tile,
                    overflow: 'hidden',
                  }}>
                  <Img
                    src={staticFile('still/tools-jwt.png')}
                    style={{
                      position: 'absolute',
                      left: -CROP.x * k,
                      top: -CROP.y * k,
                      width: 2880 * k,
                      height: 1800 * k,
                    }}
                  />
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
};

const markup = (html: string) =>
  html.split(/(<span class="grad">.*?<\/span>)/).map((part, i) => {
    const m = /^<span class="grad">(.*)<\/span>$/.exec(part);
    return m ? (
      <span
        key={i}
        style={{
          backgroundImage: GRADIENT,
          backgroundClip: 'text',
          WebkitBackgroundClip: 'text',
          color: 'transparent',
        }}>
        {m[1]}
      </span>
    ) : (
      <span key={i}>{part}</span>
    );
  });
const plain = (html: string) => html.replace(/<[^>]+>/g, '');

/** Where the end card's mark stands: rays and flames come from there. */
const endLayout = (fmt: Format) => {
  const unit = fmt.orient === 'land' ? 1 : fmt.orient === 'port' ? 1.25 : 0.95;
  const mark = 220 * unit;
  const markY = fmt.H * (fmt.orient === 'port' ? 0.33 : 0.27);
  return { unit, mark, markY };
};

const End: FC<{ fmt: Format; from: number; outro: string; chips: string }> = ({ fmt, from, outro, chips }) => {
  const f = useCurrentFrame() - from;
  const { unit, mark, markY } = endLayout(fmt);
  const rise = ramp01(f, 12, 56);
  const name = ramp01(f, 40, 60);
  const line = ramp01(f, 54, 74);
  const chip = ramp01(f, 66, 84);
  const width = fmt.W * 0.88;
  const lineSize = fitSmall(plain(outro), width, 74 * unit);
  const chipSize = fitSmall(chips, width, 38 * unit);
  const nameSize = fitSmall('DevTab.Dev', width, 140 * unit);
  // The site's address typed out (TypewriterText of the VoxWrite package, made a function of the frame here).
  const site = 'devtab.dev';
  const typed = site.slice(0, Math.max(0, Math.floor((f - 80) * 0.5)));
  const shadow = '0 2px 12px rgba(0,0,0,0.95), 0 0 30px rgba(0,0,0,0.7)';
  return (
    <AbsoluteFill>
      <Img
        src={staticFile('mark.svg')}
        style={{
          position: 'absolute',
          left: fmt.W / 2 - mark / 2,
          top: markY - mark / 2 + (1 - rise) * 160 * unit,
          width: mark,
          height: mark,
          opacity: rise,
          filter: `blur(${(1 - rise) * 14}px) drop-shadow(0 0 ${40 * unit}px rgba(255,150,40,0.75))`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 0,
          width: fmt.W,
          top: markY + mark / 2 + 30 * unit,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 22 * unit,
        }}>
        <div
          style={{
            fontFamily: SANS,
            fontWeight: 600,
            fontSize: nameSize,
            lineHeight: 1,
            color: C.white,
            opacity: name,
            transform: `translateY(${(1 - name) * 24}px)`,
            textShadow: `${shadow}, 0 0 40px rgba(255,140,40,0.35)`,
          }}>
          DevTab.Dev
        </div>
        <div
          style={{
            fontFamily: SANS,
            fontWeight: 600,
            fontSize: lineSize,
            lineHeight: 1.1,
            whiteSpace: 'nowrap',
            color: C.white,
            opacity: line,
            transform: `translateY(${(1 - line) * 18}px)`,
            filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.9))',
          }}>
          {markup(outro)}
        </div>
        <div
          style={{
            fontFamily: SANS,
            fontWeight: 500,
            fontSize: chipSize,
            color: '#C9D3DC',
            whiteSpace: 'nowrap',
            opacity: chip,
            textShadow: shadow,
          }}>
          {chips}
        </div>
        <div
          style={{
            marginTop: 6 * unit,
            fontFamily: MONO,
            fontSize: 52 * unit,
            color: C.lime,
            minHeight: 52 * unit * 1.2,
            textShadow: `${shadow}, 0 0 24px rgba(180,255,57,0.6)`,
          }}>
          {typed}
          {f >= 78 ? <span style={{ opacity: Math.floor(f / 15) % 2 ? 0 : 1 }}>▍</span> : null}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const Wow: FC<WowProps> = ({ format, words, films }) => {
  const f = useCurrentFrame();
  const fmt = FORMATS[format];
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    fontsReady.then(() => {
      setReady(true);
      continueRender(handle);
    });
  }, [handle]);
  if (!ready || !words || !films) return null;
  const cards = words.wow.cards;
  const centre: Box = { x: fmt.W * 0.05, y: fmt.H * 0.3, w: fmt.W * 0.9, h: fmt.H * 0.4 };

  // The card (product window): up out of the flames at the start, gone under the wipe before the tools.
  const cardOn = f < 800 ? ramp01(f, 0, 26) : 0;
  const lift = (1 - ramp01(f, 0, 30)) * 90;
  const active = CARDS.find(([, from, to]) => f >= from && f < to);
  const activeBox = active && active[0] === 'tools' ? centre : fmt.band;
  const activeScale = active && active[0] === 'tools' ? 1.6 : 1;
  const L = active ? cardLayout(cards[active[0]], fmt, activeBox, activeScale) : null;
  const burn = active ? burnOf(f, active[1], active[2]) : 0;

  // The fire behind everything: a bed along the bottom, the card burning at its edges, the big words burning.
  const opening = 1 - ramp01(f, 0, 50);
  const inTools = f >= 800 && f < 910;
  const end = f >= 910;
  const endCalm = ramp01(f, 930, 1000);
  const { mark, markY } = endLayout(fmt);
  const bed = end ? 1 - endCalm * 0.45 : inTools ? 0.75 : 0.55 + opening * 0.45;
  const bedH = end ? 0.55 - endCalm * 0.38 : inTools ? 0.2 : 0.15 + opening * 0.4;
  const boxes: FireBox[] = [];
  if (cardOn > 0) {
    const c = fmt.card;
    boxes.push({ x: c.x, y: c.y + lift, w: c.w, h: c.h, k: 0.42 * cardOn, flameH: 0.1 });
  }
  if (L && burn > 0) boxes.push({ ...L.big, k: burn, flameH: (L.bigSize / fmt.H) * 1.5, sides: false });
  if (end) {
    // A fire under the mark; it rises out of it.
    boxes.push({
      x: fmt.W * (fmt.orient === 'land' ? 0.2 : 0.08),
      y: markY + mark * 0.35,
      w: fmt.W * (fmt.orient === 'land' ? 0.6 : 0.84),
      h: mark * 0.1,
      k: 1 - endCalm * 0.5,
      flameH: (mark / fmt.H) * 1.9 * (1 - endCalm * 0.45),
      sides: false,
    });
  }
  const wipe = Math.max(...WIPES.map(w => pulse(f, w, WIPE_LEN)));
  const commit = CARDS.find(c => c[0] === 'commit')!;
  const tools = CARDS.find(c => c[0] === 'tools')!;
  const lc = cardLayout(cards.commit, fmt, fmt.band);
  const lt = cardLayout(cards.tools, fmt, centre, 1.6);

  return (
    <FilmsContext.Provider value={films}>
      <AbsoluteFill style={{ background: C.ground, overflow: 'hidden' }}>
        <Fire ground bed={bed} bedH={bedH} boxes={boxes} />
        {inTools ? <ToolWall fmt={fmt} from={800} /> : null}
        {end ? <Rays x={fmt.W / 2} y={markY} r={fmt.H * 0.9} strength={ramp01(f, 925, 975)} /> : null}
        <Embers W={fmt.W} H={fmt.H} count={fmt.orient === 'land' ? 120 : 100} strength={0.8 + opening * 0.4} />
        {cardOn > 0 ? (
          <Window fmt={fmt} opacity={cardOn} lift={lift}>
            {CUTS.filter(c => f >= c.from && f < c.to).map(c => (
              <Shot
                key={c.from}
                fmt={fmt}
                box={fmt.card}
                src={c.src}
                keys={c.keys}
                dim={c.dim}
                opacity={c.fade ? ramp01(f, c.from, c.from + c.fade) : 1}
              />
            ))}
            {f >= 510 && f < 566 ? (
              <div style={{ position: 'absolute', inset: 0, opacity: 1 - ramp01(f, 552, 566) }}>
                <Keycap
                  x={fmt.card.w / 2 - fmt.card.w * 0.11}
                  y={fmt.card.h / 2}
                  size={Math.min(fmt.card.w, fmt.card.h) * 0.3}
                  at={512}
                  press={530}
                />
                <Keycap
                  x={fmt.card.w / 2 + fmt.card.w * 0.11}
                  y={fmt.card.h / 2}
                  size={Math.min(fmt.card.w, fmt.card.h) * 0.3}
                  at={520}
                  press={540}
                />
              </div>
            ) : null}
            {f >= 676 && f < 704 ? (
              // A soft sweep of light across the card as the palette gives way to the JWT tool.
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: `${interpolate(f, [676, 704], [-40, 120])}%`,
                  width: '35%',
                  background:
                    'linear-gradient(90deg, transparent, rgba(255,200,120,0.28), rgba(255,240,210,0.4), rgba(255,200,120,0.28), transparent)',
                  mixBlendMode: 'screen',
                  filter: 'blur(20px)',
                }}
              />
            ) : null}
          </Window>
        ) : null}
        {CARDS.map(([id, from, to]) => (
          <BurnCard
            key={id}
            id={id}
            card={cards[id]}
            from={from}
            to={to}
            fmt={fmt}
            box={id === 'tools' ? centre : fmt.band}
            scale={id === 'tools' ? 1.6 : 1}
            count={id === 'tools'}
          />
        ))}
        <Burst x={fmt.W / 2} y={lc.big.y + lc.big.h / 2} at={commit[1] + 4} count={80} seed="commit" />
        <Burst x={fmt.W / 2} y={lt.big.y + lt.big.h / 2} at={tools[1] + 20} count={130} spread={1.5} seed="tools" />
        {end ? <Burst x={fmt.W / 2} y={markY} at={950} count={90} spread={1.4} seed="mark" /> : null}
        {end ? <End fmt={fmt} from={910} outro={words.film.outro} chips={words.film.outroChips} /> : null}
        <Vignette />
        {wipe > 0.001 ? <Fire bed={0} bedH={0} boxes={[]} wipe={wipe} z={10} /> : null}
      </AbsoluteFill>
    </FilmsContext.Provider>
  );
};
