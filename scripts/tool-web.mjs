#!/usr/bin/env node
// The live tools for the product site (packages/tools/web): builds the bundle and writes it, with its manifest, into a
// folder the site takes as it is (devtab-dev-web: script/tool-web-sync.ts, as script/tool-docs-sync.ts takes
// scripts/tool-docs.mjs's export). Never committed here, never in the extension's build.
//
//   1. `vite build` of packages/tools/web into a temporary folder: the entry (React and `mount`), a chunk per tool and
//      per language of its words, the workers, the stylesheet;
//   2. the stylesheet scoped to the tool's frame (packages/tools/web/scope.mjs) and named by its content's hash;
//   3. the files the page can reach — the entry, its chunks, the workers, the stylesheet; not the faces the stylesheet
//      no longer names — and manifest.json: the contract's number, the tools, the entry and the stylesheet, every file
//      with its size raw and compressed, where it came from (version, commit).
//
// Usage: node scripts/tool-web.mjs --out=<dir>     (default: packages/tools/web/out)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { brotliCompressSync, gzipSync } from 'node:zlib';

const ROOT = resolve(import.meta.dirname, '..');
const PACKAGE = join(ROOT, 'packages/tools/web');
const GENERATOR = 'devtab tool-web v1 (scripts/tool-web.mjs)';
const argv = process.argv.slice(2).filter(a => a !== '--');
const flag = name => argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const OUT = resolve(flag('out') ?? join(PACKAGE, 'out'));

const from = () => {
  const version = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
  try {
    const commit = execFileSync('git', ['-C', ROOT, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
    const dirty = execFileSync('git', ['-C', ROOT, 'status', '--porcelain'], { encoding: 'utf8' }).trim() !== '';
    return { version, commit, dirty };
  } catch {
    return { version, commit: null, dirty: null };
  }
};

const files = dir =>
  readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)],
  );

const built = mkdtempSync(join(tmpdir(), 'tool-web-'));
try {
  const { build } = await import(pathToFileURL(join(PACKAGE, 'node_modules/vite/dist/node/index.js')).href);
  await build({
    root: PACKAGE,
    configFile: join(PACKAGE, 'vite.config.ts'),
    logLevel: 'warn',
    build: { outDir: built, emptyOutDir: true },
  });
  const viteManifest = JSON.parse(readFileSync(join(built, '.vite/manifest.json'), 'utf8'));
  const entry = viteManifest['src/live.tsx'];
  const style = viteManifest['src/live.css'];
  if (!entry?.isEntry || !style?.file?.endsWith('.css')) throw new Error('the build has no live entry or stylesheet');

  // The stylesheet, scoped to the frame and named by what it now holds.
  const { scopeCss } = await import(pathToFileURL(join(PACKAGE, 'scope.mjs')).href);
  const { css, warnings } = scopeCss(readFileSync(join(built, style.file), 'utf8'), style.file);
  for (const warning of warnings) console.warn(`tool-web: ${style.file}: ${warning.message}`);
  const cssName = `live-${createHash('sha256').update(css).digest('hex').slice(0, 10)}.css`;

  // What a page can reach: every module and worker the build wrote (the faces and the stylesheet's stub module are
  // left behind: the scoped stylesheet names no face, and no page loads the stub).
  const stub = style.isEntry && !style.file.endsWith('.css') ? style.file : null;
  const kept = files(built)
    .map(path => relative(built, path))
    .filter(path => path.endsWith('.js') && path !== stub);

  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  for (const path of kept) {
    mkdirSync(dirname(join(OUT, path)), { recursive: true });
    cpSync(join(built, path), join(OUT, path));
  }
  writeFileSync(join(OUT, cssName), css);

  // The contract and the tools, from the built entry itself (it runs in Node: nothing on its top level needs a page).
  const live = await import(pathToFileURL(join(OUT, entry.file)).href);
  const sizes = Object.fromEntries(
    [...kept, cssName].sort().map(path => {
      const bytes = readFileSync(join(OUT, path));
      return [
        path,
        {
          bytes: statSync(join(OUT, path)).size,
          gzip: gzipSync(bytes, { level: 9 }).length,
          brotli: brotliCompressSync(bytes).length,
        },
      ];
    }),
  );
  const manifest = {
    generator: GENERATOR,
    version: 1,
    contract: live.LIVE_CONTRACT,
    from: from(),
    entry: entry.file,
    css: cssName,
    tools: live.tools,
    files: sizes,
  };
  writeFileSync(join(OUT, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  const total = Object.values(sizes).reduce((sum, file) => sum + file.gzip, 0);
  console.log(
    `tool-web: ${live.tools.join(', ')} → ${relative(process.cwd(), OUT) || '.'} (${kept.length + 1} files, ${total} bytes gzip in all)`,
  );
} finally {
  rmSync(built, { recursive: true, force: true });
}
