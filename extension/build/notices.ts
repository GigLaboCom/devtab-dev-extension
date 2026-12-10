import { NPM_NOTICES, readLock, renderNotices, RUST_NOTICES } from '../../scripts/licences/notices.mjs';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin, Rollup } from 'vite';

/**
 * The third-party notices of a build: licenses/THIRD-PARTY-NPM.txt, the npm packages the bundler really put into it, and
 * licenses/THIRD-PARTY-RUST.txt, the crates of the wasm modules — both made from licences/licenses.lock.json and its
 * texts (scripts/licences). The packages are read off the modules of every chunk, the workers' too, the files taken
 * with `?url`, and the stylesheets Tailwind read. A bundled package the lock does not have is listed without a text;
 * validate-build.sh (Check 14) fails on it and says to run `pnpm licences:collect`.
 */
export const notices = (root: string): { page: Plugin; worker: () => Plugin } => {
  /** The folder of a package under node_modules → «name version». */
  const known = new Map<string, string>();
  const bundled = new Set<string>();
  const version = (folder: string): string =>
    (JSON.parse(readFileSync(`${folder}/package.json`, 'utf-8')) as { version: string }).version;

  const add = (id: string): void => {
    // Vite's own lines in the chunks (its preload helper) have no file.
    if (id.startsWith('\0vite/')) bundled.add(`vite ${version(resolve(root, 'node_modules/vite'))}`);
    const [, folder, name] = /^\0?(.*\/node_modules\/((?:@[^/]+\/)?[^/]+))\//.exec(id.replaceAll('\\', '/')) ?? [];
    if (folder === undefined) return;
    let key = known.get(folder);
    if (key === undefined) {
      key = `${name} ${version(resolve(root, folder))}`;
      known.set(folder, key);
    }
    bundled.add(key);
  };
  const look = (bundle: Rollup.OutputBundle, watched: readonly string[]): void => {
    for (const file of Object.values(bundle))
      (file.type === 'chunk' ? Object.keys(file.modules) : file.originalFileNames).forEach(add);
    // Tailwind reads the stylesheets it inlines without making them modules; it only has them watched.
    watched.filter(id => id.endsWith('.css')).forEach(add);
  };

  return {
    page: {
      name: 'extension:notices',
      apply: 'build',
      generateBundle(_options, bundle) {
        look(bundle, this.getWatchFiles());
        const lock = readLock();
        const missing = [...bundled].filter(key => lock.npm.packages[key] === undefined);
        if (missing.length > 0)
          this.warn(`no licence text of ${missing.join(', ')} — after this build: pnpm licences:collect`);
        // What our own sources hold of others' (licences/vendored.json) is in every build.
        const vendored = Object.entries(lock.npm.packages)
          .filter(([, { integrity }]) => integrity.startsWith('vendored '))
          .map(([key]) => key);
        const files = {
          [NPM_NOTICES]: renderNotices('npm', lock, [...bundled, ...vendored]),
          [RUST_NOTICES]: renderNotices('rust', lock),
        };
        for (const [name, source] of Object.entries(files))
          this.emitFile({ type: 'asset', fileName: `licenses/${name}`, source });
      },
    },
    worker: () => ({
      name: 'extension:worker-notices',
      apply: 'build',
      generateBundle(_options, bundle) {
        look(bundle, this.getWatchFiles());
      },
    }),
  };
};
