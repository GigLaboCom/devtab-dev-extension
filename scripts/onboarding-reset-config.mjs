#!/usr/bin/env node
// The onboardings' development panel as the build sees it — seam `OnboardingReset`: the root
// extension/src/onboardingReset/index.ts as written and the pair `onboardingReset:<variant>` of DEVTAB_VARIANT
// (extension/build/variants.ts, as scripts/onboarding-config.mjs reads its own) — and the words only the panel shows
// (extension/src/onboardingReset/devText.ts, DEV_PANEL_MARKERS):
//   { "onboardingReset": "<chosen>", "written": "<the root as written>", "development": "<variant>",
//     "markers": ["Onboarding records (development build)", …] }
// `development`: the variant a development build reads by itself (DEVELOPMENT_VARIANTS). For scripts/validate-build.sh
// (Check 24): the root as written is `none`, and no build it passes holds a marker — a development build (`pnpm dev`)
// or a build of DEVTAB_VARIANT=onboardingReset:devPanel is never one to ship.
// Usage: [DEVTAB_VARIANT=…] node scripts/onboarding-reset-config.mjs
import { join } from 'node:path';
import { at, readDefinitions, ROOT } from './read-definitions.mjs';

const SRC = join(ROOT, 'extension/src');
const config = await readDefinitions(
  `
  import { DEVELOPMENT_VARIANTS, parseVariants, writtenChoice } from ${at('extension/build/variants.ts')};
  import { DEV_PANEL_MARKERS } from ${at('extension/src/onboardingReset/devText.ts')};
  const src = ${JSON.stringify(SRC)};
  const written = writtenChoice(src + '/onboardingReset/index.ts');
  export default {
    onboardingReset: parseVariants(${JSON.stringify(process.env.DEVTAB_VARIANT ?? '')}, src).get('onboardingReset') ?? written,
    written,
    development: DEVELOPMENT_VARIANTS.get('onboardingReset'),
    markers: [...DEV_PANEL_MARKERS],
  };
`,
  { external: ['node:*'] },
);
process.stdout.write(`${JSON.stringify(config)}\n`);
