#!/usr/bin/env node
// The live tools for the product site (packages/tools/web): builds the bundle and writes it, with its manifest, into a
// folder the site takes as it is (devtab-dev-web: script/tool-web-sync.ts, as script/tool-docs-sync.ts takes
// scripts/tool-docs.mjs's export). Never committed here, never in the extension's build.
//
//   1. `vite build` of packages/tools/web into a temporary folder: the entry (React and `mount`), a chunk per tool and
//      per language of its words, the workers, the stylesheet; the second entry, the comparison (`mountCompare`, for
//      Text Diff's page), its frame's chunk and stylesheet and the review module's wasm (a file of its own, hashed);
//      the third entry, the scratches (`mountScratches`, for the scratches page), the same frame and wasm;
//   2. the stylesheets — the tools', the Compare page's, the scratches' — scoped to the tool's frame (packages/tools/web/scope.mjs) and
//      named by their content's hash;
//   3. the files the page can reach — the entry, its chunks, the workers, the files tools take with `?url`, the
//      stylesheet, the third-party notices (licenses/THIRD-PARTY-NPM.txt; for the review module's wasm also
//      licenses/THIRD-PARTY-RUST.txt and the licences of packages/review-wasm/licenses); not the faces the stylesheet
//      no longer names, but the code fonts' files the code itself fetches (D94: src/codeFont.ts), with their licences —
//      and manifest.json: the contract's number, the tools, the entry, the stylesheet and the notices, the code fonts
//      (`codeFonts`: each font's file, the size bounds, the licences), the comparison's entry, stylesheet, contract,
//      needs and files, the scratches' (and their database's name), every file with its size raw and compressed, where
//      it came from (version, commit).
//
// Usage: node scripts/tool-web.mjs --out=<dir>     (default: packages/tools/web/out)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { NPM_NOTICES, RUST_NOTICES } from './licences/notices.mjs';
import { pathInFolder } from './tool-web/paths.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const PACKAGE = join(ROOT, 'packages/tools/web');
const GENERATOR = 'devtab tool-web v1 (scripts/tool-web.mjs)';
const argv = process.argv.slice(2).filter(a => a !== '--');
const flag = name => argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const OUT = resolve(flag('out') ?? join(PACKAGE, 'out'));

const from = () => {
  // The one version: the extension package's, the manifest's (extension/manifest.config.ts).
  const version = JSON.parse(readFileSync(join(ROOT, 'extension', 'package.json'), 'utf8')).version;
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
  const compareEntry = viteManifest['src/compare/compare.ts'];
  if (!compareEntry?.isEntry) throw new Error('the build has no comparison entry');
  const compareStyle = viteManifest['src/compare/compare.css'];
  if (!compareStyle?.file?.endsWith('.css')) throw new Error('the build has no stylesheet of the comparison');
  const scratchesEntry = viteManifest['src/scratches/scratches.ts'];
  if (!scratchesEntry?.isEntry) throw new Error('the build has no scratches entry');
  const scratchesStyle = viteManifest['src/scratches/scratches.css'];
  if (!scratchesStyle?.file?.endsWith('.css')) throw new Error('the build has no stylesheet of the scratches');

  // The stylesheets — the tools', the Compare page's — scoped to the frame and named by what they now hold.
  const { scopeCss } = await import(pathToFileURL(join(PACKAGE, 'scope.mjs')).href);
  const scoped = (built_, prefix) => {
    const { css, warnings } = scopeCss(readFileSync(join(built, built_.file), 'utf8'), built_.file);
    for (const warning of warnings) console.warn(`tool-web: ${built_.file}: ${warning.message}`);
    return { css, name: `${prefix}-${createHash('sha256').update(css).digest('hex').slice(0, 10)}.css` };
  };
  const { css, name: cssName } = scoped(style, 'live');
  const { css: compareCss, name: compareCssName } = scoped(compareStyle, 'compare');
  const { css: scratchesCss, name: scratchesCssName } = scoped(scratchesStyle, 'scratches');

  // What a page can reach: every module, worker and file the build wrote, and the third-party notices. Left behind: the
  // build's own manifest, the stylesheet as built (the scoped one replaces it), its stub module (no page loads it), and
  // the faces the scoped stylesheet no longer names.
  const asBuilt = new Set([style.file, compareStyle.file, scratchesStyle.file]);
  for (const sheet of [style, compareStyle, scratchesStyle])
    if (sheet.isEntry && !sheet.file.endsWith('.css')) asBuilt.add(sheet.file);
  // A face named only by a stylesheet goes; a font file the code takes with `?url` (the code fonts) stays.
  const isFont = path => /\.(woff2?|ttf|otf|eot)$/.test(path);
  const codeAssets = new Set(
    Object.values(viteManifest)
      .filter(chunk => chunk.file.endsWith('.js'))
      .flatMap(chunk => chunk.assets ?? []),
  );
  const kept = files(built)
    .map(path => relative(built, path))
    .filter(path => !path.startsWith('.vite/') && !asBuilt.has(path) && (!isFont(path) || codeAssets.has(path)))
    .filter(path => !path.startsWith('licenses/') || /^licenses\/[^/]+\.txt$/.test(path));
  for (const name of [NPM_NOTICES, RUST_NOTICES])
    if (!kept.includes(`licenses/${name}`)) throw new Error(`the build wrote no licenses/${name}`);

  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  for (const path of kept) {
    mkdirSync(dirname(join(OUT, path)), { recursive: true });
    cpSync(join(built, path), join(OUT, path));
  }
  writeFileSync(join(OUT, cssName), css);
  writeFileSync(join(OUT, compareCssName), compareCss);
  writeFileSync(join(OUT, scratchesCssName), scratchesCss);

  // The contract and the tools, from the built entry itself (it runs in Node: nothing on its top level needs a page).
  const live = await import(pathToFileURL(join(OUT, entry.file)).href);
  const compare = await import(pathToFileURL(join(OUT, compareEntry.file)).href);
  const scratches = await import(pathToFileURL(join(OUT, scratchesEntry.file)).href);
  const sizes = Object.fromEntries(
    [...kept, cssName, compareCssName, scratchesCssName].sort().map(path => {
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
  const closure = (key, seen, dynamic, assets = false) => {
    if (seen.has(key)) return seen;
    seen.add(key);
    for (const next of viteManifest[key].imports ?? []) closure(next, seen, dynamic, assets);
    if (assets)
      for (const file of [...(viteManifest[key].assets ?? []), ...(viteManifest[key].css ?? [])]) seen.add(`=${file}`);
    if (dynamic)
      for (const next of viteManifest[key].dynamicImports ?? [])
        if (!/\/locales\/[^/]+\.json$/.test(next)) closure(next, seen, dynamic, assets);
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
  // A chunk's key → its file; an asset or a stylesheet a chunk takes (`=<file>`) is its own file.
  const fileOf = key => (key.startsWith('=') ? key.slice(1) : viteManifest[key].file);
  const pageFiles = Object.fromEntries(
    live.tools.map(id => {
      const keys = closure(component(id), new Set(shared), true);
      return [id, [...new Set([...keys].map(fileOf)), cssName].sort()];
    }),
  );
  // The comparison (compare.ts): its entry, its frame's chunk and stylesheet, the module's JS and wasm — all of it
  // loaded only when the visitor asks for the editor; the wasm by itself, so the page can say what it weighs.
  // The code fonts' files are not among them: one is fetched only when the visitor chose it (`codeFonts` below).
  const compareFiles = [
    ...new Set([...[...closure('src/compare/compare.ts', new Set(), true, true)].map(fileOf), compareCssName]),
  ]
    .filter(path => !isFont(path))
    .sort();
  const wasm = compareFiles.filter(path => path.endsWith('.wasm'));
  if (wasm.length !== 1) throw new Error(`the comparison should load one wasm file, not ${wasm.length}`);
  // The scratches (scratches.ts): their entry, the page side (the extension's scratches, their words), the frame's chunk
  // and stylesheet, the module's JS and the same wasm — the page side when the visitor asks for the scratches, the
  // editor when a scratch opens.
  const scratchesFiles = [
    ...new Set([...[...closure('src/scratches/scratches.ts', new Set(), true, true)].map(fileOf), scratchesCssName]),
  ]
    .filter(path => !isFont(path))
    .sort();
  const scratchesWasm = scratchesFiles.filter(path => path.endsWith('.wasm'));
  if (scratchesWasm.length !== 1 || scratchesWasm[0] !== wasm[0])
    throw new Error(`the scratches should load the comparison's one wasm file, not ${scratchesWasm.join(', ')}`);
  const editorNotices = kept.filter(path => path.startsWith('licenses/') && path !== `licenses/${NPM_NOTICES}`).sort();
  // The code fonts (D94): each with its file in this folder — fetched by the bundle itself when a page hands the
  // visitor's choice (`codeFont`), or named by the page's own `@font-face` — and the licences of them all.
  const codeFonts = live.codeFonts.map(font => {
    const file = pathInFolder(OUT, live.codeFontFile(font.id));
    if (!kept.includes(file)) throw new Error(`the code font ${font.id} has no file in the bundle (${file})`);
    return { ...font, file };
  });
  const fontNotices = kept.filter(path => /^licenses\/(OFL-|LICENSE-Hack)/.test(path)).sort();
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
    codeFonts: { fonts: codeFonts, size: live.CODE_SIZE, notices: fontNotices },
    compare: {
      contract: compare.COMPARE_CONTRACT,
      entry: compareEntry.file,
      css: compareCssName,
      needs: compare.COMPARE_NEEDS,
      wasm: wasm[0],
      files: compareFiles,
      notices: editorNotices,
    },
    scratches: {
      contract: scratches.SCRATCHES_CONTRACT,
      entry: scratchesEntry.file,
      css: scratchesCssName,
      needs: scratches.SCRATCHES_NEEDS,
      database: scratches.SCRATCHES_DATABASE,
      facts: scratches.SCRATCHES_FACTS,
      wasm: scratchesWasm[0],
      files: scratchesFiles,
      notices: editorNotices,
    },
    files: sizes,
  };
  writeFileSync(join(OUT, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  const total = Object.values(sizes).reduce((sum, file) => sum + file.gzip, 0);
  console.log(
    `tool-web: ${live.tools.join(', ')}, the comparison and the scratches → ${relative(process.cwd(), OUT) || '.'} (${kept.length + 3} files, ${total} bytes gzip in all)`,
  );
} finally {
  rmSync(built, { recursive: true, force: true });
}
