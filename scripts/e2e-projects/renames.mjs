// A file's history across the renames and moves the page made (`file.rename`), for the scripted companion of
// ./companion.mjs: the companion's own walk back through its links (`snapshots/renames.rs`), line for line.
//
// A link is `{ timeMs, from, to, kind: 'file' | 'folder', files? }` — `files`: a folder's regular files at the rename,
// relative to it — kept in the order it was written. It touches a path as «incoming» (the path is its `to`, or a file
// of `files` under it: the path's earlier name is its `from`) or «outgoing» (the path is its `from`, or a file of
// `files` under it: the file went to `to`). A file made in a renamed folder later is touched by no link.
//
// `chain(links, path)` walks back from the path: the newest link touching it before the bound — incoming: the path's
// stretch starts at the link's time (at or after), a junction, and the walk goes on with the earlier name up to that
// time (at or before); outgoing: the path's stretch starts after the link's time and the walk stops, saying where the
// earlier points went (`away`); none: the stretch is open. At most `MAX_HOPS` junctions; the stretch beyond the last is
// served as it is (with the lower bound of the link that would come next, or open), the companion's reading of the
// limit.

/** Most renames a file's history is followed back across (`welcome.limits.maxRenameHops`). */
export const MAX_HOPS = 32;

/** How a link touches a path: `{ incoming: earlier }`, `{ outgoing: to }`, or null. */
const touch = (link, path) => {
  if (link.from === link.to) return null;
  if (link.kind === 'file') {
    if (link.to === path) return { incoming: link.from };
    if (link.from === path) return { outgoing: link.to };
    return null;
  }
  if (link.kind !== 'folder') return null;
  const moved = base => {
    if (!path.startsWith(`${base}/`)) return null;
    const rest = path.slice(base.length + 1);
    return (link.files ?? []).includes(rest) ? rest : null;
  };
  const into = moved(link.to);
  if (into !== null) return { incoming: `${link.from}/${into}` };
  const out = moved(link.from);
  return out === null ? null : { outgoing: `${link.to}/${out}` };
};

/** Whether (time, seq) comes before the bound (time, seq). */
const before = (time, seq, bound) => bound === null || time < bound[0] || (time === bound[0] && seq < bound[1]);

/** The newest link touching the path before the bound: `{ seq, touched }`, or null. */
const newestTouching = (links, path, bound) => {
  let found = null;
  links.forEach((link, seq) => {
    if (!before(link.timeMs, seq, bound)) return;
    const touched = touch(link, path);
    if (!touched) return;
    if (!found || link.timeMs > links[found.seq].timeMs || (link.timeMs === links[found.seq].timeMs && seq > found.seq))
      found = { seq, touched };
  });
  return found;
};

/**
 * The stretches of a path's history, newest first (`{ path, since: { open } | { from: t } | { after: t }, until }`),
 * the junctions crossed (`{ timeMs, from, to, folder? }`, newest first) and where the earliest went (`away`).
 */
export const chain = (links, asked) => {
  const out = { segments: [], junctions: [], away: null };
  let path = asked;
  let bound = null;
  let until = null;
  for (;;) {
    const found = newestTouching(links, path, bound);
    if (!found) {
      out.segments.push({ path, since: { open: true }, until });
      return out;
    }
    const link = links[found.seq];
    if ('incoming' in found.touched) {
      out.segments.push({ path, since: { from: link.timeMs }, until });
      if (out.junctions.length === MAX_HOPS) return out;
      out.junctions.push({
        timeMs: link.timeMs,
        from: found.touched.incoming,
        to: path,
        ...(link.kind === 'folder' && { folder: { from: link.from, to: link.to } }),
      });
      path = found.touched.incoming;
      until = link.timeMs;
      bound = [link.timeMs, found.seq];
    } else {
      out.segments.push({ path, since: { after: link.timeMs }, until });
      out.away = { timeMs: link.timeMs, from: path, to: found.touched.outgoing };
      return out;
    }
  }
};

/** Whether a stretch holds a point of its path at that time. */
export const holds = (segment, timeMs) =>
  ('from' in segment.since
    ? timeMs >= segment.since.from
    : 'after' in segment.since
      ? timeMs > segment.since.after
      : true) &&
  (segment.until === null || timeMs <= segment.until);

/** Whether a point (its path and time) is one of the file's: its own path, or an earlier one inside its stretch. */
export const belongs = (links, file, pointPath, timeMs) =>
  pointPath === file || chain(links, file).segments.some(s => s.path === pointPath && holds(s, timeMs));

/** Whether the newest link touching the path took its file away (`history.project` leaves it out of `deleted`). */
export const renamedAway = (links, path) => {
  const found = newestTouching(links, path, null);
  return !!found && 'outgoing' in found.touched;
};

/** Where the copy «Before rename» of `from` at that time went: the link's `to`, or null. */
export const renamedTo = (links, from, timeMs) =>
  [...links].reverse().find(l => l.from === from && l.timeMs === timeMs && l.from !== l.to)?.to ?? null;
