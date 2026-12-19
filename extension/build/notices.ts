import { collectNotices } from '../../scripts/licences/collector.mjs';
import { NPM_NOTICES, renderNotices, RUST_NOTICES } from '../../scripts/licences/notices.mjs';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin, Rollup } from 'vite';

/**
 * The third-party notices of a build: licenses/THIRD-PARTY-NPM.txt, the npm packages the bundler really put into it, and
 * licenses/THIRD-PARTY-RUST.txt, the crates of the wasm modules — collected by the build itself (scripts/licences/
 * collector.mjs, with licences/licenses.lock.json and its texts as the cache). The packages are read off the modules of
 * every chunk, the workers' too, the files taken with `?url`, and the stylesheets Tailwind read. Only the policy fails
 * the build: a package under a licence outside the allowed list, one without a licence text or an exception (named
 * with its licence), or crates that must be read when cargo cannot list them (it says what is missing).
 *
 * `write`: the build keeps the lock up to date in licences/ (the default production build; another variant's or a
 * development build collects the same way and leaves licences/ as it is).
 */
export const notices = (root: string, { write }: { write: boolean }): { page: Plugin; worker: () => Plugin } => {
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
        // What our own sources hold of others' (licences/vendored.json) is in every build: the collector adds it.
        const { lock, textOf, problems, warnings, notes, wrote } = collectNotices({ npm: [...bundled], write });
        for (const line of notes) this.info(`licences: ${line}`);
        for (const line of warnings) this.warn(`licences: ${line}`);
        if (problems.length > 0)
          this.error(`licences: ${problems.length} problem(s)\n${problems.map(line => `  ✗ ${line}`).join('\n')}`);
        if (wrote) this.info('licences: wrote licences/licenses.lock.json and its texts — commit them with the change');
        const files = {
          [NPM_NOTICES]: renderNotices('npm', lock, undefined, textOf),
          [RUST_NOTICES]: renderNotices('rust', lock, undefined, textOf),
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
