// Renders «The hidden Enter»: ./composition.html (seek(t)) over the live take and the shells' output that ../oneline
// makes (../studio/draw.mjs: the modes and the checks).
// Usage: PLAYWRIGHT_BROWSERS_PATH=… node scripts/promo/oneline2/render.mjs <live dir> <before.json> <music.mp3> <out dir> [16x9|1x1|9x16]

import { SIZES, drawFilm, fonts, icon, wordsOf } from '../studio/draw.mjs';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [liveDir, beforeFile, music, out, format = '16x9'] = process.argv.slice(2);
if (!liveDir || !beforeFile || !music || !out || !SIZES[format])
  throw new Error('usage: render.mjs <live dir> <before.json> <music.mp3> <out dir> [16x9|1x1|9x16]');

await drawFilm({
  html: '/composition.html',
  folders: { '/live/': liveDir, '/fonts/': fonts, '/': dirname(fileURLToPath(import.meta.url)) },
  film: {
    words: wordsOf('oneline2'),
    icon: icon(),
    before: JSON.parse(readFileSync(beforeFile, 'utf8')).scenes,
    live: JSON.parse(readFileSync(join(liveDir, 'cues.json'), 'utf8')),
  },
  music,
  out,
  name: 'devtab-oneline2-en',
  format,
  wall: ['press', 0.3, 'join'],
});
