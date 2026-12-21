import { toolCatalogue } from './build/toolCatalogue';
import { toolWords } from './build/toolWords';
import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

// As in vite.config.ts (not imported from there: that file loads the crxjs plugin, which the tests do not need).
const CSP_ALIASES = { 'react-remove-scroll': resolve(__dirname, 'src/shared/csp/removeScroll.tsx') };

/**
 * The keys modules of the licence variants (src/licence/test.ts, mock.ts), which only those builds make from files in
 * .state/: in the tests, public keys made in memory for each run — no key on disk, none in the sources.
 */
const LICENCE_KEYS: Readonly<Record<string, string>> = {
  'virtual:licence-test-roots': `
    import { makeTestRoot } from '@extension/licence/testing';
    export default [(await makeTestRoot('root-test-vitest00')).publicKey];`,
  'virtual:licence-mock-roots': `
    import { makeTestRoot } from '@extension/licence/testing';
    export default [(await makeTestRoot('root-mock-vitest00')).publicKey];`,
  'virtual:licence-server': `
    import { makeTestRoot } from '@extension/licence/testing';
    export default {
      origin: 'http://127.0.0.1:4321/api',
      site: 'http://127.0.0.1:4321',
      payHosts: ['127.0.0.1:4321'],
      roots: [(await makeTestRoot('root-test-vitest01')).publicKey],
    };`,
};
const licenceKeysForTests = (): Plugin => ({
  name: 'extension:licence-keys-for-tests',
  resolveId: source => (source in LICENCE_KEYS ? `\0${source}` : null),
  load: id => (id.startsWith('\0') ? (LICENCE_KEYS[id.slice(1)] ?? null) : null),
});

/**
 * The product's links in the tests (the build makes them from its input, build/productLinks.ts): every one, on the
 * reserved `.example` names, so a page draws all its items; a test of a build without them passes its own.
 */
const TEST_PRODUCT_LINKS = {
  site: 'https://site.example',
  source: 'https://code.example/extension',
  sourceCompanion: 'https://code.example/companion',
  sourceSite: 'https://code.example/site',
  issues: 'https://code.example/extension/issues',
  release: 'https://code.example/extension/releases/v0.0.0-test',
  store: 'https://store.example/extension',
  storeEdge: 'https://edge-store.example/extension',
  uninstall: 'https://site.example/uninstalled/',
  installScript: 'https://site.example/install.sh',
};
const productLinksForTests = (): Plugin => ({
  name: 'extension:product-links-for-tests',
  resolveId: source => (source === 'virtual:product-links' ? '\0virtual:product-links' : null),
  load: id => (id === '\0virtual:product-links' ? `export default ${JSON.stringify(TEST_PRODUCT_LINKS)};` : null),
});

/**
 * The tests' first visit of a section (seam `OnboardingAutoShow`, src/onboarding): the checks' variant `onRequest`, as
 * every build the e2e makes — a page test renders Projects or Terminal over an empty storage and must not meet an
 * onboarding holding the focus. A test of a first visit gives its own through `OnboardingProvider`
 * (src/app/onboarding/context.ts). Only the root's own name, `@src/onboarding`, is redirected: the root's file read by
 * its path (src/onboarding/autoShow.test.ts) stays the root as written.
 */
const ONBOARDING_TESTS_ROOT = 'virtual:onboarding-tests-root';
const onboardingForTests = (): Plugin => ({
  name: 'extension:onboarding-for-tests',
  resolveId: source => (source === ONBOARDING_TESTS_ROOT ? `\0${ONBOARDING_TESTS_ROOT}` : null),
  load: id =>
    id === `\0${ONBOARDING_TESTS_ROOT}`
      ? `export { onRequest as autoShow } from ${JSON.stringify(resolve(__dirname, 'src/onboarding/onRequest.ts'))};`
      : null,
});

/**
 * Dedicated test config (as in the sibling extensions): it does NOT load `@crxjs/vite-plugin` (build-only), only the
 * path alias of `vite.config.ts`. jsdom: the page test mounts the shell over a fake `chrome`; the rest is DOM-free.
 */
export default defineConfig({
  esbuild: { jsx: 'automatic' },
  // The tool catalogue the pages import (build/toolCatalogue.ts), from the same definitions as the build.
  plugins: [
    toolCatalogue(resolve(__dirname, '..')),
    toolWords(resolve(__dirname, '..')),
    licenceKeysForTests(),
    productLinksForTests(),
    onboardingForTests(),
  ],
  resolve: {
    alias: [
      { find: /^@src\/onboarding$/, replacement: ONBOARDING_TESTS_ROOT },
      { find: '@src', replacement: resolve(__dirname, 'src') },
      ...Object.entries(CSP_ALIASES).map(([find, replacement]) => ({ find, replacement })),
    ],
    dedupe: ['react', 'react-dom'],
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    // What jsdom lacks and the pages use (Blob.text, scrollIntoView).
    setupFiles: ['src/test/setup.ts'],
    // Only against a hang: a page test waits by turns and the test's clock (src/test/settle.ts), and the time a loaded
    // machine takes to render is not what it checks.
    testTimeout: 60_000,
    // Process CSS read as text (`?raw`), so the style check in src/dna.test.ts lints the files and not '' (by default
    // vitest stubs CSS) — as in the second sibling extension. Only those: a plain CSS import (the shell's shell.css)
    // would be inserted into jsdom, whose parser does not take `@layer` with a nested `@media`.
    css: { include: [/\?raw$/] },
  },
});
