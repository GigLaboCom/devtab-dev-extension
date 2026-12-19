// The Rust side of the lock: the crates compiled into the editor's and the terminal's wasm modules, Rust's and Zig's
// standard libraries, and the syntax definitions one crate embeds.
//
// Which crates: `cargo tree` of each module for wasm32-unknown-unknown with the features its build.sh gives, normal
// dependencies only and without procedural macros (both run at build time and leave nothing of their own in the
// module). The terminal is listed with both of its cores. Which texts: the licence, copyright and notice files a crate
// ships; a crate from git or a path, also those of its repository.
//
// Needs cargo with the crates in its cache (as cargo deny does) and the toolchain of crates/rust-toolchain.toml; no
// network. Without them it throws RustUnavailable, which says what is missing. The fingerprint needs neither.
import { byName, licenceTexts, ROOT, sha256 } from './notices.mjs';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { inflateSync } from 'node:zlib';

const CRATES = join(ROOT, 'crates');
const KIT = join(ROOT, 'vendor/gpui-kit');
const TARGET = 'wasm32-unknown-unknown';
/** Zig compiles Ghostty's core (crates/terminal-core/ghostty-env.sh); parts of its own library are linked into it. */
const ZIG_VERSION = '0.17.1';
/** The std crates of the target only its test harness uses. */
const TEST_ONLY = new Set(['getopts', 'test']);

/** The modules: what the notices call them, and cargo's arguments — those of crates/<crate>/build.sh. */
const MODULES = [
  { use: 'in the editor', args: ['-p', 'review-wasm'] },
  { use: 'in the terminal', args: ['-p', 'terminal-wasm', '--no-default-features', '--features', 'ghostty'] },
  {
    use: "in the terminal's build with the alacritty core",
    args: ['-p', 'terminal-wasm', '--no-default-features', '--features', 'alacritty'],
  },
];

const patches = () =>
  readdirSync(join(KIT, 'patches'))
    .sort(byName)
    .map(name => `vendor/gpui-kit/patches/${name}`);

/** Everything the crates and their texts follow from: the lock, the manifests, the compiler, gpui-kit's patches. */
export const rustFingerprint = collector => {
  const members = readdirSync(CRATES).filter(name => existsSync(join(CRATES, name, 'Cargo.toml')));
  const files = [
    'crates/Cargo.lock',
    'crates/Cargo.toml',
    'crates/rust-toolchain.toml',
    ...members.sort(byName).map(name => `crates/${name}/Cargo.toml`),
    ...patches(),
  ];
  const parts = files.map(file => `${file} ${sha256(readFileSync(join(ROOT, file), 'utf8').replace(/\r\n/g, '\n'))}`);
  return sha256([collector, TARGET, JSON.stringify(MODULES), ...parts].join('\n'));
};

/** Why the crates cannot be read here: what is missing and how to get it, never a skip. */
export class RustUnavailable extends Error {}

/** cargo's or rustc's own reason: the last cause it gives, else its first error line. */
const reasonOf = stderr => {
  const lines = String(stderr ?? '')
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean);
  const cause = lines.findLastIndex(line => line === 'Caused by:');
  if (cause >= 0 && lines[cause + 1]) return lines[cause + 1];
  return lines.find(line => line.startsWith('error')) ?? lines[0] ?? 'no reason given';
};

/** cargo or rustc, offline: the crates come from cargo's cache, the toolchain is the one installed (no rustup install). */
const run = (command, args) => {
  try {
    return execFileSync(command, args, {
      cwd: CRATES,
      encoding: 'utf8',
      maxBuffer: 1 << 28,
      env: { ...process.env, CARGO_NET_OFFLINE: 'true', RUSTUP_AUTO_INSTALL: '0' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    if (error.code === 'ENOENT')
      throw new RustUnavailable(
        `${command} is not installed: rustup (https://rustup.rs) with the toolchain crates/rust-toolchain.toml names`,
      );
    const reason = reasonOf(error.stderr);
    const toolchain = /toolchain '([^']+)' is not installed/.exec(reason)?.[1];
    throw new RustUnavailable(
      toolchain
        ? `the toolchain ${toolchain} of crates/rust-toolchain.toml is not installed: rustup toolchain install ${toolchain} --target ${TARGET}`
        : `\`${command} ${args.slice(0, 2).join(' ')}\` failed offline (${reason}) — cargo's cache lacks what crates/Cargo.lock pins: cargo fetch --manifest-path crates/Cargo.toml (needs the network, once)`,
    );
  }
};

const TREE = ['tree', '--locked', '--target', TARGET, '-e', 'normal,no-proc-macro', '--prefix', 'none'];

/** Crate key («name version») → the modules it is in. */
const cratesOf = () => {
  const found = new Map();
  for (const { use, args } of MODULES) {
    const tree = run('cargo', [...TREE, '--no-dedupe', '--format', '{p}', ...args]);
    for (const line of new Set(tree.split('\n').filter(Boolean))) {
      const [, name, version] = /^(\S+) v(\S+)/.exec(line) ?? [];
      if (name === undefined) throw new Error(`cargo tree: cannot read "${line}"`);
      const key = `${name} ${version}`;
      found.set(key, [...new Set([...(found.get(key) ?? []), use])]);
    }
  }
  return found;
};

/** The top of the repository a crate from git or a path is in (its checkout), or its own folder. */
const repositoryTop = dir => {
  for (let at = dir; dirname(at) !== at; at = dirname(at)) if (existsSync(join(at, '.git'))) return at;
  return dir;
};

const readCrate = pkg => {
  const dir = dirname(pkg.manifest_path);
  const top = pkg.source?.startsWith('registry+') ? dir : repositoryTop(dir);
  const texts = [...licenceTexts(dir), ...(top === dir ? [] : licenceTexts(top))];
  return { licence: pkg.license ?? 'see the text', texts };
};

/** The texts two-face keeps for the syntax definitions it embeds: bincode, compressed (its src/acknowledgement). */
const syntaxTexts = dir => {
  const data = inflateSync(readFileSync(join(dir, 'generated/acknowledgements_full.bin')));
  let at = 0;
  const number = () => {
    at += 8;
    return Number(data.readBigUInt64LE(at - 8));
  };
  const string = () => {
    const size = number();
    at += size;
    return data.toString('utf8', at - size, at);
  };
  return Array.from({ length: number() }, () => {
    at += 4; // the kind of licence, which the text says too
    return { text: string(), path: string() };
  });
};

const ENTITIES = { lt: '<', gt: '>', quot: '"', amp: '&' };
const plain = html =>
  html
    .replace(/<[^>]*>/g, '')
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, code) => String.fromCodePoint(parseInt(code, hex ? 16 : 10)))
    .replace(/&(lt|gt|quot|amp);/g, (_, name) => ENTITIES[name]);

/** Rust's own library in a wasm module: its licences and those of the crates built into it, as the toolchain has them. */
const standardLibrary = () => {
  const sysroot = run('rustc', ['--print', 'sysroot']).trim();
  const version = run('rustc', ['--version']).split(' ')[1];
  const integrity = `rust ${version}`;
  const use = MODULES.map(module => module.use);
  const docs = join(sysroot, 'share/doc/rust');
  if (!existsSync(join(docs, 'COPYRIGHT-library.html')))
    throw new RustUnavailable(
      `the toolchain ${version} lacks rustc's licence documents (share/doc/rust): rustup toolchain install ${version} --force`,
    );
  const [inTree, ...sections] = readFileSync(join(docs, 'COPYRIGHT-library.html'), 'utf8').split(/<h3>📦 /);
  const linked = new Set(
    readdirSync(join(sysroot, 'lib/rustlib', TARGET, 'lib'))
      .map(name => /^lib(.+)-[0-9a-f]+\.r(lib|meta)$/.exec(name)?.[1])
      .filter(name => name && !TEST_ONLY.has(name)),
  );
  const copyrights = plain(inTree.slice(inTree.lastIndexOf('In-tree files')))
    .split('\n')
    .map(line => line.trim())
    .filter(line => line !== '')
    .join('\n');
  const licences = ['MIT', 'Apache-2.0', 'LLVM-exception', 'NCSA', 'Unicode-3.0', 'BSD-2-Clause'];
  const item = (name, itemVersion, licence, texts) => ({
    key: `${name} ${itemVersion}`,
    name,
    integrity,
    use,
    read: () => ({ licence, texts: texts() }),
  });
  const items = [
    item("Rust's standard library", version, 'MIT OR Apache-2.0', () => [
      `Rust's standard library: its licences and copyright holders.\n\n${copyrights}`,
      ...licences.map(id => readFileSync(join(docs, 'licenses', `${id}.txt`), 'utf8')),
    ]),
  ];
  for (const section of sections) {
    const [, name, crateVersion] = /^(\S+?)-(\d\S*)<\/h3>/.exec(section) ?? [];
    if (!name || !linked.has(name.replaceAll('-', '_'))) continue;
    const licence = plain(/License:(.*)/.exec(section)?.[1] ?? 'see the text').trim();
    items.push(
      item(`Rust's standard library: ${name}`, crateVersion, licence, () =>
        [...section.matchAll(/<pre>([\s\S]*?)<\/pre>/g)].map(([, text]) => plain(text)),
      ),
    );
  }
  return items;
};

/** Crate key → its checksum (crates.io) or its repository at a commit, from Cargo.lock. */
const integrities = () => {
  const found = new Map();
  for (const block of readFileSync(join(CRATES, 'Cargo.lock'), 'utf8').split('[[package]]').slice(1)) {
    const field = name => new RegExp(`^${name} = "(.*)"$`, 'm').exec(block)?.[1];
    found.set(`${field('name')} ${field('version')}`, field('checksum') ?? field('source'));
  }
  return found;
};

/** What ships, for collectPart. Runs cargo. */
export const rustShipped = () => {
  const metadata = JSON.parse(run('cargo', ['metadata', '--locked', '--format-version', '1', '--all-features']));
  const byKey = new Map(metadata.packages.map(pkg => [`${pkg.name} ${pkg.version}`, pkg]));
  const locked = integrities();
  // gpui-kit's crates: from git at the pin (the lock names it), or, while patches are applied, paths into its checkout.
  const pin = /^gpui-component = .*rev = "([0-9a-f]+)"/m.exec(readFileSync(join(CRATES, 'Cargo.toml'), 'utf8'))?.[1];
  const patched = sha256(
    patches()
      .map(file => sha256(readFileSync(join(ROOT, file))))
      .join('\n'),
  );
  const items = [];
  for (const [key, use] of cratesOf()) {
    const pkg = byKey.get(key);
    if (!pkg) throw new Error(`${key}: in cargo tree, not in cargo metadata`);
    if (pkg.source === null && pkg.manifest_path.startsWith(`${CRATES}/`)) continue; // ours
    const integrity = locked.get(key) ?? `gpui-kit ${pin} patches ${patched}`;
    items.push({ key, name: pkg.name, integrity, use, read: () => readCrate(pkg) });
    if (pkg.name !== 'two-face') continue;
    for (const { text, path } of syntaxTexts(dirname(pkg.manifest_path)))
      items.push({
        key: `two-face's ${path} ${pkg.version}`,
        name: `two-face's ${path}`,
        integrity,
        use,
        read: () => ({ licence: 'see the text', texts: [text] }),
      });
  }
  // Zig's LICENSE is, word for word, the one of its translate-c package.
  const zig = readFileSync(join(ROOT, 'packages/terminal-wasm/licenses/ghostty/TRANSLATE-C-LICENSE-MIT.txt'), 'utf8');
  const zigName = "Zig's standard library and compiler runtime";
  items.push({
    key: `${zigName} ${ZIG_VERSION}`,
    name: zigName,
    integrity: `zig ${ZIG_VERSION}`,
    use: ['in the terminal'],
    read: () => ({ licence: 'MIT', texts: [zig] }),
  });
  return [...items, ...standardLibrary()];
};
