// The notices of the third-party software that ships, collected each time they are needed: by every build
// (extension/build/notices.ts, which lists the npm packages the bundler took) and by the check of a build
// (collect.mjs --check, validate-build.sh Check 14). Nothing is remade by hand. The lock (licences/licenses.lock.json
// and licences/texts/) is the cache and the record: the default production build and `pnpm licences:collect` write it
// when it changed, the way pnpm writes its lock file, and it is committed with the change that moved it.
//
// What is kept: a part (npm, Rust) whose fingerprint — all it follows from — is the lock's is taken whole, with no
// cargo; else each package whose integrity is the lock's keeps its entry, and only the others are read. The code that
// reads a part (this file, core.mjs, notices.mjs and the part's own module) and the part's exceptions are its
// collector key: what another version of them collected is read again, the other part is not. A text of the store
// that is not what its name says is read again too. The same inputs give the same bytes on every machine.
//
// What stops, named with the package and its licence — the policy:
//   - a package that ships under a licence outside the allowed list (ALLOWED of scripts/licences-check.mjs; the Rust
//     crates' list is crates/deny.toml, which cargo deny applies in `pnpm validate:licences`);
//   - a package that ships no licence text and has no exception (licences/exceptions.json), or whose licence is not
//     the one its exception is for.
// And the Rust half when it must be read and cargo cannot list the crates offline: it says what is missing (rust.mjs,
// RustUnavailable), it is never skipped. Another licence or text of a package the lock has, and an exception nothing
// needs, are told, not refused.
import { collectPart, outsideList, unusedExceptions } from './core.mjs';
import { byName, LICENCES, LOCK_FILE, readLock, renderLock, ROOT, sha256, storedText, TEXTS } from './notices.mjs';
import { npmFingerprint, npmShipped } from './npm.mjs';
import { rustFingerprint, rustShipped } from './rust.mjs';
import { allowed } from '../licences-check.mjs';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PARTS = ['npm', 'rust'];
/** The code every part is read with, and each part's own. */
const SHARED = ['collector', 'core', 'notices'].map(name => `scripts/licences/${name}.mjs`);
const OWN = { npm: 'scripts/licences/npm.mjs', rust: 'scripts/licences/rust.mjs' };

const fileText = path => readFileSync(join(ROOT, path), 'utf8').replace(/\r\n/g, '\n');

/** The key of what collects a part: its code, its exceptions and their texts. */
const collectorOf = (part, exceptions) =>
  sha256(
    [
      ...[...SHARED, OWN[part]].sort(byName).map(path => `${path} ${sha256(fileText(path))}`),
      `licences/exceptions.json ${part} ${sha256(JSON.stringify(exceptions))}`,
      ...Object.values(exceptions)
        .flatMap(({ text }) => (text ? [`${text} ${sha256(fileText(text))}`] : []))
        .sort(byName),
    ].join('\n'),
  );

/** A part's exceptions as collectPart takes them: each text after its reason. */
const exceptionsFor = exceptions =>
  Object.fromEntries(
    Object.entries(exceptions).map(([name, { licence, reason, text }]) => [
      name,
      { licence, reason, ...(text ? { text: `${reason}\n\n${fileText(text)}` } : {}) },
    ]),
  );

/**
 * The notices of what ships now.
 *   npm    «name version» of each npm package the bundle took (the material licences/vendored.json names is added)
 *   cargo  read the Rust crates through cargo even when nothing they follow from changed (`--check --cargo`)
 *   force  read every package again
 *   write  keep the result in licences/ when it differs (the default production build, `pnpm licences:collect`);
 *          nothing is written while there are problems
 * Answers { lock, textOf, problems, warnings, notes, wrote }; the notices are renderNotices(part, lock, keys, textOf).
 */
export const collectNotices = ({ npm, cargo = false, force = false, write = false }) => {
  const previous = readLock();
  const exceptions = JSON.parse(readFileSync(join(LICENCES, 'exceptions.json'), 'utf8'));
  const read = new Map();
  const checked = new Map();
  /** Whether the store has the text, as its name says. */
  const stored = hash => {
    if (!checked.has(hash)) {
      const path = join(TEXTS, `${hash}.txt`);
      checked.set(hash, existsSync(path) && sha256(storedText(hash)) === hash);
    }
    return checked.get(hash);
  };
  const hasText = hash => read.has(hash) || stored(hash);
  const lock = {};
  const problems = [];
  const warnings = [];
  const notes = [];
  for (const part of PARTS) {
    const old = previous[part];
    const own = exceptions[part] ?? {};
    const collector = collectorOf(part, own);
    const reusable = !force && old.collector === collector;
    lock[part] = old;
    try {
      const items = part === 'npm' ? npmShipped(npm) : undefined;
      const fingerprint = part === 'npm' ? npmFingerprint(items, collector) : rustFingerprint(collector);
      const whole =
        reusable &&
        !(part === 'rust' && cargo) &&
        old.fingerprint === fingerprint &&
        Object.values(old.packages).every(({ texts }) => texts.every(stored));
      if (whole) notes.push(`${part}: nothing changed (${Object.keys(old.packages).length} packages)`);
      else {
        const result = collectPart({
          previous: old.packages,
          shipped: items ?? rustShipped(),
          reusable,
          hasText,
          exceptions: exceptionsFor(own),
        });
        lock[part] = { collector, fingerprint, packages: result.packages };
        for (const [hash, text] of result.texts) read.set(hash, text);
        problems.push(...result.problems);
        warnings.push(...result.changes);
        const { added, removed } = result;
        notes.push(
          `${part}: ${Object.keys(result.packages).length} packages, ${result.read.length} read, ${added.length} new, ${removed.length} gone`,
        );
        if (Object.keys(old.packages).length > 0) {
          for (const key of added) notes.push(`  + ${key} (${result.packages[key].licence})`);
          for (const key of removed) notes.push(`  - ${key}`);
        }
      }
    } catch (error) {
      problems.push(`${part}: ${error.message}`);
      continue;
    }
    for (const name of unusedExceptions(lock[part].packages, own))
      warnings.push(`licences/exceptions.json, ${part}: ${name} — nothing needs it, it can go`);
  }
  problems.push(...outsideList(lock.npm.packages, allowed).map(line => `${line} (scripts/licences-check.mjs)`));
  const textOf = hash => read.get(hash) ?? storedText(hash);
  const wrote = write && problems.length === 0 && keep(lock, read, stored);
  return { lock, textOf, problems, warnings, notes, wrote };
};

/** The lock and the texts it needs, into licences/; texts nothing needs go. Whether anything changed. */
const keep = (lock, read, stored) => {
  let changed = false;
  mkdirSync(TEXTS, { recursive: true });
  const wanted = new Set(PARTS.flatMap(part => Object.values(lock[part].packages).flatMap(({ texts }) => texts)));
  for (const hash of wanted)
    if (!stored(hash)) {
      writeFileSync(join(TEXTS, `${hash}.txt`), read.get(hash));
      changed = true;
    }
  for (const name of readdirSync(TEXTS))
    if (!wanted.has(name.replace(/\.txt$/, ''))) {
      rmSync(join(TEXTS, name));
      changed = true;
    }
  const rendered = renderLock(lock);
  if (!existsSync(LOCK_FILE) || readFileSync(LOCK_FILE, 'utf8') !== rendered) {
    writeFileSync(LOCK_FILE, rendered);
    changed = true;
  }
  return changed;
};
