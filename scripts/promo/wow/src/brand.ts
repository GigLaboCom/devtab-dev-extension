import { loadFont } from '@remotion/fonts';
import { staticFile } from 'remotion';

// The mark's colours (extension/icons-src/icon-128.svg) and the site's dark ground; ember is the film's one warm
// accent — the "fire" in a few sparks, never in the words or the product's pictures.
export const C = {
  ground: '#06080C',
  tile: '#0B0F15',
  cyan: '#00E5FF',
  green: '#2AF598',
  lime: '#B4FF39',
  ember: '#FFB13B',
  white: '#F3F6F9',
  dim: '#9AA7B4',
} as const;

export const GRADIENT = `linear-gradient(90deg, ${C.cyan} 0%, ${C.green} 52%, ${C.lime} 100%)`;

// The product's faces (packages/dna/fonts.css): IBM Plex Sans for words, IBM Plex Mono for code.
export const SANS = 'IBM Plex Sans';
export const MONO = 'IBM Plex Mono';

const FACES = [
  { family: SANS, file: 'IBMPlexSans-Regular.woff2', weight: '400' },
  { family: SANS, file: 'IBMPlexSans-Medium.woff2', weight: '500' },
  { family: SANS, file: 'IBMPlexSans-SemiBold.woff2', weight: '600' },
  { family: MONO, file: 'IBMPlexMono-Regular.woff2', weight: '400' },
];

export const fontsReady = Promise.all(
  FACES.map(f =>
    loadFont({ family: f.family, url: staticFile(`fonts/${f.file}`), weight: f.weight, display: 'block' }),
  ),
);
