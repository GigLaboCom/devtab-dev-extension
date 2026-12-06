#!/usr/bin/env node
// The tools' documentation stays out of the build (decision D74 of the developer documents: «they must not get into
// the build, these files»). Read by scripts/validate-build.sh, Check 21, on the built directory:
//   - no file of the documentation by its place or name: nothing under a `docs/` or `tool-docs/` folder, no `tour.yaml`,
//     `page[.<code>].md`, `docs.lock.json`, and no file named as one of the documentation's files (a fixture, a snapshot);
//   - none of its content: every run of plain text of 28 characters or more in the documentation's files
//     (packages/tools/ui/<id>/docs/**, packages/tools/docs/**: the links between the tools) that is not also a word of a catalogue that ships or a piece of the tools' own
//     code (the interface's words and what the code writes — «export default function Component()», a draft's
//     `$schema` address — are in the build for their own reason), every hash of the locks, and the mark of the facts'
//     export (tool-docs/v1) — none found in any text file of the build. Plain text survives every way a bundler could carry a file in (a string, a
//     `?raw` import, a parsed object): only quotes and backslashes are escaped, and a run holds neither.
//
// Usage: node scripts/docs-out-of-build.mjs <built dir> [--root=<workspace>]
// Prints JSON: { files, fragments, hashes, byName: [paths], byContent: [{ fragment, in: [paths] }] }; exit 0 either
// way (validate-build.sh decides), 2 when the directory is missing.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GENERATOR } from './tool-docs/lib.mjs';

/** Every file under `dir`, as paths relative to it. */
const walk = (dir, base = dir) =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true }).flatMap(e =>
        e.isDirectory() ? walk(join(dir, e.name), base) : [relative(base, join(dir, e.name))],
      )
    : [];

const TEXT = /\.(js|mjs|css|html|json|txt|md|yml|yaml|svg|map|webmanifest)$/i;
const RUN = /[A-Za-z0-9 ,.;:()/+-]{28,}/g;
const CODE = /\.(ts|tsx|json)$/;
const TEST = /\.test\.tsx?$|(^|\/)__snapshots__\//;
const DOC_NAME = /^(tour\.ya?ml|page(\.[A-Za-z_]+)?\.md|docs\.lock\.json|links\.ya?ml)$/;

/** The documentation's files under `root`: `[{ path, text }]` (packages/tools/ui/<id>/docs/** and tool-docs/**). */
export const documentationFiles = root => {
  const tools = join(root, 'packages/tools/ui');
  const docs = readdirSync(tools, { withFileTypes: true })
    .filter(e => e.isDirectory() && existsSync(join(tools, e.name, 'docs')))
    .flatMap(e => walk(join(tools, e.name, 'docs')).map(p => join('packages/tools/ui', e.name, 'docs', p)));
  const shared = walk(join(root, 'packages/tools/docs')).map(p => join('packages/tools/docs', p));
  const exported = walk(join(root, 'tool-docs')).map(p => join('tool-docs', p));
  return [...docs, ...shared, ...exported].map(path => ({ path, text: readFileSync(join(root, path), 'utf8') }));
};

/** The text that ships anyway: every message of every catalogue (tools, kit, pages, store listing) and the tools' code. */
const shippedWords = root => {
  const out = [];
  const collect = value => {
    if (typeof value === 'string') out.push(value);
    else if (value && typeof value === 'object') Object.values(value).forEach(collect);
  };
  const catalogues = [
    ...readdirSync(join(root, 'packages/tools/ui')).map(id => join('packages/tools/ui', id, 'locales')),
    'packages/ui/locales',
    'packages/tools/ui/host/locales',
  ];
  for (const dir of catalogues)
    for (const file of walk(join(root, dir)).filter(f => f.endsWith('.json')))
      collect(JSON.parse(readFileSync(join(root, dir, file), 'utf8')));
  for (const dir of ['extension/src/i18n/locales', 'extension/public/_locales'])
    for (const file of walk(join(root, dir)).filter(f => f.endsWith('.json')))
      collect(JSON.parse(readFileSync(join(root, dir, file), 'utf8')));
  // The tools' own code (not their tests): a tour shows what the code writes, and that text ships with the code.
  for (const kind of ['ui', 'logic']) {
    const tools = join(root, 'packages/tools', kind);
    if (!existsSync(tools)) continue;
    for (const id of readdirSync(tools))
      for (const file of walk(join(tools, id, 'src')).filter(f => CODE.test(f) && !TEST.test(f)))
        out.push(readFileSync(join(tools, id, 'src', file), 'utf8'));
  }
  return out.join('\n');
};

/** What of the documentation the built directory holds. */
export const findDocumentation = (dist, root) => {
  const files = documentationFiles(root);
  const names = new Set(files.map(f => basename(f.path)));
  const shipped = shippedWords(root);
  const fragments = new Set();
  const hashes = new Set([GENERATOR]);
  for (const { path, text } of files) {
    if (path.startsWith('tool-docs/')) continue; // the export repeats the catalogues; its mark is enough
    for (const m of text.matchAll(RUN)) {
      const run = m[0].replace(/^[\s,.;:]+|[\s,.;:]+$/g, '');
      if (run.length >= 28 && !shipped.includes(run)) fragments.add(run);
    }
    if (basename(path) === 'docs.lock.json') for (const m of text.matchAll(/"([0-9a-f]{16})"/g)) hashes.add(m[1]);
  }
  const built = walk(dist);
  const byName = built.filter(p => {
    const parts = p.split(/[\\/]/);
    return (
      parts.includes('docs') || parts.includes('tool-docs') || DOC_NAME.test(basename(p)) || names.has(basename(p))
    );
  });
  const texts = built
    .filter(p => TEXT.test(p) && statSync(join(dist, p)).size < 64 * 1024 * 1024)
    .map(p => [p, readFileSync(join(dist, p), 'utf8')]);
  const byContent = [...fragments, ...hashes]
    .map(fragment => ({ fragment, in: texts.filter(([, text]) => text.includes(fragment)).map(([p]) => p) }))
    .filter(found => found.in.length > 0);
  return { files: files.length, fragments: fragments.size, hashes: hashes.size, byName, byContent };
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const dist = args.find(a => !a.startsWith('--'));
  const root = resolve(
    args.find(a => a.startsWith('--root='))?.slice(7) ?? join(fileURLToPath(import.meta.url), '../..'),
  );
  if (!dist || !existsSync(dist)) {
    console.error(`No built directory: ${dist ?? '(none given)'}`);
    process.exit(2);
  }
  console.log(JSON.stringify(findDocumentation(resolve(dist), root)));
}
