/**
 * The marks of a project's history as the companion serves them (history-labels §4.4, §4.5, Appendix A.4), for the
 * demo: which marks a page of the project's feed carries, which labels a file's feed reaches, and the file at each.
 *
 * The file at a mark is the companion's rule, because only it knows what each point means. A point is of one of two
 * kinds: «after» — the file was so at the point's time (every point of the server, and the companion's copies of what
 * it found: `Uncommitted when added`, `Uncommitted when made writable`, `Changed while away`, `External change`,
 * `Deleted while away`), or «before» — the file was so before a write at that time (every other copy: `Before …`). A
 * commit is git's state, not the disk's, and is left out. At the mark's very time an «after» point counts before the
 * mark and a «before» point after it. Then: the last point before the mark, if «after», holds the file; else the first
 * point after it, if «before»; else, with nothing after the mark and the file there now, it is as it is now; else not
 * known.
 */
import type { FileMark, Mark, MarkState } from '../types';

/** A point of a file's feed, as the rule reads it. */
export interface MarkedPoint {
  point: string;
  label: string;
  source: string;
  timeMs: number;
  /** Whether the point keeps the file's text. */
  content: boolean;
}

/** The companion's copies of what it found on disk: the file was so at their time. */
const FOUND = new Set([
  'Uncommitted when added',
  'Uncommitted when made writable',
  'Changed while away',
  'External change',
  'Deleted while away',
]);
/** The points that say the file was not there. */
const NO_FILE = new Set(['Deleted', 'Deleted while away', 'Before create']);

type Kind = 'after' | 'before';

const kindOf = (point: MarkedPoint): Kind | null =>
  point.source === 'commit' ? null : point.source === 'server' || FOUND.has(point.label) ? 'after' : 'before';

const stateOf = (point: MarkedPoint): MarkState =>
  NO_FILE.has(point.label)
    ? { state: 'absent' }
    : point.content
      ? { state: 'version', point: point.point }
      : { state: 'unknown' };

/**
 * The file at the time `at`, from its points newest first (as the feed gives them: of two at one time, the one written
 * later first) and whether it is there now.
 */
export const stateAt = (points: readonly MarkedPoint[], at: number, fileNow: boolean): MarkState => {
  let last: { point: MarkedPoint; kind: Kind } | null = null;
  let first: { point: MarkedPoint; kind: Kind } | null = null;
  for (const point of points) {
    const kind = kindOf(point);
    if (!kind) continue;
    const before = kind === 'after' ? point.timeMs <= at : point.timeMs < at;
    if (before) {
      if (!last || point.timeMs > last.point.timeMs) last = { point, kind };
    } else if (!first || point.timeMs <= first.point.timeMs) first = { point, kind };
  }
  if (last?.kind === 'after') return stateOf(last.point);
  if (first?.kind === 'before') return stateOf(first.point);
  if (!first && fileNow) return { state: 'now' };
  return { state: 'unknown' };
};

/** Newest first; of two at the same time, by id. */
export const newestMarks = <T extends Pick<Mark, 'timeMs' | 'id'>>(marks: readonly T[]): T[] =>
  [...marks].sort((a, b) => b.timeMs - a.timeMs || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/**
 * The labels a file's feed reaches — those with a point of the file (a commit too) at or before them — newest first,
 * each with the file at it. A system mark stays in the project's feed.
 */
export const fileMarks = (marks: readonly Mark[], points: readonly MarkedPoint[], fileNow: boolean): FileMark[] =>
  newestMarks(marks.filter(m => m.kind === 'user' && points.some(p => p.timeMs <= m.timeMs))).map(mark => ({
    mark: { ...mark },
    at: stateAt(points, mark.timeMs, fileNow),
  }));

/**
 * The marks of one page of the project's feed: from the time of the page's last point (`lo`, 0 on the last page) up
 * to the time of the cursor it was asked from (`hi`, none on the first), within `since` — so each mark is on exactly
 * one page, and the last page takes every older one.
 */
export const windowMarks = (
  marks: readonly Mark[],
  window: { hi: number | null; lo: number; since?: number | null },
): Mark[] =>
  newestMarks(
    marks.filter(
      m =>
        m.timeMs >= window.lo &&
        (window.hi === null || m.timeMs < window.hi) &&
        (window.since == null || m.timeMs >= window.since),
    ),
  ).map(m => ({ ...m }));
