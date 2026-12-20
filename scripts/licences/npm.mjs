// The npm side of the lock: the packages the bundler put into the build (extension/build/notices.ts lists them in the
// build's licenses/THIRD-PARTY-NPM.txt) and the third-party material copied into our own sources (licences/vendored.json).
import { byName, LICENCES, licenceTexts, ROOT, sha256 } from './notices.mjs';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const STORE = join(ROOT, 'node_modules/.pnpm');

/** The version of vite's own few lines in the build: its LICENSE.md goes on with those of its bundled dependencies. */
const VITE_END = /^#+ Licenses of bundled dependencies/m;
/** Prettier's notices of what it bundles ship as a file of their own, beside its modules (the Code Formatter tool). */
const OWN_FILE = { prettier: name => /^third/i.test(name) };

const split = key => [key.slice(0, key.lastIndexOf(' ')), key.slice(key.lastIndexOf(' ') + 1)];

/** name@version → the integrity pnpm-lock.yaml states, with the patch's hash when it patches the package. */
const integrities = () => {
  const lock = readFileSync(join(ROOT, 'pnpm-lock.yaml'), 'utf8');
  const found = new Map();
  for (const [, id, integrity] of lock.matchAll(
    /^ {2}'?([^\s'()]+@[^\s'()]+)'?:\n {4}resolution: \{integrity: ([^,}\s]+)/gm,
  ))
    found.set(id, integrity);
  const patched = /^patchedDependencies:\n((?: {2}.*\n)+)/m.exec(lock)?.[1] ?? '';
  for (const [, id, hash] of patched.matchAll(/^ {2}'?([^\s':]+)'?: ([0-9a-f]{64})$/gm))
    found.set(id, `${found.get(id)} patch ${hash}`);
  return found;
};

const folders = { list: undefined };
const folderOf = (name, version) => {
  folders.list ??= readdirSync(STORE).sort(byName);
  const start = `${name.replace('/', '+')}@${version}`;
  for (const folder of folders.list) {
    if (folder !== start && !folder.startsWith(`${start}_`) && !folder.startsWith(`${start}(`)) continue;
    const dir = join(STORE, folder, 'node_modules', name);
    if (existsSync(dir)) return dir;
  }
  throw new Error(`${name}@${version} is not in node_modules/.pnpm — pnpm install --frozen-lockfile`);
};

const readPackage = (name, version) => {
  const dir = folderOf(name, version);
  const { license, licenses } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const licence = license?.type ?? license ?? licenses?.map(one => one.type ?? one).join(' OR ') ?? 'none declared';
  const texts = licenceTexts(dir, OWN_FILE[name]);
  return { licence, texts: name === 'vite' ? texts.map(text => text.split(VITE_END)[0]) : texts };
};

/** What ships, for collectPart: `keys` are «name version» of the bundled packages. */
export const npmShipped = keys => {
  const vendored = JSON.parse(readFileSync(join(LICENCES, 'vendored.json'), 'utf8'));
  const own = vendored.map(({ name, version, licence, text }) => {
    const content = readFileSync(join(ROOT, text), 'utf8').replace(/\r\n/g, '\n');
    const integrity = `vendored ${sha256(`${licence}\n${content}`)}`;
    return { key: `${name} ${version}`, name, integrity, read: () => ({ licence, texts: [content] }) };
  });
  const ours = new Set(own.map(({ key }) => key));
  const locked = integrities();
  const bundled = [...new Set(keys)]
    .filter(key => !ours.has(key))
    .map(key => {
      const [name, version] = split(key);
      const integrity = locked.get(`${name}@${version}`);
      if (!integrity)
        throw new Error(
          `${name}@${version} is bundled but not in pnpm-lock.yaml — node_modules of another lock (pnpm install), or a build of other sources (pnpm build)`,
        );
      return { key, name, integrity, read: () => readPackage(name, version) };
    });
  return [...own, ...bundled];
};

export const npmFingerprint = (shipped, collector) =>
  sha256([collector, ...shipped.map(({ key, integrity }) => `${key} ${integrity}`).sort(byName)].join('\n'));
