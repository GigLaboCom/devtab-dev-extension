/* global Image -- a page's module, drawn by ../studio/render.mjs */
// «One search»: the same search in four projects, one after another; the four windows stand side by side, fold into
// their names, and the names land as the four roots of one tree; one search there finds the word in every repository, on
// the beat where the music comes back; a find opens in its own repository, is changed and committed there. The take is
// ./capture.mjs's: the four windows are its pictures, the names and their flight are drawn.

import * as kit from '/kit.js';

const {
  $,
  CURVE,
  CY,
  NARROW,
  W,
  aim,
  b,
  camera,
  caption,
  clamp,
  cueOf,
  inWindow,
  lerp,
  live,
  make,
  pick,
  place,
  span,
  spring,
} = kit;
const T = {
  enter: b(2),
  tabs: [b(5), b(6), b(7)],
  apart: b(8),
  fold: [b(10), b(10.5), b(11), b(11.5)],
  tree: b(12),
  land: [b(13), b(13.5), b(14), b(14.5)],
  type: b(16),
  join: b(18),
  scroll: b(23),
  open: b(25),
  word: b(27),
  save: b(29),
  commit: b(30),
  done: b(33),
  close: b(35.6),
  card: b(36.3),
  cta: b(38),
  end: b(45),
};
const at = kind => cueOf(kind).t;
const move = n => cueOf('move', n).t;
const tab = n => cueOf('tab', n).t;
const map = [
  [0, at('find') - 20],
  [b(1.6), at('find-end') - 10],
  [T.enter, at('find-enter')],
  [b(2.25), tab(0)],
  ...T.tabs.flatMap((t, i) => [
    [t - 0.001, tab(i) + 250],
    [t, tab(i + 1)],
  ]),
  [T.tree - 0.001, tab(3) + 250],
  [T.tree, at('tree')],
  [T.type - 0.15, at('all')],
  [b(17.6), at('all-end')],
  [T.join, at('all-enter')],
  [T.join + 0.05, at('found') + 50],
  [b(22), at('found') + 2300],
  [b(22.3), move(0)],
  [T.scroll, at('scroll')],
  [b(23.7), move(1)],
  [b(24.7), move(1) + 720],
  [T.open, at('open')],
  [T.open + 0.05, at('opened')],
  [T.open + 0.051, at('file')],
  [b(26), move(2)],
  [T.word, at('word')],
  [b(27.5), at('edit')],
  [b(28.5), at('edit-end')],
  [T.save, at('save')],
  [T.commit - 0.001, at('save') + 700],
  [T.commit, at('group')],
  [b(30.2), move(4)],
  [b(31), at('message')],
  [b(31.1), at('say')],
  [b(32), at('say-end')],
  [b(32.2), move(5)],
  [T.done, at('do-commit')],
  [T.done + 0.12, at('committed')],
  [T.done + 0.3, at('committed') + 1250],
  [T.end, at('committed') + 3300],
];

const wide = [
  { t: 0, ...aim(345, 432, 2.7) },
  { t: b(2.1), len: 0.8, ...aim(56, 404, 1.9) },
  { t: T.tree, len: 0, ...aim(56, 408, 2.9) },
  { t: b(15), len: 0.8, ...aim(345, 470, 2.5) },
  { t: T.join + 0.05, len: 0.7, ...aim(345, 660, 2.05) },
  { t: b(22.3), len: 0.9, ...aim(345, 790, 2.5) },
  { t: T.open + 0.05, len: 0, ...aim(54, 326, 2) },
  { t: b(26), len: 0.8, ...aim(352, 394, 3) },
  { t: T.commit, len: 0, ...aim(58, 436, 2.5) },
  { t: T.done + 0.15, len: 0.9, ...aim(58, 590, 3) },
];
const narrow = [
  { t: 0, ...aim(345, 432, 2.1) },
  { t: b(2.1), len: 0.8, ...aim(56, 436, 1.5) },
  { t: T.tree, len: 0, ...aim(56, 404, 2.5) },
  { t: b(15), len: 0.8, ...aim(345, 460, 2) },
  { t: T.join + 0.05, len: 0.7, ...aim(345, 672, 1.75) },
  { t: b(22.3), len: 0.9, ...aim(345, 790, 2) },
  { t: T.open + 0.05, len: 0, ...aim(56, 330, 1.5) },
  { t: b(26), len: 0.8, ...aim(352, 400, 2.4) },
  { t: T.commit, len: 0, ...aim(58, 446, 2.2) },
  { t: T.done + 0.15, len: 0.9, ...aim(58, 590, 2.7) },
];
const cam = NARROW ? narrow : wide;

// ---- four windows, side by side, then folded into their names
const PART = { x: 60, y: 68, w: 800, h: 432 };
const SIZE = pick(44, 36, 40);
const SHOWN = pick(0.8, 0.6, 0.6);
const [GAP, RISE] = [pick(40, 28, 28), pick(74, 66, 80)];
const TOP = pick(26, 90, 330);
const scene = $('sceneL');
const onScreen = ({ x, y }, c) => ({ x: W / 2 + (x - c.x) * c.k, y: CY + (y - c.y) * c.k });
const pages = await Promise.all(
  live.cues
    .filter(c => c.kind === 'tab')
    .map(async ({ t, name }, i) => {
      const picture = new Image();
      picture.src = `/live/${live.frames.findLast(f => f.t <= t + 250).file}`;
      await picture.decode();
      Object.assign(picture.style, {
        position: 'absolute',
        width: '1440px',
        left: `${-PART.x}px`,
        top: `${-PART.y}px`,
      });
      const page = make(scene, 'block', {
        width: `${PART.w}px`,
        height: `${PART.h}px`,
        overflow: 'hidden',
        transformOrigin: '0 0',
        borderRadius: '10px',
        background: '#0a0a0a',
        boxShadow: '0 0 0 1.5px rgba(255,255,255,.16), 0 24px 70px rgba(0,0,0,.7)',
      });
      page.append(picture);
      const line = make(scene, 'block', { height: '4px', transformOrigin: '0 0' });
      line.style.background = 'linear-gradient(90deg, #00e5ff, #2af598 50%, #b4ff39)';
      const glow = make(scene, 'halo', {
        width: '420px',
        height: '130px',
        borderRadius: '50%',
        background: 'radial-gradient(closest-side, rgba(42,245,152,.4), transparent)',
      });
      const label = make(scene, 'row', {
        font: `400 ${SIZE}px Plex`,
        lineHeight: `${Math.round(SIZE * 1.3)}px`,
        height: 'auto',
        letterSpacing: '0',
        color: '#fff',
        transformOrigin: '0 0',
      });
      label.textContent = name;
      const column = i % 2;
      const x = W / 2 + (column ? GAP / 2 : -GAP / 2 - PART.w * SHOWN);
      const y = TOP + RISE - 8 + (i > 1 ? PART.h * SHOWN + RISE + 14 : 0);
      return { page, line, glow, label, i, x, y, root: live.rects.roots.find(r => r.name === name) };
    }),
);
const drawPages = t => {
  const alive = t >= T.apart && t < T.join;
  const c = camera(cam, t);
  for (const p of pages) {
    const last = p.i === 3;
    const u = CURVE.turn(span(t, T.apart + (last ? 0 : 0.06 * (p.i + 1)), 0.6));
    const folded = CURVE.exit(span(t, T.fold[p.i] - 0.2, 0.2));
    const home = onScreen({ x: PART.x, y: PART.y + 78 }, camera(cam, T.apart));
    // The one on the screen shrinks to its place, the others come from its other sides.
    const from = last
      ? { ...home, k: camera(cam, T.apart).k }
      : { x: p.x - W * (p.i % 2 ? -0.9 : 0.9), y: p.y, k: SHOWN };
    p.page.style.display = alive && folded < 1 ? 'block' : 'none';
    place(
      p.page,
      lerp(from.x, p.x, u),
      lerp(from.y, p.y, u),
      `scale(${lerp(from.k, SHOWN, u)}, ${lerp(from.k, SHOWN, u) * (1 - folded)})`,
    );
    const lit = span(t, T.fold[p.i] - 0.12, 0.1) * (1 - span(t, T.fold[p.i], 0.35));
    p.line.style.display = lit > 0 ? 'block' : 'none';
    Object.assign(p.line.style, {
      width: `${PART.w * SHOWN * (1 - CURVE.move(span(t, T.fold[p.i], 0.35)))}px`,
      opacity: lit,
      boxShadow: '0 0 26px 5px rgba(42,245,152,.6)',
    });
    place(p.line, p.x, p.y - 2);
    // The name: over its window, then to its row.
    const go = CURVE.turn(span(t, T.land[p.i] - 0.62, 0.62));
    const landed = t >= T.land[p.i];
    const target = onScreen(inWindow(p.root.text), c);
    const small = (13 * c.k) / SIZE;
    const hit = landed ? 1 - span(t, T.land[p.i], 0.5) : 0;
    const k = lerp(1, small, go) * (1 + 0.2 * hit ** 2);
    const [x, y] = [lerp(p.x, target.x, go), lerp(p.y - SIZE * 1.42, target.y - 1.2 * c.k * 0.4, go)];
    const gone = span(t, b(14.9), 0.3);
    p.label.style.display = alive && gone < 1 ? 'block' : 'none';
    p.label.style.opacity = span(t, T.apart + 0.25, 0.3) * (1 - gone);
    place(p.label, x, y - Math.sin(Math.PI * go) * 40, `scale(${k})`);
    const up = spring(t - T.fold[p.i], { overshoot: 0.1, settle: 0.4 });
    p.glow.style.display = alive && up > 0 && gone < 1 ? 'block' : 'none';
    p.glow.style.opacity = (landed ? 0.35 + 0.65 * hit : 0.8 * clamp(up)) * (1 - gone);
    place(p.glow, x + p.label.offsetWidth * k * 0.5 - 210, y - Math.sin(Math.PI * go) * 40 + SIZE * 0.65 * k - 65);
  }
  return alive;
};

// ---- the four headings of the finds, lit one after another
const world = $('worldL');
const heads = live.rects.found.map((r, i) => {
  const { x, y } = inWindow(r.text);
  const glow = make(world, 'halo', {
    width: '300px',
    height: '64px',
    borderRadius: '50%',
    background: 'radial-gradient(closest-side, rgba(42,245,152,.42), transparent)',
  });
  const row = make(world, 'row', { font: '600 12px Plex', lineHeight: '16px', height: '16px', letterSpacing: '0' });
  const word = make(row, 'grad', { display: 'inline-block' });
  word.textContent = r.name;
  return { x, y, glow, row, width: r.text.width, t: T.join + 0.05 + b(0.5) * i };
});
const drawHeads = t => {
  const out = span(t, b(21.7), 0.25);
  for (const h of heads) {
    const on = t >= h.t && out < 1;
    const hit = 1 - CURVE.enter(span(t, h.t, 0.5));
    h.row.style.display = h.glow.style.display = on ? 'block' : 'none';
    h.row.style.opacity = 1 - out;
    place(h.row, h.x, h.y, `scale(${1 + 0.35 * hit})`);
    place(h.glow, h.x + h.width / 2 - 150, h.y - 24);
    h.glow.style.opacity = (0.4 + 0.6 * hit) * (1 - out);
  }
  return t >= T.join && out < 1;
};
const summary = inWindow(live.rects.summary.text);

kit.start({
  T,
  map,
  cam,
  poster: b(20.5),
  captions: [
    caption('rename', b(2.3), b(5.95)),
    caption('tabs', b(6.05), b(10.2)),
    caption('one', b(11.4), b(16)),
    caption('search', T.join, b(22.4)),
    caption('opens', T.open + 0.05, T.commit - 0.1),
    caption('commit', T.commit + 0.05, T.close),
  ],
  events: [
    ...[0.06, 0.2, 0.32, 0.46, 0.6, 0.74, 0.86].map(t => ({ t, kind: 'tap' })),
    { t: T.enter, kind: 'key' },
    ...T.tabs.map(t => ({ t, kind: 'key' })),
    { t: T.apart, kind: 'whoosh' },
    ...T.fold.map(t => ({ t: t - 0.05, kind: 'click' })),
    { t: T.tree - 0.1, kind: 'lift' },
    ...T.land.map(t => ({ t, kind: 'pop' })),
    ...[0, 0.14, 0.28, 0.42, 0.56, 0.7, 0.84].map(d => ({ t: T.type + d, kind: 'tap' })),
    { t: T.join - 0.42, kind: 'rise' },
    { t: T.join, kind: 'join' },
    { t: T.join + 0.05, kind: 'fire', len: b(3.6) },
    ...heads.slice(1).map(h => ({ t: h.t, kind: 'pop' })),
    { t: T.open, kind: 'click' },
    { t: T.word, kind: 'click' },
    { t: T.word + 0.12, kind: 'click' },
    ...[27.6, 27.8, 28, 28.2, 28.4].map(n => ({ t: b(n), kind: 'tap' })),
    { t: T.save, kind: 'key' },
    ...[31.15, 31.35, 31.55, 31.75, 31.95].map(n => ({ t: b(n), kind: 'tap' })),
    { t: T.done, kind: 'click' },
    { t: T.done + 0.15, kind: 'right' },
  ],
  fast: [
    [b(2.1), b(3)],
    [T.apart, T.apart + 0.75],
    [T.fold[0] - 0.2, T.fold[3] + 0.05],
    [T.land[0] - 0.62, T.land[3] + 0.1],
    [b(15), b(16)],
    [T.join + 0.03, T.join + 0.6],
    [b(26), b(26.8)],
  ],
  keys: [
    { t: T.enter, text: '↵', hold: 0.8 },
    ...T.tabs.map((t, i) => ({ t, text: '⌃ Tab', hold: i === 2 ? 0.6 : 0.5 })),
    { t: T.join, text: '↵', hold: 0.9 },
    { t: T.save, text: '⌘ S', hold: 0.5 },
  ],
  clicks: [T.open, T.word, T.done],
  pointer: t => (t < T.join ? 0 : t < T.commit ? span(t, b(22.3), 0.2) : 1),
  shade: t =>
    t < T.tree
      ? 0.985 * CURVE.turn(span(t, T.apart, 0.3))
      : t < T.join
        ? lerp(0.985, 0.6, CURVE.turn(span(t, T.tree, 0.5))) * (1 - CURVE.turn(span(t, b(14.9), 0.35)))
        : 0.5 * CURVE.turn(span(t, T.join + 0.1, 0.5)) * (1 - CURVE.turn(span(t, b(21.6), 0.3))),
  burn: {
    text: live.rects.summary.name,
    font: '400 18px Plex',
    line: 24,
    baseline: 18.6,
    scale: 12 / 18,
    top: NARROW ? undefined : 0,
    from: T.join + 0.05,
    to: b(21.95),
    at: summary,
  },
  red: t => 0.6 * span(t, b(6), 0.3) * (1 - CURVE.move(span(t, b(10), 0.8))),
  green: t => span(t, T.join, 0.05) * (1 - CURVE.move(span(t, T.join + 0.1, 1.4))),
  flashes: [[T.join, 0.1]],
  draw: t => {
    const a = drawPages(t);
    const c = drawHeads(t);
    return a || c;
  },
  check: () => (live.rects.found.length === 4 ? [] : ['the take found the word in other repositories']),
});
