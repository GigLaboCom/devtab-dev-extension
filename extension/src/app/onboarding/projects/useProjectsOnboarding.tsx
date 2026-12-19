/**
 * The Projects introduction on the section's page (onboarding-projects): shown by itself at the first visit — once,
 * while it never ended, as the build's seam says (src/onboarding, `useOnboarding(…).start`) —, again from «Show the
 * introduction again» (the section's head, `replay`) or from Settings → About (the frame's request, which
 * `useOnboarding` takes).
 *
 * Where a first visit shows it: the section's home and a project's page — the places the section is opened to look
 * around. Not the page «New project», a scratch file, a file opened from the system or an image from the terminal: the
 * person came there from elsewhere with something to do, and the introduction waits for the next visit (a documented
 * default). Never over another section: it lives in this one and goes with it.
 */
import { projectsOnboardingCards } from './cards';
import { PROJECTS_ONBOARDING } from './id';
import { openCompanionOnboarding } from '../companion/open';
import { OnboardingFrame } from '../OnboardingFrame';
import { useOnboarding } from '../useOnboarding';
import { useEffect } from 'react';
import type { ProjectsOnboardingFacts } from './cards';
import type { ReactElement } from 'react';

export interface ProjectsOnboarding {
  /** The frame while it is shown; null otherwise. */
  frame: ReactElement | null;
  /** «Show the introduction again». */
  replay(): void;
}

export const useProjectsOnboarding = (
  facts: ProjectsOnboardingFacts,
  /** Whether the page shown is one a first visit shows it on (the home, a project's page). */
  firstVisitHere: boolean,
  setUpCompanion: () => void = () => openCompanionOnboarding('projects'),
): ProjectsOnboarding => {
  const intro = useOnboarding(PROJECTS_ONBOARDING);
  const { start, replay } = intro;
  useEffect(() => {
    if (firstVisitHere) start();
  }, [firstVisitHere, start]);
  return {
    frame: intro.shown ? (
      <OnboardingFrame id={PROJECTS_ONBOARDING} cards={projectsOnboardingCards(facts, { setUpCompanion })} />
    ) : null,
    replay,
  };
};
