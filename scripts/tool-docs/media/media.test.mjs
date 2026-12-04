// The films' edit without a browser: the camera, the pointer, the outlines, the captions and the subtitles that
// timeline.mjs computes from a capture's record, and the captions' words (render.mjs).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { captionText } from './render.mjs';
import {
  buildTimeline,
  cameraAt,
  cameraFor,
  captionAt,
  FILM,
  outlinesAt,
  PACE,
  pointerAt,
  region,
  ringsAt,
  toFilm,
  webvtt,
} from './timeline.mjs';

const WINDOW = { x: 312, y: 0, width: 968, height: 800 };
const VIEW = { x: 312, y: 40, width: 968, height: 760 };
const PAGE = { x: 332, y: 88, width: 928, height: 560 };

/** A capture of three steps: the silent opening, a paste, a click with a focus elsewhere. */
const cues = () => ({
  window: WINDOW,
  view: VIEW,
  frames: Array.from({ length: 300 }, (_, i) => `f${Math.min(i, 3)}.png`),
  steps: [
    { id: 'open', do: 'hold', silent: true, lead: 0, act: 0, result: 0, end: 30, page: PAGE, clicks: [] },
    {
      id: 'paste',
      do: 'paste',
      silent: false,
      lead: 30,
      act: 51,
      result: 52,
      end: 150,
      target: { x: 332, y: 258, width: 458, height: 360 },
      boxes: [{ x: 332, y: 624, width: 70, height: 16 }],
      page: PAGE,
      clicks: [{ f: 51, x: 396, y: 284 }],
    },
    {
      id: 'sort',
      do: 'click',
      silent: false,
      lead: 150,
      act: 171,
      result: 172,
      end: 300,
      target: { x: 656, y: 190, width: 82, height: 16 },
      focus: { x: 802, y: 258, width: 458, height: 360 },
      boxes: [],
      page: PAGE,
      clicks: [{ f: 171, x: 697, y: 198 }],
    },
  ],
});
const captions = { title: 'Format and sort', steps: { paste: 'Paste JSON.', sort: 'Sort the keys.' } };

test('the camera fits a box above the caption’s band and never closer than ×2', () => {
  const r = region();
  const box = { x: 332, y: 258, width: 458, height: 360 };
  const cam = cameraFor(box);
  const a = toFilm(cam, box.x, box.y);
  const b = toFilm(cam, box.x + box.width, box.y + box.height);
  assert.ok(a.x >= r.x - 0.5 && b.x <= r.x + r.width + 0.5, 'inside horizontally');
  assert.ok(a.y >= r.y - 0.5 && b.y <= r.y + r.height + 0.5, 'above the caption');
  assert.ok(b.y <= FILM.height - FILM.captionBand + 0.5);
  assert.equal(cameraFor({ x: 600, y: 300, width: 10, height: 10 }, { zoom: 2 }).scale, FILM.maxScale);
});

test('the camera does not leave the window when the window is larger than the view', () => {
  const cam = cameraFor({ x: 1250, y: 780, width: 10, height: 10 }, { bounds: WINDOW, zoom: 2 });
  const r = region();
  const corner = toFilm(cam, WINDOW.x + WINDOW.width, WINDOW.y + WINDOW.height);
  assert.ok(corner.x >= r.x + r.width - 0.5, 'the window’s right edge is not inside the view');
  assert.ok(corner.y >= r.y + r.height - 0.5, 'the window’s bottom edge is not inside the view');
});

test('captions: the tour’s title on the silent opening, then each step with its number, fading in and out', () => {
  const t = buildTimeline(cues(), captions);
  assert.deepEqual(
    t.captions.map(c => [c.from, c.to, c.text, c.count]),
    [
      [0, 30, 'Format and sort', null],
      [30, 150, 'Paste JSON.', '1/2'],
      [150, 300, 'Sort the keys.', '2/2'],
    ],
  );
  assert.equal(captionAt(t, 30).opacity < 1, true);
  assert.equal(captionAt(t, 90).opacity, 1);
  assert.equal(captionAt(t, 299).opacity < 1, true);
  assert.equal(captionAt(t, 300), null);
});

test('the camera starts on the whole tool, moves during a step’s lead, and ends on the whole tool again', () => {
  const t = buildTimeline(cues(), captions);
  const start = cameraAt(t, 0);
  assert.deepEqual(cameraAt(t, 29), start, 'still before the first step');
  assert.notDeepEqual(cameraAt(t, 30 + PACE.camera), start, 'moved for the paste');
  const top = toFilm(start, WINDOW.x, WINDOW.y);
  assert.ok(top.y >= region().y - 0.5, 'the window’s top bar is in the opening shot');
  assert.deepEqual(cameraAt(t, 299), start, 'back on the whole tool at the end');
});

test('the pointer travels to each click and arrives on its frame; a ring follows', () => {
  const t = buildTimeline(cues(), captions);
  assert.equal(pointerAt(t, 29), null, 'no pointer before the first step that clicks');
  assert.deepEqual(pointerAt(t, 51), { x: 396, y: 284, opacity: 1 });
  const midway = pointerAt(t, 165);
  assert.ok(midway.x > 396 && midway.x < 697, 'on its way to the next click');
  assert.deepEqual(pointerAt(t, 171), { x: 697, y: 198, opacity: 1 });
  assert.equal(ringsAt(t, 171).length, 1);
  assert.equal(ringsAt(t, 171 + PACE.ring).length, 0);
});

test('the outline: the target before the action, the focus after it when the step has one', () => {
  const t = buildTimeline(cues(), captions);
  assert.equal(outlinesAt(t, 171 - PACE.outlineLead - 1).length, 0);
  assert.equal(outlinesAt(t, 171)[0].box.x, 656, 'the check box when it is clicked');
  const later = outlinesAt(t, 250);
  assert.equal(later.length, 1);
  assert.equal(later[0].box.x, 802, 'the result afterwards');
  assert.equal(later[0].opacity, 1);
});

test('the subtitles: the captions with their times', () => {
  const t = buildTimeline(cues(), captions);
  assert.equal(
    webvtt(t),
    'WEBVTT\n\n1\n00:00:00.000 --> 00:00:01.000\nFormat and sort\n\n2\n00:00:01.000 --> 00:00:05.000\nPaste JSON.\n\n3\n' +
      '00:00:05.000 --> 00:00:10.000\nSort the keys.\n',
  );
});

test('a caption is read without Markdown’s marks', () => {
  assert.equal(
    captionText('Press **Run**, then `Copy`:  see [the docs](https://x.invalid).', 'en', {}),
    'Press Run, then Copy: see the docs.',
  );
  assert.equal(captionText('An *emphasis* and snake_case_words', 'en', {}), 'An emphasis and snake_case_words');
});
