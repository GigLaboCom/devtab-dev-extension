/**
 * Recently closed: the tabs closed last in this browser, from chrome.sessions (row, optional `sessions` + `tabs`; read
 * after the first paint). An alternative to "Recently opened" — the user may switch on one, the other or both.
 * `sessions` alone returns closed tabs without their address or title, so `tabs` comes with it; Chrome then words the
 * two as one warning. Only this browser's closed tabs: getRecentlyClosed returns those, and getDevices (other signed-in
 * devices) is never called.
 */
import { START_TEXT } from '../text';
import type { RowPart } from '../part';

export const recentlyClosedPart: RowPart = {
  id: 'recentlyClosed',
  kind: 'row',
  get title() {
    return START_TEXT.parts.recentlyClosed.title;
  },
  get description() {
    return START_TEXT.parts.recentlyClosed.description;
  },
  defaultOn: false,
  permissions: [
    {
      name: 'sessions',
      optional: true,
      reason:
        'the "Recently closed" tiles (chrome.sessions.getRecentlyClosed), read only while the switch is on and only to draw the tiles — never stored, logged or sent; other devices are never read',
      warning: null,
    },
    {
      name: 'tabs',
      optional: true,
      reason: 'without it chrome.sessions returns closed tabs with no address or title, so there is nothing to draw',
      warning: 'Read your browsing history',
    },
  ],
  prompt: 'Read your browsing history on all your signed-in devices',
  get privacy() {
    return START_TEXT.parts.recentlyClosed.privacy;
  },
  get empty() {
    return START_TEXT.parts.recentlyClosed.empty;
  },
  loadAt: 'start',
  load: () => import('./recentlyClosed.run'),
};
