/**
 * The one line about Pro the History panel shows (D40, D94): of the history's features the edition can leave out —
 * restoring, labels, the feed across renames — the panel never says more than one at a time. Each place asks
 * `panelPro` and draws its line only when the answer is its own: the panel's bar for `labels` and `restore`, the
 * junction in the feed for `renames`. Plain sentences without Pro (the hint after copying) do not count.
 *
 * The order: what the person just asked for (a label put where only the edition is missing), then the junction of the
 * feed being read (it speaks of this file), then the bar's standing line about restoring. The junction's line stands
 * where the edition does not follow a file across the page's renames and the companion says the file was renamed to
 * its path (`renamedFrom`).
 */

/** Which one line about Pro the History panel shows now (D40: one quiet line where the person looks); null: none. */
export type PanelPro = 'labels' | 'renames' | 'restore' | null;

export const panelPro = (now: {
  /** The person asked to put a label where only the edition is missing. */
  labelsAsked: boolean;
  /** The feed shown ends where the file was renamed, and the edition does not go on across it. */
  junctionShown: boolean;
  /** «Restore…» would stand on a row shown, and only the edition is missing. */
  restoreMissing: boolean;
}): PanelPro => (now.labelsAsked ? 'labels' : now.junctionShown ? 'renames' : now.restoreMissing ? 'restore' : null);
