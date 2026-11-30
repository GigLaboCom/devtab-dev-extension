#!/usr/bin/env node
// The Projects section's stand-in as the build sees it — the pair `projects:<variant>` of DEVTAB_VARIANT, or the root
// extension/src/projects/index.ts as written (extension/build/variants.ts, as scripts/highlighter-config.mjs reads its
// own) — and the words of the demo that only the demo holds, taken from its data and its notice:
//   { "standIn": "<id>", "demo": true | false, "markers": ["ledger-api", "~/work/ledger-api", "Demo Reviewer", …] }
// `demo`: whether the chosen stand-in imports the demo (extension/src/projects/demo/). For scripts/validate-build.sh
// (Check 19): a build with the demo holds every marker, a build without it none. Usage: [DEVTAB_VARIANT=…] node
// scripts/demo-config.mjs
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { at, readDefinitions, ROOT } from './read-definitions.mjs';

const SRC = join(ROOT, 'extension/src');
const config = await readDefinitions(
  `
  import { parseVariants, writtenChoice } from ${at('extension/build/variants.ts')};
  import { DEMO_IDENTITY, DEMO_PROJECTS, DEMO_REMOTE_HOST } from ${at('extension/src/projects/demo/data.ts')};
  import { DEMO_TEXT } from ${at('extension/src/app/projects/demoText.ts')};
  const src = ${JSON.stringify(SRC)};
  export default {
    standIn:
      parseVariants(${JSON.stringify(process.env.DEVTAB_VARIANT ?? '')}, src).get('projects') ??
      writtenChoice(src + '/projects/index.ts'),
    markers: [
      ...DEMO_PROJECTS.flatMap(p => [p.name, p.displayPath, ...p.commits.map(c => c.author)]),
      DEMO_IDENTITY.name,
      DEMO_IDENTITY.email,
      DEMO_REMOTE_HOST,
      DEMO_TEXT.notice,
    ],
  };
`,
  { external: ['node:*'] },
);
const variant = readFileSync(join(SRC, 'projects', `${config.standIn}.ts`), 'utf8');
const demo = /^import [^;]* from '\.\/demo\//m.test(variant);
process.stdout.write(`${JSON.stringify({ standIn: config.standIn, demo, markers: [...new Set(config.markers)] })}\n`);
