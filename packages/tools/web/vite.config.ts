/**
 * The live tools' bundle (live.tsx, live.css), built by scripts/tool-web.mjs into a folder the product site takes as
 * it is (its script/tool-web-sync.ts): ES modules with hashed names, addressed relative to each other (`base: './'`),
 * so the folder may be served from any path. Three entries: `live-<hash>.js` (React and `mount`), and `compare-<hash>.js`
 * (`mountCompare`: the review editor for Text Diff's page, its wasm a file of its own; compare.ts); a chunk per tool and per
 * language of its words, loaded when a page mounts that tool; the tools' workers as module files of their own (never
 * `blob:`); the files a tool takes with `?url` (a preview's stylesheet, a notice) as files; one stylesheet,
 * `live-<hash>.css`, not linked from the code — the page links it — and the Compare page's, `compare-<hash>.css` (Text Diff's
 * page links it); the third entry, the scratches (`scratches-<hash>.js`: `mountScratches`, the extension's scratches
 * over this browser's IndexedDB, the same review editor and wasm; scratches.ts) and their stylesheet,
 * `scratches-<hash>.css` (the scratches page links it); the third-party notices. No inline script or style
 * anywhere: a page's strict policy (`script-src 'self'`, no 'unsafe-inline') takes every file.
 */
import { notices } from '../../../extension/build/notices';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { readdirSync, readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import type { Plugin } from 'vite';

// The third-party notices of what this bundle really holds (licenses/THIRD-PARTY-NPM.txt), as the extension's build
// makes them: the packages of every chunk and worker, with licences/licenses.lock.json and its texts as the cache. Only
// the extension's default production build keeps that cache up to date; this bundle reads it and leaves it as it is.
const thirdParty = notices(import.meta.dirname, { write: false });

// The licences that travel with the review module (compare.ts), as the extension's build emits them
// (extension/vite.config.ts, emitLicences): gpui-kit and gpui, imara-diff, the fonts compiled into the wasm.
const reviewLicences = resolve(import.meta.dirname, '../../review-wasm/licenses');
const editorLicences: Plugin = {
  name: 'tools-web:editor-licences',
  apply: 'build',
  generateBundle() {
    for (const name of readdirSync(reviewLicences).filter(file => file.endsWith('.txt')))
      this.emitFile({
        type: 'asset',
        fileName: `licenses/${name}`,
        source: readFileSync(resolve(reviewLicences, name), 'utf-8'),
      });
  },
};

// The licences of the code fonts (D94, codeFont.ts: their files are this bundle's): @workspace/dna's.
const dnaFonts = resolve(import.meta.dirname, '../../dna/fonts');
const fontLicences: Plugin = {
  name: 'tools-web:font-licences',
  apply: 'build',
  generateBundle() {
    const texts = [
      resolve(dnaFonts, 'OFL-IBMPlex.txt'),
      ...readdirSync(resolve(dnaFonts, 'code'))
        .filter(file => file.endsWith('.txt'))
        .map(file => resolve(dnaFonts, 'code', file)),
    ];
    for (const path of texts)
      this.emitFile({ type: 'asset', fileName: `licenses/${basename(path)}`, source: readFileSync(path, 'utf-8') });
  },
};

export default defineConfig({
  base: './',
  resolve: {
    alias: {
      'react-remove-scroll': resolve(import.meta.dirname, 'src/removeScroll.tsx'),
      // The extension's own modules the comparison takes as they are (its Compare page, its editor page's work).
      '@src': resolve(import.meta.dirname, '../../../extension/src'),
    },
    dedupe: ['react', 'react-dom'],
  },
  plugins: [tailwindcss(), react(), thirdParty.page, editorLicences, fontLicences],
  worker: { format: 'es', plugins: () => [thirdParty.worker()] },
  build: {
    outDir: process.env.DEVTAB_TOOL_WEB_OUT ?? 'dist',
    emptyOutDir: true,
    target: 'es2022',
    modulePreload: { polyfill: false },
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        live: resolve(import.meta.dirname, 'src/live.tsx'),
        compare: resolve(import.meta.dirname, 'src/compare/compare.ts'),
        scratches: resolve(import.meta.dirname, 'src/scratches/scratches.ts'),
        style: resolve(import.meta.dirname, 'src/live.css'),
        compareStyle: resolve(import.meta.dirname, 'src/compare/compare.css'),
        scratchesStyle: resolve(import.meta.dirname, 'src/scratches/scratches.css'),
      },
      preserveEntrySignatures: 'exports-only',
      output: {
        entryFileNames: '[name]-[hash].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
    manifest: true,
    reportCompressedSize: false,
  },
});
