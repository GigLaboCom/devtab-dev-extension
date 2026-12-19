/**
 * The development build's variant of seam `OnboardingReset` (./reset.ts): the onboardings' records with their reset
 * under the introductions (./OnboardingRecords.tsx). Only a development build reads it (extension/build/variants.ts,
 * DEVELOPMENT_VARIANTS), or a build of DEVTAB_VARIANT=onboardingReset:devPanel.
 */
import { OnboardingRecords } from './OnboardingRecords';
import type { OnboardingReset } from './reset';

export const devPanel: OnboardingReset = { id: 'devPanel', Panel: OnboardingRecords };
