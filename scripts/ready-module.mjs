// What the manifests of the ready wasm modules share: the terminal's (packages/terminal-wasm/scripts/manifest.mjs) and
// the editor's (packages/review-wasm/scripts/manifest.mjs). A manifest (format 1) describes modules CI built: per
// module its sources' digest, the tools, the release that holds it and the sums of its files; scripts/ready-module.sh
// installs a module by it. Node's standard library only.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

/** The files of `pathspecs` as git sees them (tracked, or new and not ignored), relative to `root`, sorted. */
export const gitFiles = (root, pathspecs) => {
  const listed = execFileSync(
    'git',
    ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...pathspecs],
    { cwd: root, encoding: 'utf8', env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null' } },
  );
  return [...new Set(listed.split('\0').filter(Boolean))].filter(file => existsSync(join(root, file))).sort();
};

/** The sha256 over the sources, each [name, bytes]: the name and the bytes of each, in the order given. */
export const digestOf = sources => {
  const hash = createHash('sha256');
  for (const [name, bytes] of sources) {
    hash.update(name);
    hash.update('\0');
    hash.update(bytes);
    hash.update('\0');
  }
  return hash.digest('hex');
};

/** The sizes and sums of a built module's `files` in `dir`; `hint` ends the error when one is missing. */
export const describeFiles = (dir, files, hint) =>
  Object.fromEntries(
    files.map(file => {
      const path = join(dir, file);
      if (!existsSync(path)) throw new Error(`${path} is missing: ${hint}`);
      const bytes = readFileSync(path);
      const raw = bytes.length;
      const gzip = file.endsWith('.wasm') ? { gzip: gzipSync(bytes, { level: 9 }).length } : {};
      return [file, { raw, ...gzip, sha256: sha256(bytes) }];
    }),
  );

/** The manifest's text: two-space JSON, one entry a line — scripts/ready-module.sh reads it without a parser. */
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

/** A module's SHA256SUMS file. */
export const sumsText = module =>
  Object.entries(module.files)
    .map(([file, { sha256: sum }]) => `${sum}  ${file}\n`)
    .join('');

/**
 * The release's files for every module of the manifest into `dir`, each checked against it: <module>-<file>,
 * <module>-SHA256SUMS, and RELEASE (the release's name, returned). `builtDir(name)` is where the module was built.
 */
export const stageRelease = (dir, manifest, builtDir) => {
  const releases = new Set(Object.values(manifest.modules).map(module => module.release));
  if (releases.size !== 1) throw new Error(`the modules name ${releases.size} releases, not one`);
  const [release] = releases;
  mkdirSync(dir, { recursive: true });
  for (const [name, module] of Object.entries(manifest.modules)) {
    for (const [file, { sha256: sum }] of Object.entries(module.files)) {
      const built = join(builtDir(name), file);
      if (sha256(readFileSync(built)) !== sum) throw new Error(`${name}/${file} differs from the manifest`);
      copyFileSync(built, join(dir, `${name}-${file}`));
    }
    writeFileSync(join(dir, `${name}-SHA256SUMS`), sumsText(module));
  }
  writeFileSync(join(dir, 'RELEASE'), `${release}\n`);
  return release;
};
