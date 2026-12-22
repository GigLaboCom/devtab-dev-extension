/* global document, window, Image -- a page of its own, drawn by ./render.mjs */
// Every frame of «The hidden Enter» from t alone (seconds). The music runs at exactly 100 beats a minute, so the film
// is cut in beats of 0.6 s (36 frames). One idea carries it: the line break at the end of a line is an Enter nobody
// pressed. It is found, it breaks the command in every shell, and then it is taken out and the two halves become one
// line, on the beat where the music comes back.

import { createFlame } from './flame.js';

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, u) => a + (b - a) * u;
const logLerp = (a, b, u) => Math.exp(lerp(Math.log(a), Math.log(b), u));
const bezier = (x1, y1, x2, y2) => {
  const axis = (a, b) => s => ((1 + 3 * a - 3 * b) * s + 3 * b - 6 * a) * s * s + 3 * a * s;
  const [X, Y] = [axis(x1, x2), axis(y1, y2)];
  return u => {
    if (u <= 0) return 0;
    if (u >= 1) return 1;
    let [lo, hi] = [0, 1];
    for (let i = 0; i < 40; i++) {
      const s = (lo + hi) / 2;
      if (X(s) < u) lo = s;
      else hi = s;
    }
    return Y((lo + hi) / 2);
  };
};
const CURVE = {
  enter: bezier(0.05, 0.7, 0.1, 1),
  exit: bezier(0.3, 0, 1, 1),
  move: bezier(0.2, 0, 0, 1),
  turn: bezier(0.65, 0, 0.35, 1),
};
const spring = (tau, { overshoot = 0.05, settle = 0.45 } = {}) => {
  if (!(tau > 0)) return 0;
  const L = Math.log(overshoot);
  const z = -L / Math.sqrt(Math.PI * Math.PI + L * L);
  const w = 4 / (z * settle);
  const r = Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * tau) * (Math.cos(w * r * tau) + (z / r) * Math.sin(w * r * tau));
};
const span = (t, from, len) => clamp((t - from) / len);
/** 0 … 1 of a hash: the same for the same number in every page. */
const chance = n => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const $ = id => document.getElementById(id);
const make = (parent, cls, css = {}) => {
  const el = document.createElement('div');
  el.className = cls;
  Object.assign(el.style, css);
  parent.append(el);
  return el;
};
const plain = html => html.replace(/<[^>]+>/g, '');
const place = (el, x, y, extra = '') => (el.style.transform = `translate(${x}px, ${y}px) ${extra}`);

const F = window.FILM;
const { W, H, words, live } = F;
/** Square and upright frames are narrow: they have cameras of their own, never a crop of the wide one. */
const NARROW = W < 1400;
const TALL = H > W;
/** The height the cameras aim at: narrow frames keep room under it for the caption. */
const CY = NARROW ? Math.round(H * (TALL ? 0.4 : 0.42)) : H / 2;
const pick = (wide, square, tall) => (TALL ? tall : NARROW ? square : wide);
const BEAT = 0.6;
const b = n => n * BEAT;
const [CW, CH] = [live.grid.cell, live.grid.line];
await Promise.all(
  ['400 18px Mono', '600 72px Plex', '500 11px Plex', '400 17px Plex'].map(f => document.fonts.load(f)),
);

// ---- the times ------------------------------------------------------------------------------------------------------
const T = {
  copy: b(2),
  paste: b(4),
  dive: b(5.25),
  found: b(6),
  enter: b(9),
  montage: b(13),
  storm: b(18),
  press: b(21),
  open: b(21.75),
  select: b(24),
  selected: b(26),
  menu: b(27),
  click: b(29),
  pop: b(31),
  join: b(32),
  fly: b(35.3),
  land: b(36),
  run: b(38),
  close: b(42),
  card: b(42.7),
  end: b(51),
};
window.DURATION = T.end;
const cueOf = kind => live.cues.find(c => c.kind === kind);
/** The live take's own time (ms) at a time of the film: its actions are put on the beats. */
const LIVE = [
  [T.open, 940],
  [T.select, cueOf('select').t],
  [T.selected, cueOf('selected').t],
  [T.menu, cueOf('menu').t],
  [T.click, cueOf('click').t],
  [T.click + 0.2, 6300],
  [T.land - 0.02, 7000],
  [T.land, 7640],
  [T.run - 0.001, 9400],
  [T.run, cueOf('enter').t],
  [T.run + 0.22, cueOf('answer').t],
  [T.end, 12900],
];
const liveMs = t => {
  const i = clamp(LIVE.findIndex(([at]) => at > t) - 1, 0, LIVE.length - 2);
  const [[t0, m0], [t1, m1]] = [LIVE[i], LIVE[i + 1]];
  return lerp(m0, m1, span(t, t0, t1 - t0));
};
const ANSWER = T.run + 0.22;

const C = words.captions;
const caption = (id, from, to, extra) => ({ from, to, html: C[id], text: plain(C[id]), ...extra });
window.CAPTIONS = [
  caption('copied', 0, b(4.6)),
  caption('enter', b(5.15), T.enter - 0.02, { y: pick(830, 850, 1270) }),
  caption('half', b(9.5), T.montage - 0.1),
  caption('shells', T.montage + 0.1, b(20.8)),
  caption('here', T.open + 0.1, T.selected - 0.08),
  caption('menu', T.selected - 0.08, T.pop + 0.1),
  caption('one', T.join, T.land - 0.1, { y: pick(640, 610, 940), size: pick(96, 84, 86) }),
  caption('runs', ANSWER + 0.05, T.close),
  { from: T.card, to: T.end, text: plain(words.outro), card: true },
];
window.POSTER = T.found + 1.2;
const SHOTS_AT = [13, 15, 16, 17, 17.5].map(b);
window.EVENTS = [
  { t: T.copy, kind: 'key' },
  { t: T.paste, kind: 'key' },
  { t: T.dive, kind: 'whoosh' },
  { t: T.found, kind: 'alarm' },
  { t: T.enter, kind: 'hit' },
  { t: T.enter + 0.45, kind: 'wrong' },
  ...SHOTS_AT.flatMap(t => [
    { t: t - 0.13, kind: 'whoosh' },
    { t, kind: 'wrong' },
  ]),
  { t: T.storm, kind: 'storm' },
  { t: T.press, kind: 'press' },
  { t: T.menu, kind: 'click' },
  { t: T.click, kind: 'click' },
  { t: T.click + 0.08, kind: 'whoosh' },
  { t: T.pop, kind: 'pop' },
  { t: T.join - 0.42, kind: 'rise' },
  { t: T.pop + 0.24, kind: 'whoosh' },
  { t: T.join, kind: 'join' },
  { t: T.fly, kind: 'whoosh' },
  { t: T.land, kind: 'key' },
  { t: T.run, kind: 'key' },
  { t: ANSWER, kind: 'right' },
  { t: ANSWER + 0.05, kind: 'fire', len: T.close + 0.3 - ANSWER },
  { t: T.close, kind: 'press' },
];
/** Where things travel fast: these frames are averages of many instants (real motion blur). */
window.FAST = [
  [b(3.3), b(4.4)],
  [T.dive - 0.05, T.found + 0.1],
  [T.enter - 0.02, T.enter + 0.5],
  ...SHOTS_AT.map(t => [t - 0.16, t + 0.16]),
  [T.storm - 0.02, T.press + 0.5],
  [T.click + 0.02, T.click + 0.75],
  [T.pop - 0.02, T.join + 0.5],
  [T.fly - 0.02, T.land + 0.05],
  [T.close, T.card + 0.75],
];

// ---- text on the grid -----------------------------------------------------------------------------------------------
const rowOf = (parent, runs) => {
  const row = make(parent, 'row');
  for (const [text, style] of runs) {
    const run = document.createElement('span');
    run.className = style;
    run.textContent = text;
    row.append(run);
  }
  return row;
};
const textOf = runs => runs.map(([s]) => s).join('');
const enterKey = parent => {
  const holder = make(parent, 'block');
  holder.innerHTML =
    '<svg class="enter" viewBox="0 0 24 20"><rect x="1" y="1" width="22" height="18" rx="4.5"/><path d="M17 5.4 V10.6 H7.4 M10.6 7.2 L7.2 10.6 L10.6 14"/></svg>';
  Object.assign(holder.style, { width: '24px', height: '20px', transformOrigin: '12px 10px' });
  return holder;
};
const HALVES = ['kubectl rollout restart deployment/ledger-api', '--namespace payments --context staging-eu'];
const PROMPT = [
  ['dev@devbox', 'c2'],
  [' ', ''],
  ['demo', 'c4'],
  [' % ', ''],
];
const PRE = textOf(PROMPT).length;

// A camera looks at a point (x, y of a world) with a zoom k. Zoom goes in log scale, and the point travels so that the
// move has one fixed point: a dive goes straight to its goal instead of swinging past it.
const between = (from, to, u) => {
  if (u <= 0) return from;
  if (u >= 1) return to;
  const k = logLerp(from.k, to.k, u);
  const same = Math.abs(Math.log(to.k / from.k)) < 0.06;
  const v = same ? 1 - u : (1 / k - 1 / to.k) / (1 / from.k - 1 / to.k);
  return { k, x: to.x + (from.x - to.x) * v, y: to.y + (from.y - to.y) * v };
};
const camera = (keys, t) => {
  let c = keys[0];
  for (const key of keys.slice(1)) {
    if (key.t > t) break;
    c = between(c, key, (key.curve ?? CURVE.move)(span(t, key.t, key.len)));
  }
  return c;
};
const look = (el, c, dy = 0) =>
  (el.style.transform = `translate(${W / 2 - c.x * c.k}px, ${CY - c.y * c.k + dy}px) scale(${c.k})`);

// ---- A: the message, the paste, the hidden Enter, half a command -----------------------------------------------------
const A = $('worldA');
const msg = make(A, 'block', { left: '-24px', top: '-92px', width: '546px', height: '158px' });
msg.id = 'msg';
make(msg, 'who', { left: '20px', top: '14px' }).textContent = 'team chat';
make(msg, 'says', { left: '20px', top: '34px' }).textContent = 'restart it on staging:';
make(msg, 'code', { left: '14px', top: '78px', width: '518px', height: '66px' });
const picked = [0, 1].map(() => make(A, 'block', { height: `${CH}px`, background: '#1d4ed8' }));
const termA = make(A, 'block term', { left: '-16px', top: '-44px', width: '826px', height: '196px' });
make(termA, 'bar').innerHTML = '<i></i><i></i><i></i><b>zsh</b>';
const inverse = [0, 1].map(() => make(A, 'block', { height: `${CH}px`, background: '#fafafa' }));
const promptA = rowOf(A, PROMPT);
const halvesA = HALVES.map(h => rowOf(A, [[h, '']]));
const resultsA = F.before[0].states.at(-1).slice(2);
const answersA = resultsA.map(runs => rowOf(A, runs));
answersA.forEach((el, n) => place(el, 0, (n + 2) * CH));
const failed = resultsA.findIndex(r => textOf(r).startsWith('zsh:'));
answersA[failed].classList.add('bad');
const markA = make(A, 'mark', {
  left: '0',
  top: `${(failed + 3) * CH - 1}px`,
  width: `${textOf(resultsA[failed]).length * CW}px`,
});
const caret = make(A, 'block', { width: `${CW}px`, height: `${CH}px`, background: '#fafafa' });
const haloA = make(A, 'halo', {
  width: '190px',
  height: '190px',
  background: 'radial-gradient(circle, rgba(255,70,70,.42), transparent 68%)',
});
const keyA = enterKey(A);
const ringA = make(A, 'halo', { border: '1.4px solid #ff5c5c' });
const END_A = { x: (PRE + HALVES[0].length) * CW + 22, y: CH / 2 };
const CAM_A = NARROW
  ? [
      { t: 0, x: 249, y: 10, k: 1.86 },
      { t: 0, len: b(3.6), curve: u => u, x: 249, y: 8, k: 1.92 },
      { t: b(3.35), len: 0.55, x: 397, y: 54, k: 1.27 },
      { t: T.dive, len: 0.55, curve: CURVE.turn, x: END_A.x - 26, y: 16, k: 8 },
      { t: T.found, len: 2.6, curve: u => u, x: END_A.x - 22, y: 15, k: 8.8 },
      { t: T.enter + 0.05, len: 0.42, curve: CURVE.enter, x: 397, y: 54, k: 1.27 },
      { t: T.enter + 0.85, len: 0.9, x: 206, y: 74, k: 2.45 },
    ]
  : [
      { t: 0, x: 249, y: 17, k: 3.36 },
      { t: 0, len: b(3.6), curve: u => u, x: 249, y: 15, k: 3.5 },
      { t: b(3.35), len: 0.55, x: 397, y: 74, k: 2.26 },
      { t: T.dive, len: 0.55, curve: CURVE.turn, x: END_A.x - 26, y: 22, k: 11.5 },
      { t: T.found, len: 2.6, curve: u => u, x: END_A.x - 22, y: 21, k: 12.6 },
      { t: T.enter + 0.05, len: 0.42, curve: CURVE.enter, x: 397, y: 74, k: 2.26 },
      { t: T.enter + 0.85, len: 0.9, x: 226, y: 90, k: 3.9 },
    ];
const drawA = t => {
  look(A, camera(CAM_A, t), -H * CURVE.turn(span(t, T.montage - 0.14, 0.28)));
  const move = CURVE.move(span(t, b(3.35), 0.55));
  msg.style.opacity = 1 - CURVE.exit(span(t, b(3.3), 0.24));
  msg.style.transform = `translateY(${-90 * CURVE.exit(span(t, b(3.3), 0.3))}px)`;
  const termU = CURVE.enter(span(t, b(3.45), 0.5));
  termA.style.opacity = clamp(termU * 1.6);
  termA.style.transform = `translateY(${(1 - termU) * 16}px) scale(${lerp(0.97, 1, termU)})`;
  promptA.style.opacity = span(t, b(3.75), 0.15);
  place(halvesA[0], move * PRE * CW, 0);
  place(halvesA[1], 4 * CW, CH);
  // The selection is already under way on frame 0.
  const swept = lerp(0.16, 1, CURVE.turn(span(t, 0, T.copy - 0.15))) * (HALVES[0].length + HALVES[1].length + 4);
  const fade = 1 - span(t, b(3.3), 0.15);
  const flash = t >= T.copy ? 1 + 0.7 * (1 - span(t, T.copy, 0.3)) : 1;
  [swept, swept - HALVES[0].length].forEach((n, i) => {
    const most = i ? HALVES[1].length + 4 : HALVES[0].length;
    Object.assign(picked[i].style, {
      width: `${clamp(n, 0, most) * CW}px`,
      top: `${i * CH}px`,
      opacity: fade,
      filter: `brightness(${flash})`,
    });
  });
  const inv = t >= T.paste ? 1 - CURVE.move(span(t, T.paste + 0.12, 0.45)) : 0;
  inverse.forEach((el, i) =>
    Object.assign(el.style, {
      left: `${i ? 0 : PRE * CW}px`,
      top: `${i * CH}px`,
      width: `${(i ? 4 + HALVES[1].length : HALVES[0].length) * CW}px`,
      opacity: inv,
    }),
  );
  const ink = Math.round(lerp(250, 12, inv > 0.5 ? 1 : inv * 2));
  halvesA.forEach(el => (el.style.color = `rgb(${ink},${ink},${ink})`));
  // The Enter: found at the end of the line, pressed by nobody.
  const found = spring(t - T.found + 0.12, { overshoot: 0.12, settle: 0.5 });
  const pressed = t >= T.enter ? Math.max(0, 1 - Math.abs(t - T.enter - 0.05) / 0.09) : 0;
  const gone = 1 - span(t, T.enter + 0.16, 0.25);
  keyA.style.opacity = clamp(found * 1.5) * gone;
  place(keyA, END_A.x - 12, END_A.y - 10, `scale(${(0.4 + 0.6 * found) * (1 - 0.2 * pressed)})`);
  haloA.style.opacity = clamp(found) * gone * (0.8 + 0.2 * Math.cos((2 * Math.PI * (t - T.found)) / BEAT));
  place(haloA, END_A.x - 95, END_A.y - 95);
  const wave = span(t, T.enter + 0.04, 0.45);
  const r = 14 + 190 * CURVE.enter(wave);
  Object.assign(ringA.style, {
    display: wave > 0 && wave < 1 ? 'block' : 'none',
    width: `${2 * r}px`,
    height: `${2 * r}px`,
    left: `${END_A.x - r}px`,
    top: `${END_A.y - r}px`,
    opacity: 1 - wave,
  });
  const at = n => T.enter + 0.2 + n * 0.12;
  answersA.forEach((el, n) => (el.style.display = t >= at(n) ? 'block' : 'none'));
  markA.style.transform = `scaleX(${CURVE.enter(span(t, at(failed) + 0.2, 0.35))})`;
  const done = t >= at(answersA.length - 1);
  caret.style.display = t >= T.paste ? 'block' : 'none';
  if (done) place(caret, PRE * CW, (answersA.length + 1) * CH);
  else place(caret, (4 + HALVES[1].length) * CW, CH);
};

// ---- M: every shell; then the wall of it -----------------------------------------------------------------------------
const M = $('worldM');
const endOf = id => F.before.find(s => s.id === id).states.at(-1);
const rowsWith = (id, start) => {
  const rows = endOf(id);
  const i = rows.findIndex(r => textOf(r).startsWith(start));
  return start.startsWith('dquote') ? [rows[i - 1], rows[i]] : [rows[i - 1], rows[i]];
};
const SHOTS = [
  { rows: rowsWith('curl', 'bash: -H'), k: 5.7 },
  { rows: rowsWith('docker', 'zsh: command not found: -v'), k: 5.9 },
  { rows: rowsWith('git', 'dquote>'), k: 5.4 },
  { rows: rowsWith('pipe', 'bash: syntax'), k: 3.75 },
  { rows: rowsWith('docker', 'zsh: command not found: nginx'), k: 3.95 },
].map((s, i) => ({ ...s, at: SHOTS_AT[i], row: i * pick(12, 18, 28) }));
const POOL = F.before.flatMap(s => s.states.at(-1)).filter(r => textOf(r).trim().length > 24);
const isBad = text => /^(zsh|bash): |^dquote>|^Error|^docker: '/.test(text);
const [COLS, FIRST, LAST, WIDE] = [[-2, -1, 0, 1, 2], pick(-16, -16, -26), pick(116, 142, 204), 58 * CW];
const wall = [];
for (const col of COLS)
  for (let row = FIRST; row < LAST; row++) {
    const shot = col === 0 && SHOTS.find(s => row === s.row || row === s.row + 1);
    const n = (col + 7) * 1000 + row;
    const source = shot ? shot.rows[row - shot.row] : POOL[Math.floor(chance(n) * POOL.length)];
    const text = textOf(source);
    if (!shot && chance(n + 0.5) < 0.1) continue;
    if (col === 1 && SHOTS.some(s => row === s.row || row === s.row + 1)) continue;
    const bad = isBad(text);
    const el = rowOf(M, bad ? [[text.slice(0, 55), 'bad']] : [[text.slice(0, shot ? 200 : 55), shot ? '' : 'd']]);
    place(el, col * WIDE, row * CH);
    wall.push({ el, col, row, shot, bad, n });
  }
const marksM = SHOTS.map(s => {
  const text = textOf(s.rows[1]);
  const len = text.startsWith('dquote>') ? 7 : text.length;
  return make(M, 'mark', { left: '0', top: `${(s.row + 2) * CH - 1}px`, width: `${len * CW}px` });
});
const shotCam = s => {
  const len = Math.min(textOf(s.rows[1]).length * CW, 330 * 5.4);
  const k = NARROW ? s.k * 0.55 : s.k;
  return { x: Math.max(len / 2, W / 2 / k - 14), y: (s.row + 1) * CH + (NARROW ? 0 : 62 / k), k };
};
const CAM_M = [
  { t: 0, ...shotCam(SHOTS[0]) },
  ...SHOTS.flatMap((s, i) => {
    const c = shotCam(s);
    const next = SHOTS_AT[i + 1] ?? T.storm;
    return [
      ...(i ? [{ t: s.at - 0.14, len: 0.28, curve: CURVE.turn, ...c }] : []),
      { t: s.at + 0.14, len: next - s.at - 0.28, curve: u => u, ...c, k: c.k * 1.045 },
    ];
  }),
  { t: T.storm, len: 1.3, curve: CURVE.enter, x: 300, y: (SHOTS.at(-1).row + 4) * CH, k: 0.98 },
];
const drawM = t => {
  const c = { ...camera(CAM_M, t) };
  // The wall runs down faster and faster until it is pressed.
  c.y += 760 * span(t, T.storm, T.press + 0.4 - T.storm) ** 1.7;
  look(M, c, t < T.montage + 0.2 ? H * (1 - CURVE.turn(span(t, T.montage - 0.14, 0.28))) : 0);
  const from = SHOTS[4];
  const there = span(t, T.montage - 0.05, 0.25);
  for (const w of wall) {
    const far = Math.hypot((w.col * WIDE) / 900, (w.row - from.row) / 26);
    const lit = CURVE.enter(span(t, T.storm + far * 0.24 + chance(w.n + 0.2) * 0.12, 0.3));
    const kick = t > T.storm ? Math.max(0, 1 - span(t, T.storm + far * 0.24 + 0.1, 0.5)) * lit : 0;
    w.el.style.opacity = w.shot ? (w.row === w.shot.row ? 0.62 : 1) : lerp(0.07 * there, w.bad ? 1 : 0.6, lit);
    if (w.bad) w.el.style.filter = kick > 0.02 ? `brightness(${1 + kick})` : 'none';
  }
  marksM.forEach((el, i) => (el.style.transform = `scaleX(${CURVE.enter(span(t, SHOTS[i].at + 0.1, 0.3))})`));
};

// ---- W: DevTab.Dev's terminal, the live take --------------------------------------------------------------------------
const CHROME = 78;
const cell = (col, row) => ({ x: live.frame.x + 4 + col * CW, y: live.frame.y + 34 + row * CH + CHROME });
const SOURCE_ROW = live.text.findIndex(l => l.startsWith(HALVES[0]));
const PASTED_ROW = live.text.findIndex(l => l.startsWith(`${textOf(PROMPT)}kubectl`));
const answer = live.text[PASTED_ROW + 1];
const L0 = cell(0, SOURCE_ROW);
const WHOLE = HALVES.join(' ');
const atLeft = (x, y, k) => ({ x: x + W / 2 / k, y: y + H / 2 / k, k });
/** For narrow frames: this x at the left edge, this y where the camera aims. */
const aim = (x, y, k) => ({ x: x + W / 2 / k, y, k });
const BACK = NARROW ? aim(42, 330, 0.9) : atLeft(10, 104, 1.55);
const CAM_W = NARROW
  ? [
      { t: 0, x: 720, y: 444, k: 0.72 },
      { t: T.open + 0.5, len: 0.8, ...aim(20, 270, 1.8) },
      // Along with the pointer to the menu.
      { t: T.selected, len: 0.7, ...aim(330, 290, 1.8) },
      { t: T.click + 0.06, len: 0.62, curve: CURVE.turn, x: L0.x + 262, y: L0.y + 22, k: 1.9 },
      { t: T.click + 0.7, len: 1.3, curve: u => u, x: L0.x + 262, y: L0.y + 22, k: 1.96 },
      { t: T.pop + 0.08, len: 0.46, curve: CURVE.turn, x: L0.x + (HALVES[0].length + 0.5) * CW, y: L0.y + 18, k: 3 },
      { t: T.join + 0.1, len: 0.9, x: L0.x + (WHOLE.length * CW) / 2, y: L0.y + 14, k: 1.07 },
      { t: T.fly, len: T.land - T.fly, ...BACK },
      { t: T.land + 0.1, len: 1, ...aim(43, 335, 0.905) },
      { t: ANSWER + 0.15, len: 1.3, ...aim(38, 372, 2.4) },
    ]
  : [
      { t: 0, x: 720, y: 444, k: 1.13 },
      { t: T.open + 0.5, len: 0.8, ...atLeft(8, 104, 1.85) },
      { t: T.selected, len: 0.7, ...atLeft(8, 126, 2.05) },
      // The two lines fill the frame as they did in the message.
      { t: T.click + 0.06, len: 0.62, curve: CURVE.turn, x: L0.x + 262, y: L0.y + 30, k: 3.4 },
      { t: T.click + 0.7, len: 1.3, curve: u => u, x: L0.x + 262, y: L0.y + 30, k: 3.52 },
      // To the place where the halves will meet, and after the hit back as far as one line needs.
      { t: T.pop + 0.08, len: 0.46, curve: CURVE.turn, x: L0.x + (HALVES[0].length + 0.5) * CW, y: L0.y + 24, k: 3.7 },
      { t: T.join + 0.1, len: 0.9, x: L0.x + (WHOLE.length * CW) / 2, y: L0.y + 26, k: 1.9 },
      { t: T.fly, len: T.land - T.fly, ...BACK },
      { t: T.land + 0.1, len: 1, ...atLeft(24, 150, 1.58) },
      // The whole command has been seen: in to what it answered.
      { t: ANSWER + 0.15, len: 1.3, ...atLeft(30, 176, 2.3) },
    ];
const pointerAt = ms => {
  let pos = null;
  for (const c of live.cues) {
    if (c.t > ms) break;
    if (c.kind === 'pointer') pos = c.at;
    if (c.kind === 'move') {
      const e = CURVE.turn(clamp((ms - c.t) / c.ms));
      pos = { x: lerp(c.from.x, c.to.x, e), y: lerp(c.from.y, c.to.y, e) };
    }
  }
  return pos;
};
const pictures = new Map(
  live.frames.map(f => {
    const img = new Image();
    img.src = `/live/${f.file}`;
    return [f.file, img];
  }),
);
await Promise.all([...pictures.values()].map(img => img.decode()));
const show = async ms => {
  const { file } = live.frames.findLast(f => f.t <= ms) ?? live.frames[0];
  const src = `/live/${file}`;
  if ($('shot').getAttribute('src') === src) return;
  $('shot').src = src;
  await $('shot').decode();
};
const drawW = async t => {
  const ms = liveMs(t);
  await show(ms);
  look($('win'), camera(CAM_W, t));
  const pos = pointerAt(ms);
  const seen = t < T.click + 0.35;
  $('pointer').style.display = pos && seen ? 'block' : 'none';
  if (pos) {
    const near = [T.menu, T.click].map(c => 1 - Math.min(1, Math.abs(t - c - 0.03) / 0.09));
    Object.assign($('pointer').style, {
      left: `${pos.x - 3}px`,
      top: `${pos.y - 2}px`,
      transform: `scale(${1 - 0.18 * Math.max(...near)})`,
      opacity: 1 - span(t, T.click + 0.15, 0.2),
    });
  }
  const click = [T.menu, T.click].find(c => t >= c && t < c + 0.4);
  $('ring').style.display = click ? 'block' : 'none';
  if (click) {
    const w = (t - click) / 0.4;
    const r = 5 + 20 * CURVE.enter(w);
    const p = click === T.menu ? cueOf('menu').at : cueOf('click').at;
    Object.assign($('ring').style, {
      left: `${p.x - r}px`,
      top: `${p.y - r}px`,
      width: `${2 * r}px`,
      height: `${2 * r}px`,
      opacity: 1 - w,
    });
  }
  // The answer catches fire from its first letter to its last and goes on burning.
  const burning = t > ANSWER + 0.05;
  for (const id of ['flame', 'shade', 'worldF']) $(id).style.display = burning ? 'block' : 'none';
  $('shade').style.opacity = 0.8 * CURVE.turn(span(t, ANSWER + 0.05, 0.45));
  if (burning) {
    const c = camera(CAM_W, t);
    const p = cell(0, PASTED_ROW + 1);
    look($('worldF'), c);
    place(burnt, p.x, p.y);
    flame({
      t,
      x: W / 2 + (p.x - c.x) * c.k,
      y: CY + (p.y - c.y) * c.k,
      k: c.k,
      front: (answer.length * CW + 90) * CURVE.turn(span(t, ANSWER + 0.05, 0.6)),
      strength: 1.3 - 0.3 * CURVE.move(span(t, ANSWER + 0.6, 0.8)),
    });
  }
};

const FLAME = NARROW ? { x: 0, y: CY - 330, w: W, h: 620 } : { x: 0, y: 100, w: 1300, h: 620 };
Object.assign($('flame').style, {
  left: `${FLAME.x}px`,
  top: `${FLAME.y}px`,
  width: `${FLAME.w}px`,
  height: `${FLAME.h}px`,
});
const burnt = rowOf($('worldF'), [[answer, '']]);
const flame = createFlame($('flame'), {
  at: FLAME,
  px: 0.75,
  text: answer,
  font: '18px Mono',
  advance: CW,
  line: CH,
  baseline: 17.6,
});

// ---- L: the two lines lifted off the terminal -------------------------------------------------------------------------
const Lw = $('worldL');
const flare = make(Lw, 'block', { height: '2px' });
flare.style.background = 'linear-gradient(90deg, transparent, #00e5ff 25%, #eafff5 50%, #b4ff39 75%, transparent)';
const haloL = make(Lw, 'halo', {
  width: '190px',
  height: '190px',
  background: 'radial-gradient(circle, rgba(255,70,70,.4), transparent 68%)',
});
const halvesL = HALVES.map(h => rowOf(Lw, [[h, '']]));
const lit = rowOf(Lw, [[WHOLE, 'grad']]);
const keyL = enterKey(Lw);
const ringL = make(Lw, 'halo', { border: '1.4px solid #ff8f88' });
const shards = Array.from({ length: 26 }, (_, i) =>
  make(Lw, 'shard', { width: `${1.4 + 2.6 * chance(i)}px`, height: '1.5px' }),
);
const HALF = HALVES[0].length;
const drawL = t => {
  look(Lw, camera(CAM_W, t));
  const appear = span(t, T.click + 0.06, 0.1);
  const fly = CURVE.move(span(t, T.fly, T.land - T.fly));
  const home = cell(PRE, PASTED_ROW);
  const [dx, dy] = [(home.x - L0.x) * fly, (home.y - L0.y) * fly];
  // The second half draws back a little, runs along under the first to past its end, and snaps up on the beat.
  const ready = CURVE.turn(span(t, T.pop + 0.1, 0.16));
  const go = CURVE.turn(span(t, T.pop + 0.26, 0.26));
  const x2 = lerp(4 * CW - 9 * ready, (HALF + 1) * CW + 8, go) - 8 * CURVE.exit(span(t, T.join - 0.08, 0.08));
  const y2 = CH * (1 - CURVE.exit(span(t, T.join - 0.08, 0.08)));
  // The hit rings in the line for a moment; it starts from rest.
  const tau = Math.max(0, t - T.join);
  const bump = 7 * Math.exp(-13 * tau) * Math.sin(34 * tau);
  place(halvesL[0], L0.x + dx + bump, L0.y + dy);
  place(halvesL[1], L0.x + x2 + dx + bump, L0.y + y2 + dy);
  halvesL.forEach(el => (el.style.opacity = appear));
  // The light runs out of the joint, both ways.
  const run = CURVE.move(span(t, T.join, 0.6));
  const away = 1 - span(t, T.land - 0.1, 0.1);
  const joint = ((HALF + 0.5) / WHOLE.length) * 100;
  place(lit, L0.x + dx + bump, L0.y + dy);
  lit.style.display = run > 0 ? 'block' : 'none';
  lit.style.clipPath = `inset(-20% ${(100 - joint) * (1 - run)}% -20% ${joint * (1 - run)}%)`;
  lit.style.opacity = away;
  halvesL.forEach(el => (el.style.color = run >= 1 && away === 1 ? 'transparent' : '#fafafa'));
  const jx = L0.x + (HALF + 0.5) * CW;
  const f = span(t, T.join - 0.02, 0.7);
  const wide = 1500 * CURVE.enter(f);
  Object.assign(flare.style, {
    display: f > 0 && f < 1 ? 'block' : 'none',
    left: `${jx - wide / 2}px`,
    width: `${wide}px`,
    top: `${L0.y + CH + 3}px`,
    opacity: (1 - f) ** 1.5,
    boxShadow: '0 0 26px 5px rgba(42,245,152,.55)',
  });
  // The Enter, and the end of it.
  const kx = L0.x + HALF * CW + 22;
  const ky = L0.y + CH / 2;
  const on = spring(t - T.click - 0.6, { overshoot: 0.12, settle: 0.4 });
  const swell = CURVE.exit(span(t, T.pop - 0.18, 0.18));
  const alive = t < T.pop;
  keyL.style.display = haloL.style.display = alive && on > 0 ? 'block' : 'none';
  place(keyL, kx - 12, ky - 10, `scale(${(0.4 + 0.6 * on) * (1 + 0.28 * swell)})`);
  keyL.style.opacity = clamp(on * 1.5);
  haloL.style.opacity = clamp(on);
  place(haloL, kx - 95, ky - 95);
  const u = span(t, T.pop, 0.55);
  shards.forEach((el, i) => {
    el.style.display = u > 0 && u < 1 ? 'block' : 'none';
    const a = ((i + chance(i + 40)) / shards.length) * 2 * Math.PI;
    const d = 9 + (26 + 70 * chance(i + 80)) * CURVE.enter(u);
    place(el, kx + Math.cos(a) * d * 1.25, ky + Math.sin(a) * d * 0.8 + 26 * u * u, `rotate(${a}rad)`);
    el.style.opacity = 1 - u;
  });
  const r = 12 + 60 * CURVE.enter(u);
  Object.assign(ringL.style, {
    display: u > 0 && u < 1 ? 'block' : 'none',
    width: `${2 * r}px`,
    height: `${2 * r}px`,
    left: `${kx - r}px`,
    top: `${ky - r}px`,
    opacity: (1 - u) ** 2,
  });
};

// ---- what stands still ------------------------------------------------------------------------------------------------
{
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d');
  const data = g.createImageData(256, 256);
  for (let i = 0; i < 65536; i++) {
    const v = Math.floor(chance(i) * 255);
    data.data.set([v, v, v, 255], i * 4);
  }
  g.putImageData(data, 0, 0);
  $('grain').style.background = `url(${canvas.toDataURL()})`;
}
$('favicon').innerHTML = F.icon
  .replace(/id="([^"]+)"/g, 'id="tab-$1"')
  .replace(/#([A-Za-z][\w-]*)\)/g, '#tab-$1)')
  .replace(/href="#([^"]+)"/g, 'href="#tab-$1"');
$('mark').innerHTML = F.icon;
$('claim').innerHTML = words.outro;
$('chips').textContent = words.outroChips;
$('cta').textContent = words.cta;
$('note').textContent = words.note;
const CARD_AT = pick(
  { mark: 168, claim: 336, chips: 582, cta: 676, note: 830 },
  { mark: 120, claim: 276, chips: 622, cta: 706, note: 862 },
  { mark: 430, claim: 610, chips: 1040, cta: 1150, note: 1330 },
);
if (NARROW) document.body.classList.add('narrow', TALL ? 'tall' : 'square');
for (const [id, top] of Object.entries(CARD_AT)) $(id).style.top = `${top}px`;
const LINE = { w: Math.min(1800, W - 100), h: 8, y: CY };
const RULE = { w: pick(760, 640, 700), h: 7, y: pick(542, 586, 990) };
for (const id of ['sceneA', 'sceneM', 'sceneW', 'sceneL']) $(id).style.transformOrigin = `50% ${CY}px`;

/** A caption as words that rise out of a slight blur one after another; `shown` words are there from the start. */
let written = null;
const write = cap => {
  if (written === cap) return;
  written = cap;
  $('caption').replaceChildren();
  const holder = document.createElement('div');
  holder.innerHTML = cap.html;
  for (const node of holder.childNodes) {
    // A coloured phrase stays one piece: its gradient runs through all of it.
    const parts = node.nodeType === 3 ? (node.textContent.match(/\S+\s*|\s+/g) ?? []) : [node.textContent];
    for (const part of parts) {
      const word = document.createElement('span');
      word.className = node.className ?? '';
      word.textContent = part;
      $('caption').append(word);
    }
  }
  Object.assign($('caption').style, {
    top: `${cap.y ?? pick(900, 850, 1270)}px`,
    fontSize: `${cap.size ?? pick(72, 64, 72)}px`,
  });
};
const drawCaption = t => {
  const cap = window.CAPTIONS.findLast(c => !c.card && t >= c.from && t < c.to);
  $('caption').style.display = cap ? 'block' : 'none';
  if (!cap) return;
  write(cap);
  const out = CURVE.exit(span(t, cap.to - 0.18, 0.18));
  [...$('caption').children].forEach((word, i) => {
    const u = cap.from === 0 ? 1 : CURVE.enter(span(t, cap.from + i * 0.06, 0.4));
    const blur = (1 - u) * 7;
    word.style.opacity = u * (1 - out);
    word.style.filter = blur > 0.3 ? `blur(${blur}px)` : 'none';
    word.style.transform = `translateY(${(1 - u) * 34}px)`;
  });
};

window.CHECK = () => {
  const bad = [];
  for (const c of window.CAPTIONS.filter(c => !c.card)) {
    $('caption').style.display = 'block';
    write(c);
    const boxes = [...$('caption').children].map(e => e.getBoundingClientRect());
    if (boxes.some(r => r.left < 40 || r.right > W - 40)) bad.push(`caption "${c.text}" is too wide`);
    const lines = new Set(boxes.map(r => Math.round(r.top))).size;
    if (lines > (NARROW ? 2 : 1) || boxes.some(r => r.bottom > H - 30)) bad.push(`caption "${c.text}" is too tall`);
  }
  $('card').style.display = 'block';
  for (const id of Object.keys(CARD_AT)) {
    const inside = document.createRange();
    inside.selectNodeContents($(id));
    const r = inside.getBoundingClientRect();
    if (r.left < 40 || r.right > W - 40 || r.bottom > H - 40) bad.push(`${id} out of the frame`);
  }
  if ($('claim').getBoundingClientRect().bottom > RULE.y) bad.push('the claim runs into its rule');
  if (WHOLE !== live.copied) bad.push(`the take copied "${live.copied}"`);
  const wide = halvesL[0].getBoundingClientRect().width / HALF;
  if (Math.abs(wide / (halvesL[1].getBoundingClientRect().width / HALVES[1].length) - 1) > 0.002)
    bad.push('cells differ');
  return bad;
};

const PRESSED = 0.36;
const squeeze = (t, from) => Math.max(0.002, 1 - CURVE.exit(span(t, from, PRESSED)));
const KEYS_AT = [
  { t: T.copy, text: '⌘C' },
  { t: T.paste, text: '⌘V' },
  { t: T.menu, text: '⇧ + right-click' },
  { t: T.land, text: '⌘V' },
  { t: T.run, text: '↵' },
];

window.seek = async t => {
  const on = (id, yes) => ($(id).style.display = yes ? 'block' : 'none');
  const inA = t < T.montage + 0.15;
  const inM = t > T.montage - 0.15 && t < T.press + PRESSED;
  const inW = t >= T.open && t < T.close + PRESSED;
  const inL = t >= T.click + 0.06 && t < T.land;
  on('sceneA', inA);
  on('sceneM', inM);
  on('sceneW', inW);
  on('sceneL', inL);
  if (inA) drawA(t);
  if (inM) {
    drawM(t);
    $('sceneM').style.transform = `scaleY(${squeeze(t, T.press)})`;
  }
  if (inW) {
    await drawW(t);
    $('sceneW').style.transform = `scaleY(${Math.max(0.002, CURVE.enter(span(t, T.open, 0.5)) * squeeze(t, T.close))})`;
  }
  if (inL) drawL(t);
  const dim = CURVE.turn(span(t, T.click + 0.08, 0.4)) * (1 - CURVE.turn(span(t, T.fly, T.land - T.fly - 0.05)));
  on('dim', dim > 0);
  $('dim').style.opacity = dim;
  $('bgRed').style.opacity =
    CURVE.turn(span(t, T.dive, 0.6)) * (1 - span(t, T.press, 0.3)) * (t > T.storm ? 1.6 : 1) * 0.8;
  const glow = t >= T.join ? 1 - CURVE.move(span(t, T.fly, 0.5)) : 0;
  $('bgGreen').style.opacity = Math.max(glow * span(t, T.join, 0.1), 0.55 * span(t, T.card, 0.6));
  // The join lights the dark it happens in: the green lies over the dimmed window.
  $('bgGreen').style.zIndex = glow > 0 ? 1 : 0;
  for (const id of ['sceneL', 'line', 'scrim', 'flash', 'grain', 'keys', 'caption', 'card']) $(id).style.zIndex = 2;

  // ---- the line the frame is pressed into, and the rule of the end card
  const first = t >= T.press + PRESSED - 0.1 && t < T.open + 0.22;
  const second = t >= T.close + PRESSED - 0.1;
  on('line', first || second);
  if (first || second) {
    const u = CURVE.enter(span(t, (first ? T.press : T.close) + PRESSED - 0.1, 0.2));
    const rule = second ? CURVE.move(span(t, T.card + 0.02, 0.6)) : 0;
    const w = lerp(LINE.w, RULE.w, rule);
    const h = lerp(LINE.h, RULE.h, rule);
    Object.assign($('line').style, {
      width: `${w}px`,
      height: `${h}px`,
      left: `${(W - w) / 2}px`,
      top: `${lerp(LINE.y, RULE.y, rule) - h / 2}px`,
      opacity: u * (first ? 1 - CURVE.exit(span(t, T.open, 0.22)) : 1),
      transform: `scaleX(${lerp(0.6, 1, u)})`,
    });
  }
  const flash = [
    [T.enter + 0.03, 0.09],
    [T.join, 0.1],
  ].reduce((sum, [at, a]) => sum + (t >= at ? a * (1 - span(t, at, 0.22)) ** 2 : 0), 0);
  on('flash', flash > 0.003);
  $('flash').style.opacity = flash;

  on('card', t >= T.card);
  if (t >= T.card) {
    const rise = (id, delay, from) => {
      const u = CURVE.enter(span(t, T.card + delay, 0.55));
      $(id).style.opacity = u;
      $(id).style.transform = `translateY(${(1 - u) * from}px)`;
    };
    rise('claim', 0.15, 60);
    rise('mark', 0.3, 60);
    rise('chips', 0.45, -34);
    const pop = spring(t - b(44), { overshoot: 0.08, settle: 0.5 });
    $('cta').style.opacity = clamp(pop * 1.4);
    $('cta').style.transform = `scale(${0.8 + 0.2 * pop})`;
    rise('note', 0.95, -16);
  }

  const key = KEYS_AT.findLast(k => t >= k.t - 0.1 && t < k.t + 1);
  on('keys', Boolean(key));
  if (key) {
    const s = spring(t - key.t + 0.1, { overshoot: 0.1, settle: 0.3 });
    const down = Math.max(0, 1 - Math.abs(t - key.t - 0.05) / 0.08);
    $('keys').textContent = key.text;
    Object.assign($('keys').style, {
      right: `${pick(96, 60, 60)}px`,
      top: `${pick(72, 50, 170)}px`,
      opacity: Math.min(1, s) * (1 - CURVE.exit(span(t, key.t + 0.82, 0.18))),
      transform: `translateY(${7 * down}px) scale(${0.75 + 0.25 * s})`,
      boxShadow: `0 ${7 - 6 * down}px 0 #98a4b1, 0 24px 60px rgba(0,0,0,.6)`,
    });
  }
  const cap = window.CAPTIONS.findLast(c => !c.card && t >= c.from && t < c.to);
  const dark = cap && !cap.y;
  on('scrim', Boolean(dark));
  if (dark) $('scrim').style.opacity = (cap.from === 0 ? 1 : span(t, cap.from, 0.3)) * (1 - span(t, cap.to - 0.2, 0.2));
  drawCaption(t);
};
