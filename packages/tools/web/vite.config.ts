/**
 * The live tools' bundle (live.tsx, live.css), built by scripts/tool-web.mjs into a folder the product site takes as
 * it is (its script/tool-web-sync.ts): ES modules with hashed names, addressed relative to each other (`base: './'`),
 * so the folder may be served from any path. One entry, `live-<hash>.js` (React and `mount`); a chunk per tool and per
 * language of its words, loaded when a page mounts that tool; the JSON tool's print worker as a module file of its own
 * (never `blob:`); one stylesheet, `live-<hash>.css`, not linked from the code — the page links it. No inline script
 * or style anywhere: a page's strict policy (`script-src 'self'`, no 'unsafe-inline') takes every file.
 */
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  base: './',
  resolve: {
    alias: { 'react-remove-scroll': resolve(import.meta.dirname, 'src/removeScroll.tsx') },
    dedupe: ['react', 'react-dom'],
  },
  plugins: [tailwindcss(), react()],
  worker: { format: 'es' },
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
