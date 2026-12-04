/**
 * The demo's commit graph: the methods `git.graph.open`, `rows`, `find`, `containing` and `compare` over a demo
 * project's history — the commits its `git.log` lists, with a merge's other parents (the commits of the branch it
 * merged) — so the section shows the graph without the companion. The lanes are laid out as
 * the companion lays them out (its step of the graph's work):
 *
 * 1. Heads are the rows without children and the rows with labels. A label's rank: 0 the remote `origin/main` or
 *    `origin/master`, 1 another remote, 2 the local `main` or `master`, 3 another local, 4 a tag, 5 `HEAD`; a head's
 *    best label is the least (rank, name). Heads with labels go first, by their best label; then the others, newer
 *    first, then by sha.
 * 2. Every lane starts at 0 and `cur` at 1. For each head without a lane, a stack from it: the top `n`; if its lane is
 *    0 it takes `cur` (its first visit); its first parent without a lane is pushed; when none is left `n` is popped,
 *    and if that was its first visit `cur` moves on.
 * 3. A lane's colour is FNV-1a (32 bits, over the UTF-8 bytes) of its key: `ref:<best label>` when it is the first
 *    lane of a head with labels, `lane:<n>` otherwise.
 *
 * Rows are in the order asked for, a commit never below its parent: `date` newest first; `grouped` what a merge brought
 * in right under it, in one piece (`groupedOrder`). The lanes do not depend on the order. A snapshot is the history as
 * it was opened; after a commit or an undo it is stale (`stale-snapshot`, `changed`), as the companion's is after
 * `git.changed`.
 */
import type {
  ErrorCode,
  GraphCompareParams,
  GraphCompared,
  GraphContaining,
  GraphContainingParams,
  GraphFindParams,
  GraphFound,
  GraphOpen,
  GraphOrder,
  GraphOpenParams,
  GraphRef,
  GraphRow,
  GraphRows,
  GraphRowsParams,
} from '../types';

/** One commit of the graph, before it is laid out. */
export interface GraphCommit {
  sha: string;
  summary: string;
  author: string;
  mine: boolean;
  timeMs: number;
  /** In order; `dashed`: commits a filter hid stand between. */
  parents: { sha: string; dashed: boolean }[];
  refs: GraphRef[];
}

/** The graph laid out: rows in its order and each row's lane, colour, parents and children. */
export interface GraphLayout {
  commits: GraphCommit[];
  rowOf: Map<string, number>;
  parents: { row: number; dashed: boolean }[][];
  children: number[][];
  lane: number[];
  color: number[];
  onHead: boolean[];
  headRow: number | null;
}

/** FNV-1a, 32 bits, over the UTF-8 bytes. */
export const fnv1a = (text: string): number => {
  let hash = 2166136261;
  for (const byte of new TextEncoder().encode(text)) {
    hash ^= byte;
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
};

/** A made-up but stable sha for a commit known by name (a history laid out for a test). */
export const nameSha = (name: string): string =>
  [0, 1, 2, 3, 4].map(i => fnv1a(`${i}:${name}`).toString(16).padStart(8, '0')).join('');

const rankOf = (ref: GraphRef): number => {
  if (ref.kind === 'remote') return ref.name === 'origin/main' || ref.name === 'origin/master' ? 0 : 1;
  if (ref.kind === 'local') return ref.name === 'main' || ref.name === 'master' ? 2 : 3;
  return ref.kind === 'tag' ? 4 : 5;
};
const byRank = (a: GraphRef, b: GraphRef): number =>
  rankOf(a) - rankOf(b) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
const bestRef = (refs: readonly GraphRef[]): GraphRef | undefined => [...refs].sort(byRank)[0];

/** Newest first, a commit never below one of its parents (git's `--date-order`). */
const dateOrder = (commits: readonly GraphCommit[]): GraphCommit[] => {
  const bySha = new Map(commits.map(c => [c.sha, c]));
  const waiting = new Map<string, number>(commits.map(c => [c.sha, 0]));
  for (const c of commits)
    for (const p of c.parents) if (bySha.has(p.sha)) waiting.set(p.sha, (waiting.get(p.sha) ?? 0) + 1);
  const ready = commits.filter(c => waiting.get(c.sha) === 0);
  const out: GraphCommit[] = [];
  while (ready.length) {
    ready.sort((a, b) => b.timeMs - a.timeMs || (a.sha < b.sha ? -1 : 1));
    const next = ready.shift()!;
    out.push(next);
    for (const p of next.parents) {
      const left = (waiting.get(p.sha) ?? 0) - 1;
      waiting.set(p.sha, left);
      if (left === 0 && bySha.has(p.sha)) ready.push(bySha.get(p.sha)!);
    }
  }
  return out;
};

/**
 * What a merge brought in right under it (`grouped`), a commit never below one of its parents: the newest head first;
 * once a commit is placed, each parent whose children are all placed waits on a stack, the last parent on top — so
 * from a merge the merged branch comes next, down to where it meets the line it was merged into, and that line goes
 * on after it; another head's line comes when the lines above it are all placed.
 */
export const groupedOrder = (commits: readonly GraphCommit[]): GraphCommit[] => {
  const bySha = new Map(commits.map(c => [c.sha, c]));
  const waiting = new Map<string, number>(commits.map(c => [c.sha, 0]));
  for (const c of commits)
    for (const p of c.parents) if (bySha.has(p.sha)) waiting.set(p.sha, (waiting.get(p.sha) ?? 0) + 1);
  // The newest head on top of the stack (then by sha).
  const stack = commits
    .filter(c => waiting.get(c.sha) === 0)
    .sort((a, b) => a.timeMs - b.timeMs || (a.sha < b.sha ? 1 : -1));
  const out: GraphCommit[] = [];
  while (stack.length) {
    const next = stack.pop()!;
    out.push(next);
    for (const p of next.parents) {
      if (!bySha.has(p.sha)) continue;
      const left = (waiting.get(p.sha) ?? 0) - 1;
      waiting.set(p.sha, left);
      if (left === 0) stack.push(bySha.get(p.sha)!);
    }
  }
  return out;
};

export const layOut = (
  given: readonly GraphCommit[],
  headSha: string | null,
  order: GraphOrder = 'date',
): GraphLayout => {
  const commits = order === 'grouped' ? groupedOrder(given) : dateOrder(given);
  const rowOf = new Map(commits.map((c, row) => [c.sha, row]));
  const parents = commits.map(c =>
    c.parents.flatMap(p => (rowOf.has(p.sha) ? [{ row: rowOf.get(p.sha)!, dashed: p.dashed }] : [])),
  );
  const children: number[][] = commits.map(() => []);
  parents.forEach((list, row) => list.forEach(p => children[p.row]!.push(row)));

  const withRefs = commits.map((c, row) => ({ row, best: bestRef(c.refs) }));
  const heads = [
    ...withRefs.filter(h => h.best).sort((a, b) => byRank(a.best!, b.best!)),
    ...withRefs
      .filter(h => !h.best && children[h.row]!.length === 0)
      .sort(
        (a, b) =>
          commits[b.row]!.timeMs - commits[a.row]!.timeMs || (commits[a.row]!.sha < commits[b.row]!.sha ? -1 : 1),
      ),
  ];
  const lane = commits.map(() => 0);
  const keyOf = new Map<number, string>();
  let cur = 1;
  for (const head of heads) {
    if (lane[head.row] !== 0) continue;
    const firstLane = cur;
    keyOf.set(firstLane, head.best ? `ref:${head.best.name}` : `lane:${firstLane}`);
    const stack = [head.row];
    while (stack.length) {
      const n = stack[stack.length - 1]!;
      const first = lane[n] === 0;
      if (first) lane[n] = cur;
      const next = parents[n]!.find(p => lane[p.row] === 0);
      if (next) {
        stack.push(next.row);
        continue;
      }
      stack.pop();
      if (first) cur += 1;
    }
  }
  const color = lane.map(l => fnv1a(keyOf.get(l) ?? `lane:${l}`));

  // On HEAD's line: reachable from it by parents.
  const onHead = commits.map(() => false);
  const headRow = headSha === null ? null : (rowOf.get(headSha) ?? null);
  const walk = headRow === null ? [] : [headRow];
  while (walk.length) {
    const r = walk.pop()!;
    if (onHead[r]) continue;
    onHead[r] = true;
    for (const p of parents[r]!) walk.push(p.row);
  }
  return { commits, rowOf, parents, children, lane, color, onHead, headRow };
};

/** Row `r` as `git.graph.rows` sends it. */
export const rowOf = (layout: GraphLayout, r: number, longEdgeRows = LONG_EDGE_ROWS): GraphRow => {
  const c = layout.commits[r]!;
  const edge = (row: number, dashed: boolean) => ({
    row,
    lane: layout.lane[row]!,
    color: layout.color[row]!,
    dashed,
  });
  return {
    row: r,
    sha: c.sha,
    short: c.sha.slice(0, 7),
    summary: c.summary,
    author: c.author,
    mine: c.mine,
    timeMs: c.timeMs,
    lane: layout.lane[r]!,
    color: layout.color[r]!,
    parents: layout.parents[r]!.map(p => edge(p.row, p.dashed)),
    longChildren: layout.children[r]!.filter(child => r - child >= longEdgeRows)
      .sort((a, b) => a - b)
      .map(child => edge(child, layout.parents[child]!.find(p => p.row === r)?.dashed ?? false)),
    children: layout.children[r]!.length,
    parentCount: c.parents.length,
    outside: 0,
    boundary: false,
    onHead: layout.onHead[r]!,
    refs: c.refs,
    refsMore: 0,
    edgesMore: 0,
  };
};

/** The rows two commits can reach by their parents, as `git.graph.compare` answers. */
const reach = (layout: GraphLayout, from: number): Set<number> => {
  const seen = new Set<number>();
  const walk = [from];
  while (walk.length) {
    const r = walk.pop()!;
    if (seen.has(r)) continue;
    seen.add(r);
    for (const p of layout.parents[r]!) walk.push(p.row);
  }
  return seen;
};

export interface GraphRules {
  fail(code: ErrorCode, message: string, data?: Record<string, unknown>): never;
}

/** What a project's graph is opened from: its commits (filtered as asked), HEAD, and a stamp that a commit changes. */
export interface GraphSource {
  commits(query: { text?: string; author?: string; path?: string }): GraphCommit[];
  headSha: string | null;
  current: string | null;
  /** Changes with every commit or undo: a snapshot of an older stamp is stale. */
  stamp: string;
}

interface Snapshot {
  id: string;
  project: string;
  stamp: string;
  layout: GraphLayout;
  filtered: boolean;
  open: GraphOpen;
}

/** An edge of this many rows or more is long: its child is in the parent's `longChildren` (`graphLongEdgeRows`). */
const LONG_EDGE_ROWS = 30;
const MAX_WINDOW = 200;
const MARGIN = 30;
const MAX_LIST_RUNS = 16;
const MAX_COMPARE_ROWS = 1000;
const MAX_CONTAINING = 100;
const SHA = /^[0-9a-f]{7,64}$/i;

export const graphMethods = (rules: GraphRules) => {
  const { fail } = rules;
  const snapshots = new Map<string, Snapshot>();
  let made = 0;

  const snapshotOf = (project: string, id: unknown, source: GraphSource): Snapshot => {
    const snap = typeof id === 'string' ? snapshots.get(id) : undefined;
    if (!snap || snap.project !== project) return fail('stale-snapshot', 'no such snapshot', { reason: 'unknown' });
    if (snap.stamp !== source.stamp) {
      snapshots.delete(snap.id);
      return fail('stale-snapshot', 'the history changed', { reason: 'changed' });
    }
    return snap;
  };
  const rowIn = (snap: Snapshot, value: unknown, field: string): number =>
    Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) < snap.layout.commits.length
      ? (value as number)
      : fail('invalid-params', `${field} is not a row of the snapshot`, { field });

  return {
    open: (params: GraphOpenParams, source: GraphSource | null): GraphOpen => {
      if (params.order !== 'date' && params.order !== 'grouped')
        fail('invalid-params', 'order is date or grouped', { field: 'order' });
      if (source === null)
        return {
          repository: false,
          snapshot: null,
          rows: 0,
          truncated: false,
          order: params.order,
          filtered: false,
          reused: false,
          headRow: null,
          current: null,
          detached: false,
          shallow: false,
          refs: [],
          refsTruncated: false,
        };
      const query = {
        ...(params.text && { text: params.text }),
        ...(params.author && { author: params.author }),
        ...(params.path && { path: params.path }),
      };
      const filtered = Object.keys(query).length > 0;
      const layout = layOut(source.commits(query), source.headSha, params.order);
      made += 1;
      const id = `g_${made.toString(36).padStart(10, '0')}`;
      const open: GraphOpen = {
        repository: true,
        snapshot: id,
        rows: layout.commits.length,
        truncated: false,
        order: params.order,
        filtered,
        reused: false,
        headRow: layout.headRow,
        current: source.current,
        detached: false,
        shallow: false,
        refs: layout.commits.flatMap((c, row) => c.refs.map(ref => ({ ...ref, row }))),
        refsTruncated: false,
      };
      snapshots.set(id, { id, project: params.project, stamp: source.stamp, layout, filtered, open });
      // As the companion: three snapshots at most.
      while (snapshots.size > 3) snapshots.delete(snapshots.keys().next().value!);
      return open;
    },

    rows: (params: GraphRowsParams, source: GraphSource): GraphRows => {
      const { list, start, count } = params;
      if ((list != null) === (start != null || count != null))
        fail('invalid-params', 'one of start and count, or list', { field: 'list' });
      const snap = snapshotOf(params.project, params.snapshot, source);
      const total = snap.layout.commits.length;
      if (list != null) {
        if (!Array.isArray(list) || list.length < 1 || list.length > MAX_WINDOW || new Set(list).size !== list.length)
          fail('invalid-params', 'list is 1…200 different rows', { field: 'list' });
        const sorted = [...list].map(r => rowIn(snap, r, 'list')).sort((a, b) => a - b);
        const runs = sorted.filter((r, i) => i === 0 || sorted[i - 1] !== r - 1).length;
        if (runs > MAX_LIST_RUNS) fail('invalid-params', 'too many runs in list', { field: 'list' });
        return { snapshot: snap.id, served: list.length, rows: sorted.map(r => rowOf(snap.layout, r)) };
      }
      if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 1 || count > MAX_WINDOW)
        return fail('invalid-params', 'count is 1…200', { field: 'count' });
      if (typeof start !== 'number' || !Number.isSafeInteger(start) || start < 0 || start > total)
        return fail('invalid-params', 'start is a row of the snapshot', { field: 'start' });
      const rows: GraphRow[] = [];
      for (let r = Math.max(0, start - MARGIN); r < Math.min(total, start + count + MARGIN); r++)
        rows.push(rowOf(snap.layout, r));
      return { snapshot: snap.id, served: count, rows };
    },

    find: (params: GraphFindParams, source: GraphSource): GraphFound => {
      if (typeof params.sha !== 'string' || !SHA.test(params.sha))
        fail('invalid-params', 'sha is 7…64 hex digits', { field: 'sha' });
      const snap = snapshotOf(params.project, params.snapshot, source);
      const wanted = params.sha.toLowerCase();
      const found = snap.layout.commits.findIndex(c => c.sha.startsWith(wanted));
      return { row: found < 0 ? null : found };
    },

    containing: (params: GraphContainingParams, source: GraphSource): GraphContaining => {
      const snap = snapshotOf(params.project, params.snapshot, source);
      if (snap.filtered) fail('invalid-params', 'a filtered snapshot hides heads', { field: 'snapshot' });
      const start = rowIn(snap, params.row, 'row');
      const seen = new Set<number>();
      const walk = [start];
      while (walk.length) {
        const r = walk.pop()!;
        if (seen.has(r)) continue;
        seen.add(r);
        walk.push(...snap.layout.children[r]!);
      }
      const current = source.current;
      const rank = (ref: GraphRef): number =>
        ref.name === current
          ? 1
          : ref.kind === 'local'
            ? ref.name === 'main' || ref.name === 'master'
              ? 2
              : 4
            : ref.name === 'origin/main' || ref.name === 'origin/master'
              ? 3
              : 5;
      const branches = [...seen]
        .flatMap(r => snap.layout.commits[r]!.refs)
        .filter((ref): ref is GraphRef & { kind: 'local' | 'remote' } => ref.kind === 'local' || ref.kind === 'remote')
        .sort((a, b) => rank(a) - rank(b) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
        .map(ref => ({ name: ref.name, kind: ref.kind }));
      return { branches: branches.slice(0, MAX_CONTAINING), total: branches.length };
    },

    compare: (params: GraphCompareParams, source: GraphSource): GraphCompared => {
      const snap = snapshotOf(params.project, params.snapshot, source);
      if (snap.filtered) fail('invalid-params', 'a filtered snapshot hides commits', { field: 'snapshot' });
      const a = reach(snap.layout, rowIn(snap, params.a, 'a'));
      const b = reach(snap.layout, rowIn(snap, params.b, 'b'));
      const onlyA = [...a].filter(r => !b.has(r)).sort((x, y) => x - y);
      const onlyB = [...b].filter(r => !a.has(r)).sort((x, y) => x - y);
      const both = [...a].filter(r => b.has(r));
      return {
        onlyA: onlyA.slice(0, MAX_COMPARE_ROWS),
        onlyB: onlyB.slice(0, MAX_COMPARE_ROWS),
        totalA: onlyA.length,
        totalB: onlyB.length,
        base: both.length ? Math.min(...both) : null,
      };
    },
  };
};

/**
 * The commits a filter keeps, each with its parents among them: a parent the filter hides is replaced by the nearest
 * kept commits below it, by a dashed edge (as the companion's filtered graph).
 */
export const keptOnly = (commits: readonly GraphCommit[], kept: ReadonlySet<string>): GraphCommit[] => {
  const bySha = new Map(commits.map(c => [c.sha, c]));
  const below = (sha: string, seen: Set<string>): string[] => {
    if (seen.has(sha)) return [];
    seen.add(sha);
    if (kept.has(sha)) return [sha];
    return (bySha.get(sha)?.parents ?? []).flatMap(p => below(p.sha, seen));
  };
  return commits
    .filter(c => kept.has(c.sha))
    .map(c => {
      const parents: GraphCommit['parents'] = [];
      for (const p of c.parents) {
        const direct = kept.has(p.sha);
        for (const sha of direct ? [p.sha] : below(p.sha, new Set()))
          if (!parents.some(q => q.sha === sha)) parents.push({ sha, dashed: !direct });
      }
      return { ...c, parents };
    });
};
