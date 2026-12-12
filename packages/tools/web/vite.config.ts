/**
 * The live tools' bundle (live.tsx, live.css), built by scripts/tool-web.mjs into a folder the product site takes as
 * it is (its script/tool-web-sync.ts): ES modules with hashed names, addressed relative to each other (`base: './'`),
 * so the folder may be served from any path. One entry, `live-<hash>.js` (React and `mount`); a chunk per tool and per
 * language of its words, loaded when a page mounts that tool; the tools' workers as module files of their own (never
 * `blob:`); the files a tool takes with `?url` (a preview's stylesheet, a notice) as files; one stylesheet,
 * `live-<hash>.css`, not linked from the code — the page links it; the third-party notices. No inline script or style
 * anywhere: a page's strict policy (`script-src 'self'`, no 'unsafe-inline') takes every file.
 */
import { notices } from '../../../extension/build/notices';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// The third-party notices of what this bundle really holds (licenses/THIRD-PARTY-NPM.txt), as the extension's build
// makes them: the packages of every chunk and worker, from licences/licenses.lock.json and its texts.
const thirdParty = notices(import.meta.dirname);

export default defineConfig({
  base: './',
  resolve: {
    alias: { 'react-remove-scroll': resolve(import.meta.dirname, 'src/removeScroll.tsx') },
    dedupe: ['react', 'react-dom'],
  },
  plugins: [tailwindcss(), react(), thirdParty.page],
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
        style: resolve(import.meta.dirname, 'src/live.css'),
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
