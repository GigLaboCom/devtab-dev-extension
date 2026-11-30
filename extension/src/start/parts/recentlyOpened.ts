/** Recently opened: the sites opened last, from the browser's history (row, optional `history`; after the first paint). */
import { START_TEXT } from '../text';
import type { RowPart } from '../part';

export const recentlyOpenedPart: RowPart = {
  id: 'recentlyOpened',
  kind: 'row',
  get title() {
    return START_TEXT.parts.recentlyOpened.title;
  },
  get description() {
    return START_TEXT.parts.recentlyOpened.description;
  },
  defaultOn: false,
  permissions: [
    {
      name: 'history',
      optional: true,
      reason:
        'the "Recently opened" tiles (chrome.history.search), read only while the switch is on and only to draw the tiles — never stored, logged or sent; the extension never changes history',
      warning: 'Read and change your browsing history on all your signed-in devices',
    },
  ],
  prompt: 'Read and change your browsing history on all your signed-in devices',
  get privacy() {
    return START_TEXT.parts.recentlyOpened.privacy;
  },
  get empty() {
    return START_TEXT.parts.recentlyOpened.empty;
  },
  loadAt: 'start',
  load: () => import('./recentlyOpened.run'),
};
