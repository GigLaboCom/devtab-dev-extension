#!/usr/bin/env node
// The licences of the third-party software the extension ships, by hand. Every build collects them by itself
// (collector.mjs): licences/licenses.lock.json, an entry a package (name and version, the integrity of its source, its
// licence, the module it is in, the sha256 of each of its texts), and texts/<sha256>.txt, from which the build makes
// licenses/THIRD-PARTY-NPM.txt and THIRD-PARTY-RUST.txt. Only the policy stops it: a licence outside the allowed list,
// a package without a text and without an exception.
//
//   pnpm licences:collect      write licences/ without a build: the npm packages of the last build (dist/), else the
//                              lock's; `--force` reads every package again
//   pnpm licences:check        are a build's notices what the sources give now, and does the policy hold?
//                              (`--build=<dir>`, else dist/ when there is one; `--cargo` lists the crates with cargo
//                              even when nothing they follow from changed)
//
// What a person decides is in licences/: exceptions.json — packages that ship no licence text, each with the licence
// it is excepted under, the reason and the text used instead —, vendored.json — third-party material copied into our
// sources; and the allowed licences, ALLOWED of scripts/licences-check.mjs (the crates': crates/deny.toml).
import { collectNotices } from './collector.mjs';
import { noticedKeys, NPM_NOTICES, readLock, renderNotices, ROOT, RUST_NOTICES } from './notices.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const flags = new Set(process.argv.slice(2).filter(arg => !arg.startsWith('--build=')));
const named = process.argv.find(arg => arg.startsWith('--build='))?.slice('--build='.length);
const KNOWN = ['--check', '--force', '--cargo', '--'];
for (const flag of flags)
  if (!KNOWN.includes(flag)) {
    console.error(`licences: unknown argument ${flag}`);
    process.exit(2);
  }
const build = resolve(ROOT, named ?? 'dist');
const notices = name => {
  const path = join(build, 'licenses', name);
  return existsSync(path) ? readFileSync(path, 'utf8') : undefined;
};
const npmNotices = notices(NPM_NOTICES);
/** The npm packages the build bundled; with no build at hand, the lock's. */
const npm = npmNotices === undefined ? Object.keys(readLock().npm.packages) : noticedKeys(npmNotices);

const fail = problems => {
  console.error(`licences: ${problems.length} problem(s)`);
  for (const line of problems) console.error(`  ✗ ${line}`);
  process.exit(1);
};

if (flags.has('--check')) {
  // The build's own list, collected now: another variant's build (DEVTAB_VARIANT) is checked for what it bundles.
  const { lock, textOf, problems } = collectNotices({ npm, cargo: flags.has('--cargo') });
  let built = 'no build looked at';
  if (problems.length === 0 && (named !== undefined || npmNotices !== undefined)) {
    for (const [part, file] of [
      ['npm', NPM_NOTICES],
      ['rust', RUST_NOTICES],
    ]) {
      const shipped = notices(file);
      if (shipped === undefined) problems.push(`${named ?? 'dist'}: no licenses/${file}`);
      else if (shipped !== renderNotices(part, lock, undefined, textOf))
        problems.push(`licenses/${file} of the build is not what the sources give now — build again (pnpm build)`);
    }
    built = `${npm.length} in the build`;
  }
  if (problems.length > 0) fail(problems);
  const texts = new Set(['npm', 'rust'].flatMap(part => Object.values(lock[part].packages).flatMap(one => one.texts)));
  console.log(
    `licences: every third-party package that ships has its licence text, under an allowed licence — ${Object.keys(lock.npm.packages).length} npm (${built}), ${Object.keys(lock.rust.packages).length} Rust, ${texts.size} texts`,
  );
} else {
  const { problems, warnings, notes, wrote } = collectNotices({ npm, force: flags.has('--force'), write: true });
  for (const line of notes) console.log(`licences: ${line}`);
  for (const line of warnings) console.log(`licences: ⚠ ${line}`);
  if (problems.length > 0) fail(problems);
  if (wrote) console.log('licences: wrote licences/ — the next build ships it');
}
