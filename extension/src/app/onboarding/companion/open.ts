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

import { ONBOARDING_FLAG } from '@src/shared/pages';

export type CompanionPurpose = 'projects' | 'terminal' | 'settings';

const PURPOSES: readonly CompanionPurpose[] = ['projects', 'terminal', 'settings'];
const isCompanionPurpose = (value: unknown): value is CompanionPurpose => PURPOSES.includes(value as CompanionPurpose);

/**
 * What is open now, or null. `at` tells two openings with the same purpose apart; `resume`: opened again on a page
 * reopened after the extension restarted for the companion's port — it goes on at its connect card.
 */
export interface CompanionOnboardingOpen {
  purpose: CompanionPurpose;
  at: number;
  resume?: boolean;
}

let current: CompanionOnboardingOpen | null = null;
let opened = 0;
const listeners = new Set<() => void>();
const tell = (): void => {
  for (const listener of [...listeners]) listener();
};

/** Opens the companion's onboarding for `purpose`; one already open takes the new purpose. */
export const openCompanionOnboarding = (purpose: CompanionPurpose, { resume = false } = {}): void => {
  current = { purpose, at: ++opened, ...(resume && { resume }) };
  tell();
};

/**
 * On a page the service worker opened again after the extension restarted for the companion's port with the onboarding
 * open (src/background/companion/restart.ts, the address's `ONBOARDING_FLAG`): opens it again, at its connect card,
 * and drops the flag from the address. Nothing without the flag.
 */
export const resumeCompanionOnboarding = (win: Pick<Window, 'location' | 'history'>): void => {
  const purpose = new URLSearchParams(win.location.search).get(ONBOARDING_FLAG);
  if (purpose === null) return;
  // The rest of the query as written (`?options` stays `?options`).
  const query = win.location.search
    .slice(1)
    .split('&')
    .filter(part => part !== '' && part.split('=')[0] !== ONBOARDING_FLAG)
    .join('&');
  try {
    win.history.replaceState(
      win.history.state,
      '',
      `${win.location.pathname}${query && `?${query}`}${win.location.hash}`,
    );
  } catch {
    // The address keeps the flag; the onboarding opens all the same.
  }
  if (isCompanionPurpose(purpose)) openCompanionOnboarding(purpose, { resume: true });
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
