#!/usr/bin/env node
// The onboardings' first visit as the build sees it — seam `OnboardingAutoShow`: the pair `onboarding:<variant>` of
// DEVTAB_VARIANT, or the root extension/src/onboarding/index.ts as written (extension/build/variants.ts, as
// scripts/demo-config.mjs reads its own) — and the stored switch only the checks' variant reads:
//   { "onboarding": "<chosen>", "written": "<the root as written>", "reads": true | false, "markers": ["onboarding.autoShow"] }
// `reads`: whether the chosen variant's file reads the switch (`onRequest`, the checks' builds). For
// scripts/validate-build.sh (Check 23): the root as written is `firstVisit` — the store build shows each section's
// onboarding at its first visit —, a build of a variant that reads the switch holds the key, any other build — the store
// build — holds it in no file.
// Usage: [DEVTAB_VARIANT=…] node scripts/onboarding-config.mjs
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { at, readDefinitions, ROOT } from './read-definitions.mjs';

const SRC = join(ROOT, 'extension/src');
const config = await readDefinitions(
  `
  import { parseVariants, writtenChoice } from ${at('extension/build/variants.ts')};
  import { AUTO_SHOW_KEY } from ${at('extension/src/onboarding/onRequest.ts')};
  const src = ${JSON.stringify(SRC)};
  const written = writtenChoice(src + '/onboarding/index.ts');
  export default {
    onboarding: parseVariants(${JSON.stringify(process.env.DEVTAB_VARIANT ?? '')}, src).get('onboarding') ?? written,
    written,
    markers: [AUTO_SHOW_KEY],
  };
`,
  { external: ['node:*'] },
);
const files = ['ts', 'tsx'].map(ext => join(SRC, 'onboarding', `${config.onboarding}.${ext}`));
const variant = files.map(file => {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return '';
  }
});
const reads = variant.some(text => /\bAUTO_SHOW_KEY\b/.test(text));
process.stdout.write(`${JSON.stringify({ ...config, reads })}\n`);
