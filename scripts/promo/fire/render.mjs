// Renders the fire film — the story film's live captures (../story/capture.mjs) with fire as the effect — through
// ./composition.html (seek(t), one screenshot a frame, 30 fps), then ffmpeg: H.264, no sound track at all. As
// ../story/render.mjs: the page is served from a made-up origin by Playwright's routing, nothing from the network;
// every caption is checked to fit the frame and to be readable in its hold (15 characters a second + 600 ms) before
// anything is drawn. The fire is WebGL (./fire-gl.js): Chromium draws it on the GPU (ANGLE), the same every render.
// PROMO_CHECK=1 checks only; PROMO_AT=3,9.5 writes those seconds as pictures. Each film gets a poster and a contact
// sheet (a frame a second).
// Words: ../words/en.json → `story` (the story film's, English only, for now).
// Usage: PLAYWRIGHT_DIR=<dir> node scripts/promo/fire/render.mjs <captures dir> <out dir> [16x9|1x1|9x16 …]

/* global document, window -- page.evaluate callbacks run in the page */

import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../../..');
const { chromium } = createRequire(join(process.env.PLAYWRIGHT_DIR ?? join(ROOT, '.state/e2e/node'), 'package.json'))(
  'playwright',
);
const [caps, out, ...formats] = process.argv.slice(2);
if (!caps || !out) throw new Error('usage: render.mjs <captures> <out> [formats]');
mkdirSync(out, { recursive: true });
const SIZES = { '16x9': [1920, 1080], '1x1': [1080, 1080], '9x16': [1080, 1920] };
const FPS = 30;
const LANG = 'en';
const words = JSON.parse(readFileSync(join(ROOT, `scripts/promo/words/${LANG}.json`), 'utf8')).story;
const READING = { charsPerSecond: 15, leadMs: 600 };
const readingMs = text => Math.ceil((text.length / READING.charsPerSecond) * 1000 + READING.leadMs);
// The story's scenes, the seconds each gets (the captures play faster to fit), and how each comes in: the first is
// revealed by the frame burning away the title, review crossfades from open (the same page), terminal and commit
// come in by the page burning.
const SCENES = [
  { name: 'open', target: 3.2, enter: 'burnFrame' },
  { name: 'review', target: 7.3, enter: 'fade' },
  { name: 'terminal', target: 4.8, enter: 'burnPage' },
  { name: 'commit', target: 6.1, enter: 'burnPage' },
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
const ffmpeg = args => {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${args.at(-1)}`);
};

const browser = await chromium.launch({ channel: 'chromium', headless: true });
for (const format of formats.length ? formats : ['16x9']) {
  const [W, H] = SIZES[format];
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error(`page: ${e.message}`));
  await serve(page);
  await page.addInitScript(film => (window.FILM = film), {
    W,
    H,
    title: { dur: 2.8 },
    outro: { dur: 5.8 },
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
      await page.screenshot({ path: join(out, `at-${format}-${t}.jpg`), type: 'jpeg', quality: 85 });
    }
    await page.close();
    continue;
  }
  const frames = join(out, `.frames-${format}`);
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames);
  const total = Math.round(duration * FPS);
  const started = Date.now();
  for (let i = 0; i < total; i++) {
    await page.evaluate(t => window.seek(t), i / FPS);
    await page.screenshot({ path: join(frames, `${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
    if (i % 150 === 0) console.log(`  ${format}: ${i}/${total} (${Math.round((Date.now() - started) / 1000)} s)`);
  }
  const base = join(out, `devtab-fire-${LANG}-${format}`);
  // Fire is grain the encoder pays for: CRF with a ceiling keeps 16:9 near 4 Mbit/s (about 15 MB for 30 s).
  const ceiling = { '16x9': '4000k', '1x1': '3000k', '9x16': '3600k' }[format];
  ffmpeg([
    '-framerate',
    String(FPS),
    '-i',
    join(frames, '%05d.jpg'),
    '-an',
    '-c:v',
    'libx264',
    '-preset',
    'slow',
    '-crf',
    '19',
    '-maxrate',
    ceiling,
    '-bufsize',
    `${parseInt(ceiling) * 2}k`,
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    '-t',
    String(duration),
    `${base}.mp4`,
  ]);
  const poster = await page.evaluate(() => window.POSTER);
  ffmpeg(['-ss', String(poster), '-i', `${base}.mp4`, '-frames:v', '1', '-q:v', '3', `${base}-poster.jpg`]);
  const cols = format === '9x16' ? 8 : 6;
  const tileW = format === '9x16' ? 270 : 480;
  ffmpeg([
    '-i',
    `${base}.mp4`,
    '-vf',
    `fps=1,scale=${tileW}:-2,tile=${cols}x${Math.ceil(Math.floor(duration) / cols)}:padding=4`,
    '-frames:v',
    '1',
    '-q:v',
    '4',
    `${base}-sheet.jpg`,
  ]);
  rmSync(frames, { recursive: true, force: true });
  const mb = (statSync(`${base}.mp4`).size / 1e6).toFixed(1);
  console.log(`✓ ${base}.mp4 (${duration.toFixed(1)} s, ${mb} MB), -poster.jpg, -sheet.jpg`);
  await page.close();
}
await browser.close();
