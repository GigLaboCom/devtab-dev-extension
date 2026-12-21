/* global document, window, Image -- a page of its own, drawn by ./render.mjs */
// Every frame of the film «Copy as one line» from t alone (seconds). Story and captions: docs repository,
// video/one-line/README.md. The rules of motion are those of the other films (../story/composition.js): entrances
// decelerate, exits accelerate and are shorter, zoom in log scale, a whip of 7 frames with a blur that is zero on the
// landed frame, captured pixels never enlarged (the live take is ×2, drawn at up to 1.9 film px per css px).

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
const $ = id => document.getElementById(id);
const make = (parent, cls, css = {}) => {
  const el = document.createElement('div');
  el.className = cls;
  Object.assign(el.style, css);
  parent.append(el);
  return el;
};
const plain = html => html.replace(/<[^>]+>/g, '');
const span = (t, from, len) => clamp((t - from) / len);

const F = window.FILM;
const { W, H, words, live } = F;
const FRAME = 1 / F.fps;
/** What each size of the film places where (px). A narrow frame shows the left of a terminal and follows long lines. */
const FORMAT = W / H > 1.5 ? 'wide' : W / H > 0.8 ? 'square' : 'tall';
const NARROW = FORMAT !== 'wide';
const L = {
  wide: { middle: 462, pitch: 1080, caption: 936, size: 46, keys: 122 },
  square: { middle: 462, pitch: 1080, caption: 936, size: 46, keys: 122 },
  tall: { middle: 760, pitch: 1920, caption: 1400, size: 48, keys: 1250 },
}[FORMAT];

// ---- the times (s) --------------------------------------------------------------------------------------------------
const PASTE = 1.1;
const ENTER = 2.4;
/** The montage: when the camera lands on each terminal after the first. Shots get shorter toward the press. */
const LAND = [0, 5.3, 7.5, 9.6, 11.3];
const WHIP = 7 * FRAME;
const PRESS = 13.0;
const PRESSED = 0.42;
const OPEN = PRESS + PRESSED + 0.2;
/** The live take plays at its own speed from this moment of it (ms). */
const LIVE_FROM = 250;
const cueOf = kind => live.cues.find(c => c.kind === kind);
/** A narrow frame needs time to follow the pasted line to its end: the still picture before Enter is held longer. */
const HOLD = { ms: cueOf('paste').t + 1200, extra: NARROW ? 900 : 0 };
const liveAt = ms => OPEN + (ms - LIVE_FROM + (ms > HOLD.ms ? HOLD.extra : 0)) / 1000;
const liveMs = t => {
  const ms = (t - OPEN) * 1000 + LIVE_FROM;
  return ms <= HOLD.ms ? ms : Math.max(HOLD.ms, ms - HOLD.extra);
};
const at = Object.fromEntries(
  ['select', 'selected', 'menu', 'click', 'paste', 'enter', 'answer'].map(k => [k, liveAt(cueOf(k).t)]),
);
const CLOSE = at.answer + 3.1;
const CARD = CLOSE + PRESSED;
window.DURATION = Math.round((CARD + 5.3) * F.fps) / F.fps;

const caption = (id, from, to) => ({ from, to, html: words.captions[id], text: plain(words.captions[id]) });
window.CAPTIONS = [
  caption('copied', 0, 2.5),
  caption('half', 2.75, LAND[1] - 0.2),
  caption('shells', LAND[1] + 0.05, 8.0),
  caption('breaks', LAND[3] - 0.1, PRESS),
  caption('here', OPEN + 0.2, at.selected - 0.15),
  caption('menu', at.selected + 0.1, at.click + 0.6),
  caption('whole', at.answer + 0.1, CLOSE),
  { from: CARD, to: window.DURATION, text: plain(words.outro), card: true },
];
window.POSTER = at.answer + 1.6;
/** What sounds and when, for ./render.mjs. */
window.EVENTS = [
  { t: PASTE, kind: 'key' },
  { t: ENTER, kind: 'key' },
  { t: ENTER + 0.16, kind: 'wrong' },
  ...LAND.slice(1).flatMap(t => [
    { t: t - WHIP, kind: 'whoosh' },
    { t: t + 0.42, kind: 'wrong' },
  ]),
  { t: PRESS, kind: 'press' },
  { t: at.menu, kind: 'click' },
  { t: at.click, kind: 'click' },
  { t: at.paste, kind: 'key' },
  { t: at.enter, kind: 'key' },
  { t: at.answer + 0.05, kind: 'right' },
  { t: CLOSE, kind: 'press' },
];

// ---- the «before»: the terminals of the column ----------------------------------------------------------------------
// A terminal is as tall as what it prints, about the middle of the frame above the caption.
const TERM = { x: 80, middle: L.middle, pitch: L.pitch, top: 74, line: 42 };
const FROM = { kubectl: 'team chat', curl: 'API docs', docker: 'README', git: 'a CLI tool', pipe: 'runbook' };
const SOURCE = [
  [['── team chat ─────────────────────────────────────────────────────────', 'd']],
  [],
  [['restart it on staging:', '']],
  [],
  [['kubectl rollout restart deployment/ledger-api', '']],
  [['    --namespace payments --context staging-eu', '']],
  [],
  [['──────────────────────────────────────────────────────────────────────', 'd']],
  [],
];
/** What is wrong in a row: [first column, length], or nothing. */
const wrongIn = text => {
  const error = /^(zsh|bash): .*$/.exec(text);
  if (error) return [0, text.length];
  if (text.startsWith('dquote>')) return [0, 7];
  const hole = /minor( {3,})units/.exec(text);
  return hole ? [hole.index + 5, hole[1].length] : null;
};
const probe = make(document.body, 'row', {
  font: '400 28px/42px PlexMono, monospace',
  whiteSpace: 'pre',
  visibility: 'hidden',
});
probe.textContent = '0'.repeat(100);
await document.fonts.load('400 28px PlexMono');
await document.fonts.load('600 40px Plex');
const CELL = probe.offsetWidth / 100;
probe.remove();

const column = $('column');
const terms = F.before.map((scene, i) => {
  const above = i === 0 ? SOURCE : [];
  const height = TERM.top + (above.length + scene.states.at(-1).length) * TERM.line + 30;
  const top = TERM.middle - height / 2 + i * TERM.pitch;
  const el = make(column, 'term', { left: `${TERM.x}px`, top: `${top}px`, height: `${height}px` });
  const bar = make(el, 'bar');
  for (let d = 0; d < 3; d++) make(bar, 'dot');
  make(bar, 'shell').textContent = scene.shell;
  make(bar, 'from').textContent = FROM[scene.id];
  const rows = make(el, 'rows');
  const line = (runs, y) => {
    const row = make(rows, 'row', { top: `${y * TERM.line}px` });
    for (const [text, style] of runs) {
      const run = document.createElement('span');
      run.className = style;
      run.textContent = text;
      row.append(run);
    }
    return row;
  };
  above.forEach((runs, y) => line(runs, y));
  const text = runs => runs.map(([s]) => s).join('');
  const base = above.length;
  const [prompt, pasted] = scene.states;
  const end = scene.states.at(-1);
  const wrong = [];
  const put = (list, dy = 0) => list.map((runs, y) => ({ el: line(runs, base + y + dy), runs, y: base + y + dy }));
  const states = { prompt: put(prompt), pasted: i === 0 ? put(pasted) : [], end: put(end) };
  for (const row of states.end) {
    const found = wrongIn(text(row.runs));
    if (!found) continue;
    const place = { left: `${found[0] * CELL}px`, width: `${found[1] * CELL}px` };
    const tint = make(rows, 'tint', { ...place, top: `${row.y * TERM.line}px` });
    rows.prepend(tint);
    wrong.push({ y: row.y, tint, mark: make(rows, 'mark', { ...place, top: `${(row.y + 1) * TERM.line - 5}px` }) });
  }
  return { rows, states, wrong, cursor: make(rows, 'cursor'), base, text, top };
});
/** Where a terminal's row is in the column (film px at zoom 1). */
const rowY = (i, y) => terms[i].top + TERM.top + (y + 0.5) * TERM.line;
const drawTerm = (i, t) => {
  const { states, wrong, cursor, text } = terms[i];
  const enter = i === 0 ? ENTER : LAND[i] - 0.06;
  // The answers come row by row, a frame or two apart: quicker in the terminal that floods.
  const step = states.end.length > 12 ? 0.03 : 0.055;
  const own = i === 0 ? states.pasted.length : 1;
  const shownAt = y => enter + 0.1 + Math.max(0, y - own + 1) * step;
  const state = t < enter ? (i === 0 && t >= PASTE ? 'pasted' : 'prompt') : 'end';
  for (const [name, rows] of Object.entries(states))
    rows.forEach((row, y) => {
      row.el.style.display = name === state && (name !== 'end' || y < own || t >= shownAt(y)) ? 'block' : 'none';
    });
  const shown = states[state].filter((_, y) => state !== 'end' || y < own || t >= shownAt(y));
  const last = shown.at(-1);
  Object.assign(cursor.style, {
    display: Math.floor(t / 0.53) % 2 === 0 || state !== 'prompt' ? 'block' : 'none',
    left: `${text(last.runs).length * CELL}px`,
    top: `${last.y * TERM.line + 4}px`,
  });
  wrong.forEach(({ y, tint, mark }, n) => {
    const from = shownAt(states.end.length - 1) + 0.12 + n * 0.1;
    const u = CURVE.enter(span(t, from, 0.3));
    tint.style.opacity = t >= shownAt(y - terms[i].base) ? u : 0;
    mark.style.transform = `scaleX(${u})`;
    mark.style.display = u > 0 ? 'block' : 'none';
  });
};

// The camera along the column: keys of a point to look at (film px at zoom 1) and a zoom; a whip between terminals.
/** A zoom whose left edge is at x (film px at zoom 1). */
const fromLeft = (x, y, z) => ({ x: x + W / 2 / z, y, z });
const middle = i => H / 2 + i * TERM.pitch;
const centre = i => (NARROW ? fromLeft(50, middle(i), 0.93) : { x: W / 2, y: middle(i), z: 1 });
const drift = NARROW ? fromLeft(64, middle(0) + 6, 0.97) : { x: W / 2 - 30, y: middle(0) + 10, z: 1.05 };
const ZOOMS = {
  wide: [1.3, 1.06, 1.24, 1.06, 1.12],
  square: [1.25, 1.35, 1.3, 1.2, 1.25],
  tall: [1.3, 1.4, 1.35, 1.2, 1.3],
};
const near = i => {
  const z = ZOOMS[FORMAT][i];
  const ys = terms[i].wrong.map(w => rowY(i, w.y));
  const y = ys.reduce((a, b) => a + b, 0) / ys.length;
  // The terminal's left edge stays near the frame's; the caption's strip stays free of the rows looked at.
  const [below, down] = FORMAT === 'tall' ? [150, 250] : [60, 110];
  return fromLeft(NARROW ? TERM.x - 16 : TERM.x - 50, clamp(y + below, middle(i) - 60, middle(i) + down), z);
};
const KEYS = [
  { t: 0, len: 0.01, ...centre(0) },
  { t: 0.2, len: 2.2, ...drift },
  { t: ENTER + 0.15, len: 0.75, ...near(0) },
  ...LAND.slice(1).flatMap((t, n) => [
    { t: t - WHIP, len: WHIP, whip: true, ...centre(n + 1) },
    { t: t + 0.1, len: 0.9, ...near(n + 1) },
  ]),
];
const cameraAt = t => {
  let c = KEYS[0];
  for (const k of KEYS) {
    if (k.t > t) break;
    const u = (k.whip ? CURVE.turn : CURVE.move)(span(t, k.t, k.len));
    c = { x: lerp(c.x, k.x, u), y: lerp(c.y, k.y, u), z: logLerp(c.z, k.z, u) };
  }
  return c;
};

// ---- the live take in its window ------------------------------------------------------------------------------------
const CHROME = 78;
const WIN = { w: live.width, h: live.height + CHROME };
const REST = NARROW ? 0.72 : 1.16;
const cellAt = (col, row) => ({
  x: live.frame.x + 4 + col * live.grid.cell,
  y: live.frame.y + 34 + row * live.grid.line + CHROME,
});
const pastedRow = live.text.findIndex(l => l.startsWith('dev@devbox demo % kubectl'));
const whole = live.text[pastedRow];
const answer = live.text[pastedRow + 1];
// Keys of the page's left top corner in the frame (css px of the window) and the scale.
const rest = { t: OPEN, len: 0.01, x: WIN.w / 2 - W / 2 / REST, y: WIN.h / 2 - H / 2 / REST, k: REST };
const K = 1.75;
const TOP = FORMAT === 'tall' ? -77 : 128;
/** The end of the pasted line in the window (css px). */
const lineEnd = cellAt(whole.length, pastedRow).x;
const VIEW = NARROW
  ? [
      rest,
      { t: OPEN + 0.6, len: 0.9, x: 36, y: TOP, k: K },
      // The menu opens right of the command: to the side for it, then back to the prompt.
      { t: at.selected + 0.05, len: 0.7, x: 222, y: TOP, k: K },
      { t: at.click + 0.3, len: 0.7, x: 36, y: TOP, k: K },
      // Along the pasted line to its end, and back for the answer.
      { t: at.paste + 0.45, len: 1.1, x: lineEnd + 26 - W / K, y: TOP, k: K },
      { t: at.enter - 0.65, len: 0.7, x: 36, y: TOP, k: K },
    ]
  : [
      rest,
      { t: OPEN + 0.75, len: 0.9, x: 8, y: 92, k: 1.52 },
      { t: at.selected + 0.05, len: 0.8, x: 8, y: 132, k: 1.88 },
      { t: at.click + 0.35, len: 0.9, x: 14, y: 112, k: 1.52 },
    ];
const viewAt = t => {
  let v = VIEW[0];
  for (const n of VIEW) {
    if (n.t > t) break;
    const u = CURVE.move(span(t, n.t, n.len));
    v = { x: lerp(v.x, n.x, u), y: lerp(v.y, n.y, u), k: logLerp(v.k, n.k, u) };
  }
  return v;
};
const pointerAt = ms => {
  let pos = null;
  for (const c of live.cues) {
    if (c.t > ms) break;
    if (c.kind === 'pointer') pos = c.at;
    if (c.kind === 'move') {
      const u = clamp((ms - c.t) / c.ms);
      const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
      pos = { x: lerp(c.from.x, c.to.x, e), y: lerp(c.from.y, c.to.y, e) };
    }
  }
  return pos;
};
const pictures = new Map();
const picture = async file => {
  if (!pictures.has(file)) {
    const img = new Image();
    img.src = `/live/${file}`;
    pictures.set(file, img.decode());
  }
  return pictures.get(file);
};
const show = async ms => {
  let file = live.frames[0].file;
  for (const f of live.frames)
    if (f.t <= ms) file = f.file;
    else break;
  const src = `/live/${file}`;
  if ($('shot').getAttribute('src') === src) return;
  await picture(file);
  $('shot').src = src;
  await $('shot').decode();
};

// ---- what stands still: the words, the end card ---------------------------------------------------------------------
$('favicon').innerHTML = F.icon
  .replace(/id="([^"]+)"/g, 'id="tab-$1"')
  .replace(/#([A-Za-z][\w-]*)\)/g, '#tab-$1)')
  .replace(/href="#([^"]+)"/g, 'href="#tab-$1"');
$('mark').innerHTML = F.icon;
$('claim').innerHTML = words.outro;
$('chips').textContent = words.outroChips;
$('cta').textContent = words.cta;
$('note').textContent = words.note;
const CARD_AT = NARROW
  ? { mark: [230, 0], claim: [378, 58], chips: [580, 34], cta: [668, 36], note: [784, 28], rule: 546 }
  : { mark: [212, 0], claim: [372, 60], chips: [574, 34], cta: [660, 36], note: [780, 28], rule: 544 };
const CARD_Y = FORMAT === 'tall' ? 400 : 0;
for (const id of ['mark', 'claim', 'chips', 'cta', 'note'])
  Object.assign($(id).style, { top: `${CARD_AT[id][0] + CARD_Y}px`, fontSize: `${CARD_AT[id][1]}px` });
$('claim').style.width = NARROW ? '980px' : '1500px';
if (NARROW) $('note').style.width = '760px';
$('caption').style.fontSize = `${L.size}px`;
const LINE = { w: NARROW ? W - 90 : 1760, h: 8, y: H / 2 };
const RULE = { w: 620, h: 6, y: CARD_AT.rule + CARD_Y };

window.CHECK = () => {
  const bad = [];
  const el = $('caption');
  el.style.display = 'block';
  for (const c of window.CAPTIONS.filter(c => !c.card)) {
    el.innerHTML = c.html;
    if (el.offsetWidth > W - 80) bad.push(`caption "${c.text}" is ${el.offsetWidth} px wide`);
  }
  el.style.display = 'none';
  $('card').style.display = 'block';
  for (const id of ['mark', 'claim', 'chips', 'cta', 'note']) {
    const inside = document.createRange();
    inside.selectNodeContents($(id));
    const r = inside.getBoundingClientRect();
    if (r.left < 40 || r.right > W - 40 || r.bottom > H - 40) bad.push(`${id} out of the frame`);
  }
  if ($('claim').getBoundingClientRect().bottom > RULE.y) bad.push('the claim runs into its rule');
  return bad;
};

/** The frame pressed into its middle line: how tall it still is, 1 … 0. */
const pressed = (t, from) => 1 - CURVE.exit(span(t, from, PRESSED));

window.seek = async t => {
  for (const id of ['press', 'open', 'line', 'keys', 'caption', 'card', 'ring', 'whole', 'ran', 'pointer'])
    $(id).style.display = 'none';

  // ---- the column of terminals, then the press
  if (t < PRESS + PRESSED) {
    const c = cameraAt(t);
    const before = cameraAt(t - FRAME);
    const moved = Math.abs(c.y - before.y) * c.z;
    const blur = KEYS.some(k => k.whip && t > k.t && t < k.t + k.len - FRAME / 2) ? Math.min(56, moved * 0.2) : 0;
    $('press').style.display = 'block';
    $('press').style.transform = `scaleY(${Math.max(0.002, pressed(t, PRESS))})`;
    $('whipBlur').setAttribute('stdDeviation', `0 ${blur.toFixed(2)}`);
    $('press').style.filter = blur > 0.5 ? 'url(#whip)' : 'none';
    column.style.transform = `translate(${W / 2 - c.x * c.z}px, ${H / 2 - c.y * c.z}px) scale(${c.z})`;
    for (let i = 0; i < terms.length; i++) drawTerm(i, t);
  }

  // ---- the browser window, out of the line and back into it
  if (t >= OPEN && t < CLOSE + PRESSED) {
    const ms = liveMs(t);
    await show(ms);
    const v = viewAt(t);
    const u = CURVE.enter(span(t, OPEN, 0.5));
    $('open').style.display = 'block';
    $('open').style.transform = `scaleY(${Math.max(0.002, u * pressed(t, CLOSE))})`;
    $('win').style.transform = `translate(${-v.x * v.k}px, ${-v.y * v.k}px) scale(${v.k})`;
    const pos = pointerAt(ms);
    if (pos && t > OPEN + 0.4 && t < at.enter + 0.2)
      Object.assign($('pointer').style, {
        display: 'block',
        left: `${pos.x - 3}px`,
        top: `${pos.y - 2}px`,
        opacity: 1 - span(t, at.enter, 0.2),
      });
    const click = [at.menu, at.click].find(c => t >= c && t < c + 0.45);
    if (click) {
      const w = (t - click) / 0.45;
      const r = (9 + 24 * CURVE.enter(w)) / Math.sqrt(v.k);
      const p = click === at.menu ? cueOf('menu').at : cueOf('click').at;
      Object.assign($('ring').style, {
        display: 'block',
        left: `${p.x - r}px`,
        top: `${p.y - r}px`,
        width: `${2 * r}px`,
        height: `${2 * r}px`,
        opacity: 1 - CURVE.exit(w),
      });
    }
    // The pasted command is one line: the line runs under it; then what it answered is lit.
    const from = 'dev@devbox demo % '.length;
    const lineU = CURVE.move(span(t, at.paste + 0.15, 0.7));
    if (lineU > 0) {
      const p = cellAt(from, pastedRow + 1);
      Object.assign($('whole').style, {
        display: 'block',
        left: `${p.x}px`,
        top: `${p.y - CHROME - 1}px`,
        width: `${(whole.length - from) * live.grid.cell}px`,
        transform: `scaleX(${lineU})`,
        opacity: 1 - span(t, at.enter - 0.1, 0.2),
      });
    }
    const ranU = CURVE.enter(span(t, at.answer + 0.12, 0.35));
    if (ranU > 0) {
      const p = cellAt(0, pastedRow + 1);
      const grow = (1 - ranU) * 8;
      Object.assign($('ran').style, {
        display: 'block',
        left: `${p.x - 4 - grow}px`,
        top: `${p.y - CHROME - 1 - grow}px`,
        width: `${answer.length * live.grid.cell + 8 + 2 * grow}px`,
        height: `${live.grid.line + 2 + 2 * grow}px`,
        opacity: ranU,
      });
    }
  }

  // ---- the line: what is left of the pressed frame; the window opens out of it; under the end card's claim it stays
  const first = t >= PRESS + PRESSED - 0.12 && t < OPEN + 0.22;
  const second = t >= CLOSE + PRESSED - 0.12;
  if (first || second) {
    const from = (first ? PRESS : CLOSE) + PRESSED - 0.12;
    const u = CURVE.enter(span(t, from, 0.2));
    const rule = second ? CURVE.move(span(t, CARD + 0.12, 0.6)) : 0;
    const w = lerp(LINE.w, RULE.w, rule);
    const h = lerp(LINE.h, RULE.h, rule);
    Object.assign($('line').style, {
      display: 'block',
      width: `${w}px`,
      height: `${h}px`,
      left: `${(W - w) / 2}px`,
      top: `${lerp(LINE.y, RULE.y, rule) - h / 2}px`,
      opacity: u * (first ? 1 - CURVE.exit(span(t, OPEN, 0.22)) : 1),
      transform: `scaleX(${lerp(0.7, 1, u)})`,
    });
  }
  if (t >= CARD) {
    $('card').style.display = 'block';
    const rise = (id, delay, from = 26) => {
      const u = CURVE.enter(span(t, CARD + delay, 0.5));
      $(id).style.opacity = u;
      $(id).style.transform = `translateY(${(1 - u) * from}px)`;
    };
    rise('claim', 0.3, 40);
    rise('mark', 0.42, 40);
    rise('chips', 0.6, -26);
    const pop = spring(t - CARD - 0.8, { overshoot: 0.06, settle: 0.5 });
    $('cta').style.opacity = clamp(pop * 1.4);
    $('cta').style.transform = `scale(${0.85 + 0.15 * pop})`;
    rise('note', 1.05, -16);
  }

  // ---- the keys pressed, and the caption
  const key = [
    { t: PASTE, text: '⌘V' },
    { t: ENTER, text: '↵' },
    { t: at.menu, text: '⇧ + right-click' },
    { t: at.paste, text: '⌘V' },
    { t: at.enter, text: '↵' },
  ].findLast(k => t >= k.t && t < k.t + 1.1);
  if (key) {
    const s = spring(t - key.t, { overshoot: 0.08, settle: 0.35 });
    $('keys').textContent = key.text;
    Object.assign($('keys').style, {
      display: 'block',
      ...(FORMAT === 'tall' ? { left: '50%' } : { right: NARROW ? '56px' : '118px' }),
      top: `${L.keys}px`,
      fontSize: '44px',
      opacity: Math.min(1, s) * (1 - CURVE.exit(span(t, key.t + 0.9, 0.2))),
      transform: `${FORMAT === 'tall' ? 'translateX(-50%) ' : ''}scale(${0.8 + 0.2 * s})`,
    });
  }
  const cap = window.CAPTIONS.findLast(c => !c.card && t >= c.from && t < c.to);
  if (cap) {
    // The first caption is there on frame 0: the film's thumbnail says what happens.
    const inU = cap.from === 0 ? 1 : CURVE.enter(span(t, cap.from, 0.35));
    const outU = CURVE.exit(span(t, cap.to - 0.2, 0.2));
    $('caption').innerHTML = cap.html;
    Object.assign($('caption').style, {
      display: 'block',
      top: `${L.caption}px`,
      opacity: inU * (1 - outU),
      transform: `translate(-50%, ${(1 - inU) * 24 + outU * 10}px)`,
    });
  }
};
