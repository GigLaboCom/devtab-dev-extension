// The collecting itself, apart from where packages come from: which entries of the lock still hold, which packages must
// be read, what differs from the lock, and the policy over the result. Pure: collector.mjs brings the files,
// core.test.mjs tests it.
import { byName, normalized, sha256 } from './notices.mjs';

/**
 * One part of the lock made anew.
 *   previous    the part's packages in the lock: key → entry
 *   shipped     [{ key, name, integrity, use?, read() → { licence, texts } }] — what ships now, in any order
 *   reusable    whether the lock was written by this very collector: then an entry whose integrity is the same is kept
 *               without reading its package
 *   exceptions  name → { licence, reason, text? } for packages that ship no text
 * Answers { packages, texts: hash → text (of what was read), read: keys, problems, changes, excepted: names }.
 */
export const collectPart = ({ previous, shipped, reusable, hasText = () => true, exceptions = {} }) => {
  const packages = {};
  const texts = new Map();
  const read = [];
  const problems = [];
  const excepted = new Set();
  for (const item of [...shipped].sort((a, b) => byName(a.key, b.key))) {
    const old = Object.hasOwn(previous, item.key) ? previous[item.key] : undefined;
    const use = item.use ? { use: [...item.use].sort(byName) } : {};
    if (reusable && old && old.integrity === item.integrity && old.texts.every(hasText)) {
      packages[item.key] = { integrity: old.integrity, licence: old.licence, ...use, texts: old.texts };
      if (old.exception) {
        packages[item.key].exception = true;
        excepted.add(item.name);
      }
      continue;
    }
    read.push(item.key);
    const found = item.read();
    const entry = { integrity: item.integrity, licence: found.licence, ...use, texts: [] };
    let own = found.texts;
    if (own.length === 0) {
      const exception = Object.hasOwn(exceptions, item.name) ? exceptions[item.name] : undefined;
      if (!exception) problems.push(`${item.key} (${found.licence}): ships no licence text`);
      else if (exception.licence !== found.licence)
        problems.push(`${item.key}: is under ${found.licence}, its exception is for ${exception.licence}`);
      else {
        own = exception.text === undefined ? [] : [exception.text];
        entry.exception = true;
        excepted.add(item.name);
      }
    }
    for (const text of own.map(normalized)) {
      const hash = sha256(text);
      texts.set(hash, text);
      if (!entry.texts.includes(hash)) entry.texts.push(hash);
    }
    packages[item.key] = entry;
  }
  return { packages, texts, read, problems, excepted, ...differences(previous, packages) };
};

const nameOf = key => key.slice(0, key.lastIndexOf(' '));

/**
 * The policy over a part's packages: each one under a licence `allowed` does not take, named with its licence. Material
 * copied into our own sources (licences/vendored.json) passes: a person named it, licence and all.
 */
export const outsideList = (packages, allowed) =>
  Object.entries(packages)
    .filter(([, { integrity, licence }]) => !integrity.startsWith('vendored ') && !allowed(licence))
    .map(([key, { licence }]) => `${key}: ${licence} — not in the allowed list`);

/** The names of `exceptions` no package of the part is excepted by. */
export const unusedExceptions = (packages, exceptions) => {
  const used = new Set(
    Object.entries(packages)
      .filter(([, { exception }]) => exception)
      .map(([key]) => nameOf(key)),
  );
  return Object.keys(exceptions).filter(name => !used.has(name));
};

/** What a person must look at (`changes`: another licence or another text of a package already here), and the rest. */
const differences = (previous, packages) => {
  const changes = [];
  const added = Object.keys(packages).filter(key => !Object.hasOwn(previous, key));
  const removed = Object.keys(previous).filter(key => !Object.hasOwn(packages, key));
  const compare = (was, is) => {
    const [a, b] = [previous[was], packages[is]];
    const title = was === is ? is : `${was} → ${is}`;
    if (a.licence !== b.licence) changes.push(`${title}: the licence was «${a.licence}», is «${b.licence}»`);
    if (JSON.stringify(a.texts) !== JSON.stringify(b.texts))
      changes.push(`${title}: the texts were ${a.texts.join(', ') || 'none'}, are ${b.texts.join(', ') || 'none'}`);
  };
  for (const key of Object.keys(packages)) {
    if (Object.hasOwn(previous, key)) compare(key, key);
    else {
      const was = removed.find(old => nameOf(old) === nameOf(key));
      if (was) compare(was, key);
    }
  }
  return { changes, added, removed };
};
