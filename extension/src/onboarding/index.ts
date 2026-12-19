/**
 * The composition root of the onboardings' first visit — seam `OnboardingAutoShow` (./autoShow.ts): whether a section's
 * onboarding shows by itself the first time the section opens. Every build people get shows it (./firstVisit.ts); the
 * checks' builds show it only when asked (./onRequest.ts) — a build of it without editing this file:
 * DEVTAB_VARIANT=onboarding:onRequest (extension/vite.config.ts), which scripts/e2e-check.mjs adds to every build it
 * and its steps make (`checksVariant` in scripts/e2e-helpers.mjs). The unit tests read `onRequest` too
 * (extension/vitest.config.ts): import the root by its name, `@src/onboarding`, never by a relative path.
 */
export { firstVisit as autoShow } from './firstVisit';
