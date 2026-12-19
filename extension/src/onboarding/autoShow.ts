/**
 * Seam `OnboardingAutoShow` (AGENTS.md, "Replaceable Behavior") — whether a section's onboarding shows by itself the
 * first time the person opens the section (src/app/onboarding: the projects' and the terminal's; the companion's opens
 * only when asked). Chosen at build time by the root ./index.ts:
 *
 *   firstVisit  the default, every build people get: the first visit shows it, once; nothing is read for it
 *   onRequest   only when asked («Show the introduction again», «Set up the companion»): the checks' builds
 *               (scripts/e2e-check.mjs and every build a step makes), whose steps open the sections in fresh profiles
 *               and would otherwise meet a dialog that holds the focus. One stored switch, `onboarding.autoShow`
 *               in chrome.storage.local, turns the first visit back on for the onboardings' own checks; only this
 *               variant reads it (scripts/validate-build.sh, Check 23)
 *
 * Asynchronous from the first day: a variant may read a stored switch.
 */
export interface OnboardingAutoShow {
  readonly id: string;
  /** Whether a section's first visit shows its onboarding by itself. */
  firstVisit(): Promise<boolean>;
}
