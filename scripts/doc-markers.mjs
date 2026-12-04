#!/usr/bin/env node
// The markers the tools' tours point at, and whether they are there — without a browser, in a second (decision D74 of
// the developer documents; research tool-docs-videos §4.3). A tour names three kinds of targets:
//   ui:<key>   an element whose accessible name is this message of the tool's catalogue: needs the key in
//              locales/en.json and nothing in the code;
//   kit:<key>  the same for the kit's catalogue (packages/ui/locales/en.json);
//   doc:<name> an element with `data-doc="<name>"`: written in the tool's src/ (`data-doc="status"`), given to a kit
//              pane (`<ToolPane doc="result">` → `pane.result`), or one of the kit's own (`page`, `options`, `panes`).
// Markers are added on demand: where a tour needs a part that has no name of its own. That a target is there when its
// step runs — one element, visible — is the tours' run (scripts/e2e-tours.mjs).
//
// Usage: node scripts/doc-markers.mjs [--list] [--only=<id>,…]
//   (default)  check: every target of every tour exists; exit 1 naming the tool, the tour, the step and what is missing
//   --list     every target each tour needs, where it comes from, and the doc: markers each tool's source carries
import {
  documentedTools,
  kitCatalogues,
  markersOf,
  readCatalogues,
  readTour,
  ROOT,
  targetStatus,
  toolDir,
  tourRefs,
} from './tool-docs/lib.mjs';
import { join } from 'node:path';

/** The targets of one tool's tours and their status: `[{ ref, where, kind, name, ok, why }]`. */
export const markerReport = (root, id, kit = kitCatalogues(root)) => {
  const tours = readTour(root, id);
  if (!tours) return { id, targets: [], markers: [...markersOf(root, id)].sort() };
  const ui = readCatalogues(join(toolDir(root, id), 'locales'));
  const markers = markersOf(root, id);
  return {
    id,
    targets: tourRefs(tours.data).map(({ ref, where }) => ({ ...targetStatus(ref, { ui, kit, markers }), where })),
    markers: [...markers].sort(),
  };
};

const main = () => {
  const argv = process.argv.slice(2);
  const only = argv
    .find(a => a.startsWith('--only='))
    ?.slice(7)
    .split(',')
    .filter(Boolean);
  const ids = documentedTools(ROOT).filter(id => !only || only.includes(id));
  const kit = kitCatalogues(ROOT);
  let missing = 0;
  for (const id of ids) {
    const report = markerReport(ROOT, id, kit);
    if (argv.includes('--list')) {
      console.log(`${id}: data-doc in its source and the kit — ${report.markers.join(', ')}`);
      const seen = new Map();
      for (const t of report.targets) seen.set(t.ref, [...(seen.get(t.ref) ?? []), t]);
      for (const [ref, uses] of seen)
        console.log(
          `  ${uses[0].ok ? '✓' : '✗'} ${ref.padEnd(36)} ${uses[0].why}; ${uses.map(u => u.where).join('; ')}`,
        );
    }
    for (const t of report.targets.filter(t => !t.ok)) {
      missing++;
      if (!argv.includes('--list')) console.log(`✗ ${id}: ${t.where}: ${t.ref} — not found (${t.why})`);
    }
  }
  console.log(
    missing === 0
      ? `doc-markers: every target of ${ids.length} tool(s)' tours is there`
      : `doc-markers: ${missing} target(s) missing`,
  );
  process.exit(missing === 0 ? 0 : 1);
};

if (import.meta.url === `file://${process.argv[1]}`) main();
