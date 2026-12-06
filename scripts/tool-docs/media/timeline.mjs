// The film's edit as data: from what the capture recorded (scripts/tool-docs/media/capture.mjs — every frame's picture,
// and for each step its frames and the boxes of its target, its focus and what it expected) and the captions of a page
// (page.<code>.md), the tracks the composition draws — the camera, the pointer, the outline of the step's target, the
// captions — and the subtitles. Pure: no Node, no DOM. composition.js imports it in the page, render.mjs and the tests
// in Node, so what is drawn and what is checked are one computation.
//
// A step's target and focus are followed: the capture takes their boxes with every frame (`track`), and the outline is
// drawn round the box of the very frame shown — a part the action moves is followed, a part that goes is let go (the
// outline has faded by the frame it is gone in). checkOutlines() holds the drawn outlines to those boxes before a film
// is encoded.
//
// Coordinates: a box is in the captured page's CSS pixels ({ x, y, width, height }, 1280×800); the camera maps them to
// the film's pixels (1600×1000). A frame number is the film's frame (30 a second).

/** The film's size and its parts, in the film's pixels. */
export const FILM = {
  width: 1600,
  height: 1000,
  fps: 30,
  /** The band at the bottom kept for the caption: the camera fits what it shows above it. */
  captionBand: 150,
  /** Space around what the camera shows, in the film's pixels. */
  margin: { x: 56, y: 36 },
  /** Never closer than 2 film pixels to a page pixel: the capture is ×2, so the text stays sharp. */
  maxScale: 2,
  /** The smallest width of the page the camera shows: a target alone is shown with its surroundings. */
  minWidth: 620,
};

/** How long things take, in frames. */
export const PACE = {
  /** The camera's move. */
  camera: 15,
  /** The pointer's way to a target: from `travel[0]` (short ways) to `travel[1]` frames. */
  travel: [10, 16],
  /** The ring of a click. */
  ring: 9,
  /** The outline appears this many frames before the action, and fades in and out over `fade`. */
  outlineLead: 9,
  fade: 6,
};

export const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const union = boxes => {
  const list = boxes.filter(Boolean);
  if (list.length === 0) return null;
  const x = Math.min(...list.map(b => b.x));
  const y = Math.min(...list.map(b => b.y));
  const right = Math.max(...list.map(b => b.x + b.width));
  const bottom = Math.max(...list.map(b => b.y + b.height));
  return { x, y, width: right - x, height: bottom - y };
};

export const intersect = (a, b) => {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const bottom = Math.min(a.y + a.height, b.y + b.height);
  return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null;
};

/**
 * A part's box at frame f from its track (`[{ f, box }]`, an entry where the box changed; `box` null while the part is
 * not there): the last entry at or before f, the first one before the track starts; undefined without a track.
 */
export const boxAt = (track, f) => {
  if (!track || track.length === 0) return undefined;
  let at = track[0].box;
  for (const k of track) {
    if (k.f > f) break;
    at = k.box;
  }
  return at;
};

/** The first frame in [from, to) where the tracked part is gone, or null. */
const goneIn = (track, from, to) => {
  if (!track) return null;
  if (boxAt(track, from) === null) return from;
  const k = track.find(e => e.f > from && e.f < to && e.box === null);
  return k ? k.f : null;
};

/** Is the box wholly inside the view? */
const within = (box, view) =>
  !!box &&
  box.x >= view.x &&
  box.y >= view.y &&
  box.x + box.width <= view.x + view.width &&
  box.y + box.height <= view.y + view.height;

const pad = (box, n) => ({ x: box.x - n, y: box.y - n, width: box.width + 2 * n, height: box.height + 2 * n });

/** The region of the film the camera fits a box into: everything above the caption's band, inside the margins. */
export const region = (film = FILM) => ({
  x: film.margin.x,
  y: film.margin.y,
  width: film.width - 2 * film.margin.x,
  height: film.height - film.captionBand - film.margin.y,
});

/**
 * The camera that shows `box` (page pixels): `{ cx, cy, scale }` — the page point at the region's centre and film
 * pixels per page pixel. The box is grown to `minWidth` (keeping the region's proportions) and the scale capped at
 * `maxScale`, times `zoom` when a step asks for it (still capped, and never closer than the whole box: a close-up does
 * not cut what it shows); the camera does not wander past `bounds` (the captured window) when the view is smaller than
 * it.
 */
export const cameraFor = (box, { bounds, zoom = 1, film = FILM } = {}) => {
  const r = region(film);
  const grown = pad(box, 12);
  const whole = Math.min(r.width / grown.width, r.height / grown.height);
  let scale = Math.min(whole, r.width / film.minWidth);
  scale = Math.min(scale * zoom, film.maxScale, whole);
  let cx = grown.x + grown.width / 2;
  let cy = grown.y + grown.height / 2;
  if (bounds) {
    const halfW = r.width / scale / 2;
    const halfH = r.height / scale / 2;
    cx =
      bounds.width <= 2 * halfW
        ? bounds.x + bounds.width / 2
        : clamp(cx, bounds.x + halfW, bounds.x + bounds.width - halfW);
    // Above, the window's top; below, the page may go on under the caption.
    cy =
      bounds.height <= 2 * halfH
        ? Math.max(cy, bounds.y + halfH)
        : clamp(cy, bounds.y + halfH, bounds.y + bounds.height - halfH);
  }
  return { cx, cy, scale };
};

/** Page point → film point under a camera. */
export const toFilm = (camera, x, y, film = FILM) => {
  const r = region(film);
  return {
    x: r.x + r.width / 2 + (x - camera.cx) * camera.scale,
    y: r.y + r.height / 2 + (y - camera.cy) * camera.scale,
  };
};

const mix = (a, b, t) => a + (b - a) * t;
const mixCamera = (a, b, t) => ({
  cx: mix(a.cx, b.cx, t),
  cy: mix(a.cy, b.cy, t),
  // the scale moves evenly in its logarithm: a zoom looks even, not fast first
  scale: Math.exp(mix(Math.log(a.scale), Math.log(b.scale), t)),
});

/**
 * The tracks of a captured tour. `cues`: the capture's record; `captions`: `{ title, steps: { <step id>: text } }` of
 * the page's language. Returns `{ frames, camera, pointer, clicks, outlines, captions }`:
 *   camera   [{ f, to: camera }] — a move that starts at frame f and takes PACE.camera frames
 *   pointer  [{ f, x, y, track? }] — where the pointer is at frame f (page pixels); it travels there before f; with
 *            `track` (a click on the step's target) it then stays on the target as it moves
 *   clicks   [{ f, x, y, track? }] — a ring at frame f, on the target as it moves (as the pointer)
 *   outlines [{ from, to, box, track?, step, kind }] — a frame drawn round the box (round the track's box of the frame
 *            when there is one), fading in at `from` and out at `to`; `step` (its index) and `kind` (target, focus)
 *            name the part, for checkOutlines()
 *   captions [{ from, to, text, count, title }] — `count`: «2/4» for a step, null for the tour's title
 */
export const buildTimeline = (cues, captions) => {
  const bounds = cues.window;
  const visible = box => (box ? (intersect(box, cues.view) ?? box) : null);
  // The whole tool with the window's top bar: where the film starts and ends.
  const overview = step => {
    const page = visible(step.page) ?? cues.view;
    return cameraFor(
      { x: bounds.x, y: bounds.y, width: bounds.width, height: page.y + page.height - bounds.y },
      { bounds },
    );
  };
  // A step: the tool's whole width, and from the top to the bottom of what the step touches and changes.
  const across = (step, box) => {
    const page = visible(step.page) ?? cues.view;
    return cameraFor({ x: page.x, y: box.y, width: page.width, height: box.height }, { bounds });
  };
  const camera = [{ f: 0, to: overview(cues.steps[0]) }];
  const pointer = [];
  const clicks = [];
  const outlines = [];
  const list = [];
  const spoken = cues.steps.filter(s => !s.silent);
  let previous = camera[0].to;
  const move = (f, to) => {
    const same =
      Math.abs(to.cx - previous.cx) < 1 &&
      Math.abs(to.cy - previous.cy) < 1 &&
      Math.abs(to.scale / previous.scale - 1) < 0.01;
    if (same) return f;
    // a move that would start before the previous one ended waits for it
    const last = camera.at(-1);
    const start = Math.max(f, last.f + PACE.camera);
    camera.push({ f: start, to });
    previous = to;
    return start;
  };
  for (const [stepIndex, step] of cues.steps.entries()) {
    const index = spoken.indexOf(step);
    const text = step.silent ? captions.title : captions.steps[step.id];
    if (text)
      list.push({
        from: step.lead,
        to: step.end,
        text,
        count: step.silent ? null : `${index + 1}/${spoken.length}`,
        title: step.silent,
      });
    if (step.do === 'hold') continue;
    const track = step.track ?? {};
    const target = visible(step.target);
    const focus = visible(step.focus) ?? target;
    // where the target is once the action has done its work: the camera shows it there too
    const moved = visible(boxAt(track.target, step.result) ?? null);
    const around = union([target, moved, focus, ...(step.boxes ?? []).map(visible)]);
    // The camera knows the step's end: during the lead it already goes where the action and its result are; a step
    // that zooms goes close to its focus once the page is there.
    // A close-up of the target itself goes there during the lead, as the outline appears; of a result, once the action
    // is done.
    if (step.zoom && focus) move(step.focus ? step.act : step.lead, cameraFor(focus, { bounds, zoom: step.zoom }));
    else if (around) move(step.lead, across(step, around));
    // The page scrolled to the result (it was out of view): the camera goes with it, to the result where it is now —
    // with the target when its outline stays to the end (no focus to hand over to).
    const settled = step.settled;
    // the frame the result is in view and the camera there: its outline appears then
    let arrived = null;
    if (settled) {
      arrived = settled.to;
      const seen = box => (box ? (intersect(box, settled.view ?? cues.view) ?? box) : null);
      const result = union([
        seen(settled.focus),
        ...(settled.boxes ?? []).map(seen),
        step.focus ? null : seen(settled.target),
      ]);
      if (result) {
        const at = step.zoom ? cameraFor(result, { bounds, zoom: step.zoom }) : across(settled, result);
        arrived = Math.max(settled.to, move(settled.from, at) + PACE.camera);
      }
    }
    for (const click of step.clicks ?? []) {
      const follow = click.follows && track.target ? { track: track.target } : {};
      pointer.push({ f: click.f, x: click.x, y: click.y, ...follow });
      clicks.push({ ...click, ...follow });
    }
    if (target) {
      const after = focus && !sameBox(focus, target) ? focus : null;
      // The target's outline hands over to the result's: after the result, or — when the page scrolls to the result —
      // fading while it scrolls, the result's appearing once the page and the camera are there.
      const handOver = Math.min(step.result + PACE.fade * 2, settled?.from ?? Infinity, step.end - PACE.fade);
      // a target the scroll to the result takes out of view lets its outline go while the page moves
      const scrolledAway = settled && !within(settled.target, settled.view ?? cues.view);
      const targetEnd = after ? handOver : scrolledAway ? settled.from : step.end - PACE.fade;
      const resultFrom = Math.min(arrived ?? handOver, step.end - PACE.fade);
      const outline = (from, to, box, kind) => {
        const own = track[kind];
        // a part that goes is let go: the outline has faded by the frame it is gone in
        const gone = goneIn(own, from, to + PACE.fade);
        const end = gone === null ? to : Math.min(to, gone - PACE.fade);
        if (end <= from) return;
        outlines.push({ from, to: end, box, ...(own ? { track: own } : {}), step: stepIndex, kind });
      };
      outline(Math.max(step.lead, step.act - PACE.outlineLead), targetEnd, step.target, 'target');
      if (after) outline(resultFrom, step.end - PACE.fade, step.focus ?? step.target, step.focus ? 'focus' : 'target');
    }
  }
  const last = cues.steps.at(-1);
  move(last.end - PACE.camera - PACE.fade * 2, overview(last));
  return {
    frames: cues.frames.length,
    view: cues.view,
    camera,
    pointer,
    clicks,
    outlines,
    captions: list,
    firstPointer: firstPointer(cues),
    /** Each step's whole tool, as at the start: the poster's camera. */
    overviews: cues.steps.map(overview),
  };
};

const sameBox = (a, b) =>
  Math.abs(a.x - b.x) < 2 &&
  Math.abs(a.y - b.y) < 2 &&
  Math.abs(a.width - b.width) < 2 &&
  Math.abs(a.height - b.height) < 2;

/** Where the pointer rests before its first move: low on the window's right, out of the way. */
const firstPointer = cues => {
  const first = cues.steps.find(s => (s.clicks ?? []).length > 0);
  return first
    ? { f: first.lead, x: cues.view.x + cues.view.width * 0.78, y: cues.view.y + cues.view.height * 0.82 }
    : null;
};

/** The camera at frame f. */
export const cameraAt = (timeline, f) => {
  let at = timeline.camera[0].to;
  for (let i = 1; i < timeline.camera.length; i++) {
    const k = timeline.camera[i];
    if (f < k.f) break;
    const t = clamp((f - k.f) / PACE.camera, 0, 1);
    at = mixCamera(at, k.to, easeInOut(t));
    if (t < 1) return at;
    at = k.to;
  }
  return at;
};

/**
 * Where a pointer that rests at keyframe k is at frame f: its point, moved as its target moved since the click (the
 * target's box at f against its box at the click); where the target is gone, where it last was.
 */
const restAt = (k, f) => {
  if (!k.track) return { x: k.x, y: k.y };
  // the click is made between frames k.f - 1 and k.f: the target's box before it is the last picture's
  const then = boxAt(k.track, k.f - 1);
  let now = null;
  for (const e of k.track) {
    if (e.f > f) break;
    if (e.box) now = e.box;
  }
  now ??= then;
  if (!then || !now) return { x: k.x, y: k.y };
  return { x: k.x + now.x - then.x, y: k.y + now.y - then.y };
};

/** Is the camera between two places at frame f (a move under way)? */
export const cameraMovingAt = (timeline, f) => timeline.camera.slice(1).some(k => f >= k.f && f < k.f + PACE.camera);

/** The pointer at frame f, or null before it appears: `{ x, y, opacity }` in page pixels. */
export const pointerAt = (timeline, f) => {
  const start = timeline.firstPointer;
  if (!start || f < start.f) return null;
  const opacity = clamp((f - start.f) / PACE.fade, 0, 1);
  let from = start;
  for (const k of timeline.pointer) {
    const away = restAt(from, Math.max(from.f, k.f - PACE.travel[1]));
    const distance = Math.hypot(k.x - away.x, k.y - away.y);
    const travel = Math.round(clamp(distance / 40, PACE.travel[0], PACE.travel[1]));
    const leave = Math.max(from.f, k.f - travel);
    if (f < leave) return { ...restAt(from, f), opacity };
    if (f < k.f) {
      const set = restAt(from, leave);
      const t = easeInOut((f - leave) / Math.max(1, k.f - leave));
      return { x: mix(set.x, k.x, t), y: mix(set.y, k.y, t), opacity };
    }
    from = k;
  }
  return { ...restAt(from, f), opacity };
};

/** The rings of the clicks at frame f: `[{ x, y, t }]`, t from 0 (the click) to 1 (gone). */
export const ringsAt = (timeline, f) =>
  timeline.clicks
    .filter(c => !c.hover && f >= c.f && f < c.f + PACE.ring)
    .map(c => ({ ...restAt(c, f), t: (f - c.f) / PACE.ring }));

/** The outlines at frame f: `[{ box, opacity, step, kind }]` — the box of that frame when the part is followed. */
export const outlinesAt = (timeline, f) =>
  timeline.outlines
    .filter(o => f >= o.from && f < o.to + PACE.fade)
    .map(o => ({
      box: (o.track ? boxAt(o.track, f) : null) ?? o.box,
      opacity: clamp(Math.min((f - o.from) / PACE.fade, (o.to + PACE.fade - f) / PACE.fade), 0, 1),
      step: o.step,
      kind: o.kind,
    }))
    .filter(o => o.opacity > 0);

/** How far apart two boxes are: the largest distance between their edges, page pixels. */
const drift = (a, b) =>
  Math.max(
    Math.abs(a.x - b.x),
    Math.abs(a.y - b.y),
    Math.abs(a.x + a.width - (b.x + b.width)),
    Math.abs(a.y + a.height - (b.y + b.height)),
  );

/** How far a drawn outline may be from its part's box, page pixels. */
export const OUTLINE_TOLERANCE = 3;
/** The space between a part and its outline, page pixels (the composition draws it so). */
export const OUTLINE_GAP = 6;
/** How far a fully shown outline may go past the window's view or into the caption's band, film pixels. */
export const OUTLINE_SPILL = 3;

/**
 * Where an outline may be drawn at frame f, in film pixels: the window's view (the page under the window's top bar)
 * as the camera shows it, inside the film and above the caption's band.
 */
export const outlineRoom = (cues, timeline, f, film = FILM) => {
  const cam = cameraAt(timeline, f);
  const view = intersect(cues.view, cues.window) ?? cues.view;
  const a = toFilm(cam, view.x, view.y, film);
  const b = toFilm(cam, view.x + view.width, view.y + view.height, film);
  return intersect(
    { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y },
    { x: 0, y: 0, width: film.width, height: film.height - film.captionBand },
  );
};

/** An outline's rectangle in film pixels at frame f (with its gap round the part). */
const outlineRect = (timeline, f, box, film = FILM) => {
  const cam = cameraAt(timeline, f);
  const a = toFilm(cam, box.x - OUTLINE_GAP, box.y - OUTLINE_GAP, film);
  const b = toFilm(cam, box.x + box.width + OUTLINE_GAP, box.y + box.height + OUTLINE_GAP, film);
  return { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y };
};

/** How far a rectangle goes past a room: the largest overflow over its four sides, 0 inside. */
const spill = (rect, room) =>
  room
    ? Math.max(
        0,
        room.x - rect.x,
        room.y - rect.y,
        rect.x + rect.width - (room.x + room.width),
        rect.y + rect.height - (room.y + room.height),
      )
    : Infinity;

/**
 * The film's check of its outlines, before it is encoded: on every frame, every outline drawn must lie on the box its
 * part has in that frame's picture (the capture's track) — within OUTLINE_TOLERANCE — and never over a part that is
 * gone; while fully shown (not fading), it stays inside the window's view as the camera shows it and above the
 * caption's band (OUTLINE_SPILL); a click on a target lands inside it. `drawnAt(f)`: the outlines drawn at frame f
 * (outlinesAt by default). Returns problems, one per outline at fault: its step, part, first frame and how far off.
 */
export const checkOutlines = (cues, timeline, drawnAt = f => outlinesAt(timeline, f)) => {
  const problems = [];
  const faults = new Map();
  const spills = new Map();
  for (let f = 0; f < cues.frames.length; f++)
    for (const o of drawnAt(f)) {
      const step = cues.steps[o.step];
      const track = step?.track?.[o.kind];
      const key = `${o.step}.${o.kind}`;
      if (!track) {
        if (!faults.has(key)) faults.set(key, { step, kind: o.kind, f, none: true });
        continue;
      }
      if (o.opacity >= 1) {
        const out = spill(outlineRect(timeline, f, o.box), outlineRoom(cues, timeline, f));
        if (out > OUTLINE_SPILL) {
          const fault = spills.get(key) ?? { step, kind: o.kind, f, out: 0, frames: 0 };
          fault.out = Math.max(fault.out, out);
          fault.frames++;
          spills.set(key, fault);
        }
      }
      const truth = boxAt(track, f);
      const off = truth === null ? Infinity : drift(o.box, truth);
      if (off <= OUTLINE_TOLERANCE) continue;
      const fault = faults.get(key) ?? { step, kind: o.kind, f, off: 0, frames: 0 };
      fault.off = Math.max(fault.off, off);
      fault.frames++;
      faults.set(key, fault);
    }
  for (const fault of faults.values()) {
    const at = `step ${fault.step?.id}: the outline of its ${fault.kind}`;
    if (fault.none)
      problems.push(`${at}: the capture has no boxes per frame (captured before they were): capture again`);
    else
      problems.push(
        `${at} is off its box from frame ${fault.f} (${(fault.f / FILM.fps).toFixed(1)} s), ${fault.frames} frame(s), ` +
          (fault.off === Infinity ? 'drawn over a part that is gone' : `by up to ${Math.round(fault.off)} px`),
      );
  }
  for (const fault of spills.values())
    problems.push(
      `step ${fault.step?.id}: the outline of its ${fault.kind} leaves the window's view or goes under the caption ` +
        `from frame ${fault.f} (${(fault.f / FILM.fps).toFixed(1)} s), ${fault.frames} frame(s), by up to ` +
        `${fault.out === Infinity ? 'all of it' : `${Math.round(fault.out)} px`}`,
    );
  for (const step of cues.steps)
    for (const click of step.clicks ?? []) {
      if (!click.follows || !step.track?.target) continue;
      const box = boxAt(step.track.target, click.f - 1);
      const inside =
        box &&
        click.x >= box.x - 1 &&
        click.x <= box.x + box.width + 1 &&
        click.y >= box.y - 1 &&
        click.y <= box.y + box.height + 1;
      if (!inside) problems.push(`step ${step.id}: the click at frame ${click.f} is not on its target`);
    }
  return problems;
};

/**
 * The film's check of its results, before it is encoded: what a step expected still holds on the step's last frame
 * (the capture asks again there, `held`), so the frame a step ends on — and its shot — shows the result.
 */
export const checkResults = cues =>
  cues.steps.flatMap(step =>
    step.held === undefined
      ? [`step ${step.id}: the capture did not ask again at the step's end (captured before it did): capture again`]
      : step.held.map(
          h =>
            `step ${step.id}: on its last frame (${step.end - 1}) ${JSON.stringify(h.expectation)} no longer holds: ${h.got}`,
        ),
  );

/** The caption at frame f: `{ text, count, title, opacity }` or null. A caption fades in and out over PACE.fade. */
export const captionAt = (timeline, f) => {
  const c = timeline.captions.find(x => f >= x.from && f < x.to);
  if (!c) return null;
  const opacity = clamp(Math.min((f - c.from + 1) / PACE.fade, (c.to - f) / PACE.fade), 0, 1);
  return { text: c.text, count: c.count, title: c.title, opacity };
};

const stamp = seconds => {
  const ms = Math.round(seconds * 1000);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const pad2 = n => String(n).padStart(2, '0');
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}.${String(ms % 1000).padStart(3, '0')}`;
};

/** The subtitles (WebVTT) of the captions: the same words and times as in the picture. */
export const webvtt = (timeline, fps = FILM.fps) =>
  `WEBVTT\n\n${timeline.captions
    .map((c, i) => `${i + 1}\n${stamp(c.from / fps)} --> ${stamp(c.to / fps)}\n${c.text}\n`)
    .join('\n')}`;
