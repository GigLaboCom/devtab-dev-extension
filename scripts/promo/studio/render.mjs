// Renders a terminal film of ./kit.js over its live take (./draw.mjs: the modes and the checks). A film is a folder of
// scripts/promo with film.js and film.json: { "words": its key in ../words/en.json, "music": the bar of the music it
// starts at (4 beats of 0.6 s), "wall": the event that shuts the music away, seconds after it, the event it returns on }.
// Usage: PLAYWRIGHT_BROWSERS_PATH=… node scripts/promo/studio/render.mjs <film> <live dir> <music.mp3> <out dir> [16x9|1x1|9x16]

import { SIZES, drawFilm, fonts, icon, wordsOf } from './draw.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const [name, liveDir, music, out, format = '16x9'] = process.argv.slice(2);
const dir = join(HERE, '..', name ?? '');
if (!name || !existsSync(join(dir, 'film.json')) || !out || !SIZES[format])
  throw new Error('usage: render.mjs <film> <live dir> <music.mp3> <out dir> [16x9|1x1|9x16]');
const { words, music: bar, wall } = JSON.parse(readFileSync(join(dir, 'film.json'), 'utf8'));

await drawFilm({
  html: '/film.html',
  folders: {
    '/live/': liveDir,
    '/look/fonts/': fonts,
    '/look/': join(HERE, '../oneline2'),
    '/film/': dir,
    '/': HERE,
  },
  film: {
    words: wordsOf(words),
    icon: icon(),
    live: JSON.parse(readFileSync(join(liveDir, 'cues.json'), 'utf8')),
  },
  music,
  musicFrom: bar * 2.4,
  out,
  name: `devtab-${words}-en`,
  format,
  wall,
});
