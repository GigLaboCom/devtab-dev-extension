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
//
// `sourceDigest` is the sha256 over the module's sources — the files git sees under crates/terminal-*/ (build.sh
// among them), crates/Cargo.toml and crates/Cargo.lock: path and bytes of each, in path order. The same sources give
// the same digest whatever the commit; the release that holds the modules is named after it.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const PACKAGE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = resolve(PACKAGE, '../..');
export const MANIFEST = join(PACKAGE, 'manifest.json');
export const FILES = ['terminal_wasm_bg.wasm', 'terminal_wasm.js'];
/** The cores, the default first: the owner's decision (D79, «О ядрах»: «дефолт пока ghostty»). */
export const CORES = ['ghostty', 'alacritty'];

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

/** The module's sources as git sees them (tracked, or new and not ignored), relative to `root`, sorted. */
export const sourceFiles = (root = ROOT) => {
  const listed = execFileSync(
    'git',
    [
      'ls-files',
      '-z',
      '--cached',
      '--others',
      '--exclude-standard',
      '--',
      'crates/terminal-*',
      'crates/Cargo.toml',
      'crates/Cargo.lock',
    ],
    { cwd: root, encoding: 'utf8', env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null' } },
  );
  return [...new Set(listed.split('\0').filter(Boolean))].filter(file => existsSync(join(root, file))).sort();
};

export const sourceDigest = (root = ROOT) => {
  const hash = createHash('sha256');
  for (const file of sourceFiles(root)) {
    hash.update(file);
    hash.update('\0');
    hash.update(readFileSync(join(root, file)));
    hash.update('\0');
  }
  return hash.digest('hex');
};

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
    const files = {};
    for (const file of FILES) {
      const path = join(dir, file);
      if (!existsSync(path))
        throw new Error(`${path} is missing: build both cores (crates/terminal-wasm/build.sh ${core})`);
      const bytes = readFileSync(path);
      files[file] = file.endsWith('.wasm')
        ? { raw: bytes.length, gzip: gzipSync(bytes, { level: 9 }).length, sha256: sha256(bytes) }
        : { raw: bytes.length, sha256: sha256(bytes) };
    }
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

/** The manifest's text: two-space JSON, one entry a line — scripts/sync.sh reads it line by line, without a parser. */
export const manifestText = manifest => `${JSON.stringify(manifest, null, 2)}\n`;

/** Where two manifests disagree, gzip sizes aside: a line for each difference, empty when they agree. */
export const differences = (expected, actual, path = '') => {
  if (path.endsWith('/gzip')) return [];
  const isObject = value => value !== null && typeof value === 'object';
  if (!isObject(expected) || !isObject(actual)) {
    return expected === actual
      ? []
      : [`${path || '/'}: ${JSON.stringify(expected)} in git, ${JSON.stringify(actual)} built`];
  }
  const keys = [...new Set([...Object.keys(expected), ...Object.keys(actual)])];
  return keys.flatMap(key => differences(expected[key], actual[key], `${path}/${key}`));
};

/** The release's files for every core of the manifest, each checked against it; returns the release's name. */
export const stage = (dir, manifest, outDir = join(ROOT, 'crates/terminal-wasm/out')) => {
  const releases = new Set(Object.values(manifest.modules).map(module => module.release));
  if (releases.size !== 1) throw new Error(`the modules name ${releases.size} releases, not one`);
  const [release] = releases;
  mkdirSync(dir, { recursive: true });
  for (const [core, module] of Object.entries(manifest.modules)) {
    const sums = [];
    for (const file of FILES) {
      const bytes = readFileSync(join(outDir, core, file));
      if (sha256(bytes) !== module.files[file].sha256) throw new Error(`${core}/${file} differs from the manifest`);
      copyFileSync(join(outDir, core, file), join(dir, `${core}-${file}`));
      sums.push(`${module.files[file].sha256}  ${file}\n`);
    }
    writeFileSync(join(dir, `${core}-SHA256SUMS`), sums.join(''));
  }
  writeFileSync(join(dir, 'RELEASE'), `${release}\n`);
  return release;
};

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
  console.error(
    'usage: node manifest.mjs write [--out <file>] | compare <in git> <built> | stage <dir> [<manifest>] | digest',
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
