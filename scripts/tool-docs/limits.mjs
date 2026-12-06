// A tool's limits, read from its logic's source: every `export const <NAME> = <number written out>;` whose name holds
// one of the words below as a part between underscores (MAX_INPUT, COPY_MAX_CHARS, LIVE_INPUT, TIME_LIMIT_MS,
// ALIAS_BUDGET, HORIZON_YEARS, SHOW_RESULT_LINES, MIN_YEAR …); every field of an `export const LIMITS = { … }` whose
// fields are all numbers written out, named `LIMITS.<field>` (Lines: `LIMITS.maxLines`; an object with a field of
// another kind — a range `{ min, max }`, a name of another constant — is not read: its numbers are read where they are
// written); and the same constants of a shared module (@workspace/tools-shared/<name>) the tool's logic imports and
// names (the JSON scanner's MAX_DEPTH). A number a tool's words or pages give is one of these, so the checks can find it
// written by hand. One reader for scripts/defaults.mjs (the defaults document's table of limits) and
// scripts/tool-docs.mjs (the tool documentation's facts).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const LIMIT = /^export const ([A-Z][A-Z0-9_]*) = ([\d\s*+_().-]+);/gm;
/** The words of a limit's name, each a part of it between underscores. */
export const LIMIT_WORDS = [
  'MAX',
  'MIN',
  'LIVE',
  'SETTLE',
  'DEBOUNCE',
  'CHUNK',
  'SIZE',
  'TIMEOUT',
  'LIMIT',
  'BUDGET',
  'HORIZON',
  'SHOW',
  'YEAR',
];
const isLimitName = name => name.split('_').some(part => LIMIT_WORDS.includes(part));

/** A limit that is a year (`MIN_YEAR`, `MAX_YEAR`): written without a group separator, 1970, never 1,970. */
export const isYear = name => /(?:^|_)YEAR$/.test(name);

/** `export const LIMITS = { … }` (`as const` or not): the object's fields, one level, no braces inside. */
const LIMITS_OBJECT = /^export const (LIMITS) = \{([^{}]*)\}(?: as const)?;/gm;
const NUMBER = /^[\d\s*+_().-]+$/;
const FIELD = /^([A-Za-z_$][A-Za-z0-9_$]*)\s*:\s*(.*)$/s;

const valueOf = written => Number(Function(`return ${written.replaceAll('_', '')}`)());

/**
 * Whether a limit is counted in powers of 1,024, read from how it is written: a power of 1,024 as a factor
 * (`16 * 1024 * 1024`, `1_048_576`, `2 ** 20`). Its words must then say MiB, not MB (byteUnitProblems in lib.mjs).
 */
export const isBinary = written =>
  /(?<![\d_])(?:1024|1_?048_?576|1_?073_?741_?824)(?![\d_])|(?<![\d_])2\s*\*\*\s*(?:10|20|30|40)(?![\d_])/.test(written);

/** A limit as read: `{ name, value }`, and `binary: true` when it is written in powers of 1,024 (isBinary). */
const limitOf = (name, written) =>
  isBinary(written) ? { name, value: valueOf(written), binary: true } : { name, value: valueOf(written) };

/** The fields of a LIMITS object as limits, or none when a field is not a number written out. */
const objectLimits = (name, body) => {
  const fields = body
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '')
    .split(',')
    .map(f => f.trim())
    .filter(Boolean)
    .map(f => FIELD.exec(f));
  if (!fields.length || fields.some(f => !f || !NUMBER.test(f[2].trim()))) return [];
  return fields.map(f => limitOf(`${name}.${f[1]}`, f[2].trim()));
};

/** The limits a source text declares, in its order: `{ name, value }`. */
export const limitsIn = text =>
  [
    ...[...text.matchAll(LIMIT)]
      .filter(m => isLimitName(m[1]))
      .map(m => ({ at: m.index, limits: [limitOf(m[1], m[2])] })),
    ...[...text.matchAll(LIMITS_OBJECT)].map(m => ({ at: m.index, limits: objectLimits(m[1], m[2]) })),
  ]
    .sort((a, b) => a.at - b.at)
    .flatMap(found => found.limits);

/**
 * The limits of tool `id` under `root`: its own (`shared` absent) and those of the shared modules its logic names
 * (`shared` — the module's name), in source order.
 */
export const toolLimits = (root, id) => {
  const dir = join(root, 'packages/tools/logic', id, 'src');
  const sources = existsSync(dir)
    ? readdirSync(dir)
        .filter(f => /\.ts$/.test(f) && !/\.test\.ts$/.test(f))
        .sort()
        .map(f => readFileSync(join(dir, f), 'utf8'))
    : [];
  const own = sources.join('\n');
  const shared = [
    ...new Set(
      sources.flatMap(text => [...text.matchAll(/from '@workspace\/tools-shared\/([a-z-]+)'/g)].map(m => m[1])),
    ),
  ]
    .filter(name => existsSync(join(root, 'packages/tools/logic/shared', `${name}.ts`)))
    .flatMap(name =>
      limitsIn(readFileSync(join(root, 'packages/tools/logic/shared', `${name}.ts`), 'utf8'))
        .filter(limit => new RegExp(`\\b${limit.name}\\b`).test(own))
        .map(limit => ({ ...limit, shared: name })),
    );
  return [...sources.flatMap(limitsIn), ...shared];
};

/**
 * The limits a tool's page side declares (packages/tools/ui/<id>/src, its sources but tests): the size of an image the
 * QR reader takes lives there, beside the code that refuses it. Not part of the facts (the logic's limits are); read by
 * the check that a limit's unit agrees with how it is counted.
 */
export const uiLimits = (root, id) => {
  const dir = join(root, 'packages/tools/ui', id, 'src');
  return existsSync(dir)
    ? readdirSync(dir)
        .filter(f => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
        .sort()
        .flatMap(f => limitsIn(readFileSync(join(dir, f), 'utf8')))
    : [];
};
