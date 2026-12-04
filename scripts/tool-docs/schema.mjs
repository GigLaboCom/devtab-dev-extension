// Checks a value read from YAML against a JSON Schema with the JSON Schema tool's own validator
// (@workspace/tool-logic-json-schema: draft 2020-12, held to the official test suite), bundled once per process with the
// esbuild Vite brings. No validator library of its own: the tool that ships is the one that checks the tours and pages.
//
//   const check = await schemaChecker(schemaObject);
//   check(value) → [{ at: '/tours/0/steps/1', message: '…' }, …]   (empty: valid)
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const esbuild = createRequire(createRequire(join(ROOT, 'extension/package.json')).resolve('vite'))('esbuild');

let engine;

/** The validator's two functions, bundled from the workspace's TypeScript (once). */
const load = async () => {
  if (engine) return engine;
  const at = path => JSON.stringify(join(ROOT, path));
  const { outputFiles } = await esbuild.build({
    stdin: {
      contents: `export { compileSchemas, checkDocument } from ${at('packages/tools/logic/json-schema/src/index.ts')};
                 export { parseJsonTree } from ${at('packages/tools/logic/shared/json-scan.ts')};`,
      resolveDir: ROOT,
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'neutral',
    logLevel: 'silent',
  });
  const dir = mkdtempSync(join(tmpdir(), 'tool-docs-schema-'));
  try {
    const file = join(dir, 'schema.mjs');
    writeFileSync(file, outputFiles[0].text);
    engine = await import(pathToFileURL(file).href);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return engine;
};

/** The deepest causes of a violation (a `oneOf` names why each branch failed): the ones a person can act on. */
const leaves = v => (v.causes?.length ? v.causes.flatMap(leaves) : [v]);

/** A checker for `schema` (a parsed JSON Schema); throws when the schema itself has problems. */
export const schemaChecker = async schema => {
  const { compileSchemas, checkDocument, parseJsonTree } = await load();
  const compiled = compileSchemas(JSON.stringify(schema), [], '2020-12');
  if (!compiled.ok) throw new Error(`the schema is not JSON: ${JSON.stringify(compiled.error)}`);
  if (compiled.problems.length > 0)
    throw new Error(`the schema has problems: ${compiled.problems.map(p => `${p.instanceLocation} ${p.message}`)}`);
  return value => {
    const text = JSON.stringify(value);
    const tree = parseJsonTree(text);
    if (!tree.ok) return [{ at: '', message: 'not a JSON value' }];
    const result = checkDocument(compiled.compiled, tree.tree, text, {
      formats: false,
      maxViolations: 50,
      maxCauses: 20,
    });
    if (!result.ok) return [{ at: '', message: result.message }];
    const seen = new Set();
    return result.violations
      .flatMap(leaves)
      .map(v => ({ at: v.instanceLocation, message: v.message }))
      .filter(({ at, message }) => !seen.has(`${at} ${message}`) && seen.add(`${at} ${message}`));
  };
};
