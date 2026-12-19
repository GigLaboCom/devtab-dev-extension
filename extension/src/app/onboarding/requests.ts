/**
 * An onboarding asked for on one page of ours and shown by a section that may not be there yet: «Show the introduction
 * again» in Settings → About asks for the projects' onboarding, then opens Projects, which shows it on arrival. As
 * src/shortcuts/intent.ts does for a command: in the page's memory, never in the address (an address only shows —
 * finding F6), taken once.
 */

const asked = new Set<string>();
const listeners = new Set<(id: string) => void>();

/** Asks for an onboarding: its section shows it now if it is there, or when it arrives. */
export const requestOnboarding = (id: string): void => {
  asked.add(id);
  for (const listener of [...listeners]) listener(id);
};

/** Takes the request for `id` if there is one not taken yet. */
export const takeOnboardingRequest = (id: string): boolean => asked.delete(id);

/** Hears every later request; returns the undo. */
export const onOnboardingRequest = (listener: (id: string) => void): (() => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
