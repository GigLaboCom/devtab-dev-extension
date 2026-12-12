#!/usr/bin/env node
// The live tools for the product site (packages/tools/web): builds the bundle and writes it, with its manifest, into a
// folder the site takes as it is (devtab-dev-web: script/tool-web-sync.ts, as script/tool-docs-sync.ts takes
// scripts/tool-docs.mjs's export). Never committed here, never in the extension's build.
//
//   1. `vite build` of packages/tools/web into a temporary folder: the entry (React and `mount`), a chunk per tool and
//      per language of its words, the workers, the stylesheet;
//   2. the stylesheet scoped to the tool's frame (packages/tools/web/scope.mjs) and named by its content's hash;
//   3. the files the page can reach — the entry, its chunks, the workers, the files tools take with `?url`, the
//      stylesheet, the third-party notices (licenses/THIRD-PARTY-NPM.txt); not the faces the stylesheet no longer
//      names — and manifest.json: the contract's number, the tools, the entry, the stylesheet and the notices, every
//      file with its size raw and compressed, where it came from (version, commit).
//
// Usage: node scripts/tool-web.mjs --out=<dir>     (default: packages/tools/web/out)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { NPM_NOTICES } from './licences/notices.mjs';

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

  // What a page can reach: every module, worker and file the build wrote, and the third-party notices. Left behind: the
  // build's own manifest, the stylesheet as built (the scoped one replaces it), its stub module (no page loads it), and
  // the faces the scoped stylesheet no longer names.
  const stub = style.isEntry && !style.file.endsWith('.css') ? style.file : null;
  const kept = files(built)
    .map(path => relative(built, path))
    .filter(
      path =>
        !path.startsWith('.vite/') && path !== style.file && path !== stub && !/\.(woff2?|ttf|otf|eot)$/.test(path),
    )
    .filter(path => !path.startsWith('licenses/') || path === `licenses/${NPM_NOTICES}`);
  if (!kept.includes(`licenses/${NPM_NOTICES}`)) throw new Error('the build wrote no third-party notices');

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
  // What a page of each tool loads before its tool shows, in English: the entry, the tool's component (its definition
  // says which: `load: () => import('./<Component>')`) and every chunk they import, statically or not, but the other
  // languages' words — the logic a tool loads on its first input included. Another language adds its words; a worker or
  // a file comes only when the tool asks for it.
  const closure = (key, seen, dynamic) => {
    if (seen.has(key)) return seen;
    seen.add(key);
    for (const next of viteManifest[key].imports ?? []) closure(next, seen, dynamic);
    if (dynamic)
      for (const next of viteManifest[key].dynamicImports ?? [])
        if (!/\/locales\/[^/]+\.json$/.test(next)) closure(next, seen, dynamic);
    return seen;
  };
  const component = id => {
    const definition = readFileSync(join(ROOT, `packages/tools/ui/${id}/src/definition.ts`), 'utf8');
    const name = /load:\s*\(\)\s*=>\s*import\('\.\/([^']+)'\)/.exec(definition)?.[1];
    const keys = Object.entries(viteManifest)
      .filter(
        ([key, chunk]) =>
          chunk.isDynamicEntry &&
          (key.startsWith(`../ui/${id}/src/${name}.`) || (key.startsWith('_') && chunk.name === name)),
      )
      .map(([key]) => key);
    if (name === undefined || keys.length !== 1)
      throw new Error(`no one chunk of the tool ${id}'s component (${name})`);
    return keys[0];
  };
  // The entry's own chunks without their dynamic imports: those are the tools.
  const shared = closure('src/live.tsx', new Set(), false);
  const pageFiles = Object.fromEntries(
    live.tools.map(id => {
      const keys = closure(component(id), new Set(shared), true);
      return [id, [...new Set([...keys].map(key => viteManifest[key].file)), cssName].sort()];
    }),
  );
  const manifest = {
    generator: GENERATOR,
    version: 1,
    contract: live.LIVE_CONTRACT,
    from: from(),
    entry: entry.file,
    css: cssName,
    notices: `licenses/${NPM_NOTICES}`,
    tools: live.tools,
    pages: pageFiles,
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
