/**
 * The Projects introduction in Settings → About (../entries.ts): «Show the introduction again» asks for it and opens
 * Projects, whose page shows it on arrival (./useProjectsOnboarding.tsx, `useOnboarding`). Named after the section, as
 * the sidebar names it. Nothing of the cards is imported here: Settings carries the entries, not the onboardings.
 */
import { PROJECTS_ONBOARDING } from './id';
import { go, routeHash } from '../../route';
import { requestOnboarding } from '../requests';
import { START_TEXT } from '@src/start/text';
import type { OnboardingEntry } from '../entries';

export const entry: OnboardingEntry = {
  id: PROJECTS_ONBOARDING,
  order: 2,
  title: () => START_TEXT.places.projects.title,
  replay: () => {
    requestOnboarding(PROJECTS_ONBOARDING);
    go(routeHash({ section: 'projects' }));
  },
};
