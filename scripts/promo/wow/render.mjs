// Renders the wow film: H.264, no audio track at all, +faststart; a poster; a contact sheet (one frame a second).
// public/ must be filled first (prepare.mjs). Concurrency is kept low on purpose: a laptop, not a render farm.
// Usage: [WOW_LANG=en] node render.mjs <out dir> [16x9 9x16 1x1]
//        [WOW_LANG=en] WOW_AT=30,120,400 node render.mjs <out dir> [formats]   — only those frames, as JPEG
// Files: devtab-wow-v2-<lang>-<format>.mp4, -poster.jpg, -sheet.jpg

import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer';

const HERE = dirname(fileURLToPath(import.meta.url));
const [outArg, ...formatArgs] = process.argv.slice(2);
if (!outArg) throw new Error('usage: render.mjs <out dir> [16x9 9x16 1x1]');
const out = resolve(outArg);
mkdirSync(out, { recursive: true });
const lang = process.env.WOW_LANG ?? 'en';
const formats = formatArgs.length ? formatArgs : ['16x9', '9x16', '1x1'];
const at = process.env.WOW_AT?.split(',').map(Number);
const CONCURRENCY = Number(process.env.WOW_CONCURRENCY ?? 3);
// The poster: the end card, the mark in its rays and "Free in the Chrome Web Store" standing.
const POSTER = 1020;
// One frame a second for the sheet; columns by format.
const SHEET = { '16x9': ['480:-1', '6x6'], '9x16': ['240:-1', '9x4'], '1x1': ['320:-1', '6x6'] };

const serveUrl = await bundle({ entryPoint: join(HERE, 'src/index.ts'), publicDir: join(HERE, 'public') });
// The fire is WebGL: ANGLE draws it on the GPU.
const chromiumOptions = { gl: 'angle' };
const browser = await openBrowser('chrome', { chromiumOptions });
const ffmpeg = args => {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`ffmpeg ${args.join(' ')}`);
};
const mb = file => (statSync(file).size / 1e6).toFixed(1);

for (const format of formats) {
  const inputProps = { lang, format };
  const composition = await selectComposition({
    serveUrl,
    id: `Wow-${format}`,
    inputProps,
    puppeteerInstance: browser,
    chromiumOptions,
  });
  const base = join(out, `devtab-wow-v2-${lang}-${format}`);
  if (at) {
    for (const frame of at)
      await renderStill({
        composition,
        serveUrl,
        inputProps,
        frame,
        output: `${base}-at-${String(frame).padStart(3, '0')}.jpg`,
        imageFormat: 'jpeg',
        jpegQuality: 85,
        puppeteerInstance: browser,
        chromiumOptions,
      });
    console.log(`${format}: frames ${at.join(', ')}`);
    continue;
  }
  const raw = `${base}.raw.mp4`;
  const t0 = Date.now();
  await renderMedia({
    composition,
    serveUrl,
    inputProps,
    codec: 'h264',
    crf: 20,
    x264Preset: 'slow',
    pixelFormat: 'yuv420p',
    muted: true,
    imageFormat: 'jpeg',
    jpegQuality: 92,
    concurrency: CONCURRENCY,
    outputLocation: raw,
    puppeteerInstance: browser,
    chromiumOptions,
  });
  // No audio stream at all (-an), the index up front for the web (+faststart).
  ffmpeg(['-i', raw, '-map', '0:v:0', '-c', 'copy', '-an', '-movflags', '+faststart', `${base}.mp4`]);
  rmSync(raw);
  await renderStill({
    composition,
    serveUrl,
    inputProps,
    frame: POSTER,
    output: `${base}-poster.jpg`,
    imageFormat: 'jpeg',
    jpegQuality: 90,
    puppeteerInstance: browser,
    chromiumOptions,
  });
  const [scale, tile] = SHEET[format];
  ffmpeg([
    '-i',
    `${base}.mp4`,
    '-vf',
    `fps=1,scale=${scale},tile=${tile}:padding=6:color=black`,
    '-frames:v',
    '1',
    `${base}-sheet.jpg`,
  ]);
  console.log(
    `${format}: ${base}.mp4 ${(composition.durationInFrames / composition.fps).toFixed(1)} s, ${mb(`${base}.mp4`)} MB, ${Math.round((Date.now() - t0) / 1000)} s to render`,
  );
}
await browser.close({ silent: true });
