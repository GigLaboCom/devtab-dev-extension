/**
 * What the «Pro» entry and badge of the start page read (app/shell/ProEntry.tsx, ProBadge.tsx): the licence's state and
 * the build's source, straight from the edition source. The shell's host (src/history/behaviors.ts) says the same and
 * much more — it brings the history and every tool's definition, which a new tab does not load.
 */
import type { HistoryHost } from '../history/behaviors';
import type { EditionSource } from './source';

export type ProHost = Pick<HistoryHost, 'licence' | 'onEdition' | 'editionSource'>;

export const proHostOf = (source: EditionSource): ProHost => ({
  editionSource: source.id,
  onEdition: listener => source.subscribe(() => listener()),
  ...(source.licence && { licence: { ...source.licence, state: () => source.current() } }),
});
