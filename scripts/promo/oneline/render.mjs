// Renders the film «Copy as one line»: ./composition.html (seek(t), one screenshot a frame, 30 fps) over the live take
// of ./capture.mjs and the shells' output of ./before.mjs, then ffmpeg: H.264 with the music and the film's own sounds
// (made here from sines and noise), a copy without sound, the captions as WebVTT and a poster. Served from a made-up
// origin by Playwright's routing, nothing from the network. Before anything is drawn every caption is checked to fit
// and to be readable in its hold (15 characters a second + 600 ms). The frames are drawn by several pages at once: a
// frame depends on its time alone. PROMO_CHECK=1 checks only; PROMO_AT=3,9.5 writes those seconds as pictures.
// Usage: PLAYWRIGHT_BROWSERS_PATH=… node scripts/promo/oneline/render.mjs <live dir> <before.json> <music.mp3 | -> <out dir> [16x9|1x1|9x16]

/* global document, window -- page.evaluate callbacks run in the page */

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../../..');
const { chromium } = createRequire(join(process.env.PLAYWRIGHT_DIR ?? join(ROOT, '.state/e2e/node'), 'package.json'))(
  'playwright',
);
const [liveDir, beforeFile, music, out, format = '16x9'] = process.argv.slice(2);
const SIZES = { '16x9': [1920, 1080], '1x1': [1080, 1080], '9x16': [1080, 1920] };
if (!liveDir || !beforeFile || !music || !out || !SIZES[format])
  throw new Error('usage: render.mjs <live dir> <before.json> <music.mp3 | -> <out dir> [16x9|1x1|9x16]');
mkdirSync(out, { recursive: true });
const [W, H] = SIZES[format];
const [FPS, PAGES] = [30, 4];
const words = JSON.parse(readFileSync(join(ROOT, 'scripts/promo/words/en.json'), 'utf8')).oneline;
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
};
const run = args => {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${args.join(' ')}`);
};

/** The film's sounds as a mono 48 kHz WAV: quiet, dry, each made from its event alone. */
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
  const MAKE = {
    key: t => add(t, 0.05, s => (noise() * 0.5 + sine(190, s)) * Math.exp(-s * 110) * 0.35),
    click: t => add(t, 0.03, s => (noise() * 0.6 + sine(1400, s) * 0.4) * Math.exp(-s * 220) * 0.3),
    wrong: t => add(t, 0.22, s => (sine(98, s) + 0.4 * sine(147, s)) * Math.exp(-s * 20) * 0.42),
    right: t => {
      for (const [f, d] of [
        [659.25, 0],
        [987.77, 0.09],
      ])
        add(t + d, 0.7, s => sine(f, s) * Math.min(1, s * 200) * Math.exp(-s * 7) * 0.16);
    },
    whoosh: t => {
      let low = 0;
      add(t, 0.26, s => (low += (noise() - low) * 0.12) * Math.sin(Math.PI * Math.min(1, s / 0.26)) * 0.5);
    },
    press: t =>
      add(t, 0.62, s => sine(520 - 330 * Math.min(1, s / 0.42), s) * Math.sin(Math.PI * Math.min(1, s / 0.62)) * 0.12),
  };
  for (const { t, kind } of events) MAKE[kind](t);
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
  mix.forEach((v, i) => wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32_000), 44 + i * 2));
  return wav;
};

const browser = await chromium.launch({
  channel: 'chromium',
  headless: true,
  args: ['--force-color-profile=srgb', '--font-render-hinting=none', '--disable-lcd-text'],
});
const openPage = async () => {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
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
const draw = async (page, t, path, quality = 93) => {
  await page.evaluate(at => window.seek(at), t);
  await page.screenshot({ path, type: 'jpeg', quality });
};

try {
  const page = await openPage();
  const { duration, captions, events, poster, problems } = await page.evaluate(() => ({
    duration: window.DURATION,
    captions: window.CAPTIONS,
    events: window.EVENTS,
    poster: window.POSTER,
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
    const frames = join(out, `.frames-${format}`);
    rmSync(frames, { recursive: true, force: true });
    mkdirSync(frames);
    const total = Math.round(duration * FPS);
    const pages = [page, ...(await Promise.all(Array.from({ length: PAGES - 1 }, openPage)))];
    await Promise.all(
      pages.map(async (p, n) => {
        for (let i = n; i < total; i += pages.length)
          await draw(p, i / FPS, join(frames, `${String(i).padStart(5, '0')}.jpg`));
      }),
    );
    const base = join(out, `devtab-oneline-en-${format}`);
    const time = s => new Date(Math.round(s * 1000)).toISOString().slice(11, 23);
    writeFileSync(
      `${base}.en.vtt`,
      `WEBVTT\n\n${captions.map(c => `${time(c.from)} --> ${time(c.to)}\n${c.text}\n`).join('\n')}`,
    );
    const video = [
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-crf',
      '18',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
    ];
    run(['-framerate', String(FPS), '-i', join(frames, '%05d.jpg'), ...video, '-an', `${base}-silent.mp4`]);
    if (music !== '-') {
      const wav = join(out, `.sounds-${format}.wav`);
      writeFileSync(wav, sounds(events, duration));
      const end = duration - 2.2;
      run([
        ...['-i', `${base}-silent.mp4`, '-i', music, '-i', wav, '-filter_complex'],
        `[1:a]atrim=0:${duration},afade=t=in:d=0.4,afade=t=out:st=${end}:d=2.2,volume=0.5[m];` +
          `[2:a]aformat=channel_layouts=stereo[s];[m][s]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-16:TP=-1.5[a]`,
        ...['-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-ar', '48000', '-b:a', '160k'],
        ...['-movflags', '+faststart', '-t', String(duration), `${base}.mp4`],
      ]);
      rmSync(wav);
    }
    await draw(page, poster, `${base}-poster.jpg`, 90);
    rmSync(frames, { recursive: true, force: true });
    console.log(`✓ ${base}.mp4, ${total} frames`);
  }
} finally {
  await browser.close();
}
