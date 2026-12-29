// From a take to the files the site takes: the frames drawn by composition.html in Chrome without a window, encoded by
// ffmpeg, the poster, the subtitles, and media.json — the list of what there is.
//
//   <out>/<id>.<code>.<hash8>.mp4    H.264 High, yuv420p, 1600×1000, 30 a second, no sound, +faststart
//   <out>/<id>.<code>.<hash8>.webp   the poster: the film's own frame at which the result is seen, 2560×1600
//   <out>/<id>.<code>.vtt            the captions as subtitles
//   <out>/media.json                 { version, build, films: [{ id, …, languages: { <code>: … } }] }
/* global window -- page.evaluate callbacks run in the composition */

import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT } from '../tool-docs/lib.mjs';
import { webvtt } from '../tool-docs/media/timeline.mjs';
import { readingTime } from './scenario.mjs';
import { buildTimeline, checkFilm, FILM, frameKey } from './timeline.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ORIGIN = 'https://manual-films.media.invalid';
const POSTER = { width: 2560, height: 1600 };
/** The draft: a quarter of the film's pixels, a sixth of its frames. */
const DRAFT = { scale: 0.5, step: 5 };
/** The site's limit, megabytes, and the x264 qualities (crf) tried to keep it: the text stays sharp in all of them. */
const MOST_A_MINUTE = 3;
const QUALITY = { best: 22, least: 27 };
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

/** Serves the composition: its files, the take's pictures, the product's faces. Anything else: 404. */
const serve = ({ frames, data }) => {
  const own = Object.fromEntries(
    ['composition.html', 'composition.css', 'composition.js', 'timeline.mjs'].map(f => [
      `manual-films/${f}`,
      join(HERE, f),
    ]),
  );
  own['tool-docs/media/timeline.mjs'] = join(HERE, '../tool-docs/media/timeline.mjs');
  return route => {
    const path = new URL(route.request().url()).pathname.slice(1);
    if (path === 'manual-films/data.json')
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    const [, frame] = /^manual-films\/frames\/([0-9a-f]{20}\.png)$/.exec(path) ?? [];
    const [, face] = /^manual-films\/fonts\/(IBMPlexSans-(?:Medium|SemiBold)\.woff2)$/.exec(path) ?? [];
    const file = frame ? join(frames, frame) : face ? join(ROOT, 'packages/dna/fonts', face) : own[path];
    if (!file || !existsSync(file)) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ status: 200, contentType: TYPES[extname(file)], body: readFileSync(file) });
  };
};

const COLOUR = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
const ffmpegWith = (args, stdin = 'ignore') => {
  const ffmpeg = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], {
    stdio: [stdin, 'inherit', 'inherit'],
  });
  const done = new Promise((ok, fail) =>
    ffmpeg.on('close', code => (code === 0 ? ok() : fail(new Error(`ffmpeg: exit ${code}`)))),
  );
  return { ffmpeg, done };
};
/** Takes the drawn frames; the file keeps them as they are, so that they are drawn once whatever the film weighs. */
const reel = (file, fps) => {
  const { ffmpeg, done } = ffmpegWith(
    [
      ...['-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-'],
      ...['-an', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p'],
      ...['-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '0', ...COLOUR, file],
    ],
    'pipe',
  );
  return {
    write: png => (ffmpeg.stdin.write(png) ? null : new Promise(ok => ffmpeg.stdin.once('drain', ok))),
    end: () => {
      ffmpeg.stdin.end();
      return done;
    },
  };
};

const encode = (from, file, crf) =>
  ffmpegWith([
    ...['-i', from, '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf)],
    ...['-profile:v', 'high', '-pix_fmt', 'yuv420p', '-tune', 'animation', ...COLOUR],
    ...['-movflags', '+faststart', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:v', '+bitexact'],
    file,
  ]).done;

/**
 * Draws a take and encodes it. `browser`: Chrome without a window. Returns `{ problems }`, or `{ mp4, poster, vtt,
 * seconds, steps }`. In `work`, a still of every step — before its press and at its end — to look at.
 */
export const compose = async ({ browser, cues, captions, buttons, work, draft = false }) => {
  const timeline = buildTimeline(cues, captions);
  const problems = checkFilm(cues, timeline, { reading: readingTime });
  const open = async scale => {
    const context = await browser.newContext({
      viewport: { width: FILM.width, height: FILM.height },
      deviceScaleFactor: scale,
    });
    await context.route('**/*', serve({ frames: join(work, 'frames'), data: { cues, captions } }));
    const page = await context.newPage();
    page.on('pageerror', e => problems.push(String(e)));
    await page.goto(`${ORIGIN}/manual-films/composition.html`);
    await page.evaluate(() => window.MF.ready);
    return { context, page };
  };
  const { context, page } = await open(draft ? DRAFT.scale : 1);
  const draw = async n => {
    await page.evaluate(i => window.MF.draw(i), n);
    return page.screenshot({ type: 'png' });
  };
  try {
    for (const c of timeline.captions) {
      await page.evaluate(i => window.MF.draw(i), Math.floor((c.from + c.to) / 2));
      const box = await page.evaluate(() => window.MF.captionBox());
      if (!box) problems.push(`step ${c.step}: its caption is not drawn`);
      else if (box.cut || box.left < 30 || box.right > FILM.width - 30 || box.top < FILM.height - FILM.captionBand)
        problems.push(`step ${c.step}: «${c.text}» does not fit under the picture`);
    }
    // Stills to look at, also when a check failed.
    const stills = join(work, 'steps');
    rmSync(stills, { recursive: true, force: true });
    mkdirSync(stills, { recursive: true });
    for (const [i, step] of cues.steps.entries())
      for (const [what, f] of [
        ['press', Math.max(step.said + 8, step.act - 1)],
        ['end', step.end - 8],
      ])
        writeFileSync(join(stills, `${String(i + 1).padStart(2, '0')}-${step.id}-${what}.png`), await draw(f));
    if (problems.length) return { problems };

    const [drawn, file] = [join(work, 'drawn.mkv'), join(work, 'film.mp4')];
    const every = draft ? DRAFT.step : 1;
    const film = reel(drawn, FILM.fps / every);
    let [key, png] = [null, null];
    for (let n = 0; n < timeline.frames; n += every) {
      // The same picture as before: the film stands still, nothing is drawn again.
      const now = frameKey(timeline, n);
      if (now !== key) {
        png = await draw(n);
        key = now;
      }
      await film.write(png);
    }
    await film.end();
    // As good as the site's limit lets it be: a film with much camera takes a step or two more.
    const minutes = timeline.frames / FILM.fps / 60;
    for (let crf = QUALITY.best; ; crf++) {
      await encode(drawn, file, crf);
      if (draft || statSync(file).size / 1e6 / minutes <= MOST_A_MINUTE) break;
      if (crf === QUALITY.least) {
        problems.push(`${(statSync(file).size / 1e6 / minutes).toFixed(1)} MB a minute, ${MOST_A_MINUTE} at most`);
        return { problems };
      }
    }
    rmSync(drawn);
    const result = {
      problems,
      mp4: readFileSync(file),
      vtt: Buffer.from(webvtt(timeline, FILM.fps)),
      seconds: timeline.frames / FILM.fps,
      steps: timeline.captions.map(c => {
        const button = buttons[c.step];
        return {
          at: Number((c.from / FILM.fps).toFixed(2)),
          text: c.text,
          ...(button && c.text.includes(button) && { button }),
        };
      }),
    };
    if (draft) return result;
    const large = await open(POSTER.width / FILM.width);
    try {
      await large.page.evaluate(i => window.MF.draw(i), cues.steps.find(s => s.poster !== undefined).poster - 8);
      const shot = (await large.page.screenshot({ type: 'png' })).toString('base64');
      const url = await large.page.evaluate(b => window.MF.webp(b), shot);
      result.poster = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    } finally {
      await large.context.close();
    }
    return result;
  } finally {
    await context.close();
  }
};

/** Writes a film's files into `out` and its entry into media.json: the other films and languages there stay. */
export const writeFilm = ({ out, scenario, code, film, build }) => {
  mkdirSync(out, { recursive: true });
  const name = `${scenario.id}.${code}`;
  for (const old of readdirSync(out).filter(f => f.startsWith(`${name}.`))) rmSync(join(out, old));
  const put = (bytes, extension) => {
    const hash = sha256(bytes);
    const file = `${name}.${hash.slice(0, 8)}.${extension}`;
    writeFileSync(join(out, file), bytes);
    return { file, sha256: hash, bytes: bytes.length };
  };
  const listFile = join(out, 'media.json');
  const list = existsSync(listFile) ? JSON.parse(readFileSync(listFile, 'utf8')) : { version: 1, films: [] };
  const before = list.films.find(f => f.id === scenario.id);
  writeFileSync(join(out, `${name}.vtt`), film.vtt);
  const entry = {
    id: scenario.id,
    script: scenario.script,
    section: scenario.section,
    order: scenario.order,
    languages: {
      ...before?.languages,
      [code]: {
        title: scenario.title[code],
        summary: scenario.summary[code],
        seconds: Number(film.seconds.toFixed(2)),
        width: FILM.width,
        height: FILM.height,
        video: put(film.mp4, 'mp4'),
        poster: { ...put(film.poster, 'webp'), ...POSTER },
        captions: { file: `${name}.vtt` },
        steps: film.steps,
      },
    },
    pro: scenario.pro ?? false,
    ...(scenario.next && { next: scenario.next }),
    ...(scenario.undo && { undo: scenario.undo }),
  };
  const films = [...list.films.filter(f => f.id !== scenario.id), entry].sort((a, b) => a.order - b.order);
  writeFileSync(listFile, `${JSON.stringify({ version: 1, build, films }, null, 2)}\n`);
  return entry.languages[code];
};
