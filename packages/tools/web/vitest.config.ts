import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

// The host, the mount and the scoping: jsdom with what it lacks (@workspace/ui/testing), React once, the CSP shim of
// the build (vite.config.ts) so the Select's list opens as it does on the site.
export default defineConfig({
  esbuild: { jsx: 'automatic' },
  resolve: {
    alias: {
      'react-remove-scroll': resolve(import.meta.dirname, 'src/removeScroll.tsx'),
      '@src': resolve(import.meta.dirname, '../../../extension/src'),
    },
    dedupe: ['react', 'react-dom'],
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['@workspace/ui/testing'],
  },
});
