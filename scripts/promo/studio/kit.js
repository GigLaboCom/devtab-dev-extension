/* global document, window, Image -- a page of its own, drawn by ./draw.mjs */
// What the terminal films share: the beat, the curves, a camera over the live take in a drawn browser window, captions,
// the pressed key or button, letters that burn, the end card. A film (/film/film.js) is its times, its cameras and what
// it draws of its own; everything is drawn from t alone. The method is that of «The hidden Enter» (../oneline2).

import { createFlame } from '/look/flame.js';

export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, u) => a + (b - a) * u;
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
export const CURVE = {
  enter: bezier(0.05, 0.7, 0.1, 1),
  exit: bezier(0.3, 0, 1, 1),
  move: bezier(0.2, 0, 0, 1),
  turn: bezier(0.65, 0, 0.35, 1),
  even: u => u,
};
export const spring = (tau, { overshoot = 0.05, settle = 0.45 } = {}) => {
  if (!(tau > 0)) return 0;
  const L = Math.log(overshoot);
  const z = -L / Math.sqrt(Math.PI * Math.PI + L * L);
  const w = 4 / (z * settle);
  const r = Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * tau) * (Math.cos(w * r * tau) + (z / r) * Math.sin(w * r * tau));
};
export const span = (t, from, len) => (len > 0 ? clamp((t - from) / len) : t >= from ? 1 : 0);
/** 0 … 1 of a hash: the same for the same number in every page. */
export const chance = n => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const $ = id => document.getElementById(id);
export const make = (parent, cls, css = {}) => {
  const el = document.createElement('div');
  el.className = cls;
  Object.assign(el.style, css);
  parent.append(el);
  return el;
};
export const place = (el, x, y, extra = '') => (el.style.transform = `translate(${x}px, ${y}px) ${extra}`);

const F = window.FILM;
export const { W, H, words, live } = F;
export const NARROW = W < 1400;
const TALL = H > W;
/** The height the cameras aim at: narrow frames keep room under it for the caption. */
export const CY = Math.round(H * (TALL ? 0.4 : NARROW ? 0.42 : 0.46));
export const pick = (wide, square, tall) => (TALL ? tall : NARROW ? square : wide);
export const BEAT = 0.6;
export const b = n => n * BEAT;
export const [CW, CH] = live.grid ? [live.grid.cell, live.grid.line] : [0, 0];
const CHROME = 78;
/** A cell of the take's terminal (its left top corner), px of the drawn window; and a point of the take's page. */
export const cell = (col, row) => ({ x: live.frame.x + 4 + col * CW, y: live.frame.y + 34 + row * CH + CHROME });
export const inWindow = ({ x, y }) => ({ x, y: y + CHROME });
export const cueOf = (kind, nth = 0) => live.cues.filter(c => c.kind === kind)[nth];
export const rowIn = (screen, start) => live.screens[screen].findIndex(l => l.trimStart().startsWith(start));

// A camera looks at a point (x, y of the window) with a zoom k. Zoom goes in log scale, and the point travels so that the
// move has one fixed point.
const between = (from, to, u) => {
  if (u <= 0) return from;
  if (u >= 1) return to;
  const k = logLerp(from.k, to.k, u);
  const same = Math.abs(Math.log(to.k / from.k)) < 0.06;
  const v = same ? 1 - u : (1 / k - 1 / to.k) / (1 / from.k - 1 / to.k);
  return { k, x: to.x + (from.x - to.x) * v, y: to.y + (from.y - to.y) * v };
};
export const camera = (keys, t) => {
  let c = keys[0];
  for (const key of keys.slice(1)) {
    if (key.t > t) break;
    c = between(c, key, (key.curve ?? CURVE.move)(span(t, key.t, key.len)));
  }
  return c;
};
export const look = (el, c) =>
  (el.style.transform = `translate(${W / 2 - c.x * c.k}px, ${CY - c.y * c.k}px) scale(${c.k})`);
/** This x at the left edge of the frame, this y where the camera aims. */
export const aim = (x, y, k) => ({ x: x + W / 2 / k, y, k });
/** This much of the window's width in the frame, from this x. */
export const fit = (x, wide, y) => aim(x, y, W / wide);

await Promise.all(
  ['400 18px Mono', '400 18px Plex', '600 72px Plex', '500 11px Plex'].map(f => document.fonts.load(f)),
);
const pictures = new Map(
  live.frames.map(f => {
    const img = new Image();
    img.src = `/live/${f.file}`;
    return [f.file, img];
  }),
);
await Promise.all([...pictures.values()].map(img => img.decode()));

const plain = html => html.replace(/<[^>]+>/g, '');
export const caption = (id, from, to, extra) => ({
  from,
  to,
  html: words.captions[id],
  text: plain(words.captions[id]),
  ...extra,
});

const MOUSE =
  '<svg viewBox="0 0 44 62"><rect x="2" y="2" width="40" height="58" rx="20" fill="#fff" stroke="#0b0f15" stroke-width="3.4"/>' +
  '<path d="M22 2 A20 20 0 0 1 42 22 V26 H22 Z" fill="#16c784" stroke="#0b0f15" stroke-width="3.4"/></svg>';

/** Starts the film: sets what ./draw.mjs asks of the page (seek, DURATION, CAPTIONS, EVENTS, FAST, POSTER, CHECK). */
export const start = film => {
  const { T, map, cam } = film;
  if (NARROW) document.body.classList.add('narrow', TALL ? 'tall' : 'square');
  Object.assign(window, {
    DURATION: T.end,
    CAPTIONS: [...film.captions, { from: T.card, to: T.end, text: plain(words.outro), card: true }],
    EVENTS: [...film.events, { t: T.close, kind: 'press' }],
    FAST: [...film.fast, [T.close, T.card + 0.75]],
    POSTER: film.poster,
  });

  // ---- what stands still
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
  for (const [id, top] of Object.entries(CARD_AT)) $(id).style.top = `${top}px`;
  const LINE = { w: Math.min(1800, W - 100), h: 8, y: CY };
  const RULE = { w: pick(760, 640, 700), h: 7, y: pick(542, 586, 990) };
  for (const id of ['sceneW', 'sceneL']) $(id).style.transformOrigin = `50% ${CY}px`;
  for (const id of ['sceneL', 'line', 'scrim', 'flash', 'grain', 'keys', 'caption', 'card']) $(id).style.zIndex = 2;
  // What the film draws of its own is over the dark under the caption, never over the caption.
  for (const id of ['keys', 'caption', 'card']) $(id).style.zIndex = 4;
  $('sceneL').style.zIndex = 3;
  $('bgGreen').style.zIndex = 1;

  // ---- the live take
  const liveMs = t => {
    const i = clamp(map.findIndex(([at]) => at > t) - 1, 0, map.length - 2);
    const [[t0, m0], [t1, m1]] = [map[i], map[i + 1]];
    return lerp(m0, m1, span(t, t0, t1 - t0));
  };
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
  const show = async ms => {
    const { file } = live.frames.findLast(f => f.t <= ms) ?? live.frames[0];
    const src = `/live/${file}`;
    if ($('shot').getAttribute('src') === src) return;
    $('shot').src = src;
    await $('shot').decode();
  };
  /** The flame: its text burns where it stands on the screen (`at`: its left top corner in the window, `scale` its size). */
  const FLAME = { x: 0, y: film.burn.top ?? Math.max(0, CY - 400), w: W, h: 720 };
  const { burn } = film;
  Object.assign($('flame').style, {
    left: `${FLAME.x}px`,
    top: `${FLAME.y}px`,
    width: `${FLAME.w}px`,
    height: `${FLAME.h}px`,
  });
  const flame = createFlame($('flame'), { px: 0.75, ...burn, at: FLAME });
  const burnt = make($('worldF'), 'row', {
    font: burn.font,
    letterSpacing: burn.spacing ?? '0',
    transformOrigin: '0 0',
  });
  burnt.style.lineHeight = `${burn.line}px`;
  burnt.textContent = burn.text;
  const drawW = async t => {
    const ms = liveMs(t);
    await show(ms);
    const c = camera(cam, t);
    look($('win'), c);
    const pos = pointerAt(ms);
    const seen = (film.pointer?.(t) ?? 1) * (pos ? 1 : 0);
    $('pointer').style.display = seen > 0 ? 'block' : 'none';
    if (seen > 0) {
      const near = film.clicks.map(at => 1 - Math.min(1, Math.abs(t - at - 0.03) / 0.09));
      Object.assign($('pointer').style, {
        left: `${pos.x - 3}px`,
        top: `${pos.y - 2}px`,
        transform: `scale(${1 - 0.18 * Math.max(0, ...near)})`,
        opacity: seen,
      });
    }
    const click = film.clicks.find(at => t >= at && t < at + 0.4);
    $('ring').style.display = click !== undefined ? 'block' : 'none';
    if (click !== undefined) {
      const w = (t - click) / 0.4;
      const r = 5 + 24 * CURVE.enter(w);
      const p = pointerAt(liveMs(click));
      Object.assign($('ring').style, {
        left: `${p.x - r}px`,
        top: `${p.y - r}px`,
        width: `${2 * r}px`,
        height: `${2 * r}px`,
        opacity: 1 - w,
      });
    }
    const burning = t > burn.from && t < burn.to;
    const shade = film.shade(t);
    $('shade').style.display = shade > 0 ? 'block' : 'none';
    $('shade').style.opacity = shade;
    for (const id of ['flame', 'worldF']) $(id).style.display = burning ? 'block' : 'none';
    if (burning) {
      const { x, y } = burn.at;
      const scale = burn.scale ?? 1;
      look($('worldF'), c);
      place(burnt, x, y, `scale(${scale})`);
      const wide = burn.advance ? burn.text.length * burn.advance : burnt.offsetWidth;
      flame({
        t,
        x: W / 2 + (x - c.x) * c.k,
        y: CY + (y - c.y) * c.k,
        k: c.k * scale,
        front: (wide + 90) * CURVE.turn(span(t, burn.from, 0.55)),
        strength: (1.3 - 0.3 * CURVE.move(span(t, burn.from + 0.6, 0.8))) * (1 - span(t, burn.to - 0.25, 0.25)),
      });
      $('worldF').style.opacity = 1 - span(t, burn.to - 0.25, 0.25);
    }
  };

  // ---- captions: words that rise out of a slight blur one after another
  let written = null;
  const write = cap => {
    if (written === cap) return;
    written = cap;
    $('caption').replaceChildren();
    const holder = document.createElement('div');
    holder.innerHTML = cap.html;
    for (const node of holder.childNodes) {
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
    $('scrim').style.display = cap ? 'block' : 'none';
    if (!cap) return;
    const out = CURVE.exit(span(t, cap.to - 0.18, 0.18));
    // Between two captions close to each other the dark under them stays.
    const [before, after] = [-0.3, 0.3].map(d =>
      window.CAPTIONS.some(
        c => c !== cap && !c.card && (d < 0 ? Math.abs(c.to - cap.from) : Math.abs(c.from - cap.to)) < 0.3,
      ),
    );
    $('scrim').style.opacity =
      (before || cap.from === 0 ? 1 : span(t, cap.from, 0.3)) * (after ? 1 : 1 - span(t, cap.to - 0.2, 0.2));
    write(cap);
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
    return [...bad, ...(film.check?.() ?? [])];
  };

  // ---- a frame
  const PRESSED = 0.36;
  const on = (id, yes) => ($(id).style.display = yes ? 'block' : 'none');
  window.seek = async t => {
    const inW = t < T.close + PRESSED;
    on('sceneW', inW);
    if (inW) {
      await drawW(t);
      $('sceneW').style.transform = `scaleY(${Math.max(0.002, 1 - CURVE.exit(span(t, T.close, PRESSED)))})`;
    }
    const c = camera(cam, t);
    look($('worldL'), c);
    on('sceneL', film.draw(t, c) && inW);
    $('bgRed').style.opacity = film.red?.(t) ?? 0;
    $('bgGreen').style.opacity = Math.max(film.green?.(t) ?? 0, 0.55 * span(t, T.card, 0.6));

    const second = t >= T.close + PRESSED - 0.1;
    on('line', second);
    if (second) {
      const u = CURVE.enter(span(t, T.close + PRESSED - 0.1, 0.2));
      const rule = CURVE.move(span(t, T.card + 0.02, 0.6));
      const w = lerp(LINE.w, RULE.w, rule);
      const h = lerp(LINE.h, RULE.h, rule);
      Object.assign($('line').style, {
        width: `${w}px`,
        height: `${h}px`,
        left: `${(W - w) / 2}px`,
        top: `${lerp(LINE.y, RULE.y, rule) - h / 2}px`,
        opacity: u,
        transform: `scaleX(${lerp(0.6, 1, u)})`,
      });
    }
    const flash = film.flashes.reduce((sum, [at, a]) => sum + (t >= at ? a * (1 - span(t, at, 0.22)) ** 2 : 0), 0);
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
      const pop = spring(t - T.cta, { overshoot: 0.08, settle: 0.5 });
      $('cta').style.opacity = clamp(pop * 1.4);
      $('cta').style.transform = `scale(${0.8 + 0.2 * pop})`;
      rise('note', 0.95, -16);
    }

    const key = film.keys.findLast(k => t >= k.t - 0.1 && t < k.t + (k.hold ?? 1));
    on('keys', Boolean(key));
    if (key) {
      const s = spring(t - key.t + 0.1, { overshoot: 0.1, settle: 0.3 });
      const down = Math.max(0, 1 - Math.abs(t - key.t - 0.05) / 0.08);
      const html = (key.mouse ? MOUSE : '') + key.text;
      if ($('keys').dataset.shown !== html) {
        $('keys').innerHTML = html;
        $('keys').dataset.shown = html;
      }
      Object.assign($('keys').style, {
        right: `${pick(96, 60, 60)}px`,
        top: `${pick(72, 50, 170)}px`,
        opacity: Math.min(1, s) * (1 - CURVE.exit(span(t, key.t + (key.hold ?? 1) - 0.18, 0.18))),
        transform: `translateY(${7 * down}px) scale(${0.75 + 0.25 * s})`,
        boxShadow: `0 ${7 - 6 * down}px 0 #98a4b1, 0 24px 60px rgba(0,0,0,.6)`,
      });
    }
    drawCaption(t);
  };
};
