/** The terminal's introduction in Settings → About (../entries.ts): shown again over the Terminal section, opened first. */
import { go, routeHash } from '../../route';
import { requestOnboarding } from '../requests';
import { START_TEXT } from '@src/start/text';
import type { OnboardingEntry } from '../entries';

export const entry: OnboardingEntry = {
  id: 'terminal',
  order: 3,
  title: () => START_TEXT.places.terminal.title,
  replay: () => {
    requestOnboarding('terminal');
    go(routeHash({ section: 'terminal' }));
  },
};
