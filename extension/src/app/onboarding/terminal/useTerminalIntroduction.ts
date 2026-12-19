/**
 * The terminal's introduction, shown by itself — the one hook its first visit goes through. The section calls it with
 * whether it is shown: while it is, the introduction starts (`useOnboarding('terminal').start()` — once, while it never
 * ended, as the build's seam `OnboardingAutoShow` says: always in the builds people get, only on request in the e2e
 * suite's builds); hidden under another section (step 25) it is not drawn, and it is back when the section is. Not on
 * install, not over another section: only the Terminal section's own page calls it.
 *
 * `replay()` shows it again whatever the record says (the terminal's help, Settings → About through ./entry.ts).
 */
import { useOnboarding } from '../useOnboarding';
import { useEffect } from 'react';
import type { OnboardingState } from '../useOnboarding';

/** The introduction's id: the key of its record in chrome.storage.local `onboarding`. */
export const TERMINAL_ONBOARDING = 'terminal';

export const useTerminalIntroduction = (shown: boolean): OnboardingState => {
  const introduction = useOnboarding(TERMINAL_ONBOARDING);
  const { start } = introduction;
  useEffect(() => {
    if (shown) start();
  }, [shown, start]);
  return introduction;
};
