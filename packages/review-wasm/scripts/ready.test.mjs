/**
 * The ready editor module: what its digest covers, Check 13's verdict and its installation by scripts/sync.sh, in a
 * stand-in of the repository against a stand-in of the release store (`file://`). What it shares with the terminal's is
 * tested there (packages/terminal-wasm/scripts/ready.test.mjs).
 */
import { FILES, lockSubset, shipped, sourceDigest, staleness, workspaceSubset } from './manifest.mjs';
import { manifestText, sha256, stageRelease } from '../../../scripts/ready-module.mjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const DIGEST = `0123456789ab${'0'.repeat(52)}`;
const RELEASE = 'review-wasm-0123456789ab';

describe('the sources’ digest', () => {
  const pkg = (name, version, dependencies = []) =>
    `[[package]]\nname = "${name}"\nversion = "${version}"\nchecksum = "sum-${name}-${version}"\n${
      dependencies.length ? `dependencies = [\n${dependencies.map(d => ` "${d}",\n`).join('')}]\n` : ''
    }\n`;
  const lock = packages => `version = 4\n\n${packages.join('')}`;
  const editor = pkg('review-wasm', '0.0.1', ['shared', 'gpui']);

  it('covers the packages the editor reaches, not the terminal’s', () => {
    const base = lock([pkg('gpui', '1.0.0', ['deep']), pkg('deep', '1.0.0'), pkg('shared', '1.0.0'), editor]);
    const withTerminal = base + pkg('terminal-wasm', '0.0.1', ['alacritty']) + pkg('alacritty', '3.0.0');
    expect(lockSubset(withTerminal)).toBe(lockSubset(base));
    expect(lockSubset(base.replace('"deep"\nversion = "1.0.0"', '"deep"\nversion = "1.0.1"'))).not.toBe(
      lockSubset(base),
    );
    expect(lockSubset(base.replace('sum-deep', 'other-deep'))).not.toBe(lockSubset(base));
  });

  it('does not change when a second version of a package makes the lock spell out the first', () => {
    const before = lock([pkg('gpui', '1.0.0'), pkg('shared', '1.0.0'), editor]);
    const after = lock([
      pkg('gpui', '1.0.0'),
      pkg('shared', '1.0.0'),
      pkg('shared', '2.0.0'),
      editor.replace('"shared"', '"shared 1.0.0"'),
    ]);
    expect(lockSubset(after)).toBe(lockSubset(before));
  });

  it('leaves the terminal’s entries of the workspace manifest out and keeps the rest', () => {
    const toml = [
      '# a comment',
      '[workspace]',
      'members = ["a", "b"]',
      '[workspace.dependencies]',
      'gpui = { version = "=0.3.15" }',
      'alacritty_terminal = { git = "x", rev = "y" }',
      'serde = "1"',
      '[profile.release]',
      'strip = "symbols"',
      '[profile.terminal]',
      'lto = "fat"',
      '[patch."https://x"]',
      'gpui-kit = { path = "y" }',
      '',
    ].join('\n');
    expect(workspaceSubset(toml, ['gpui.workspace = true\n', 'serde = { workspace = true, optional = true }\n'])).toBe(
      [
        '[workspace]',
        '[workspace.dependencies]',
        'gpui = { version = "=0.3.15" }',
        'serde = "1"',
        '[profile.release]',
        'strip = "symbols"',
        '[patch."https://x"]',
        'gpui-kit = { path = "y" }',
        '',
      ].join('\n'),
    );
  });

  it('reads this repository', () => {
    expect(sourceDigest()).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('Check 13’s verdict', () => {
  const wasm = Buffer.from('wasm');
  const module = { sourceDigest: DIGEST, files: { [FILES[0]]: { sha256: sha256(wasm) } } };
  const build = { wasm, module, digest: DIGEST, source: `release ${RELEASE}\n`, allowLocal: false };

  it('accepts the manifest’s module of the tree’s sources', () => {
    expect(shipped(build)).toEqual({ local: false, problems: [] });
  });

  it('refuses a manifest of other sources, and another module', () => {
    expect(shipped({ ...build, digest: 'f'.repeat(64) }).problems).toEqual([staleness(module, 'f'.repeat(64))]);
    expect(shipped({ ...build, wasm: Buffer.from('other') }).problems).toHaveLength(1);
  });

  it('accepts a local build only when asked for', () => {
    const local = { ...build, wasm: Buffer.from('other'), digest: 'f'.repeat(64), source: 'release local\n' };
    expect(shipped(local).problems).toHaveLength(1);
    expect(shipped({ ...local, allowLocal: true })).toEqual({ local: true, problems: [] });
  });
});

describe('scripts/sync.sh', () => {
  let root;
  let repo;
  let files;
  const pkg = file => join(repo, 'packages/review-wasm/pkg', file);
  const sync = (env = {}) =>
    spawnSync('/bin/bash', ['--noprofile', '--norc', join(repo, 'packages/review-wasm/scripts/sync.sh')], {
      encoding: 'utf8',
      env: { PATH: '/usr/bin:/bin', HOME: root, REVIEW_WASM_RELEASES: `file://${root}/store`, ...env },
    });

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'editor-ready-'));
    repo = join(root, 'repo');
    const put = (from, to = from) => {
      mkdirSync(dirname(join(repo, to)), { recursive: true });
      copyFileSync(join(ROOT, from), join(repo, to));
    };
    put('packages/review-wasm/scripts/sync.sh');
    put('scripts/ready-module.sh');
    put('extension/src/highlighter/index.ts');
    const names = /^exports="(.*)"$/m.exec(readFileSync(join(ROOT, 'packages/review-wasm/scripts/sync.sh'), 'utf8'))[1];
    files = {
      'review_wasm.js': names
        .split(' ')
        .map(name => `export function ${name}() {}\n`)
        .join(''),
      'review_wasm_bg.wasm': '\0asm editor',
    };
    const built = join(root, 'built');
    mkdirSync(built);
    for (const [name, bytes] of Object.entries(files)) writeFileSync(join(built, name), bytes);
    const manifest = {
      format: 1,
      default: 'syntect',
      modules: {
        syntect: {
          highlighter: 'syntect',
          sourceDigest: DIGEST,
          tools: { rustc: '1.100.0' },
          release: RELEASE,
          files: Object.fromEntries(FILES.map(f => [f, { raw: files[f].length, sha256: sha256(files[f]) }])),
        },
      },
    };
    writeFileSync(join(repo, 'packages/review-wasm/manifest.json'), manifestText(manifest));
    stageRelease(join(root, 'store', RELEASE), manifest, () => built);
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('installs the release’s module, and the copy of it the next time', () => {
    expect(sync().status).toBe(0);
    rmSync(join(root, 'store'), { recursive: true });
    rmSync(join(repo, 'packages/review-wasm/pkg'), { recursive: true });
    expect(sync().status).toBe(0);
    expect(readFileSync(pkg('review_wasm_bg.wasm'), 'utf8')).toBe(files['review_wasm_bg.wasm']);
    expect(readFileSync(pkg('SOURCE'), 'utf8').split('\n')[0]).toBe(`release ${RELEASE}`);
  });

  it('refuses a release that is not the manifest’s, and ignores a module built here', () => {
    const local = join(repo, 'crates/review-wasm/pkg');
    mkdirSync(local, { recursive: true });
    writeFileSync(join(local, 'review_wasm.js'), files['review_wasm.js']);
    writeFileSync(join(local, 'review_wasm_bg.wasm'), 'built here');
    writeFileSync(join(root, 'store', RELEASE, 'syntect-review_wasm_bg.wasm'), 'another');
    const result = sync();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('review_wasm_bg.wasm differs from packages/review-wasm/manifest.json');
    expect(existsSync(pkg('SOURCE'))).toBe(false);
    // Asked for, the module built here is installed and marked as such.
    expect(sync({ REVIEW_WASM_LOCAL: '1' }).status).toBe(0);
    expect(readFileSync(pkg('SOURCE'), 'utf8')).toMatch(/^release local\n/);
    expect(readFileSync(pkg('review_wasm_bg.wasm'), 'utf8')).toBe('built here');
  });
});
