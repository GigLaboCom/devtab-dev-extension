/**
 * A point of a file's history compared with the previous one (research local-history §9 item 14): which row of the
 * file's feed stands on its left, which one a step to a newer comparison puts on the right, the stretch the companion
 * did not watch between the two, and what each side is called.
 *
 * The feed's own order decides: newest first, as the companion ordered it (within one millisecond its copies, then the
 * commits, then the server's points); the page never sorts it. Going down from a point, the first row that keeps a
 * text is the previous one; a row that says the file was not there («Before create», «Deleted while away», the
 * companion's own «Deleted», a commit without the file) stops with an empty side; any other row without a text (a
 * binary or too large file's copy: what the file held is not known) is passed over and counted. The groups of one
 * action (D77) are plain rows here.
 *
 * Across the renames the page made (history-rename-follow §18): the previous row may be of the file's earlier name —
 * its side says that name —, and a junction between the two sides is said over the comparison. Where a junction stands
 * in the feed is decided here for the History panel too.
 */
import { TEXT, formatTime, printable } from './text';
import type { FilePoint, HistoryGap, RenameJunction } from '@src/projects/types';

/** What stands left of a point compared with the previous one. */
export type Previous =
  /** The row `index` keeps a text: the previous version; `skipped` rows without a text were passed over. */
  | { kind: 'point'; index: number; skipped: number }
  /** The row `index` says the file was not there: the left side is empty. */
  | { kind: 'absent'; index: number; skipped: number }
  /** Nothing below keeps a text or says the file was not there. */
  | { kind: 'none'; skipped: number };

/** What the rules read of a point: a project's feed has the same fields. */
type Row = Pick<FilePoint, 'content' | 'label' | 'source'>;

/**
 * The companion's labels of a moment noted without a text because the file was not there (`c:none`): its own watching
 * notes a file gone as «Deleted» (the server's «Deleted» holds the last version, and stays a point with a text).
 */
export const ABSENT_LABELS: ReadonlySet<string> = new Set(['Before create', 'Deleted while away', 'Deleted']);

/**
 * Whether a point keeps a text: the companion says so (`content`). One older than the field is read by its labels of a
 * moment noted without a text.
 */
export const hasText = (p: Row): boolean => p.content ?? !(p.source === 'companion' && ABSENT_LABELS.has(p.label));

/** A row without a text that says the file was not there: its side is empty, not unknown. */
const absent = (p: Row): boolean =>
  (p.source === 'companion' && ABSENT_LABELS.has(p.label)) || (p.source === 'commit' && p.content === false);

export const previousOf = (points: readonly Row[], at: number): Previous => {
  let skipped = 0;
  for (let index = at + 1; index < points.length; index++) {
    const p = points[index]!;
    if (hasText(p)) return { kind: 'point', index, skipped };
    if (absent(p)) return { kind: 'absent', index, skipped };
    skipped++;
  }
  return { kind: 'none', skipped };
};

/** The next row above that keeps a text (a newer comparison's right side), or null at the newest. */
export const newerOf = (points: readonly Row[], at: number): number | null => {
  for (let index = at - 1; index >= 0; index--) if (hasText(points[index]!)) return index;
  return null;
};

/**
 * The newest stretch the companion did not watch that overlaps the time between two points, whichever of them is the
 * earlier (the feed's order, not the clock, says which is older); one that only touches an end does not.
 */
export const gapBetween = (gaps: readonly HistoryGap[], aMs: number, bMs: number): HistoryGap | null => {
  const [fromMs, toMs] = aMs <= bMs ? [aMs, bMs] : [bMs, aMs];
  let newest: HistoryGap | null = null;
  for (const g of gaps) if (g.from < toMs && g.to > fromMs && (!newest || g.to > newest.to)) newest = g;
  return newest;
};

/**
 * What a side of the comparison is called: a copy «Before …» and the server's points by their label and time; the
 * server's «Deleted» holds the last version before the deletion; a commit by its summary; an empty side says there was
 * no file.
 */
export const sideTitle = (p: Pick<FilePoint, 'label' | 'source' | 'timeMs' | 'oldPath'>, empty: boolean): string => {
  const time = formatTime(p.timeMs);
  const label =
    p.source === 'commit'
      ? TEXT.history.sideCommit(printable(p.label), time)
      : p.source === 'server' && p.label === 'Deleted' && !empty
        ? TEXT.history.sideDeleted(time)
        : TEXT.pointName(printable(p.label), time);
  // A point of the file's earlier name says that name.
  const named = p.oldPath ? TEXT.history.sideAt(label, printable(p.oldPath)) : label;
  return empty ? TEXT.history.sideNoFile(named) : named;
};

/**
 * Whether a point of a file's feed stands below a junction: before its time, or at its very time under the earlier
 * name (the copy «Before rename»; `subject` is the file's name now, the name of a point without `oldPath`).
 */
export const belowJunction = (
  p: { timeMs: number; oldPath?: string | null },
  junction: RenameJunction,
  subject: string,
): boolean => p.timeMs < junction.timeMs || (p.timeMs === junction.timeMs && (p.oldPath ?? subject) === junction.from);

/**
 * The newest junction between two rows of a file's feed (`newer` above, `older` below: indexes of `points`), or null.
 * Each junction stands above the first row below it after the junction before it (they come newest first).
 */
export const junctionBetween = (
  points: readonly Pick<FilePoint, 'timeMs' | 'oldPath'>[],
  junctions: readonly RenameJunction[],
  subject: string,
  newer: number,
  older: number,
): RenameJunction | null => {
  let from = 0;
  for (const junction of junctions) {
    let at = points.findIndex((p, i) => i >= from && belowJunction(p, junction, subject));
    if (at < 0) at = points.length;
    if (at > newer && at <= older) return junction;
    from = at;
  }
  return null;
};

const dirOf = (path: string): string => path.slice(0, Math.max(0, path.lastIndexOf('/')));

/**
 * Whether a junction moved the file to another folder rather than renamed it in place: of a file that moved with its
 * folder, the folder's own move counts (`src/widgets` → `src/parts` renames each file in it).
 */
export const junctionMoved = (junction: RenameJunction): boolean => {
  const [from, to] = junction.folder ? [junction.folder.from, junction.folder.to] : [junction.from, junction.to];
  return dirOf(from) !== dirOf(to);
};

/** A junction's words: «Moved from …» or «Renamed from …». */
export const junctionLine = (junction: RenameJunction): string =>
  junctionMoved(junction)
    ? TEXT.history.movedFrom(printable(junction.from))
    : TEXT.history.renamedFrom(printable(junction.from));
