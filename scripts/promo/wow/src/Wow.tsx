import { C, fontsReady, GRADIENT, MONO, SANS } from './brand';
import { Embers, Flash, Ground, ring, shakeOf, Streak, Vignette } from './fx';
import { FORMATS } from './layout';
import { FilmsContext, Scrim, Shot } from './shot';
import { fitSmall, Slam } from './words';
import { useEffect, useState } from 'react';
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  Img,
  interpolate,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import type { Format, FormatId } from './layout';
import type { Films, Key } from './shot';
import type { WowWords } from './words';
import type { FC, ReactNode, ComponentProps } from 'react';

// The wow film: silent, about 21 s, every scene the product's real pixels. The scenes and their frames (30 fps):
//   0  teaser    four flashes of the real UI — test PASS, the agent's diff, a decoded JWT, the tool palette
//  18  shell     the terminal live (sped up): tests, git status, the split, a dev server — "Your shell"
//  96  review    the review of an agent's change: diff, chunks, commit — "Review", "Pick the chunks", "Commit"
// 208  log       git log, branches, blame — three hits
// 288  keys      ⇧ ⇧ slams, the palette opens over the terminal, finds JWT — "Shift Shift"
// 364  jwt       a token pasted, decoded — "Paste a token"
// 430  tools     a wall of the real tool list — "40+ tools, all offline"
// 502  end       the mark, DevTab.Dev, "Free in the Chrome Web Store", devtab.dev
export const SCENES = {
  teaser: [0, 18],
  shell: [18, 78],
  review: [96, 112],
  log: [208, 80],
  keys: [288, 26],
  palette: [314, 50],
  jwt: [364, 66],
  tools: [430, 72],
  end: [502, 120],
} as const satisfies Record<string, readonly [number, number]>;
export const DURATION = SCENES.end[0] + SCENES.end[1];
export const FPS = 30;

const at = (scene: keyof typeof SCENES, local: number) => SCENES[scene][0] + local;
const HITS = [
  ...[0, 4, 9, 13].map(f => at('teaser', f)),
  at('shell', 0),
  at('shell', 46),
  at('review', 0),
  at('review', 50),
  at('review', 82),
  at('log', 0),
  at('log', 26),
  at('log', 52),
  at('keys', 2),
  at('keys', 11),
  at('palette', 0),
  at('jwt', 0),
  at('jwt', 30),
  at('tools', 0),
  at('tools', 14),
  at('end', 6),
];
// The flash is for the big hits only: in the teaser every other cut, so it reads as cuts, not as a strobe.
const FLASHES = HITS.filter(h => h !== at('teaser', 4) && h !== at('teaser', 13) && h !== at('teaser', 0));

export type WowProps = {
  lang: string;
  format: FormatId;
  words: { wow: WowWords; film: { outro: string; outroChips: string } } | null;
  films: Films | null;
};

const Seq: FC<{ s: keyof typeof SCENES; children: ReactNode }> = ({ s, children }) => (
  <Sequence from={SCENES[s][0]} durationInFrames={SCENES[s][1]} layout="none">
    {children}
  </Sequence>
);

/** Plays a live capture at a ramped speed: frame → capture time, piecewise between the given points. */
const ramp = (frames: number[], ms: number[]) => (f: number) =>
  interpolate(f, frames, ms, { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

const Teaser: FC<{ fmt: Format }> = ({ fmt }) => {
  const full = { x: 0, y: 0, w: fmt.W, h: fmt.H };
  const cuts: { from: number; len: number; src: ComponentProps<typeof Shot>['src']; k: Omit<Key, 'f'> }[] = [
    {
      from: 0,
      len: 4,
      src: { film: 'terminal', ms: () => 14737 },
      k: { cx: 1010, cy: 330, w: 1150, pw: 640, pcx: 960 },
    },
    { from: 4, len: 5, src: { still: 'projects-review' }, k: { cx: 2300, cy: 1060, w: 1100, pw: 640 } },
    { from: 9, len: 4, src: { still: 'tools-jwt' }, k: { cx: 2230, cy: 1240, w: 1150, pw: 700 } },
    { from: 13, len: 5, src: { film: 'tools', ms: () => 2031 }, k: { cx: 1440, cy: 640, w: 1500, pw: 820, pcx: 1180 } },
  ];
  return (
    <>
      {cuts.map(c => (
        <Sequence key={c.from} from={c.from} durationInFrames={c.len} layout="none">
          <Shot
            fmt={fmt}
            stage={full}
            src={c.src}
            blurScale={0.15}
            keys={[
              { f: 0, ...c.k, w: c.k.w * 1.12, pw: (c.k.pw ?? 0) * 1.12 },
              { f: c.len, ...c.k, ease: 'drift' },
            ]}
          />
        </Sequence>
      ))}
    </>
  );
};

const Keycap: FC<{ from: number; x: number; size: number; cy: number }> = ({ from, x, size, cy }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < from) return null;
  const s = spring({ frame: frame - from, fps, config: { stiffness: 320, damping: 12, mass: 0.5 } });
  const press = frame - from > 3 && frame - from < 7 ? 0.92 : 1;
  return (
    <div
      style={{
        position: 'absolute',
        left: x - size / 2,
        top: cy - size / 2,
        width: size,
        height: size,
        borderRadius: size * 0.2,
        background: `linear-gradient(180deg, #1A2230, ${C.tile})`,
        boxShadow: `0 0 0 ${size * 0.025}px ${C.green}, 0 ${size * 0.06}px 0 #04060A, 0 0 ${size * 0.5}px rgba(42,245,152,0.55)`,
        transform: `scale(${interpolate(s, [0, 1], [2.6, 1]) * press})`,
        opacity: Math.min(1, (frame - from) / 2),
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: C.white,
        fontFamily: SANS,
        fontWeight: 600,
        fontSize: size * 0.56,
      }}>
      ⇧
    </div>
  );
};

const ToolWall: FC<{ fmt: Format }> = ({ fmt }) => {
  const f = useCurrentFrame();
  // The real tool list of the sidebar (tools-jwt.png): x 40–620, y 200–1380 at 2880×1800.
  const CROP = { x: 40, y: 200, w: 580, h: 1180 };
  const cols = fmt.orient === 'land' ? 6 : 4;
  const colW = (fmt.W * 1.3) / cols;
  const k = colW / CROP.w;
  const tile = CROP.h * k;
  const intro = interpolate(f, [0, 10], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        opacity: 0.5 * intro,
        maskImage: 'radial-gradient(ellipse at center, #000 25%, transparent 78%)',
        WebkitMaskImage: 'radial-gradient(ellipse at center, #000 25%, transparent 78%)',
      }}>
      <div
        style={{
          position: 'absolute',
          left: -fmt.W * 0.15,
          top: -fmt.H * 0.2,
          width: fmt.W * 1.3,
          height: fmt.H * 1.4,
          display: 'flex',
          transform: `rotate(-9deg) scale(${interpolate(f, [0, 72], [1.25, 1.05])})`,
        }}>
        {Array.from({ length: cols }, (_, c) => {
          const speed = (c % 2 ? -1 : 1) * (14 + (c % 3) * 5);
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

const End: FC<{ fmt: Format; outro: string; chips: string }> = ({ fmt, outro, chips }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const unit = fmt.orient === 'land' ? 1 : fmt.orient === 'port' ? 1.25 : 0.95;
  const mark = 230 * unit;
  const logo = spring({ frame: frame - 6, fps, config: { stiffness: 200, damping: 11, mass: 0.7 } });
  const name = spring({ frame: frame - 14, fps, config: { stiffness: 200, damping: 16 } });
  const line = spring({ frame: frame - 24, fps, config: { stiffness: 220, damping: 15 } });
  const chip = interpolate(frame, [34, 44], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const width = fmt.W * 0.88;
  const lineSize = fitSmall(plain(outro), width, 76 * unit);
  const chipSize = fitSmall(chips, width, 40 * unit);
  const nameSize = Math.min(fitSmall('DevTab.Dev', width, 150 * unit), 150 * unit);
  // The site's address typed out (TypewriterText of the VoxWrite package, made a function of the frame here).
  const site = 'devtab.dev';
  const typed = site.slice(0, Math.max(0, Math.floor((frame - 46) * 0.7)));
  const burst = interpolate(frame, [6, 30], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: mark * 6 * burst,
          height: mark * 6 * burst,
          transform: `translate(-50%, -${fmt.orient === 'port' ? 95 : 82}%)`,
          borderRadius: '50%',
          border: `${6 * (1 - burst) + 1}px solid rgba(180,255,57,${0.8 * (1 - burst)})`,
          boxShadow: `0 0 80px rgba(42,245,152,${0.6 * (1 - burst)})`,
        }}
      />
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 26 * unit,
          transform: `translateY(${-20 * unit}px)`,
        }}>
        <Img
          src={staticFile('mark.svg')}
          style={{
            width: mark,
            height: mark,
            transform: `scale(${interpolate(logo, [0, 1], [0.2, 1])}) rotate(${interpolate(logo, [0, 1], [-25, 0])}deg)`,
            opacity: Math.min(1, Math.max(0, (frame - 6) / 3)),
            filter: `drop-shadow(0 0 ${40 * unit}px rgba(42,245,152,0.7))`,
          }}
        />
        <div
          style={{
            fontFamily: SANS,
            fontWeight: 600,
            fontSize: nameSize,
            lineHeight: 1,
            color: C.white,
            letterSpacing: '-0.01em',
            opacity: Math.min(1, Math.max(0, name)),
            transform: `translateY(${(1 - name) * 40}px)`,
            textShadow: '0 0 40px rgba(42,245,152,0.35)',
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
            opacity: Math.min(1, Math.max(0, line)),
            transform: `scale(${interpolate(line, [0, 1], [1.5, 1])})`,
            filter: `drop-shadow(0 0 18px rgba(180,255,57,0.35))`,
          }}>
          {markup(outro)}
        </div>
        <div
          style={{
            fontFamily: SANS,
            fontWeight: 500,
            fontSize: chipSize,
            color: C.dim,
            whiteSpace: 'nowrap',
            opacity: chip,
          }}>
          {chips}
        </div>
        <div
          style={{
            marginTop: 10 * unit,
            fontFamily: MONO,
            fontSize: 54 * unit,
            color: C.lime,
            minHeight: 54 * unit * 1.2,
            textShadow: '0 0 24px rgba(180,255,57,0.6)',
          }}>
          {typed}
          {frame >= 44 ? <span style={{ opacity: frame % 16 < 8 ? 1 : 0 }}>▍</span> : null}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const Wow: FC<WowProps> = ({ format, words, films }) => {
  const frame = useCurrentFrame();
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
  const heat = ring(HITS, frame, 14);
  const shake = shakeOf(HITS, frame, fmt.W * 0.012);
  const card = (id: string) => {
    const c = cards[id];
    if (!c) throw new Error(`no wow.cards.${id} in the words`);
    return c;
  };
  const centre = { x: fmt.W * 0.05, y: fmt.H * 0.3, w: fmt.W * 0.9, h: fmt.H * 0.4 };
  return (
    <FilmsContext.Provider value={films}>
      <AbsoluteFill style={{ background: C.ground, overflow: 'hidden' }}>
        <Ground heat={heat} />
        <Embers W={fmt.W} H={fmt.H} boost={heat} count={fmt.orient === 'land' ? 80 : 70} />
        <AbsoluteFill style={{ transform: `translate(${shake.x}px, ${shake.y}px)` }}>
          <Seq s="teaser">
            <Teaser fmt={fmt} />
          </Seq>

          <Seq s="shell">
            <Shot
              fmt={fmt}
              src={{ film: 'terminal', ms: ramp([0, 12, 36, 46, 56, 78], [4500, 5700, 9100, 10770, 12000, 14737]) }}
              keys={[
                { f: 0, cx: 1150, cy: 300, w: 1650, pw: 1150, pcx: 1120, pcy: 380 },
                { f: 8, cx: 1150, cy: 300, w: 1300, pw: 900, pcx: 1100, pcy: 380, ease: 'punch' },
                { f: 36, cx: 1150, cy: 420, w: 1400, pw: 950, pcx: 1120, pcy: 440, ease: 'drift' },
                { f: 44, cx: 1150, cy: 430, w: 1400, pw: 950, pcx: 1120, pcy: 450, ease: 'drift' },
                { f: 52, cx: 1650, cy: 560, w: 2700, pw: 1650 },
                { f: 60, cx: 1650, cy: 560, w: 2650, pw: 1620, ease: 'drift' },
                { f: 72, cx: 2130, cy: 400, w: 1450, pw: 880, ease: 'whip' },
                { f: 78, cx: 2130, cy: 400, w: 1400, pw: 850, ease: 'drift' },
              ]}
            />
            <Scrim fmt={fmt} />
            <Slam card={card('shell')} from={1} to={46} fmt={fmt} />
            <Slam card={card('split')} from={46} to={78} fmt={fmt} />
          </Seq>

          <Seq s="review">
            <Shot
              fmt={fmt}
              src={{ still: 'projects-review' }}
              keys={[
                { f: 0, cx: 2150, cy: 800, w: 2000, pw: 1150 },
                { f: 9, cx: 2330, cy: 1040, w: 1150, pw: 720, ease: 'punch' },
                { f: 44, cx: 2280, cy: 860, w: 1300, pw: 800, ease: 'drift' },
                { f: 52, cx: 940, cy: 1010, w: 1150, pw: 640 },
                { f: 76, cx: 950, cy: 1030, w: 1100, pw: 620, ease: 'drift' },
                { f: 84, cx: 950, cy: 1280, w: 1150, pw: 660 },
                { f: 112, cx: 950, cy: 1270, w: 1000, pw: 600, ease: 'drift' },
              ]}
            />
            <Scrim fmt={fmt} />
            <Slam card={card('review')} from={1} to={50} fmt={fmt} />
            <Slam card={card('chunks')} from={50} to={82} fmt={fmt} />
            <Slam card={card('commit')} from={82} to={112} fmt={fmt} />
          </Seq>

          <Seq s="log">
            <Sequence durationInFrames={52} layout="none">
              <Shot
                fmt={fmt}
                src={{ still: 'projects-log' }}
                keys={[
                  { f: 0, cx: 1640, cy: 1100, w: 2200, pw: 1300 },
                  { f: 8, cx: 1640, cy: 1560, w: 1500, pw: 860, ease: 'punch' },
                  { f: 24, cx: 1640, cy: 1580, w: 1400, pw: 820, ease: 'drift' },
                  { f: 32, cx: 1560, cy: 1620, w: 1000, pw: 600 },
                  { f: 52, cx: 1560, cy: 1620, w: 940, pw: 560, ease: 'drift' },
                ]}
              />
            </Sequence>
            <Sequence from={52} durationInFrames={28} layout="none">
              <Shot
                fmt={fmt}
                src={{ still: 'projects-blame' }}
                keys={[
                  { f: 0, cx: 1650, cy: 640, w: 2100, pw: 1250 },
                  { f: 8, cx: 1640, cy: 660, w: 1500, pw: 900, ease: 'punch' },
                  { f: 28, cx: 1620, cy: 680, w: 1400, pw: 840, ease: 'drift' },
                ]}
              />
            </Sequence>
            <Scrim fmt={fmt} />
            <Slam card={card('log')} from={1} to={26} fmt={fmt} />
            <Slam card={card('branches')} from={26} to={52} fmt={fmt} />
            <Slam card={card('blame')} from={52} to={80} fmt={fmt} />
          </Seq>

          <Seq s="keys">
            <Shot
              fmt={fmt}
              src={{ film: 'tools', ms: () => 848 }}
              dim={0.75}
              keys={[
                { f: 0, cx: 1440, cy: 700, w: 2600, pw: 1500 },
                { f: 26, cx: 1440, cy: 620, w: 2300, pw: 1350, ease: 'drift' },
              ]}
            />
            <Keycap
              from={2}
              x={fmt.W / 2 - (fmt.orient === 'land' ? 170 : 150)}
              cy={fmt.stage.y + fmt.stage.h / 2}
              size={fmt.orient === 'land' ? 280 : 250}
            />
            <Keycap
              from={11}
              x={fmt.W / 2 + (fmt.orient === 'land' ? 170 : 150)}
              cy={fmt.stage.y + fmt.stage.h / 2}
              size={fmt.orient === 'land' ? 280 : 250}
            />
            <Scrim fmt={fmt} />
          </Seq>

          <Seq s="palette">
            <Shot
              fmt={fmt}
              src={{ film: 'tools', ms: ramp([0, 22, 30, 50], [2031, 2600, 3264, 3700]) }}
              keys={[
                { f: 0, cx: 1440, cy: 760, w: 2300, pw: 1300, pcx: 1300 },
                { f: 8, cx: 1440, cy: 700, w: 1700, pw: 980, pcx: 1180, ease: 'punch' },
                { f: 22, cx: 1440, cy: 640, w: 1650, pw: 960, pcx: 1180, ease: 'drift' },
                { f: 30, cx: 1440, cy: 330, w: 1500, pw: 880, pcx: 1200 },
                { f: 50, cx: 1440, cy: 330, w: 1420, pw: 840, pcx: 1200, ease: 'drift' },
              ]}
            />
            <Scrim fmt={fmt} />
          </Seq>
          {/* One card across the keys and the palette: it lands with the first key. */}
          <Sequence from={SCENES.keys[0]} durationInFrames={SCENES.keys[1] + SCENES.palette[1]} layout="none">
            <Slam card={card('palette')} from={2} to={SCENES.keys[1] + SCENES.palette[1]} fmt={fmt} />
          </Sequence>

          <Seq s="jwt">
            <Shot
              fmt={fmt}
              src={{ still: 'palette' }}
              keys={[
                { f: 0, cx: 1440, cy: 800, w: 2300, pw: 1300 },
                { f: 8, cx: 1440, cy: 660, w: 1600, pw: 920, pcx: 1180, ease: 'punch' },
                { f: 26, cx: 1400, cy: 680, w: 1550, pw: 900, pcx: 1170, ease: 'drift' },
                { f: 34, cx: 1780, cy: 1370, w: 1250, pw: 740 },
                { f: 66, cx: 1760, cy: 1360, w: 1120, pw: 680, ease: 'drift' },
              ]}
            />
            <Scrim fmt={fmt} />
            <Slam card={card('jwt')} from={1} to={66} fmt={fmt} />
          </Seq>

          <Seq s="tools">
            <ToolWall fmt={fmt} />
            <Slam card={card('tools')} from={0} to={72} fmt={fmt} box={centre} scale={1.6} count />
          </Seq>

          <Seq s="end">
            <End fmt={fmt} outro={words.film.outro} chips={words.film.outroChips} />
          </Seq>
        </AbsoluteFill>
        {[at('shell', 0), at('review', 0), at('keys', 0), at('tools', 0), at('end', 0)].map(s => (
          <Streak key={s} at={s - 3} W={fmt.W} H={fmt.H} />
        ))}
        <Flash hits={FLASHES} />
        <Vignette />
      </AbsoluteFill>
    </FilmsContext.Provider>
  );
};
