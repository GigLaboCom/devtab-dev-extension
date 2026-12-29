// The edit of a manual film as data: from what the capture recorded (capture.mjs: every frame's pictures, the pointer,
// the rings, the steps) and the captions, the tracks the composition draws. Pure: no Node, no DOM — composition.js
// imports it in the page, render.mjs and the tests in Node, so what is drawn and what is checked are one computation.
// The geometry shared with the tools' films is theirs (../tool-docs/media/timeline.mjs).
//
// The desk is what is filmed: the screen of a Mac, 1600×1000 of its pixels — the menu bar, the browser's window with the
// page in it, windows over it. Every box is in the desk's pixels; the camera maps them to the film's.

import { boxAt, cameraFor, easeInOut, toFilm, union } from '../tool-docs/media/timeline.mjs';

export { boxAt, easeInOut, toFilm, union };

/** The page as it is captured, its pixels doubled. */
export const PAGE = { width: 1280, height: 720 };
export const DPR = 2;
export const DESK = { x: 0, y: 0, width: 1600, height: 1000 };
export const MENU_BAR = 26;
/** The browser's own bars: its tabs and its address. */
export const BARS = 84;
export const BROWSER = { x: 160, y: 36, width: PAGE.width, height: BARS + PAGE.height };
export const PAGE_AT = { x: BROWSER.x, y: BROWSER.y + BARS };

/** The film, in its own pixels: over a page column of 800 it is drawn 2:1 on a dense screen. */
export const FILM = {
  width: 1600,
  height: 1000,
  fps: 30,
  /** The band at the bottom kept for the caption: what a step shows is above it. */
  captionBand: 130,
  margin: { x: 0, y: 0 },
  /** At most this many film pixels for a desk pixel: the capture is ×2, so the text stays sharp. */
  maxScale: 1.9,
  /** The least width of the desk the camera shows. */
  minWidth: 842,
};
/** Desk pixels round what the camera is to show. */
const AIR = 26;
/** The least of it, where the view keeps to a column's edge: room for the ring. */
const EDGE = 8;

/** How long things take, in frames. */
export const PACE = {
  camera: 26,
  /** The film opens on the whole desk for so long, and ends on it. */
  opening: 22,
  tail: 50,
  /** The pointer's way to a target: by the distance, within these; a way beyond `far` desk pixels takes longer. */
  travel: [12, 26],
  far: 770,
  /** From the ring and the caption to the press. */
  before: 34,
  /** Between two keys under one caption. */
  between: 22,
  /** The result is seen at least so long. */
  after: 36,
  fade: 6,
  /** A ring goes faster than it comes: what the press led to may stand where the button stood. */
  unring: 3,
  click: 12,
  /** A window of the system opens so long after the press: at once would look like a cut. */
  opens: 9,
  window: { in: 7, out: 4 },
};
export const FAST_FROM = FILM.fps;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const mix = (a, b, t) => a + (b - a) * t;
const seconds = f => f / FILM.fps;

export const OVERVIEW = { cx: DESK.width / 2, cy: (FILM.height - FILM.captionBand) / 2, scale: 1 };

const pad = (b, n) => ({ x: b.x - n, y: b.y - n, width: b.width + 2 * n, height: b.height + 2 * n });

/**
 * The camera that shows a box with some air round it, no words cut at its left and at its top. A view that would begin
 * above the page — in the menu bar, in the middle of the browser's bars — begins at the page, or under the menu bar when
 * the browser's tabs are to be seen; from the left it begins at the page's main column (`main`: where that is on the
 * desk), or shows the sidebar whole. When the box is still in it.
 */
export const close = (box, main = null) => {
  const to = cameraFor(pad(box, AIR), { bounds: DESK, film: FILM });
  if (to.scale <= 1) return OVERVIEW;
  const view = viewOf(to);
  /** The first of `edges` a view so long can begin at with the box in it. */
  const begin = (size, start, length, edges) =>
    edges.find(edge => start - EDGE >= edge && start + length + EDGE <= edge + size);
  const y = view.y < PAGE_AT.y ? (begin(view.height, box.y, box.height, [PAGE_AT.y, MENU_BAR]) ?? view.y) : view.y;
  const x = main === null ? view.x : (begin(view.width, box.x, box.width, [main, BROWSER.x]) ?? view.x);
  return { ...to, cx: x + view.width / 2, cy: y + view.height / 2 };
};

/** The part of the desk a camera shows above the caption's band. */
export const viewOf = camera => {
  const width = FILM.width / camera.scale;
  const height = (FILM.height - FILM.captionBand) / camera.scale;
  return { x: camera.cx - width / 2, y: camera.cy - height / 2, width, height };
};
const holds = (view, b, room = 0) =>
  b.x >= view.x + room &&
  b.y >= view.y + room &&
  b.x + b.width <= view.x + view.width - room &&
  b.y + b.height <= view.y + view.height - room;

/** The pointer's way, in frames, by its distance in desk pixels: across the desk it takes longer, so as not to jump. */
export const travelFrames = distance =>
  Math.round(clamp(6 + Math.sqrt(distance) * 0.72, ...PACE.travel) + Math.max(0, distance - PACE.far) / 34);

/**
 * The camera of a take. For each step it goes where the hand goes as the hand does — with the result in the picture from
 * the start when both fit close enough to be read — and to the result once it is there, when it is not in the picture.
 * It stays where it is while what it is to show is in view and large enough, unless something is cut in that view and need
 * not be (the sidebar, the browser's bars): it never moves for its own sake.
 */
const cameraOf = cues => {
  const track = [{ f: 0, to: OVERVIEW }];
  let at = OVERVIEW;
  const go = (f, to) => {
    const start = Math.max(f, track.length > 1 ? track.at(-1).f + PACE.camera : 0);
    track.push({ f: start, to });
    at = to;
  };
  const show = (f, box, whole, main = null) => {
    const to = whole ? OVERVIEW : close(box, main);
    const enough = !whole && at.scale >= to.scale / 1.3 && at.scale <= to.scale * 1.25;
    // The view begins in the middle of something: of the sidebar, of the column, of the bars above the page.
    const cut = camera => {
      const { x, y } = viewOf(camera);
      return (
        (main !== null && x > BROWSER.x + 1 && Math.abs(x - main) > 1) ||
        (y > 1 && y < PAGE_AT.y - 1 && Math.abs(y - MENU_BAR) > 1)
      );
    };
    if (enough && holds(viewOf(at), box, 12) && (!cut(at) || cut(to))) return;
    if (whole && at === OVERVIEW) return;
    go(f, to);
  };
  for (const [i, step] of cues.steps.entries()) {
    const f = i === 0 ? PACE.opening : step.from;
    if (step.whole) {
      show(f, null, true);
      continue;
    }
    const { before, after, main } = step;
    const both = union([before, after]);
    const together = both && close(both).scale >= 1.3;
    if (together || before) show(f, together ? both : before, false, main);
    if (after) show(step.result, after, false, main);
  }
  const end = cues.steps.at(-1).end;
  if (at !== OVERVIEW) go(end, OVERVIEW);
  return track;
};

/**
 * The tracks of a take. `captions`: `{ <step id>: text }`. Returns `{ frames, camera, captions, … }` with what the
 * capture recorded (`layers`, `pointer`, `clicks`, `rings`, `fast`, `keys`).
 */
export const buildTimeline = (cues, captions) => ({
  frames: cues.frames,
  camera: cues.still ? [{ f: 0, to: OVERVIEW }] : cameraOf(cues),
  captions: cues.steps.map((s, i) => ({
    from: s.said,
    to: s.end,
    text: captions[s.id],
    count: `${i + 1}/${cues.steps.length}`,
    step: s.id,
  })),
  layers: cues.layers,
  pointer: cues.pointer,
  clicks: cues.clicks,
  rings: cues.rings,
  fast: cues.fast,
  // Keys pressed one after another under one caption: each is shown until the next one's turn.
  keys: cues.steps.flatMap(s =>
    s.keys.map(({ f, keys }, i) => ({
      from: i === 0 ? s.said : s.keys[i - 1].f + PACE.between - PACE.fade,
      press: f,
      to: i + 1 < s.keys.length ? f + PACE.between - PACE.fade : s.end,
      keys,
    })),
  ),
});

/** The camera at frame f. */
export const cameraAt = (timeline, f) => {
  let at = timeline.camera[0].to;
  for (const k of timeline.camera.slice(1)) {
    if (f < k.f) break;
    const t = clamp((f - k.f) / PACE.camera, 0, 1);
    if (t >= 1) {
      at = k.to;
      continue;
    }
    const e = easeInOut(t);
    // The scale moves evenly in its logarithm: a zoom looks even, not fast first.
    const scale = Math.exp(mix(Math.log(at.scale), Math.log(k.to.scale), e));
    // The centre moves with the scale, so the point both views share stands still.
    const u = Math.abs(k.to.scale - at.scale) < 1e-3 ? e : (1 / scale - 1 / at.scale) / (1 / k.to.scale - 1 / at.scale);
    return { cx: mix(at.cx, k.to.cx, u), cy: mix(at.cy, k.to.cy, u), scale };
  }
  return at;
};

/** The last entry of a track at or before f. */
const lastAt = (track, f) => {
  let at = null;
  for (const k of track) {
    if (k.f > f) break;
    at = k;
  }
  return at;
};

/** The pointer at frame f: `{ x, y, press }`, `press` from 0 to 1 as the button goes down; null before it is there. */
export const pointerAt = (timeline, f) => {
  const at = lastAt(timeline.pointer, f);
  if (!at) return null;
  const press = Math.max(0, ...timeline.clicks.map(c => 1 - Math.abs(f - c.f) / 3));
  return { x: at.x, y: at.y, press };
};

/** The circles of the clicks at frame f: `[{ x, y, t }]`, t from 0 to 1. */
export const clicksAt = (timeline, f) =>
  timeline.clicks.filter(c => f >= c.f && f < c.f + PACE.click).map(c => ({ ...c, t: (f - c.f) / PACE.click }));

/** The rings at frame f: `[{ box, opacity, step }]`, each round the box its part has in that frame's picture. */
export const ringsAt = (timeline, f) =>
  timeline.rings
    .filter(r => f >= r.from && f < r.to + PACE.unring)
    .map(r => ({
      box: boxAt(r.track, Math.min(f, r.to - 1)),
      opacity: clamp(Math.min((f - r.from + 1) / PACE.fade, (r.to + PACE.unring - f) / PACE.unring), 0, 1),
      step: r.step,
    }))
    .filter(r => r.box && r.opacity > 0);

/** The pictures at frame f, the nearest last: `[{ id, file, rect, opacity, scale }]`. */
export const layersAt = (timeline, f) =>
  timeline.layers
    .filter(l => f >= l.from && (l.to === null || f < l.to + PACE.window.out))
    .map(l => {
      const { in: opens, out: closes } = PACE.window;
      const come = l.from === 0 ? 1 : clamp((f - l.from + 1) / opens, 0, 1);
      const gone = l.to === null || f < l.to ? 0 : (f - l.to + 1) / closes;
      const file = lastAt(l.pictures, l.to === null ? f : Math.min(f, l.to - 1))?.file;
      return {
        id: l.id,
        rect: l.rect,
        z: lastAt(l.z, f).z,
        file,
        opacity: Math.min(1 - (1 - come) ** 3, 1 - gone),
        scale: 0.965 + 0.035 * (1 - (1 - come) ** 3),
      };
    })
    .filter(l => l.file && l.opacity > 0)
    .sort((a, b) => a.z - b.z);

/** The caption at frame f: `{ text, count, opacity }` or null. */
export const captionAt = (timeline, f) => {
  const c = timeline.captions.find(x => f >= x.from && f < x.to);
  if (!c) return null;
  return { ...c, opacity: clamp(Math.min((f - c.from + 1) / PACE.fade, (c.to - f) / PACE.fade), 0, 1) };
};

/** How many times faster than life the take is at frame f, when it is (a long wait); null. */
export const speedAt = (timeline, f) => timeline.fast.find(w => f >= w.from && f < w.to)?.speed ?? null;

/** The keys at frame f: `{ keys, down, opacity }` or null. */
export const keysAt = (timeline, f) => {
  const k = timeline.keys.find(x => f >= x.from && f < x.to);
  if (!k) return null;
  return {
    keys: k.keys,
    down: clamp(1 - Math.max(0, Math.abs(f - k.press) - 2) / 3, 0, 1),
    opacity: clamp(Math.min((f - k.from + 1) / PACE.fade, (k.to - f) / PACE.fade), 0, 1),
  };
};

/** Everything a frame is drawn from, as one text: two frames with the same are one picture. */
export const frameKey = (timeline, f) =>
  JSON.stringify([
    cameraAt(timeline, f),
    layersAt(timeline, f),
    ringsAt(timeline, f),
    pointerAt(timeline, f),
    clicksAt(timeline, f),
    captionAt(timeline, f),
    speedAt(timeline, f),
    keysAt(timeline, f),
  ]);

/** A film pixel or two. */
const SPILL = 3;
/** The farthest the pointer goes between two frames, film pixels: more would look like a jump. */
const POINTER_STEP = 190;

/**
 * The film's checks before it is encoded. `reading(text)`: milliseconds a caption needs. A shown ring stays in the
 * picture and above the caption; every press is inside its target; the pointer never jumps; every caption is there long
 * enough; what a step led to is in the picture, for a second at least.
 */
export const checkFilm = (cues, timeline, { reading, length = [15, 75] }) => {
  const problems = [];
  const at = f => `${seconds(f).toFixed(1)} s`;
  const long = seconds(timeline.frames);
  if (long < length[0] || long > length[1])
    problems.push(`the film lasts ${long.toFixed(1)} s (${length.join('–')} s)`);
  const spills = new Set();
  for (let f = 0; f < timeline.frames; f++) {
    const camera = cameraAt(timeline, f);
    for (const ring of ringsAt(timeline, f).filter(r => r.opacity >= 1)) {
      const a = toFilm(camera, ring.box.x, ring.box.y, FILM);
      const b = toFilm(camera, ring.box.x + ring.box.width, ring.box.y + ring.box.height, FILM);
      const out = Math.max(-a.x, -a.y, b.x - FILM.width, b.y - (FILM.height - FILM.captionBand));
      if (out > SPILL && !spills.has(ring.step)) {
        spills.add(ring.step);
        problems.push(`step ${ring.step}: its ring leaves the picture or goes under the caption at ${at(f)}`);
      }
    }
    if (f === 0) continue;
    const [was, now] = [pointerAt(timeline, f - 1), pointerAt(timeline, f)];
    if (!was || !now) continue;
    const step = Math.hypot(now.x - was.x, now.y - was.y) * camera.scale;
    if (step > POINTER_STEP && !cues.still) problems.push(`the pointer jumps ${Math.round(step)} px at ${at(f)}`);
  }
  for (const click of timeline.clicks) {
    const b = click.box;
    if (click.x < b.x || click.x > b.x + b.width || click.y < b.y || click.y > b.y + b.height)
      problems.push(`the press at ${at(click.f)} is not on its target`);
  }
  for (const c of timeline.captions) {
    const has = Math.round(seconds(c.to - c.from) * 1000);
    if (has + 1000 / FILM.fps < reading(c.text))
      problems.push(`step ${c.step}: «${c.text}» stays ${has} ms (${reading(c.text)} needed)`);
  }
  for (const step of cues.steps) {
    if (step.end - step.result < FILM.fps) problems.push(`step ${step.id}: its result is seen less than a second`);
    if (
      step.after &&
      !step.whole &&
      !holds(viewOf(cameraAt(timeline, step.end - 1)), step.after, -SPILL) &&
      !cues.still
    )
      problems.push(`step ${step.id}: its result is not whole in the picture`);
  }
  return problems;
};
