// The tool documentation's reading and checking, shared by scripts/tool-docs.mjs (the facts and the checks without a
// browser), scripts/doc-markers.mjs (the markers the tours need) and scripts/e2e-tours.mjs (the tours in the browser).
//
// Where a tool's documentation lives (decision D74 of the developer documents), next to its code, never in the build:
//   packages/tools/ui/<id>/docs/tour.yaml          the tours: steps on the interface's words and markers (tour.schema.json)
//   packages/tools/ui/<id>/docs/page.md            front matter every language shares (Hugo's cascade), no text
//   packages/tools/ui/<id>/docs/page.<code>.md     a language's page: front matter (page.schema.json) and Markdown
//   packages/tools/ui/<id>/docs/fixtures/          files the tours paste or open
//   packages/tools/ui/<id>/docs/snapshots/         the tours' text snapshots, one per shot (scripts/e2e-tours.mjs)
//   packages/tools/ui/<id>/docs/docs.lock.json     what the documentation last agreed with: hashes
//   packages/tools/docs/links.yaml                 every tool's category and related tools with the reason to go
//                                                  there, in one place (links.schema.json)
//
// What a page's Markdown may hold besides text — the references are resolved on the page's language, so a renamed
// button or a changed limit changes every page without a person:
//   {{ui:<key>}}  {{kit:<key>}}       a word of the tool's (or the kit's) catalogue: the name of a control
//   {{ui:<key> max=<NAME>}}           a message of the catalogue that takes a limit: {max} filled with the limit
//                                     {{facts.limits.<NAME>}} is (any parameter, any number of them)
//   {{tool:<id>}}                     another tool's title, a link to its page
//   {{facts.limits.<NAME>}}           a limit of the tool's logic, as a number of the page's language (a year,
//                                     MIN_YEAR, without a group separator; a field
//                                     of its LIMITS object: {{facts.limits.LIMITS.maxLines}})
//   {{facts.defaults.<field>}}        a setting's default, in the words of the page's front matter
//   {{facts.summary}}  {{facts.title}}
//   {{logic:<text>}}                  a string of the tool's logic as it is, in English on every page: the detail the
//                                     shared JSON scanner gives of a syntax error (`trailing comma`), an algorithm's
//                                     name; it must be a whole string literal (or a whole fixed part of a template
//                                     literal) of packages/tools/logic/<id>/src or packages/tools/logic/shared
//   blocks, alone on their line: {{facts.settings}} {{facts.limits}} {{facts.history}} {{facts.newTab}}
//                                {{facts.shortcut}} {{facts.related}} {{facts.checked}} {{media.demo}} {{media.shot.<name>}}
//   [words](https://…)                a link out, only to a first source (LINK_HOSTS: the RFCs, the specifications,
//                                     MDN, json.org); the site marks it nofollow noopener; a link to another tool is
//                                     {{tool:<id>}}; an RFC is https://www.rfc-editor.org/rfc/rfc<number>.html#…
// and markers at the end of a heading or a list item, in Pandoc's attribute manner:
//   ### <title> {#tour.<tour>}                     a tour's title
//   1. <caption> {#step.<tour>.<step>}             a step's caption (every step that is not `silent` has one)
//   - <what it does> {#setting.<field>}            a setting's line in the table {{facts.settings}} builds
//   ## <heading> {#faq}                            the frequently asked questions, nothing in it but questions:
//   ### <question>? {#faq.<id>}                    a question, its answer the text under it (the site's FAQPage);
//                                                  every language asks the source's questions, in its order
// A number a limit of the tool's logic is, written by hand (`262,144`), fails the check: write {{facts.limits.<NAME>}}.
// A size in a decimal unit (`16 MB`, `16 МБ`, `16 Mo`) for a limit written in powers of 1,024 fails too: it is MiB.
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseDocument } from 'yaml';
import { isYear, toolLimits, uiLimits } from './limits.mjs';
import { schemaChecker } from './schema.mjs';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const HERE = dirname(fileURLToPath(import.meta.url));

/** The source language: the English page is the one every other is translated from. */
export const SOURCE = 'en';

/** The implemented languages, as packages/i18n/src/languages.ts lists them (catalogue codes: `pt_BR`). */
export const localesOf = root => {
  const text = readFileSync(join(root, 'packages/i18n/src/languages.ts'), 'utf8');
  const list = /IMPLEMENTED_LOCALE_CODES = \[([^\]]*)\]/.exec(text)?.[1] ?? '';
  return [...list.matchAll(/'([A-Za-z_]+)'/g)].map(m => m[1]);
};

/** Reading time of a caption: characters per second, and a lead for the eye to find the line. */
export const READING = { charsPerSecond: 15, leadMs: 600 };
/**
 * The site's rules for the head of a page (its own tests hold them too): its `<title>` is the page's `title` and
 * `titleSuffix`, at most `title` characters together (and about 580 pixels, which only the site measures).
 */
export const SEO = { title: 60, titleSuffix: ' · DevTab.Dev', description: [120, 160] };

/**
 * Where a page may link out: first sources only (the owner's rule for the tool pages' questions) — the RFCs, the
 * specifications (W3C, ECMA, POSIX at the Open Group, YAML, the WHATWG URL and HTML Standards, Unicode, CommonMark, GitHub
 * Flavored Markdown), MDN, json.org, the SI prefixes at the BIPM, curl's own manual. Over https, nothing else; a link to another tool is `{{tool:<id>}}`.
 */
export const LINK_HOSTS = new Set([
  'www.rfc-editor.org',
  'datatracker.ietf.org',
  'www.iana.org',
  'developer.mozilla.org',
  'www.json.org',
  'ecma-international.org',
  'tc39.es',
  'www.w3.org',
  'pubs.opengroup.org',
  'curl.se',
  'yaml.org',
  'www.bipm.org',
  'url.spec.whatwg.org',
  'html.spec.whatwg.org',
  'www.unicode.org',
  'spec.commonmark.org',
  'github.github.com',
]);
/**
 * The path of an RFC at the RFC Editor: the document itself. `/rfc/rfc8259` answers 301 with its description page
 * (`/info/rfc8259/`), which has no `#section-…` anchors; `/rfc/rfc8259.html` is the document with them.
 */
const RFC_PATH = /^\/rfc\/rfc\d+\.html$/;
/** A Markdown link: `[words](address)` (the site reads the same). */
export const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;
/** A limit smaller than this is a word of everyday text ("2 spaces"), not looked for as a number written by hand. */
const HAND_LIMIT_FROM = 1000;

const PLURAL = new Set(['zero', 'one', 'two', 'few', 'many', 'other']);
const isPlural = value =>
  value !== null &&
  typeof value === 'object' &&
  Object.keys(value).length > 0 &&
  Object.entries(value).every(([k, v]) => PLURAL.has(k) && typeof v === 'string');

/** Sorted keys all the way down: the form every hash is taken of. */
export const canonical = value =>
  Array.isArray(value)
    ? value.map(canonical)
    : value !== null && typeof value === 'object'
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .filter(k => value[k] !== undefined)
            .map(k => [k, canonical(value[k])]),
        )
      : value;

/** The first 16 hex digits of the sha256 of a value's canonical JSON (a string is hashed as it is). */
export const hash = value =>
  createHash('sha256')
    .update(typeof value === 'string' ? value : JSON.stringify(canonical(value)))
    .digest('hex')
    .slice(0, 16);

/** A catalogue as `key.path → message` (a message: a string, or its plural forms). */
export const flatten = (catalogue, prefix = '', out = {}) => {
  for (const [key, value] of Object.entries(catalogue)) {
    if (typeof value === 'string' || isPlural(value)) out[`${prefix}${key}`] = value;
    else if (value && typeof value === 'object') flatten(value, `${prefix}${key}.`, out);
  }
  return out;
};

/** Every catalogue of a `locales/` folder, flattened: `{ en: {…}, ru: {…} }`. */
export const readCatalogues = dir =>
  Object.fromEntries(
    (existsSync(dir) ? readdirSync(dir) : [])
      .filter(f => f.endsWith('.json'))
      .sort()
      .map(f => [f.slice(0, -5), flatten(JSON.parse(readFileSync(join(dir, f), 'utf8')))]),
  );

const bcp47 = code => code.replace(/_/g, '-');
/** A number as the language writes it, Latin digits (packages/i18n's formatNumber). */
export const formatNumber = (n, code) => new Intl.NumberFormat(`${bcp47(code)}-u-nu-latn`).format(n);

/** `{name}` in a message (packages/i18n's PARAMETER). */
export const PARAMETER = /\{([A-Za-z][A-Za-z0-9]*)\}/g;

/** Fills a message as packages/i18n's `fill` does: the plural form by `count`, then each `{name}` given. */
export const fill = (message, params, code) => {
  const text =
    typeof message === 'string'
      ? message
      : ((typeof params?.count === 'number' ? message[new Intl.PluralRules(bcp47(code)).select(params.count)] : null) ??
        message.other);
  if (!params) return text;
  return text.replace(PARAMETER, (all, name) => {
    const value = params[name];
    if (value === undefined) return all;
    return typeof value === 'number' ? formatNumber(value, code) : String(value);
  });
};

/** The tools under `root`: every `packages/tools/ui/<id>` with a definition, by id. */
export const toolIds = root =>
  readdirSync(join(root, 'packages/tools/ui'), { withFileTypes: true })
    .filter(e => e.isDirectory() && existsSync(join(root, 'packages/tools/ui', e.name, 'src/definition.ts')))
    .map(e => e.name)
    .sort();

export const toolDir = (root, id) => join(root, 'packages/tools/ui', id);
export const docsDir = (root, id) => join(toolDir(root, id), 'docs');
const relative = (root, file) => file.slice(root.length + 1);

/**
 * The tools' definitions and saved parameters, read from their TypeScript as the build reads the definitions: one
 * bundle (the esbuild Vite brings), lazy imports not followed. `{ <id>: { definition, settings } }`; `settings` is the
 * list of declared parameters with what each is (`kind`, `values`, `range`, `max`) and its default — `null` with
 * `followsMachine` when the default is read from the machine (the browser's time zone).
 */
export const loadTools = async (root, ids) => {
  const fromExtension = createRequire(join(root, 'extension/package.json'));
  const esbuild = createRequire(fromExtension.resolve('vite'))('esbuild');
  const at = path => JSON.stringify(join(root, path));
  const lines = ids.flatMap((id, i) => {
    const settings = `packages/tools/ui/${id}/src/settings.ts`;
    return [
      `import { definition as d${i} } from ${at(`packages/tools/ui/${id}/src/definition.ts`)};`,
      existsSync(join(root, settings)) ? `import * as s${i} from ${at(settings)};` : `const s${i} = {};`,
    ];
  });
  const entry = `${lines.join('\n')}
const declared = m => Object.values(m).find(v => v && typeof v === 'object' && 'fields' in v && 'schema' in v);
const shape = d => d ? Object.entries(d.fields).map(([field, s]) => ({
  field, kind: s.kind, values: s.values ? [...s.values] : undefined, range: s.range, max: s.max,
  followsMachine: s.followsMachine, default: s.followsMachine ? null : s.default,
})) : [];
export default {
${ids.map((id, i) => `  ${JSON.stringify(id)}: { definition: { ...d${i}, load: undefined }, settings: shape(declared(s${i})) },`).join('\n')}
};`;
  const { outputFiles } = await esbuild.build({
    stdin: { contents: entry, resolveDir: root, loader: 'ts' },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    logLevel: 'silent',
    plugins: [
      {
        name: 'no-lazy-imports',
        setup(build) {
          build.onResolve({ filter: /.*/ }, args =>
            args.kind === 'dynamic-import' ? { path: args.path, external: true } : undefined,
          );
        },
      },
    ],
  });
  const dir = mkdtempSync(join(tmpdir(), 'tool-docs-'));
  try {
    const file = join(dir, 'tools.mjs');
    writeFileSync(file, outputFiles[0].text);
    return (await import(pathToFileURL(file).href)).default;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

/** Words after which a `/` opens a regular expression literal, not a division (`return /a/.test(s)`). */
const REGEX_AFTER_WORDS = new Set(['return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'yield', 'await', 'else', 'do']);

/**
 * The string literals of a TypeScript source, as they read (escapes of quotes and backslashes taken away): whole
 * literals, and the fixed parts of a template literal between its `${…}`, trimmed. Comments are skipped, and so are
 * regular expression literals (a quote inside `/…/` opens no string); a quoted string ends at its line's end.
 */
export const literalsIn = source => {
  const out = [];
  const unescape = s => s.replace(/\\(['"`\\])/g, '$1');
  let i = 0;
  const n = source.length;
  // What came last in the code, to tell a regular expression literal from a division: the last character that is not
  // a space (`)` after a string, a template or a regular expression — they end a value as `)` does), and the word it
  // ends when it ends one.
  let prev = '';
  let word = '';
  let gap = false;
  const identifier = c => /[A-Za-z0-9_$]/.test(c);
  const regexMayStart = () =>
    prev === '' || '(,=:[!&|?{};+-*%<>~^'.includes(prev) || (identifier(prev) && REGEX_AFTER_WORDS.has(word));
  /** Skips a regular expression literal from its `/` to its flags (a `/` in a class `[…]` or escaped ends nothing). */
  const regex = () => {
    let j = i + 1;
    let inClass = false;
    while (j < n && source[j] !== '\n') {
      const c = source[j];
      if (c === '\\') {
        j += 2;
        continue;
      }
      if (inClass) inClass = c !== ']';
      else if (c === '[') inClass = true;
      else if (c === '/') break;
      j++;
    }
    i = j + 1;
    while (i < n && /[a-z]/.test(source[i])) i++;
  };
  /** Code until `}` at depth 0 (a template's `${…}`) or the end. */
  const code = closeAtBrace => {
    let depth = 0;
    while (i < n) {
      const c = source[i];
      if (c === '/' && source[i + 1] === '/') {
        const end = source.indexOf('\n', i);
        i = end < 0 ? n : end;
      } else if (c === '/' && source[i + 1] === '*') {
        const end = source.indexOf('*/', i + 2);
        i = end < 0 ? n : end + 2;
      } else if (c === '/' && regexMayStart()) {
        regex();
        [prev, word] = [')', ''];
      } else if (c === "'" || c === '"') {
        let j = i + 1;
        while (j < n && source[j] !== c && source[j] !== '\n') j += source[j] === '\\' ? 2 : 1;
        if (source[j] === c) out.push(unescape(source.slice(i + 1, j)));
        i = j + 1;
        [prev, word] = [')', ''];
      } else if (c === '`') {
        i++;
        template();
        [prev, word] = [')', ''];
      } else if (c === '{') {
        depth++;
        i++;
        [prev, word] = ['{', ''];
      } else if (c === '}') {
        i++;
        [prev, word] = ['}', ''];
        if (depth === 0 && closeAtBrace) return;
        depth = Math.max(0, depth - 1);
      } else {
        if (/\s/.test(c)) gap = true;
        else {
          word = identifier(c) ? (identifier(prev) && !gap ? word + c : c) : '';
          prev = c;
          gap = false;
        }
        i++;
      }
    }
  };
  const template = () => {
    let part = '';
    while (i < n) {
      const c = source[i];
      if (c === '\\') {
        part += source.slice(i, i + 2);
        i += 2;
      } else if (c === '`') {
        i++;
        break;
      } else if (c === '$' && source[i + 1] === '{') {
        if (part.trim()) out.push(unescape(part).trim());
        part = '';
        i += 2;
        [prev, word] = ['(', ''];
        code(true);
      } else {
        part += c;
        i++;
      }
    }
    if (part.trim()) out.push(unescape(part).trim());
  };
  code(false);
  return out;
};

/** Every string of a tool's logic (`{{logic:…}}`): its own package's sources and the shared ones, tests left out. */
export const logicStrings = (root, id) => {
  const under = dir =>
    existsSync(dir)
      ? readdirSync(dir, { withFileTypes: true }).flatMap(e =>
          e.isDirectory()
            ? e.name === 'node_modules'
              ? []
              : under(join(dir, e.name))
            : /\.ts$/.test(e.name) && !/\.(test|d)\.ts$/.test(e.name)
              ? [join(dir, e.name)]
              : [],
        )
      : [];
  const files = [...under(join(root, 'packages/tools/logic', id, 'src')), ...under(join(root, 'packages/tools/logic/shared'))];
  return new Set(files.flatMap(file => literalsIn(readFileSync(file, 'utf8'))));
};

/** The kit's catalogues (packages/ui/locales), flattened. */
export const kitCatalogues = root => readCatalogues(join(root, 'packages/ui/locales'));

/**
 * The facts of one tool: what its code and its catalogues say, nothing written by hand. `loaded` is its entry of
 * `loadTools`; `ui` its catalogues, flattened.
 */
export const factsOf = (root, id, loaded, ui) => {
  const { definition, settings } = loaded;
  const codes = Object.keys(ui);
  const word = (key, fallback) => Object.fromEntries(codes.map(code => [code, ui[code][key] ?? fallback]));
  return {
    tool: id,
    order: definition.order,
    output: definition.output,
    detect: existsSync(join(toolDir(root, id), 'src/detect.ts')),
    shortcut: definition.shortcut ?? null,
    keywords: definition.keywords,
    title: word('definition.title', definition.title),
    summary: word('definition.summary', definition.summary),
    settings: settings.map(s => canonical(s)),
    limits: Object.fromEntries(toolLimits(root, id).map(l => [l.name, l.value])),
    history: definition.history
      ? {
          kinds: definition.history.kinds.map(k => k.id),
          secretKinds: definition.history.kinds.filter(k => k.secret).map(k => k.id),
        }
      : null,
  };
};

// ---------------------------------------------------------------------------------------------------------------------
// Reading the files

/** A YAML text, parsed; a syntax error says its line. */
export const parseYaml = (text, file) => {
  const doc = parseDocument(text, { prettyErrors: true, uniqueKeys: true });
  if (doc.errors.length > 0) throw new Error(`${file}: ${doc.errors.map(e => e.message).join('; ')}`);
  return doc.toJS();
};

/** A Markdown file with front matter: `{ front, body, bodyLine }` (the body's first line, 1-based). */
export const parseMarkdown = (text, file) => {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!m) return { front: {}, body: text, bodyLine: 1 };
  const front = parseYaml(m[1], file) ?? {};
  if (typeof front !== 'object' || Array.isArray(front)) throw new Error(`${file}: the front matter is not a map`);
  return { front, body: text.slice(m[0].length), bodyLine: m[0].split('\n').length };
};

/** Hugo's cascade: maps merged key by key (the language's value wins), anything else replaced whole. */
export const mergeFront = (shared, own) => {
  const out = { ...shared };
  for (const [key, value] of Object.entries(own)) {
    const base = out[key];
    out[key] =
      value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      base &&
      typeof base === 'object' &&
      !Array.isArray(base)
        ? mergeFront(base, value)
        : value;
  }
  return out;
};

/** Where the links between the tools live. */
export const LINKS_FILE = 'packages/tools/docs/links.yaml';

/** The links between the tools (packages/tools/docs/links.yaml), or null when the file is not there. */
export const readLinks = root => {
  const file = join(root, LINKS_FILE);
  return existsSync(file) ? parseYaml(readFileSync(file, 'utf8'), LINKS_FILE) : null;
};

/** One tool's links as the export gives them: its category, the categories' order, its related tools with reasons. */
export const linksOf = (links, id) => {
  const entry = links?.tools?.[id];
  if (!entry) return null;
  return {
    categories: links.categories,
    category: entry.category,
    related: Object.entries(entry.related ?? {}).map(([tool, reason]) => ({ tool, reason })),
  };
};

/**
 * What is wrong with the links as a whole: the schema, a tool of the repository without an entry (so without a
 * category), an entry for no tool, a category no tool is in. `ids`: every tool of the repository.
 */
export const linksProblems = async (links, ids) => {
  if (!links) return [`no ${LINKS_FILE}: every tool needs its category and related tools there`];
  const problems = [];
  const { links: schema } = await schemas();
  for (const v of schema(links)) problems.push(`${v.at || '/'}: ${v.message}`);
  const tools = links.tools ?? {};
  for (const id of ids) if (!tools[id]) problems.push(`tool ${id} has no entry: no category, no related tools`);
  for (const id of Object.keys(tools)) if (!ids.includes(id)) problems.push(`tools.${id}: no tool ${id}`);
  const used = new Set(Object.values(tools).map(t => t?.category));
  for (const category of links.categories ?? [])
    if (!used.has(category)) problems.push(`category ${category} has no tool`);
  return problems;
};

/** What is wrong with one tool's links: an unknown category or tool, itself, a reason missing in a page's language. */
export const toolLinksProblems = (links, id, { tools, languages }) => {
  const entry = links?.tools?.[id];
  if (!entry) return [`tool ${id} has no entry in ${LINKS_FILE}: no category, no related tools`];
  const problems = [];
  if (!(links.categories ?? []).includes(entry.category))
    problems.push(`tools.${id}.category: ${entry.category} is not one of the categories`);
  for (const [other, reason] of Object.entries(entry.related ?? {})) {
    if (other === id) problems.push(`tools.${id}.related names the tool itself`);
    else if (!tools.includes(other)) problems.push(`tools.${id}.related: no tool ${other}`);
    for (const code of languages)
      if (!reason?.[code]) problems.push(`tools.${id}.related.${other}: no reason in ${code}, a language of its pages`);
  }
  return problems;
};

/** The tool's tours, or null: `{ file, data, fixtures: { <name>: text } }`. */
export const readTour = (root, id) => {
  const file = join(docsDir(root, id), 'tour.yaml');
  if (!existsSync(file)) return null;
  const data = parseYaml(readFileSync(file, 'utf8'), relative(root, file));
  const dir = join(docsDir(root, id), 'fixtures');
  const fixtures = Object.fromEntries(
    (existsSync(dir) ? readdirSync(dir) : []).sort().map(name => [name, readFileSync(join(dir, name), 'utf8')]),
  );
  return { file: relative(root, file), data, fixtures };
};

/** The text a fixture gives a paste: the file without its final line break. */
export const fixtureText = text => text.replace(/\r?\n$/, '');

/**
 * The tours as the site takes them: a paste of a fixture carries the fixture's text as its `text`, as the run pastes it
 * (fixtureText) — the site shows it as the step's worked example, and its live tool pastes it again (the site's
 * src/lib/tools/live.ts, liveReplay). A file a step opens stays a name: the site has no file to open.
 */
export const tourForSite = tours =>
  tours
    ? {
        ...tours.data,
        tours: tours.data.tours.map(tour => ({
          ...tour,
          steps: tour.steps.map(step =>
            step.do === 'paste' && step.fixture && typeof tours.fixtures[step.fixture] === 'string'
              ? { ...step, text: fixtureText(tours.fixtures[step.fixture]) }
              : step,
          ),
        })),
      }
    : null;

/** The tool's pages: `{ shared: { file, front, body } | null, pages: { <code>: { file, front, own, body, bodyLine } } }`. */
export const readPages = (root, id) => {
  const dir = docsDir(root, id);
  const names = existsSync(dir) ? readdirSync(dir).sort() : [];
  const sharedFile = join(dir, 'page.md');
  const shared = existsSync(sharedFile)
    ? {
        file: relative(root, sharedFile),
        ...parseMarkdown(readFileSync(sharedFile, 'utf8'), relative(root, sharedFile)),
      }
    : null;
  const pages = {};
  for (const name of names) {
    const m = /^page\.([A-Za-z_]+)\.md$/.exec(name);
    if (!m) continue;
    const file = relative(root, join(dir, name));
    const read = parseMarkdown(readFileSync(join(dir, name), 'utf8'), file);
    pages[m[1]] = {
      file,
      own: read.front,
      front: mergeFront(shared?.front ?? {}, read.front),
      body: read.body,
      bodyLine: read.bodyLine,
    };
  }
  return { shared, pages };
};

export const readLock = (root, id) => {
  const file = join(docsDir(root, id), 'docs.lock.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
};

export const writeLock = (root, id, lock) =>
  writeFileSync(join(docsDir(root, id), 'docs.lock.json'), `${JSON.stringify(lock, null, 2)}\n`);

// ---------------------------------------------------------------------------------------------------------------------
// The Markdown of a page

const HEADING = /^(#{1,6})\s+(.*?)(?:\s+\{#([A-Za-z0-9_.-]+)\})?\s*$/;
const ITEM = /^(\s*)(?:\d+[.)]|[-*+])\s+(.*)$/;
const ATTRIBUTE = /\s*\{#([A-Za-z0-9_.-]+)\}\s*$/;
/**
 * `ui:<key>` with limits for its parameters: `ui:messages.tooLarge max=MAX_INPUT` — the message with {max} filled by
 * the limit's number in the page's language (the site does the same).
 */
const UI_WITH_LIMITS = /^ui:([A-Za-z0-9_.-]+)((?:\s+[a-z][A-Za-z0-9]*=[A-Z][A-Z0-9_]*(?:\.[a-z][A-Za-z0-9]*)?)+)$/;
export const PLACEHOLDER = /\{\{\s*([^{}]*?)\s*\}\}/g;
const BLOCKS = new Set([
  'facts.settings',
  'facts.limits',
  'facts.history',
  'facts.newTab',
  'facts.shortcut',
  'facts.related',
  'facts.checked',
  'media.demo',
]);

const slug = text =>
  text
    .toLowerCase()
    .replace(/\{\{[^}]*\}\}/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * What a page's Markdown holds: its sections (`## `, the part before the first one is `_top`), the tours' titles, the
 * steps' captions, the settings' lines, the references with their lines, and the markers it does not know.
 */
export const pageStructure = (body, bodyLine = 1) => {
  const lines = body.split(/\r?\n/);
  const out = {
    sections: [],
    tours: {},
    steps: {},
    settings: {},
    refs: [],
    unknown: [],
    repeated: [],
    faq: null,
    links: [],
    texts: [],
  };
  let section = { key: '_top', line: bodyLine, lines: [] };
  /** The question being read, its answer's lines. */
  let question = null;
  const endQuestion = () => {
    if (question) out.faq.questions.push({ ...question, answer: question.answer.join('\n').trim() });
    question = null;
  };
  const close = () => {
    endQuestion();
    out.sections.push({ key: section.key, line: section.line, text: section.lines.join('\n').trim() });
  };
  let fenced = false;
  let item = null;
  const endItem = () => {
    if (!item) return;
    const m = ATTRIBUTE.exec(item.text);
    if (m) {
      const text = item.text.slice(0, m.index).trim();
      const step = /^step\.([a-z][a-zA-Z0-9]*)\.([a-z][a-zA-Z0-9]*)$/.exec(m[1]);
      const setting = /^setting\.([A-Za-z][A-Za-z0-9]*)$/.exec(m[1]);
      const place = step ? out.steps : setting ? out.settings : null;
      const key = step ? `${step[1]}.${step[2]}` : setting?.[1];
      if (!place) out.unknown.push({ marker: m[1], line: item.line });
      else if (place[key]) out.repeated.push({ marker: m[1], line: item.line });
      else place[key] = { text, line: item.line };
    }
    item = null;
  };
  lines.forEach((raw, i) => {
    const line = bodyLine + i;
    if (/^\s*```/.test(raw)) fenced = !fenced;
    if (!fenced) {
      for (const m of raw.matchAll(PLACEHOLDER)) out.refs.push({ ref: m[1], line, alone: raw.trim() === m[0] });
      for (const m of raw.matchAll(LINK)) out.links.push({ text: m[1], href: m[2], line });
      out.texts.push({ text: raw, line });
    }
    const heading = fenced ? null : HEADING.exec(raw);
    if (heading) {
      endItem();
      const [, hashes, text, id] = heading;
      if (hashes === '##') {
        close();
        section = { key: id ?? slug(text), line, lines: [] };
        if (id === 'faq') {
          if (out.faq) out.repeated.push({ marker: id, line });
          else out.faq = { line, questions: [], stray: [] };
        }
      }
      const tour = id && /^tour\.([a-z][a-zA-Z0-9]*)$/.exec(id);
      const asked = id && /^faq\.([a-z][a-z0-9-]*)$/.exec(id);
      if (tour) out.tours[tour[1]] = { title: text, line };
      else if (asked && hashes === '###' && section.key === 'faq' && out.faq?.line === section.line) {
        endQuestion();
        if (out.faq.questions.some(q => q.id === asked[1])) out.repeated.push({ marker: id, line });
        question = { id: asked[1], question: text, line, answer: [] };
      } else if (id && /^(step|setting|faq)\./.test(id)) out.unknown.push({ marker: id, line });
      else if (section.key === 'faq' && hashes !== '##') {
        endQuestion();
        out.faq?.stray.push({ text: raw.trim(), line });
      }
    } else if (!fenced && section.key === 'faq' && out.faq) {
      if (question) question.answer.push(raw);
      else if (raw.trim() !== '') out.faq.stray.push({ text: raw.trim(), line });
    }
    section.lines.push(raw);
    if (fenced || heading) return;
    const listed = ITEM.exec(raw);
    if (listed) {
      endItem();
      item = { text: listed[2], line };
    } else if (item && /^\s+\S/.test(raw)) item.text += ` ${raw.trim()}`;
    else endItem();
  });
  endItem();
  close();
  return out;
};

// ---------------------------------------------------------------------------------------------------------------------
// References

/**
 * Resolves one reference of a page or a tour on language `code`: `{ value }` (words or a number as text), `{ block }`
 * for a block, or `{ problem }`. `ctx`: `{ id, facts, front, ui, kit, titles, tours }` — `titles`: every tool's title
 * by code, `tours` the tool's tours.
 */
export const resolveRef = (ref, code, ctx) => {
  const word = (catalogues, key, where) => {
    const en = catalogues[SOURCE]?.[key];
    if (en === undefined) return { problem: `no ${key} in the ${where} catalogue (${SOURCE})` };
    const own = catalogues[code]?.[key];
    if (own === undefined) return { problem: `no ${key} in the ${where} catalogue (${code})` };
    const text = typeof own === 'string' ? own : own.other;
    return { value: text, message: own, params: [...new Set([...text.matchAll(PARAMETER)].map(m => m[1]))] };
  };
  let m;
  if ((m = /^ui:([A-Za-z0-9_.-]+)$/.exec(ref))) return word(ctx.ui, m[1], `tool’s`);
  if ((m = UI_WITH_LIMITS.exec(ref))) {
    // A message that takes a limit: `{{ui:messages.tooLarge max=MAX_INPUT}}` fills {max} with the limit's number.
    const found = word(ctx.ui, m[1], `tool’s`);
    if (found.problem) return found;
    const given = {};
    for (const [, name, limit] of m[2].matchAll(/([a-z][A-Za-z0-9]*)=(\S+)/g)) {
      if (!(limit in ctx.facts.limits)) return { problem: `the tool's logic has no limit ${limit}` };
      if (!found.params.includes(name)) return { problem: `{{ui:${m[1]}}} takes no {${name}}` };
      given[name] = isYear(limit) ? String(ctx.facts.limits[limit]) : ctx.facts.limits[limit];
    }
    return { value: fill(found.message, given, code), params: found.params.filter(p => !(p in given)) };
  }
  if ((m = /^kit:([A-Za-z0-9_.-]+)$/.exec(ref))) return word(ctx.kit, m[1], `kit’s`);
  if ((m = /^tool:([a-z][a-z0-9-]*)$/.exec(ref)))
    return ctx.titles[m[1]]
      ? { value: ctx.titles[m[1]][code] ?? ctx.titles[m[1]][SOURCE] }
      : { problem: `no tool ${m[1]}` };
  if ((m = /^logic:(.+)$/s.exec(ref))) {
    // Checked where the strings are read (checkDocs gives them); elsewhere (a caption, a hash) the words are the text.
    if (!ctx.strings || ctx.strings.has(m[1])) return { value: m[1] };
    return { problem: `the tool's logic has no string "${m[1]}" (packages/tools/logic/${ctx.id ?? '<id>'}/src, shared)` };
  }
  if (ref === 'facts.summary') return { value: ctx.facts.summary[code] ?? ctx.facts.summary[SOURCE] };
  if (ref === 'facts.title') return { value: ctx.facts.title[code] ?? ctx.facts.title[SOURCE] };
  if ((m = /^facts\.limits\.([A-Z][A-Z0-9_]*(?:\.[a-z][A-Za-z0-9]*)?)$/.exec(ref)))
    return m[1] in ctx.facts.limits
      ? { value: isYear(m[1]) ? String(ctx.facts.limits[m[1]]) : formatNumber(ctx.facts.limits[m[1]], code) }
      : { problem: `the tool's logic has no limit ${m[1]}` };
  if ((m = /^facts\.defaults\.([A-Za-z][A-Za-z0-9]*)$/.exec(ref))) {
    const setting = ctx.facts.settings.find(s => s.field === m[1]);
    if (!setting) return { problem: `the tool has no setting ${m[1]}` };
    if (setting.followsMachine) return { problem: `the default of ${m[1]} is the machine's: no words for it` };
    const key = ctx.front?.params?.settings?.[m[1]]?.values?.[String(setting.default)];
    if (key) return /^(ui|kit):/.test(key) ? resolveRef(key, code, ctx) : { value: key };
    return { value: String(setting.default) };
  }
  if ((m = /^media\.shot\.([a-z][a-z0-9-]*)$/.exec(ref)))
    return shotsOf(ctx.tours).has(m[1]) ? { block: ref } : { problem: `no shot ${m[1]} in the tours` };
  if (ref === 'facts.newTab' && !ctx.facts.detect)
    return { problem: 'the tool has no detect: it does not open from the new tab' };
  if (ref === 'facts.shortcut' && !ctx.facts.shortcut) return { problem: 'the tool has no shortcut' };
  if (ref === 'facts.history' && !ctx.facts.history) return { problem: 'the tool keeps no history' };
  if (ref === 'media.demo' && !ctx.front?.params?.demo) return { problem: 'no params.demo in the front matter' };
  if (BLOCKS.has(ref)) return { block: ref };
  return { problem: `unknown reference {{${ref}}}` };
};

/** The shots of the tours. */
export const shotsOf = tours => new Set((tours?.tours ?? []).flatMap(t => t.steps.map(s => s.shot).filter(Boolean)));

/** A text with its inline references resolved to plain words (a caption as it is read). */
export const plainText = (text, code, ctx) =>
  text.replace(PLACEHOLDER, (all, ref) => {
    const r = resolveRef(ref, code, ctx);
    return r.value ?? all;
  });

/** The references of a tour's targets and expectations, with where each stands. */
export const tourRefs = tours => {
  const out = [];
  /** A parameter's references: a message, or the message of `{ says, with }` and those of its parameters. */
  const parameter = (v, where) => {
    if (typeof v === 'string' && /^(ui|kit):/.test(v)) out.push({ ref: v, where });
    else if (Array.isArray(v)) v.forEach((part, i) => parameter(part, `${where} (part ${i + 1})`));
    else if (v && typeof v === 'object' && typeof v.says === 'string') {
      out.push({ ref: v.says, where });
      params(v.with, where);
    }
  };
  const params = (given, where) => {
    for (const [k, v] of Object.entries(given ?? {})) parameter(v, `${where} (with ${k})`);
  };
  const target = (t, where) => {
    if (!t) return;
    if (typeof t === 'string') return out.push({ ref: t, where });
    if (t.at) out.push({ ref: t.at, where });
    if (t.name) parameter(t.name, `${where} (name)`);
    if (t.in) out.push({ ref: t.in, where: `${where} (in)` });
    params(t.with, where);
  };
  for (const v of tours.env?.volatile ?? []) target(v, 'env.volatile');
  for (const tour of tours.tours ?? [])
    for (const step of tour.steps ?? []) {
      const where = `tour ${tour.id}, step ${step.id}`;
      target(step.at, where);
      target(step.option, `${where} (option)`);
      target(step.focus, `${where} (focus)`);
      for (const e of step.expect ?? []) {
        target(e.at, `${where} (expect)`);
        parameter(e.says, `${where} (says)`);
        params(e.with, where);
      }
    }
  return out;
};

// ---------------------------------------------------------------------------------------------------------------------
// Markers

/** The `data-doc` names the kit gives every tool (packages/ui/src/components/tool-page.tsx). */
export const KIT_MARKERS = ['page', 'options', 'panes'];

const sourcesUnder = dir =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true }).flatMap(e =>
        e.isDirectory()
          ? sourcesUnder(join(dir, e.name))
          : /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)
            ? [readFileSync(join(dir, e.name), 'utf8')]
            : [],
      )
    : [];

/**
 * The `data-doc` markers a tool's source carries: those it writes (`data-doc="status"`), the panes it names
 * (`<ToolPane … doc="result">` → `pane.result`) and the kit's own. Read from the source, no browser: a marker that is
 * written conditionally still counts — the tour's run proves it is there when the step needs it.
 */
export const markersOf = (root, id) => {
  const text = sourcesUnder(join(toolDir(root, id), 'src')).join('\n');
  const own = [...text.matchAll(/data-doc=(?:"([^"]+)"|\{'([^']+)'\}|\{"([^"]+)"\})/g)].map(m => m[1] ?? m[2] ?? m[3]);
  const panes = [...text.matchAll(/<ToolPane\b[^>]*?\sdoc="([^"]+)"/g)].map(m => `pane.${m[1]}`);
  return new Set([...KIT_MARKERS, ...own, ...panes]);
};

/** What a reference of a tour needs and whether it is there: `{ ref, kind, name, ok, why }`. */
export const targetStatus = (ref, { ui, kit, markers }) => {
  const [, kind, name] = /^(ui|kit|doc):(.*)$/.exec(ref) ?? [];
  if (kind === 'ui') return { ref, kind, name, ok: ui[SOURCE]?.[name] !== undefined, why: `locales/${SOURCE}.json` };
  if (kind === 'kit')
    return { ref, kind, name, ok: kit[SOURCE]?.[name] !== undefined, why: `packages/ui/locales/${SOURCE}.json` };
  if (kind === 'doc') return { ref, kind, name, ok: markers.has(name), why: 'data-doc in the tool’s src/ or the kit' };
  return { ref, kind: '?', name: ref, ok: false, why: 'not ui:, kit: or doc:' };
};

// ---------------------------------------------------------------------------------------------------------------------
// The checks without a browser

let checkers;
const schemas = async () => {
  if (checkers) return checkers;
  const tour = JSON.parse(readFileSync(join(HERE, 'tour.schema.json'), 'utf8'));
  const page = JSON.parse(readFileSync(join(HERE, 'page.schema.json'), 'utf8'));
  const complete = page.$defs.complete;
  const whole = {
    ...page,
    required: complete.required,
    properties: {
      ...page.properties,
      params: { ...page.properties.params, required: complete.properties.params.required },
    },
  };
  const links = JSON.parse(readFileSync(join(HERE, 'links.schema.json'), 'utf8'));
  checkers = {
    tour: await schemaChecker(tour),
    page: await schemaChecker(page),
    complete: await schemaChecker(whole),
    links: await schemaChecker(links),
  };
  return checkers;
};

/** The time a caption needs on screen, in milliseconds. */
export const readingMs = text => Math.ceil((text.length / READING.charsPerSecond) * 1000 + READING.leadMs);

/** A number as a catalogue writes it: digits, with group separators (`1,048,576`, `8.388.608`, `5 242 880`) or not. */
const WRITTEN_NUMBER = /\d{1,3}(?:[,.\u00a0\u202f ]\d{3})+(?!\d)|\d+/g;

/**
 * A limit's number written out in a tool's catalogues (`ui`: `{ <code>: { <key>: message } }`, flattened): a message
 * takes it as a parameter filled from the constant (`{max}`), so the words follow the code. The history's `records`
 * and `never` take no parameters (the host shows them before the tool's code loads, extension/src/tools/words.ts), so
 * there a number is written out, and one written with a group separator must be the value of a limit. Returns
 * `[{ code, key, message }]`.
 */
export const catalogueNumberProblems = (ui, limits) => {
  const problems = [];
  const values = new Set(Object.values(limits));
  // By value: a translator may group the digits with a plain space where the language's form has a narrow one.
  const big = new Map();
  for (const [name, value] of Object.entries(limits)) if (value >= HAND_LIMIT_FROM && !big.has(value)) big.set(value, name);
  for (const [code, messages] of Object.entries(ui)) {
    for (const [key, message] of Object.entries(messages)) {
      const history = /^history\.(records|never)$/.test(key);
      const texts = typeof message === 'string' ? [message] : Object.values(message);
      const said = new Set();
      for (const text of texts)
        for (const [written] of text.matchAll(WRITTEN_NUMBER)) {
          const value = Number(written.replace(/\D/g, ''));
          const why = history
            ? /\D/.test(written) && !values.has(value)
              ? `${written} is no limit of the tool's logic: the history's words give a limit's number as the code has it`
              : null
            : big.has(value)
              ? `${written} is the limit ${big.get(value)} written by hand: a parameter ({max}) filled from it`
              : null;
          if (why && !said.has(why)) {
            said.add(why);
            problems.push({ code, key, message: why });
          }
        }
    }
  }
  return problems;
};

/**
 * A size written with a unit of bytes, as the catalogues and pages write it: a number, a space (or none, or a no-break
 * one) and a decimal unit in the words of the six languages — kB, MB, GB, TB, КБ, МБ, Mo …; KiB, МиБ, Mio do not match.
 * The shell's catalogues are held to the same words, after a parameter too (extension/src/i18n/locales.test.ts).
 */
const DECIMAL_SIZE = /(?<![\p{L}\p{N}.,])(\d+(?:[.,]\d+)?)[ \u00a0\u202f]?([KkКMМGГTТ])(?:B|Б|o)(?![\p{L}\p{N}])/gu;
const POWER = { K: 1, k: 1, К: 1, M: 2, М: 2, G: 3, Г: 3, T: 4, Т: 4 };
const BINARY_UNIT = { 1: 'KiB', 2: 'MiB', 3: 'GiB', 4: 'TiB' };

/**
 * A size in `text` written in a decimal unit for a limit counted in powers of 1,024 (`limits`: `[{ name, value,
 * binary }]`, as limits.mjs reads them): `16 MB` where the limit is `16 * 1024 * 1024`. MB is 1,000², so the words say
 * less than the code takes: they must say MiB. A size that is also a limit as written (16,000,000), or no limit at all,
 * is left alone: the Data Units tool writes both kinds. Returns the problems' messages.
 */
export const byteUnitProblems = (text, limits) => {
  const problems = [];
  for (const m of text.matchAll(DECIMAL_SIZE)) {
    const n = Number(m[1].replace(',', '.'));
    const power = POWER[m[2]];
    const said = n * 1000 ** power;
    if (limits.some(l => l.value === said)) continue;
    const limit = limits.find(l => l.binary && l.value === n * 1024 ** power);
    if (limit)
      problems.push(
        `${m[0]} is ${said.toLocaleString('en-US')} bytes, but the limit ${limit.name} is counted in powers of 1,024 ` +
          `(${limit.value.toLocaleString('en-US')}): ${n} ${BINARY_UNIT[power]}, in this language's words`,
      );
  }
  return problems;
};

/** The byte-unit problems of a tool's catalogues (`ui`, flattened by language): `[{ code, key, message }]`. */
export const catalogueUnitProblems = (ui, limits) =>
  Object.entries(ui).flatMap(([code, messages]) =>
    Object.entries(messages).flatMap(([key, message]) => {
      const texts = typeof message === 'string' ? [message] : Object.values(message);
      return [...new Set(texts.flatMap(text => byteUnitProblems(text, limits)))].map(problem => ({
        code,
        key,
        message: problem,
      }));
    }),
  );

/**
 * Everything about one tool's documentation that can be checked without a browser. `ctx`: `{ facts, ui, kit, titles,
 * tools }` (the tools' ids). Returns `{ problems: [{ file, message }], tours, pages, refsUsed }` — `refsUsed`: the
 * catalogue messages the documentation names (English), for the facts' hash.
 */
export const checkDocs = async (root, id, ctx) => {
  const problems = [];
  const say = (file, message) => problems.push({ file, message });
  const codes = localesOf(root);
  const { tour: tourSchema, page: pageSchema, complete } = await schemas();
  let tours = null;
  let pages = { shared: null, pages: {} };
  try {
    tours = readTour(root, id);
  } catch (e) {
    say(`packages/tools/ui/${id}/docs/tour.yaml`, e.message);
  }
  try {
    pages = readPages(root, id);
  } catch (e) {
    say(`packages/tools/ui/${id}/docs/`, e.message);
  }
  const refsUsed = new Set();
  const markers = markersOf(root, id);
  // Every limit of the tool's code, the page side's too, with whether it is counted in powers of 1,024 (MiB, not MB).
  const sized = [...toolLimits(root, id), ...uiLimits(root, id)];
  // The logic's strings, for {{logic:…}}: read here when the caller did not.
  ctx = { ...ctx, id, strings: ctx.strings ?? logicStrings(root, id) };

  // The tours.
  if (tours) {
    const { file, data } = tours;
    for (const v of tourSchema(data)) say(file, `${v.at || '/'}: ${v.message}`);
    if (data?.tool !== id) say(file, `tool is ${JSON.stringify(data?.tool)}, the folder is ${id}`);
    const list = Array.isArray(data?.tours) ? data.tours : [];
    const ids = new Set();
    const shots = new Set();
    for (const tour of list) {
      if (ids.has(tour.id)) say(file, `tour ${tour.id} appears twice`);
      ids.add(tour.id);
      const steps = new Set();
      for (const step of tour.steps ?? []) {
        if (steps.has(step.id)) say(file, `tour ${tour.id}: step ${step.id} appears twice`);
        steps.add(step.id);
        if (step.shot) {
          if (shots.has(step.shot)) say(file, `shot ${step.shot} appears twice`);
          shots.add(step.shot);
        }
        if (step.fixture && !(step.fixture in tours.fixtures))
          say(file, `tour ${tour.id}, step ${step.id}: no docs/fixtures/${step.fixture}`);
      }
    }
    if (list.filter(t => t.film).length > 1) say(file, 'more than one tour is marked film');
    for (const { ref, where } of tourRefs(data ?? {})) {
      const status = targetStatus(ref, { ui: ctx.ui, kit: ctx.kit, markers });
      if (!status.ok) say(file, `${where}: ${ref} — not found (${status.why})`);
      if (status.kind === 'ui' || status.kind === 'kit') refsUsed.add(ref);
    }
  }

  // The pages.
  const { shared } = pages;
  if (shared) {
    for (const v of pageSchema(shared.front)) say(shared.file, `${v.at || '/'}: ${v.message}`);
    if (shared.body.trim() !== '')
      say(shared.file, 'page.md holds the shared front matter only: its text goes into page.<code>.md');
  }
  const languages = Object.keys(pages.pages);
  if (languages.length > 0 && !languages.includes(SOURCE))
    say(`packages/tools/ui/${id}/docs/`, `pages in ${languages.join(', ')} but none in ${SOURCE}, the source`);
  if (shared && languages.length === 0) say(shared.file, `page.md without a page.${SOURCE}.md`);
  for (const [code, page] of Object.entries(pages.pages)) {
    const file = page.file;
    if (!codes.includes(code)) say(file, `${code} is not an implemented language (${codes.join(', ')})`);
    for (const v of pageSchema(page.own)) say(file, `${v.at || '/'}: ${v.message}`);
    for (const v of complete(page.front)) say(file, `merged with page.md: ${v.at || '/'}: ${v.message}`);
    const front = page.front;
    const params = front.params ?? {};
    const refCtx = { ...ctx, front, tours: tours?.data };
    const resolve = (ref, line) => {
      const r = resolveRef(ref, code, refCtx);
      if (r.problem) say(file, `line ${line}: {{${ref}}}: ${r.problem}`);
      if (/^(ui|kit):/.test(ref)) refsUsed.add(ref);
      return r;
    };

    // The video and the shots.
    const tourList = tours?.data?.tours ?? [];
    if (params.demo) {
      const demo = tourList.find(t => t.id === params.demo.tour);
      if (!demo) say(file, `params.demo: no tour ${params.demo.tour}`);
      else if (!demo.film) say(file, `params.demo: tour ${demo.id} is not marked film`);
      if (demo && params.demo.poster && !demo.steps.some(s => s.shot === params.demo.poster))
        say(file, `params.demo: no shot ${params.demo.poster} in tour ${demo.id}`);
    }
    const shots = shotsOf(tours?.data);

    // The settings: every declared one, with words for its values.
    const declared = new Map(ctx.facts.settings.map(s => [s.field, s]));
    const described = params.settings ?? {};
    for (const field of declared.keys())
      if (!(field in described))
        say(file, `params.settings: the tool declares ${field}, the page does not say how to show it (or hide: true)`);
    for (const [field, how] of Object.entries(described)) {
      const setting = declared.get(field);
      if (!setting) {
        say(file, `params.settings: the tool has no setting ${field}`);
        continue;
      }
      if (how.hide) continue;
      if (how.label) resolve(how.label, `params.settings.${field}.label`);
      if (setting.kind === 'oneOf') {
        for (const value of setting.values) {
          const key = how.values?.[String(value)];
          if (!key) say(file, `params.settings.${field}: no word for the value ${JSON.stringify(value)}`);
          else if (/^(ui|kit):/.test(key)) resolve(key, `params.settings.${field}.values`);
        }
        for (const value of Object.keys(how.values ?? {}))
          if (!setting.values.map(String).includes(value))
            say(file, `params.settings.${field}: ${value} is not one of its values`);
      } else if (how.values) say(file, `params.settings.${field}: a ${setting.kind} setting has no list of values`);
      if (how.shot && !shots.has(how.shot)) say(file, `params.settings.${field}: no shot ${how.shot} in the tours`);
    }
    for (const name of params.limits ?? [])
      if (!(name in ctx.facts.limits)) say(file, `params.limits: the tool's logic has no limit ${name}`);

    // The text: references, captions, settings' lines.
    const structure = pageStructure(page.body, page.bodyLine);
    for (const { ref, line, alone } of structure.refs) {
      const r = resolve(ref, line);
      if (r.block && !alone) say(file, `line ${line}: {{${ref}}} is a block: alone on its line`);
      if (r.value !== undefined && r.params?.length)
        say(file, `line ${line}: {{${ref}}} takes ${r.params.map(p => `{${p}}`).join(', ')}: no words without them`);
    }
    for (const { marker, line } of structure.unknown) say(file, `line ${line}: unknown marker {#${marker}}`);
    for (const { marker, line } of structure.repeated) say(file, `line ${line}: {#${marker}} appears twice`);
    for (const tour of tourList) {
      if (!structure.tours[tour.id]) say(file, `no title for tour ${tour.id}: a heading ending {#tour.${tour.id}}`);
      for (const step of tour.steps ?? []) {
        const caption = structure.steps[`${tour.id}.${step.id}`];
        if (step.silent) {
          if (caption) say(file, `line ${caption.line}: step ${tour.id}.${step.id} is silent: no caption`);
          continue;
        }
        if (!caption) {
          say(file, `no caption for step ${tour.id}.${step.id}: a list item ending {#step.${tour.id}.${step.id}}`);
          continue;
        }
        const text = plainText(caption.text, code, refCtx);
        const need = readingMs(text);
        if ((step.hold ?? 0) < need)
          say(
            file,
            `line ${caption.line}: step ${tour.id}.${step.id}: ${text.length} characters need ${need} ms on screen ` +
              `(${READING.charsPerSecond} a second + ${READING.leadMs} ms), hold is ${step.hold ?? 0}`,
          );
      }
    }
    for (const [key, { line }] of Object.entries(structure.steps)) {
      const [tourId, stepId] = key.split('.');
      const tour = tourList.find(t => t.id === tourId);
      if (!tour?.steps.some(s => s.id === stepId)) say(file, `line ${line}: {#step.${key}}: no such step in tour.yaml`);
    }
    for (const [key, { line }] of Object.entries(structure.tours))
      if (!tourList.some(t => t.id === key)) say(file, `line ${line}: {#tour.${key}}: no such tour in tour.yaml`);
    for (const field of Object.keys(described))
      if (declared.has(field) && !described[field].hide && !structure.settings[field])
        say(file, `no line for setting ${field}: a list item ending {#setting.${field}}`);
    for (const [field, { line }] of Object.entries(structure.settings))
      if (!declared.has(field) || described[field]?.hide)
        say(file, `line ${line}: {#setting.${field}}: no such setting on the page`);

    // The questions: each one a question, with an answer; nothing else in their section; the source's, in its order.
    const faq = structure.faq;
    if (faq) {
      if (faq.questions.length === 0) say(file, `line ${faq.line}: {#faq} holds no question: ### <question>? {#faq.<id>}`);
      for (const { text, line } of faq.stray)
        say(file, `line ${line}: the FAQ holds questions only (### <question>? {#faq.<id>} and its answer): "${text}"`);
      for (const q of faq.questions) {
        if (!/[?？]$/.test(plainText(q.question, code, refCtx).trim()))
          say(file, `line ${q.line}: {#faq.${q.id}}: a question ends with "?"`);
        if (q.answer === '') say(file, `line ${q.line}: {#faq.${q.id}}: no answer under the question`);
      }
    }
    if (code !== SOURCE && pages.pages[SOURCE]) {
      const ids = s => (s.faq?.questions ?? []).map(q => q.id).join(', ');
      const source = pageStructure(pages.pages[SOURCE].body, pages.pages[SOURCE].bodyLine);
      if (ids(structure) !== ids(source))
        say(file, `the questions are {#faq.…} ${ids(structure) || 'none'}; the ${SOURCE} page asks ${ids(source) || 'none'}`);
    }

    // Links out: first sources over https only.
    for (const { href, line } of structure.links) {
      let url = null;
      try {
        url = new URL(href);
      } catch {
        // a relative address: not a link out
      }
      if (!url || url.protocol !== 'https:' || !LINK_HOSTS.has(url.host))
        say(
          file,
          `line ${line}: link to ${href}: a page links out only to a first source over https (${[...LINK_HOSTS].join(', ')}); ` +
            'another tool is {{tool:<id>}}',
        );
      else if (url.host === 'www.rfc-editor.org' && !RFC_PATH.test(url.pathname))
        say(
          file,
          `line ${line}: link to ${href}: an RFC is linked as /rfc/rfc<number>.html (the address without .html ` +
            'answers with its description page, where a #section-… anchor leads nowhere)',
        );
    }

    // A limit's number written by hand: it would not follow the code.
    const handLimits = Object.entries(ctx.facts.limits)
      .filter(([, value]) => value >= HAND_LIMIT_FROM)
      .map(([name, value]) => ({ name, forms: [...new Set([String(value), formatNumber(value, SOURCE), formatNumber(value, code)])] }));
    for (const { text, line } of structure.texts) {
      const words = text.replace(PLACEHOLDER, ' ').replace(LINK, ' $1 ').replace(/`[^`]*`/g, ' ');
      for (const { name, forms } of handLimits)
        for (const form of forms) {
          const at = words.indexOf(form);
          if (at >= 0 && !/\d/.test(words[at - 1] ?? '') && !/\d/.test(words[at + form.length] ?? ''))
            say(file, `line ${line}: ${form} is the limit ${name} written by hand: {{facts.limits.${name}}}`);
        }
      for (const problem of byteUnitProblems(words, sized)) say(file, `line ${line}: ${problem}`);
    }
    if (typeof front.title === 'string' && `${front.title}${SEO.titleSuffix}`.length > SEO.title)
      say(
        file,
        `title: ${`${front.title}${SEO.titleSuffix}`.length} characters with "${SEO.titleSuffix}", the site takes ${SEO.title}`,
      );
  }
  // The catalogues: a limit's number in a message is a parameter, not written by hand.
  for (const { code, key, message } of catalogueNumberProblems(ctx.ui ?? {}, ctx.facts.limits))
    say(`packages/tools/ui/${id}/locales/${code}.json`, `${key}: ${message}`);
  // The catalogues: a limit counted in powers of 1,024 is said in MiB, not MB.
  for (const { code, key, message } of catalogueUnitProblems(ctx.ui ?? {}, sized))
    say(`packages/tools/ui/${id}/locales/${code}.json`, `${key}: ${message}`);
  // The tool's links (packages/tools/docs/links.yaml): read here when the caller did not.
  let links = ctx.links;
  if (links === undefined) {
    try {
      links = readLinks(root);
    } catch (e) {
      say(LINKS_FILE, e.message);
      links = null;
    }
  }
  if (links) for (const message of toolLinksProblems(links, id, { tools: ctx.tools, languages })) say(LINKS_FILE, message);
  return { problems, tours, pages, refsUsed: [...refsUsed].sort(), links: linksOf(links, id) };
};

// ---------------------------------------------------------------------------------------------------------------------
// The lock

/** The facts the documentation depends on: the tool's own facts and the words it names, in English. */
export const factsHash = (facts, refsUsed, ctx) =>
  hash({
    facts: { ...facts, keywords: undefined },
    words: Object.fromEntries(
      refsUsed.map(ref => {
        const [kind, key] = [ref.slice(0, ref.indexOf(':')), ref.slice(ref.indexOf(':') + 1).split(/\s/)[0]];
        return [ref, (kind === 'ui' ? ctx.ui : ctx.kit)[SOURCE]?.[key] ?? null];
      }),
    ),
  });

/** A tour's source: its steps, the run's environment and the fixtures it reads. */
export const tourHash = (tours, tour) =>
  hash({
    env: tours.data.env ?? null,
    tour,
    fixtures: Object.fromEntries(
      tour.steps.filter(s => s.fixture).map(s => [s.fixture, tours.fixtures[s.fixture] ?? null]),
    ),
  });

/** A page's hashes: its front matter, and each section's text and the values of its references. */
export const pageHashes = (page, code, ctx) => {
  const structure = pageStructure(page.body, page.bodyLine);
  return {
    front: hash(page.front),
    sections: Object.fromEntries(
      structure.sections.map(section => {
        const refs = [...section.text.matchAll(PLACEHOLDER)].map(m => {
          const r = resolveRef(m[1], code, ctx);
          return [m[1], r.value ?? r.block ?? null];
        });
        return [section.key, { text: hash(section.text), ...(refs.length ? { refs: hash(refs) } : {}) }];
      }),
    ),
  };
};

/**
 * The lock as the documentation stands now: facts, tour sources, pages. `checkpoints` (a tour's shots' text snapshot
 * hashes) come from a run of the tours; kept from `previous` while the tour's source is unchanged.
 */
export const lockNow = (id, { facts, refsUsed, ctx, tours, pages, links = null }, previous = null, checkpoints = null) => {
  const lockTours = {};
  for (const tour of tours?.data?.tours ?? []) {
    const source = tourHash(tours, tour);
    const kept = previous?.tours?.[tour.id]?.source === source ? previous.tours[tour.id].checkpoints : undefined;
    lockTours[tour.id] = { source, checkpoints: checkpoints?.[tour.id] ?? kept ?? {} };
  }
  return {
    version: 1,
    tool: id,
    facts: factsHash(facts, refsUsed, ctx),
    ...(links ? { links: hash(links) } : {}),
    tours: lockTours,
    pages: Object.fromEntries(
      Object.entries(pages.pages).map(([code, page]) => [
        code,
        pageHashes(page, code, { ...ctx, front: page.front, tours: tours?.data }),
      ]),
    ),
  };
};

/**
 * What changed against the lock, in words: `[]` when everything agrees. Each line says what to do — rebuild (the
 * facts or a tour changed), look (a page's referenced values changed), run the tours (no checkpoints yet).
 */
export const lockDifferences = (now, locked) => {
  if (!locked) return ['no docs.lock.json: run the tours and accept (pnpm tours -- --accept)'];
  const out = [];
  if (now.facts !== locked.facts) out.push('facts changed: rebuild the pages and the pictures; look at the pages');
  if (now.links !== locked.links)
    out.push(`links changed (${LINKS_FILE}): look at the related tools; the reasons' translations may be behind`);
  for (const [id, tour] of Object.entries(now.tours)) {
    const was = locked.tours?.[id];
    if (!was) out.push(`tour ${id} is new: run the tours and accept`);
    else if (was.source !== tour.source) out.push(`tour ${id} changed: run the tours and accept`);
    else if (Object.keys(was.checkpoints ?? {}).length === 0)
      out.push(`tour ${id} has no checkpoints: run the tours and accept`);
  }
  for (const id of Object.keys(locked.tours ?? {})) if (!now.tours[id]) out.push(`tour ${id} is gone: accept`);
  for (const [code, page] of Object.entries(now.pages)) {
    const was = locked.pages?.[code];
    if (!was) {
      out.push(`page ${code} is new: accept`);
      continue;
    }
    if (was.front !== page.front) out.push(`page ${code}: front matter changed`);
    for (const [key, section] of Object.entries(page.sections)) {
      const before = was.sections?.[key];
      if (!before) out.push(`page ${code}, section ${key}: new`);
      else if (before.text !== section.text)
        out.push(
          `page ${code}, section ${key}: text changed${code === SOURCE ? ' (its translations are behind)' : ''}`,
        );
      else if (before.refs !== section.refs)
        out.push(`page ${code}, section ${key}: the values it names changed — look`);
    }
    for (const key of Object.keys(was.sections ?? {}))
      if (!page.sections[key]) out.push(`page ${code}, section ${key}: gone`);
  }
  for (const code of Object.keys(locked.pages ?? {})) if (!now.pages[code]) out.push(`page ${code} is gone: accept`);
  return out;
};

/**
 * Everything the checks need, read once: the tools' facts and words. `ids`: the tools to read (all by default; the
 * titles of every tool are read anyway, for `{{tool:…}}`).
 */
export const readAll = async (root, ids = toolIds(root)) => {
  const all = toolIds(root);
  const loaded = await loadTools(root, ids);
  const kit = kitCatalogues(root);
  const titles = Object.fromEntries(
    all.map(id => {
      const ui = readCatalogues(join(toolDir(root, id), 'locales'));
      return [id, Object.fromEntries(Object.entries(ui).map(([code, flat]) => [code, flat['definition.title']]))];
    }),
  );
  const tools = Object.fromEntries(
    ids.map(id => {
      const ui = readCatalogues(join(toolDir(root, id), 'locales'));
      return [id, { ui, facts: factsOf(root, id, loaded[id], ui) }];
    }),
  );
  return { all, kit, titles, tools };
};

/** The tools that have documentation (a docs/ folder). */
export const documentedTools = root => toolIds(root).filter(id => existsSync(docsDir(root, id)));

/** Marks a file as the facts' output (tool-docs/v1/<id>.json): scripts/validate-build.sh looks for it in the build. */
export const GENERATOR = 'devtab tool-docs v1 (scripts/tool-docs.mjs)';
