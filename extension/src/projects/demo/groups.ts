/**
 * The groups of the companion's copies and the marks of its own git operations as the companion serves them
 * (history-groups-git-marks §4.1, §4.2, §4.5, §6.3), for the demo. The copies one action of the page takes together —
 * deleting a folder, discarding changes, Smart or Force Checkout — share a name and one time, and that pair is the
 * group's key: a new group's time is now, or a millisecond after the project's latest group's (`begin_group`), so no
 * two groups of a project share one. The project's feed asked with `groups: true` folds a group of two served points
 * or more into one entry (none of its points stay among the points); a group of one stays a point. `history.group`
 * lists a group's points by path, page by page. A system mark's `name` is the companion's English for those who do not
 * know the operation (the page words it itself).
 */
import type { GroupSummary, MarkOperation, ProjectPoint } from '../types';

/** A point of the project's feed, as the companion serves it. */
export type ServedPoint = ProjectPoint & { content: boolean };

/** One string for the pair (`group`, `timeMs`). */
export const groupKey = (group: string, timeMs: number): string => `${timeMs}\u0000${group}`;

/** The method that took a group's copies, by their label (the companion names its method). */
const ACTIONS: Readonly<Record<string, string>> = {
  'Before delete': 'file.delete',
  'Before rollback': 'git.rollback',
  'Before checkout': 'git.checkout',
};

/** The time of a new group of a project's points: `now`, or a millisecond after the latest group's when not earlier. */
export const groupTime = (points: readonly { group?: string | null; timeMs: number }[], now: number): number => {
  let last = -1;
  for (const p of points) if (p.group != null && p.timeMs > last) last = p.timeMs;
  return Math.max(now, last + 1);
};

const byPath = (a: ServedPoint, b: ServedPoint): number =>
  a.path < b.path ? -1 : a.path > b.path ? 1 : a.point < b.point ? -1 : a.point > b.point ? 1 : 0;

/** The keys of the groups with two served points or more among a feed's points (before its pages are cut). */
export const foldedKeys = (points: readonly ServedPoint[]): Set<string> => {
  const counts = new Map<string, number>();
  for (const p of points)
    if (p.group != null) {
      const key = groupKey(p.group, p.timeMs);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  return new Set([...counts].filter(([, n]) => n >= 2).map(([key]) => key));
};

/** Whether a point is one of a folded group's. */
export const inFolded = (folded: ReadonlySet<string>, p: ServedPoint): boolean =>
  p.group != null && folded.has(groupKey(p.group, p.timeMs));

/**
 * The folded groups of one page of the project's feed, newest first (of one time, by name): the same window as its
 * marks — from its last point's time (`lo`, 0 on the last page) up to the cursor's (`hi`, none on the first), within
 * `since`.
 */
export const windowGroups = (
  points: readonly ServedPoint[],
  folded: ReadonlySet<string>,
  window: { hi: number | null; lo: number; since?: number | null },
): GroupSummary[] => {
  const groups = new Map<string, ServedPoint[]>();
  for (const p of points) {
    if (!inFolded(folded, p)) continue;
    const key = groupKey(p.group!, p.timeMs);
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  return [...groups.values()]
    .filter(
      ([first]) =>
        first!.timeMs >= window.lo &&
        (window.hi === null || first!.timeMs < window.hi) &&
        (window.since == null || first!.timeMs >= window.since),
    )
    .map(list => {
      const sorted = [...list].sort(byPath);
      const first = sorted[0]!;
      return {
        group: first.group!,
        timeMs: first.timeMs,
        label: first.label,
        action: ACTIONS[first.label] ?? 'file.delete',
        files: sorted.length,
        withText: sorted.filter(p => p.content).length,
        paths: sorted.slice(0, 3).map(p => p.path),
      };
    })
    .sort((a, b) => b.timeMs - a.timeMs || (a.group < b.group ? -1 : a.group > b.group ? 1 : 0));
};

/**
 * One page of a group's points (`history.group`), by path and then by point: after `cursor` (the last point of the
 * page before), at most `limit`. `not-found`: the group serves no point; `cursor`: not a point of this group.
 */
export const groupPage = (
  points: readonly ServedPoint[],
  group: string,
  timeMs: number,
  cursor: string | null | undefined,
  limit: number,
): { points: ServedPoint[]; next: string | null; files: number } | 'not-found' | 'cursor' => {
  const all = points.filter(p => p.group === group && p.timeMs === timeMs).sort(byPath);
  if (!all.length) return 'not-found';
  const from = cursor == null ? 0 : all.findIndex(p => p.point === cursor) + 1;
  if (from === 0 && cursor != null) return 'cursor';
  const page = all.slice(from, from + limit);
  return { points: page, next: from + limit < all.length ? page.at(-1)!.point : null, files: all.length };
};

/** What a system mark holds besides its id and time. */
export interface SystemMarkSpec {
  operation: MarkOperation;
  sha?: string;
  branch?: string;
  from?: string;
  remote?: string;
  commits?: number;
}

const commits = (n: number): string => `${n} ${n === 1 ? 'commit' : 'commits'}`;

/** The companion's English name of a system mark (§4.5): `Commit 3f9a1c2 to main`, `Push of 2 commits to origin/main`. */
export const systemMarkName = (mark: SystemMarkSpec): string => {
  const sha = (mark.sha ?? '').slice(0, 7);
  switch (mark.operation) {
    case 'commit':
      return mark.branch ? `Commit ${sha} to ${mark.branch}` : `Commit ${sha}`;
    case 'undo-commit':
      return `Undo commit ${sha}`;
    case 'push':
      return mark.commits
        ? `Push of ${commits(mark.commits)} to ${mark.remote}/${mark.branch}`
        : `Push to ${mark.remote}/${mark.branch}`;
    case 'pull':
      return `Pull of ${commits(mark.commits ?? 0)} from ${mark.from}`;
    case 'checkout':
      return `Checkout ${mark.from} → ${mark.branch}`;
  }
};
