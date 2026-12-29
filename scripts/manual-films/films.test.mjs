// The guide's films without a browser: a scenario's checks and words, the edit timeline.mjs computes from a take, the
// search for private words, and the list the site takes (render.mjs).
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { openLaunchd } from './launchd.mjs';
import { writeFilm } from './render.mjs';
import {
  buttonOf,
  captionOf,
  checkScenario,
  checkTogether,
  filmIds,
  readingTime,
  readScenario,
  wordsOf,
} from './scenario.mjs';
import { privateIn } from './stage.mjs';
import {
  buildTimeline,
  cameraAt,
  captionAt,
  checkFilm,
  close,
  FILM,
  frameKey,
  keysAt,
  layersAt,
  OVERVIEW,
  PACE,
  PAGE_AT,
  pointerAt,
  ringsAt,
  speedAt,
  toFilm,
  viewOf,
} from './timeline.mjs';
import { companionMenu } from './windows.mjs';

const words = {
  code: 'en',
  catalogue: { projects: { add: 'Add…', count: { one: '{count} file', other: '{count} files' } } },
};

/** A small scenario that passes, changed by `change`. */
const scenario = change => {
  const s = {
    id: 'a-film',
    script: 'P-99',
    section: 'projects',
    order: 999,
    title: { en: 'A film' },
    summary: { en: 'It is long enough to be the description of a page.' },
    world: { profile: 'Work', projects: { 'web-shop': { in: ['Work'] } }, starts: '#/projects' },
    steps: [
      { id: 'look', do: 'look', caption: { en: 'The projects.' } },
      { id: 'add', do: 'click', at: 'projects.addProject', poster: true, caption: { en: 'Press “{button}”.' } },
    ],
  };
  change?.(s);
  return s;
};
const problemsOf = async change => (await checkScenario(scenario(change), { known: ['a-film'] })).problems.join('\n');

/** A take of two steps: a look, then a click at 300 whose result comes at 320 and is somewhere else. */
const cues = change => {
  const c = {
    frames: 460,
    dpr: 2,
    still: false,
    layers: [
      {
        id: 'page',
        rect: { ...PAGE_AT, width: 1280, height: 720 },
        from: 0,
        to: null,
        pictures: [{ f: 0, file: 'a' }],
        z: [{ f: 0, z: 1 }],
      },
      {
        id: 'folder-window',
        rect: { x: 400, y: 200, width: 800, height: 440 },
        from: 320,
        to: null,
        pictures: [{ f: 320, file: 'b' }],
        z: [{ f: 320, z: 2 }],
      },
    ],
    pointer: [
      { f: 0, x: 1000, y: 600 },
      { f: 250, x: 640, y: 210 },
    ],
    clicks: [{ f: 300, x: 640, y: 210, box: { x: 600, y: 190, width: 80, height: 28 } }],
    rings: [{ step: 'add', from: 250, to: 302, track: [{ f: 250, box: { x: 600, y: 190, width: 80, height: 28 } }] }],
    fast: [],
    steps: [
      {
        id: 'look',
        do: 'look',
        from: 0,
        said: 0,
        act: 0,
        result: 0,
        end: 220,
        whole: false,
        before: null,
        after: null,
        keys: [],
      },
      {
        id: 'add',
        do: 'click',
        from: 220,
        said: 250,
        act: 300,
        result: 320,
        end: 420,
        whole: false,
        before: { x: 600, y: 190, width: 80, height: 28 },
        after: { x: 400, y: 200, width: 800, height: 440 },
        keys: [],
      },
    ],
  };
  // The hand's way, frame by frame.
  c.pointer = Array.from({ length: 31 }, (_, i) => ({ f: 220 + i, x: 1000 - 12 * i, y: 600 - 13 * i }));
  c.pointer.unshift({ f: 0, x: 1000, y: 600 });
  change?.(c);
  return c;
};
const captions = { look: 'The projects.', add: 'Press “Add”.' };
const checked = change => {
  const c = cues(change);
  return checkFilm(c, buildTimeline(c, captions), { reading: readingTime, length: [5, 75] });
};

test('the scenarios there are pass their check, alone and together', async () => {
  for (const id of filmIds()) {
    const { problems } = await checkScenario(readScenario(id));
    assert.deepEqual(problems, [], id);
  }
  assert.deepEqual(checkTogether(filmIds().map(readScenario)), []);
});

test('a scenario is refused with what is wrong with it', async () => {
  assert.equal(await problemsOf(), '');
  assert.match(await problemsOf(s => (s.steps[1].at = 'projects.noSuchButton')), /no message projects\.noSuchButton/);
  assert.match(await problemsOf(s => (s.steps[1].caption.en = 'x'.repeat(61))), /61 characters/);
  assert.match(await problemsOf(s => (s.steps[1].hold = 1000)), /held 1000 ms/);
  assert.match(await problemsOf(s => (s.title.de = 'Ein Film')), /no summary in de/);
  assert.match(await problemsOf(s => (s.summary.en = 'Short.')), /summary in en has 6/);
  assert.match(await problemsOf(s => delete s.steps[1].poster), /poster/);
  assert.match(await problemsOf(s => delete s.steps[1].at), /click needs «at»/);
  const allow = { window: 'chrome-permission', button: 'allow', says: 'Allow' };
  assert.match(await problemsOf(s => (s.steps[1].at = allow)), /needs «live»/);
  assert.equal(await problemsOf(s => Object.assign(s.steps[1], { at: allow, live: true })), '');
  assert.match(await problemsOf(s => Object.assign(s.steps[1], { live: true, waits: true })), /not both/);
  assert.match(await problemsOf(s => (s.world.asks = ['nativeMessaging'])), /before the companion and the extension/);
  assert.match(await problemsOf(s => (s.world.starts = 'https://devtab.dev/')), /starts on the site/);
  assert.match(await problemsOf(s => (s.world.projects.secret = { in: ['Work'] })), /no repository secret/);
  assert.match(await problemsOf(s => (s.world.projects['web-shop'].in = ['Home'])), /a profile the film does not have/);
  assert.match(await problemsOf(s => (s.steps[1].surprise = 1)), /surprise|additional/i);
});

test('two films with one place, number, title or summary are refused', () => {
  const problems = checkTogether([scenario(), scenario(s => (s.id = 'another'))]);
  assert.equal(problems.length, 4);
  assert.deepEqual(checkTogether([scenario()]), []);
});

test('a caption says the exact words of its button, and of any message', () => {
  const step = { id: 's', at: 'projects.add', caption: { en: '“{button}”, then {key:projects.add}' } };
  assert.equal(captionOf(step, words), '“Add…”, then Add…');
  assert.equal(
    buttonOf({ at: { window: 'folder-window', button: 'choose', says: 'Add to Work' } }, words),
    'Add to Work',
  );
  assert.throws(() => captionOf({ ...step, at: { css: '.x' } }, words), /has no words/);
  assert.equal(wordsOf('projects.count', { count: 2 }, words), '2 files');
  assert.throws(() => wordsOf('projects.gone', undefined, words), /no message/);
});

test('the time to read grows with the caption', () => {
  assert.equal(readingTime(''), 1500);
  assert.equal(readingTime('x'.repeat(50)), 4500);
});

test('a private word is found as a word: not inside another, whatever its case and signs', () => {
  assert.deepEqual(privateIn('~/code of Somebody', ['somebody']), ['somebody']);
  assert.deepEqual(privateIn('/films/some-body/code', ['/films/some-body']), ['/films/some-body']);
  assert.deepEqual(privateIn('a planned path', ['ann']), []);
  assert.deepEqual(privateIn('on My-Mac.local', ['My-Mac']), ['My-Mac']);
});

test('the camera: the whole desk at both ends, the pressed part and its result between', () => {
  const c = cues();
  const timeline = buildTimeline(c, captions);
  assert.deepEqual(cameraAt(timeline, 0), OVERVIEW);
  assert.deepEqual(cameraAt(timeline, c.frames - 1), OVERVIEW);
  const view = viewOf(cameraAt(timeline, 419));
  const { after } = c.steps[1];
  assert.ok(view.x <= after.x && view.x + view.width >= after.x + after.width);
  assert.ok(view.y <= after.y && view.y + view.height >= after.y + after.height);
  assert.deepEqual(
    cameraAt(
      buildTimeline(
        cues(x => (x.still = true)),
        captions,
      ),
      300,
    ),
    OVERVIEW,
  );
});

test('the camera begins at the page’s main column, or shows the sidebar whole', () => {
  const left = (box, main) => Math.round(viewOf(close(box, main)).x);
  const inColumn = { x: 490, y: 300, width: 300, height: 60 };
  assert.ok(left(inColumn) > 160 && left(inColumn) < 472);
  assert.equal(left(inColumn, 472), 472);
  const inSidebar = { x: 300, y: 300, width: 600, height: 60 };
  assert.equal(left(inSidebar, 472), 160);
  // Nor are the words at the column's left cut, for a part that is nearer to its middle.
  assert.equal(left({ x: 900, y: 200, width: 150, height: 26 }, 472), 472);
  assert.ok(left({ x: 1300, y: 200, width: 100, height: 26 }, 472) > 472);
  // The browser's bars are not cut: the view begins at the page.
  assert.equal(Math.round(viewOf(close({ x: 490, y: 300, width: 300, height: 60 }, 472)).y), PAGE_AT.y);
  // Nor does it begin above them, in the menu bar: the page is what is shown.
  assert.equal(Math.round(viewOf(close({ x: 690, y: 190, width: 160, height: 26 }, 472)).y), PAGE_AT.y);
  // With the browser's tabs in the picture it begins under the menu bar: neither is cut.
  assert.equal(Math.round(viewOf(close({ x: 440, y: 44, width: 720, height: 560 }, 160)).y), 26);
  // A window over both, as wide as the view, stays in the middle.
  const over = { x: 398, y: 196, width: 804, height: 446 };
  assert.equal(left(over, 472), left(over));
});

test('the camera leaves a view that cuts the sidebar as soon as it can', () => {
  const at = main => {
    const c = cues(x => {
      x.steps.push({ ...x.steps[1], id: 'then', from: 420, said: 430, act: 460, result: 461, end: 600, main });
      Object.assign(x.steps[2], { before: { x: 490, y: 300, width: 200, height: 30 }, after: null });
      x.frames = 660;
    });
    return Math.round(viewOf(cameraAt(buildTimeline(c, { ...captions, then: 'Then.' }), 599)).x);
  };
  assert.ok(at(null) > 160 && at(null) < 472);
  assert.equal(at(472), 472);
});

test('the camera never moves farther in a frame than an eye follows', () => {
  const timeline = buildTimeline(cues(), captions);
  for (let f = 1; f < timeline.frames; f++) {
    const [a, b] = [f - 1, f].map(n => toFilm(cameraAt(timeline, n), 800, 435, FILM));
    assert.ok(Math.hypot(b.x - a.x, b.y - a.y) < 120, `at ${f}`);
  }
});

test('a ring comes with its caption and goes with the press', () => {
  const timeline = buildTimeline(cues(), captions);
  assert.equal(ringsAt(timeline, 249).length, 0);
  assert.equal(ringsAt(timeline, 270)[0].opacity, 1);
  assert.equal(ringsAt(timeline, 302 + PACE.unring).length, 0);
  assert.equal(captionAt(timeline, 249), null);
  assert.equal(captionAt(timeline, 300).text, 'Press “Add”.');
  assert.equal(captionAt(timeline, 300).count, '2/2');
});

test('the pointer stands where it was last, and dips with a press', () => {
  const timeline = buildTimeline(cues(), captions);
  assert.deepEqual(pointerAt(timeline, 100), { x: 1000, y: 600, press: 0 });
  assert.equal(pointerAt(timeline, 300).press, 1);
});

test('a window opens in a few frames and is gone in fewer', () => {
  const timeline = buildTimeline(
    cues(c => (c.layers[1].to = 400)),
    captions,
  );
  const window = f => layersAt(timeline, f).find(l => l.id === 'folder-window');
  assert.equal(window(319), undefined);
  assert.ok(window(320).opacity < 1 && window(320).scale < 1);
  assert.equal(window(320 + PACE.window.in).opacity, 1);
  assert.equal(window(400 + PACE.window.out), undefined);
});

test('a window brought forward is drawn last', () => {
  const order = f =>
    layersAt(
      buildTimeline(
        cues(c => c.layers[0].z.push({ f: 400, z: 3 })),
        captions,
      ),
      f,
    ).map(l => l.id);
  assert.deepEqual(order(390), ['page', 'folder-window']);
  assert.deepEqual(order(400), ['folder-window', 'page']);
});

test('keys under one caption are shown one after another, down as they are pressed', () => {
  const timeline = buildTimeline(
    cues(c => c.steps[1].keys.push({ f: 300, keys: 'Meta+V' }, { f: 300 + PACE.between, keys: 'Enter' })),
    captions,
  );
  assert.equal(keysAt(timeline, 249), null);
  assert.deepEqual([keysAt(timeline, 300).keys, keysAt(timeline, 300).down], ['Meta+V', 1]);
  assert.deepEqual([keysAt(timeline, 322).keys, keysAt(timeline, 322).down], ['Enter', 1]);
  assert.equal(keysAt(timeline, 420), null);
});

test('the companion’s menu follows its state, as its program words it', () => {
  const state = { companion: '1.2.3', serverState: 'running', browserConnections: 1, problems: 0 };
  const words = menu => menu.filter(Boolean).map(row => row.text);
  const on = words(companionMenu({ ...state, terminal: { position: 'allow', sessions: 2, pageSessions: 0 } }));
  assert.deepEqual(on.slice(0, 4), [
    'DevTab.Dev companion 1.2.3 is running',
    'Server running',
    '1 page connected',
    'Terminal: allowed · 2 sessions',
  ]);
  assert.ok(on.includes('Turn the Terminal Off') && !on.includes('Allow the Terminal'));
  assert.ok(on.includes('Pause Writing') && on.includes('Add Project…'));
  const paused = words(companionMenu({ ...state, paused: { by: 'browser' }, profiles: [{}, {}] }));
  assert.ok(paused.includes('Writing paused by the page, just now') && paused.includes('Resume Writing'));
  assert.ok(paused.includes('Add Project To') && !paused.includes('Add Project…'));
});

test('the film’s launchd starts what an agent’s file names, once, and only what it knows', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mf-'));
  const file = name => join(dir, `${name}.plist`);
  const started = [];
  const launchd = await openLaunchd(join(dir, 's'), { 'dev.one': async program => started.push(program) });
  try {
    for (const name of ['dev.one', 'dev.two'])
      writeFileSync(
        file(name),
        '<key>Label</key><string>x</string><key>ProgramArguments</key><array><string>/films/a &amp; b</string></array>',
      );
    const launchctl = (...args) =>
      new Promise(ended => {
        const script = fileURLToPath(new URL('./launchd.mjs', import.meta.url));
        spawn(process.execPath, [script, join(dir, 's'), ...args]).on('close', ended);
      });
    assert.equal(await launchctl('print', 'gui/501/dev.one'), 113);
    assert.equal(await launchctl('bootstrap', 'gui/501', file('dev.one')), 0);
    assert.equal(await launchctl('print', 'gui/501/dev.one'), 0);
    assert.equal(await launchctl('bootstrap', 'gui/501', file('dev.one')), 5);
    assert.equal(await launchctl('bootstrap', 'gui/501', file('dev.two')), 5);
    assert.equal(await launchctl('disable', 'gui/501/dev.one'), 1);
    assert.deepEqual(started, ['/films/a & b']);
  } finally {
    launchd.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a wait faster than life says how much', () => {
  const timeline = buildTimeline(
    cues(c => c.fast.push({ from: 305, to: 315, speed: 4 })),
    captions,
  );
  assert.equal(speedAt(timeline, 304), null);
  assert.equal(speedAt(timeline, 310), 4);
});

test('two frames with nothing between them have one key', () => {
  const timeline = buildTimeline(cues(), captions);
  assert.equal(frameKey(timeline, 100), frameKey(timeline, 101));
  assert.notEqual(frameKey(timeline, 230), frameKey(timeline, 231));
});

test('a film is refused with what is wrong with it', () => {
  assert.deepEqual(checked(), []);
  assert.match(checked(c => (c.clicks[0].x = 900)).join(), /not on its target/);
  assert.match(checked(c => c.pointer.splice(1, 30)).join(), /the pointer jumps/);
  assert.match(checked(c => (c.steps[1].end = 330)).join(), /less than a second/);
  assert.match(checked(c => (c.steps[0].end = 40)).join(), /stays \d+ ms/);
  assert.match(checked(c => (c.frames = 60_000)).join(), /the film lasts/);
  assert.match(
    checked(c => (c.rings[0].track[0].box = { x: 600, y: 940, width: 80, height: 28 })).join(),
    /under the caption/,
  );
});

test('the list the site takes: files named by what is in them, the other films and languages kept', () => {
  const out = mkdtempSync(join(tmpdir(), 'manual-films-test-'));
  try {
    const film = text => ({
      mp4: Buffer.from(`mp4 ${text}`),
      poster: Buffer.from(`webp ${text}`),
      vtt: Buffer.from('WEBVTT\n'),
      seconds: 31.5,
      steps: [{ at: 0, text }],
    });
    const build = { extension: '1.0.0', companion: '1.0.0', commit: 'c'.repeat(40) };
    const one = scenario(s => {
      s.title.de = 'Ein Film';
      s.summary.de = 'x'.repeat(60);
    });
    const other = scenario(s => Object.assign(s, { id: 'before-it', order: 1 }));
    writeFilm({ out, scenario: one, code: 'en', film: film('first'), build });
    writeFilm({ out, scenario: other, code: 'en', film: film('other'), build });
    writeFilm({ out, scenario: one, code: 'de', film: film('deutsch'), build });
    writeFilm({ out, scenario: one, code: 'en', film: film('second'), build });
    const list = JSON.parse(readFileSync(join(out, 'media.json'), 'utf8'));
    assert.deepEqual(
      list.films.map(f => f.id),
      ['before-it', 'a-film'],
    );
    assert.deepEqual(Object.keys(list.films[1].languages).sort(), ['de', 'en']);
    const { video, poster, captions: subtitles } = list.films[1].languages.en;
    assert.equal(video.file, `a-film.en.${video.sha256.slice(0, 8)}.mp4`);
    assert.equal(video.bytes, 'mp4 second'.length);
    // What was replaced is not left beside: three languages of films, three files each, and the list.
    assert.equal(readdirSync(out).length, 10);
    for (const file of [video.file, poster.file, subtitles.file]) assert.ok(readdirSync(out).includes(file), file);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
