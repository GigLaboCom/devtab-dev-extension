// Where things go in each format. `stage` is the box a camera shot is fitted to; `band` is where the words stand,
// apart from the stage, so the product's pixels are never under the words when they matter.
export type FormatId = '16x9' | '9x16' | '1x1';
export type Box = { x: number; y: number; w: number; h: number };
export type Orient = 'land' | 'port' | 'square';

export type Format = {
  id: FormatId;
  W: number;
  H: number;
  orient: Orient;
  stage: Box;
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
    stage: { x: 0, y: 0, w: 1920, h: 770 },
    band: { x: 120, y: 790, w: 1680, h: 250 },
    bigMax: 150,
    smallMax: 60,
  },
  '9x16': {
    id: '9x16',
    W: 1080,
    H: 1920,
    orient: 'port',
    stage: { x: 0, y: 580, w: 1080, h: 1240 },
    band: { x: 60, y: 150, w: 960, h: 390 },
    bigMax: 170,
    smallMax: 70,
  },
  '1x1': {
    id: '1x1',
    W: 1080,
    H: 1080,
    orient: 'square',
    stage: { x: 0, y: 290, w: 1080, h: 790 },
    band: { x: 60, y: 40, w: 960, h: 240 },
    bigMax: 120,
    smallMax: 50,
  },
};
