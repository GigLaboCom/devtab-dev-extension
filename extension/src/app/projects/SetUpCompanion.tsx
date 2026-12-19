/**
 * «Set up the companion» where Projects needs the companion (onboarding, «Переход в онбординг компаньона»): the
 * connection bar while it says how to get one (no permission, not installed, not set up) and the list's empty places
 * (no companion, none of its folders yet). It opens the companion's onboarding with the purpose `projects` — connect,
 * then add a folder —, which brings the person back here. «How to install the companion» stays beside it.
 */
import { openCompanionOnboarding } from '../onboarding/companion/open';
import { ONBOARDING_TEXT } from '../onboarding/text';
import { Button } from '@workspace/ui/button';
import type { ReactElement } from 'react';

export const SetUpCompanion = ({
  open = openCompanionOnboarding,
}: {
  /** The companion's onboarding (tests give their own). */
  open?: (purpose: 'projects') => void;
}): ReactElement => (
  <Button size="sm" variant="outline" data-set-up-companion="projects" onClick={() => open('projects')}>
    {ONBOARDING_TEXT.companion.setUp}
  </Button>
);
