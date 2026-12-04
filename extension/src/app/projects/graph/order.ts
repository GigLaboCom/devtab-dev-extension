/**
 * The order of the Git log graph's rows, switched by the view (./OrderSwitch.tsx): `date` — by the commit's time, a
 * child always above its parents — or `grouped` — the commits a merge brought in right under it, independent branches in
 * big pieces by time. Each order is a snapshot of its own (its own id); the companion orders the rows, the page never
 * sorts them, and a commit keeps its lane and colour in both. A switch opens the same question in the other order
 * (./useGraph.ts) and keeps the chosen commit: found in the new snapshot (`git.graph.find`), it stays chosen in the
 * middle of the view; nothing chosen, the new table starts at the top. The choice is the view's, until the page closes;
 * it is not stored.
 */
import { centredScrollTop } from './viewport';
import type { GraphOrder } from '@src/projects/types';

/** The order a view starts with: by date. */
export const DEFAULT_ORDER: GraphOrder = 'date';

export interface PlaceSwitched {
  /** Where the new snapshot's table starts. */
  scrollTop: number;
  /** The chosen commit is not in the new snapshot (only when the history changed meanwhile). */
  selectedGone: boolean;
}

/**
 * Where the table of the new order's snapshot of `rows` rows starts, in a view `height` px tall: the chosen commit's
 * row (`find` in the new snapshot, one call) in the middle, within the table; nothing chosen — no call — or the call
 * failed: the top. Not in the snapshot: the top, and said.
 */
export const placeSwitched = async (
  selected: string | null,
  rows: number,
  height: number,
  find: (sha: string) => Promise<number | null>,
): Promise<PlaceSwitched> => {
  if (selected === null) return { scrollTop: 0, selectedGone: false };
  const row = await find(selected).catch(() => undefined);
  if (row === undefined) return { scrollTop: 0, selectedGone: false };
  if (row === null) return { scrollTop: 0, selectedGone: true };
  return { scrollTop: centredScrollTop(row, height, rows), selectedGone: false };
};
