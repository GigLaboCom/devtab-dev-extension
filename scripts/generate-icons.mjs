#!/usr/bin/env node
// Renders the extension's icons from their sources in extension/icons-src/ to the PNGs the manifest names
// (extension/public/icons/icon-<size>.png), each size from the drawing made for it:
//   16, 32  icon-16.svg   the toolbar mark: no glow, no small accents, edges on the 16 px grid (32 is the same, doubled)
//   48      icon-48.svg   chrome://extensions: the master without its small accents and its glow
//   128     icon-128.svg  the store: the master
// Same tool as the second sibling extension (@resvg/resvg-js, pinned); its build in node_modules is the Mac's, so the
// PNGs are rendered on a Mac. Never hand-edit the PNGs — edit the SVGs and run `pnpm icons`.
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = (name) => readFileSync(join(root, 'extension/icons-src', name), 'utf8');
const out = join(root, 'extension/public/icons');
mkdirSync(out, { recursive: true });

const sizes = [
  [16, 'icon-16.svg'],
  [32, 'icon-16.svg'],
  [48, 'icon-48.svg'],
  [128, 'icon-128.svg'],
];

for (const [size, name] of sizes) {
  const png = new Resvg(source(name), { fitTo: { mode: 'width', value: size } }).render().asPng();
  writeFileSync(join(out, `icon-${size}.png`), png);
  console.log(`icon-${size}.png  from ${name}  ${png.length} bytes`);
}
