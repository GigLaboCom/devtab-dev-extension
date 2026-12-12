/* global document, window, Image -- a page of its own, drawn by ./render.mjs */
// Every frame of the story film from t alone (seconds). The motion rules and curves are those of
// ../film/composition.js (~/self/video-skills, video-motion): entrances decelerate, exits accelerate and are shorter
// (C1-C3, T2), a scene change 350-450 ms (T1), zoom in log scale (C8), never past the captured pixels (K6: the captures
// are ×2, the window is drawn at 0.9-1.2 film px per css px).
// The film: a title card; four live scenes inside one browser window, the page crossfading from scene to scene while
// the window and its tabs stay; an end card. Wide (16:9) frames the whole window and pushes in a little; square and
// tall frames show the window larger than the frame and pan to where the action is.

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
const $ = id => document.getElementById(id);
const plain = html => html.replace(/<[^>]+>/g, '');

const F = window.FILM;
const { W, H } = F;
const CSS_W = 1440;
const CHROME = 78;
const CSS_H = 900 + CHROME;
const FORMAT = W / H > 1.5 ? 'wide' : W / H > 0.8 ? 'square' : 'tall';
const CROSS = 0.4; // a scene change (s): T1
const ENTER = 0.45;
const EXIT = 0.25;

// ---- the layout of each format ------------------------------------------------------------------------------------
const LAYOUT = {
  wide: { k: Math.min((W - 120) / CSS_W, (H - 50) / CSS_H), top: 25, caption: 42, title: 76, line: 56 },
  square: { k: 1.0, top: 40, caption: 38, title: 66, line: 50 },
  tall: { k: 1.3, top: null, caption: 46, title: 76, line: 62 },
}[FORMAT];
const k0 = LAYOUT.k;
const restW = CSS_W * k0;
const restH = CSS_H * k0;
const restX = FORMAT === 'wide' ? (W - restW) / 2 : 0;
const restY = LAYOUT.top ?? Math.round((H - restH) / 2 - 90);
const captionY =
  FORMAT === 'tall'
    ? restY + restH + Math.max(70, (H - restY - restH) / 2 - LAYOUT.caption * 0.9)
    : H - (FORMAT === 'wide' ? 150 : 130);

// The icon twice in one page: the tab's copy gets ids of its own, or the end card's would draw with the hidden one's.
$('favicon').innerHTML = F.icon
  .replace(/id="([^"]+)"/g, 'id="tab-$1"')
  .replace(/#([A-Za-z][\w-]*)\)/g, '#tab-$1)')
  .replace(/href="#([^"]+)"/g, 'href="#tab-$1"');
$('mark').innerHTML = F.icon;
$('titleText').innerHTML = F.words.title;
$('titleSub').textContent = F.words.agent;
$('titleText').style.fontSize = `${LAYOUT.title}px`;
$('titleSub').style.fontSize = `${Math.round(LAYOUT.title * 0.38)}px`;
$('line').innerHTML = F.words.outro;
$('line').style.fontSize = `${LAYOUT.line}px`;
$('chips').textContent = F.words.outroChips;
$('chips').style.fontSize = `${Math.round(LAYOUT.line * 0.52)}px`;
$('cta').textContent = F.words.cta;
$('cta').style.fontSize = `${Math.round(LAYOUT.line * 0.56)}px`;
$('note').textContent = F.words.note;
$('note').style.fontSize = `${Math.round(LAYOUT.line * 0.38)}px`;
$('caption').style.fontSize = `${LAYOUT.caption}px`;
const tabNewWidth = $('tabNew').offsetWidth;

// ---- the timeline -------------------------------------------------------------------------------------------------
const parts = [];
let at = 0;
parts.push({ kind: 'title', start: at, dur: F.title.dur });
at += F.title.dur;
for (const s of F.scenes) {
  parts.push({ kind: 'scene', start: at, dur: s.dur, scene: s });
  at += s.dur;
}
parts.push({ kind: 'outro', start: at, dur: F.outro.dur });
at += F.outro.dur;
window.DURATION = at;
const scenes = parts.filter(p => p.kind === 'scene');
const firstScene = scenes[0];
const outro = parts.at(-1);
/** A scene's ms of capture at film time t. */
const msOf = (p, t) => (t - p.start) * 1000 * p.scene.speed;
const filmT = (p, ms) => p.start + ms / 1000 / p.scene.speed;

// The captions on the film's clock (the .vtt too): the title, each scene's, the end card's line.
window.CAPTIONS = [{ from: 0, to: F.title.dur, text: plain(F.words.title), html: F.words.title, card: true }];
for (const p of scenes) {
  const caps = p.scene.cues.filter(c => c.kind === 'caption');
  caps.forEach((c, i) => {
    const from = Math.max(p.start + 0.15, filmT(p, c.t));
    const to = i + 1 < caps.length ? filmT(p, caps[i + 1].t) : p.start + p.dur;
    window.CAPTIONS.push({ from, to, text: plain(c.text), html: c.text });
  });
}
window.CAPTIONS.push({ from: outro.start, to: outro.start + outro.dur, text: plain(F.words.outro), card: true });
// The poster: the diff just fixed (the review's last second), or the middle of the film.
const review = scenes.find(p => p.scene.name === 'review');
window.POSTER = review ? review.start + review.dur - 0.9 : at / 2;

// ---- where the camera looks: the clicks and focus cues of every scene, on the film's clock -------------------------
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

// How close the camera is in each scene (×, on top of the format's scale): the diff and the terminal read larger than
// the page fits. Square and tall frames are larger already and go less far (in log scale). The change takes 0.9 s
// (CURVE.move) from the start of the scene.
const ZOOM = { open: 1, review: 1.32, terminal: 1.3, commit: 1.24 };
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

/** Where the pointer is at `ms` of a scene (css px of the page), or null. */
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

/** What does not fit: a caption wider than the frame even at its smallest, the title or the end card out of it. */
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
    ['card', ['line', 'chips', 'cta', 'note']],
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

window.seek = async t => {
  const p = parts.find(q => t >= q.start && t < q.start + q.dur) ?? parts.at(-1);
  for (const id of ['caption', 'keys', 'title', 'card']) $(id).style.display = 'none';

  // ---- the title card, and the end card
  if (p.kind === 'title') {
    const local = t;
    const inU = CURVE.enter(clamp(local / 0.5));
    const outU = CURVE.exit(clamp((local - (p.dur - EXIT)) / EXIT));
    Object.assign($('title').style, {
      display: 'flex',
      opacity: inU * (1 - outU),
      transform: `translateY(${(1 - inU) * 24 - outU * 12}px)`,
    });
    const subU = CURVE.enter(clamp((local - 0.5) / 0.4));
    $('titleSub').style.opacity = subU;
  }
  if (p.kind === 'outro') {
    const local = t - p.start;
    const inU = CURVE.enter(clamp((local - 0.2) / 0.6));
    Object.assign($('card').style, {
      display: 'flex',
      opacity: inU,
      transform: `scale(${logLerp(0.94, 1, inU)})`,
    });
    const ctaS = spring(Math.max(0, local - 0.7), { overshoot: 0.05, settle: 0.5 });
    $('cta').style.transform = `scale(${0.85 + 0.15 * ctaS})`;
    $('cta').style.opacity = clamp(ctaS * 1.4);
    $('note').style.opacity = CURVE.enter(clamp((local - 1.0) / 0.5));
  }

  // ---- the window: in with the first scene, out as the end card comes
  const winIn = CURVE.enter(clamp((t - firstScene.start) / ENTER));
  const winOut = CURVE.exit(clamp((t - outro.start) / 0.35));
  const visible = t >= firstScene.start && winOut < 1;
  $('stage').style.display = visible ? 'block' : 'none';
  if (!visible) return;
  $('stage').style.opacity = winIn * (1 - winOut);

  // The camera: wide pushes in a little through the scenes (log scale) and stays over its resting rectangle; square
  // and tall pan along the window to the point of interest.
  const z = zoomAt(t) * logLerp(0.96, 1, winIn) * logLerp(1, 0.97, winOut);
  const K = k0 * z;
  const winW = CSS_W * K;
  const winH = CSS_H * K;
  const focus = focusAt(t);
  // Centred on the point of interest, the window always covering its resting rectangle (and the frame, when larger).
  const wantX = W / 2 - focus.x * K;
  const winX =
    FORMAT === 'wide'
      ? clamp(wantX, Math.min(restX, restX + restW - winW), restX)
      : clamp(wantX, Math.min(0, W - winW), 0);
  const wantY = H * 0.46 - (CHROME + focus.y) * K;
  const winY = clamp(wantY, Math.min(restY, H - 40 - winH), restY) + (FORMAT === 'wide' ? 0 : (1 - winIn) * 30);
  $('win').style.transform = `translate(${winX}px, ${winY}px) scale(${K})`;

  // The new tab: it grows into the strip as the window comes in, the page fades in behind it.
  const tabU = CURVE.enter(clamp((t - firstScene.start - 0.1) / 0.5));
  $('tabNew').style.width = `${Math.max(1, tabNewWidth * tabU)}px`;
  $('tabNew').style.opacity = tabU;

  if (p.kind !== 'scene') {
    // The end card: the window keeps its last frame as it leaves.
    const last = scenes.at(-1);
    await show($('shot'), frameAt(last.scene, Infinity));
    $('shot').style.opacity = 1;
    for (const id of ['prev', 'pointer', 'ring']) $(id).style.display = 'none';
    return;
  }

  const s = p.scene;
  const local = t - p.start;
  const ms = msOf(p, t);
  await show($('shot'), frameAt(s, ms));
  for (const f of s.frames.filter(f => f.t > ms).slice(0, 4)) preload(`${s.dir}/${f.file}`);
  // The page: in after the tab on the first scene; crossfading from the scene before on the others.
  const i = scenes.indexOf(p);
  const prev = $('prev');
  if (i === 0) {
    $('shot').style.opacity = CURVE.enter(clamp((local - 0.25) / 0.4));
    prev.style.display = 'none';
  } else {
    $('shot').style.opacity = 1;
    const u = clamp(local / CROSS);
    if (u < 1) {
      await show(prev, frameAt(scenes[i - 1].scene, Infinity));
      prev.style.display = 'block';
      prev.style.opacity = 1 - CURVE.move(u);
    } else prev.style.display = 'none';
  }

  // The pointer (hidden while the page changes), and the ring of a click (450 ms, CURVE.exit).
  const pos = local > (i === 0 ? 0.6 : CROSS) ? pointerAt(s.cues, ms) : null;
  const pointer = $('pointer');
  pointer.style.display = pos ? 'block' : 'none';
  if (pos) Object.assign(pointer.style, { left: `${pos.x - 3}px`, top: `${pos.y - 2}px` });
  const click = [...s.cues].reverse().find(c => c.kind === 'click' && c.t <= ms && ms - c.t < 450 * s.speed);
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

  // The caption: up and in (350 ms, CURVE.enter), out faster (220 ms).
  const cap = [...window.CAPTIONS].reverse().find(c => !c.card && t >= c.from && t < c.to);
  if (cap) {
    const inU = CURVE.enter(clamp((t - cap.from) / 0.35));
    const outU = CURVE.exit(clamp((t - (cap.to - 0.22)) / 0.22));
    const el = $('caption');
    el.innerHTML = cap.html;
    el.style.display = 'block';
    Object.assign(el.style, {
      fontSize: `${captionSize(el)}px`,
      top: `${captionY}px`,
      opacity: inU * (1 - outU),
      transform: `translate(-50%, ${(1 - inU) * 24 + outU * 10}px)`,
    });
  }

  // The keys pressed: a badge for 1.1 s of film, in on a light spring (C6), out in 200 ms.
  const key = [...s.cues].reverse().find(c => c.kind === 'keys' && c.t <= ms && filmT(p, ms) - filmT(p, c.t) < 1.1);
  if (key) {
    const tau = filmT(p, ms) - filmT(p, key.t);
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
};
