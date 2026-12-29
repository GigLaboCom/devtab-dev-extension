// Draws frame n of a manual film from the take (frames/, cues) and the edit (timeline.mjs). render.mjs calls
// window.MF.draw(n) and takes a screenshot; window.MF.webp encodes the poster (Chrome's own encoder).
/* global document, window, getComputedStyle, createImageBitmap, devicePixelRatio -- the composition page's own script */

import {
  buildTimeline,
  cameraAt,
  captionAt,
  clicksAt,
  easeInOut,
  FILM,
  keysAt,
  layersAt,
  pointerAt,
  ringsAt,
  speedAt,
  toFilm,
} from './timeline.mjs';

const canvas = document.getElementById('stage');
canvas.width = Math.round(FILM.width * devicePixelRatio);
canvas.height = Math.round(FILM.height * devicePixelRatio);
const g = canvas.getContext('2d');
g.scale(canvas.width / FILM.width, canvas.height / FILM.height);
const el = id => document.getElementById(id);
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
/** Space between a part and its ring, desk pixels. */
const GAP = 5;

const ready = (async () => {
  const data = await (await fetch('data.json')).json();
  await Promise.all(['500 36px "IBM Plex Sans"', '600 26px "IBM Plex Sans"'].map(face => document.fonts.load(face)));
  return { data, timeline: buildTimeline(data.cues, data.captions) };
})();

const bitmaps = new Map();
const bitmap = file => {
  if (!bitmaps.has(file)) {
    if (bitmaps.size > 12) bitmaps.delete(bitmaps.keys().next().value);
    bitmaps.set(
      file,
      fetch(`frames/${file}`)
        .then(r => r.blob())
        .then(b => createImageBitmap(b)),
    );
  }
  return bitmaps.get(file);
};

const path = (x, y, w, h, radii) => {
  g.beginPath();
  g.roundRect(x, y, w, h, radii);
};

/** The corners of a window's picture, desk pixels: the browser's bars and the page under them are one window. */
const CORNERS = {
  browser: [12, 12, 0, 0],
  page: [0, 0, 12, 12],
  'menu-bar': 0,
  dock: 18,
  'chrome-permission': 16,
  'companion-menu': 7,
};

/** The arrow of a Mac's pointer, its tip at (x, y), in film pixels. */
const drawPointer = (x, y, press) => {
  g.save();
  g.translate(x, y);
  g.scale(1.42 * (1 - 0.16 * press), 1.42 * (1 - 0.16 * press));
  g.shadowColor = 'rgba(0, 0, 0, 0.35)';
  g.shadowBlur = 6;
  g.shadowOffsetY = 2;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, 24);
  g.lineTo(5.6, 18.7);
  g.lineTo(9.3, 27.2);
  g.lineTo(13.3, 25.5);
  g.lineTo(9.6, 17.2);
  g.lineTo(17.2, 17.2);
  g.closePath();
  g.lineJoin = 'round';
  g.lineWidth = 3.4;
  g.strokeStyle = '#ffffff';
  g.stroke();
  g.shadowColor = 'transparent';
  g.fillStyle = '#111111';
  g.fill();
  g.restore();
};

const draw = async n => {
  const { data, timeline } = await ready;
  const { dpr } = data.cues;
  const camera = cameraAt(timeline, n);
  const s = camera.scale;
  const at = (x, y) => toFilm(camera, x, y, FILM);
  const layers = layersAt(timeline, n);
  const images = await Promise.all(layers.map(l => bitmap(l.file)));

  const ground = css('--desk-bottom');
  const sky = g.createLinearGradient(0, 0, 0, FILM.height);
  sky.addColorStop(0, css('--desk-top'));
  sky.addColorStop(1, ground);
  g.fillStyle = sky;
  g.fillRect(0, 0, FILM.width, FILM.height);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';

  // The browser's window is two pictures, its bars and its page: one shadow for both.
  const shadow = (rect, opacity, corner) => {
    const p = at(rect.x, rect.y);
    g.save();
    g.globalAlpha = opacity;
    g.shadowColor = 'rgba(20, 30, 50, 0.34)';
    g.shadowBlur = 54 * Math.min(1.3, s);
    g.shadowOffsetY = 16 * Math.min(1.3, s);
    path(p.x, p.y, rect.width * s, rect.height * s, corner * s);
    g.fillStyle = '#ffffff';
    g.fill();
    g.restore();
  };
  const bars = layers.find(l => l.id === 'browser');
  for (const [i, layer] of layers.entries()) {
    const image = images[i];
    const { rect, opacity, scale } = layer;
    if (layer.id === 'page' && bars) shadow({ ...bars.rect, height: bars.rect.height + rect.height }, 1, 12);
    const corner = CORNERS[layer.id] ?? 12;
    const grown = {
      x: rect.x + (rect.width * (1 - scale)) / 2,
      y: rect.y + (rect.height * (1 - scale)) / 2,
      width: rect.width * scale,
      height: rect.height * scale,
    };
    const own = !['menu-bar', 'browser', 'page'].includes(layer.id);
    if (own) shadow(grown, opacity, corner);
    const [a, b] = [at(grown.x, grown.y), at(grown.x + grown.width, grown.y + grown.height)];
    g.save();
    g.globalAlpha = opacity;
    path(
      a.x,
      a.y,
      b.x - a.x,
      b.y - a.y,
      [corner].flat().map(r => r * s),
    );
    g.clip();
    g.drawImage(image, 0, 0, rect.width * dpr, rect.height * dpr, a.x, a.y, b.x - a.x, b.y - a.y);
    g.restore();
    if (own) {
      g.save();
      g.globalAlpha = opacity;
      path(a.x, a.y, b.x - a.x, b.y - a.y, corner * s);
      g.strokeStyle = 'rgba(20, 30, 50, 0.22)';
      g.lineWidth = 1;
      g.stroke();
      g.restore();
    }
    // The menu bar goes on past the desk's edges.
    if (layer.id === 'menu-bar' && camera.scale < 1)
      g.drawImage(image, 0, 0, 2, rect.height * dpr, 0, a.y, a.x, b.y - a.y);
  }

  // The part the step is about.
  for (const ring of ringsAt(timeline, n)) {
    const p = at(ring.box.x - GAP, ring.box.y - GAP);
    // It comes a little larger and settles on its part.
    const more = 7 * (1 - easeInOut(ring.opacity));
    g.save();
    g.globalAlpha = ring.opacity;
    g.shadowColor = css('--highlight');
    g.shadowBlur = 14;
    path(
      p.x - more,
      p.y - more,
      (ring.box.width + 2 * GAP) * s + 2 * more,
      (ring.box.height + 2 * GAP) * s + 2 * more,
      12,
    );
    g.lineWidth = 4;
    g.strokeStyle = css('--highlight');
    g.stroke();
    g.restore();
  }

  // The caption's band: the desk fades into its own colour there, so the caption covers nothing that can be read.
  const top = FILM.height - FILM.captionBand;
  const fade = g.createLinearGradient(0, top - 6, 0, top + 40);
  const [red, green, blue] = [1, 3, 5].map(i => parseInt(ground.slice(i, i + 2), 16));
  fade.addColorStop(0, `rgba(${red}, ${green}, ${blue}, 0)`);
  fade.addColorStop(1, ground);
  g.fillStyle = fade;
  g.fillRect(0, top - 6, FILM.width, FILM.height - top + 6);

  for (const click of clicksAt(timeline, n)) {
    const p = at(click.x, click.y);
    g.save();
    g.globalAlpha = 0.9 * (1 - click.t);
    g.beginPath();
    g.arc(p.x, p.y, 8 + 34 * (1 - (1 - click.t) ** 3), 0, Math.PI * 2);
    g.lineWidth = 4;
    g.strokeStyle = css('--highlight');
    g.stroke();
    g.restore();
  }
  const hand = pointerAt(timeline, n);
  if (hand) {
    const p = at(hand.x, hand.y);
    drawPointer(p.x, p.y, hand.press);
  }

  const caption = captionAt(timeline, n);
  el('caption').hidden = !caption;
  if (caption) {
    el('caption').querySelector('.text').textContent = caption.text;
    el('caption').querySelector('.count').textContent = caption.count;
    el('caption').style.opacity = String(caption.opacity);
  }
  const speed = speedAt(timeline, n);
  el('speed').hidden = !speed;
  if (speed) el('speed').textContent = `×${speed}`;
  const keys = keysAt(timeline, n);
  el('keys').hidden = !keys;
  if (keys) {
    el('keys').style.opacity = String(keys.opacity);
    el('keys').replaceChildren(
      ...keys.keys.split('+').map(key => {
        const cap = document.createElement('kbd');
        cap.textContent = { Meta: '⌘', Shift: '⇧', Alt: '⌥', Control: '⌃', Enter: '↩', Escape: 'esc' }[key] ?? key;
        cap.style.transform = `translateY(${7 * keys.down}px)`;
        cap.style.boxShadow = `0 ${8 - 7 * keys.down}px 0 #aeb7c6, 0 12px 26px rgb(15 20 30 / 22%)`;
        if (keys.down > 0.5) cap.style.background = '#dbe7ff';
        return cap;
      }),
    );
  }
};

/** The caption as drawn now, for the render's checks: its box in film pixels, and whether its text is cut. */
const captionBox = () => {
  if (el('caption').hidden) return null;
  const text = el('caption').querySelector('.text');
  const box = el('caption').getBoundingClientRect();
  return {
    left: box.left,
    right: box.right,
    top: box.top,
    bottom: box.bottom,
    cut: text.scrollWidth > text.clientWidth + 1,
  };
};

/** A screenshot (PNG, base64) as WebP. */
const webp = async base64 => {
  const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
  const out = document.createElement('canvas');
  out.width = image.width;
  out.height = image.height;
  out.getContext('2d').drawImage(image, 0, 0);
  return out.toDataURL('image/webp', 0.92);
};

window.MF = { ready: ready.then(() => true), draw, captionBox, webp };
