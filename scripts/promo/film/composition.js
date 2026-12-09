/* global document, window, Image -- a page of its own, drawn by film-render.mjs */
// Every frame of the promo video from t alone (seconds). Numbers from ~/self/video-skills (video-motion): entrances
// decelerate and exits accelerate, exits 30-50 % shorter (C1-C3, T2); a scene change 400-600 ms (T1); zoom in log
// scale (C8) and never past ~1.4x of the captured pixels (K6); the landed frame is sharp (K7). The curves and the
// spring are those of video-effects' fx.mjs.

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

const F = window.FILM;
const { W, H } = F;
const ENTER = 0.35,
  EXIT = 0.22; // a scene's entrance and exit (s): T1, T2

// ---- the timeline ---------------------------------------------------------------------------------------------------
const parts = [];
let at = 0;
parts.push({ kind: 'intro', start: at, dur: F.intro.dur });
at += F.intro.dur;
for (const s of F.scenes) {
  parts.push({ kind: 'scene', start: at, dur: s.dur, scene: s });
  at += s.dur;
}
parts.push({ kind: 'outro', start: at, dur: F.outro.dur });
at += F.outro.dur;
window.DURATION = at;

// ---- the layout: the window fits under the tag, the caption rides over its lower edge ------------------------------
const square = W / H < 1.3;
const top = square ? 120 : 110;
const availW = W - (square ? 40 : 160);
const availH = H - top - (square ? 210 : 40);
const winW = Math.min(availW, availH * 1.6);
const winH = winW / 1.6;
const winX = (W - winW) / 2;
const winY = top + (availH - winH) / 2;
Object.assign($('win').style, { left: `${winX}px`, top: `${winY}px`, width: `${winW}px`, height: `${winH}px` });
$('mark').innerHTML = F.icon;
$('line').innerHTML = F.words.line;
$('chips').textContent = F.words.chips;

// The captions of all scenes on the film's clock, for the .vtt too.
window.CAPTIONS = [];
for (const p of parts.filter(p => p.kind === 'scene')) {
  const caps = p.scene.cues.filter(c => c.kind === 'caption');
  caps.forEach((c, i) => {
    const from = p.start + c.t / 1000 / p.scene.speed;
    const to = i + 1 < caps.length ? p.start + caps[i + 1].t / 1000 / p.scene.speed : p.start + p.dur;
    window.CAPTIONS.push({ from, to, text: c.text });
  });
}

/** A caption's last words in the gradient (the last two, or one when it has two or fewer). */
const captionHtml = text => {
  const words = text.split(' ');
  const last = words.length > 2 ? 2 : 1;
  return `${words.slice(0, -last).join(' ')} <span class="grad">${words.slice(-last).join(' ')}</span>`;
};
/** The caption's font size: 40 px, smaller (down to 30) when a longer language's caption would leave the frame. */
const CAPTION_PX = 40;
const CAPTION_MIN = 30;
const captionSize = el => {
  el.style.fontSize = `${CAPTION_PX}px`;
  const room = W - 60;
  return Math.max(CAPTION_MIN, Math.min(CAPTION_PX, Math.floor((CAPTION_PX * room) / el.offsetWidth)));
};
/** What does not fit: a caption wider than the frame even at its smallest size, a tag or a card line out of it. */
window.CHECK = () => {
  const bad = [];
  const el = $('caption');
  el.style.display = 'block';
  for (const c of window.CAPTIONS) {
    el.innerHTML = captionHtml(c.text);
    el.style.fontSize = `${captionSize(el)}px`;
    if (el.offsetWidth > W - 40) bad.push(`caption "${c.text}" is ${el.offsetWidth} px wide in ${W}`);
  }
  el.style.display = 'none';
  const tag = $('tag');
  tag.style.display = 'block';
  for (const s of F.scenes) {
    tag.textContent = s.tag;
    if (tag.offsetWidth > W - 40) bad.push(`tag "${s.tag}"`);
  }
  tag.style.display = 'none';
  showCard(true);
  for (const [line, chips] of [
    [F.words.line, F.words.chips],
    [F.words.outro, F.words.outroChips],
  ]) {
    $('line').innerHTML = line;
    $('chips').textContent = chips;
    for (const id of ['line', 'chips', 'name'])
      if ($(id).scrollWidth > $(id).clientWidth + 1 || $(id).getBoundingClientRect().right > W)
        bad.push(`card ${id} "${$(id).textContent}"`);
  }
  showCard(false);
  return bad;
};

const images = new Map();
const image = src => {
  let img = images.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    images.set(src, img);
  }
  return img;
};

/** Where the pointer is at `ms` of a scene (css px of the capture), or null before it first moved. */
const pointerAt = (cues, ms) => {
  let pos = null;
  for (const c of cues) {
    if (c.t > ms) break;
    if (c.kind === 'move') {
      const u = clamp((ms - c.t) / c.ms);
      const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
      pos = { x: c.from.x + (c.to.x - c.from.x) * e, y: c.from.y + (c.to.y - c.from.y) * e };
    }
  }
  return pos;
};
/** The camera's point of interest at `ms`: the last click, reached over 0.9 s (CURVE.move) from the one before. */
const focusAt = (cues, ms, scene) => {
  const clicks = cues.filter(c => c.kind === 'click');
  let focus = { x: scene.width / 2, y: scene.height / 2 };
  for (const c of clicks) {
    if (c.t - 600 > ms) break;
    const u = CURVE.move(clamp((ms - (c.t - 600)) / 900));
    focus = { x: focus.x + (c.at.x - focus.x) * u, y: focus.y + (c.at.y - focus.y) * u };
  }
  return focus;
};

const showCard = (on, opacity = 1, scale = 1) => {
  $('card').style.display = on ? 'flex' : 'none';
  $('card').style.opacity = opacity;
  $('card').style.transform = `scale(${scale})`;
};

window.seek = async t => {
  const p = parts.find(q => t >= q.start && t < q.start + q.dur) ?? parts.at(-1);
  const local = t - p.start;
  for (const id of ['stage', 'tag', 'caption', 'keys']) $(id).style.display = 'none';
  showCard(false);

  if (p.kind !== 'scene') {
    // The intro pulls back from 1.4x (log-camera, CURVE.enter, done by 90 % of the shot); the outro settles in.
    const intro = p.kind === 'intro';
    const u = clamp(local / (p.dur * 0.9));
    const scale = intro ? logLerp(1.4, 1, CURVE.enter(u)) : logLerp(0.92, 1, CURVE.enter(clamp(local / 0.8)));
    const out = intro ? 1 - CURVE.exit(clamp((local - (p.dur - EXIT)) / EXIT)) : 1;
    $('line').innerHTML = intro ? F.words.line : F.words.outro;
    $('chips').textContent = intro ? F.words.chips : F.words.outroChips;
    showCard(true, Math.min(out, CURVE.enter(clamp(local / 0.5))), scale);
    return;
  }

  const s = p.scene;
  const ms = local * 1000 * s.speed;
  // The frame: the last one shot at or before `ms`.
  let frame = s.frames[0];
  for (const f of s.frames)
    if (f.t <= ms) frame = f;
    else break;
  const img = $('shot');
  const src = `${s.dir}/${frame.file}`;
  if (img.getAttribute('src') !== src) {
    img.src = src;
    await img.decode().catch(() => {});
  }
  // Prefetch the next few.
  for (const f of s.frames.filter(f => f.t > ms).slice(0, 4)) image(`${s.dir}/${f.file}`);

  // The scene's entrance and exit.
  const enter = CURVE.enter(clamp(local / ENTER));
  const exit = CURVE.exit(clamp((local - (p.dur - EXIT)) / EXIT));
  const stage = $('stage');
  stage.style.display = 'block';
  stage.style.opacity = enter * (1 - exit);

  // The camera: a slow push-in toward the point of interest (1.0 → 1.12, log scale), the window's centre moving
  // with it; at most 1.12x, under K6's 1.4x.
  const k = winW / s.width; // capture css px → film px
  const zoom = logLerp(1, 1.12, CURVE.move(clamp(local / p.dur))) * logLerp(0.97, 1, enter);
  const focus = focusAt(s.cues, ms, s);
  const fx = winX + focus.x * k;
  const fy = winY + focus.y * k;
  // Zoom about the point of interest: it stays where it is on screen.
  // The window always covers at least its resting rectangle: nothing slides out of the frame.
  const camX = Math.min(winX * (1 - zoom), Math.max((winX + winW) * (1 - zoom), fx * (1 - zoom)));
  const camY = Math.min(winY * (1 - zoom), Math.max((winY + winH) * (1 - zoom), fy * (1 - zoom)));
  $('camera').style.transform = `translate(${camX}px, ${camY}px) scale(${zoom})`;

  // The pointer, and the ring of a click (400 ms, CURVE.exit).
  const pos = pointerAt(s.cues, ms);
  const pointer = $('pointer');
  pointer.style.display = pos ? 'block' : 'none';
  if (pos) Object.assign(pointer.style, { left: `${pos.x * k - 3}px`, top: `${pos.y * k - 2}px` });
  const click = [...s.cues].reverse().find(c => c.kind === 'click' && c.t <= ms && ms - c.t < 450);
  const ring = $('ring');
  if (click) {
    const u = (ms - click.t) / 450;
    const r = 10 + 34 * CURVE.enter(u);
    Object.assign(ring.style, {
      display: 'block',
      left: `${click.at.x * k - r}px`,
      top: `${click.at.y * k - r}px`,
      width: `${2 * r}px`,
      height: `${2 * r}px`,
      opacity: 1 - CURVE.exit(u),
    });
  } else ring.style.display = 'none';

  // The section's tag.
  const tag = $('tag');
  Object.assign(tag.style, {
    display: 'block',
    left: `${winX}px`,
    top: `${Math.max(12, winY - 58)}px`,
    opacity: enter * (1 - exit),
  });
  tag.textContent = s.tag;

  // The caption over the window's lower edge: up and in (350 ms, CURVE.enter), out faster (220 ms).
  const cap = [...window.CAPTIONS].reverse().find(c => t >= c.from && t < c.to);
  if (cap) {
    const inU = CURVE.enter(clamp((t - cap.from) / 0.35));
    const outU = CURVE.exit(clamp((t - (cap.to - 0.22)) / 0.22));
    const el = $('caption');
    el.innerHTML = captionHtml(cap.text);
    Object.assign(el.style, {
      display: 'block',
      fontSize: `${captionSize(el)}px`,
      top: `${square ? winY + winH + 40 : winY + winH - 120}px`,
      opacity: inU * (1 - outU),
      transform: `translate(-50%, ${(1 - inU) * 24 + outU * 10}px)`,
    });
  }

  // The keys pressed: a badge for 1.1 s, in on a light spring (C6: 5-15 %), out in 200 ms.
  const key = [...s.cues].reverse().find(c => c.kind === 'keys' && c.t <= ms && ms - c.t < 1100);
  if (key) {
    const tau = (ms - key.t) / 1000;
    const inS = spring(tau, { overshoot: 0.08, settle: 0.4 });
    const outU = CURVE.exit(clamp((tau - 0.9) / 0.2));
    const el = $('keys');
    el.textContent = key.text;
    Object.assign(el.style, {
      display: 'block',
      right: `${W - (winX + winW) + 30}px`,
      top: `${winY + 30}px`,
      opacity: Math.min(1, inS) * (1 - outU),
      transform: `scale(${0.8 + 0.2 * inS})`,
    });
  }
};
