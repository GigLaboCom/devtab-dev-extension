#!/usr/bin/env node
// The tools' documentation without a browser (decision D74 of the developer documents; scripts/tool-docs/lib.mjs says
// where the files live and what they may hold):
//
//   1. the facts: for every tool, what its code and catalogues say — the definition, the saved parameters with their
//      kind, values, range and default, the limits of its logic, its words in every language — written to
//      tool-docs/v1/<id>.json, a machine file the site takes (with the tool's tours and pages when it has them). Never
//      written by hand, never committed, never in the build (scripts/validate-build.sh, Check 21);
//   2. the checks of a documented tool (one with docs/): tour.yaml and the pages' front matter against their JSON
//      Schemas (scripts/tool-docs/*.schema.json), every word, marker, limit, setting, shot and tool they name, a caption
//      for every step and the time to read it, a line for every setting the tool declares — and what changed against
//      docs.lock.json (printed, not failed: a change is work to do, not a fault);
//   3. --accept: docs.lock.json takes the facts, the tours' sources and the pages as they are now (the tours' text
//      snapshots come from scripts/e2e-tours.mjs --accept, and are kept while a tour's source is unchanged).
//
// Usage: node scripts/tool-docs.mjs [--only=<id>,…] [--check] [--accept] [--out=<dir>]
//   (no flag)  write the facts of every tool (or --only) to --out (tool-docs/v1) and check the documented ones
//   --check    only check (nothing written); exit 1 when something is broken
//   --accept   check, then write docs.lock.json of each documented tool checked
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  checkDocs,
  documentedTools,
  GENERATOR,
  LINKS_FILE,
  linksProblems,
  lockDifferences,
  lockNow,
  readAll,
  readLinks,
  readLock,
  ROOT,
  toolIds,
  tourForSite,
  writeLock,
} from './tool-docs/lib.mjs';

const argv = process.argv.slice(2).filter(a => a !== '--');
const flag = name => argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const only = flag('only')?.split(',').filter(Boolean);
const CHECK = argv.includes('--check');
const ACCEPT = argv.includes('--accept');
const OUT = resolve(flag('out') ?? join(ROOT, 'tool-docs/v1'));

const known = toolIds(ROOT);
const unknown = (only ?? []).filter(id => !known.includes(id));
if (unknown.length) {
  console.error(`No tool ${unknown.join(', ')} (packages/tools/ui/<id>).`);
  process.exit(2);
}
const ids = only ?? known;
const documented = documentedTools(ROOT).filter(id => ids.includes(id));
const read = await readAll(ROOT, ids);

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

let broken = 0;
const results = {};
// The links between the tools, checked as a whole once (each tool's own entry is checked with its documentation).
let links = null;
try {
  links = readLinks(ROOT);
  for (const message of await linksProblems(links, known)) {
    console.log(`✗ ${LINKS_FILE}: ${message}`);
    broken++;
  }
} catch (e) {
  console.log(`✗ ${LINKS_FILE}: ${e.message}`);
  broken++;
}
for (const id of documented) {
  const { ui, facts } = read.tools[id];
  const ctx = { facts, ui, kit: read.kit, titles: read.titles, tools: read.all, links };
  const checked = await checkDocs(ROOT, id, ctx);
  results[id] = { ctx, checked };
  for (const p of checked.problems) console.log(`✗ ${id}: ${p.file}: ${p.message}`);
  broken += checked.problems.length;
  const now = lockNow(
    id,
    { facts, refsUsed: checked.refsUsed, ctx, tours: checked.tours, pages: checked.pages, links: checked.links },
    readLock(ROOT, id),
  );
  results[id].lock = now;
  if (checked.problems.length === 0) {
    const differences = lockDifferences(now, readLock(ROOT, id));
    if (differences.length === 0) console.log(`✓ ${id}: the documentation agrees with docs.lock.json`);
    else for (const line of differences) console.log(`• ${id}: ${line}`);
  }
  if (ACCEPT && checked.problems.length === 0) {
    writeLock(ROOT, id, now);
    console.log(`  ${id}: docs.lock.json accepted`);
  }
}

if (!CHECK && !ACCEPT) {
  mkdirSync(OUT, { recursive: true });
  const origin = from();
  for (const id of ids) {
    const { ui, facts } = read.tools[id];
    const docs = results[id]
      ? {
          tour: tourForSite(results[id].checked.tours),
          pages: Object.fromEntries(
            Object.entries(results[id].checked.pages.pages).map(([code, page]) => [
              code,
              { front: page.front, body: page.body },
            ]),
          ),
          links: results[id].checked.links,
          lock: results[id].lock,
        }
      : null;
    const out = {
      generator: GENERATOR,
      version: 1,
      from: origin,
      ...facts,
      ui,
      kit: read.kit,
      ...(docs ? { docs } : {}),
    };
    writeFileSync(join(OUT, `${id}.json`), `${JSON.stringify(out, null, 1)}\n`);
  }
  console.log(`facts of ${ids.length} tool(s) → ${OUT}`);
}

console.log(
  broken === 0
    ? `tool-docs: ${documented.length} documented tool(s) checked, nothing broken`
    : `tool-docs: ${broken} problem(s) in ${documented.length} documented tool(s)`,
);
process.exit(broken === 0 ? 0 : 1);
