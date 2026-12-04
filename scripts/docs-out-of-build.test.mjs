// The tools' documentation stays out of the build (scripts/docs-out-of-build.mjs, scripts/validate-build.sh Check 21):
// a clean build passes; a documentation file by its place or name, a piece of its text carried in a chunk, a lock's
// hash or the facts' mark is found; a word that ships in a catalogue anyway, or a piece of the tool's own code, is not
// counted (a piece that only its tests hold is).
import { findDocumentation } from './docs-out-of-build.mjs';
import { GENERATOR } from './tool-docs/lib.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';

const made = [];
after(() => made.forEach(dir => rmSync(dir, { recursive: true, force: true })));
const tree = files => {
  const dir = mkdtempSync(join(tmpdir(), 'docs-out-of-build-test-'));
  made.push(dir);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
};

const SENTENCE = 'The demo tool formats the text as you paste it, and nothing leaves the tab';
const TESTED = 'A result only the tool tests spell out in full';
const root = tree({
  'packages/tools/ui/demo/locales/en.json': JSON.stringify({
    messages: { long: 'A message of the catalogue that ships anyway' },
  }),
  'packages/tools/ui/demo/docs/page.en.md': `---\ntitle: Demo\n---\n\n${SENTENCE}.\n\nA message of the catalogue that ships anyway.\n`,
  'packages/tools/ui/demo/docs/tour.yaml': 'version: 1\ntool: demo\n',
  'packages/tools/ui/demo/docs/docs.lock.json': '{ "facts": "0123456789abcdef" }\n',
  'packages/tools/ui/demo/docs/snapshots/result.yml': `- textbox:\n    export default function Component() {\n    ${TESTED}\n`,
  'packages/tools/logic/demo/src/convert.ts': "const head = 'export default function Component() {';\n",
  'packages/tools/logic/demo/src/convert.test.ts': `expect(out).toBe('${TESTED}');\n`,
  'packages/ui/locales/en.json': '{}',
});

test('a clean build: nothing found, and what was looked for is counted', () => {
  const found = findDocumentation(
    tree({ 'manifest.json': '{}', 'assets/app.js': 'console.log("A message of the catalogue that ships anyway")' }),
    root,
  );
  assert.deepEqual([found.byName, found.byContent], [[], []]);
  assert.equal(found.files, 4);
  assert.equal(found.fragments, 2);
  assert.equal(found.hashes, 2);
});

test('found: a file by its place or name, its text in a chunk, a lock’s hash, the facts’ mark', () => {
  const found = findDocumentation(
    tree({
      'docs/tour.yaml': 'x',
      'assets/page.en.md': 'x',
      'assets/chunk.js': `const raw = "---\\ntitle: Demo\\n---\\n\\n${SENTENCE}.\\n"; const h = "0123456789abcdef";`,
      'assets/facts.json': JSON.stringify({ generator: GENERATOR }),
    }),
    root,
  );
  assert.deepEqual(found.byName.sort(), ['assets/page.en.md', 'docs/tour.yaml']);
  assert.deepEqual(
    found.byContent.map(f => [f.fragment, f.in]),
    [
      [SENTENCE, ['assets/chunk.js']],
      [GENERATOR, ['assets/facts.json']],
      ['0123456789abcdef', ['assets/chunk.js']],
    ],
  );
});
