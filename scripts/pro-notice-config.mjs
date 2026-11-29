#!/usr/bin/env node
// The Pro notices as the build sees them — the pair `proNotice:<variant>` of DEVTAB_VARIANT, or the root
// extension/src/proNotice/index.ts as written (extension/build/variants.ts, as scripts/demo-config.mjs reads its own) —
// and the words only the popover variant shows, taken from its text module (extension/src/proNotice/popoverText.ts):
//   { "proNotice": "<id>", "popover": true | false, "markers": ["The tool history is part of Pro.", …] }
// `popover`: whether the chosen variant imports the popover's words. For scripts/validate-build.sh (Check 20): a build of
// the popover holds every marker, any other build none — so a default build carries none of the popover's code or
// words. Markers are the static sentences and the action's label (the button's word «Pro» is too short to tell).
// Usage: [DEVTAB_VARIANT=…] node scripts/pro-notice-config.mjs
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { at, readDefinitions, ROOT } from './read-definitions.mjs';

const SRC = join(ROOT, 'extension/src');
const config = await readDefinitions(
  `
  import { parseVariants, writtenChoice } from ${at('extension/build/variants.ts')};
  import { POPOVER_TEXT } from ${at('extension/src/proNotice/popoverText.ts')};
  const src = ${JSON.stringify(SRC)};
  export default {
    proNotice:
      parseVariants(${JSON.stringify(process.env.DEVTAB_VARIANT ?? '')}, src).get('proNotice') ??
      writtenChoice(src + '/proNotice/index.ts'),
    markers: [
      POPOVER_TEXT.action,
      ...Object.values(POPOVER_TEXT.features).flatMap(f => [f.about, f.sentence]),
    ],
  };
`,
  { external: ['node:*'] },
);
const files = ['ts', 'tsx'].map(ext => join(SRC, 'proNotice', `${config.proNotice}.${ext}`));
const variant = files.map(file => {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return '';
  }
});
const popover = variant.some(text => /^import [^;]* from '\.\/popoverText';$/m.test(text));
process.stdout.write(
  `${JSON.stringify({ proNotice: config.proNotice, popover, markers: [...new Set(config.markers)] })}\n`,
);
