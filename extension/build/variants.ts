import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Variants of composition roots (DEVTAB_VARIANT) as the build reads them — shared by the build's own override
 * (vite.config.ts, variantOverride) and the manifest, which Vite loads before any plugin exists
 * (./licenceOrigin.ts). `<part>:<variant>[,<part>:<variant>…]` names, for each part, the variant its root
 * src/<part>/index.ts reads instead of the one written there.
 */

/** A root's one line of choice: `export { <variant> as <name> } from './<variant>';`. */
export const ROOT_LINE = /^export \{ (\w+) as (\w+) \} from '\.\/(\w+)';$/m;

/**
 * Parts whose variant is chosen outside the sources, with no root in src/: `terminalCore`, the core of the ready
 * terminal module the build installs (packages/terminal-wasm/scripts/sync.sh reads the pair; without it, the default
 * of packages/terminal-wasm/manifest.json).
 */
export const OUTSIDE_PARTS: ReadonlySet<string> = new Set(['terminalCore']);

/**
 * Part → variant from DEVTAB_VARIANT; empty when unset. A pair that is not two words of letters, a part named twice or
 * a part without a root (other than the OUTSIDE_PARTS) is an error.
 */
export const parseVariants = (spec: string | undefined, srcDir: string): ReadonlyMap<string, string> => {
  const variants = new Map<string, string>();
  if (!spec) return variants;
  for (const pair of spec.split(',')) {
    const [part, variant, extra] = pair.split(':');
    if (!part || !variant || extra !== undefined || !/^[A-Za-z]+$/.test(part) || !/^[A-Za-z]+$/.test(variant))
      throw new Error(`DEVTAB_VARIANT is <part>:<variant>[,<part>:<variant>…] (edition:fixedFree), not "${spec}"`);
    if (variants.has(part)) throw new Error(`DEVTAB_VARIANT names the part "${part}" twice: "${spec}"`);
    const root = resolve(srcDir, part, 'index.ts');
    if (!OUTSIDE_PARTS.has(part) && !existsSync(root))
      throw new Error(`DEVTAB_VARIANT: there is no composition root ${root}`);
    variants.set(part, variant);
  }
  return variants;
};

/**
 * What a development build (`pnpm dev`, `pnpm dev:demo`: CLI_CEB_DEV=true, the build named «… (Dev)», ./localName.ts)
 * reads by itself, part → variant: the development tools no other build carries — the onboardings' records and their
 * reset (src/onboardingReset; scripts/validate-build.sh, Check 24, fails any build that holds it).
 */
export const DEVELOPMENT_VARIANTS: ReadonlyMap<string, string> = new Map([['onboardingReset', 'devPanel']]);

/**
 * DEVTAB_VARIANT as a build reads it: `spec` as given, and in a development build each part of DEVELOPMENT_VARIANTS
 * that `spec` does not name (a pair given wins). Any other build: `spec` untouched.
 */
export const withDevelopmentVariants = (spec: string | undefined, development: boolean): string | undefined => {
  if (!development) return spec;
  const named = new Set((spec ?? '').split(',').map(pair => pair.split(':')[0]));
  const added = [...DEVELOPMENT_VARIANTS]
    .filter(([part]) => !named.has(part))
    .map(([part, variant]) => `${part}:${variant}`);
  return [spec, ...added].filter(Boolean).join(',') || undefined;
};

/** The variant a root names as written. */
export const writtenChoice = (root: string): string => {
  const found = ROOT_LINE.exec(readFileSync(root, 'utf-8'));
  if (!found) throw new Error(`${root}: no "export { … as … } from './…';" line`);
  return found[1];
};
