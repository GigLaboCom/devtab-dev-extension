/**
 * Seam `OnboardingReset` (AGENTS.md, "Replaceable Behavior") — what a build adds under Settings → About → Introductions
 * for whoever works on the onboardings. «Show the introduction again» shows an onboarding and keeps its record, so a
 * real first visit cannot be seen twice; the development build adds each onboarding's record and a reset that removes
 * it, so the next visit to the section shows the onboarding by itself again (as VoxWrite's Development tab does,
 * docs/research/voxwrite-onboarding.md). Chosen at build time by the root ./index.ts:
 *
 *   none      the default, every build people get: nothing
 *   devPanel  the development build (`pnpm dev`, CLI_CEB_DEV=true, named «… (Dev)»), which reads it by itself
 *             (extension/build/variants.ts, DEVELOPMENT_VARIANTS): the records, «Reset», «Reset all» and the checks'
 *             switch `onboarding.autoShow` (./OnboardingRecords.tsx). No build scripts/validate-build.sh passes holds
 *             its code or its words (Check 24)
 */
import type { OnboardingEntry } from '../app/onboarding/entries';
import type { ReactNode } from 'react';

export interface OnboardingResetProps {
  /** The onboardings Settings → About lists (../app/onboarding/entries.ts), in their order. */
  readonly entries: readonly OnboardingEntry[];
}

export interface OnboardingReset {
  readonly id: string;
  /** What Settings → About draws under the introductions; null: nothing. */
  readonly Panel: ((props: OnboardingResetProps) => ReactNode) | null;
}
