// Fills public/ (not in git) with what the wow film shows: the product's real pictures and nothing made up.
//   - the live scenes of ../film.mjs (CDP screencast ×2, frames with their times in cues.json): terminal and tools;
//   - the stills of ../capture.mjs (PROMO_SCALE=2, 2880×1800): terminal, review, git log, blame, palette, JWT;
//   - the DNA's fonts (IBM Plex, OFL) and the mark (extension/icons-src/icon-128.svg).
// Captures are taken in the film's language (PROMO_LANG of film.mjs and capture.mjs), so the UI in the frame speaks it.
// Usage: node prepare.mjs <film scenes dir> <captures dir>
//   e.g. node prepare.mjs <out of film.mjs> <out of capture.mjs>

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../../..');
const [film, caps] = process.argv.slice(2);
if (!film || !caps) throw new Error('usage: prepare.mjs <film scenes dir> <captures dir>');

const PUB = join(HERE, 'public');
rmSync(PUB, { recursive: true, force: true });
mkdirSync(join(PUB, 'fonts'), { recursive: true });

for (const font of readdirSync(join(ROOT, 'packages/dna/fonts')).filter(f => f.endsWith('.woff2')))
  copyFileSync(join(ROOT, 'packages/dna/fonts', font), join(PUB, 'fonts', font));
copyFileSync(join(ROOT, 'extension/icons-src/icon-128.svg'), join(PUB, 'mark.svg'));

const STILLS = ['terminal', 'projects-review', 'projects-log', 'projects-blame', 'palette', 'tools-jwt'];
mkdirSync(join(PUB, 'still'));
for (const name of STILLS) {
  const from = join(caps, `${name}.png`);
  if (!existsSync(from)) throw new Error(`no ${from}: run capture.mjs first`);
  copyFileSync(from, join(PUB, 'still', `${name}.png`));
}

const manifest = {};
for (const scene of ['terminal', 'tools']) {
  const cues = JSON.parse(readFileSync(join(film, scene, 'cues.json'), 'utf8'));
  mkdirSync(join(PUB, 'film', scene), { recursive: true });
  for (const f of cues.frames) copyFileSync(join(film, scene, f.file), join(PUB, 'film', scene, f.file));
  manifest[scene] = { width: cues.width * cues.scale, height: cues.height * cues.scale, frames: cues.frames };
}
writeFileSync(join(PUB, 'film', 'manifest.json'), JSON.stringify(manifest));
console.log(`public/: ${STILLS.length} stills, film scenes ${Object.keys(manifest).join(', ')}, fonts, mark`);
