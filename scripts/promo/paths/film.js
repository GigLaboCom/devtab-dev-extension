/* global window -- a page's module, drawn by ../studio/render.mjs */
// «The path knows the way»: an error prints a path; the file is dug for in the tree, folder by folder; then the path is
// right-clicked → Show in Projects, comes off the terminal, breaks at its slashes, and every piece lands on its own row
// of the tree, on the beats, the file on the one where the music comes back. The take is ./capture.mjs's; the tree is
// open in it from the click on, the film lights its rows as the pieces land.

import * as kit from '/kit.js';

const { $, CURVE, CW, NARROW, aim, b, caption, cell, clamp, cueOf, inWindow, lerp, live, make, place, span, spring } =
  kit;
const T = {
  enter: b(2),
  error: b(2.3),
  digs: [b(7), b(8), b(9)],
  again: b(12),
  menu: b(13.5),
  show: b(16),
  land: [b(18), b(18.5), b(19), b(20)],
  open: b(23.2),
  status: b(28),
  hold: b(29.5),
  folder: b(31),
  close: b(34),
  card: b(34.7),
  cta: b(36),
  end: b(43),
};
const JOIN = T.land[3];
const at = (kind, n) => cueOf(kind, n).t;
const move = n => cueOf('move', n).t;
const map = [
  [0, at('make') - 20],
  [b(1.6), at('make-end')],
  [T.enter, at('make-enter')],
  [T.error, at('error') + 40],
  [b(6), move(0)],
  [T.digs[0], at('dig', 0)],
  [T.digs[1], at('dig', 1)],
  [T.digs[2], at('dig', 2)],
  [b(9.5), move(3)],
  [b(11.3), at('dug')],
  [T.again - 0.001, at('dug') + 400],
  [T.again, at('cut-1-end')],
  [b(12.2), move(5)],
  [b(13.3), move(5) + 800],
  [T.menu, at('menu')],
  [b(14.3), move(6)],
  [b(15.3), move(6) + 600],
  [T.show, at('show')],
  [T.show + 0.1, at('shown') + 60],
  [T.open - 0.001, at('open') - 20],
  [T.open, at('open')],
  [T.open + 0.12, at('opened') + 300],
  [T.status - 0.001, at('cut-2') - 20],
  [T.status, at('status-end')],
  [b(28.3), at('status-enter')],
  [b(28.5), at('status-enter') + 220],
  [b(28.7), move(7)],
  [T.hold, at('hold')],
  [T.folder, at('folder')],
  [T.folder + 0.12, at('folder-shown') + 60],
  [T.end, at('folder-shown') + 2300],
];

const [COLUMN, ROW] = live.path;
const PIECES = ['src/', 'billing/', 'invoice/', 'totals.c'];
const PATHS = ['src', 'src/billing', 'src/billing/invoice', 'src/billing/invoice/totals.c'];
const labels = PATHS.map(p => inWindow(live.rects[p].text));
const y = row => cell(0, row).y + 9.5;
const around = (x, yy, k) => ({ x, y: yy, k });
/** «subtotl» on line 13 of the file as the editor draws it: 20 px a line, 7.8 px a character. */
const TYPO = inWindow({ x: 402 + 31 * 7.8, y: 444 });
const wide = [
  { t: 0, ...aim(338, y(0.8), 3.4) },
  { t: b(2.1), len: 0.8, ...aim(338, y(4.2), 2.15) },
  { t: b(3.8), len: 1, ...aim(340, y(1.8), 3.5) },
  { t: b(5.9), len: 0.9, ...around(300, 430, 2.6) },
  { t: b(9.2), len: 1.2, ...around(270, 500, 2.9) },
  { t: T.again, len: 0, ...aim(338, y(2.6), 2.35) },
  { t: b(13.7), len: 0.8, ...aim(400, y(2.4), 2.9) },
  { t: T.show + 0.1, len: 0.8, curve: CURVE.turn, ...around(380, 478, 2.6) },
  { t: JOIN - 0.5, len: 0.9, curve: CURVE.turn, ...around(268, labels[3].y + 6, 4.1) },
  { t: T.open + 0.05, len: 0.7, ...aim(345, 440, 2.4) },
  { t: b(24.6), len: 1, ...aim(440, TYPO.y - 24, 3.6) },
  { t: T.status, len: 0, ...aim(338, y(4.4), 2.5) },
  { t: T.folder + 0.05, len: 0.8, ...around(300, 470, 2.5) },
  { t: b(32), len: 1, ...around(272, 395, 3.4) },
];
const narrow = [
  { t: 0, ...aim(340, y(0.6), 2.9) },
  { t: b(2.1), len: 0.8, ...aim(342, y(4), 1.24) },
  { t: b(3.8), len: 1, ...aim(344, y(1.6), 2.6) },
  { t: b(5.9), len: 0.9, ...around(238, 420, 2.7) },
  { t: b(9.2), len: 1.2, ...around(232, 480, 2.9) },
  { t: T.again, len: 0, ...aim(342, y(2.4), 1.9) },
  { t: b(13.7), len: 0.8, ...aim(400, y(2.2), 2.15) },
  { t: T.show + 0.1, len: 0.8, curve: CURVE.turn, ...around(350, 478, 2) },
  { t: JOIN - 0.5, len: 0.9, curve: CURVE.turn, ...around(232, labels[3].y + 6, 3.6) },
  { t: T.open + 0.05, len: 0.7, ...aim(352, 440, 1.6) },
  { t: b(24.6), len: 1, ...aim(440, TYPO.y - 20, 2.9) },
  { t: T.status, len: 0, ...aim(342, y(4.4), 1.95) },
  { t: T.folder + 0.05, len: 0.8, ...around(320, 500, 1.9) },
  { t: b(32), len: 1, ...around(236, 395, 3.2) },
];

const world = $('worldL');
const mark = (x, yy, width) => make(world, 'mark', { left: `${x}px`, top: `${yy}px`, width: `${width}px` });
const start0 = cell(COLUMN, ROW);
const marks = [
  { el: mark(start0.x, start0.y + 18, `${PIECES.join('')}:13:32`.length * CW), from: b(2.7), to: b(5.9) },
  { el: mark(TYPO.x, TYPO.y + 1, 7 * 7.8), from: b(24.7), to: T.status },
];
/** The pieces: the path's own letters, then the label of the row they land on. */
const pieces = PIECES.map((text, i) => {
  const from = cell(COLUMN + PIECES.slice(0, i).join('').length, ROW);
  const glow = make(world, 'halo', {
    width: '210px',
    height: '70px',
    borderRadius: '50%',
    background: 'radial-gradient(closest-side, rgba(42,245,152,.42), transparent)',
  });
  const mono = make(world, 'row', { fontSize: '15px', lineHeight: '19px', height: '19px', letterSpacing: '0' });
  const word = make(mono, 'grad', { display: 'inline-block' });
  word.textContent = text;
  const label = make(world, 'row', {
    font: `400 ${live.rects[PATHS[i]].style.fontSize} Plex`,
    lineHeight: '17px',
    height: '17px',
    letterSpacing: '0',
    color: '#fff',
  });
  label.textContent = text.replace('/', '');
  return { from, to: labels[i], glow, mono, label, land: T.land[i], off: T.land[i] - 0.62, i };
});
const flare = make(world, 'block', { height: '1.6px' });
flare.style.background = 'linear-gradient(90deg, transparent, #00e5ff 25%, #eafff5 50%, #b4ff39 75%, transparent)';
const LIT = [T.show, T.open];
/** Where the path hangs before its pieces go: out of the terminal, over the caption. */
const HELD = { x: NARROW ? 160 : 300, y: start0.y - 74 };
const drawPieces = t => {
  const alive = t >= LIT[0] + 0.05 && t < LIT[1];
  for (const p of pieces) {
    const up = spring(t - LIT[0] - 0.1 - p.i * 0.05, { overshoot: 0.14, settle: 0.45 });
    const u = CURVE.turn(span(t, p.off, p.land - p.off));
    const landed = t >= p.land;
    p.mono.style.display = alive && !landed && up > 0 ? 'block' : 'none';
    p.label.style.display = alive && landed && p.i < 3 ? 'block' : 'none';
    p.glow.style.display = alive && up > 0 ? 'block' : 'none';
    // Out of the line, apart at the slashes, and in an arc to the row.
    const wide = 1 + 0.55 * up;
    const x = lerp(lerp(p.from.x, HELD.x + (p.from.x - start0.x) * wide + p.i * 7, up), p.to.x, u);
    const yy = lerp(lerp(p.from.y, HELD.y, up), p.to.y - 1, u) - Math.sin(Math.PI * u) * 30;
    place(p.mono, x, yy, `scale(${lerp(wide, 13 / 15, u ** 3)})`);
    const hit = landed ? 1 - span(t, p.land, 0.5) : 0;
    place(p.label, p.to.x, p.to.y, `scale(${1 + 0.22 * hit ** 2})`);
    const width = p.label.offsetWidth || 40;
    place(p.glow, landed ? p.to.x + width / 2 - 105 : x + PIECES[p.i].length * 6 - 105, (landed ? p.to.y : yy) - 26);
    p.glow.style.opacity = landed ? 0.35 + 0.65 * hit : 0.85 * clamp(up);
  }
  const f = span(t, JOIN, 0.6);
  const w = 900 * CURVE.enter(f);
  Object.assign(flare.style, {
    display: f > 0 && f < 1 ? 'block' : 'none',
    left: `${labels[3].x + 22 - w / 2}px`,
    width: `${w}px`,
    top: `${labels[3].y + 19}px`,
    opacity: (1 - f) ** 1.5,
    boxShadow: '0 0 20px 4px rgba(42,245,152,.55)',
  });
  return alive;
};

kit.start({
  T,
  map,
  cam: NARROW ? narrow : wide,
  poster: b(18.75),
  captions: [
    caption('says', b(2.5), b(5.95)),
    caption('dig', b(6.05), T.again - 0.1),
    caption('or', T.again, T.show - 0.05),
    caption('show', T.show, JOIN - 0.5),
    caption('there', JOIN, T.open - 0.1),
    caption('file', T.open + 0.05, T.status - 0.1),
    caption('folders', T.status + 0.05, T.close),
  ],
  events: [
    ...[0.12, 0.36, 0.6, 0.84].map(t => ({ t, kind: 'tap' })),
    { t: T.enter, kind: 'key' },
    { t: T.error, kind: 'wrong' },
    { t: b(5.9), kind: 'whoosh' },
    ...T.digs.map(t => ({ t, kind: 'click' })),
    { t: T.again - 0.1, kind: 'whoosh' },
    { t: T.menu, kind: 'click' },
    { t: T.show, kind: 'click' },
    { t: T.show + 0.05, kind: 'lift' },
    ...T.land.slice(0, 3).flatMap(t => [
      { t: t - 0.3, kind: 'whoosh' },
      { t, kind: 'pop' },
    ]),
    { t: JOIN - 0.42, kind: 'rise' },
    { t: JOIN, kind: 'join' },
    { t: JOIN + 0.05, kind: 'fire', len: T.open - JOIN },
    { t: T.open, kind: 'key' },
    { t: b(24.7), kind: 'right' },
    { t: b(28.3), kind: 'key' },
    { t: T.folder, kind: 'click' },
    { t: T.folder + 0.1, kind: 'right' },
  ],
  fast: [
    [b(2.1), b(3)],
    [b(5.9), b(6.8)],
    [T.show + 0.1, T.show + 0.8],
    [T.land[0] - 0.55, JOIN + 0.35],
    [T.open + 0.05, T.open + 0.45],
    [T.folder + 0.05, T.folder + 0.5],
  ],
  keys: [
    { t: T.enter, text: '↵', hold: 0.8 },
    { t: T.menu, text: 'right-click', mouse: true, hold: 1.4 },
    { t: T.open, text: '↵' },
    { t: b(28.3), text: '↵', hold: 0.6 },
    { t: T.hold, text: '⌘ + click', hold: 1.6 },
  ],
  clicks: [...T.digs, T.menu, T.show, T.folder],
  pointer: t => (t < T.show + 0.3 ? span(t, b(5.8), 0.2) * (1 - span(t, T.show + 0.1, 0.2)) : span(t, b(28.6), 0.2)),
  shade: t => 0.74 * CURVE.turn(span(t, T.show + 0.05, 0.4)) * (1 - CURVE.turn(span(t, T.open - 0.1, 0.25))),
  burn: {
    text: 'totals.c',
    font: '400 18px Plex',
    line: 23.5,
    baseline: 18.45,
    scale: 13 / 18,
    from: JOIN,
    to: T.open,
    at: labels[3],
  },
  red: t => 0.7 * span(t, T.error, 0.2) * (1 - CURVE.move(span(t, b(5.6), 0.8))),
  green: t => span(t, JOIN, 0.05) * (1 - CURVE.move(span(t, JOIN + 0.1, 1.4))),
  flashes: [[JOIN, 0.1]],
  draw: t => {
    let any = drawPieces(t);
    for (const m of marks) {
      const u = CURVE.enter(span(t, m.from, 0.4)) * (t < m.to ? 1 : 0);
      m.el.style.display = u > 0 ? 'block' : 'none';
      m.el.style.transform = `scaleX(${u})`;
      any ||= u > 0;
    }
    return any;
  },
  check: () => (window.FILM.live.screens.error[ROW].startsWith(PIECES.join('')) ? [] : ['the take has another path']),
});
