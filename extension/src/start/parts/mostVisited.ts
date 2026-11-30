/** Most visited: Chrome's most visited sites (row, optional `topSites`; read after the first paint). */
import { START_TEXT } from '../text';
import type { RowPart } from '../part';

export const mostVisitedPart: RowPart = {
  id: 'mostVisited',
  kind: 'row',
  get title() {
    return START_TEXT.parts.mostVisited.title;
  },
  get description() {
    return START_TEXT.parts.mostVisited.description;
  },
  defaultOn: false,
  permissions: [
    {
      name: 'topSites',
      optional: true,
      reason: 'the "Most visited" tiles (chrome.topSites), read on the device, never stored',
      warning: 'Read a list of your most frequently visited websites',
    },
  ],
  prompt: 'Read a list of your most frequently visited websites',
  get privacy() {
    return START_TEXT.parts.mostVisited.privacy;
  },
  get empty() {
    return START_TEXT.parts.mostVisited.empty;
  },
  loadAt: 'start',
  load: () => import('./mostVisited.run'),
};
