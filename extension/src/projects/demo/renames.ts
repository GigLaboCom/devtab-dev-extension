/**
 * A file's history across the renames and moves the page made (`file.rename`), for the demo: the companion's walk back
 * through its links (history-rename-follow §4.2; the companion's `snapshots/renames.rs`), as the demo needs it.
 *
 * A link touches a path as «incoming» (the path is its `to`, or a file of `files` under it: the path's earlier name is
 * its `from`) or «outgoing» (the path is its `from`, or a file of `files` under it: the file went to `to`); a file made
 * in a renamed folder later is touched by no link. The walk takes, before the bound, the newest link touching the path
 * (by time, then by the order the links were kept): incoming — the path's stretch starts at the link's time (at or
 * after), a junction, and the walk goes on with the earlier name up to that time (at or before); outgoing — the stretch
 * starts after it and the walk stops, saying where the earlier points went; none — the stretch is open. At most
 * `MAX_HOPS` junctions; the stretch beyond the last is served as it is (the companion's reading of the limit).
 */
import type { RenameJunction, RenamedAway } from '../types';

/** Most renames a file's history is followed back across (`welcome.limits.maxRenameHops`). */
export const MAX_HOPS = 32;

/** A rename or move the page made: `files` — a folder's regular files at the rename, relative to it. */
export interface PageRename {
  readonly timeMs: number;
  readonly from: string;
  readonly to: string;
  readonly kind: 'file' | 'folder';
  readonly files?: readonly string[];
}

/** A stretch of a path's history: its points from `from` (at or after) or after `after`, up to `until` (at or before). */
export interface Stretch {
  readonly path: string;
  readonly from?: number;
  readonly after?: number;
  readonly until: number | null;
}

export interface Chain {
  /** Newest first: the path asked for, then its earlier names. */
  readonly stretches: Stretch[];
  /** Where the history crosses each rename, newest first. */
  readonly junctions: RenameJunction[];
  /** Where the path's earlier points went, when the walk ended at a rename away from it. */
  readonly away: RenamedAway | null;
}

type Touch = { incoming: string } | { outgoing: string } | null;

const touch = (link: PageRename, path: string): Touch => {
  if (link.from === link.to) return null;
  if (link.kind === 'file')
    return link.to === path ? { incoming: link.from } : link.from === path ? { outgoing: link.to } : null;
  const moved = (base: string): string | null => {
    if (!path.startsWith(`${base}/`)) return null;
    const rest = path.slice(base.length + 1);
    return (link.files ?? []).includes(rest) ? rest : null;
  };
  const into = moved(link.to);
  if (into !== null) return { incoming: `${link.from}/${into}` };
  const out = moved(link.from);
  return out === null ? null : { outgoing: `${link.to}/${out}` };
};

/** The newest link touching the path before the bound (time, order kept). */
const newestTouching = (
  links: readonly PageRename[],
  path: string,
  bound: readonly [number, number] | null,
): { seq: number; touched: NonNullable<Touch> } | null => {
  let found: { seq: number; touched: NonNullable<Touch> } | null = null;
  links.forEach((link, seq) => {
    if (bound && (link.timeMs > bound[0] || (link.timeMs === bound[0] && seq >= bound[1]))) return;
    const touched = touch(link, path);
    if (!touched) return;
    const best = found && links[found.seq]!;
    if (!best || link.timeMs > best.timeMs || (link.timeMs === best.timeMs && seq > found!.seq))
      found = { seq, touched };
  });
  return found;
};

export const chain = (links: readonly PageRename[], asked: string): Chain => {
  const out: Chain = { stretches: [], junctions: [], away: null };
  let path = asked;
  let bound: [number, number] | null = null;
  let until: number | null = null;
  for (;;) {
    const found = newestTouching(links, path, bound);
    if (!found) {
      out.stretches.push({ path, until });
      return out;
    }
    const link = links[found.seq]!;
    if ('incoming' in found.touched) {
      out.stretches.push({ path, from: link.timeMs, until });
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
      out.stretches.push({ path, after: link.timeMs, until });
      return { ...out, away: { timeMs: link.timeMs, from: path, to: found.touched.outgoing } };
    }
  }
};

/** Whether a stretch holds a point of its path at that time. */
export const holds = (stretch: Stretch, timeMs: number): boolean =>
  (stretch.from === undefined || timeMs >= stretch.from) &&
  (stretch.after === undefined || timeMs > stretch.after) &&
  (stretch.until === null || timeMs <= stretch.until);

/** Whether a point (its path and time) is one of the file's: its own path, or an earlier one inside its stretch. */
export const belongs = (links: readonly PageRename[], file: string, pointPath: string, timeMs: number): boolean =>
  pointPath === file || chain(links, file).stretches.some(s => s.path === pointPath && holds(s, timeMs));

/** Whether the newest link touching the path took its file away (then it is not a deleted file). */
export const renamedAway = (links: readonly PageRename[], path: string): boolean => {
  const found = newestTouching(links, path, null);
  return !!found && 'outgoing' in found.touched;
};

/** Where the copy «Before rename» of `from` at that time went, or null. */
export const renamedTo = (links: readonly PageRename[], from: string, timeMs: number): string | null =>
  [...links].reverse().find(l => l.from === from && l.timeMs === timeMs && l.from !== l.to)?.to ?? null;
