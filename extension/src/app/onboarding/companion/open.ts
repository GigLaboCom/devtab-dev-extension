/**
 * The way into the companion's onboarding from anywhere on the main page: `openCompanionOnboarding(purpose)` — what
 * Projects and Terminal call where they need the companion («Set up the companion»), what Settings → Projects &
 * Companion and Settings → About call. The onboarding opens over the section the person is in (../OnboardingHost.tsx,
 * mounted by the shell) and closes back into it: the person returns where they came from, focus too.
 *
 *   projects   connect, then add a project (a folder of a git repository)
 *   terminal   connect, then allow the terminal on this computer (`devtab terminal allow`)
 *   settings   connect; where to go next
 *
 * Light on purpose: no React, no onboarding's code — the host loads that when it first opens. A page without the host
 * (the terminal page in its frame) asks its parent page instead (C's way: the terminal's own message to the section).
 */

export type CompanionPurpose = 'projects' | 'terminal' | 'settings';

/** What is open now, or null. `at` tells two openings with the same purpose apart. */
export interface CompanionOnboardingOpen {
  purpose: CompanionPurpose;
  at: number;
}

let current: CompanionOnboardingOpen | null = null;
let opened = 0;
const listeners = new Set<() => void>();
const tell = (): void => {
  for (const listener of [...listeners]) listener();
};

/** Opens the companion's onboarding for `purpose`; one already open takes the new purpose. */
export const openCompanionOnboarding = (purpose: CompanionPurpose): void => {
  current = { purpose, at: ++opened };
  tell();
};

/** Closes it (the onboarding itself, once its outcome is written). */
export const closeCompanionOnboarding = (): void => {
  if (current === null) return;
  current = null;
  tell();
};

/** What is open now — for `useSyncExternalStore`. */
export const companionOnboarding = (): CompanionOnboardingOpen | null => current;

/** Hears every opening and closing; returns the undo. */
export const onCompanionOnboarding = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
