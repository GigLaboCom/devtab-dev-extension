// The film's composition: draws frame n from the capture (frames/, cues) and the edit (timeline.mjs). render.mjs calls
// window.TD.draw(n) and takes a screenshot; window.TD.posterFrame(n) draws the poster, window.TD.webp encodes it
// (Chrome's own encoder).
/* global document, window, getComputedStyle, createImageBitmap -- the composition page's own script */

import {
  buildTimeline,
  cameraAt,
  cameraMovingAt,
  captionAt,
  FILM,
  OUTLINE_GAP,
  outlinesAt,
  pointerAt,
  region,
  ringsAt,
} from './timeline.mjs';

const canvas = document.getElementById('stage');
const g = canvas.getContext('2d');
const captionEl = document.getElementById('caption');
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const ready = (async () => {
  const data = await (await fetch('data.json')).json();
  await document.fonts.load('500 31px "IBM Plex Sans"');
  await document.fonts.load('600 34px "IBM Plex Sans"');
  const timeline = buildTimeline(data.cues, data.captions);
  return { data, timeline };
})();

const bitmaps = new Map();
const bitmap = name => {
  if (!bitmaps.has(name)) {
    if (bitmaps.size > 6) bitmaps.delete(bitmaps.keys().next().value);
    bitmaps.set(
      name,
      fetch(`frames/${name}`)
        .then(r => r.blob())
        .then(b => createImageBitmap(b)),
    );
  }
  return bitmaps.get(name);
};

const roundRect = (x, y, w, h, r) => {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
};

/** The arrow of a pointer, its tip at (x, y), in film pixels. */
const drawPointer = (x, y, opacity) => {
  g.save();
  g.globalAlpha = opacity;
  g.translate(x, y);
  g.shadowColor = 'rgba(0, 0, 0, 0.28)';
  g.shadowBlur = 6;
  g.shadowOffsetY = 2;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, 29);
  g.lineTo(7, 22.5);
  g.lineTo(11.5, 33);
  g.lineTo(16.5, 31);
  g.lineTo(12, 20.5);
  g.lineTo(21, 20.5);
  g.closePath();
  g.fillStyle = '#ffffff';
  g.fill();
  g.shadowColor = 'transparent';
  g.lineWidth = 2;
  g.lineJoin = 'round';
  g.strokeStyle = '#111111';
  g.stroke();
  g.restore();
};

const draw = async (f, { pointer = true, caption = true, outline = true, title = false, step = null } = {}) => {
  const { data, timeline } = await ready;
  const { cues } = data;
  const n = Math.max(0, Math.min(cues.frames.length - 1, f));
  const image = await bitmap(cues.frames[n]);
  const cam = step === null ? cameraAt(timeline, n) : timeline.overviews[step];
  const r = region(FILM);
  const s = cam.scale;
  const ox = r.x + r.width / 2 - cam.cx * s;
  const oy = r.y + r.height / 2 - cam.cy * s;
  const at = (x, y) => ({ x: ox + x * s, y: oy + y * s });

  // The backdrop.
  const sky = g.createLinearGradient(0, 0, 0, r.y + r.height);
  sky.addColorStop(0, css('--backdrop-top'));
  sky.addColorStop(1, css('--backdrop-bottom'));
  g.fillStyle = sky;
  g.fillRect(0, 0, FILM.width, FILM.height);

  // The product's window: the page without the side panel, rounded, with a shadow.
  const w = cues.window;
  const p = at(w.x, w.y);
  const ww = w.width * s;
  const wh = w.height * s;
  const radius = 14;
  g.save();
  g.shadowColor = 'rgba(20, 30, 50, 0.18)';
  g.shadowBlur = 48;
  g.shadowOffsetY = 14;
  roundRect(p.x, p.y, ww, wh, radius);
  g.fillStyle = '#ffffff';
  g.fill();
  g.restore();
  g.save();
  roundRect(p.x, p.y, ww, wh, radius);
  g.clip();
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(image, w.x * cues.dpr, w.y * cues.dpr, w.width * cues.dpr, w.height * cues.dpr, p.x, p.y, ww, wh);
  g.restore();
  g.save();
  roundRect(p.x + 0.5, p.y + 0.5, ww - 1, wh - 1, radius);
  g.strokeStyle = 'rgba(20, 30, 50, 0.10)';
  g.lineWidth = 1;
  g.stroke();
  g.restore();

  // The outline of the step's target.
  if (outline)
    for (const o of outlinesAt(timeline, n)) {
      const gap = OUTLINE_GAP;
      const q = at(o.box.x - gap, o.box.y - gap);
      g.save();
      g.globalAlpha = o.opacity;
      g.shadowColor = css('--highlight');
      g.shadowBlur = 14;
      roundRect(q.x, q.y, (o.box.width + 2 * gap) * s, (o.box.height + 2 * gap) * s, 10);
      g.lineWidth = 3;
      g.strokeStyle = css('--highlight');
      g.stroke();
      g.restore();
    }

  // The caption's band: the page fades into the backdrop under the region the camera fits, so the caption sits on calm
  // ground and the page does not seem cut by it.
  const bandTop = r.y + r.height;
  const fadeFrom = bandTop - 8;
  const fadeTo = bandTop + 56;
  const fade = g.createLinearGradient(0, fadeFrom, 0, fadeTo);
  const ground = css('--backdrop-bottom');
  const [red, green, blue] = [1, 3, 5].map(i => parseInt(ground.slice(i, i + 2), 16));
  fade.addColorStop(0, `rgba(${red}, ${green}, ${blue}, 0)`);
  fade.addColorStop(1, ground);
  g.fillStyle = fade;
  g.fillRect(0, fadeFrom, FILM.width, fadeTo - fadeFrom);
  g.fillStyle = ground;
  g.fillRect(0, fadeTo, FILM.width, FILM.height - fadeTo);

  // The pointer and its clicks.
  let rings = 0;
  let pointerMoving = false;
  if (pointer) {
    for (const ring of ringsAt(timeline, n)) {
      rings++;
      const q = at(ring.x, ring.y);
      g.save();
      g.globalAlpha = 1 - ring.t;
      g.beginPath();
      g.arc(q.x, q.y, 8 + 30 * ring.t, 0, Math.PI * 2);
      g.lineWidth = 3;
      g.strokeStyle = css('--highlight');
      g.stroke();
      g.restore();
    }
    const pt = pointerAt(timeline, n);
    if (pt) {
      const q = at(pt.x, pt.y);
      drawPointer(q.x, q.y, pt.opacity);
      const before = pointerAt(timeline, n - 1);
      pointerMoving = !before || before.x !== pt.x || before.y !== pt.y || before.opacity !== pt.opacity;
    }
  }

  // The caption.
  const opening = timeline.captions.find(x => x.title);
  const c = title && opening ? { ...opening, opacity: 1 } : caption ? captionAt(timeline, n) : null;
  captionEl.hidden = !c;
  if (c) {
    captionEl.querySelector('.text').textContent = c.text;
    captionEl.querySelector('.count').textContent = c.count ?? '';
    captionEl.classList.toggle('title', !!c.title);
    captionEl.style.opacity = String(c.opacity);
  }
  // What was drawn, for the render's checks of the poster: rings, a pointer on its way, a camera between two places.
  return {
    frame: n,
    caption: c?.text ?? null,
    rings,
    pointerMoving,
    cameraMoving: step === null && cameraMovingAt(timeline, n),
  };
};

/** The caption's lines and box as drawn now: for the render's checks. */
const captionBox = () => {
  if (captionEl.hidden) return null;
  const text = captionEl.querySelector('.text');
  const box = captionEl.getBoundingClientRect();
  const lineHeight = parseFloat(getComputedStyle(text).lineHeight);
  return {
    text: text.textContent,
    left: box.left,
    right: box.right,
    top: box.top,
    bottom: box.bottom,
    lines: Math.round(text.getBoundingClientRect().height / lineHeight),
    clipped: text.scrollWidth > text.clientWidth + 1 || text.scrollHeight > text.clientHeight + 1,
  };
};

/** The poster's picture: frame f of step `step`, the whole tool, the tour's title as its caption, no pointer. */
const posterFrame = (f, step) => draw(f, { pointer: false, outline: false, title: true, step });

/** A screenshot (PNG, base64) as WebP — Chrome's encoder: the same bytes for the same picture. */
const webp = async base64 => {
  const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
  const out = document.createElement('canvas');
  out.width = image.width;
  out.height = image.height;
  out.getContext('2d').drawImage(image, 0, 0);
  return out.toDataURL('image/webp', 0.9);
};

window.TD = {
  ready: ready.then(({ data, timeline }) => ({ frames: data.cues.frames.length, captions: timeline.captions })),
  draw,
  posterFrame,
  webp,
  captionBox,
};
