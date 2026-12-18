#!/usr/bin/env node
// The manifest of the ready terminal modules (packages/terminal-wasm/manifest.json, format 1): one module per core,
// built by crates/terminal-wasm/build.sh into crates/terminal-wasm/out/<core>/. The sums the manifest in git holds are
// the output of the CI job .github/workflows/terminal-wasm.yml on Linux: that output is the reference, and the
// extension's build installs a module only when its files have these sums (scripts/sync.sh). Node's standard library
// only.
//
//   node scripts/manifest.mjs write [--out <file>]       the manifest of the modules in crates/terminal-wasm/out/
//                                                       (both cores built), into manifest.json or <file>
//   node scripts/manifest.mjs compare <in git> <built>   exit 1 and the differences when the two disagree on anything
//                                                       but the gzip sizes (they depend on the zlib that measured them)
//   node scripts/manifest.mjs stage <dir> [<manifest>]   the release's files into <dir>: <core>-terminal_wasm_bg.wasm,
//                                                       <core>-terminal_wasm.js, <core>-SHA256SUMS for every core,
//                                                       checked against the manifest, and RELEASE (the release's name)
//   node scripts/manifest.mjs digest                     the sources' digest
//   node scripts/manifest.mjs check [<manifest>]         exit 1 unless every core of manifest.json (or <manifest>) is
//                                                       of the sources in the tree
//
// `sourceDigest` is the sha256 over the module's sources — the files git sees under crates/terminal-*/ (build.sh
// among them), crates/Cargo.toml and crates/Cargo.lock: path and bytes of each, in path order. The same sources give
// the same digest whatever the commit; the release that holds the modules is named after it.
import {
  describeFiles,
  differences,
  digestOf,
  gitFiles,
  manifestText,
  stageRelease,
} from '../../../scripts/ready-module.mjs';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export { differences, manifestText };

const PACKAGE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = resolve(PACKAGE, '../..');
export const MANIFEST = join(PACKAGE, 'manifest.json');
export const FILES = ['terminal_wasm_bg.wasm', 'terminal_wasm.js'];
/** The cores, the default first: the owner's decision (D79, «О ядрах»: «дефолт пока ghostty»). */
export const CORES = ['ghostty', 'alacritty'];

/** The module's sources as git sees them (tracked, or new and not ignored), relative to `root`, sorted. */
export const sourceFiles = (root = ROOT) =>
  gitFiles(root, ['crates/terminal-*', 'crates/Cargo.toml', 'crates/Cargo.lock']);

export const sourceDigest = (root = ROOT) =>
  digestOf(sourceFiles(root).map(file => [file, readFileSync(join(root, file))]));

/** The core's revision: the crate and its commit (crates/Cargo.toml); for Ghostty also the source's tag and commit. */
export const coreRevision = (core, root = ROOT) => {
  const toml = readFileSync(join(root, 'crates/Cargo.toml'), 'utf8');
  const rev = crate => {
    const found = new RegExp(`^${crate} = \\{[^}]*rev = "([0-9a-f]{40})"`, 'm').exec(toml)?.[1];
    if (!found) throw new Error(`crates/Cargo.toml pins no revision of ${crate}`);
    return found;
  };
  if (core === 'alacritty') return { crate: 'alacritty_terminal', rev: rev('alacritty_terminal') };
  const env = readFileSync(join(root, 'crates/terminal-core/ghostty-env.sh'), 'utf8');
  const field = name => {
    const found = new RegExp(`^${name}="([^"]+)"$`, 'm').exec(env)?.[1];
    if (!found) throw new Error(`crates/terminal-core/ghostty-env.sh sets no ${name}`);
    return found;
  };
  return {
    crate: 'libghostty-vt-sys',
    rev: rev('libghostty-vt-sys'),
    ghosttySource: field('ghostty_tag'),
    ghosttyCommit: field('ghostty_commit'),
  };
};

/** The tools build.sh recorded in the module's BUILD file (`<tool> <version>` lines; `core` and `seconds` aside). */
const tools = (dir, core) => {
  const build = join(dir, 'BUILD');
  if (!existsSync(build))
    throw new Error(`${relative(ROOT, build)} is missing: build the module with crates/terminal-wasm/build.sh ${core}`);
  const lines = readFileSync(build, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map(line => line.split(' '));
  const named = lines.find(([tool]) => tool === 'core')?.[1];
  if (named !== core) throw new Error(`${relative(ROOT, build)} names core ${named}, not ${core}`);
  return Object.fromEntries(lines.filter(([tool]) => tool !== 'core' && tool !== 'seconds'));
};

/** The manifest of the modules in `outDir/<core>/` for the sources under `root`. */
export const buildManifest = ({ root = ROOT, outDir = join(ROOT, 'crates/terminal-wasm/out') } = {}) => {
  const digest = sourceDigest(root);
  const modules = {};
  for (const core of CORES) {
    const dir = join(outDir, core);
    const files = describeFiles(dir, FILES, `build both cores (crates/terminal-wasm/build.sh ${core})`);
    modules[core] = {
      core,
      coreRevision: coreRevision(core, root),
      sourceDigest: digest,
      tools: tools(dir, core),
      release: `terminal-wasm-${digest.slice(0, 12)}`,
      files,
    };
  }
  return { format: 1, default: CORES[0], modules };
};

/** The cores of `manifest` whose modules are of other sources than `digest`, one line each; none when it fits. */
export const staleCores = (manifest, digest) => {
  const cores = Object.entries(manifest?.modules ?? {});
  if (cores.length === 0) return ['the manifest describes no module'];
  return cores
    .filter(([, module]) => module.sourceDigest !== digest)
    .map(
      ([core]) =>
        `${core}: the manifest's module is of the sources ${manifest.modules[core].sourceDigest?.slice(0, 12)}, the tree's are ${digest.slice(0, 12)}`,
    );
};

/** The release's files for every core of the manifest, each checked against it; returns the release's name. */
export const stage = (dir, manifest, outDir = join(ROOT, 'crates/terminal-wasm/out')) =>
  stageRelease(dir, manifest, core => join(outDir, core));

const main = argv => {
  const [command, ...rest] = argv;
  if (command === 'write') {
    const out = rest[0] === '--out' && rest[1] ? resolve(rest[1]) : MANIFEST;
    writeFileSync(out, manifestText(buildManifest()));
    console.log(`[terminal-wasm] ${relative(process.cwd(), out) || out}: ${CORES.join(', ')}`);
    return 0;
  }
  if (command === 'compare' && rest.length === 2) {
    const [expected, actual] = rest.map(file => JSON.parse(readFileSync(file, 'utf8')));
    const found = differences(expected, actual);
    if (found.length === 0) {
      console.log(`[terminal-wasm] the built modules are the ones ${rest[0]} describes`);
      return 0;
    }
    console.error(`[terminal-wasm] the built modules differ from ${rest[0]}:`);
    for (const line of found) console.error(`  ${line}`);
    return 1;
  }
  if (command === 'stage' && rest.length >= 1) {
    const manifest = JSON.parse(readFileSync(rest[1] ?? MANIFEST, 'utf8'));
    console.log(`[terminal-wasm] release ${stage(resolve(rest[0]), manifest)} in ${rest[0]}`);
    return 0;
  }
  if (command === 'digest') {
    console.log(sourceDigest());
    return 0;
  }
  if (command === 'check' && rest.length <= 1) {
    const file = rest[0] ?? MANIFEST;
    const stale = staleCores(JSON.parse(readFileSync(file, 'utf8')), sourceDigest());
    for (const line of stale) console.error(`[terminal-wasm] ${line}`);
    if (stale.length === 0) console.log(`[terminal-wasm] ${relative(process.cwd(), file) || file} is of these sources`);
    return stale.length > 0 ? 1 : 0;
  }
  console.error(
    'usage: node manifest.mjs write [--out <file>] | compare <in git> <built> | stage <dir> [<manifest>] | digest | check [<manifest>]',
  );
  return 2;
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(`[terminal-wasm] ${error.message}`);
    process.exitCode = 1;
  }
}
