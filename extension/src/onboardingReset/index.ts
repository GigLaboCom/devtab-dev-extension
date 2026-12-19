/**
 * The composition root of seam `OnboardingReset` (./reset.ts): what Settings → About adds under the introductions.
 * Every build people get adds nothing (./none.ts). A development build (`pnpm dev`: CLI_CEB_DEV=true) reads `devPanel`
 * by itself, without editing this file (extension/build/variants.ts, DEVELOPMENT_VARIANTS); any other build of it:
 * DEVTAB_VARIANT=onboardingReset:devPanel (extension/vite.config.ts). scripts/validate-build.sh, Check 24, holds this
 * line to `none` and every build it passes to none of the panel's words.
 */
export { none as onboardingReset } from './none';
