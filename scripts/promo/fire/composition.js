/* global document, window, Image -- a page of its own, drawn by ./render.mjs */
// Every frame of the fire film from t alone (seconds). The story film's frame (../story/composition.js: the browser
// window, its camera, pointer, captions, end card) with fire as the effect, by the rules of ~/self/video-skills
// (video-motion, video-effects): a calm camera, no shake, no strobing, no large bright flash — the fire moves across
// the frame as a band, it never fills it; the UI and the words people read stay clear of flames.
// The fire beats:
//   - the title ignites from below (a hot edge rising through the letters, heat haze settling), flames above it;
//   - the frame burns from the title to the window: a ragged char edge with a glowing rim rises, flames lick up;
//   - the window burns behind all through (flames up its top and sides, a line of fire turning round its edge);
//   - the diff's changed lines smoulder like embers; the one ↓ steps to flares up and burns hotter; the line fixed
//     flares and throws sparks as it goes;
//   - the page burns from the diff to the terminal and from the terminal to the commit;
//   - each passing test glows, "pass 3" throws a burst of sparks;
//   - the committed changes burn off the list; Push throws sparks, "Pushed 3 commits" glows and cools;
//   - the frame burns from the window to the end card; the mark rises from the flames with a burst; the line is
//     forged left to right (white-hot edge, then cooling to its colours).

import { createFire } from './fire-gl.js';

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1,
    bx = 3 * (x2 - x1) - cx,
    ax = 1 - cx - bx;
  const cy = 3 * y1,
    by = 3 * (y2 - y1) - cy,
    ay = 1 - cy - by;
  const X = s => ((ax * s + bx) * s + cx) * s;
  const Y = s => ((ay * s + by) * s + cy) * s;
  return u => {
    if (u <= 0) return 0;
    if (u >= 1) return 1;
    let lo = 0,
      hi = 1,
      s = u;
    for (let i = 0; i < 40; i++) {
      if (X(s) < u) lo = s;
      else hi = s;
      s = (lo + hi) / 2;
    }
    return Y(s);
  };
}
const CURVE = {
  enter: bezier(0.05, 0.7, 0.1, 1),
  exit: bezier(0.3, 0, 1, 1),
  move: bezier(0.2, 0, 0, 1),
  sweep: bezier(0.45, 0, 0.55, 1),
};
function spring(tau, { overshoot = 0.04, settle = 0.6 } = {}) {
  if (!(tau > 0)) return 0;
  const L = Math.log(clamp(overshoot, 1e-4, 0.9));
  const z = -L / Math.sqrt(Math.PI * Math.PI + L * L);
  const w = 4 / (z * settle);
  const r = Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * tau) * (Math.cos(w * r * tau) + (z / r) * Math.sin(w * r * tau));
}
const logLerp = (a, b, u) => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * u);
const hash = n => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const $ = id => document.getElementById(id);
const plain = html => html.replace(/<[^>]+>/g, '');
const mix = (a, b, u) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * u)).join(',')})`;
const HOT = [255, 220, 168];
const TEXT = [232, 238, 245];
const BRAND = [
  [0, 229, 255],
  [42, 245, 152],
  [180, 255, 57],
];

const F = window.FILM;
const { W, H } = F;
const S = Math.min(W, H) / 1080;
const CSS_W = 1440;
const CHROME = 78;
const CSS_H = 900 + CHROME;
const FORMAT = W / H > 1.5 ? 'wide' : W / H > 0.8 ? 'square' : 'tall';
const CROSS = 0.4; // an in-window crossfade (s)
const BURN = 0.95; // the frame burning from one picture to the next (s)
const PAGE_BURN = 0.85; // the page burning from one scene to the next (s)

// ---- the layout of each format ------------------------------------------------------------------------------------
const LAYOUT = {
  wide: { k: 0.88, top: 30, caption: 54, title: 84, line: 60 },
  square: { k: 1.0, top: 40, caption: 44, title: 72, line: 52 },
  tall: { k: 1.3, top: null, caption: 52, title: 84, line: 64 },
}[FORMAT];
const k0 = LAYOUT.k;
const restW = CSS_W * k0;
const restH = CSS_H * k0;
const restX = FORMAT === 'wide' ? (W - restW) / 2 : 0;
const restY = LAYOUT.top ?? Math.round((H - restH) / 2 - 90);
const captionY =
  FORMAT === 'tall'
    ? restY + restH + Math.max(70, (H - restY - restH) / 2 - LAYOUT.caption * 0.9)
    : H - (FORMAT === 'wide' ? 132 : 130);

$('favicon').innerHTML = F.icon
  .replace(/id="([^"]+)"/g, 'id="tab-$1"')
  .replace(/#([A-Za-z][\w-]*)\)/g, '#tab-$1)')
  .replace(/href="#([^"]+)"/g, 'href="#tab-$1"');
$('mark').innerHTML = F.icon;
for (const id of ['titleText', 'titleHot']) {
  $(id).innerHTML = F.words.title;
  $(id).style.fontSize = `${LAYOUT.title}px`;
}
$('titleSub').textContent = F.words.agent;
$('titleSub').style.fontSize = `${Math.round(LAYOUT.title * 0.36)}px`;
for (const id of ['line', 'lineHot']) {
  $(id).innerHTML = F.words.outro;
  $(id).style.fontSize = `${LAYOUT.line}px`;
}
$('chips').textContent = F.words.outroChips;
$('chips').style.fontSize = `${Math.round(LAYOUT.line * 0.52)}px`;
$('cta').textContent = F.words.cta;
$('cta').style.fontSize = `${Math.round(LAYOUT.line * 0.56)}px`;
$('note').textContent = F.words.note;
$('note').style.fontSize = `${Math.round(LAYOUT.line * 0.38)}px`;
$('caption').style.fontSize = `${LAYOUT.caption}px`;
const tabNewWidth = $('tabNew').offsetWidth;

// ---- the fire's canvases --------------------------------------------------------------------------------------------
const back = $('back');
const front = $('front');
const sparks = $('sparks');
back.width = front.width = W;
back.height = front.height = H;
sparks.width = W;
sparks.height = H;
const drawBack = createFire(back, Math.min(W, H));
const drawFront = createFire(front, Math.min(W, H));
const drawPage = createFire($('pageFire'), 900);
const sparksCtx = sparks.getContext('2d');
const pageSparksCtx = $('pageSparks').getContext('2d');

// ---- the timeline -------------------------------------------------------------------------------------------------
const parts = [];
let at = 0;
parts.push({ kind: 'title', start: at, dur: F.title.dur });
at += F.title.dur;
for (const s of F.scenes) {
  parts.push({ kind: 'scene', start: at, dur: s.dur, scene: s, enter: s.enter });
  at += s.dur;
}
parts.push({ kind: 'outro', start: at, dur: F.outro.dur, enter: 'burnFrame' });
at += F.outro.dur;
window.DURATION = at;
const scenes = parts.filter(p => p.kind === 'scene');
const firstScene = scenes[0];
const outro = parts.at(-1);
const msOf = (p, t) => (t - p.start) * 1000 * p.scene.speed;
const filmT = (p, ms) => p.start + ms / 1000 / p.scene.speed;
const sceneOf = name => scenes.find(p => p.scene.name === name);

// The words on the film's clock: the title (until the burn passes it), each scene's caption, the end card's line.
window.CAPTIONS = [{ from: 0.25, to: F.title.dur + BURN * 0.5, text: plain(F.words.title), card: true }];
for (const p of scenes) {
  const caps = p.scene.cues.filter(c => c.kind === 'caption');
  caps.forEach((c, i) => {
    const from = Math.max(p.start + (p.enter === 'burnPage' || p === firstScene ? 0.5 : 0.15), filmT(p, c.t));
    // The film's last caption stays until the burn to the end card takes it.
    const to = i + 1 < caps.length ? filmT(p, caps[i + 1].t) : p.start + p.dur + (p === scenes.at(-1) ? BURN * 0.5 : 0);
    window.CAPTIONS.push({ from, to, text: plain(c.text), html: c.text });
  });
}
const OUTRO_LINE = 1.0; // the line starts to be forged (s into the end card)
window.CAPTIONS.push({
  from: outro.start + OUTRO_LINE,
  to: outro.start + outro.dur,
  text: plain(F.words.outro),
  card: true,
});

// ---- what burns in each scene, on the capture's clock (ms) and in the page's css px -------------------------------
// From the story captures (../story/capture.mjs, 2026-12-12): the clicks and keys come from the cues; the moments
// the terminal prints and the commit list clears are read from the frames — after a new capture, check them with
// PROMO_AT. Rows of the diff are 20 px from y 160 (line n of the right side at 160 + 20(n-1)), the diff spans x 625-1435.
const clicksOf = name => sceneOf(name)?.scene.cues.filter(c => c.kind === 'click') ?? [];
const keysOf = name => sceneOf(name)?.scene.cues.find(c => c.kind === 'keys');
const review = {
  shown: (clicksOf('review')[1]?.t ?? 2232) + 450, // the diff opens after the click on src/server.ts
  steps: [clicksOf('review')[2]?.t ?? 4241, clicksOf('review')[3]?.t ?? 5614], // ↓ to chunk 2, ↓ to chunk 3
  fixClick: clicksOf('review')[4]?.t ?? 7677, // the click on line 4 (chunk 1)
  fix: keysOf('review')?.t ?? 8820, // ⌫: line 4 goes
};
const DIFF_X = 625;
const DIFF_W = 810;
const row = (from, to, shift = 0) => ({
  x: DIFF_X,
  y: 160 + 20 * (from - 1) - shift,
  w: DIFF_W,
  h: 20 * (to - from + 1),
});
const terminal = { checks: [4661, 4828, 4911], pass: 5228 };
const commit = {
  click: clicksOf('commit')[2]?.t ?? 4495,
  cleared: 5018, // the list empties (frame 98); the frame before it is f00097
  oldFrame: 'f00097.jpg',
  list: { x: 322, y: 94, w: 300, h: 414 },
  push: clicksOf('commit')[3]?.t ?? 6806,
  pushed: 7201, // "Pushed 3 commits to git.example.invalid (main)."
  pushedBox: { x: 330, y: 735, w: 282, h: 38 },
};

/** A level that rises in `inMs` from `t0` and falls in `outMs` from `t1` (ms). */
const level = (ms, t0, inMs, t1 = Infinity, outMs = 300) =>
  CURVE.enter(clamp((ms - t0) / inMs)) * (1 - CURVE.exit(clamp((ms - t1) / outMs)));
/** A flare: up in 120 ms, then dying away over `decay` ms. */
const flare = (ms, t0, decay = 900) =>
  ms < t0 ? 0 : ms < t0 + 120 ? (ms - t0) / 120 : Math.exp(-(ms - t0 - 120) / (decay / 3));

/** The ember rims of a scene at `ms` of its capture: [{x, y, w, h, k, flameH, kind}] in page px. */
function embersOf(name, ms, speed) {
  const out = [];
  if (name === 'review') {
    const shift = ms >= review.fix + 30 ? 20 : 0;
    const base = 0.3 * level(ms, review.shown, 600);
    const cur = [
      level(ms, review.fixClick, 250 * speed, review.fix, 200 * speed),
      level(ms, review.steps[0], 250 * speed, review.steps[1], 400 * speed),
      level(ms, review.steps[1], 250 * speed, review.fixClick, 400 * speed),
    ];
    const hunks = [row(3, 4), row(18, 21, shift), row(23, 23, shift)];
    hunks.forEach((r, i) => {
      const k = base + 0.62 * cur[i];
      if (k > 0.01) out.push({ ...r, kind: 'ember', k, flameH: 0 });
    });
    const f = flare(ms, review.fix, 1100 * speed);
    if (f > 0.01) out.push({ ...row(4, 4), kind: 'ember', k: 1.15 * f, flameH: 0.022 * f });
  }
  if (name === 'terminal') {
    const n = terminal.checks.filter(c => ms >= c).length;
    if (n) {
      const fresh = Math.max(...terminal.checks.map(c => flare(ms, c, 700 * speed)));
      out.push({ x: 355, y: 423, w: 390, h: 17 * n, kind: 'ember', k: 0.32 + 0.5 * fresh, flameH: 0 });
    }
    const f = flare(ms, terminal.pass, 1400 * speed);
    if (ms >= terminal.pass)
      out.push({ x: 355, y: 489, w: 120, h: 17, kind: 'ember', k: 0.38 + 0.8 * f, flameH: 0.03 * f });
  }
  if (name === 'commit') {
    const f = flare(ms, commit.pushed, 1500 * speed);
    if (ms >= commit.pushed) out.push({ ...commit.pushedBox, kind: 'ember', k: 0.3 + 0.9 * f, flameH: 0.03 * f });
  }
  return out;
}

/** Bursts of sparks: { t (film s), x, y, n, power (px/s), spread (rad), id, page (page px) or frame px }. */
const bursts = [];
{
  const r = sceneOf('review');
  if (r)
    bursts.push({
      t: filmT(r, review.fix),
      x: 1180,
      y: 230,
      n: 60,
      power: 380,
      spread: 2.2,
      id: 1,
      page: true,
      span: 500,
    });
  const tm = sceneOf('terminal');
  if (tm) {
    bursts.push({
      t: filmT(tm, terminal.pass),
      x: 410,
      y: 497,
      n: 80,
      power: 420,
      spread: 2.6,
      id: 2,
      page: true,
      span: 120,
    });
    terminal.checks.forEach((c, i) =>
      bursts.push({
        t: filmT(tm, c),
        x: 368,
        y: 431 + 16.5 * i,
        n: 12,
        power: 200,
        spread: 1.6,
        id: 3 + i,
        page: true,
      }),
    );
  }
  const c = sceneOf('commit');
  if (c) {
    bursts.push({
      t: filmT(c, commit.click),
      x: 414,
      y: 685,
      n: 26,
      power: 260,
      spread: 2.2,
      id: 7,
      page: true,
      span: 120,
    });
    bursts.push({
      t: filmT(c, commit.push),
      x: 357,
      y: 778,
      n: 30,
      power: 280,
      spread: 2.2,
      id: 8,
      page: true,
      span: 40,
    });
    bursts.push({
      t: filmT(c, commit.pushed),
      x: 470,
      y: 748,
      n: 70,
      power: 360,
      spread: 2.4,
      id: 9,
      page: true,
      span: 260,
    });
  }
}

// ---- where the camera looks (as the story film) --------------------------------------------------------------------
const looks = [];
for (const p of scenes) {
  for (const c of p.scene.cues) {
    if (c.kind === 'pointer') looks.push({ from: p.start, len: 0.01, at: c.at });
    if (c.kind === 'click') looks.push({ from: filmT(p, c.t) - 0.45, len: 0.8, at: c.at });
    if (c.kind === 'focus') looks.push({ from: filmT(p, c.t) - 0.1, len: 0.8, at: c.at });
  }
}
looks.sort((a, b) => a.from - b.from);
const focusAt = t => {
  let f = looks[0]?.at ?? { x: CSS_W / 2, y: 450 };
  for (const l of looks) {
    if (l.from > t) break;
    const u = CURVE.move(clamp((t - l.from) / l.len));
    f = { x: f.x + (l.at.x - f.x) * u, y: f.y + (l.at.y - f.y) * u };
  }
  return f;
};
const ZOOM = { open: 1, review: 1.3, terminal: 1.28, commit: 1.22 };
const reach = { wide: 1, square: 0.7, tall: 0.35 }[FORMAT];
const zoomOf = p => Math.pow(ZOOM[p.scene.name] ?? 1, reach);
const zoomAt = t => {
  let z = 1;
  for (const p of scenes) {
    if (p.start > t) break;
    z = logLerp(z, zoomOf(p), CURVE.move(clamp((t - p.start - 0.2) / 0.9)));
  }
  return z;
};

const pointerAt = (cues, ms) => {
  let pos = null;
  for (const c of cues) {
    if (c.t > ms) break;
    if (c.kind === 'pointer') pos = c.at;
    if (c.kind === 'move') {
      const u = clamp((ms - c.t) / c.ms);
      const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
      pos = { x: c.from.x + (c.to.x - c.from.x) * e, y: c.from.y + (c.to.y - c.from.y) * e };
    }
  }
  return pos;
};
const frameAt = (s, ms) => {
  let frame = s.frames[0];
  for (const f of s.frames)
    if (f.t <= ms) frame = f;
    else break;
  return `${s.dir}/${frame.file}`;
};
const images = new Map();
const preload = src => {
  if (!images.has(src)) {
    const img = new Image();
    img.src = src;
    images.set(src, img);
  }
};
const show = async (el, src) => {
  if (el.getAttribute('src') !== src) {
    el.src = src;
    await el.decode().catch(() => {});
  }
};

// ---- text in fire -------------------------------------------------------------------------------------------------
/** Text heated (1) to cooled (0): the letters from white-hot to their colours, a warm glow, a dark shadow to read. */
function heatText(el, heat) {
  el.style.color = mix(TEXT, HOT, heat);
  for (const g of el.querySelectorAll('.grad'))
    g.style.backgroundImage = `linear-gradient(90deg, ${mix(BRAND[0], HOT, heat)}, ${mix(BRAND[1], HOT, heat)} 52%, ${mix(BRAND[2], HOT, heat)})`;
  const glow =
    heat > 0.01 ? ` drop-shadow(0 0 ${Math.round(16 * heat)}px rgba(255,120,30,${(0.85 * heat).toFixed(3)}))` : '';
  return `drop-shadow(0 2px 10px rgba(0,0,0,0.75))${glow}`;
}
const maskOf = (dir, stops) =>
  `linear-gradient(${dir === 'up' ? 'to top' : 'to right'}, ${stops.map(([c, p]) => `${c} ${p.toFixed(2)}%`).join(', ')})`;
/** Forge text: the cool copy revealed behind a white-hot edge moving up (dir 'up') or to the right (u 0 → 1), heat
 * haze (a blur) settling. */
function forge(cool, hot, u, dir, heat, haze) {
  const e = 9;
  const p = -e + u * (100 + 2 * e);
  const coolMask = maskOf(dir, [
    ['#000', p - e],
    ['transparent', p],
  ]);
  const hotMask = maskOf(dir, [
    ['transparent', p - 3 * e],
    ['#000', p - e],
    ['#000', p - e * 0.2],
    ['transparent', p + e * 0.4],
  ]);
  cool.style.webkitMaskImage = cool.style.maskImage = u >= 1 ? 'none' : coolMask;
  hot.style.webkitMaskImage = hot.style.maskImage = hotMask;
  hot.style.opacity = u >= 1 ? 0 : 1;
  // Heat haze as the letters come: a blur that settles to sharp.
  const blur = haze > 0.01 ? ` blur(${(3.2 * haze * S).toFixed(2)}px)` : '';
  cool.style.filter = heatText(cool, heat) + blur;
  hot.style.filter = blur || 'none';
}

// ---- sparks -------------------------------------------------------------------------------------------------------
/** One spark's streak: hot white-yellow to orange to red as it ages. */
function streak(ctx, x0, y0, x1, y1, heat, width) {
  const c = heat > 0.66 ? [255, 236, 190] : heat > 0.33 ? [255, 160, 60] : [230, 70, 20];
  ctx.strokeStyle = `rgba(${c.join(',')},${Math.pow(heat, 0.7).toFixed(3)})`;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}
/** A burst at film time t: sparks thrown up and out, slowed by the air, floating up as they cool. */
function drawBurst(ctx, b, t, scale) {
  for (let j = 0; j < b.n; j++) {
    const r = k => hash(b.id * 1000 + j * 7 + k);
    const age = t - b.t - r(4) * 0.22;
    const life = 0.55 + 0.9 * r(3);
    if (age < 0 || age > life) continue;
    const a = -Math.PI / 2 + (r(1) - 0.5) * b.spread;
    const v = b.power * (0.35 + 0.65 * r(2)) * scale;
    const x0 = b.x + (r(5) - 0.5) * (b.span ?? 0);
    const pos = s => {
      const d = (1 - Math.exp(-2.4 * s)) / 2.4;
      return [
        x0 + Math.cos(a) * v * d + Math.sin(s * 6 + r(5) * 6) * 5 * s * scale,
        b.y + Math.sin(a) * v * d - 0.5 * 70 * scale * s * s,
      ];
    };
    const [x1, y1] = pos(age);
    const [xp, yp] = pos(Math.max(0, age - 0.04));
    streak(ctx, xp, yp, x1, y1, 1 - age / life, (1.1 + 1.3 * r(6)) * scale);
  }
}
/** Sparks off a burn front: born along it as it passes, thrown up and slowed by the air, glowing dots with short
 * tails. front(s) → y at film time s. */
function drawFrontSparks(ctx, t, start, dur, x0, w, frontAt, n, scale, id) {
  for (let j = 0; j < n; j++) {
    const r = k => hash(id * 1000 + j * 13 + k);
    const born = start + r(1) * dur;
    const life = 0.35 + 0.5 * r(2);
    const age = t - born;
    if (age < 0 || age > life) continue;
    const x = x0 + r(3) * w;
    const v = (140 + 220 * r(4)) * scale;
    const y0 = frontAt(born) - 20 * scale;
    const a = -Math.PI / 2 + (r(7) - 0.5) * 1.2;
    const pos = s => {
      const d = (1 - Math.exp(-3 * s)) / 3;
      return [x + Math.cos(a) * v * d + Math.sin(s * 5 + r(5) * 6) * 8 * scale * s, y0 + Math.sin(a) * v * d];
    };
    const [x1, y1] = pos(age);
    const [xp, yp] = pos(Math.max(0, age - 0.025));
    const heat = 1 - age / life;
    streak(ctx, xp, yp, x1, y1, Math.min(0.6, heat), (1.4 + 1.2 * r(6)) * scale);
  }
}
/** Embers floating up all the time: small glowing points that twinkle (slowly) and fade. */
function drawEmbers(ctx, t, strength) {
  const n = Math.round((60 * (W * H)) / (1920 * 1080));
  for (let i = 0; i < n; i++) {
    const period = 3.5 + 3 * hash(i * 3.1);
    const phase = hash(i * 5.7) * period;
    const cycle = Math.floor((t + phase) / period);
    const age = (t + phase) % period;
    const x = hash(i * 11.3 + cycle * 0.37) * W + Math.sin(age * 1.3 + i) * 22 * S + age * 8 * S;
    const y = H + 10 - age * (H / period) * (0.55 + 0.5 * hash(i * 2.9));
    const a = Math.sin((Math.PI * age) / period) * (0.55 + 0.45 * Math.sin(t * 3 + i)) * strength;
    if (a <= 0.02) continue;
    const size = (1.1 + 1.8 * hash(i * 7.7)) * S;
    ctx.fillStyle = `rgba(255,120,30,${(a * 0.25).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, size * 3.2, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = `rgba(255,214,150,${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, 2 * Math.PI);
    ctx.fill();
  }
}

// ---- the checks of ./render.mjs -------------------------------------------------------------------------------------
const captionSize = el => {
  el.style.fontSize = `${LAYOUT.caption}px`;
  return Math.max(30, Math.min(LAYOUT.caption, Math.floor((LAYOUT.caption * (W - 60)) / el.offsetWidth)));
};
window.CHECK = () => {
  const bad = [];
  const el = $('caption');
  el.style.display = 'block';
  for (const c of window.CAPTIONS.filter(c => !c.card)) {
    el.innerHTML = c.html;
    el.style.fontSize = `${captionSize(el)}px`;
    if (el.offsetWidth > W - 40) bad.push(`caption "${c.text}" is ${el.offsetWidth} px wide in ${W}`);
  }
  el.style.display = 'none';
  for (const [box, ids] of [
    ['title', ['titleText', 'titleSub']],
    ['card', ['mark', 'line', 'chips', 'cta', 'note']],
  ]) {
    $(box).style.display = 'flex';
    for (const id of ids) {
      const r = $(id).getBoundingClientRect();
      if (r.left < 20 || r.right > W - 20 || r.top < 20 || r.bottom > H - 20) bad.push(`${id} out of the frame`);
    }
    $(box).style.display = 'none';
  }
  return bad;
};
// The poster: the end card in full (the mark over the flames, the line, Add to Chrome).
window.POSTER = outro.start + outro.dur - 1.2;

// ---- a frame ------------------------------------------------------------------------------------------------------
const clipAbove = y => `polygon(0px 0px, ${W}px 0px, ${W}px ${y}px, 0px ${y}px)`;
const clipBelow = y => `polygon(0px ${y}px, ${W}px ${y}px, ${W}px ${H}px, 0px ${H}px)`;
/** The frame's burn front at u (0 → 1): from below the frame to above it. */
const frameFront = u => H * 1.06 - CURVE.sweep(u) * H * 1.36;
const pageFront = u => 900 * 1.06 - CURVE.sweep(u) * 900 * 1.36;

window.seek = async t => {
  const p = parts.find(q => t >= q.start && t < q.start + q.dur) ?? parts.at(-1);
  for (const id of ['caption', 'keys', 'title', 'card']) {
    $(id).style.display = 'none';
    $(id).style.clipPath = 'none';
  }
  $('stage').style.clipPath = 'none';
  sparksCtx.clearRect(0, 0, W, H);
  sparksCtx.globalCompositeOperation = 'lighter';
  sparksCtx.lineCap = 'round';
  const backBoxes = [];
  let bed = 0.6;
  let frameBurn = null;

  // ---- the frame burning from the title to the window, and from the window to the end card
  const burnPart = [firstScene, outro].find(q => t >= q.start && t < q.start + BURN);
  if (burnPart) {
    const u = (t - burnPart.start) / BURN;
    frameBurn = { front: frameFront(u), part: burnPart, u };
  }

  // ---- the title: ignites from below, the agent's line under it; burns away as the window comes
  if (t < firstScene.start + BURN) {
    const tl = t;
    $('title').style.display = 'flex';
    if (frameBurn) $('title').style.clipPath = clipAbove(frameBurn.front);
    const u = clamp((tl - 0.25) / 0.85);
    const heat = 1 - clamp((tl - 0.95) / 0.9);
    forge($('titleText'), $('titleHot'), u, 'up', heat * 0.85, 1 - clamp((tl - 0.25) / 1.3));
    const sub = CURVE.enter(clamp((tl - 1.2) / 0.45));
    $('titleSub').style.opacity = sub;
    $('titleSub').style.transform = `translateY(${(1 - sub) * 14}px)`;
    const r = $('titleText').getBoundingClientRect();
    const kick = Math.exp(-Math.pow((tl - 1.1) / 0.45, 2));
    // Flames start behind the letters' upper third (the letters hide their base) and rise above them.
    backBoxes.push({
      x: r.left + 20,
      y: r.top + r.height * 0.3,
      w: r.width - 40,
      h: r.height * 0.7,
      kind: 'words',
      k: (0.3 + 0.6 * kick) * u,
      flameH: 0.08 + 0.1 * kick,
    });
    bed = 0.7;
  }

  // ---- the end card: the mark rises from the flames, the line is forged, then the rest
  if (p.kind === 'outro' || frameBurn?.part === outro) {
    const ol = t - outro.start;
    $('card').style.display = 'flex';
    if (frameBurn) $('card').style.clipPath = clipBelow(frameBurn.front);
    const m = CURVE.enter(clamp((ol - 0.45) / 0.8));
    $('mark').style.transform = `translateY(${(1 - m) * 90 * S}px)`;
    $('mark').style.opacity = m;
    const lu = clamp((ol - OUTRO_LINE) / 1.0);
    forge($('line'), $('lineHot'), lu, 'right', (1 - clamp((ol - OUTRO_LINE - 0.9) / 1.0)) * 0.8, 0);
    $('line').style.opacity = lu > 0 ? 1 : 0;
    $('lineHot').style.opacity = lu > 0 && lu < 1 ? 1 : 0;
    $('chips').style.opacity = CURVE.enter(clamp((ol - 2.3) / 0.5));
    const ctaS = spring(Math.max(0, ol - 2.7), { overshoot: 0.05, settle: 0.5 });
    $('cta').style.transform = `scale(${0.85 + 0.15 * ctaS})`;
    $('cta').style.opacity = clamp(ctaS * 1.4);
    $('note').style.opacity = CURVE.enter(clamp((ol - 3.1) / 0.5));
    const mr = $('mark').getBoundingClientRect();
    // The mark rises out of flames that burn up behind it, then die down to a low glow.
    const blaze = 0.22 + 0.78 * Math.exp(-Math.pow((ol - 1.0) / 0.7, 2));
    backBoxes.push({
      x: mr.left - mr.width * 0.6,
      y: mr.top + mr.height * 0.55,
      w: mr.width * 2.2,
      h: mr.height * 0.45,
      kind: 'words',
      k: blaze,
      flameH: 0.06 + 0.14 * blaze,
    });
    if (lu > 0) {
      const lr = $('line').getBoundingClientRect();
      backBoxes.push({
        x: lr.left + 20,
        y: lr.top + lr.height * 0.35,
        w: lr.width - 40,
        h: lr.height * 0.65,
        kind: 'words',
        k: 0.3 * (1 - clamp((ol - 3) / 1.5)),
        flameH: 0.05,
      });
    }
    drawBurst(
      sparksCtx,
      {
        t: outro.start + 1.15,
        x: mr.left + mr.width / 2,
        y: mr.top - 6 * S,
        n: 46,
        power: 460,
        spread: 2.2,
        id: 20,
        span: mr.width * 1.6,
      },
      t,
      S,
    );
    bed = 0.75;
  }

  // ---- the window
  const winOut = frameBurn?.part === outro ? 0 : p.kind === 'outro' ? 1 : 0;
  const visible = t >= firstScene.start && !winOut;
  $('stage').style.display = visible ? 'block' : 'none';
  let pageBurn = null;
  let pageEmbers = [];
  const pageBursts = [];
  if (visible) {
    if (frameBurn?.part === firstScene) $('stage').style.clipPath = clipBelow(frameBurn.front);
    if (frameBurn?.part === outro) $('stage').style.clipPath = clipAbove(frameBurn.front);
    const settle = CURVE.enter(clamp((t - firstScene.start) / 1.4));
    const z = zoomAt(t) * logLerp(0.965, 1, settle);
    const K = k0 * z;
    const winW = CSS_W * K;
    const winH = CSS_H * K;
    const focus = focusAt(Math.min(t, outro.start));
    const wantX = W / 2 - focus.x * K;
    const winX =
      FORMAT === 'wide'
        ? clamp(wantX, Math.min(restX, restX + restW - winW), restX)
        : clamp(wantX, Math.min(0, W - winW), 0);
    const wantY = H * 0.46 - (CHROME + focus.y) * K;
    const winY = clamp(wantY, Math.min(restY, H - 40 - winH), restY);
    $('win').style.transform = `translate(${winX}px, ${winY}px) scale(${K})`;
    // The window burns behind once it is there: in with the burn that reveals it, out with the one that takes it.
    const there =
      frameBurn?.part === firstScene
        ? CURVE.sweep(clamp((frameBurn.u - 0.55) / 0.45))
        : frameBurn?.part === outro
          ? 1 - clamp(frameBurn.u / 0.35)
          : 1;
    backBoxes.push({ x: winX, y: winY, w: winW, h: winH, kind: 'window', k: 0.6 * there, flameH: 0.1 });
    // The line of fire round the window's edge, turning slowly.
    const turn = (t * 24) % 360;
    $('rim').style.background =
      `conic-gradient(from ${turn}deg, rgba(255,110,20,0) 0deg, rgba(255,140,40,0.85) 60deg, rgba(255,214,140,0.95) 80deg, rgba(255,90,10,0.5) 110deg, rgba(255,110,20,0) 170deg, rgba(255,110,20,0) 190deg, rgba(255,140,40,0.7) 250deg, rgba(255,200,120,0.8) 268deg, rgba(255,90,10,0) 330deg)`;
    const tabU = CURVE.enter(clamp((t - firstScene.start - 0.65) / 0.5));
    $('tabNew').style.width = `${Math.max(1, tabNewWidth * tabU)}px`;
    $('tabNew').style.opacity = tabU;

    const sp = p.kind === 'scene' ? p : scenes.at(-1);
    const s = sp.scene;
    const local = t - sp.start;
    const ms = p.kind === 'scene' ? msOf(sp, t) : Infinity;
    await show($('shot'), frameAt(s, ms));
    for (const f of s.frames.filter(f => f.t > ms).slice(0, 4)) preload(`${s.dir}/${f.file}`);
    const i = scenes.indexOf(sp);
    const prev = $('prev');
    prev.style.display = 'none';
    prev.style.clipPath = 'none';
    $('old').style.display = 'none';
    if (p.kind === 'scene' && i > 0) {
      if (sp.enter === 'burnPage' && local < PAGE_BURN) {
        const y = pageFront(local / PAGE_BURN);
        await show(prev, frameAt(scenes[i - 1].scene, Infinity));
        Object.assign(prev.style, {
          display: 'block',
          opacity: 1,
          clipPath: `polygon(0px 0px, 1440px 0px, 1440px ${y}px, 0px ${y}px)`,
        });
        pageBurn = { rect: { x: 0, y: 0, w: 1440, h: 900 }, front: y };
      } else if (sp.enter !== 'burnPage' && local < CROSS) {
        await show(prev, frameAt(scenes[i - 1].scene, Infinity));
        Object.assign(prev.style, { display: 'block', opacity: 1 - CURVE.move(local / CROSS) });
      }
    }
    // The committed changes burn off the list.
    if (s.name === 'commit' && p.kind === 'scene') {
      const tb = filmT(sp, commit.cleared);
      const u = (t - tb) / 0.8;
      const L = commit.list;
      if (u >= 0 && u < 1) {
        const y = L.y + L.h * 1.08 - CURVE.sweep(u) * L.h * 1.35;
        const old = $('old');
        await show(old, `${s.dir}/${commit.oldFrame}`);
        Object.assign(old.style, {
          display: 'block',
          clipPath: `polygon(${L.x}px ${L.y}px, ${L.x + L.w}px ${L.y}px, ${L.x + L.w}px ${y}px, ${L.x}px ${y}px)`,
        });
        pageBurn = { rect: L, front: y };
      }
      if (u >= 0 && u < 2.6)
        pageBursts.push(c =>
          drawFrontSparks(
            c,
            t,
            tb,
            0.8,
            L.x,
            L.w,
            s2 => L.y + L.h * 1.08 - CURVE.sweep(clamp((s2 - tb) / 0.8)) * L.h * 1.35,
            40,
            0.8,
            40,
          ),
        );
    }
    if (p.kind === 'scene') pageEmbers = embersOf(s.name, ms, s.speed);
    // Sparks off the page's burn front, while it burns and as they die after.
    if (p.kind === 'scene' && sp.enter === 'burnPage' && local < PAGE_BURN + 1.4)
      pageBursts.push(c =>
        drawFrontSparks(
          c,
          t,
          sp.start,
          PAGE_BURN,
          0,
          1440,
          s2 => pageFront(clamp((s2 - sp.start) / PAGE_BURN)),
          60,
          1,
          30 + i,
        ),
      );

    // The pointer and the ring of a click.
    const pos = p.kind === 'scene' && local > (i === 0 ? 0.9 : CROSS) ? pointerAt(s.cues, ms) : null;
    $('pointer').style.display = pos ? 'block' : 'none';
    if (pos) Object.assign($('pointer').style, { left: `${pos.x - 3}px`, top: `${pos.y - 2}px` });
    const click =
      p.kind === 'scene' &&
      [...s.cues].reverse().find(c => c.kind === 'click' && c.t <= ms && ms - c.t < 450 * s.speed);
    const ring = $('ring');
    if (click) {
      const u = (ms - click.t) / (450 * s.speed);
      const r = (10 + 30 * CURVE.enter(u)) / Math.min(1.2, K);
      Object.assign(ring.style, {
        display: 'block',
        left: `${click.at.x - r}px`,
        top: `${click.at.y - r}px`,
        width: `${2 * r}px`,
        height: `${2 * r}px`,
        opacity: 1 - CURVE.exit(u),
      });
    } else ring.style.display = 'none';

    // The caption: up and in, cooling from white-hot; out faster. Clipped with the window while the frame burns.
    const cap = [...window.CAPTIONS].reverse().find(c => !c.card && t >= c.from && t < c.to);
    if (cap) {
      const inU = CURVE.enter(clamp((t - cap.from) / 0.35));
      const outU = p.kind === 'outro' ? 0 : CURVE.exit(clamp((t - (cap.to - 0.22)) / 0.22));
      const el = $('caption');
      el.innerHTML = cap.html;
      el.style.display = 'block';
      el.style.clipPath = $('stage').style.clipPath;
      el.style.filter = heatText(el, 0.9 * (1 - CURVE.enter(clamp((t - cap.from) / 0.6))));
      Object.assign(el.style, {
        fontSize: `${captionSize(el)}px`,
        top: `${captionY}px`,
        opacity: inU * (1 - outU),
        transform: `translate(-50%, ${(1 - inU) * 24 + outU * 10}px)`,
      });
    }
    // The keys pressed: a badge for 1.1 s of film.
    const key =
      p.kind === 'scene' &&
      [...s.cues].reverse().find(c => c.kind === 'keys' && c.t <= ms && filmT(sp, ms) - filmT(sp, c.t) < 1.1);
    if (key) {
      const tau = filmT(sp, ms) - filmT(sp, key.t);
      const inS = spring(tau, { overshoot: 0.08, settle: 0.4 });
      const outU = CURVE.exit(clamp((tau - 0.9) / 0.2));
      const el = $('keys');
      el.textContent = key.text;
      Object.assign(el.style, {
        display: 'block',
        right: `${Math.max(30, W - (winX + winW) + 30)}px`,
        top: `${winY + (CHROME + 30) * K}px`,
        opacity: Math.min(1, inS) * (1 - outU),
        transform: `scale(${0.8 + 0.2 * inS})`,
      });
    }
  }

  // ---- the page's fire and sparks (inside the window, in its css px)
  drawPage({ t, boxes: pageEmbers, burn: pageBurn ? { ...pageBurn, k: 1 } : null });
  pageSparksCtx.setTransform(2, 0, 0, 2, 0, 0);
  pageSparksCtx.clearRect(0, 0, 1440, 900);
  pageSparksCtx.globalCompositeOperation = 'lighter';
  pageSparksCtx.lineCap = 'round';
  for (const b of bursts.filter(b => b.page && t >= b.t && t < b.t + 1.7)) drawBurst(pageSparksCtx, b, t, 1);
  for (const draw of pageBursts) draw(pageSparksCtx);

  // ---- the fire behind, the fire in front, the sparks in front
  drawBack({ t, ground: true, bed, bedH: 0.2, boxes: backBoxes, scale: 1 });
  drawFront({
    t,
    boxes: [],
    burn: frameBurn ? { rect: { x: 0, y: 0, w: W, h: H }, front: frameBurn.front, k: 1 } : null,
    scale: 1,
  });
  drawEmbers(sparksCtx, t, p.kind === 'scene' ? 0.6 : 1);
  for (const bp of [firstScene, outro].filter(q => t >= q.start && t < q.start + BURN + 1.4))
    drawFrontSparks(
      sparksCtx,
      t,
      bp.start,
      BURN,
      0,
      W,
      s2 => frameFront(clamp((s2 - bp.start) / BURN)),
      Math.round((80 * W) / 1920),
      S,
      50 + parts.indexOf(bp),
    );
};
