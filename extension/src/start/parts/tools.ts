/** Tools: our sections and tools, the ones used last first (row, no permission). */
import { START_TEXT } from '../text';
import { MAX_TILES } from '../tileSources';
import type { RowPart } from '../part';
import type { Place } from './deps';

/**
 * The places the row shows: all but "Tools" and "Settings" — the field and the page's corner lead there — and the
 * Terminal section, which has no tile of its own (the field and the sidebar find it).
 */
const NO_TILE: ReadonlySet<string> = new Set(['tools', 'settings', 'terminal']);

export const tilePlaces = (destinations: readonly Place[]): Place[] => destinations.filter(d => !NO_TILE.has(d.id));

export const toolsPart: RowPart = {
  id: 'tools',
  kind: 'row',
  get title() {
    return START_TEXT.parts.tools.title;
  },
  get description() {
    return START_TEXT.parts.tools.description;
  },
  defaultOn: true,
  permissions: [],
  get empty() {
    return START_TEXT.parts.tools.empty;
  },
  loadAt: 'start',
  reserve: (_state, places) => Math.min(MAX_TILES, tilePlaces(places).length),
  load: () => import('./tools.run'),
};
