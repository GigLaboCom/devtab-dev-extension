// The films' edit without a browser: the camera, the pointer, the outlines, the captions and the subtitles that
// timeline.mjs computes from a capture's record, and the captions' words (render.mjs).
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { scrollDelta } from './capture.mjs';
import { captionText, viewer, writeFilms } from './render.mjs';
import {
  boxAt,
  buildTimeline,
  cameraAt,
  checkOutlines,
  checkResults,
  cameraMovingAt,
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

test('a close-up never cuts what it shows: a wide box stays whole however close the step asks', () => {
  const wide = { x: 332, y: 630, width: 928, height: 44 };
  const r = region();
  for (const zoom of [1, 1.4, 2]) {
    const cam = cameraFor(wide, { bounds: WINDOW, zoom });
    const a = toFilm(cam, wide.x - 6, wide.y - 6);
    const b = toFilm(cam, wide.x + wide.width + 6, wide.y + wide.height + 6);
    assert.ok(a.x >= r.x - 0.5 && b.x <= r.x + r.width + 0.5, `zoom ${zoom}: whole across`);
    assert.ok(a.y >= r.y - 0.5 && b.y <= r.y + r.height + 0.5, `zoom ${zoom}: whole down, above the caption`);
  }
  const narrow = { x: 1210, y: 752, width: 50, height: 24 };
  assert.equal(
    cameraFor(narrow, { zoom: 1.4 }).scale,
    FILM.maxScale,
    'a small part still comes as close as the capture allows',
  );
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

/** A paste after which the page grows a row above the field: the field goes 45 px down at the result. */
const MOVES = { x: 332, y: 258, width: 458, height: 360 };
const down = box => ({ ...box, y: box.y + 45 });
const moving = () => {
  const c = cues();
  const paste = c.steps[1];
  paste.track = {
    target: [
      { f: 30, box: MOVES },
      { f: 52, box: down(MOVES) },
    ],
  };
  paste.boxes = [down(paste.boxes[0])];
  paste.clicks = [{ ...paste.clicks[0], follows: true }];
  const sort = c.steps[2];
  sort.track = { target: [{ f: 150, box: sort.target }], focus: [{ f: 150, box: sort.focus }] };
  return c;
};

test('the camera moving, the target standing: the outline stays on the target in the film', () => {
  const c = moving();
  c.steps[1].track = { target: [{ f: 30, box: MOVES }] };
  const t = buildTimeline(c, captions);
  // the outline appears (its first frame transparent) while the camera still moves to the paste
  const first = 51 - PACE.outlineLead + 1;
  assert.ok(first < 30 + PACE.camera, 'the test needs the outline to appear during the move');
  for (let f = first; f < 30 + PACE.camera; f++) {
    const [o] = outlinesAt(t, f);
    assert.deepEqual(o.box, MOVES, `frame ${f}: the outline keeps the page box`);
    const cam = cameraAt(t, f);
    // the composition draws the page and the outline under the same camera: in the film they stay together
    assert.deepEqual(toFilm(cam, o.box.x, o.box.y), toFilm(cam, MOVES.x, MOVES.y));
  }
  assert.notDeepEqual(cameraAt(t, first), cameraAt(t, 30 + PACE.camera), 'the camera did move meanwhile');
  assert.deepEqual(checkOutlines(c, t), []);
});

test('the target moved by the action: the outline, the pointer and the camera follow it', () => {
  const c = moving();
  const t = buildTimeline(c, captions);
  assert.equal(outlinesAt(t, 51)[0].box.y, 258, 'on the field before the paste');
  assert.equal(outlinesAt(t, 52)[0].box.y, 303, 'on the field where the paste put it');
  assert.equal(outlinesAt(t, 140)[0].box.y, 303);
  assert.deepEqual(pointerAt(t, 51), { x: 396, y: 284, opacity: 1 }, 'the click on the field');
  assert.deepEqual(pointerAt(t, 100), { x: 396, y: 329, opacity: 1 }, 'the pointer rests on the field as it moved');
  assert.deepEqual(ringsAt(t, 52), [{ x: 396, y: 329, t: 1 / PACE.ring }], 'the ring goes with the field too');
  const cam = cameraAt(t, 60);
  const bottom = toFilm(cam, MOVES.x, MOVES.y + 45 + MOVES.height);
  assert.ok(bottom.y <= region().y + region().height + 0.5, 'the camera shows the field where it went');
  assert.deepEqual(checkOutlines(c, t), []);
});

test('the check finds an outline left where its target was, and a capture without boxes per frame', () => {
  const c = moving();
  const t = buildTimeline(c, captions);
  // the outline as drawn before films-ring: the box taken once, before the action
  const before = f => outlinesAt(t, f).map(o => ({ ...o, box: o.kind === 'target' ? c.steps[o.step].target : o.box }));
  const problems = checkOutlines(c, t, before);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^step paste: the outline of its target is off its box from frame 52 .* by up to 45 px$/);
  const old = cues();
  assert.match(checkOutlines(old, buildTimeline(old, captions)).join('\n'), /has no boxes per frame/);
});

test('a target that goes: its outline has faded by the frame it is gone in', () => {
  const c = moving();
  c.steps[1].track = {
    target: [
      { f: 30, box: MOVES },
      { f: 90, box: null },
    ],
  };
  const t = buildTimeline(c, captions);
  assert.equal(outlinesAt(t, 80)[0].opacity, 1);
  assert.ok(outlinesAt(t, 88)[0].opacity < 1, 'fading');
  assert.equal(outlinesAt(t, 90).length, 0, 'gone with its target');
  assert.equal(outlinesAt(t, 120).length, 0);
  assert.deepEqual(pointerAt(t, 120), { x: 396, y: 284, opacity: 1 }, 'the pointer stays where the target last was');
  assert.deepEqual(checkOutlines(c, t), []);
  assert.equal(boxAt(c.steps[1].track.target, 95), null);
});

test('the check finds an outline that leaves the window’s view or goes under the caption', () => {
  const c = moving();
  // the result reaches past the bottom of the view: the camera cannot show it whole
  const low = { x: 802, y: 600, width: 458, height: 300 };
  c.steps[2].focus = low;
  c.steps[2].track.focus = [{ f: 150, box: low }];
  const problems = checkOutlines(c, buildTimeline(c, captions));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^step sort: the outline of its focus leaves the window's view or goes under the caption/);
  assert.deepEqual(checkOutlines(moving(), buildTimeline(moving(), captions)), [], 'the outlines in view pass');
});

test('the page scrolled to the result: the camera goes there with it and shows the result whole', () => {
  const c = moving();
  const sort = c.steps[2];
  // the result was below the view; the capture scrolled 230 px from frame 172 to 190
  const before = { x: 802, y: 700, width: 458, height: 300 };
  const after = { ...before, y: 470 };
  sort.focus = before;
  sort.track.focus = [
    { f: 150, box: before },
    ...Array.from({ length: 18 }, (_, i) => ({ f: 172 + i, box: { ...before, y: 700 - ((i + 1) * 230) / 18 } })),
  ];
  // the tool's page, scrolled: it goes on above the view and ends at the view's bottom
  const scrolled = { x: 332, y: -120, width: 928, height: 920 };
  sort.page = scrolled;
  sort.settled = { from: 172, to: 190, focus: after, boxes: [], page: scrolled, view: VIEW, window: WINDOW };
  const t = buildTimeline(c, captions);
  const cam = cameraAt(t, 190 + PACE.camera);
  const top = toFilm(cam, after.x, after.y);
  const bottom = toFilm(cam, after.x + after.width, after.y + after.height);
  assert.ok(
    top.y >= region().y - 0.5 && bottom.y <= region().y + region().height + 0.5,
    'the result whole, above the caption',
  );
  const target = t.outlines.find(o => o.step === 2 && o.kind === 'target');
  assert.ok(target.to <= 172, 'the target’s outline hands over to the result before the page moves');
  const result = t.outlines.find(o => o.step === 2 && o.kind === 'focus');
  assert.ok(result.from >= 190, 'the result’s outline appears once the page and the camera are there');
  assert.deepEqual(checkOutlines(c, t), []);
  assert.equal(outlinesAt(t, 250)[0].box.y, 470, 'the result’s outline where the page put it');
});

test('a target the scroll to the result takes out of view: its outline goes while the page moves', () => {
  const c = moving();
  const paste = c.steps[1];
  // the paste's result was below the view: the page scrolled 400 px, the field went up out of view
  const gone = { ...down(MOVES), y: down(MOVES).y - 400 };
  paste.track.target.push(
    ...Array.from({ length: 18 }, (_, i) => ({
      f: 60 + i,
      box: { ...down(MOVES), y: down(MOVES).y - ((i + 1) * 400) / 18 },
    })),
  );
  paste.settled = {
    from: 60,
    to: 78,
    target: gone,
    boxes: [{ x: 332, y: 500, width: 928, height: 200 }],
    page: PAGE,
    view: VIEW,
    window: WINDOW,
  };
  const t = buildTimeline(c, captions);
  const target = t.outlines.find(o => o.step === 1 && o.kind === 'target');
  assert.equal(target.to, 60, 'gone with the scroll');
  assert.equal(outlinesAt(t, 60 + PACE.fade).length, 0);
  assert.deepEqual(checkOutlines(c, t), []);
});

test('the check of results: what a step expected still holds on its last frame', () => {
  const c = moving();
  c.steps.forEach(step => (step.held = []));
  assert.deepEqual(checkResults(c), []);
  c.steps[2].held = [{ expectation: { at: 'doc:status', says: 'ui:messages.valid' }, got: 'says "1 violation"' }];
  assert.deepEqual(checkResults(c), [
    'step sort: on its last frame (299) {"at":"doc:status","says":"ui:messages.valid"} no longer holds: says "1 violation"',
  ]);
  assert.match(checkResults(cues()).join('\n'), /did not ask again at the step's end/);
});

test('the page of the films: numbered 1…N in the list’s order, with numbered contents linking to them', () => {
  const film = (tool, language, captionsOf, seconds) => ({
    ...{ tool, tour: 'main', language, seconds, captions: captionsOf },
    mp4: { file: `${tool}/main.${language}.1.mp4`, bytes: 2048 },
    vtt: { file: `${tool}/main.${language}.1.vtt`, bytes: 1 },
    poster: { file: `${tool}/main.${language}.poster.1.webp`, bytes: 1 },
  });
  const page = viewer({
    generator: 'g',
    build: { version: '1.0.0', commit: 'abcdef0123' },
    films: {
      'base64/main/en': film('base64', 'en', ['Encode & decode', 'Paste.'], 18.66),
      'json/main/en': film('json', 'en', ['Format'], 21.8),
      'json/main/ru': film('json', 'ru', ['Форматирование'], 21.8),
    },
  });
  assert.equal(
    page.match(/<ol class="toc">(.*?)<\/ol>/)[1],
    '<li><a href="#f1">base64/main/en</a> — Encode &amp; decode <span>(18.7 s · 2 KiB)</span></li>' +
      '<li><a href="#f2">json/main/en</a> — Format <span>(21.8 s · 2 KiB)</span></li>' +
      '<li><a href="#f3">json/main/ru</a> — Форматирование <span>(21.8 s · 2 KiB)</span></li>',
  );
  assert.deepEqual(
    [...page.matchAll(/<section id="(f\d+)"><h2>([^<]*)<\/h2>/g)].map(m => [m[1], m[2]]),
    [
      ['f1', '1. base64/main/en'],
      ['f2', '2. json/main/en'],
      ['f3', '3. json/main/ru'],
    ],
  );
});

test('the camera is said to move only between two places', () => {
  const t = buildTimeline(cues(), captions);
  const move = t.camera[1];
  assert.equal(cameraMovingAt(t, move.f - 1), false);
  assert.equal(cameraMovingAt(t, move.f), true);
  assert.equal(cameraMovingAt(t, move.f + PACE.camera), false);
  assert.equal(cameraMovingAt(t, 299 - 1), false, 'still on a step’s last frame, the poster’s');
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

test('the films made are written next to the earlier ones, and a film made again replaces its own files', () => {
  const out = mkdtempSync(join(tmpdir(), 'tool-films-'));
  try {
    // An earlier run: a film this run does not make (a failed one keeps its last good files), and json's old files.
    mkdirSync(join(out, 'json'));
    writeFileSync(join(out, 'json', 'main.en.000000000000.mp4'), 'old');
    writeFileSync(join(out, 'json', 'main.ru.111111111111.mp4'), 'russian');
    const file = name => ({ file: `uuid/${name}`, sha256: '2', bytes: 1 });
    const earlier = {
      ...{ tool: 'uuid', tour: 'main', language: 'en', seconds: 20, frames: 600, captions: ['Make five.'] },
      ...{ mp4: file('main.en.2.mp4'), vtt: file('main.en.2.vtt'), poster: file('main.en.poster.2.webp') },
    };
    writeFileSync(join(out, 'media.json'), JSON.stringify({ films: { 'uuid/main/en': earlier } }));
    const tour = { id: 'main', steps: [{ id: 'paste', shot: 'formatted' }] };
    const result = {
      id: 'json',
      code: 'en',
      key: 'json/main/en',
      tour,
      tours: { data: { env: {} }, fixtures: {} },
      captions,
      cues: { start: '2026-01-15T10:00:00.000Z', frames: ['abc.png'], steps: [{ shot: 'formatted', shotFrame: 0 }] },
      film: {
        mp4: Buffer.from('mp4'),
        vtt: Buffer.from('WEBVTT\n'),
        poster: Buffer.from('webp'),
        frames: 300,
        seconds: 10,
      },
    };
    const build = { edition: 'free', version: '1.0.0', manifest: 'm', commit: 'c' };
    const media = writeFilms({ out, results: [result], build, environment: { ffmpeg: 'f' } });

    assert.deepEqual(Object.keys(media.films), ['json/main/en', 'uuid/main/en'], 'sorted, the earlier film kept');
    assert.deepEqual(media.films['uuid/main/en'], earlier);
    assert.equal(media.build, build);
    const files = readdirSync(join(out, 'json')).sort();
    assert.ok(!files.includes('main.en.000000000000.mp4'), 'json/main/en’s old file is gone');
    assert.ok(files.includes('main.ru.111111111111.mp4'), 'another language’s file stays');
    const mp4 = media.films['json/main/en'].mp4;
    assert.match(mp4.file, /^json\/main\.en\.[0-9a-f]{12}\.mp4$/);
    assert.equal(readFileSync(join(out, mp4.file), 'utf8'), 'mp4');
    assert.deepEqual(media.films['json/main/en'].source.shots, { formatted: 'abc' });
    assert.deepEqual(JSON.parse(readFileSync(join(out, 'media.json'), 'utf8')), JSON.parse(JSON.stringify(media)));
    assert.ok(existsSync(join(out, 'index.html')));
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test('a scroll keeps the room of the outline round the part it brings into view', () => {
  const view = { top: 40, bottom: 800 };
  // In view with room to spare: nothing moves.
  assert.equal(scrollDelta(view, { top: 300, bottom: 500 }), 0);
  // Below the view: up, to SCROLL_MARGIN above its bottom.
  assert.equal(scrollDelta(view, { top: 700, bottom: 900 }), 124);
  // Above the view: down, to SCROLL_MARGIN under its top.
  assert.equal(scrollDelta(view, { top: -100, bottom: 50 }), -164);
  // Lines' trim step in German: the check box at the top (an expected part) and the result (the focus) ending on the
  // view's bottom are together taller than the view; the result, with its outline, wins over the check box's margin.
  const result = { top: 440, bottom: 800 };
  const delta = scrollDelta(view, result, [{ top: 64, bottom: 80 }, result]);
  assert.ok(result.bottom - delta <= view.bottom - 12, 'the result and its outline are in view');
  assert.ok(64 - delta >= view.top, 'the check box stays in view');
  // In French the result ends 16 px higher and was already shown whole with its outline: the same as before.
  assert.equal(scrollDelta(view, { top: 424, bottom: 784 }, [{ top: 64, bottom: 80 }]), 0);
  // A part taller than the view alone: its top stays in view, as before.
  assert.equal(scrollDelta(view, { top: 100, bottom: 1000 }), 36);
});
