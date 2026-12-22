// Renders «The hidden Enter»: ./composition.html (seek(t)) over the live take and the shells' output that ../oneline
// makes, then ffmpeg. 60 frames a second; a frame where things travel fast (window.FAST) is the average, in linear light,
// of many instants inside its time: real motion blur. The music is trimmed so that its beats fall on whole frames, goes
// behind a wall when the storm is pressed into a line, and comes back on the join. Every caption is checked to fit and to
// be readable (15 characters a second + 600 ms). PROMO_CHECK=1 checks only; PROMO_AT=3,9.5 writes those seconds;
// PROMO_ONLY=18-20 renders that stretch without sound.
// Usage: PLAYWRIGHT_BROWSERS_PATH=… node scripts/promo/oneline2/render.mjs <live dir> <before.json> <music.mp3> <out dir> [16x9|1x1|9x16]

/* global document, window -- page.evaluate callbacks run in the page */

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../../..');
const { chromium } = createRequire(join(process.env.PLAYWRIGHT_DIR ?? join(ROOT, '.state/e2e/node'), 'package.json'))(
  'playwright',
);
const SIZES = { '16x9': [1920, 1080], '1x1': [1080, 1080], '9x16': [1080, 1920] };
const [liveDir, beforeFile, music, out, format = '16x9'] = process.argv.slice(2);
if (!liveDir || !beforeFile || !music || !out || !SIZES[format])
  throw new Error('usage: render.mjs <live dir> <before.json> <music.mp3> <out dir> [16x9|1x1|9x16]');
mkdirSync(out, { recursive: true });
const [W, H] = SIZES[format];
const [FPS, PAGES, BROWSERS, SUB] = [60, 8, 4, 16];
/** The music's first beat (s): cut off, so that the film's beats are the music's. */
const FIRST_BEAT = 0.03;
const words = JSON.parse(readFileSync(join(ROOT, 'scripts/promo/words/en.json'), 'utf8')).oneline2;
const film = {
  W,
  H,
  fps: FPS,
  words,
  icon: readFileSync(join(ROOT, 'extension/icons-src/icon-128.svg'), 'utf8'),
  before: JSON.parse(readFileSync(beforeFile, 'utf8')).scenes,
  live: JSON.parse(readFileSync(join(liveDir, 'cues.json'), 'utf8')),
};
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

/** What the music plays where the lines join, and where the command answers (Hz). */
const JOIN_CHORD = [103.83, 207.65, 311.13, 493.88, 622.25];
const RIGHT_CHORD = [739.99, 1108.73, 1479.98];

/** The film's sounds as a mono 48 kHz WAV, each made from its event alone. */
const sounds = (events, duration) => {
  const RATE = 48_000;
  const mix = new Float64Array(Math.ceil(duration * RATE));
  let seed = 7;
  const noise = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 1073741824 - 1;
  const add = (t, len, sample) => {
    const from = Math.round(t * RATE);
    for (let i = 0; i < len * RATE && from + i < mix.length; i++) if (from + i >= 0) mix[from + i] += sample(i / RATE);
  };
  const sine = (f, s) => Math.sin(2 * Math.PI * f * s);
  /** A tone falling from one pitch to another; the phase is the integral of the pitch. */
  const fall = (from, to, rate) => s =>
    Math.sin(2 * Math.PI * (to * s + ((from - to) / rate) * (1 - Math.exp(-rate * s))));
  const low = factor => {
    let y = 0;
    return v => (y += (v - y) * factor);
  };
  const boom = (t, gain, len = 0.9) => {
    const tone = fall(150, 42, 16);
    add(t, len, s => tone(s) * Math.exp(-s * (4.5 / len)) * gain * Math.min(1, s * 900));
  };
  const chord = (t, notes, gain, decay) => {
    for (const [i, f] of notes.entries())
      add(
        t + i * 0.012,
        2.2,
        s => (sine(f, s) + 0.35 * sine(2 * f, s)) * Math.min(1, s * 300) * Math.exp(-s * decay) * gain,
      );
  };
  const MAKE = {
    key: t => {
      add(t, 0.05, s => (noise() * 0.6 + sine(210, s)) * Math.exp(-s * 105) * 0.5);
      add(t + 0.085, 0.03, s => noise() * Math.exp(-s * 260) * 0.14);
    },
    click: t => add(t, 0.03, s => (noise() * 0.6 + sine(1500, s) * 0.4) * Math.exp(-s * 220) * 0.42),
    alarm: t => {
      for (const d of [0, 0.6, 1.2])
        add(
          t + d,
          0.5,
          s => (sine(110, s) + 0.5 * sine(116.5, s)) * Math.min(1, s * 60) * Math.exp(-s * 7) * (0.2 + d * 0.06),
        );
    },
    hit: t => {
      boom(t, 0.85);
      const soft = low(0.35);
      add(t, 0.35, s => soft(noise()) * Math.exp(-s * 16) * 0.7);
    },
    wrong: t => {
      boom(t, 0.36, 0.35);
      add(t, 0.2, s => (Math.sign(sine(98, s)) * 0.25 + sine(103.8, s)) * Math.exp(-s * 19) * 0.22);
    },
    whoosh: t => {
      const soft = low(0.16);
      add(t, 0.34, s => soft(noise()) * Math.sin(Math.PI * Math.min(1, s / 0.34)) ** 2 * 0.62);
    },
    storm: t => {
      let y = 0;
      add(t, 1.95, s => {
        y += (noise() - y) * (0.03 + 0.25 * (s / 1.95) ** 2);
        return y * (s / 1.95) ** 1.4 * 1.15 * Math.min(1, (1.95 - s) * 60);
      });
    },
    press: t => {
      const tone = fall(620, 70, 7);
      add(t, 0.5, s => tone(s) * Math.sin(Math.PI * Math.min(1, s / 0.5)) * 0.2);
      boom(t + 0.34, 0.5, 0.6);
    },
    pop: t => {
      const tone = fall(900, 260, 30);
      add(t, 0.12, s => tone(s) * Math.exp(-s * 38) * 0.5);
      add(t, 0.3, s => noise() * Math.exp(-s * 24) * 0.2);
    },
    rise: t => {
      let y = 0;
      add(t, 0.42, s => {
        y += (noise() - y) * (0.05 + 0.5 * (s / 0.42) ** 2);
        return y * (s / 0.42) ** 2 * 0.7;
      });
    },
    join: t => {
      boom(t, 0.95, 1.2);
      add(t, 0.02, s => noise() * Math.exp(-s * 300) * 0.6);
      chord(t, JOIN_CHORD, 0.085, 2.6);
    },
    // A flame catching and burning on: breath under a swell, crackle over it.
    fire: (t, len) => {
      const [soft, deep] = [low(0.09), low(0.02)];
      let snap = 0;
      add(t, len, s => {
        const body = (soft(noise()) * 0.5 + deep(noise()) * 1.6) * Math.min(1, s * 7) * (0.35 + Math.exp(-s * 3.2));
        if (noise() > 0.9993) snap = 0.16 + 0.12 * noise();
        snap *= 0.985;
        return (body + noise() * snap) * Math.min(1, (len - s) * 5) * 0.75;
      });
    },
    right: t => chord(t, RIGHT_CHORD, 0.07, 5),
  };
  for (const { t, kind, len } of events) MAKE[kind](t, len);
  const wav = Buffer.alloc(44 + mix.length * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + mix.length * 2, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(mix.length * 2, 40);
  // A soft knee instead of clipping where a hit meets another.
  mix.forEach((v, i) => wav.writeInt16LE(Math.round(Math.tanh(v) * 32_000), 44 + i * 2));
  return wav;
};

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
    const file = path.startsWith('/live/')
      ? join(liveDir, path.slice(6))
      : path.startsWith('/fonts/')
        ? join(ROOT, 'packages/dna/fonts', path.slice(7))
        : join(HERE, path.slice(1));
    if (!existsSync(file)) return route.fulfill({ status: 404 });
    return route.fulfill({ body: readFileSync(file), contentType: TYPES[extname(file)] ?? 'application/octet-stream' });
  });
  await page.addInitScript(value => (window.FILM = value), film);
  await page.goto('https://promo.invalid/composition.html');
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
  if (process.env.PROMO_AT) {
    for (const t of process.env.PROMO_AT.split(',')) await draw(page, Number(t), join(out, `at-${t}.jpg`), 85);
  } else if (!process.env.PROMO_CHECK) {
    const frames = join(out, '.frames');
    const subs = join(out, '.subs');
    const plain = join(out, '.plain');
    for (const dir of [frames, subs, plain]) {
      rmSync(dir, { recursive: true, force: true });
      mkdirSync(dir);
    }
    const total = Math.round(duration * FPS);
    const name = (i, type) => `${String(i).padStart(6, '0')}.${type}`;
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
              path: join(subs, name(i * SUB + n, 'jpg')),
            }))
          : [{ t: i / FPS, path: join(plain, name(i, 'jpg')) }],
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
    const missing = Array.from({ length: last - first }, (_, n) => join(frames, name(first + n, 'png'))).filter(
      f => !existsSync(f),
    );
    if (missing.length) throw new Error(`${missing.length} frames are missing, first ${missing[0]}`);
    const base = join(out, `devtab-oneline2-en-${format}`);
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
    const wav = join(out, '.sounds.wav');
    writeFileSync(wav, sounds(events, duration));
    const at = kind => events.find(e => e.kind === kind).t;
    const [shut, back] = [at('press') + 0.3, at('join')];
    // The open music, and the same behind a wall; a breath of silence before the join.
    run([
      ...['-i', `${base}-silent.mp4`, '-i', music, '-i', wav, '-filter_complex'],
      `[1:a]atrim=${FIRST_BEAT}:${duration + FIRST_BEAT},asetpts=PTS-STARTPTS,aresample=48000,asplit[m1][m2];` +
        `[m1]volume='if(lt(t,${shut}),1.05*(1-max(0,(t-${shut}+0.3)/0.3)),if(lt(t,${back}),0,1.45))':eval=frame[open];` +
        `[m2]lowpass=f=320,lowpass=f=320,volume='if(lt(t,${shut}),0,if(lt(t,${back}-0.36),1.9*min(1,(t-${shut})/0.4),0))':eval=frame[wall];` +
        `[2:a]aformat=channel_layouts=stereo,volume=0.95[s];[open][wall][s]amix=inputs=3:duration=first:normalize=0,` +
        `afade=t=out:st=${duration - 1.8}:d=1.8,volume=1.25,alimiter=limit=0.84:attack=3:release=60:level=0[a]`,
      ...['-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-ar', '48000', '-b:a', '192k'],
      ...['-movflags', '+faststart', '-t', String(duration), `${base}.mp4`],
    ]);
    rmSync(wav);
    for (const dir of [subs, plain]) rmSync(dir, { recursive: true, force: true });
    await draw(page, poster, `${base}-poster.jpg`, 90);
    rmSync(frames, { recursive: true, force: true });
    console.log(`✓ ${base}.mp4, ${total} frames, ${jobs.length} drawn`);
  }
} finally {
  await Promise.all(browsers.map(b => b.close()));
}
