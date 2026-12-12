// The tool documentation's reading and checks (scripts/tool-docs/lib.mjs, scripts/tool-docs.mjs): the Markdown's
// structure, the references, Hugo's cascade, the checks that fail and the lock's differences — on a small workspace made
// for each test — and the two documented tools of this repository, which must pass.
import {
  byteUnitProblems,
  checkDocs,
  factsOf,
  fill,
  flatten,
  hash,
  loadTools,
  linksProblems,
  lockDifferences,
  literalsIn,
  lockNow,
  mergeFront,
  pageStructure,
  readAll,
  readingMs,
  resolveRef,
  ROOT,
  tourForSite,
} from './tool-docs/lib.mjs';
import { limitsIn, toolLimits } from './tool-docs/limits.mjs';
import { schemaChecker } from './tool-docs/schema.mjs';
import { saysOf, wordsOf } from './e2e-tours.mjs';
import assert from 'node:assert/strict';
import { parse } from 'yaml';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';

const made = [];
after(() => made.forEach(dir => rmSync(dir, { recursive: true, force: true })));

const UI = {
  en: flatten({
    definition: { title: 'Demo', summary: 'A demo tool.' },
    options: { mode: 'Mode', fast: 'Fast', slow: 'Slow', strict: 'Strict' },
    panes: { input: 'Input' },
    messages: { ok: 'All good', count: { one: '{count} line', other: '{count} lines' } },
  }),
  de: flatten({
    definition: { title: 'Demo', summary: 'Ein Demo-Werkzeug.' },
    options: { mode: 'Modus', fast: 'Schnell', slow: 'Langsam', strict: 'Streng' },
    panes: { input: 'Eingabe' },
    messages: { ok: 'Alles gut', count: { one: '{count} Zeile', other: '{count} Zeilen' } },
  }),
};
const KIT = { en: { 'copy.copy': 'Copy' }, de: { 'copy.copy': 'Kopieren' } };
const FACTS = {
  tool: 'demo',
  order: 99,
  output: { origin: 'input' },
  detect: false,
  shortcut: null,
  keywords: ['demo'],
  title: { en: 'Demo', de: 'Demo' },
  summary: { en: 'A demo tool.', de: 'Ein Demo-Werkzeug.' },
  settings: [
    { field: 'mode', kind: 'oneOf', values: ['fast', 'slow'], default: 'fast' },
    { field: 'strict', kind: 'boolean', default: false },
  ],
  limits: { MAX_INPUT: 1048576 },
  history: null,
};
const ctxOf = (facts = FACTS) => ({
  facts,
  ui: UI,
  kit: KIT,
  titles: { demo: { en: 'Demo' }, other: { en: 'Other', de: 'Anderes' } },
  tools: ['demo', 'other'],
});

const TOUR = `version: 1
tool: demo
env:
  clock: '2026-01-15T10:00:00Z'
tours:
  - id: main
    film: true
    steps:
      - id: open
        do: hold
        silent: true
        hold: 500
      - id: paste
        do: paste
        at: ui:panes.input
        text: hello
        expect:
          - at: doc:status
            says: ui:messages.ok
        shot: pasted
        hold: 3000
`;
const SHARED = `---
slug: demo
params:
  demo: { tour: main, poster: pasted }
  settings:
    mode:
      label: ui:options.mode
      values: { fast: ui:options.fast, slow: ui:options.slow }
    strict: { label: ui:options.strict }
  limits: [MAX_INPUT]
---
`;
const PAGE = `---
title: Demo tool for tests
description: '${'A description long enough for the site, written for the tests of the tool documentation, '.repeat(2).slice(0, 140)}'
draft: true
---

# Demo

{{facts.summary}}

{{media.demo}}

## How it works {#how}

Paste into {{ui:panes.input}}; up to {{facts.limits.MAX_INPUT}} characters.

## Step by step {#steps}

### Paste {#tour.main}

1. Paste: the tool says {{ui:messages.ok}}. {#step.main.paste}

## Settings {#settings}

{{facts.settings}}

- How fast. {#setting.mode}
- How strict. {#setting.strict}

## Related {#related}

{{facts.related}}
`;
const SOURCE = `export const Demo = () => <p data-doc="status">{status}</p>;\n`;

/** A workspace with one documented tool, `demo`, whose files are `files` over the defaults. */
const workspace = (files = {}) => {
  const root = mkdtempSync(join(tmpdir(), 'tool-docs-test-'));
  made.push(root);
  const all = {
    'packages/i18n/src/languages.ts': `export const IMPLEMENTED_LOCALE_CODES = [\n  'en',\n  'de',\n] as const;\n`,
    'packages/tools/ui/demo/src/definition.ts': 'export const definition = {};\n',
    'packages/tools/ui/demo/src/Demo.tsx': SOURCE,
    'packages/tools/ui/demo/docs/tour.yaml': TOUR,
    'packages/tools/ui/demo/docs/page.md': SHARED,
    'packages/tools/ui/demo/docs/page.en.md': PAGE,
    ...files,
  };
  for (const [path, text] of Object.entries(all)) {
    if (text === null) continue;
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
};
const problemsOf = async (files, ctx = ctxOf()) =>
  (await checkDocs(workspace(files), 'demo', ctx)).problems.map(p => p.message);

test('the tours for the site: a paste of a fixture carries its text as the run pastes it; a file stays a name', () => {
  const tours = {
    data: {
      version: 1,
      tours: [
        {
          id: 'main',
          steps: [
            { id: 'paste', do: 'paste', at: 'doc:input', fixture: 'a.txt' },
            { id: 'open', do: 'file', at: 'ui:drop.choose', fixture: 'b.png' },
            { id: 'type', do: 'type', at: 'doc:input', text: '!' },
          ],
        },
      ],
    },
    fixtures: { 'a.txt': 'line 1\nline 2\n', 'b.png': '\u0089PNG' },
  };
  assert.deepEqual(tourForSite(tours).tours[0].steps, [
    { id: 'paste', do: 'paste', at: 'doc:input', fixture: 'a.txt', text: 'line 1\nline 2' },
    { id: 'open', do: 'file', at: 'ui:drop.choose', fixture: 'b.png' },
    { id: 'type', do: 'type', at: 'doc:input', text: '!' },
  ]);
  assert.equal(tourForSite(null), null);
});

test('a catalogue flattened, a message filled as packages/i18n fills it', () => {
  assert.deepEqual(flatten({ a: { b: 'x', c: { one: '1', other: 'n' } } }), {
    'a.b': 'x',
    'a.c': { one: '1', other: 'n' },
  });
  assert.equal(fill(UI.en['messages.count'], { count: 1 }, 'en'), '1 line');
  assert.equal(fill(UI.en['messages.count'], { count: 1234 }, 'en'), '1,234 lines');
  assert.equal(fill(UI.de['messages.count'], { count: 1234 }, 'de'), '1.234 Zeilen');
  assert.equal(fill('Line {line}: {message}', { line: 2, message: 'no' }, 'en'), 'Line 2: no');
});

test('a tour’s words in the run’s language, a parameter that is itself a message', () => {
  const words = { ui: { 'm.at': 'Line {line}: {message}', 'm.why': 'not allowed' }, kit: {} };
  assert.equal(wordsOf('ui:m.at', { line: 2, message: 'ui:m.why' }, words), 'Line 2: not allowed');
  assert.equal(wordsOf('Literal', null, words), 'Literal');
  assert.throws(() => wordsOf('ui:m.none', null, words), /no ui:m.none/);
});

test('a tour’s words in another language: a message within a message, a number, a weekday, a text of parts', () => {
  const catalogues = {
    en: {
      'size.bytes': { one: '{count} byte', other: '{count} bytes' },
      'size.line': '{from} → {to}',
      ratio: '{value}:1',
    },
    ru: {
      'size.bytes': { one: '{count} байт', few: '{count} байта', many: '{count} байт', other: '{count} байта' },
      'size.line': '{from} → {to}',
      ratio: '{value}:1',
    },
  };
  const sizes = {
    from: { says: 'ui:size.bytes', with: { count: 25 } },
    to: { says: 'ui:size.bytes', with: { count: 1234 } },
  };
  const ratio = { value: { number: 8.77, decimals: 2 } };
  for (const [code, line, contrast, total, day] of [
    ['en', '25 bytes → 1,234 bytes', '8.77:1', '1414.5', 'Monday'],
    ['ru', '25 байт → 1\u00a0234 байта', '8,77:1', '1414,5', 'понедельник'],
  ]) {
    const words = { ui: catalogues[code], kit: {}, code };
    assert.equal(wordsOf('ui:size.line', sizes, words), line);
    assert.equal(saysOf('ui:ratio', ratio, words), contrast);
    assert.equal(saysOf([{ number: 1414.5, grouping: false }], null, words), total);
    assert.equal(
      saysOf([{ weekday: '2024-01-15' }, ', ', { says: 'ui:size.bytes', with: { count: 1 } }], null, words),
      `${day}, ${code === 'en' ? '1 byte' : '1 байт'}`,
    );
    assert.equal(
      wordsOf(
        'ui:size.line',
        { from: [{ month: 2 }, ' '], to: [{ says: 'ui:size.bytes', with: { count: 2 } }] },
        words,
      ),
      code === 'en' ? 'February  → 2 bytes' : 'февраль  → 2 байта',
    );
  }
});

test('the Markdown’s structure: sections, tours, captions, settings’ lines, references, unknown markers', () => {
  const s = pageStructure(
    [
      '# Title',
      '{{facts.summary}}',
      '## How {#how}',
      'Text with {{ui:a.b}} inline.',
      '```',
      '{{not.a.reference}} in code',
      '```',
      '### The tour {#tour.main}',
      '1. First step, with a line',
      '   that goes on. {#step.main.first}',
      '2. Second. {#step.main.second}',
      '- A setting. {#setting.mode}',
      '- Odd. {#something.else}',
      '- Again. {#setting.mode}',
      '## Last',
    ].join('\n'),
    10,
  );
  assert.deepEqual(
    s.sections.map(x => [x.key, x.line]),
    [
      ['_top', 10],
      ['how', 12],
      ['last', 24],
    ],
  );
  assert.deepEqual(s.tours, { main: { title: 'The tour', line: 17 } });
  assert.deepEqual(s.steps['main.first'], { text: 'First step, with a line that goes on.', line: 18 });
  assert.equal(s.steps['main.second'].text, 'Second.');
  assert.deepEqual(s.settings, { mode: { text: 'A setting.', line: 21 } });
  assert.deepEqual(
    s.refs.map(r => [r.ref, r.alone]),
    [
      ['facts.summary', true],
      ['ui:a.b', false],
    ],
  );
  assert.deepEqual(s.unknown, [{ marker: 'something.else', line: 22 }]);
  assert.deepEqual(s.repeated, [{ marker: 'setting.mode', line: 23 }]);
});

test('Hugo’s cascade: maps merged key by key, the language wins, a list is replaced whole', () => {
  assert.deepEqual(
    mergeFront(
      { slug: 'x', params: { related: ['a', 'b'], demo: { tour: 'main' } } },
      { params: { related: ['c'] }, title: 'T' },
    ),
    { slug: 'x', title: 'T', params: { related: ['c'], demo: { tour: 'main' } } },
  );
});

test('references on the page’s language: words, numbers, other tools; a problem for what is not there', () => {
  const ctx = { ...ctxOf(), front: { params: { settings: { mode: { values: { fast: 'ui:options.fast' } } } } } };
  assert.equal(resolveRef('ui:options.mode', 'de', ctx).value, 'Modus');
  assert.equal(resolveRef('kit:copy.copy', 'de', ctx).value, 'Kopieren');
  assert.equal(resolveRef('tool:other', 'de', ctx).value, 'Anderes');
  assert.equal(resolveRef('facts.limits.MAX_INPUT', 'en', ctx).value, '1,048,576');
  assert.equal(resolveRef('facts.limits.MAX_INPUT', 'de', ctx).value, '1.048.576');
  assert.equal(resolveRef('facts.defaults.mode', 'de', ctx).value, 'Schnell');
  assert.deepEqual(resolveRef('facts.settings', 'en', ctx), { block: 'facts.settings' });
  assert.match(resolveRef('ui:options.none', 'en', ctx).problem, /no options.none/);
  assert.match(resolveRef('facts.limits.MAX_OTHER', 'en', ctx).problem, /no limit MAX_OTHER/);
  const withObject = { ...ctx, facts: { ...ctx.facts, limits: { ...ctx.facts.limits, 'LIMITS.maxLines': 200000 } } };
  assert.equal(resolveRef('facts.limits.LIMITS.maxLines', 'de', withObject).value, '200.000');
  assert.match(resolveRef('facts.limits.LIMITS.other', 'en', withObject).problem, /no limit LIMITS.other/);
  assert.match(resolveRef('facts.newTab', 'en', ctx).problem, /no detect/);
  assert.match(resolveRef('tool:nothing', 'en', ctx).problem, /no tool nothing/);
  assert.match(resolveRef('facts.everything', 'en', ctx).problem, /unknown reference/);
  assert.deepEqual(resolveRef('ui:messages.count', 'en', ctx).params, ['count']);
});

test('a message that takes a limit: its parameter filled with the limit’s number, in the page’s language', () => {
  const ctx = ctxOf();
  assert.deepEqual(resolveRef('ui:messages.count count=MAX_INPUT', 'de', ctx), {
    value: '1.048.576 Zeilen',
    params: [],
  });
  assert.equal(resolveRef('ui:messages.count count=MAX_INPUT', 'en', ctx).value, '1,048,576 lines');
  assert.match(resolveRef('ui:messages.count count=MAX_OTHER', 'en', ctx).problem, /no limit MAX_OTHER/);
  assert.match(resolveRef('ui:messages.count max=MAX_INPUT', 'en', ctx).problem, /takes no \{max\}/);
  assert.match(resolveRef('ui:messages.none count=MAX_INPUT', 'en', ctx).problem, /no messages.none/);
  // A year is written without a group separator.
  const years = { ...ctx, facts: { ...ctx.facts, limits: { ...ctx.facts.limits, MIN_YEAR: 1970 } } };
  assert.equal(resolveRef('facts.limits.MIN_YEAR', 'de', years).value, '1970');
  assert.equal(resolveRef('ui:messages.count count=MIN_YEAR', 'en', years).value, '1970 lines');
});

test('the limits of a source: constants, the fields of a LIMITS object of numbers, in source order', () => {
  const source = [
    'export const MAX_INPUT = 1_048_576;',
    'export const LIMITS = {',
    '  liveLines: 20_000, // shown on every change',
    '  maxChars: 8 * 1024 * 1024,',
    '} as const;',
    'export const SETTLE_MS = 300;',
  ].join('\n');
  // Written in powers of 1,024 (`binary`): its words say MiB, not MB.
  assert.deepEqual(limitsIn(source), [
    { name: 'MAX_INPUT', value: 1048576, binary: true },
    { name: 'LIMITS.liveLines', value: 20000 },
    { name: 'LIMITS.maxChars', value: 8388608, binary: true },
    { name: 'SETTLE_MS', value: 300 },
  ]);
  assert.deepEqual(limitsIn('export const LIMITS = { length: 1024, count: 10_000 };'), [
    { name: 'LIMITS.length', value: 1024, binary: true },
    { name: 'LIMITS.count', value: 10000 },
  ]);
  assert.deepEqual(limitsIn('export const MAX_BYTES = 2 ** 20;\nexport const MAX_TEXT = 1_000_000;'), [
    { name: 'MAX_BYTES', value: 1048576, binary: true },
    { name: 'MAX_TEXT', value: 1000000 },
  ]);
  // A range or a name of another constant: the object is not read (its numbers are read where they are written).
  assert.deepEqual(limitsIn('export const LIMITS = {\n  length: { min: 4, max: 128 },\n} as const;'), []);
  assert.deepEqual(limitsIn('export const LIMITS = { words: MAX_WORDS, count: 3 };'), []);
});

test('a limit’s name holds a limit’s word anywhere between underscores; other numbers are not limits', () => {
  const source = [
    'export const COPY_MAX_CHARS = 16 * 1024 * 1024;',
    'export const HORIZON_YEARS = 400;',
    'export const MIN_YEAR = 1970;',
    'export const ALIAS_BUDGET = 1_000_000;',
    'export const SHOW_RESULT_LINES = 200_000;',
    'export const TIME_LIMIT_MS = 15_000;',
    'export const BCRYPT_MAX_BYTES = 72;',
    'export const MAXIMAL = 3;',
    'export const LINE_WIDTH = 80;',
    'export const SPACE = 0x20;',
    'const MAX_HIDDEN = 5;',
  ].join('\n');
  assert.deepEqual(
    limitsIn(source).map(l => `${l.name}=${l.value}`),
    [
      'COPY_MAX_CHARS=16777216',
      'HORIZON_YEARS=400',
      'MIN_YEAR=1970',
      'ALIAS_BUDGET=1000000',
      'SHOW_RESULT_LINES=200000',
      'TIME_LIMIT_MS=15000',
      'BCRYPT_MAX_BYTES=72',
    ],
  );
});

test('a caption’s time on screen: 15 characters a second and a lead of 600 ms', () => {
  assert.equal(readingMs('x'.repeat(30)), 2600);
});

test('a JSON Schema checks a value read from YAML with the JSON Schema tool’s validator', async () => {
  const check = await schemaChecker({ type: 'object', required: ['a'], properties: { a: { const: 1 } } });
  assert.deepEqual(check({ a: 1 }), []);
  assert.deepEqual(
    check({ a: 2 }).map(v => v.at),
    ['/a'],
  );
  assert.equal(check({}).length, 1);
});

test('a documentation in order has no problems', async () => {
  assert.deepEqual(await problemsOf({}), []);
});

test('what fails, named: a word, a marker, a caption, its time, a setting, a value, the schema', async () => {
  const cases = [
    [
      { 'packages/tools/ui/demo/docs/tour.yaml': TOUR.replace('ui:panes.input', 'ui:panes.output') },
      /step paste: ui:panes.output — not found \(locales\/en.json\)/,
    ],
    [
      { 'packages/tools/ui/demo/src/Demo.tsx': 'export const Demo = () => <p>{status}</p>;\n' },
      /step paste \(expect\): doc:status — not found/,
    ],
    [
      { 'packages/tools/ui/demo/docs/page.en.md': PAGE.replace(' {#step.main.paste}', '') },
      /no caption for step main.paste/,
    ],
    [
      { 'packages/tools/ui/demo/docs/tour.yaml': TOUR.replace('hold: 3000', 'hold: 1000') },
      /step main.paste: 30 characters need 2600 ms on screen .* hold is 1000/,
    ],
    [
      { 'packages/tools/ui/demo/docs/page.md': SHARED.replace('    strict: { label: ui:options.strict }\n', '') },
      /the tool declares strict, the page does not say how to show it/,
    ],
    [
      { 'packages/tools/ui/demo/docs/page.md': SHARED.replace(', slow: ui:options.slow', '') },
      /mode: no word for the value "slow"/,
    ],
    [
      {
        'packages/tools/ui/demo/docs/tour.yaml': TOUR.replace(
          '        text: hello\n',
          '        text: hello\n        speed: 3\n',
        ),
      },
      /speed.*not allowed/,
    ],
    [
      { 'packages/tools/ui/demo/docs/page.en.md': PAGE.replace(/description: .*\n/, "description: 'Too short.'\n") },
      /\/description: .*(least|short|minLength)/i,
    ],
    [
      {
        'packages/tools/ui/demo/docs/page.en.md': PAGE.replace(
          '{{facts.summary}}',
          '{{facts.summary}} and {{facts.settings}}',
        ),
      },
      /facts.settings}} is a block: alone on its line/,
    ],
    [
      { 'packages/tools/ui/demo/docs/page.en.md': PAGE.replace('{{ui:panes.input}}', '{{ui:messages.count}}') },
      /takes \{count\}/,
    ],
    [
      { 'packages/tools/ui/demo/docs/page.md': SHARED.replace('poster: pasted', 'poster: nothing') },
      /params.demo: no shot nothing/,
    ],
    [
      {
        'packages/tools/ui/demo/docs/page.md': SHARED.replace(
          '  limits: [MAX_INPUT]\n',
          '  limits: [MAX_INPUT]\n  related: [other]\n',
        ),
      },
      /related.*not allowed/,
    ],
    [
      {
        'packages/tools/ui/demo/docs/page.en.md': PAGE.replace(
          'title: Demo tool for tests',
          'title: Demo tool for tests with a title too long for it',
        ),
      },
      /title: 61 characters with " · DevTab.Dev", the site takes 60/,
    ],
    [
      { 'packages/tools/ui/demo/docs/page.md': `${SHARED}Text in the shared file.\n` },
      /holds the shared front matter only/,
    ],
  ];
  for (const [files, expected] of cases) {
    const problems = await problemsOf(files);
    assert.ok(
      problems.some(p => expected.test(p)),
      `${expected} among ${JSON.stringify(problems)}`,
    );
  }
});

const FAQ = `
## Questions {#faq}

### Why does it say {{logic:nothing to read}}? {#faq.empty}

The input is empty. JSON is defined by [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html).

### How much does it take? {#faq.limit}

Up to {{facts.limits.MAX_INPUT}} characters.

- One item.
`;
const LOGIC = {
  'packages/tools/logic/demo/src/logic.ts':
    "export const EMPTY = 'nothing to read'; // it's said\nconst at = n => `at ${n} chars`;\n",
};

test('the strings of a source: whole literals and the fixed parts of a template, comments skipped', () => {
  assert.deepEqual(
    literalsIn(
      [
        "// don't read 'this'",
        'const a = \'trailing comma\'; /* or "this" */',
        'const b = "say \\"hi\\"";',
        'const c = `nesting deeper than ${MAX} levels`;',
        "const d = `${x ? 'inner' : `deep ${y}`} end`;",
      ].join('\n'),
    ),
    ['trailing comma', 'say "hi"', 'nesting deeper than', 'levels', 'inner', 'deep', 'end'],
  );
});

test('the strings of a source: a quote inside a regular expression literal opens no string', () => {
  assert.deepEqual(
    literalsIn(
      [
        "const HINTS = [[/`/, 'MySQL, MariaDB'], [/['\"]/, 'quotes'], [/[/`]x/g, 'a slash in a class']];",
        "const half = width / 2; const ratio = (a) / b; const s = 'after a division';",
        'const t = () => { return /`/.test(s) ? `yes ${n}` : "no"; };',
        "const u = x ? /'/ : 'after a regex';",
      ].join('\n'),
    ),
    ['MySQL, MariaDB', 'quotes', 'a slash in a class', 'after a division', 'yes', 'no', 'after a regex'],
  );
});

test('the questions: a section of questions with their answers, links out, a translation that asks the same', async () => {
  const s = pageStructure(`# T\n${FAQ}`, 1);
  assert.deepEqual(
    s.faq.questions.map(q => [q.id, q.question, q.answer.split('\n')[0]]),
    [
      [
        'empty',
        'Why does it say {{logic:nothing to read}}?',
        'The input is empty. JSON is defined by [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html).',
      ],
      ['limit', 'How much does it take?', 'Up to {{facts.limits.MAX_INPUT}} characters.'],
    ],
  );
  assert.deepEqual(s.faq.stray, []);
  assert.deepEqual(s.links, [{ text: 'RFC 8259', href: 'https://www.rfc-editor.org/rfc/rfc8259.html', line: 7 }]);
  assert.deepEqual(
    await problemsOf({
      ...LOGIC,
      'packages/tools/ui/demo/docs/page.en.md': `${PAGE}${FAQ}`,
      'packages/tools/ui/demo/docs/page.de.md': `${PAGE}${FAQ}`,
    }),
    [],
  );
  assert.equal(resolveRef('logic:nothing to read', 'de', ctxOf()).value, 'nothing to read');
});

test('a size in MB, KB, МБ or Mo for a limit counted in powers of 1,024 is named; MiB, or a limit as written, is not', () => {
  const limits = [
    { name: 'MAX_INPUT_BYTES', value: 16 * 1024 * 1024, binary: true },
    { name: 'SHOW_BYTES', value: 512 * 1024, binary: true },
    { name: 'MAX_TEXT', value: 5_000_000 },
  ];
  const named = text => byteUnitProblems(text, limits);
  assert.deepEqual(named('Text is larger than 16 MB.'), [
    "16 MB is 16,000,000 bytes, but the limit MAX_INPUT_BYTES is counted in powers of 1,024 (16,777,216): 16 MiB, in this language's words",
  ]);
  for (const text of ['Текст больше 16 МБ.', 'Le texte dépasse 16\u00a0Mo.', 'Größer als 16MB.', 'up to 512 KB'])
    assert.equal(named(text).length, 1, text);
  // Binary units; a decimal size that is a limit as written; a size that is no limit (Data Units writes any).
  for (const text of ['up to 16 MiB', '16 МиБ', '16 Mio', '5 MB of text', '250 MB is 250,000,000 bytes', '1.5 GB'])
    assert.deepEqual(named(text), [], text);
});

test('a size’s unit against its limit: the catalogues in every language, the page, a limit of the page side', async () => {
  const files = {
    'packages/tools/logic/demo/src/logic.ts': 'export const MAX_INPUT_BYTES = 16 * 1024 * 1024;\n',
    'packages/tools/ui/demo/src/reader.ts': 'export const MAX_FILE_BYTES = 50 * 1024 * 1024;\n',
  };
  const ui = said => ({
    en: {
      ...UI.en,
      'messages.text': `Text is larger than 16 ${said}.`,
      'messages.image': `The image is larger than 50 ${said}.`,
    },
    de: {
      ...UI.de,
      'messages.text': `Der Text ist größer als 16 ${said}.`,
      'messages.image': `Das Bild ist größer als 50 ${said}.`,
    },
  });
  const page = said => PAGE.replace('characters.', `characters; a file up to 50 ${said}.`);
  const decimal = await problemsOf(
    { ...files, 'packages/tools/ui/demo/docs/page.en.md': page('MB') },
    { ...ctxOf(), ui: ui('MB') },
  );
  for (const expected of [
    /^messages\.text: 16 MB is 16,000,000 bytes, but the limit MAX_INPUT_BYTES is counted in powers of 1,024/,
    /^messages\.image: 50 MB is 50,000,000 bytes, but the limit MAX_FILE_BYTES is counted in powers of 1,024/,
    /^line \d+: 50 MB is 50,000,000 bytes, but the limit MAX_FILE_BYTES/,
  ])
    assert.ok(
      decimal.some(p => expected.test(p)),
      `${expected} among ${JSON.stringify(decimal)}`,
    );
  assert.equal(decimal.filter(p => /powers of 1,024/.test(p)).length, 5, JSON.stringify(decimal));
  const binary = await problemsOf(
    { ...files, 'packages/tools/ui/demo/docs/page.en.md': page('MiB') },
    { ...ctxOf(), ui: ui('MiB') },
  );
  assert.deepEqual(
    binary.filter(p => /powers of 1,024/.test(p)),
    [],
  );
});

test('what fails in the questions, the links and the numbers, named', async () => {
  const page = text => ({ ...LOGIC, 'packages/tools/ui/demo/docs/page.en.md': `${PAGE}${text}` });
  const cases = [
    [page(FAQ.replace('{{logic:nothing to read}}', '{{logic:nothing at all}}')), /no string "nothing at all"/],
    [page(FAQ.replace('How much does it take?', 'How much it takes')), /\{#faq.limit\}: a question ends with "\?"/],
    [
      page(FAQ.replace('\nUp to {{facts.limits.MAX_INPUT}} characters.\n\n- One item.\n', '\n')),
      /\{#faq.limit\}: no answer/,
    ],
    [
      page(FAQ.replace('## Questions {#faq}\n', '## Questions {#faq}\n\nAn introduction.\n')),
      /holds questions only .*"An introduction."/,
    ],
    [
      page(FAQ.replace('### How much does it take? {#faq.limit}', '### How much does it take?')),
      /holds questions only .*"### How much/,
    ],
    [page(FAQ.replace('## Questions {#faq}', '## Questions')), /unknown marker \{#faq.empty\}/],
    [page(FAQ.replace('{#faq.limit}', '{#faq.empty}')), /\{#faq.empty\} appears twice/],
    [
      page(FAQ.replace('https://www.rfc-editor.org', 'https://example.com')),
      /link to https:\/\/example.com.*first source/,
    ],
    [
      page(FAQ.replace('https://www.rfc-editor.org', 'http://www.rfc-editor.org')),
      /link to http:\/\/www.rfc-editor.org/,
    ],
    [
      page(FAQ.replace('rfc8259.html', 'rfc8259')),
      /link to https:\/\/www.rfc-editor.org\/rfc\/rfc8259: an RFC is linked as/,
    ],
    [page(FAQ.replace('{{facts.limits.MAX_INPUT}}', '1,048,576')), /1,048,576 is the limit MAX_INPUT written by hand/],
    [
      {
        ...page(FAQ),
        'packages/tools/ui/demo/docs/page.de.md': `${PAGE}${FAQ.replace(/\n### How much[\s\S]*$/, '\n')}`,
      },
      /the questions are \{#faq.…\} empty; the en page asks empty, limit/,
    ],
  ];
  for (const [files, expected] of cases) {
    const problems = await problemsOf(files);
    assert.ok(
      problems.some(p => expected.test(p)),
      `${expected} among ${JSON.stringify(problems)}`,
    );
  }
});

const LINKS = `version: 1
categories: [text, numbers]
tools:
  demo:
    category: text
    related:
      other: { en: Another tool. }
      third: { en: A third tool. }
      fourth: { en: A fourth tool. }
`;
const linksCtx = { ...ctxOf(), tools: ['demo', 'other', 'third', 'fourth'] };

test('the links: a category and related tools with reasons, in one file; the export and the lock carry them', async () => {
  const root = workspace({ 'packages/tools/docs/links.yaml': LINKS });
  const checked = await checkDocs(root, 'demo', linksCtx);
  assert.deepEqual(checked.problems, []);
  assert.deepEqual(checked.links, {
    categories: ['text', 'numbers'],
    category: 'text',
    related: [
      { tool: 'other', reason: { en: 'Another tool.' } },
      { tool: 'third', reason: { en: 'A third tool.' } },
      { tool: 'fourth', reason: { en: 'A fourth tool.' } },
    ],
  });
  const lock = lockNow('demo', { ...checked, facts: FACTS, ctx: linksCtx }, null);
  const moved = lockNow(
    'demo',
    { ...checked, links: { ...checked.links, category: 'numbers' }, facts: FACTS, ctx: linksCtx },
    null,
  );
  assert.ok(lockDifferences(moved, lock).some(line => /links changed/.test(line)));
});

test('what fails in the links, named: the schema, a tool without an entry, an unknown tool, itself, a missing reason', async () => {
  const one = async (text, files = {}) =>
    (await checkDocs(workspace({ 'packages/tools/docs/links.yaml': text, ...files }), 'demo', linksCtx)).problems.map(
      p => p.message,
    );
  const cases = [
    [
      await one(LINKS.replace('other: { en: Another tool. }', 'gone: { en: Gone. }')),
      /tools.demo.related: no tool gone/,
    ],
    [await one(LINKS.replace('other: { en: Another tool. }', 'demo: { en: Itself. }')), /names the tool itself/],
    [await one(LINKS.replace('category: text', 'category: colours')), /colours is not one of the categories/],
    [
      await one(LINKS, { 'packages/tools/ui/demo/docs/page.de.md': PAGE }),
      /related.other: no reason in de, a language of its pages/,
    ],
    [await one(LINKS.replace(/tools:\n {2}demo:/, 'tools:\n  someone:')), /tool demo has no entry/],
  ];
  for (const [problems, expected] of cases)
    assert.ok(
      problems.some(p => expected.test(p)),
      `${expected} among ${JSON.stringify(problems)}`,
    );
  const ids = ['demo', 'other', 'third', 'fourth', 'lost'];
  const whole = async text => linksProblems(parse(text), ids);
  assert.ok((await whole(LINKS)).some(p => /tool lost has no entry/.test(p)));
  assert.ok((await whole(LINKS)).some(p => /category numbers has no tool/.test(p)));
  const two = LINKS.replace('      fourth: { en: A fourth tool. }\n', '').replace(
    '      third: { en: A third tool. }\n',
    '',
  );
  assert.ok(
    (await whole(two)).some(p => /related/.test(p)),
    'fewer than 3 related tools',
  );
  assert.ok(
    (await whole(LINKS.replace('A third tool.', 'x'.repeat(91)))).some(p => /third/.test(p)),
    'a long reason',
  );
  assert.ok((await whole(LINKS.replace('    category: text\n', '    category: text\n    color: red\n'))).length > 0);
  assert.ok((await whole(LINKS.replace('other: { en: Another tool. }', 'other: { de: Ein Werkzeug. }'))).length > 0);
});

test('a page in a language whose catalogue lacks a word names the language', async () => {
  const problems = await problemsOf(
    {
      'packages/tools/ui/demo/docs/page.de.md': PAGE.replace('{{ui:panes.input}}', '{{ui:panes.input}} {{ui:only.en}}'),
    },
    { ...ctxOf(), ui: { ...UI, en: { ...UI.en, 'only.en': 'English only' } } },
  );
  assert.ok(
    problems.some(p => /no only.en in the tool’s catalogue \(de\)/.test(p)),
    JSON.stringify(problems),
  );
});

test('the lock: what agrees, and what changed — facts, a caption, the value of a reference', async () => {
  const lockOf = async (files = {}, ctx = ctxOf()) => {
    const root = workspace(files);
    const checked = await checkDocs(root, 'demo', ctx);
    return lockNow('demo', { ...checked, facts: ctx.facts, ctx }, null, { main: { pasted: hash('snapshot') } });
  };
  const accepted = await lockOf();
  assert.deepEqual(lockDifferences(await lockOf(), accepted), []);
  assert.deepEqual(lockDifferences(await lockOf({}, ctxOf({ ...FACTS, limits: { MAX_INPUT: 2048 } })), accepted), [
    'facts changed: rebuild the pages and the pictures; look at the pages',
    'page en, section how: the values it names changed — look',
  ]);
  assert.deepEqual(
    lockDifferences(
      await lockOf({ 'packages/tools/ui/demo/docs/page.en.md': PAGE.replace('Paste: the', 'Paste, and the') }),
      accepted,
    ),
    ['page en, section steps: text changed (its translations are behind)'],
  );
  const changedTour = await lockOf({
    'packages/tools/ui/demo/docs/tour.yaml': TOUR.replace('text: hello', 'text: hi'),
  });
  assert.deepEqual(lockDifferences(changedTour, accepted), ['tour main changed: run the tours and accept']);
  assert.deepEqual(lockDifferences(accepted, null), [
    'no docs.lock.json: run the tours and accept (pnpm tours -- --accept)',
  ]);
});

test('this repository: the facts as the code declares them, and the documented tools pass', async () => {
  const loaded = await loadTools(ROOT, ['json']);
  const ui = { en: flatten(JSON.parse(readFileSync(join(ROOT, 'packages/tools/ui/json/locales/en.json'), 'utf8'))) };
  const facts = factsOf(ROOT, 'json', loaded.json, ui);
  assert.deepEqual(facts.settings[1], { default: 2, field: 'indent', kind: 'oneOf', values: [2, 4, 'tab'] });
  assert.equal(facts.limits.MAX_DEPTH, 1000);
  assert.deepEqual(
    toolLimits(ROOT, 'lines').map(l => l.name),
    ['LIMITS.liveLines', 'LIMITS.liveChars', 'LIMITS.maxLines', 'LIMITS.maxChars', 'SETTLE_MS'],
  );
  assert.equal(facts.detect, true);
  const read = await readAll(ROOT, ['json', 'jwt']);
  for (const id of ['json', 'jwt']) {
    const ctx = {
      facts: read.tools[id].facts,
      ui: read.tools[id].ui,
      kit: read.kit,
      titles: read.titles,
      tools: read.all,
    };
    assert.deepEqual((await checkDocs(ROOT, id, ctx)).problems, [], id);
  }
});
