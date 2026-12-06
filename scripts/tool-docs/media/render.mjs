#!/usr/bin/env node
// The tools' films (decision D74 of the developer documents; the research's §4.5–§4.7): for each documented tool, its
// tour marked `film` in docs/tour.yaml, in each language that has a page (docs/page.<code>.md) — captured in the built
// extension (capture.mjs), edited (timeline.mjs: the camera, the pointer, the outline of each step's target, the step's
// caption from the page) and drawn by composition.html in Chrome without a window, under a made-up origin with no
// network; ffmpeg encodes. The free edition is filmed: the capture refuses a build whose history line is not the free
// one (D74: Free in the picture).
//
// Out, per tool, tour and language (a name carries the hash of its content: a published file is never overwritten):
//   <out>/<id>/<tour>.<code>.<hash>.mp4          H.264, 1600×1000, 30 a second, no sound, +faststart
//   <out>/<id>/<tour>.<code>.<hash>.vtt          the captions as subtitles, the same words and times
//   <out>/<id>/<tour>.<code>.poster.<hash>.webp  the poster: params.demo.poster's last frame, the title, no pointer
//   <out>/media.json                             the list: every file's sha256, size, duration, and what it was made from
//   <out>/index.html                             a page to watch them on this machine: numbered, with contents
//
// Before anything is encoded the checks, in code: the documentation passes scripts/tool-docs.mjs's checks; every step of
// the tour reaches what it expects, and it still holds on the step's last frame (checkResults); on every frame each
// outline lies on the box its part has in that frame's picture (timeline.mjs's checkOutlines: a target the action moved
// is followed, not left behind), and while fully shown stays inside the window's view and above the caption's band;
// each caption is drawn in the product's own face (Chrome's report of the fonts it used), in at most two lines, inside
// the frame, not cut; the poster (the shot step's last frame) has no click ring, no pointer on its way, no camera
// between two places and the page at rest; the film lasts 10–25 seconds. A film that fails them is not written; the films that pass are, and the run ends with exit 1 and
// the list of what failed.
//
// Usage: node scripts/tool-docs/media/render.mjs [<dist>] [--only=<id>,…] [--langs=<code>,…] [--out=<dir>] [--repeat=2]
//   <dist>     the built extension, the free edition: DEVTAB_VARIANT=edition:fixedFree with DEVTAB_OUT_DIR (default
//              .state/dist-free)
//   --out      where the films go (default .state/tool-docs-media/out)
//   --repeat=2 capture and draw everything twice and fail unless both runs give the same bytes (the determinism check)
//   --reuse    draw and encode again from the last capture in .state/tool-docs-media/ (only the edit changed)
/* global window -- page.evaluate callbacks run in the composition */

import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { loadPlaywright } from '../../e2e-tours.mjs';
import {
  checkDocs,
  documentedTools,
  pageStructure,
  plainText,
  readAll,
  readPages,
  readTour,
  ROOT,
  tourHash,
} from '../lib.mjs';
import { captureTour, freeHistoryLine } from './capture.mjs';
import { buildTimeline, checkOutlines, checkResults, FILM, webvtt } from './timeline.mjs';

const HERE = resolve(ROOT, 'scripts/tool-docs/media');
const ORIGIN = 'https://tool-docs.media.invalid';
export const GENERATOR = 'devtab tool-docs media v1 (scripts/tool-docs/media/render.mjs)';
const SECONDS = [10, 25];
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};
/** The product's face, as Chrome names the web fonts it drew with (the files' own names: «IBM Plex Sans Medm»). */
const OUR_FACE = /^IBM Plex Sans( |$)/;

/** --reuse: draw again from the last capture (the edit changed, not the page): nothing is captured. */
let REUSE = false;

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

/** A caption as it is read: the references filled in, Markdown's marks of emphasis and code taken away. */
export const captionText = (text, code, ctx) =>
  plainText(text, code, ctx)
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(^|[^\w*])[*_](.+?)[*_](?!\w)/g, '$1$2')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

/** Serves the composition: its own files, the capture's frames, the product's faces. Anything else: 404. */
const serveFrom = ({ frames, data }) => {
  const own = new Set(['composition.html', 'composition.js', 'composition.css', 'timeline.mjs']);
  const fonts = join(ROOT, 'packages/dna/fonts');
  return async route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname).slice(1) || 'composition.html';
    let file = null;
    if (own.has(path)) file = join(HERE, path);
    else if (/^frames\/[0-9a-f]{20}\.png$/.test(path)) file = join(frames, path.slice('frames/'.length));
    else if (/^fonts\/IBMPlexSans-(Medium|SemiBold)\.woff2$/.test(path))
      file = join(fonts, path.slice('fonts/'.length));
    if (path === 'data.json')
      return route.fulfill({ status: 200, contentType: TYPES['.json'], body: JSON.stringify(data) });
    if (!file || !existsSync(file)) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ status: 200, contentType: TYPES[extname(file)], body: readFileSync(file) });
  };
};

/** The faces Chrome drew a node's text with (CDP), as family names. */
const facesOf = async (cdp, selector) => {
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
  if (!nodeId) return [];
  const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
  return fonts.map(f => `${f.familyName}${f.isCustomFont ? '' : ' (system)'}`);
};

const ffmpegVersion = () => execFileSync('ffmpeg', ['-hide_banner', '-version'], { encoding: 'utf8' }).split('\n')[0];

/** Draws every frame and encodes the film; returns `{ mp4, poster, vtt, problems }` as bytes. */
const compose = async ({ browser, cues, captions, frames, posterFrame, posterStep, work }) => {
  const ctx = await browser.newContext({ viewport: { width: FILM.width, height: FILM.height }, deviceScaleFactor: 1 });
  const data = { cues, captions };
  await ctx.route('**/*', serveFrom({ frames, data }));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => m.type() === 'error' && errors.push(`console: ${m.text()}`));
  const problems = [];
  try {
    await page.goto(`${ORIGIN}/`);
    const info = await page.evaluate(() => window.TD.ready);
    const seconds = info.frames / FILM.fps;
    if (seconds < SECONDS[0] || seconds > SECONDS[1])
      problems.push(`the film lasts ${seconds.toFixed(1)} s (${SECONDS[0]}–${SECONDS[1]} s)`);
    // Every outline on the box its part has in that frame's picture.
    problems.push(...checkOutlines(cues, buildTimeline(cues, captions)));
    // The frame each step ends on shows what the step expected.
    problems.push(...checkResults(cues));

    // The checks of the captions, each in the middle of its time.
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    for (const c of info.captions) {
      await page.evaluate(n => window.TD.draw(n), Math.floor((c.from + c.to) / 2));
      const box = await page.evaluate(() => window.TD.captionBox());
      if (!box) {
        problems.push(`«${c.text}»: not drawn`);
        continue;
      }
      if (box.lines > 2) problems.push(`«${c.text}»: ${box.lines} lines (2 at most)`);
      if (box.clipped) problems.push(`«${c.text}»: cut`);
      if (box.left < 40 || box.right > FILM.width - 40)
        problems.push(`«${c.text}»: ${Math.round(box.left)}…${Math.round(box.right)} px, outside the frame's margins`);
      for (const selector of ['#caption .text', '#caption .count'])
        for (const face of await facesOf(cdp, selector))
          if (!OUR_FACE.test(face) || face.endsWith('(system)'))
            problems.push(`«${c.text}»: drawn in ${face}, not the product's face`);
    }
    if (errors.length) problems.push(...errors);
    if (problems.length) return { problems };

    // The frames, through ffmpeg.
    mkdirSync(work, { recursive: true });
    const mp4File = join(work, 'film.mp4');
    const ffmpeg = spawn(
      'ffmpeg',
      [
        ...['-hide_banner', '-loglevel', 'error', '-y'],
        ...['-f', 'image2pipe', '-framerate', String(FILM.fps), '-c:v', 'png', '-i', '-'],
        ...['-an', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p'],
        ...['-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-profile:v', 'high', '-tune', 'animation'],
        ...['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'],
        ...['-movflags', '+faststart', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:v', '+bitexact'],
        mp4File,
      ],
      { stdio: ['pipe', 'inherit', 'inherit'] },
    );
    const done = new Promise((ok, fail) =>
      ffmpeg.on('close', code => (code === 0 ? ok() : fail(new Error(`ffmpeg: exit ${code}`)))),
    );
    for (let n = 0; n < info.frames; n++) {
      await page.evaluate(i => window.TD.draw(i), n);
      const png = await page.screenshot({ type: 'png' });
      if (!ffmpeg.stdin.write(png)) await new Promise(ok => ffmpeg.stdin.once('drain', ok));
    }
    ffmpeg.stdin.end();
    await done;
    // The poster: no ring, no pointer on its way, no camera between two places, and the page at rest (its picture the
    // same as the frame before).
    const drawn = await page.evaluate(([n, step]) => window.TD.posterFrame(n, step), [posterFrame, posterStep]);
    const posterProblems = [
      drawn.rings ? `${drawn.rings} click ring(s)` : null,
      drawn.pointerMoving ? 'a pointer on its way' : null,
      drawn.cameraMoving ? 'the camera between two places' : null,
      posterFrame > 0 && cues.frames[posterFrame] !== cues.frames[posterFrame - 1] ? 'the page still changing' : null,
    ].filter(Boolean);
    if (posterProblems.length)
      return { problems: [`the poster (frame ${posterFrame}) shows ${posterProblems.join(', ')}`] };
    const shot = (await page.screenshot({ type: 'png' })).toString('base64');
    const posterUrl = await page.evaluate(b => window.TD.webp(b), shot);
    const poster = Buffer.from(posterUrl.slice(posterUrl.indexOf(',') + 1), 'base64');
    if (errors.length) return { problems: errors };
    const timeline = buildTimeline(cues, captions);
    return {
      problems: [],
      mp4: readFileSync(mp4File),
      poster,
      vtt: Buffer.from(webvtt(timeline)),
      frames: info.frames,
      seconds,
    };
  } finally {
    await ctx.close();
  }
};

/** What media.json says about the build: its version, the commit of its sources, the manifest's hash. */
const buildOf = dist => {
  const manifest = readFileSync(join(dist, 'manifest.json'));
  const git = args => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
  return {
    edition: 'free',
    version: JSON.parse(manifest).version,
    manifest: sha256(manifest),
    commit: git(['rev-parse', 'HEAD']),
  };
};

/**
 * The page to watch the films on: numbered 1…N in the list's order (media.json's, by key), each film a section `#fN`
 * whose heading carries its number, and on top a numbered contents — the film, what it shows (its first caption, the
 * tour's title) and its length — linking to the sections.
 */
export const viewer = media => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const films = Object.entries(media.films);
  const size = f => `${f.seconds.toFixed(1)} s · ${(f.mp4.bytes / 1024).toFixed(0)} KiB`;
  const contents = films
    .map(
      ([key, f], i) =>
        `<li><a href="#f${i + 1}">${esc(key)}</a> — ${esc(f.captions[0] ?? '')} <span>(${esc(size(f))})</span></li>`,
    )
    .join('');
  const rows = films
    .map(
      ([key, f], i) => `<section id="f${i + 1}"><h2>${i + 1}. ${esc(key)}</h2><p>${esc(size(f))}</p>
<video controls preload="metadata" poster="${esc(f.poster.file)}" src="${esc(f.mp4.file)}" width="800" height="500">
<track kind="subtitles" srclang="${esc(f.language)}" src="${esc(f.vtt.file)}" label="${esc(f.language)}"></video>
<ol>${f.captions.map(c => `<li>${esc(c)}</li>`).join('')}</ol></section>`,
    )
    .join('\n');
  return `<!doctype html>
<html><head><meta charset="utf-8"><title>Tool films</title>
<style>body{font:15px/1.5 system-ui,sans-serif;margin:24px auto;max-width:860px;padding:0 16px;color:#1b1f27;background:#f6f7f9}
section{background:#fff;border-radius:12px;padding:16px 20px;margin:0 0 20px;box-shadow:0 1px 3px #0002}
h2{margin:0 0 4px;font-size:18px}p{margin:0 0 10px;color:#5b6270}video{width:100%;height:auto;border-radius:8px;background:#000}.toc{background:#fff;border-radius:12px;padding:16px 20px 16px 48px;box-shadow:0 1px 3px #0002}.toc span{color:#5b6270}a{color:#1d5fd1}</style>
</head><body><h1>Tool films</h1><p>Made by ${esc(media.generator)} from extension ${esc(media.build.version)} (${esc(media.build.commit.slice(0, 7))}), the free edition.</p>
<ol class="toc">${contents}</ol>
${rows}
</body></html>
`;
};

/**
 * Writes the films that were made into <out>: each file named by its content (the same film's earlier files go), and
 * media.json with index.html — the films of earlier runs that this run did not make are kept in the list. Called also
 * when other films failed: one failure does not throw away the hour of the others.
 */
export const writeFilms = ({ out, results, build, environment }) => {
  // The files, named by their content, and the list.
  mkdirSync(out, { recursive: true });
  const listFile = join(out, 'media.json');
  const media = existsSync(listFile) ? JSON.parse(readFileSync(listFile, 'utf8')) : { films: {} };
  for (const r of results) {
    const dir = join(out, r.id);
    mkdirSync(dir, { recursive: true });
    const prefix = `${r.tour.id}.${r.code}.`;
    for (const old of readdirSync(dir).filter(f => f.startsWith(prefix))) rmSync(join(dir, old));
    const put = (bytes, name) => {
      writeFileSync(join(dir, `${name}.tmp`), bytes);
      renameSync(join(dir, `${name}.tmp`), join(dir, name));
      return { file: `${r.id}/${name}`, sha256: sha256(bytes), bytes: bytes.length };
    };
    const h = bytes => sha256(bytes).slice(0, 12);
    media.films[r.key] = {
      tool: r.id,
      tour: r.tour.id,
      language: r.code,
      seconds: Number(r.film.seconds.toFixed(3)),
      frames: r.film.frames,
      size: [FILM.width, FILM.height],
      mp4: put(r.film.mp4, `${prefix}${h(r.film.mp4)}.mp4`),
      vtt: put(r.film.vtt, `${prefix}${h(r.film.vtt)}.vtt`),
      poster: put(r.film.poster, `${prefix}poster.${h(r.film.poster)}.webp`),
      captions: [r.captions.title, ...Object.values(r.captions.steps)],
      source: {
        tour: tourHash(r.tours, r.tour),
        captions: sha256(JSON.stringify(r.captions)).slice(0, 16),
        clock: r.cues.start,
        shots: Object.fromEntries(
          r.cues.steps.filter(s => s.shot).map(s => [s.shot, r.cues.frames[s.shotFrame].replace(/\.png$/, '')]),
        ),
      },
    };
  }
  media.generator = GENERATOR;
  media.build = build;
  media.environment = environment;
  const sorted = {
    generator: media.generator,
    build: media.build,
    environment: media.environment,
    films: Object.fromEntries(Object.entries(media.films).sort(([a], [b]) => (a < b ? -1 : 1))),
  };
  writeFileSync(listFile, `${JSON.stringify(sorted, null, 2)}\n`);
  writeFileSync(join(out, 'index.html'), viewer(sorted));
  return sorted;
};

const main = async () => {
  const argv = process.argv.slice(2).filter(a => a !== '--');
  const flag = name => argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const dist = resolve(argv.find(a => !a.startsWith('--')) ?? join(ROOT, '.state/dist-free'));
  const out = resolve(flag('out') ?? join(ROOT, '.state/tool-docs-media/out'));
  const repeat = Number(flag('repeat') ?? 1);
  const langs = flag('langs')?.split(',').filter(Boolean);
  REUSE = argv.includes('--reuse');
  if (!existsSync(join(dist, 'manifest.json'))) {
    console.error(
      `No built extension in ${dist}: build the free edition (DEVTAB_VARIANT=edition:fixedFree, DEVTAB_OUT_DIR).`,
    );
    process.exit(2);
  }
  process.env.PLAYWRIGHT_BROWSERS_PATH ??= join(ROOT, '.state/extension-e2e/browsers');
  const { chromium } = loadPlaywright();
  const read = await readAll(ROOT, documentedTools(ROOT));
  const ids = Object.keys(read.tools).filter(
    id =>
      existsSync(join(ROOT, 'packages/tools/ui', id, 'docs/tour.yaml')) &&
      (!flag('only') || flag('only').split(',').includes(id)),
  );
  const problems = [];
  const results = [];
  const browser = await chromium.launch({
    channel: 'chromium',
    headless: true,
    args: ['--force-color-profile=srgb', '--font-render-hinting=none', '--disable-gpu', '--disable-lcd-text'],
  });
  const environment = {
    platform: `${process.platform}-${process.arch}`,
    chrome: browser.version(),
    playwright: JSON.parse(readFileSync(join(ROOT, '.state/e2e/node/node_modules/playwright/package.json'), 'utf8'))
      .version,
    ffmpeg: ffmpegVersion(),
  };
  try {
    for (const id of ids) {
      const ctx = {
        facts: read.tools[id].facts,
        ui: read.tools[id].ui,
        kit: read.kit,
        titles: read.titles,
        tools: read.all,
      };
      const checked = await checkDocs(ROOT, id, ctx);
      if (checked.problems.length) {
        problems.push(...checked.problems.map(p => `${id}: ${p.file}: ${p.message}`));
        continue;
      }
      const tours = readTour(ROOT, id);
      const { pages } = readPages(ROOT, id);
      for (const code of Object.keys(pages)
        .filter(c => !langs || langs.includes(c))
        .sort()) {
        const page = pages[code];
        const demo = page.front.params?.demo;
        const tour = tours.data.tours.find(t => t.id === demo?.tour);
        if (!tour) continue;
        const structure = pageStructure(page.body, page.bodyLine);
        const refCtx = { ...ctx, id, front: page.front, tours: tours.data };
        const captions = {
          title: captionText(structure.tours[tour.id].title, code, refCtx),
          steps: Object.fromEntries(
            tour.steps
              .filter(s => !s.silent)
              .map(s => [s.id, captionText(structure.steps[`${tour.id}.${s.id}`].text, code, refCtx)]),
          ),
        };
        const words = { ui: ctx.ui[code], kit: read.kit[code], code };
        const edition = freeHistoryLine(ROOT, code);
        const key = `${id}/${tour.id}/${code}`;
        const runs = [];
        for (let n = 0; n < repeat; n++) {
          const work = join(ROOT, '.state/tool-docs-media', id, `${tour.id}.${code}${n ? `.run${n + 1}` : ''}`);
          const t0 = Date.now();
          let cues;
          try {
            cues =
              REUSE && existsSync(join(work, 'cues.json'))
                ? JSON.parse(readFileSync(join(work, 'cues.json'), 'utf8'))
                : await captureTour({ chromium, dist, root: ROOT, id, code, tours, tour, words, edition, out: work });
          } catch (e) {
            problems.push(`${key}: ${e.message}`);
            break;
          }
          const captured = Date.now();
          const posterStep = cues.steps.find(s => s.shot === demo.poster);
          // the step's last frame: the result at rest (checkResults holds it there), the pointer and the camera still
          const posterFrame = posterStep.end - 1;
          const film = await compose({
            browser,
            cues,
            captions,
            frames: join(work, 'frames'),
            posterFrame,
            posterStep: cues.steps.indexOf(posterStep),
            work,
          });
          if (film.problems.length) {
            problems.push(...film.problems.map(p => `${key}: ${p}`));
            break;
          }
          const unique = new Set(cues.frames).size;
          console.log(
            `  ${key}${n ? ` (run ${n + 1})` : ''}: ${film.frames} frames (${unique} different captured, ${cues.retaken ?? 0} retaken), ${film.seconds.toFixed(1)} s, ` +
              `${(film.mp4.length / 1024).toFixed(0)} KiB — capture ${((captured - t0) / 1000).toFixed(0)} s, ` +
              `drawing and encoding ${((Date.now() - captured) / 1000).toFixed(0)} s`,
          );
          runs.push({ cues, film, captions, tour });
        }
        if (runs.length !== repeat) continue;
        if (repeat > 1) {
          const same = runs.every(
            r =>
              sha256(r.film.mp4) === sha256(runs[0].film.mp4) &&
              sha256(r.film.poster) === sha256(runs[0].film.poster) &&
              sha256(r.film.vtt) === sha256(runs[0].film.vtt) &&
              JSON.stringify(r.cues.frames) === JSON.stringify(runs[0].cues.frames),
          );
          console.log(
            `  ${same ? '=' : '✗'} ${key}: ${repeat} runs ${same ? 'give the same frames and the same bytes' : 'differ'}`,
          );
          if (!same) {
            problems.push(
              `${key}: ${repeat} runs differ (mp4 ${runs.map(r => sha256(r.film.mp4).slice(0, 12)).join(' / ')})`,
            );
            continue;
          }
        }
        results.push({ id, code, key, tours, ...runs[0] });
      }
    }
  } finally {
    await browser.close();
  }
  if (results.length) writeFilms({ out, results, build: buildOf(dist), environment });
  console.log(`\nFILMS DONE — ${results.length} film(s) in ${out}`);
  if (problems.length) {
    console.error(
      `\nFILMS FAILED — ${problems.length} problem(s)${results.length ? ` (the ${results.length} film(s) made are written)` : ''}:\n  ${problems.join('\n  ')}`,
    );
    process.exit(1);
  }
};

if (process.argv[1] && resolve(process.argv[1]) === resolve(HERE, 'render.mjs')) await main();
