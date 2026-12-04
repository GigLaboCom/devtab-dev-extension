// A tool's limits, read from its logic's source: every `export const MAX_…`, `LIVE_…`, `TIMEOUT…` (the names below)
// whose value is a number written out, and the same constants of a shared module (@workspace/tools-shared/<name>) the
// tool's logic imports and names (the JSON scanner's MAX_DEPTH). One reader for scripts/defaults.mjs (the defaults
// document's table of limits) and scripts/tool-docs.mjs (the tool documentation's facts).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const LIMIT =
  /^export const ((?:MAX|LIVE|MIN|SETTLE|DEBOUNCE|DEFAULT_CHUNK|WORD_LIST_SIZE|TIMEOUT|LONG_TIMEOUT)[A-Z_]*) = ([\d\s*+_().-]+);/gm;

/** The limits a source text declares, in its order: `{ name, value }`. */
export const limitsIn = text =>
  [...text.matchAll(LIMIT)].map(m => ({ name: m[1], value: Number(Function(`return ${m[2].replaceAll('_', '')}`)()) }));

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
