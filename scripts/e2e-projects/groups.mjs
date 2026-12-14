// The groups of the companion's copies and the names of its marks of its own git operations, for the scripted companion
// (./companion.mjs), by the companion's rules (history-groups-git-marks §4.1, §4.2, §4.5, §6.3): the copies one action
// of the page takes together share a name and one time, the pair being the group's key; the project's feed asked with
// `groups: true` folds a group of two served points or more into one entry of `groups` (in its page's window, as the
// marks) and serves none of its points; `history.group` lists a group's points by path, page by page. The rules of the
// demo's ../../extension/src/projects/demo/groups.ts, written again here because this file runs without the extension's
// build.

/** One string for the pair (`group`, `timeMs`). */
export const groupKey = (group, timeMs) => `${timeMs}\u0000${group}`;

/** The method that took a group's copies, by their label (the companion names its method). */
const ACTIONS = {
  'Before delete': 'file.delete',
  'Before rollback': 'git.rollback',
  'Before checkout': 'git.checkout',
};

/** The time of a new group of a project's points: `now`, or a millisecond after the latest group's when not earlier. */
export const groupTime = (points, now) => {
  let last = -1;
  for (const p of points) if (p.group != null && p.timeMs > last) last = p.timeMs;
  return Math.max(now, last + 1);
};

const byPath = (a, b) =>
  a.path < b.path ? -1 : a.path > b.path ? 1 : a.point < b.point ? -1 : a.point > b.point ? 1 : 0;

/** The keys of the groups with two served points or more among a feed's points (before its pages are cut). */
export const foldedKeys = points => {
  const counts = new Map();
  for (const p of points)
    if (p.group != null) {
      const key = groupKey(p.group, p.timeMs);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  return new Set([...counts].filter(([, n]) => n >= 2).map(([key]) => key));
};

/** Whether a point is one of a folded group's. */
export const inFolded = (folded, p) => p.group != null && folded.has(groupKey(p.group, p.timeMs));

/** The folded groups of one page of the project's feed, newest first (of one time, by name). */
export const windowGroups = (points, folded, { hi, lo, since }) => {
  const groups = new Map();
  for (const p of points) {
    if (!inFolded(folded, p)) continue;
    const key = groupKey(p.group, p.timeMs);
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  return [...groups.values()]
    .filter(
      ([first]) => first.timeMs >= lo && (hi == null || first.timeMs < hi) && (since == null || first.timeMs >= since),
    )
    .map(list => {
      const sorted = [...list].sort(byPath);
      const first = sorted[0];
      return {
        action: ACTIONS[first.label] ?? 'file.delete',
        files: sorted.length,
        group: first.group,
        label: first.label,
        paths: sorted.slice(0, 3).map(p => p.path),
        timeMs: first.timeMs,
        withText: sorted.filter(p => p.content !== false).length,
      };
    })
    .sort((a, b) => b.timeMs - a.timeMs || (a.group < b.group ? -1 : a.group > b.group ? 1 : 0));
};

/**
 * One page of a group's points, by path and then by point, after `cursor`: `{ points, next, files }`; `'not-found'`
 * when the group serves no point, `'cursor'` when the cursor is not one of its points.
 */
export const groupPage = (points, group, timeMs, cursor, limit) => {
  const all = points.filter(p => p.group === group && p.timeMs === timeMs).sort(byPath);
  if (!all.length) return 'not-found';
  const from = cursor == null ? 0 : all.findIndex(p => p.point === cursor) + 1;
  if (from === 0 && cursor != null) return 'cursor';
  const page = all.slice(from, from + limit);
  return { files: all.length, next: from + limit < all.length ? page.at(-1).point : null, points: page };
};

const commits = n => `${n} ${n === 1 ? 'commit' : 'commits'}`;

/** The companion's English name of a system mark (§4.5). */
export const systemMarkName = ({ operation, sha = '', branch, from, remote, commits: n }) => {
  const short = sha.slice(0, 7);
  switch (operation) {
    case 'commit':
      return branch ? `Commit ${short} to ${branch}` : `Commit ${short}`;
    case 'undo-commit':
      return `Undo commit ${short}`;
    case 'push':
      return n ? `Push of ${commits(n)} to ${remote}/${branch}` : `Push to ${remote}/${branch}`;
    case 'pull':
      return `Pull of ${commits(n ?? 0)} from ${from}`;
    default:
      return `Checkout ${from} → ${branch}`;
  }
};
