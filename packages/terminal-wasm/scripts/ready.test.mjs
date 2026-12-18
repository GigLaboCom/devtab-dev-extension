/**
 * The ready terminal modules: the manifest (scripts/manifest.mjs) and their installation (scripts/sync.sh), run as a
 * person without Rust or Zig runs it — `/bin/bash --noprofile --norc`, PATH=/usr/bin:/bin — in a stand-in of the
 * repository in a temporary directory, against a stand-in of the release store: a local folder reached by `file://`.
 * Stand-ins of cargo, rustc and zig at the front of PATH record any call; none may happen.
 */
import {
  CORES,
  FILES,
  MANIFEST,
  coreRevision,
  differences,
  manifestText,
  sourceDigest,
  stage,
  staleCores,
} from './manifest.mjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKAGE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SYNC = join(PACKAGE, 'scripts/sync.sh');
const SHARED = join(PACKAGE, '../../scripts/ready-module.sh');
const EXPORTS =
  'start set_options layout_load layout_dump act state pane_bind pane_feed pane_reset pane_take_replies pane_modes pane_selection pane_ended pane_text tick notice stats glyph_report set_links link_modifier pane_link_resolved pane_replay pane_marks'.split(
    ' ',
  );
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const RELEASE = 'terminal-wasm-0123456789ab';

/** A module's files: JS that exports the interface (but `missing`), and bytes that stand for the wasm. */
const moduleFiles = (core, { tag = '', missing = '' } = {}) => ({
  'terminal_wasm.js': `// ${core}${tag}\n${EXPORTS.filter(name => name !== missing)
    .map(name => `export function ${name}() {}\n`)
    .join('')}`,
  'terminal_wasm_bg.wasm': Buffer.from(`\0asm\u0001\0\0\0${core}${tag}`),
});

const writeModule = (dir, files, buildCore) => {
  mkdirSync(dir, { recursive: true });
  for (const [name, bytes] of Object.entries(files)) writeFileSync(join(dir, name), bytes);
  if (buildCore) writeFileSync(join(dir, 'BUILD'), `core ${buildCore}\nrustc 1.100.0\n`);
};

/** The manifest of the given modules, in the shape scripts/manifest.mjs writes. */
const manifestOf = modules => ({
  format: 1,
  default: 'ghostty',
  modules: Object.fromEntries(
    CORES.map(core => [
      core,
      {
        core,
        coreRevision: { crate: core, rev: '0'.repeat(40) },
        sourceDigest: `0123456789ab${'0'.repeat(52)}`,
        tools: { rustc: '1.100.0' },
        release: RELEASE,
        files: Object.fromEntries(
          FILES.map(file => {
            const bytes = Buffer.from(modules[core][file]);
            return [file, { raw: bytes.length, ...(file.endsWith('.wasm') ? { gzip: 1 } : {}), sha256: sha256(bytes) }];
          }),
        ),
      },
    ]),
  ),
});

let root;
let repo;
let store;
let stubs;
let modules;

/** Runs sync.sh in the stand-in repository: a shell without profile, PATH with the system's tools only. */
const sync = (env = {}) => {
  const result = spawnSync(
    '/bin/bash',
    ['--noprofile', '--norc', join(repo, 'packages/terminal-wasm/scripts/sync.sh')],
    {
      encoding: 'utf8',
      env: {
        PATH: `${stubs}:/usr/bin:/bin`,
        HOME: join(root, 'home'),
        GIT_CONFIG_GLOBAL: '/dev/null',
        TERMINAL_WASM_RELEASES: `file://${store}`,
        ...env,
      },
    },
  );
  return { status: result.status, out: result.stdout, err: result.stderr };
};
const pkg = file => join(repo, 'packages/terminal-wasm/pkg', file);
const cache = core => join(repo, '.state/terminal-wasm', RELEASE, core);
const sourceLines = () => readFileSync(pkg('SOURCE'), 'utf8').trim().split('\n');
const stubCalls = () => (existsSync(join(root, 'calls')) ? readFileSync(join(root, 'calls'), 'utf8') : '');

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'terminal-ready-'));
  repo = join(root, 'repo');
  const scripts = join(repo, 'packages/terminal-wasm/scripts');
  mkdirSync(scripts, { recursive: true });
  copyFileSync(SYNC, join(scripts, 'sync.sh'));
  mkdirSync(join(repo, 'scripts'));
  copyFileSync(SHARED, join(repo, 'scripts/ready-module.sh'));
  for (const core of CORES) {
    mkdirSync(join(repo, 'packages/terminal-wasm/licenses', core), { recursive: true });
    writeFileSync(join(repo, 'packages/terminal-wasm/licenses', core, 'LICENSE.txt'), core);
  }
  modules = Object.fromEntries(CORES.map(core => [core, moduleFiles(core)]));
  writeFileSync(join(repo, 'packages/terminal-wasm/manifest.json'), manifestText(manifestOf(modules)));
  // The store: the release's files as the CI job stages them.
  for (const core of CORES) writeModule(join(root, 'out', core), modules[core], core);
  store = join(root, 'store');
  stage(join(store, RELEASE), manifestOf(modules), join(root, 'out'));
  stubs = join(root, 'stubs');
  mkdirSync(stubs);
  for (const tool of ['cargo', 'rustc', 'zig', 'wasm-opt', 'wasm-bindgen']) {
    writeFileSync(join(stubs, tool), `#!/bin/sh\necho "${tool} $*" >> "${join(root, 'calls')}"\nexit 1\n`);
    chmodSync(join(stubs, tool), 0o755);
  }
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('scripts/manifest.mjs', () => {
  it('writes two-space JSON, one entry a line, that reads back the same', () => {
    const manifest = manifestOf(modules);
    const text = manifestText(manifest);
    expect(JSON.parse(text)).toEqual(manifest);
    expect(text.endsWith('}\n')).toBe(true);
    expect(text.split('\n').filter(line => line.includes('"sha256"'))).toHaveLength(4);
  });

  it('compares everything but the gzip sizes', () => {
    const a = manifestOf(modules);
    const b = structuredClone(a);
    b.modules.ghostty.files['terminal_wasm_bg.wasm'].gzip = 12345;
    expect(differences(a, b)).toEqual([]);
    b.modules.alacritty.files['terminal_wasm.js'].sha256 = 'f'.repeat(64);
    b.modules.ghostty.release = 'terminal-wasm-ffffffffffff';
    expect(differences(a, b)).toEqual([
      `/modules/ghostty/release: "${RELEASE}" in git, "terminal-wasm-ffffffffffff" built`,
      `/modules/alacritty/files/terminal_wasm.js/sha256: "${a.modules.alacritty.files['terminal_wasm.js'].sha256}" in git, "${'f'.repeat(64)}" built`,
    ]);
    delete b.modules.alacritty;
    expect(differences(a, b).filter(line => line.startsWith('/modules/alacritty:'))).toHaveLength(1);
  });

  it('stages the release: three files a core, their sums, the name', () => {
    const files = readdirSync(join(store, RELEASE)).sort();
    expect(files).toEqual([
      'RELEASE',
      'alacritty-SHA256SUMS',
      'alacritty-terminal_wasm.js',
      'alacritty-terminal_wasm_bg.wasm',
      'ghostty-SHA256SUMS',
      'ghostty-terminal_wasm.js',
      'ghostty-terminal_wasm_bg.wasm',
    ]);
    expect(readFileSync(join(store, RELEASE, 'RELEASE'), 'utf8')).toBe(`${RELEASE}\n`);
    expect(readFileSync(join(store, RELEASE, 'ghostty-SHA256SUMS'), 'utf8')).toBe(
      `${sha256(modules.ghostty['terminal_wasm_bg.wasm'])}  terminal_wasm_bg.wasm\n${sha256(modules.ghostty['terminal_wasm.js'])}  terminal_wasm.js\n`,
    );
  });

  it('refuses to stage a module that is not the manifest’s', () => {
    writeFileSync(join(root, 'out/alacritty/terminal_wasm.js'), 'export function start() {}\n');
    expect(() => stage(join(root, 'staged'), manifestOf(modules), join(root, 'out'))).toThrow(
      'alacritty/terminal_wasm.js differs from the manifest',
    );
  });

  it('reads the cores’ revisions and digests the sources of this repository', () => {
    expect(coreRevision('alacritty')).toEqual({
      crate: 'alacritty_terminal',
      rev: expect.stringMatching(/^[0-9a-f]{40}$/),
    });
    expect(coreRevision('ghostty')).toEqual({
      crate: 'libghostty-vt-sys',
      rev: expect.stringMatching(/^[0-9a-f]{40}$/),
      ghosttySource: expect.stringMatching(/^vt-/),
      ghosttyCommit: expect.stringMatching(/^[0-9a-f]{40}$/),
    });
    expect(sourceDigest()).toMatch(/^[0-9a-f]{64}$/);
  });

  it('tells the cores whose modules are of other sources than the tree’s', () => {
    const digest = 'a'.repeat(64);
    const other = 'b'.repeat(64);
    const manifest = { modules: { ghostty: { sourceDigest: digest }, alacritty: { sourceDigest: other } } };
    expect(staleCores(manifest, digest)).toEqual([
      "alacritty: the manifest's module is of the sources bbbbbbbbbbbb, the tree's are aaaaaaaaaaaa",
    ]);
    expect(staleCores({ modules: { ghostty: { sourceDigest: digest } } }, digest)).toEqual([]);
    expect(staleCores({ modules: {} }, digest)).toEqual(['the manifest describes no module']);
  });

  it('the manifest in git has the shape sync.sh reads', () => {
    const text = readFileSync(MANIFEST, 'utf8');
    const manifest = JSON.parse(text);
    expect(text).toBe(manifestText(manifest));
    expect(manifest.format).toBe(1);
    expect(manifest.default).toBe('ghostty');
    expect(Object.keys(manifest.modules)).toEqual(CORES);
    for (const [core, module] of Object.entries(manifest.modules)) {
      expect(module.core).toBe(core);
      expect(module.coreRevision).toEqual(coreRevision(core));
      expect(module.release).toBe(`terminal-wasm-${module.sourceDigest.slice(0, 12)}`);
      expect(Object.keys(module.files)).toEqual(FILES);
      for (const file of FILES) expect(module.files[file].sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });
});

describe('scripts/sync.sh', () => {
  it('downloads the default core’s module, checks it and installs it without cargo, rustc or zig', () => {
    const { status, out } = sync();
    expect(status).toBe(0);
    expect(out).toContain(`release ${RELEASE}, core ghostty`);
    for (const file of FILES) {
      expect(readFileSync(pkg(file))).toEqual(Buffer.from(modules.ghostty[file]));
      expect(readFileSync(join(cache('ghostty'), file))).toEqual(Buffer.from(modules.ghostty[file]));
    }
    expect(sourceLines()).toEqual([
      `release ${RELEASE}`,
      'core ghostty',
      `from .state/terminal-wasm/${RELEASE}/ghostty`,
      `terminal_wasm.js ${sha256(modules.ghostty['terminal_wasm.js'])}`,
      `terminal_wasm_bg.wasm ${sha256(modules.ghostty['terminal_wasm_bg.wasm'])}`,
    ]);
    expect(stubCalls()).toBe('');
  });

  it('installs from the downloaded copy the next time, without the store', () => {
    expect(sync().status).toBe(0);
    rmSync(store, { recursive: true });
    rmSync(join(repo, 'packages/terminal-wasm/pkg'), { recursive: true });
    const { status, out } = sync();
    expect(status).toBe(0);
    expect(out).not.toContain('downloading');
    expect(readFileSync(pkg('terminal_wasm_bg.wasm'))).toEqual(Buffer.from(modules.ghostty['terminal_wasm_bg.wasm']));
  });

  it('refuses a downloaded copy with one byte changed, and leaves pkg/ as it was', () => {
    expect(sync().status).toBe(0);
    const before = FILES.concat('SOURCE').map(file => readFileSync(pkg(file)));
    const js = join(cache('ghostty'), 'terminal_wasm.js');
    const bytes = readFileSync(js);
    bytes[bytes.length - 2] ^= 1;
    writeFileSync(js, bytes);
    const { status, err } = sync();
    expect(status).toBe(1);
    expect(err).toContain('terminal_wasm.js differs from packages/terminal-wasm/manifest.json');
    expect(FILES.concat('SOURCE').map(file => readFileSync(pkg(file)))).toEqual(before);
  });

  it('refuses a release whose file is not the manifest’s, and keeps nothing of it', () => {
    writeFileSync(join(store, RELEASE, 'ghostty-terminal_wasm_bg.wasm'), 'not the module');
    const { status, err } = sync();
    expect(status).toBe(1);
    expect(err).toContain('terminal_wasm_bg.wasm differs from packages/terminal-wasm/manifest.json');
    expect(existsSync(pkg('terminal_wasm_bg.wasm'))).toBe(false);
    expect(existsSync(join(repo, '.state/terminal-wasm', RELEASE))).toBe(true);
    expect(readdirSync(join(repo, '.state/terminal-wasm', RELEASE))).toEqual([]);
  });

  it('refuses when the release cannot be downloaded', () => {
    rmSync(store, { recursive: true });
    const { status, err } = sync();
    expect(status).toBe(1);
    expect(err).toContain(`could not download ghostty-terminal_wasm_bg.wasm of release ${RELEASE}`);
    expect(err).toContain('TERMINAL_WASM_LOCAL=1');
    expect(existsSync(pkg('SOURCE'))).toBe(false);
  });

  it('installs the core of the build variant DEVTAB_VARIANT=terminalCore:<core>', () => {
    const { status } = sync({ DEVTAB_VARIANT: 'projects:noDemo,terminalCore:alacritty' });
    expect(status).toBe(0);
    expect(readFileSync(pkg('terminal_wasm.js'), 'utf8')).toBe(modules.alacritty['terminal_wasm.js']);
    expect(sourceLines().slice(0, 2)).toEqual([`release ${RELEASE}`, 'core alacritty']);
  });

  it('refuses a core the manifest has no module of', () => {
    const { status, err } = sync({ DEVTAB_VARIANT: 'terminalCore:xterm' });
    expect(status).toBe(1);
    expect(err).toContain("has no module of core 'xterm'");
  });

  it('takes TERMINAL_WASM_PKG first, and checks it against the manifest too', () => {
    writeModule(join(root, 'given'), modules.ghostty);
    expect(sync({ TERMINAL_WASM_PKG: join(root, 'given') }).status).toBe(0);
    expect(sourceLines()[2]).toMatch(/^from \/.*\/given$/);
    writeModule(join(root, 'other'), moduleFiles('ghostty', { tag: ' built elsewhere' }));
    const { status, err } = sync({ TERMINAL_WASM_PKG: join(root, 'other') });
    expect(status).toBe(1);
    expect(err).toContain('terminal_wasm_bg.wasm differs from packages/terminal-wasm/manifest.json');
  });

  it('installs a local build unchecked with TERMINAL_WASM_LOCAL=1, and says so in SOURCE', () => {
    const local = moduleFiles('ghostty', { tag: ' built here' });
    writeModule(join(repo, 'crates/terminal-wasm/out/ghostty'), local, 'ghostty');
    const { status, out } = sync({ TERMINAL_WASM_LOCAL: '1' });
    expect(status).toBe(0);
    expect(out).toContain('a local build of core ghostty, sums not checked');
    expect(readFileSync(pkg('terminal_wasm_bg.wasm'))).toEqual(Buffer.from(local['terminal_wasm_bg.wasm']));
    expect(sourceLines().slice(0, 3)).toEqual([
      'release local',
      'core ghostty',
      'from crates/terminal-wasm/out/ghostty',
    ]);
    expect(sync().status).toBe(0);
    expect(sourceLines()[0]).toBe(`release ${RELEASE}`);
  });

  it('refuses a local build of another core than the build ships, and one that lacks an export', () => {
    writeModule(join(root, 'alacritty-build'), modules.alacritty, 'alacritty');
    let result = sync({ TERMINAL_WASM_LOCAL: '1', TERMINAL_WASM_PKG: join(root, 'alacritty-build') });
    expect(result.status).toBe(1);
    expect(result.err).toContain("is a module of core 'alacritty', the build ships core ghostty");
    writeModule(join(root, 'old'), moduleFiles('ghostty', { missing: 'pane_feed' }), 'ghostty');
    result = sync({ TERMINAL_WASM_LOCAL: '1', TERMINAL_WASM_PKG: join(root, 'old') });
    expect(result.status).toBe(1);
    expect(result.err).toContain('does not export pane_feed()');
    expect(existsSync(pkg('SOURCE'))).toBe(false);
  });

  it('downloads from the releases of the GitHub repository origin names', () => {
    const git = args =>
      spawnSync('git', args, { cwd: repo, env: { PATH: '/usr/bin:/bin', GIT_CONFIG_GLOBAL: '/dev/null', HOME: root } });
    expect(git(['init', '-q']).status).toBe(0);
    expect(git(['remote', 'add', 'origin', 'git@github.com:someone/devtab-dev-extension.git']).status).toBe(0);
    // curl is a stand-in here too: it records the address and fails, so nothing leaves the machine.
    writeFileSync(join(stubs, 'curl'), `#!/bin/sh\necho "curl $*" >> "${join(root, 'calls')}"\nexit 22\n`);
    chmodSync(join(stubs, 'curl'), 0o755);
    const { status } = sync({ TERMINAL_WASM_RELEASES: '' });
    expect(status).toBe(1);
    expect(stubCalls()).toContain(
      `https://github.com/someone/devtab-dev-extension/releases/download/${RELEASE}/ghostty-terminal_wasm_bg.wasm`,
    );
    expect(stubCalls()).not.toMatch(/^(cargo|rustc|zig)/m);
  });

  it('asks where the releases are when origin is not on GitHub', () => {
    const { status, err } = sync({ TERMINAL_WASM_RELEASES: '' });
    expect(status).toBe(1);
    expect(err).toContain('set TERMINAL_WASM_RELEASES');
  });
});
