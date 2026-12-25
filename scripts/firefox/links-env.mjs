// The .env of the source archive (scripts/firefox/package.sh): every editable key of .example.env with the value a build
// here would read — the environment's, else .env's, else the example's. An empty value stays empty: no such link.
//
//   node scripts/firefox/links-env.mjs
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** The `CEB_*` lines of an .env file. */
const keysOf = file =>
  existsSync(file)
    ? Object.fromEntries(
        readFileSync(file, 'utf8')
          .split('\n')
          .filter(line => /^CEB_[A-Z0-9_]+=/.test(line))
          .map(line => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
      )
    : {};

const example = keysOf(join(ROOT, '.example.env'));
const local = keysOf(join(ROOT, '.env'));

console.log('# The product’s links of the submitted build. They are part of the built files: keep them as they are.');
console.log('CLI_CEB_DEV=false\nCLI_CEB_FIREFOX=false\n');
for (const [key, value] of Object.entries(example)) console.log(`${key}=${process.env[key] ?? local[key] ?? value}`);
