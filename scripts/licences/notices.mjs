// The third-party notices as data: the lock file (licences/licenses.lock.json) that names every third-party package the
// extension ships, the store of licence texts beside it (licences/texts/<sha256>.txt, each different text once), and
// the notices files the build makes from them (licenses/THIRD-PARTY-*.txt). collector.mjs collects them — for every
// build (extension/build/notices.ts) and for the check of one — and keeps the lock and the texts as its cache. Nothing
// here needs cargo, the network or a build.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const LICENCES = join(ROOT, 'licences');
export const LOCK_FILE = join(LICENCES, 'licenses.lock.json');
export const TEXTS = join(LICENCES, 'texts');
/** The notices files of a build, in its licenses/. */
export const NPM_NOTICES = 'THIRD-PARTY-NPM.txt';
export const RUST_NOTICES = 'THIRD-PARTY-RUST.txt';

/** The same order on every machine: by code unit, never by the locale. */
export const byName = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
export const sha256 = data => createHash('sha256').update(data).digest('hex');
/** A text as it is kept and hashed: no byte order mark, LF, no spaces at line ends, one LF at the end. */
export const normalized = text =>
  `${text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t\f]+$/gm, '')
    .replace(/^\n+|\n+$/g, '')}\n`;

/** The name of a licence, copyright or notice file, or of a folder of them. */
const LICENCE_NAME = /^(un)?licen[cs]e|^copying|^copyright|^notice|third[-_]?party/i;
const NOT_A_TEXT = /\.([cm]?[jt]sx?|json|html|rs|toml|svg|png)$/i;
// GPL: a package offered under «Apache-2.0 OR GPL-2.0» is taken under the other one. Docs: they do not ship.
const NOT_OURS = /(^|[-_.])gpl|-docs/i;

/** The licence texts in a package's folder (and in its `licenses/`), in the order of the files' names. */
export const licenceTexts = (dir, skip = () => false) => {
  const texts = [];
  for (const name of readdirSync(dir).sort(byName)) {
    if (!LICENCE_NAME.test(name) || NOT_A_TEXT.test(name) || NOT_OURS.test(name) || skip(name)) continue;
    const path = join(dir, name);
    if (!statSync(path).isDirectory()) texts.push(readFileSync(path, 'utf8'));
    else
      for (const inner of readdirSync(path).sort(byName))
        if (!NOT_A_TEXT.test(inner) && !NOT_OURS.test(inner) && !statSync(join(path, inner)).isDirectory())
          texts.push(readFileSync(join(path, inner), 'utf8'));
  }
  return texts.filter(text => text.trim() !== '');
};

const EMPTY_PART = { collector: '', fingerprint: '', packages: {} };
export const EMPTY_LOCK = { npm: EMPTY_PART, rust: EMPTY_PART };
/** The lock; a part it lacks, or one of an older form (no collector of its own), is read again. */
export const readLock = () => {
  const lock = existsSync(LOCK_FILE) ? JSON.parse(readFileSync(LOCK_FILE, 'utf8')) : EMPTY_LOCK;
  return { npm: { ...EMPTY_PART, ...lock.npm }, rust: { ...EMPTY_PART, ...lock.rust } };
};
const sorted = packages =>
  Object.fromEntries(
    Object.keys(packages)
      .sort(byName)
      .map(key => [key, packages[key]]),
  );
/** Each part with the key of the collector that wrote it, the fingerprint of all it follows from, and its packages. */
export const renderLock = ({ npm, rust }) => {
  const part = ({ collector, fingerprint, packages }) => ({ collector, fingerprint, packages: sorted(packages) });
  return `${JSON.stringify({ npm: part(npm), rust: part(rust) }, null, 2)}\n`;
};
/** A text of the store, as it is hashed. */
export const storedText = hash => readFileSync(join(TEXTS, `${hash}.txt`), 'utf8').replace(/\r\n/g, '\n');

const RULE = '-'.repeat(80);
const HEADINGS = {
  npm: `Third-party software in the extension's scripts and styles

Each line names a package whose code is in the extension, its licence and the numbers of its licence and notice texts,
which follow the list; a text shared by several packages is given once. The software in the WebAssembly modules is in
${RUST_NOTICES}; the fonts' licence and some more are files of their own beside this one.`,
  rust: `Third-party software in the WebAssembly modules

The editor's and the terminal's modules (review_wasm_bg*.wasm, terminal_wasm_bg*.wasm) contain the software listed
below. Each line names a package, its licence, the module it is in and the numbers of its licence, copyright and notice
texts, which follow the list; a text shared by several packages is given once. Where a package offers a choice of
licences, all the texts it ships are here. The fonts' licence and some more are files of their own beside this one.`,
};

/**
 * A notices file: what the lock's part says of `keys` («name version» each; all of the part's by default), each text
 * from `textOf` (the store by default). A key the lock does not have is listed with no text, which the check refuses.
 */
export const renderNotices = (part, lock, keys = Object.keys(lock[part].packages), textOf = storedText) => {
  const { packages } = lock[part];
  const numbers = new Map();
  const lines = [...new Set(keys)].sort(byName).map(key => {
    const entry = packages[key];
    for (const hash of entry?.texts ?? []) if (!numbers.has(hash)) numbers.set(hash, numbers.size + 1);
    const texts = (entry?.texts ?? []).map(hash => numbers.get(hash)).join(', ') || 'NONE';
    return `* ${[key, entry?.licence ?? 'UNKNOWN', ...(entry?.use ?? []), `texts: ${texts}`].join(' | ')}`;
  });
  const texts = [...numbers].map(([hash, number]) => `${RULE}\nText ${number}\n${RULE}\n\n${textOf(hash)}`);
  return `${HEADINGS[part]}\n\n${lines.join('\n')}\n\n${texts.join('\n')}`;
};

/** The keys a notices file lists. */
export const noticedKeys = file =>
  file
    .slice(0, file.indexOf(RULE))
    .split('\n')
    .filter(line => line.startsWith('* '))
    .map(line => line.slice(2).split(' | ')[0]);
