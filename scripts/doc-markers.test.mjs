// The markers the tours need (scripts/doc-markers.mjs): read from a tool's source, a kit pane's `doc` and the kit's
// own; a target the tours name and the code lacks is reported — on a small workspace made for the test.
import { markerReport } from './doc-markers.mjs';
import { markersOf } from './tool-docs/lib.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';

const root = mkdtempSync(join(tmpdir(), 'doc-markers-test-'));
after(() => rmSync(root, { recursive: true, force: true }));
const write = (path, text) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};
write(
  'packages/tools/ui/demo/src/Demo.tsx',
  `<ToolPane label={x} doc="result"><p data-doc="status" /><span data-doc={'times'} /></ToolPane>\n`,
);
write('packages/tools/ui/demo/src/Demo.test.tsx', `<p data-doc="only-in-a-test" />\n`);
write('packages/tools/ui/demo/locales/en.json', JSON.stringify({ options: { sortKeys: 'Sort keys' } }));
write(
  'packages/tools/ui/demo/docs/tour.yaml',
  `version: 1
tool: demo
tours:
  - id: main
    steps:
      - id: one
        do: click
        at: ui:options.sortKeys
        expect:
          - at: doc:status
            says: ui:options.sortKeys
          - at: doc:only-in-a-test
            state: visible
      - id: two
        do: click
        at: { at: kit:copy.copy, in: doc:pane.result }
`,
);

test('the markers of a tool: what its source writes, the panes it names, the kit’s own — not a test’s', () => {
  assert.deepEqual([...markersOf(root, 'demo')].sort(), ['options', 'page', 'pane.result', 'panes', 'status', 'times']);
});

test('every target of the tours with its status; the missing one named with its step', () => {
  const report = markerReport(root, 'demo', { en: { 'copy.copy': 'Copy' } });
  const status = Object.fromEntries(report.targets.map(t => [`${t.where} ${t.ref}`, t.ok]));
  assert.deepEqual(status, {
    'tour main, step one ui:options.sortKeys': true,
    'tour main, step one (expect) doc:status': true,
    'tour main, step one (says) ui:options.sortKeys': true,
    'tour main, step one (expect) doc:only-in-a-test': false,
    'tour main, step two kit:copy.copy': true,
    'tour main, step two (in) doc:pane.result': true,
  });
});
