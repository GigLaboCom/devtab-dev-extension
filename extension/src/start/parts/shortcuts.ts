/** My shortcuts: the sites the user adds on the page — title and address, stored as a setting (row, no permission). */
import { MAX_SHORTCUTS } from '../settings';
import { START_TEXT } from '../text';
import type { RowPart } from '../part';

export const shortcutsPart: RowPart = {
  id: 'shortcuts',
  kind: 'row',
  get title() {
    return START_TEXT.parts.shortcuts.title;
  },
  get description() {
    return START_TEXT.parts.shortcuts.description;
  },
  defaultOn: true,
  permissions: [],
  get empty() {
    return START_TEXT.parts.shortcuts.empty;
  },
  loadAt: 'start',
  // The user's tiles and the add tile while there is room for another.
  reserve: state => state.shortcuts.length + (state.shortcuts.length < MAX_SHORTCUTS ? 1 : 0),
  load: () => import('./shortcuts.run'),
};
