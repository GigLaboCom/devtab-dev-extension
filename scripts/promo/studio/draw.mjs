// Draws a film: a page that shows any instant by window.seek(t), captured frame by frame, then ffmpeg. 60 frames a
// second; a frame where things travel fast (window.FAST) is the average, in linear light, of many instants inside its
// time: real motion blur. The music is trimmed so that its beats fall on whole frames, goes behind a wall between two of
// the film's events and comes back on the second. Every caption is checked to fit and to be readable (15 characters a
// second + 600 ms). PROMO_CHECK=1 checks only; PROMO_AT=3,9.5 writes those seconds; PROMO_SOUND=1 lays the sound anew; PROMO_ONLY=18-20 renders that stretch
// without sound.

/* global document, window -- page.evaluate callbacks run in the page */

import { sounds } from './sound.mjs';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const { chromium } = createRequire(join(process.env.PLAYWRIGHT_DIR ?? join(ROOT, '.state/e2e/node'), 'package.json'))(
  'playwright',
);
export const SIZES = { '16x9': [1920, 1080], '1x1': [1080, 1080], '9x16': [1080, 1920] };
const [FPS, PAGES, BROWSERS, SUB] = [60, 8, 4, 16];
/** The music's first beat (s): cut off, so that the film's beats are the music's. */
const FIRST_BEAT = 0.03;
/** The words of a film (scripts/promo/words/en.json) and the product's mark. */
export const wordsOf = name => JSON.parse(readFileSync(join(ROOT, 'scripts/promo/words/en.json'), 'utf8'))[name];
export const icon = () => readFileSync(join(ROOT, 'extension/icons-src/icon-128.svg'), 'utf8');
export const fonts = join(ROOT, 'packages/dna/fonts');
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};
const run = args => {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${args.join(' ')}`);
};

/** Runs of ffmpeg that do not depend on each other, a few at a time. */
const runAll = async (list, most = 5) => {
  let next = 0;
  const worker = async () => {
    while (next < list.length) {
      const args = list[next++];
      const code = await new Promise(done =>
        spawn('ffmpeg', ['-v', 'fatal', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] }).on('close', done),
      );
      if (code !== 0) throw new Error(`ffmpeg failed: ${args.join(' ')}`);
    }
  };
  await Promise.all(Array.from({ length: most }, worker));
};

/**
 * Renders the page `html` of `folders` (address prefix → folder; the first that fits wins) with `film` as its
 * window.FILM into `out`/<name>-<format>.mp4, its silent copy, captions and poster. `wall`: the event that shuts the
 * music (it starts at `musicFrom`, s) behind it, the seconds after it, the event that opens it again.
 */
export const drawFilm = async ({ html, folders, film: given, music, musicFrom = 0, out, name, format, wall }) => {
  mkdirSync(out, { recursive: true });
  const [W, H] = SIZES[format];
  const film = { W, H, fps: FPS, ...given };
  // Pages of one browser share its compositor: several browsers draw faster.
  const launch = () =>
    chromium.launch({
      channel: 'chromium',
      headless: true,
      args: ['--force-color-profile=srgb', '--font-render-hinting=none', '--disable-lcd-text'],
    });
  const browsers = await Promise.all(Array.from({ length: BROWSERS }, launch));
  const openPage = async (_, n = 0) => {
    const page = await browsers[n % BROWSERS].newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    page.on('pageerror', e => console.error(`page: ${e}`));
    await page.route('https://promo.invalid/**', route => {
      const path = decodeURIComponent(new URL(route.request().url()).pathname);
      const root = Object.keys(folders).find(prefix => path.startsWith(prefix));
      const file = join(folders[root], path.slice(root.length));
      if (!existsSync(file)) return route.fulfill({ status: 404 });
      return route.fulfill({
        body: readFileSync(file),
        contentType: TYPES[extname(file)] ?? 'application/octet-stream',
      });
    });
    await page.addInitScript(value => (window.FILM = value), film);
    await page.goto(`https://promo.invalid${html}`);
    await page.waitForFunction(() => typeof window.seek === 'function', null, { timeout: 15_000 });
    await page.evaluate(() => document.fonts.ready);
    return page;
  };
  const draw = async (page, t, path, quality = 97) => {
    await page.evaluate(at => window.seek(at), t);
    await page.screenshot({ path, type: 'jpeg', quality });
  };

  try {
    const page = await openPage();
    const { duration, captions, events, poster, fast, problems } = await page.evaluate(() => ({
      duration: window.DURATION,
      captions: window.CAPTIONS,
      events: window.EVENTS,
      poster: window.POSTER,
      fast: window.FAST,
      problems: window.CHECK(),
    }));
    for (const c of captions) {
      const [hold, need] = [c.to - c.from, c.text.length / 15 + 0.6].map(s => Math.round(s * 1000));
      if (hold < need) problems.push(`"${c.text}": hold ${hold} ms < reading ${need} ms`);
    }
    if (problems.length) throw new Error(problems.join('\n  '));
    console.log(`✓ ${captions.length} captions fit and are readable; ${duration.toFixed(2)} s`);
    // The film's sound over its silent picture: the music from its bar, behind a wall, and the events' own sounds.
    const laySound = base => {
      const wav = join(out, '.sounds.wav');
      writeFileSync(wav, sounds(events, duration));
      const at = kind => events.find(e => e.kind === kind).t;
      const [shut, back] = [at(wall[0]) + wall[1], at(wall[2])];
      // The open music, and the same behind a wall; a breath of silence before the join.
      run([
        ...['-i', `${base}-silent.mp4`, '-i', music, '-i', wav, '-filter_complex'],
        `[1:a]atrim=${FIRST_BEAT + musicFrom}:${FIRST_BEAT + musicFrom + duration},asetpts=PTS-STARTPTS,aresample=48000,asplit[m1][m2];` +
          `[m1]volume='if(lt(t,${shut}),1.05*(1-max(0,(t-${shut}+0.3)/0.3)),if(lt(t,${back}),0,1.45))':eval=frame[open];` +
          `[m2]lowpass=f=320,lowpass=f=320,volume='if(lt(t,${shut}),0,if(lt(t,${back}-0.36),1.9*min(1,(t-${shut})/0.4),0))':eval=frame[wall];` +
          `[2:a]aformat=channel_layouts=stereo,volume=0.95[s];[open][wall][s]amix=inputs=3:duration=first:normalize=0,` +
          `afade=t=out:st=${duration - 1.8}:d=1.8,volume=1.25,alimiter=limit=0.84:attack=3:release=60:level=0[a]`,
        ...['-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-ar', '48000', '-b:a', '192k'],
        ...['-movflags', '+faststart', '-t', String(duration), `${base}.mp4`],
      ]);
      rmSync(wav);
    };
    // The music must last to the end of the film: past its end ffmpeg gives a shorter track and says nothing.
    const lasts = Number(
      spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', music], {
        encoding: 'utf8',
      }).stdout,
    );
    if (FIRST_BEAT + musicFrom + duration > lasts)
      throw new Error(`the music ends at ${lasts} s, the film needs it to ${FIRST_BEAT + musicFrom + duration} s`);
    if (process.env.PROMO_AT) {
      for (const t of process.env.PROMO_AT.split(',')) await draw(page, Number(t), join(out, `at-${t}.jpg`), 85);
    } else if (process.env.PROMO_SOUND) {
      laySound(join(out, `${name}-${format}`));
    } else if (!process.env.PROMO_CHECK) {
      const frames = join(out, '.frames');
      const subs = join(out, '.subs');
      const plain = join(out, '.plain');
      for (const dir of [frames, subs, plain]) {
        rmSync(dir, { recursive: true, force: true });
        mkdirSync(dir);
      }
      const total = Math.round(duration * FPS);
      const numbered = (i, type) => `${String(i).padStart(6, '0')}.${type}`;
      const [first, last] = (process.env.PROMO_ONLY ?? `0-${duration}`).split('-').map(s => Math.round(s * FPS));
      const blurred = Array.from({ length: total }, (_, i) =>
        fast.some(([from, to]) => i / FPS >= from && i / FPS <= to),
      );
      // What is to be drawn, in the order of time: the shutter of a blurred frame is open for all of its time, about it.
      const jobs = blurred
        .flatMap((blur, i) =>
          blur
            ? Array.from({ length: SUB }, (_, n) => ({
                t: Math.max(0, (i + (n + 0.5) / SUB - 0.5) / FPS),
                path: join(subs, numbered(i * SUB + n, 'jpg')),
              }))
            : [{ t: i / FPS, path: join(plain, numbered(i, 'jpg')) }],
        )
        .filter(job => job.t >= (first - 0.5) / FPS && job.t < (last - 0.5) / FPS);
      const pages = [page, ...(await Promise.all(Array.from({ length: PAGES - 1 }, (_, n) => openPage(_, n + 1))))];
      let next = 0;
      await Promise.all(
        pages.map(async p => {
          while (next < jobs.length) {
            const job = jobs[next++];
            await draw(p, job.t, job.path);
          }
        }),
      );
      // Stretches of one kind become PNG by themselves: blurred ones by averaging, plain ones as they are.
      const power = p => ['r', 'g', 'b'].map(c => `${c}='65535*pow(val/65535,${p})'`).join(':');
      const average =
        `format=gbrp16le,lutrgb=${power(2.2)},tmix=frames=${SUB},select='eq(mod(n+1,${SUB}),0)',` +
        `lutrgb=${power(1 / 2.2)},format=rgb24`;
      const stretches = [];
      for (let i = first, until; i < last; i = until) {
        for (until = i + 1; until < last && blurred[until] === blurred[i] && until - i < 40;) until++;
        const n = blurred[i] ? SUB : 1;
        stretches.push([
          ...['-framerate', String(FPS * n), '-start_number', String(i * n)],
          ...[
            '-i',
            join(blurred[i] ? subs : plain, '%06d.jpg'),
            '-frames:v',
            String(until - i),
            '-fps_mode',
            'passthrough',
          ],
          ...['-vf', blurred[i] ? average : 'format=rgb24', '-compression_level', '1', '-start_number', String(i)],
          join(frames, '%06d.png'),
        ]);
      }
      await runAll(stretches);
      const missing = Array.from({ length: last - first }, (_, n) => join(frames, numbered(first + n, 'png'))).filter(
        f => !existsSync(f),
      );
      if (missing.length) throw new Error(`${missing.length} frames are missing, first ${missing[0]}`);
      const base = join(out, `${name}-${format}`);
      const time = s => new Date(Math.round(s * 1000)).toISOString().slice(11, 23);
      writeFileSync(
        `${base}.en.vtt`,
        `WEBVTT\n\n${captions.map(c => `${time(c.from)} --> ${time(c.to)}\n${c.text}\n`).join('\n')}`,
      );
      run([
        ...[
          '-framerate',
          String(FPS),
          '-start_number',
          String(first),
          '-i',
          join(frames, '%06d.png'),
          '-vf',
          'scale=out_color_matrix=bt709:out_range=tv',
        ],
        ...['-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709'],
        ...['-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-an', `${base}-silent.mp4`],
      ]);
      if (process.env.PROMO_ONLY) {
        console.log(`✓ ${base}-silent.mp4, frames ${first}–${last}`);
        process.exit(0);
      }
      laySound(base);
      for (const dir of [subs, plain]) rmSync(dir, { recursive: true, force: true });
      await draw(page, poster, `${base}-poster.jpg`, 90);
      rmSync(frames, { recursive: true, force: true });
      console.log(`✓ ${base}.mp4, ${total} frames, ${jobs.length} drawn`);
    }
  } finally {
    await Promise.all(browsers.map(b => b.close()));
  }
};
