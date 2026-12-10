#!/usr/bin/env node
// The manifest of the ready editor module (packages/review-wasm/manifest.json, format 1): the module of the default
// highlighter, `syntect`, built by crates/review-wasm/build.sh into crates/review-wasm/pkg/. The sums in git are the
// output of the CI job .github/workflows/editor-wasm.yml on Linux: the extension's build installs a module only when
// its files have them (scripts/sync.sh). The mixed tree-sitter module has no manifest: it is built by hand and not
// shipped. Node's standard library and git only — no cargo.
//
//   node scripts/manifest.mjs write [--out <file>]       the manifest of the module built, into manifest.json or <file>
//   node scripts/manifest.mjs compare <in git> <built>   exit 1 and the differences (gzip sizes aside)
//   node scripts/manifest.mjs stage <dir>                the release's files into <dir>, checked against the manifest
//   node scripts/manifest.mjs digest                     the sources' digest
//   node scripts/manifest.mjs check                      exit 1 unless the manifest is of the sources in the tree
//   node scripts/manifest.mjs shipped <wasm>             Check 13 of scripts/validate-build.sh: exit 1 unless <wasm> is
//                                                       the manifest's module, of the sources in the tree; exit 3 when
//                                                       it is a local build and REVIEW_WASM_LOCAL=1 allows it
//   node scripts/manifest.mjs sums | release             the module's SHA256SUMS text | its release's name
//
// `sourceDigest` is the sha256 over everything that decides the module's bytes, and only that (`sources` below).
import {
  describeFiles,
  differences,
  digestOf,
  gitFiles,
  manifestText,
  sha256,
  stageRelease,
  sumsText,
} from '../../../scripts/ready-module.mjs';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKAGE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = resolve(PACKAGE, '../..');
export const MANIFEST = join(PACKAGE, 'manifest.json');
export const FILES = ['review_wasm_bg.wasm', 'review_wasm.js'];
const HIGHLIGHTER = 'syntect';
const BUILT = join(ROOT, 'crates/review-wasm/pkg');

/**
 * The files whose bytes enter the digest as they are: the module's two crates, the toolchain, cargo's settings, what
 * makes gpui-kit's checkout, and the build script with the one file of the terminal's it uses. Left out: the crates'
 * examples and test fixtures, the grammars (the tree-sitter module's) and the fonts' licence text.
 */
const PATHS = [
  'crates/review-wasm',
  'crates/review-view',
  'crates/rust-toolchain.toml',
  'crates/.cargo/config.toml',
  'crates/terminal-wasm/rustc-host.sh',
  'vendor/gpui-kit/prepare.sh',
  'vendor/gpui-kit/lib.sh',
  'vendor/gpui-kit/patches/manifest',
  'vendor/gpui-kit/patches/*.patch',
  ':(exclude)crates/review-view/examples',
  ':(exclude)crates/review-view/fixtures',
  ':(exclude)crates/review-wasm/grammars',
  ':(exclude)crates/review-wasm/grammars.json',
  ':(exclude)crates/review-wasm/fonts/OFL.txt',
];

/**
 * The part of crates/Cargo.lock the editor is built from: every package review-wasm reaches, its dependencies spelled
 * out in full (the lock names a version only where two exist, so a terminal's crate could change the spelling). It
 * reaches more than the wasm build compiles (other platforms' crates, tests'): a needless rebuild now and then, never
 * a missed one. The whole file would rebuild the editor for each change of the terminal's crates.
 */
export const lockSubset = text => {
  const packages = text
    .split(/^\[\[package\]\]$/m)
    .slice(1)
    .map(block => {
      const field = name => new RegExp(`^${name} = "([^"]*)"$`, 'm').exec(block)?.[1] ?? '';
      const list = /^dependencies = \[\n([\s\S]*?)^\]/m.exec(block)?.[1] ?? '';
      return {
        name: field('name'),
        version: field('version'),
        source: field('source'),
        checksum: field('checksum'),
        dependencies: [...list.matchAll(/"([^"]+)"/g)].map(found => found[1]),
      };
    });
  const find = dependency => {
    const [, name, version, source] = /^(\S+)(?: (\S+))?(?: \((.+)\))?$/.exec(dependency);
    const found = packages.filter(
      p => p.name === name && (!version || p.version === version) && (!source || p.source === source),
    );
    if (found.length !== 1) throw new Error(`crates/Cargo.lock: ${found.length} packages for "${dependency}"`);
    return found[0];
  };
  const id = p => [p.name, p.version, p.source, p.checksum].join(' ').trim();
  const reached = new Map();
  const queue = [find('review-wasm')];
  while (queue.length > 0) {
    const next = queue.pop();
    if (reached.has(id(next))) continue;
    const dependencies = next.dependencies.map(find);
    reached.set(id(next), dependencies.map(id).sort());
    queue.push(...dependencies);
  }
  return [...reached]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([name, dependencies]) => `${name}\n${dependencies.map(d => `  ${d}\n`).join('')}`)
    .join('');
};

/**
 * The part of crates/Cargo.toml the editor is built from: all of it but comments, the members' list, the profiles the
 * module is not built with, and the one-line [workspace.dependencies] neither of the editor's crates inherits.
 */
export const workspaceSubset = (text, crates) => {
  const inherited = new Set(
    crates.flatMap(toml =>
      [...toml.matchAll(/^([\w-]+)(?:\.workspace = true|\s*=\s*\{.*\bworkspace = true\b)/gm)].map(found => found[1]),
    ),
  );
  let section = '';
  const kept = [];
  for (const line of text.split('\n')) {
    if (/^\s*(#|$)/.test(line)) continue;
    section = /^\[(.+)\]\s*$/.exec(line)?.[1] ?? section;
    if (/^profile\.(dev|small|terminal)\b/.test(section)) continue;
    if (section === 'workspace' && /^members\s*=.*\]\s*$/.test(line)) continue;
    const entry = section === 'workspace.dependencies' ? /^([\w-]+)\s*=.*["}]\s*$/.exec(line)?.[1] : undefined;
    if (entry && !inherited.has(entry)) continue;
    kept.push(`${line}\n`);
  }
  return kept.join('');
};

/** The module's sources: [name, bytes] of each. */
export const sources = (root = ROOT) => {
  const read = file => readFileSync(join(root, file), 'utf8');
  const crates = ['crates/review-wasm/Cargo.toml', 'crates/review-view/Cargo.toml'].map(read);
  return [
    ...gitFiles(root, PATHS).map(file => [file, readFileSync(join(root, file))]),
    ['crates/Cargo.toml (the part the editor is built from)', workspaceSubset(read('crates/Cargo.toml'), crates)],
    ['crates/Cargo.lock (the packages review-wasm reaches)', lockSubset(read('crates/Cargo.lock'))],
  ];
};
export const sourceDigest = (root = ROOT) => digestOf(sources(root));

/** The manifest of the module in `built` for the sources under `root`. */
export const buildManifest = ({ root = ROOT, built = BUILT } = {}) => {
  const digest = sourceDigest(root);
  const files = describeFiles(built, FILES, 'build the module (crates/review-wasm/build.sh)');
  const tools = readFileSync(join(built, 'BUILD'), 'utf8').trim().split('\n');
  return {
    format: 1,
    default: HIGHLIGHTER,
    modules: {
      [HIGHLIGHTER]: {
        highlighter: HIGHLIGHTER,
        sourceDigest: digest,
        tools: Object.fromEntries(tools.map(line => line.split(' '))),
        release: `review-wasm-${digest.slice(0, 12)}`,
        files,
      },
    },
  };
};

/** Why the manifest is not of these sources, or ''. */
export const staleness = (module, digest) =>
  module.sourceDigest === digest
    ? ''
    : `packages/review-wasm/manifest.json is of other sources (digest ${module.sourceDigest.slice(0, 12)}, the tree's ` +
      `${digest.slice(0, 12)}): the editor's Rust code, its dependencies or its build changed. Push the branch and ` +
      "take the manifest from the CI job editor-wasm (its artifact 'editor-manifest')";

/**
 * Check 13's verdict on the editor module a build ships: `problems` (empty: it is the manifest's, of these sources)
 * and `local` (a local build, allowed). `source` is pkg/SOURCE's text.
 */
export const shipped = ({ wasm, module, digest, source, allowLocal }) => {
  if (/^release local$/m.test(source)) {
    return allowLocal
      ? { local: true, problems: [] }
      : {
          local: false,
          problems: [
            "packages/review-wasm/pkg holds a local build of the editor module: install the manifest's " +
              '(pnpm --filter @extension/review-wasm ready), or check a local build with REVIEW_WASM_LOCAL=1',
          ],
        };
  }
  const { sha256: want } = module.files[FILES[0]];
  const problems = [staleness(module, digest)];
  if (sha256(wasm) !== want)
    problems.push(`the editor module is not the one packages/review-wasm/manifest.json names (${want})`);
  return { local: false, problems: problems.filter(Boolean) };
};

const readManifest = (file = MANIFEST) => JSON.parse(readFileSync(file, 'utf8'));
const readModule = () => readManifest().modules[HIGHLIGHTER];

const main = ([command, ...rest]) => {
  if (command === 'write') {
    const out = rest[0] === '--out' && rest[1] ? resolve(rest[1]) : MANIFEST;
    writeFileSync(out, manifestText(buildManifest()));
    console.log(`[review-wasm] ${relative(process.cwd(), out)}: ${HIGHLIGHTER}`);
    return 0;
  }
  if (command === 'compare' && rest.length === 2) {
    const found = differences(...rest.map(readManifest));
    if (found.length === 0) {
      console.log(`[review-wasm] the built module is the one ${rest[0]} describes`);
      return 0;
    }
    console.error(`[review-wasm] the built module differs from ${rest[0]}:`);
    for (const line of found) console.error(`  ${line}`);
    return 1;
  }
  if (command === 'stage' && rest.length === 1) {
    console.log(`[review-wasm] release ${stageRelease(resolve(rest[0]), readManifest(), () => BUILT)} in ${rest[0]}`);
    return 0;
  }
  if (command === 'digest') {
    console.log(sourceDigest());
    return 0;
  }
  if (command === 'check') {
    const stale = staleness(readModule(), sourceDigest());
    if (stale) console.error(`[review-wasm] ${stale}`);
    return stale ? 1 : 0;
  }
  if (command === 'shipped' && rest.length === 1) {
    const pkgSource = join(PACKAGE, 'pkg/SOURCE');
    const { local, problems } = shipped({
      wasm: readFileSync(rest[0]),
      module: readModule(),
      digest: sourceDigest(),
      source: existsSync(pkgSource) ? readFileSync(pkgSource, 'utf8') : '',
      allowLocal: process.env.REVIEW_WASM_LOCAL === '1',
    });
    for (const problem of problems) console.log(problem);
    if (local) console.log('the editor module is a local build (REVIEW_WASM_LOCAL=1): not a build to publish');
    return problems.length > 0 ? 1 : local ? 3 : 0;
  }
  if (command === 'sums') {
    process.stdout.write(sumsText(readModule()));
    return 0;
  }
  if (command === 'release') {
    console.log(readModule().release);
    return 0;
  }
  console.error('usage: node manifest.mjs write | compare | stage | digest | check | shipped | sums | release');
  return 2;
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(`[review-wasm] ${error.message}`);
    process.exitCode = 1;
  }
}
