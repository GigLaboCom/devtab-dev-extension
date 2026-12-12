// Where things go in each format. `card` is the floating window the product's pictures are seen through (fire licks
// around its edges); `band` is where the words stand, apart from the card, so the product's pixels are never under
// the words.
export type FormatId = '16x9' | '9x16' | '1x1';
export type Box = { x: number; y: number; w: number; h: number };
export type Orient = 'land' | 'port' | 'square';

export type Format = {
  id: FormatId;
  W: number;
  H: number;
  orient: Orient;
  card: Box;
  band: Box;
  bigMax: number;
  smallMax: number;
};

export const FORMATS: Record<FormatId, Format> = {
  '16x9': {
    id: '16x9',
    W: 1920,
    H: 1080,
    orient: 'land',
    card: { x: 210, y: 60, w: 1500, h: 660 },
    band: { x: 160, y: 770, w: 1600, h: 270 },
    bigMax: 140,
    smallMax: 56,
  },
  '9x16': {
    id: '9x16',
    W: 1080,
    H: 1920,
    orient: 'port',
    card: { x: 45, y: 640, w: 990, h: 1100 },
    band: { x: 60, y: 190, w: 960, h: 380 },
    bigMax: 150,
    smallMax: 64,
  },
  '1x1': {
    id: '1x1',
    W: 1080,
    H: 1080,
    orient: 'square',
    card: { x: 70, y: 320, w: 940, h: 640 },
    band: { x: 60, y: 50, w: 960, h: 250 },
    bigMax: 112,
    smallMax: 48,
  },
};
