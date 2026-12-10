#!/usr/bin/env node
// Collects the licences of the third-party software the extension ships into licences/: licenses.lock.json, an entry a
// package (name and version, the integrity of its source, its licence, the module it is in, the sha256 of each of its
// texts), and texts/<sha256>.txt. The build makes licenses/THIRD-PARTY-NPM.txt and THIRD-PARTY-RUST.txt from them.
//
//   pnpm licences:collect            after a dependency changed (and `pnpm build`, which lists the bundled packages)
//   pnpm licences:collect --accept   …when it stopped at another licence or text of a package, and a person read it
//   pnpm licences:check              is the lock what ships? (no cargo; `--cargo` asks cargo too; `--build=<dir>`)
//   --force                          read every package again
//
// Nothing that did not change is read again. Each part (npm, Rust) has a fingerprint of all it follows from; the same
// fingerprint ends the part at once, with no cargo. Else each package whose integrity — pnpm-lock's, Cargo.lock's
// checksum, the commit, the hash of a copied file — is the lock's keeps its entry, and only the others are read. The
// collector itself (the files of scripts/licences, the exceptions and their texts) is in both keys: what another
// version of it collected is not kept. The same inputs give the same bytes on every machine.
//
// What a person decides is in licences/: exceptions.json — packages that ship no licence text, each with the licence
// it is excepted under, the reason and the text used instead —, vendored.json — third-party material copied into our
// sources. A package without a text and without an exception fails; so does an exception nothing needs.
import { collectPart } from './core.mjs';
import {
  byName,
  LICENCES,
  LOCK_FILE,
  noticedKeys,
  normalized,
  NPM_NOTICES,
  readLock,
  renderLock,
  renderNotices,
  ROOT,
  RUST_NOTICES,
  sha256,
  TEXTS,
} from './notices.mjs';
import { npmFingerprint, npmShipped } from './npm.mjs';
import { rustFingerprint, rustShipped } from './rust.mjs';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const flags = new Set(process.argv.slice(2).filter(arg => !arg.startsWith('--build=')));
const named = process.argv.find(arg => arg.startsWith('--build='))?.slice('--build='.length);
const KNOWN = ['--check', '--accept', '--force', '--cargo', '--'];
for (const flag of flags)
  if (!KNOWN.includes(flag)) {
    console.error(`licences: unknown argument ${flag}`);
    process.exit(2);
  }
const build = resolve(ROOT, named ?? 'dist');
const fail = (lines, hint) => {
  console.error(`licences: ${lines.length} problem(s)`);
  for (const line of lines) console.error(`  ✗ ${line}`);
  if (hint) console.error(hint);
  process.exit(1);
};

const exceptions = JSON.parse(readFileSync(join(LICENCES, 'exceptions.json'), 'utf8'));
const textOf = path => readFileSync(join(ROOT, path), 'utf8').replace(/\r\n/g, '\n');
const exceptionsOf = part =>
  Object.fromEntries(
    Object.entries(exceptions[part]).map(([name, { licence, reason, text }]) => [
      name,
      { licence, reason, ...(text ? { text: `${reason}\n\n${textOf(text)}` } : {}) },
    ]),
  );
/** The collector: its scripts, the exceptions and their texts. */
const collector = sha256(
  [
    ...['collect', 'core', 'notices', 'npm', 'rust'].map(name => `scripts/licences/${name}.mjs`),
    'licences/exceptions.json',
    ...Object.values(exceptions).flatMap(part => Object.values(part).flatMap(({ text }) => text ?? [])),
  ]
    .sort(byName)
    .map(path => `${path} ${sha256(textOf(path))}`)
    .join('\n'),
);

const lock = readLock();
const notices = name => {
  const path = join(build, 'licenses', name);
  return existsSync(path) ? readFileSync(path, 'utf8') : undefined;
};
const npmNotices = notices(NPM_NOTICES);
const sameKeys = (title, shipped, locked) => [
  ...shipped.filter(key => !locked.includes(key)).map(key => `${key}: ${title}, not in licenses.lock.json`),
  ...locked.filter(key => !shipped.includes(key)).map(key => `${key}: in licenses.lock.json, not ${title}`),
];

/** --check: the lock and the store are whole, are of these sources, and are what the build ships. */
const check = () => {
  const problems = [];
  const lockedNpm = Object.keys(lock.npm.packages);
  if (lock.collector !== collector) problems.push('the collector or its exceptions changed since the lock was written');
  else {
    if (lock.rust.fingerprint !== rustFingerprint(collector))
      problems.push("the Rust crates' lock, manifests, compiler or patches changed since the lock was written");
    if (lock.npm.fingerprint !== npmFingerprint(npmShipped(lockedNpm), collector))
      problems.push("a bundled package's source (pnpm-lock.yaml, a copied file) is not the lock's");
  }
  if (normalized(readFileSync(LOCK_FILE, 'utf8')) !== renderLock(lock))
    problems.push('licenses.lock.json was edited by hand');
  const wanted = new Set();
  for (const { packages } of [lock.npm, lock.rust])
    for (const [key, { texts, exception }] of Object.entries(packages)) {
      if (texts.length === 0 && !exception) problems.push(`${key}: no licence text`);
      for (const hash of texts) wanted.add(hash);
    }
  const stored = existsSync(TEXTS) ? readdirSync(TEXTS).map(name => name.replace(/\.txt$/, '')) : [];
  for (const hash of stored) {
    if (!wanted.has(hash)) problems.push(`licences/texts/${hash}.txt: no package has it`);
    else if (sha256(textOf(`licences/texts/${hash}.txt`)) !== hash)
      problems.push(`licences/texts/${hash}.txt: was edited`);
  }
  for (const hash of wanted) if (!stored.includes(hash)) problems.push(`licences/texts/${hash}.txt: missing`);
  if (flags.has('--cargo')) {
    const shipped = rustShipped().map(({ key, use }) => `${key} (${[...use].sort(byName).join(', ')})`);
    const locked = Object.entries(lock.rust.packages).map(([key, { use }]) => `${key} (${use.join(', ')})`);
    problems.push(...sameKeys('in the modules, says cargo', shipped, locked));
  }
  let built = 'no build looked at';
  if (named !== undefined || npmNotices !== undefined) {
    if (npmNotices === undefined) problems.push(`${named}: no licenses/${NPM_NOTICES}`);
    else {
      // Another variant's build (DEVTAB_VARIANT) may bundle less than the one the lock is of, never more.
      const shipped = noticedKeys(npmNotices);
      const different = sameKeys(
        'in the build',
        shipped,
        process.env.DEVTAB_VARIANT ? shipped.filter(key => lockedNpm.includes(key)) : lockedNpm,
      );
      problems.push(...different);
      if (problems.length === 0 && npmNotices !== renderNotices('npm', lock, shipped))
        problems.push(`licenses/${NPM_NOTICES} of the build is not made from the lock`);
      built = `${shipped.length} in the build`;
    }
    if (notices(RUST_NOTICES) === undefined) problems.push(`${named}: no licenses/${RUST_NOTICES}`);
    else if (problems.length === 0 && notices(RUST_NOTICES) !== renderNotices('rust', lock))
      problems.push(`licenses/${RUST_NOTICES} of the build is not made from the lock`);
  }
  if (problems.length > 0) fail(problems, 'After a look: pnpm licences:collect, then pnpm build.');
  const rust = Object.keys(lock.rust.packages).length;
  console.log(
    `licences: every third-party package that ships has its licence text — ${lockedNpm.length} npm (${built}), ${rust} Rust, ${wanted.size} texts`,
  );
};

const collect = () => {
  const reusable = lock.collector === collector && !flags.has('--force');
  const hasText = hash => existsSync(join(TEXTS, `${hash}.txt`));
  // What the last build bundled; with no build at hand, what the lock has.
  const shipped = npmShipped(npmNotices === undefined ? Object.keys(lock.npm.packages) : noticedKeys(npmNotices));
  const fingerprints = { npm: npmFingerprint(shipped, collector), rust: rustFingerprint(collector) };
  const whole = part =>
    reusable &&
    lock[part].fingerprint === fingerprints[part] &&
    Object.values(lock[part].packages).every(({ texts }) => texts.every(hasText));
  const next = { collector };
  const texts = new Map();
  const problems = [];
  const changes = [];
  for (const part of ['npm', 'rust']) {
    if (whole(part)) {
      next[part] = lock[part];
      console.log(`licences: ${part}: nothing changed (${Object.keys(lock[part].packages).length} packages)`);
      continue;
    }
    const result = collectPart({
      previous: lock[part].packages,
      shipped: part === 'npm' ? shipped : rustShipped(),
      reusable,
      hasText,
      exceptions: exceptionsOf(part),
    });
    next[part] = { fingerprint: fingerprints[part], packages: result.packages };
    for (const [hash, text] of result.texts) texts.set(hash, text);
    problems.push(...result.problems);
    for (const name of Object.keys(exceptions[part]))
      if (!result.excepted.has(name)) problems.push(`exceptions.json, ${part}: ${name} — nothing needs it, remove it`);
    changes.push(...result.changes);
    const { added, removed, read } = result;
    console.log(
      `licences: ${part}: ${Object.keys(result.packages).length} packages, ${read.length} read, ${added.length} new, ${removed.length} gone`,
    );
    if (Object.keys(lock[part].packages).length > 0) {
      for (const key of added) console.log(`  + ${key} (${result.packages[key].licence})`);
      for (const key of removed) console.log(`  - ${key}`);
    }
  }
  if (problems.length > 0) fail(problems, 'A package without a text: licences/exceptions.json, with the reason.');
  if (changes.length > 0) {
    for (const line of changes) console.log(`  ! ${line}`);
    if (!flags.has('--accept'))
      fail(
        [`${changes.length} licence(s) or text(s) changed, listed above — nothing was written`],
        'Read them, then: pnpm licences:collect --accept',
      );
  }
  mkdirSync(TEXTS, { recursive: true });
  for (const [hash, text] of texts) if (!hasText(hash)) writeFileSync(join(TEXTS, `${hash}.txt`), text);
  const wanted = new Set(
    [next.npm, next.rust].flatMap(({ packages }) => Object.values(packages).flatMap(one => one.texts)),
  );
  for (const name of readdirSync(TEXTS)) if (!wanted.has(name.replace(/\.txt$/, ''))) rmSync(join(TEXTS, name));
  const rendered = renderLock(next);
  if (!existsSync(LOCK_FILE) || readFileSync(LOCK_FILE, 'utf8') !== rendered) {
    writeFileSync(LOCK_FILE, rendered);
    console.log('licences: wrote licences/licenses.lock.json — build again for the notices to ship (pnpm build)');
  }
};

if (flags.has('--check')) check();
else collect();
