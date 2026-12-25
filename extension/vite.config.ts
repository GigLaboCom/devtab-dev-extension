import { firefoxLinks, firefoxModulesPlugin, firefoxWordsPlugin, toFirefoxManifest } from './build/firefox';
import { grammarFiles } from './build/highlighter';
import { licenceOrigin } from './build/licenceOrigin';
import { isLicenceServer, licenceServer } from './build/licenceServers';
import { notices } from './build/notices';
import { productLinks } from './build/productLinks';
import { projectMarkIcons } from './build/projectMarkIcons';
import { toolCatalogue } from './build/toolCatalogue';
import { toolWords } from './build/toolWords';
import { OUTSIDE_PARTS, parseVariants, ROOT_LINE, withDevelopmentVariants, writtenChoice } from './build/variants';
import manifest from './manifest.config';
import pkg from './package.json';
import product from './product.json';
import { toolbarButton } from './src/toolbar';
import { pagesOf } from './src/toolbar/button';
import { crx } from '@crxjs/vite-plugin';
import { IS_DEV, IS_FIREFOX, IS_PROD } from '@extension/env';
import { watchPublicPlugin, watchRebuildPlugin } from '@extension/hmr';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import type { JsonObject } from './build/firefox';
import type { ManifestV3Export } from '@crxjs/vite-plugin';
import type { PublicKeyEntry } from '@extension/licence';
import type { Plugin } from 'vite';

const SRC = resolve(__dirname, 'src');

// Build output lives at the WORKSPACE root (../dist), as in both sibling extensions — `chrome://extensions` keeps
// loading <repo>/dist. The Firefox build has its own folder. DEVTAB_OUT_DIR puts a build of another variant elsewhere
// (see variantOverride).
const outDir = process.env.DEVTAB_OUT_DIR
  ? resolve(process.env.DEVTAB_OUT_DIR)
  : resolve(__dirname, IS_FIREFOX ? '../dist-firefox' : '../dist');
const publicDir = resolve(__dirname, 'public');

/** The Firefox build with the companion (build/firefox.ts), for the work on the companion's side; off by default. */
const FIREFOX_COMPANION = process.env.DEVTAB_FIREFOX_COMPANION === 'true';

/**
 * Dev watch-mode fix (from the sibling extensions): crxjs emits manifest-declared entries inside the transform of its
 * virtual manifest module (`/@crx/manifest`). Rollup's watcher reuses its module cache, so on incremental rebuilds
 * that transform is skipped and the manifest pass can lose its entries. Forcing this one module to re-transform keeps
 * every rebuild complete.
 */
const crxWatchRebuildFix = (): Plugin => ({
  name: 'extension:crx-watch-rebuild-fix',
  apply: 'build',
  shouldTransformCachedModule({ id }) {
    return id.includes('@crx/manifest') ? true : null;
  },
});

/**
 * A build of other variants of composition roots without editing the roots — what the e2e does to check the free
 * edition next to the default build (scripts/e2e-tools/saved-settings.mjs): `DEVTAB_VARIANT=<part>:<variant>[,…]`
 * (`edition:fixedFree`) reads src/<part>/index.ts with its first `export { … as <name> } from './…';` line naming that
 * variant instead — the same one-line change a person would make. Several pairs, comma-separated, switch several roots
 * (each part at most once); a pair that is not two words of letters is an error (build/variants.ts reads them; the
 * manifest reads the licence pair the same way, build/licenceOrigin.ts). A part chosen outside the sources
 * (`terminalCore`, build/variants.ts OUTSIDE_PARTS) switches no root. Unset (every normal build): the roots as written.
 * A development build (IS_DEV) adds the variants of its own tools to it (build/variants.ts, DEVELOPMENT_VARIANTS).
 */
const variantOverride = (spec: string | undefined): Plugin | false => {
  const variants = [...parseVariants(spec, SRC)].filter(([part]) => !OUTSIDE_PARTS.has(part));
  if (variants.length === 0) return false;
  const roots = new Map(variants.map(([part, variant]) => [resolve(SRC, part, 'index.ts'), variant]));
  return {
    name: 'extension:variant-override',
    enforce: 'pre',
    load(id) {
      const variant = roots.get(id);
      if (!variant) return null;
      const source = readFileSync(id, 'utf-8');
      if (!ROOT_LINE.test(source)) throw new Error(`${id}: no "export { … as … } from './…';" line to switch`);
      return source.replace(
        ROOT_LINE,
        (_all, _was: string, name: string) => `export { ${variant} as ${name} } from './${variant}';`,
      );
    },
  };
};

/** What a licence variant's keys module holds: public keys only, whatever else the file carries. */
const publicEntry = (value: unknown, prefix: string): PublicKeyEntry | undefined => {
  const entry = value as { kid?: unknown; jwk?: { kty?: unknown; crv?: unknown; x?: unknown; y?: unknown } } | null;
  const { kid, jwk } = entry ?? {};
  if (typeof kid !== 'string' || !kid.startsWith(prefix) || !jwk || jwk.kty !== 'EC' || jwk.crv !== 'P-256')
    return undefined;
  if (typeof jwk.x !== 'string' || typeof jwk.y !== 'string') return undefined;
  return { kid, jwk: { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y } };
};

/**
 * A module only one licence configuration has (`licence:<variant>` in DEVTAB_VARIANT): `id` is `export default` of the
 * public keys in `file` (under .state/, never committed), checked and stripped to their public fields. Without the
 * pair the module does not resolve at all; with it and no file, the build stops and says what makes the file.
 */
const licenceKeysModule = (
  spec: string | undefined,
  options: {
    readonly variant: string;
    readonly id: string;
    readonly file: string;
    readonly hint: string;
    readonly read: (value: unknown) => unknown;
  },
): Plugin | false => {
  if (parseVariants(spec, SRC).get('licence') !== options.variant) return false;
  const resolved = `\0${options.id}`;
  const keys = (): unknown => {
    if (!existsSync(options.file)) throw new Error(`${options.id}: ${options.file} is missing — ${options.hint}`);
    const read = options.read(JSON.parse(readFileSync(options.file, 'utf-8')));
    if (read === undefined)
      throw new Error(`${options.id}: ${options.file} holds no public key of this variant — ${options.hint}`);
    return read;
  };
  return {
    name: `extension:${options.id.replace('virtual:', '')}`,
    buildStart() {
      keys();
      this.addWatchFile(options.file);
    },
    resolveId: source => (source === options.id ? resolved : null),
    load: id => (id === resolved ? `export default ${JSON.stringify(keys())};` : null),
  };
};

/**
 * A build against a real licence server (DEVTAB_VARIANT=…,licence:local; later licence:staging): `virtual:licence-server`
 * is its values — origin, site, pay hosts and the root public keys that sign the API's key list (build/licenceServers.ts).
 * Without such a pair the module does not resolve; with it and no roots file, the build stops with the entry's hint.
 */
const licenceServerModule = (spec: string | undefined): Plugin | false => {
  const id = parseVariants(spec, SRC).get('licence');
  if (id === undefined || !isLicenceServer(id)) return false;
  const name = 'virtual:licence-server';
  const resolved = `\0${name}`;
  return {
    name: 'extension:licence-server',
    buildStart() {
      this.addWatchFile(licenceServer(id).rootsFile);
    },
    resolveId: source => (source === name ? resolved : null),
    load: loaded => {
      if (loaded !== resolved) return null;
      const { origin, site, payHosts, roots } = licenceServer(id);
      return `export default ${JSON.stringify({ origin, site, payHosts, roots })};`;
    },
  };
};

/** A list of root public keys (an array, or `{ keys: [...] }`), each with `prefix`; `undefined` if any is not one. */
const rootEntries = (value: unknown, prefix: string): PublicKeyEntry[] | undefined => {
  const list = Array.isArray(value) ? value : (value as { keys?: unknown } | null)?.keys;
  const entries = Array.isArray(list) ? list.map(entry => publicEntry(entry, prefix)) : [];
  return entries.length > 0 && entries.length <= 2 && entries.every(Boolean)
    ? (entries as PublicKeyEntry[])
    : undefined;
};

/**
 * The e2e build's test root (DEVTAB_VARIANT=…,licence:test, src/licence/test.ts; D85): `virtual:licence-test-roots` is
 * the root public key scripts/licence-test-key.mjs made in .state/licence-test/roots.json (`kid` root-test-…). The
 * test signs the key list naming its token key with the root's private half, in Node.
 */
const licenceTestRoots = (spec: string | undefined): Plugin | false =>
  licenceKeysModule(spec, {
    variant: 'test',
    id: 'virtual:licence-test-roots',
    file: resolve(__dirname, '../.state/licence-test/roots.json'),
    hint: 'run `node scripts/licence-test-key.mjs` first',
    read: value => rootEntries(value, 'root-test-'),
  });

/**
 * Development against the mock licence server (DEVTAB_VARIANT=edition:licensed,licence:mock, src/licence/mock.ts):
 * `virtual:licence-mock-roots` is the root public key `pnpm mock:backend` generated in .state/mock-backend/roots.json
 * (`kid` root-mock-…); the mock serves its two token keys at `GET /v1/keys`, signed by that root.
 */
const licenceMockRoots = (spec: string | undefined): Plugin | false =>
  licenceKeysModule(spec, {
    variant: 'mock',
    id: 'virtual:licence-mock-roots',
    file: resolve(__dirname, '../.state/mock-backend/roots.json'),
    hint: 'start `pnpm mock:backend` once: it generates its keys there',
    read: value => rootEntries(value, 'root-mock-'),
  });

/**
 * The product's links (build/productLinks.ts): `virtual:product-links` is this build's links — those `.env` or the
 * shell gives, checked; an empty key is no link. src/shared/productLinks.ts reads it for every page.
 */
const productLinksModule = (): Plugin => {
  const name = 'virtual:product-links';
  const resolved = `\0${name}`;
  const given = productLinks(process.env, pkg.version);
  const links = IS_FIREFOX ? firefoxLinks(given, process.env, FIREFOX_COMPANION) : given;
  return {
    name: 'extension:product-links',
    resolveId: source => (source === name ? resolved : null),
    load: id => (id === resolved ? `export default ${JSON.stringify(links)};` : null),
  };
};

/** `%PRODUCT_NAME%` in the pages' <title> → the product's name from product.json (the one place it lives). */
const productName = (): Plugin => ({
  name: 'extension:product-name',
  transformIndexHtml: html => html.replaceAll('%PRODUCT_NAME%', product.name),
});

/**
 * Licences that travel with what ships: from packages/review-wasm/licenses, gpui-kit and gpui (Apache-2.0; also covers
 * the gpui-kit theme files of @extension/theme), imara-diff (Apache-2.0, the module's line diff) and the fonts compiled
 * into the wasm (SIL OFL 1.1); from @workspace/dna, the OFL of the IBM Plex files the pages load and the licences of the
 * code fonts (D94: fonts/code/, Fira Code, Source Code Pro, Cascadia Code, Hack); and from a tool's
 * package, the licences of the libraries it bundles (`packages/tools/<layer>/<id>/licenses/*.txt`).
 */
const textsIn = (dir: string): string[] =>
  readdirSync(dir)
    .filter(name => name.endsWith('.txt'))
    .map(name => resolve(dir, name));
const toolLicenceDirs = (): string[] =>
  ['logic', 'ui'].flatMap(layer => {
    const root = resolve(__dirname, '../packages/tools', layer);
    return readdirSync(root)
      .map(id => resolve(root, id, 'licenses'))
      .filter(dir => existsSync(dir));
  });
/**
 * The terminal module's licences: what every terminal module embeds that the editor's does not
 * (packages/terminal-wasm/licenses/*.txt) and what its core embeds (licenses/<core>/), for the core of the module the
 * build ships — the one packages/terminal-wasm/pkg/SOURCE names.
 */
const terminalLicences = (): string[] => {
  const root = resolve(__dirname, '../packages/terminal-wasm');
  const source = resolve(root, 'pkg/SOURCE');
  const core = existsSync(source) ? /^core (\S+)$/m.exec(readFileSync(source, 'utf-8'))?.[1] : undefined;
  return [...textsIn(resolve(root, 'licenses')), ...(core ? textsIn(resolve(root, 'licenses', core)) : [])];
};
const emitLicences = (): Plugin => {
  const sources = [
    ...textsIn(resolve(__dirname, '../packages/review-wasm/licenses')),
    ...terminalLicences(),
    resolve(__dirname, '../packages/dna/fonts/OFL-IBMPlex.txt'),
    ...textsIn(resolve(__dirname, '../packages/dna/fonts/code')),
    ...toolLicenceDirs().flatMap(textsIn),
  ];
  return {
    name: 'extension:emit-licences',
    generateBundle() {
      for (const path of sources) {
        this.emitFile({
          type: 'asset',
          fileName: `licenses/${basename(path)}`,
          source: readFileSync(path, 'utf-8'),
        });
      }
    },
  };
};

/**
 * Radix locks the page scroll under an open Select list or modal menu with react-remove-scroll, which inserts a
 * <style> element; the CSP (`style-src 'self'`) refuses it with a console error. The CSP stays; the lock goes
 * (src/shared/csp/removeScroll.tsx). vitest.config.ts repeats it.
 */
const CSP_ALIASES = {
  'react-remove-scroll': resolve(__dirname, 'src/shared/csp/removeScroll.tsx'),
};

/** Which edition source the build follows (src/edition/index.ts, or DEVTAB_VARIANT=edition:<variant>): the toolbar
 * menu shows «Pro» only in a `licensed` build without loading the edition (src/popup/items.ts). */
const EDITION_SOURCE =
  parseVariants(process.env.DEVTAB_VARIANT, SRC).get('edition') ?? writtenChoice(resolve(SRC, 'edition/index.ts'));

// The default production build keeps licences/ up to date; another variant's, a development or a Firefox build only
// reads it.
const thirdParty = notices(__dirname, { write: IS_PROD && !process.env.DEVTAB_VARIANT && !IS_FIREFOX });

/**
 * The Firefox build (CLI_CEB_FIREFOX=true, `pnpm build:firefox`): the same sources with the manifest, a few modules and
 * the words that name Chrome changed at build time (build/firefox.ts).
 */
const browserPlugins = IS_FIREFOX
  ? [
      firefoxModulesPlugin(SRC, FIREFOX_COMPANION),
      firefoxWordsPlugin(resolve(__dirname, '..'), FIREFOX_COMPANION),
      crx({
        manifest: toFirefoxManifest(manifest as unknown as JsonObject, {
          companion: FIREFOX_COMPANION,
          licenceOrigin: licenceOrigin(),
        }) as unknown as ManifestV3Export,
        browser: 'firefox',
      }),
    ]
  : [crx({ manifest })];

export default defineConfig({
  define: {
    'import.meta.env.DEVTAB_EDITION_SOURCE': JSON.stringify(EDITION_SOURCE),
  },
  resolve: {
    alias: {
      '@src': resolve(__dirname, 'src'),
      ...CSP_ALIASES,
    },
    // The UI kit and the tools' packages bring React as a peer: one copy on the page, whichever package asks.
    dedupe: ['react', 'react-dom'],
  },
  publicDir,
  plugins: [
    variantOverride(withDevelopmentVariants(process.env.DEVTAB_VARIANT, IS_DEV)),
    // The licence variants' keys: modules that exist only in `licence:test` (e2e) and `licence:mock` (development).
    licenceTestRoots(process.env.DEVTAB_VARIANT),
    licenceMockRoots(process.env.DEVTAB_VARIANT),
    // A real server's values (licence:local, build/licenceServers.ts).
    licenceServerModule(process.env.DEVTAB_VARIANT),
    // The product's links, an input of the build (build/productLinks.ts).
    productLinksModule(),
    // Tailwind v4 over @workspace/dna (src/app/app.css): a plain CSS file in dist/, no runtime and no inline style.
    tailwindcss(),
    react(),
    // The tools as data for the start page, the palette and the sidebar (build/toolCatalogue.ts): `virtual:tool-catalogue`.
    toolCatalogue(resolve(__dirname, '..')),
    // The words of the tools' definitions in every language, from their catalogues (build/toolWords.ts, D55).
    toolWords(resolve(__dirname, '..')),
    ...browserPlugins,
    productName(),
    emitLicences(),
    // The icons of the projects' marks, a file for every colour and letter (build/projectMarkIcons.ts).
    projectMarkIcons(),
    // The notices of every npm package and Rust crate that ships (build/notices.ts).
    thirdParty.page,
    // The mixed tree-sitter highlighter (DEVTAB_VARIANT=highlighter:treeSitter): its grammar files and their licences
    // (build/highlighter.ts). The default build has none.
    grammarFiles(SRC, resolve(__dirname, '../packages/review-wasm/pkg-tree-sitter'), process.env.DEVTAB_VARIANT),
    IS_DEV && crxWatchRebuildFix(),
    // From the reference boilerplate: `public/` (icons, theme-boot.js) is watched too, so editing it rebuilds.
    IS_DEV && watchPublicPlugin(publicDir),
    // Dev-only auto-reload (@extension/hmr): `reload` = chrome.runtime.reload() after every rebuild, which also
    // reloads the open main page. In the service worker AND the main page: Chrome stops an idle service worker, and
    // its socket with it. The editor page needs none — it lives inside the main page.
    IS_DEV &&
      watchRebuildPlugin({
        id: 'extension-hmr',
        rules: [
          { match: /src\/background\/index\.ts$/, inject: 'reload' },
          { match: /src\/app\/index\.html$/, inject: 'reload' },
        ],
      }),
  ],
  worker: { plugins: () => [thirdParty.worker()] },
  build: {
    outDir,
    emptyOutDir: true,
    // The main page (a tab: the New Tab page and the options), the editor page (its iframe) and the terminal page (the
    // Terminal section's iframe), plus the pages the chosen toolbar button needs (src/toolbar/index.ts): the menu's
    // popup page, or none — then nothing of it is built.
    rollupOptions: {
      input: {
        app: resolve(__dirname, 'src/app/index.html'),
        viewer: resolve(__dirname, 'src/viewer/index.html'),
        terminal: resolve(__dirname, 'src/terminal/index.html'),
        ...Object.fromEntries(
          Object.entries(pagesOf(toolbarButton)).map(([name, page]) => [name, resolve(__dirname, page)]),
        ),
      },
      output: {
        // The font settings' model, seam and root (src/shared/fonts, D94) are one small chunk shared by the main page,
        // the shell, the editor's and the terminal's pages and the code font's loader. Named `fonts`, not after its last
        // module (`behaviors.ts`): a `behaviors-` chunk is a part's composition root, which the start page never loads
        // (scripts/e2e-start.mjs, e2e-start-assembly.mjs); this one it loads after its first paint (app/fontsFollow.ts).
        manualChunks: (id: string) =>
          id.startsWith(`${resolve(__dirname, 'src/shared/fonts')}/`) ? 'fonts' : undefined,
      },
    },
    // The editor module is ~20 MB of wasm, the terminal module ~10 MB: files of their own (`?url`), never inlined.
    assetsInlineLimit: 0,
    // Dev is a real `vite build --watch` (as in the sibling extensions), not the Vite dev server: watch mode emits
    // real files into dist/, so the loaded unpacked extension behaves like prod.
    watch: IS_DEV ? { chokidar: { awaitWriteFinish: true } } : null,
    sourcemap: IS_DEV,
    minify: IS_PROD,
    // Gzip-sizing 20 MB of wasm on every build is slow and says nothing new.
    reportCompressedSize: false,
  },
});
