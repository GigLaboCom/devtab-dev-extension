// The commit graph's five methods (the contract's `git.graph.*`: open, rows, find, containing, compare) for the
// scripted companion (./companion.mjs), over a history of its own: G-REAL (49 commits, invented but constant shas — two
// merges, an octopus, a long edge, a branch of its own, the geometry's and the page's tables), a history by name (the
// seam's contract suite lays out G1), an empty repository, no repository, or a chain of 200 000 commits made row by row.
// The lanes are laid out as the companion lays them out (heads by their best label, a stack from each, colours by
// FNV-1a of `ref:<label>` or `lane:<n>`), the same in either order; the rows in the order asked for (`date`, or
// `grouped`: what a merge brought in right under it); a window comes with 30 rows above and below; `list` takes at
// most 16 runs; `find` takes the start of a sha; a snapshot the page outlived by a commit of its own is
// `stale-snapshot` (`changed`), one the companion does not know `stale-snapshot` (`unknown`); `text`, `author` and `path`
// filter as ./graphFiltered.mjs says (edges across hidden commits dashed; no `containing` or `compare` on such a
// snapshot). The commits the page makes
// or pulls go on top of G-REAL's `main` (HEAD and `main` move to the newest). On G-REAL its answers are
// the companion's vectors (`vectors/git.graph.*.json`) but for the commits' ids, texts, authors and times and the
// snapshot's id (extension/src/projects/demo/graph.test.ts).
//
// While the graph is G-REAL its commits are the repository's as far as the right side of the Git log goes: `git.show`
// names them and `git.changes` between two of them lists no file; with `blameToGraph` `git.blame` gives a file's first
// line to `f1` and its other lines to other commits of G-REAL (the commit the e2e asks the table for from the blame).

import { checkFilters, keptOnly } from './graphFiltered.mjs';

const MARGIN = 30;
const LONG_EDGE_ROWS = 30;
const MAX_WINDOW = 200;
const MAX_LIST_RUNS = 16;
const MAX_COMPARE_ROWS = 1000;
const MAX_CONTAINING = 100;
const SHA = /^[0-9a-f]{7,64}$/i;
/** The big history: a chain this long. */
export const BIG_ROWS = 200_000;

/** FNV-1a, 32 bits, over the UTF-8 bytes. */
export const fnv1a = text => {
  let hash = 2166136261;
  for (const byte of new TextEncoder().encode(text)) {
    hash ^= byte;
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
};

/** A made-up but constant sha for a commit known by name. */
export const nameSha = name => [0, 1, 2, 3, 4].map(i => fnv1a(`${i}:${name}`).toString(16).padStart(8, '0')).join('');

const local = (name, current = false) => ({ name, kind: 'local', current });
const two = n => String(n).padStart(2, '0');

/** G-REAL in date order (row = index): name, parents, labels. */
export const G_REAL = [
  {
    name: 'M2',
    parents: ['O', 'L1'],
    refs: [
      { name: 'HEAD', kind: 'head', current: false },
      local('main', true),
      { name: 'v1.0', kind: 'tag', current: false },
    ],
  },
  { name: 'O', parents: ['c37', 'a1', 'b1', 'c1'], refs: [{ name: 'origin/main', kind: 'remote', current: false }] },
  { name: 'c1', parents: ['c37'], refs: [local('c')] },
  { name: 'b1', parents: ['c37'], refs: [local('b')] },
  { name: 'a1', parents: ['c37'], refs: [local('a')] },
  ...Array.from({ length: 32 }, (_, i) => {
    const n = 37 - i;
    return { name: `c${two(n)}`, parents: [n === 6 ? 'M1' : `c${two(n - 1)}`] };
  }),
  { name: 'L1', parents: ['M1'], refs: [local('long')] },
  { name: 'M1', parents: ['c05', 'f2'] },
  { name: 'c05', parents: ['c04'] },
  { name: 'f2', parents: ['f1'], refs: [local('topic')] },
  { name: 'c04', parents: ['c03'] },
  { name: 'f1', parents: ['c03'] },
  { name: 'p2', parents: ['p1'], refs: [local('gh-pages')] },
  { name: 'c03', parents: ['c02'] },
  { name: 'p1', parents: [] },
  { name: 'c02', parents: ['c01'] },
  { name: 'c01', parents: ['c00'] },
  { name: 'c00', parents: [], refs: [{ name: 'v0.1', kind: 'tag', current: false }] },
];

const rankOf = ref =>
  ref.kind === 'remote'
    ? ref.name === 'origin/main' || ref.name === 'origin/master'
      ? 0
      : 1
    : ref.kind === 'local'
      ? ref.name === 'main' || ref.name === 'master'
        ? 2
        : 3
      : ref.kind === 'tag'
        ? 4
        : 5;
const byRank = (a, b) => rankOf(a) - rankOf(b) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

/**
 * The layout of commits given newest first (`{ sha, summary, author, timeMs, parents: [sha], refs }`): rows in the
 * order (`date`: the newest ready commit next; `grouped`: the newest head first, then a stack of the ready parents,
 * a commit's last parent on top — a merge's branch right under it, as the page's demo lays it out), each row's lane,
 * colour, parents and children, and which rows HEAD reaches.
 */
export const layOut = (given, headSha, order = 'date') => {
  const bySha = new Map(given.map(c => [c.sha, c]));
  const waiting = new Map(given.map(c => [c.sha, 0]));
  for (const c of given) for (const p of c.parents) if (bySha.has(p)) waiting.set(p, waiting.get(p) + 1);
  const ready = given.filter(c => waiting.get(c.sha) === 0);
  const grouped = order === 'grouped';
  if (grouped) ready.sort((a, b) => a.timeMs - b.timeMs || (a.sha < b.sha ? 1 : -1));
  const commits = [];
  while (ready.length) {
    if (!grouped) ready.sort((a, b) => b.timeMs - a.timeMs || (a.sha < b.sha ? -1 : 1));
    const next = grouped ? ready.pop() : ready.shift();
    commits.push(next);
    for (const p of next.parents) {
      const left = waiting.get(p) - 1;
      waiting.set(p, left);
      if (left === 0 && bySha.has(p)) ready.push(bySha.get(p));
    }
  }
  const rowOf = new Map(commits.map((c, row) => [c.sha, row]));
  const parents = commits.map(c => c.parents.filter(p => rowOf.has(p)).map(p => rowOf.get(p)));
  const children = commits.map(() => []);
  parents.forEach((list, row) => list.forEach(p => children[p].push(row)));
  const best = commits.map(c => [...c.refs].sort(byRank)[0]);
  const heads = [
    ...commits
      .map((_, row) => row)
      .filter(row => best[row])
      .sort((a, b) => byRank(best[a], best[b])),
    ...commits
      .map((_, row) => row)
      .filter(row => !best[row] && children[row].length === 0)
      .sort((a, b) => commits[b].timeMs - commits[a].timeMs || (commits[a].sha < commits[b].sha ? -1 : 1)),
  ];
  const lane = commits.map(() => 0);
  const keyOf = new Map();
  let cur = 1;
  for (const head of heads) {
    if (lane[head] !== 0) continue;
    keyOf.set(cur, best[head] ? `ref:${best[head].name}` : `lane:${cur}`);
    const stack = [head];
    while (stack.length) {
      const n = stack[stack.length - 1];
      const first = lane[n] === 0;
      if (first) lane[n] = cur;
      const next = parents[n].find(p => lane[p] === 0);
      if (next !== undefined) {
        stack.push(next);
        continue;
      }
      stack.pop();
      if (first) cur += 1;
    }
  }
  const color = lane.map(l => fnv1a(keyOf.get(l) ?? `lane:${l}`));
  const onHead = commits.map(() => false);
  const headRow = headSha && rowOf.has(headSha) ? rowOf.get(headSha) : null;
  const walk = headRow === null ? [] : [headRow];
  while (walk.length) {
    const r = walk.pop();
    if (onHead[r]) continue;
    onHead[r] = true;
    walk.push(...parents[r]);
  }
  return { commits, rowOf, parents, children, lane, color, onHead, headRow };
};

/** A model of the graph: rows made on demand; an edge to a parent the commit's `dashed` lists is dashed. */
const laidOutModel = (commits, mine, order = 'date', headSha = commits[0]?.sha ?? null) => {
  const layout = layOut(commits, headSha, order);
  const edge = (row, dashed = false) => ({ row, lane: layout.lane[row], color: layout.color[row], dashed });
  const dashedTo = (child, parent) => !!layout.commits[child].dashed?.includes(layout.commits[parent].sha);
  return {
    total: layout.commits.length,
    headRow: layout.headRow,
    refs: layout.commits.flatMap((c, row) => c.refs.map(ref => ({ ...ref, row }))),
    shaAt: r => layout.commits[r].sha,
    find: sha => {
      const wanted = sha.toLowerCase();
      const found = layout.commits.findIndex(c => c.sha.startsWith(wanted));
      return found < 0 ? null : found;
    },
    parentsOf: r => layout.parents[r],
    childrenOf: r => layout.children[r],
    refsOf: r => layout.commits[r].refs,
    /** The same commits in another order. */
    relaid: other => laidOutModel(commits, mine, other, headSha),
    /** The commits a filter keeps, the edges across the others dashed (./graphFiltered.mjs). */
    filtered: filter => laidOutModel(keptOnly(commits, filter), mine, order, headSha),
    row: r => {
      const c = layout.commits[r];
      return {
        row: r,
        sha: c.sha,
        short: c.sha.slice(0, 7),
        summary: c.summary,
        author: c.author,
        mine: mine(c.author),
        timeMs: c.timeMs,
        lane: layout.lane[r],
        color: layout.color[r],
        parents: layout.parents[r].map(p => edge(p, dashedTo(r, p))),
        longChildren: layout.children[r]
          .filter(child => r - child >= LONG_EDGE_ROWS)
          .sort((a, b) => a - b)
          .map(child => edge(child, dashedTo(child, r))),
        children: layout.children[r].length,
        parentCount: c.parents.length,
        outside: 0,
        boundary: false,
        onHead: layout.onHead[r],
        refs: c.refs,
        refsMore: 0,
        edgesMore: 0,
      };
    },
  };
};

const BASE_MS = Date.UTC(2026, 10, 30, 12);

/** Commits by name, newest first, a minute apart; summaries as given or `Commit <name>`. */
const named = (list, author) =>
  list.map((c, i) => ({
    sha: nameSha(c.name),
    summary: c.summary ?? `Commit ${c.name}`,
    author: i % 3 === 0 ? author : 'Someone Else',
    timeMs: BASE_MS - i * 60_000,
    parents: c.parents.map(nameSha),
    refs: c.refs ?? [],
  }));

const hex = n => (n >>> 0).toString(16).padStart(8, '0');

/** A chain of `total` commits, made row by row. */
const chainModel = total => {
  const shaAt = r => `${hex(r)}${hex(r ^ 0x5a5a5a5a)}${hex(r * 7)}${hex(r * 13)}${hex(r * 31)}`;
  const color = fnv1a('ref:main');
  return {
    total,
    headRow: 0,
    refs: [
      { name: 'HEAD', kind: 'head', current: false, row: 0 },
      { name: 'main', kind: 'local', current: true, row: 0 },
    ],
    shaAt,
    find: sha => {
      const r = parseInt(sha.slice(0, 8), 16);
      return Number.isSafeInteger(r) && r < total && shaAt(r).startsWith(sha.toLowerCase()) ? r : null;
    },
    parentsOf: r => (r + 1 < total ? [r + 1] : []),
    childrenOf: r => (r > 0 ? [r - 1] : []),
    refsOf: r =>
      r === 0
        ? [
            { name: 'HEAD', kind: 'head', current: false },
            { name: 'main', kind: 'local', current: true },
          ]
        : [],
    row: r => ({
      row: r,
      sha: shaAt(r),
      short: shaAt(r).slice(0, 7),
      summary: `Commit ${r}`,
      author: 'Fixture Person',
      mine: false,
      timeMs: BASE_MS - r * 60_000,
      lane: 1,
      color,
      parents: r + 1 < total ? [{ row: r + 1, lane: 1, color, dashed: false }] : [],
      longChildren: [],
      children: r > 0 ? 1 : 0,
      parentCount: r + 1 < total ? 1 : 0,
      outside: 0,
      boundary: false,
      onHead: true,
      refs:
        r === 0
          ? [
              { name: 'HEAD', kind: 'head', current: false },
              { name: 'main', kind: 'local', current: true },
            ]
          : [],
      refsMore: 0,
      edgesMore: 0,
    }),
  };
};

/** Commits made on the newest of `given` (`[{ sha, message, author, timeMs }]`, oldest first): HEAD and `main` move up. */
const onTop = (given, own) => {
  const moving = ref => ref.name === 'HEAD' || ref.name === 'main';
  const [top, ...rest] = given;
  const newest = [...own].reverse();
  return [
    ...newest.map((c, i) => ({
      sha: c.sha,
      summary: String(c.message ?? '').split('\n')[0],
      author: c.author,
      timeMs: c.timeMs,
      parents: [newest[i + 1]?.sha ?? top.sha],
      refs: i === 0 ? top.refs.filter(moving) : [],
    })),
    { ...top, refs: top.refs.filter(ref => !moving(ref)) },
    ...rest,
  ];
};

/**
 * `ctx`: { projectOf(id), error(code, message, data), mine(author), stampOf(p) — changes with a commit the page makes,
 * ownCommits(p) — the commits the page made or pulled, oldest first,
 * history — true (G-REAL), 'empty', 'not-repository', 'big', or commits by name (`[{ name, parents, refs?, summary? }]`),
 * blameToGraph }. Returns `{ methods, wrap(methods) }`: `wrap` makes the right side of the Git log answer G-REAL's
 * commits.
 */
export const graphMethods = ctx => {
  const { error } = ctx;
  const author = 'Fixture Person';
  const base =
    ctx.history === 'big'
      ? chainModel(BIG_ROWS)
      : ctx.history === 'empty'
        ? laidOutModel([], ctx.mine)
        : Array.isArray(ctx.history)
          ? laidOutModel(named(ctx.history, author), ctx.mine)
          : laidOutModel(named(G_REAL, author), ctx.mine);
  const repository = ctx.history !== 'not-repository';
  const snapshots = new Map();
  let made = 0;
  // The page's own commits (committed or pulled, `ctx.ownCommits(p)`, oldest first) on G-REAL's `main`, by the
  // repository's stamp; other histories stay as they are. `model` is the one of the snapshot a call is about.
  // In the order asked for: `base` is the history in date order; a chain is the same in both.
  const models = new Map();
  const modelOf = (p, order = 'date') => {
    const own = ctx.history === true ? (ctx.ownCommits?.(p) ?? []) : [];
    if (!own.length && (order === 'date' || !base.relaid)) return base;
    const key = own.length ? `${order} ${ctx.stampOf(p)}` : order;
    if (!models.has(key))
      models.set(
        key,
        own.length ? laidOutModel(onTop(named(G_REAL, author), own), ctx.mine, order) : base.relaid(order),
      );
    return models.get(key);
  };
  let model = base;

  const snapshotOf = (project, id) => {
    const p = ctx.projectOf(project);
    const snap = snapshots.get(id);
    if (!snap || snap.project !== project) throw error('stale-snapshot', 'no such snapshot', { reason: 'unknown' });
    if (snap.stamp !== ctx.stampOf(p)) {
      snapshots.delete(id);
      throw error('stale-snapshot', 'the history changed', { reason: 'changed' });
    }
    model = snap.model;
    return snap;
  };
  const rowIn = (value, field) =>
    Number.isSafeInteger(value) && value >= 0 && value < model.total
      ? value
      : (() => {
          throw error('invalid-params', `${field} is not a row of the snapshot`, { field });
        })();
  const reach = from => {
    const seen = new Set();
    const walk = [from];
    while (walk.length) {
      const r = walk.pop();
      if (seen.has(r)) continue;
      seen.add(r);
      walk.push(...model.parentsOf(r));
    }
    return seen;
  };

  const methods = {
    'git.graph.open': ({ project, order, text, author: who, path }) => {
      const p = ctx.projectOf(project);
      if (order !== 'date' && order !== 'grouped')
        throw error('invalid-params', 'order is date or grouped', { field: 'order' });
      checkFilters({ text, author: who }, error);
      if (!repository)
        return {
          repository: false,
          snapshot: null,
          rows: 0,
          truncated: false,
          order,
          filtered: false,
          reused: false,
          headRow: null,
          current: null,
          detached: false,
          shallow: false,
          refs: [],
          refsTruncated: false,
        };
      made += 1;
      const snapshot = `g_${made.toString(36).padStart(10, '0')}`;
      model = modelOf(p, order);
      if ((text || who || path) && model.filtered) model = model.filtered({ text, author: who, path });
      snapshots.set(snapshot, { project, stamp: ctx.stampOf(p), model, filtered: !!(text || who || path) });
      while (snapshots.size > 3) snapshots.delete(snapshots.keys().next().value);
      return {
        repository: true,
        snapshot,
        rows: model.total,
        truncated: false,
        order,
        filtered: !!(text || who || path),
        reused: false,
        headRow: model.total ? model.headRow : null,
        current: model.total ? 'main' : null,
        detached: false,
        shallow: false,
        refs: model.refs,
        refsTruncated: false,
      };
    },
    'git.graph.rows': ({ project, snapshot, start, count, list }) => {
      if ((list == null) === (start == null && count == null))
        throw error('invalid-params', 'one of start and count, or list', { field: 'list' });
      if (list == null && (!Number.isSafeInteger(count) || count < 1 || count > MAX_WINDOW))
        throw error('invalid-params', 'count is 1…200', { field: 'count' });
      if (
        list != null &&
        (!Array.isArray(list) || list.length < 1 || list.length > MAX_WINDOW || new Set(list).size !== list.length)
      )
        throw error('invalid-params', 'list is 1…200 different rows', { field: 'list' });
      snapshotOf(project, snapshot);
      if (list != null) {
        const sorted = list.map(r => rowIn(r, 'list')).sort((a, b) => a - b);
        // The companion checks each of the at most 16 runs against its index.
        const runs = sorted.filter((r, i) => i === 0 || sorted[i - 1] !== r - 1).length;
        if (runs > MAX_LIST_RUNS) throw error('invalid-params', 'too many runs in list', { field: 'list' });
        return { snapshot, served: list.length, rows: sorted.map(r => model.row(r)) };
      }
      if (!Number.isSafeInteger(start) || start < 0 || start > model.total)
        throw error('invalid-params', 'start is a row of the snapshot', { field: 'start' });
      const rows = [];
      for (let r = Math.max(0, start - MARGIN); r < Math.min(model.total, start + count + MARGIN); r++)
        rows.push(model.row(r));
      return { snapshot, served: count, rows };
    },
    'git.graph.find': ({ project, snapshot, sha }) => {
      if (typeof sha !== 'string' || !SHA.test(sha))
        throw error('invalid-params', 'sha is 7…64 hex digits', { field: 'sha' });
      snapshotOf(project, snapshot);
      return { row: model.find(sha) };
    },
    'git.graph.containing': ({ project, snapshot, row }) => {
      if (snapshotOf(project, snapshot).filtered)
        throw error('invalid-params', 'a filtered snapshot hides heads', { field: 'snapshot' });
      const start = rowIn(row, 'row');
      const seen = new Set();
      const walk = [start];
      while (walk.length) {
        const r = walk.pop();
        if (seen.has(r)) continue;
        seen.add(r);
        walk.push(...model.childrenOf(r));
      }
      const rank = ref =>
        ref.current
          ? 1
          : ref.kind === 'local'
            ? ref.name === 'main' || ref.name === 'master'
              ? 2
              : 4
            : ref.name === 'origin/main' || ref.name === 'origin/master'
              ? 3
              : 5;
      const branches = [...seen]
        .flatMap(r => model.refsOf(r))
        .filter(ref => ref.kind === 'local' || ref.kind === 'remote')
        .sort((a, b) => rank(a) - rank(b) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
        .map(ref => ({ name: ref.name, kind: ref.kind }));
      return { branches: branches.slice(0, MAX_CONTAINING), total: branches.length };
    },
    'git.graph.compare': ({ project, snapshot, a, b }) => {
      if (snapshotOf(project, snapshot).filtered)
        throw error('invalid-params', 'a filtered snapshot hides commits', { field: 'snapshot' });
      const A = reach(rowIn(a, 'a'));
      const B = reach(rowIn(b, 'b'));
      const onlyA = [...A].filter(r => !B.has(r)).sort((x, y) => x - y);
      const onlyB = [...B].filter(r => !A.has(r)).sort((x, y) => x - y);
      const both = [...A].filter(r => B.has(r));
      return {
        onlyA: onlyA.slice(0, MAX_COMPARE_ROWS),
        onlyB: onlyB.slice(0, MAX_COMPARE_ROWS),
        totalA: onlyA.length,
        totalB: onlyB.length,
        base: both.length ? Math.min(...both) : null,
      };
    },
  };

  /** The commit of G-REAL a sha starts, as `git.show` names it; null for another. */
  const shown = sha => {
    if (typeof sha !== 'string' || !SHA.test(sha) || ctx.history === 'big') return null;
    const r = base.find(sha);
    if (r === null) return null;
    const row = base.row(r);
    return {
      sha: row.sha,
      short: row.short,
      summary: row.summary,
      author: row.author,
      mine: row.mine,
      timeMs: row.timeMs,
      parents: base.parentsOf(r).map(p => base.shaAt(p)),
      refs: [],
      message: row.summary,
      files: [],
      outside: 0,
      truncated: false,
    };
  };

  const wrap = history => {
    if (!repository || ctx.history === 'empty' || ctx.history === 'big' || Array.isArray(ctx.history)) return;
    const show = history['git.show'];
    history['git.show'] = (params, extra) => shown(params?.sha) ?? show(params, extra);
    const changes = history['git.changes'];
    history['git.changes'] = (params, extra) => {
      const to = shown(params?.to);
      return to && (params.from == null || shown(params.from))
        ? { from: params.from ?? to.parents[0] ?? null, to: to.sha, files: [], outside: 0, truncated: false }
        : changes(params, extra);
    };
    if (!ctx.blameToGraph) return;
    const blame = history['git.blame'];
    history['git.blame'] = async (params, extra) => {
      const answer = await blame(params, extra);
      // The file's first line is f1's; the other commits are others of G-REAL.
      const first = answer.lines.find(line => line !== null);
      const others = ['c03', 'M1', 'c02', 'c01'];
      let next = 0;
      return {
        ...answer,
        commits: answer.commits.map((c, i) => {
          const got = shown(nameSha(i === first ? 'f1' : others[next++ % others.length]));
          return { ...c, sha: got.sha, short: got.short, summary: got.summary, timeMs: got.timeMs };
        }),
      };
    };
  };

  return { methods, wrap };
};
