// Renders the story film from the live captures of ./capture.mjs through ./composition.html (seek(t), one screenshot a
// frame, 30 fps), then ffmpeg: H.264, with the music when one is given (faded, −16 LUFS) or without sound, and the
// captions as WebVTT. As ../film-render.mjs: the page is served from a made-up origin by Playwright's routing, nothing
// from the network; every caption is checked to fit the frame and to be readable in its hold (15 characters a second +
// 600 ms) before anything is drawn. PROMO_CHECK=1 checks only; PROMO_AT=3,9.5 writes those seconds as pictures.
// Words: ../words/en.json → `story` (English only, for now).
// Usage: PLAYWRIGHT_DIR=<dir> node scripts/promo/story/render.mjs <captures dir> <music.mp3 | -> <out dir> [16x9|1x1|9x16 …]

/* global document, window -- page.evaluate callbacks run in the page */

import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../../..');
const { chromium } = createRequire(join(process.env.PLAYWRIGHT_DIR ?? join(ROOT, '.state/e2e/node'), 'package.json'))(
  'playwright',
);
const [caps, music, out, ...formats] = process.argv.slice(2);
if (!caps || !music || !out) throw new Error('usage: render.mjs <captures> <music.mp3 | -> <out> [formats]');
mkdirSync(out, { recursive: true });
const SIZES = { '16x9': [1920, 1080], '1x1': [1080, 1080], '9x16': [1080, 1920] };
const FPS = 30;
const LANG = 'en';
const words = JSON.parse(readFileSync(join(ROOT, `scripts/promo/words/${LANG}.json`), 'utf8')).story;
const READING = { charsPerSecond: 15, leadMs: 600 };
const readingMs = text => Math.ceil((text.length / READING.charsPerSecond) * 1000 + READING.leadMs);
// The scenes in the story's order and the seconds each gets: the captures play faster or slower to fit.
const SCENES = [
  { name: 'open', target: 2.9 },
  { name: 'review', target: 7.6 },
  { name: 'terminal', target: 5.0 },
  { name: 'commit', target: 6.0 },
].map(s => {
  const cues = JSON.parse(readFileSync(join(caps, s.name, 'cues.json'), 'utf8'));
  for (const c of cues.cues.filter(c => c.kind === 'caption')) {
    c.text = words.captions[c.id];
    if (!c.text) throw new Error(`no caption ${c.id} in words/${LANG}.json story.captions`);
  }
  return { ...s, ...cues, speed: cues.duration / 1000 / s.target, dur: s.target, dir: `/caps/${s.name}` };
});
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
};
const serve = async page =>
  page.route('https://promo.invalid/**', route => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    const file = path.startsWith('/caps/')
      ? join(caps, path.slice(6))
      : path.startsWith('/fonts/')
        ? join(ROOT, 'packages/dna/fonts', path.slice(7))
        : join(HERE, path.slice(1));
    if (!existsSync(file)) return route.fulfill({ status: 404 });
    return route.fulfill({ body: readFileSync(file), contentType: TYPES[extname(file)] ?? 'application/octet-stream' });
  });
const vttTime = s => {
  const ms = Math.round(s * 1000);
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)}.${p(ms % 1000, 3)}`;
};

const browser = await chromium.launch({ channel: 'chromium', headless: true });
for (const format of formats.length ? formats : ['16x9']) {
  const [W, H] = SIZES[format];
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await serve(page);
  await page.addInitScript(film => (window.FILM = film), {
    W,
    H,
    title: { dur: 2.9 },
    outro: { dur: 5.2 },
    words,
    icon: readFileSync(join(ROOT, 'extension/icons-src/icon-128.svg'), 'utf8'),
    scenes: SCENES,
  });
  await page.goto('https://promo.invalid/composition.html');
  await page.waitForFunction(() => typeof window.seek === 'function');
  await page.evaluate(() => document.fonts.ready);
  const duration = await page.evaluate(() => window.DURATION);
  const problems = await page.evaluate(() => window.CHECK());
  const captions = await page.evaluate(() => window.CAPTIONS);
  for (const c of captions) {
    const hold = Math.round((c.to - c.from) * 1000);
    if (hold < readingMs(c.text)) problems.push(`"${c.text}": hold ${hold} ms < reading ${readingMs(c.text)} ms`);
  }
  if (problems.length) throw new Error(`${format}:\n  ${problems.join('\n  ')}`);
  console.log(`✓ ${format}: ${captions.length} captions fit and are readable; ${duration.toFixed(1)} s`);
  if (process.env.PROMO_CHECK) {
    await page.close();
    continue;
  }
  if (process.env.PROMO_AT) {
    for (const t of process.env.PROMO_AT.split(',')) {
      await page.evaluate(at => window.seek(at), Number(t));
      await page.screenshot({ path: join(out, `at-${format}-${t}.jpg`), type: 'jpeg', quality: 80 });
    }
    await page.close();
    continue;
  }
  const frames = join(out, `.frames-${format}`);
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames);
  const total = Math.round(duration * FPS);
  for (let i = 0; i < total; i++) {
    await page.evaluate(t => window.seek(t), i / FPS);
    await page.screenshot({ path: join(frames, `${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
    if (i % 300 === 0) console.log(`  ${format}: ${i}/${total}`);
  }
  const base = join(out, `devtab-story-${LANG}-${format}`);
  writeFileSync(
    `${base}.${LANG}.vtt`,
    `WEBVTT\n\n${captions.map(c => `${vttTime(c.from)} --> ${vttTime(c.to)}\n${c.text}\n`).join('\n')}`,
  );
  const audio =
    music === '-'
      ? ['-an']
      : [
          '-i',
          music,
          '-filter_complex',
          `[1:a]atrim=0:${duration},afade=t=in:d=1,afade=t=out:st=${duration - 2.5}:d=2.5,loudnorm=I=-16:TP=-1.5[a]`,
          '-map',
          '0:v',
          '-map',
          '[a]',
          '-c:a',
          'aac',
          '-b:a',
          '160k',
        ];
  const r = spawnSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-framerate',
      String(FPS),
      '-i',
      join(frames, '%05d.jpg'),
      ...audio,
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
      '-t',
      String(duration),
      `${base}.mp4`,
    ],
    { stdio: 'inherit' },
  );
  if (r.status !== 0) throw new Error(`ffmpeg failed for ${format}`);
  const poster = await page.evaluate(() => window.POSTER);
  spawnSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-ss',
    String(poster),
    '-i',
    `${base}.mp4`,
    '-frames:v',
    '1',
    `${base}-poster.jpg`,
  ]);
  rmSync(frames, { recursive: true, force: true });
  console.log(`✓ ${base}.mp4 (${duration.toFixed(1)} s), .${LANG}.vtt, -poster.jpg`);
  await page.close();
}
await browser.close();
