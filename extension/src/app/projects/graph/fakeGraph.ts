/**
 * For the tests: a backend that answers the Git log's methods over a commit graph of the test's — the history G-REAL
 * (49 commits: two merges, an octopus, a long edge, a branch of its own; the same as the scripted companion's and the
 * geometry's tables), any history by name (filtered by text, author and path as the companion filters), or a chain of
 * any length made row by row — with every call written down,
 * the windows held until the test lets them go, and a call failed as the test says. Not part of the app.
 */
import { CONTRACT_METHODS } from '@src/projects/api/types.gen';
import { keptOnly, layOut, nameSha, rowOf } from '@src/projects/demo/graph';
import { CompanionError } from '@src/projects/types';
import type { ProjectBackend } from '@src/projects/backend';
import type { GraphCommit } from '@src/projects/demo/graph';
import type {
  CommitShown,
  ErrorCode,
  GitRefs,
  GraphContaining,
  GraphOpen,
  GraphOrder,
  GraphRef,
  GraphRow,
  GraphRows,
  Method,
  Params,
  ProjectSummary,
  Result,
} from '@src/projects/types';

/** The commit graph's methods (`git.graph.*`): what a companion before the graph does not list. */
export const GRAPH_METHODS: readonly Method[] = CONTRACT_METHODS.filter(m => m.startsWith('git.graph.'));

export const PROJECT: ProjectSummary = {
  id: 'p_graphtest1',
  name: 'graph',
  displayPath: '~/graph',
  class: 'view',
  via: 'terminal',
  state: 'open',
};

/** A commit by name: its parents by name, its labels. */
export interface NamedCommit {
  name: string;
  parents: readonly string[];
  refs?: readonly GraphRef[];
  /** The person's own; absent: every third commit from the newest is. */
  mine?: boolean;
  /** The files it changed (none by default): what a `path` filter finds. */
  paths?: readonly string[];
}

/** The filters of `git.graph.open`, as the companion takes them. */
export interface GraphFilter {
  text?: string;
  author?: string;
  path?: string;
}

const local = (name: string, current = false): GraphRef => ({ name, kind: 'local', current });

/** G-REAL in date order (row = index). */
export const G_REAL: readonly NamedCommit[] = [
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
    return { name: `c${String(n).padStart(2, '0')}`, parents: [n === 6 ? 'M1' : `c${String(n - 1).padStart(2, '0')}`] };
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

/** G-REAL's commits by row in the order `grouped`: what a merge brought in right under it. */
export const G_GROUPED: readonly string[] = [
  'M2',
  'L1',
  'O',
  'c1',
  'b1',
  'a1',
  ...Array.from({ length: 32 }, (_, i) => `c${String(37 - i).padStart(2, '0')}`),
  'M1',
  'f2',
  'f1',
  'c05',
  'c04',
  'c03',
  'c02',
  'c01',
  'c00',
  'p2',
  'p1',
];

/** When the commits of a test history were made: a minute apart, the newest first. */
const BASE_MS = Date.UTC(2026, 10, 30, 12);

/** What the graph's methods answer from. */
interface Model {
  total: number;
  row(r: number): GraphRow;
  find(sha: string): number | null;
  headRow: number | null;
  refs: GraphOpen['refs'];
  /** The same history in the order `git.graph.open` asks for; absent: one order (a chain is the same in both). */
  ordered?: (order: GraphOrder) => Model;
  /** The commits a filter keeps, the edges across the others dashed; absent: a filter keeps them all. */
  filtered?: (filter: GraphFilter) => Model;
}

/** Whether a commit matches a filter as the companion's do: parts of the message and the author, case aside; a path. */
const matches = (c: GraphCommit, paths: readonly string[], filter: GraphFilter): boolean =>
  (!filter.text || c.summary.toLowerCase().includes(filter.text.toLowerCase())) &&
  (!filter.author || c.author.toLowerCase().includes(filter.author.toLowerCase())) &&
  (!filter.path || paths.some(p => p === filter.path || p.startsWith(`${filter.path}/`)));

/**
 * A history by name, laid out as the companion lays it out; a commit's summary is `Commit <name>`. Filtered, only the
 * commits that match, a hidden parent replaced by the nearest kept commits below it (dashed), HEAD's row null if hidden.
 */
export const namedModel = (
  commits: readonly NamedCommit[],
  order: GraphOrder = 'date',
  filter: GraphFilter = {},
): Model => {
  const all: GraphCommit[] = commits.map((c, i) => ({
    sha: nameSha(c.name),
    summary: `Commit ${c.name}`,
    author: i % 3 === 0 ? 'Fixture Person' : 'Someone Else',
    mine: c.mine ?? i % 3 === 0,
    timeMs: BASE_MS - i * 60_000,
    parents: c.parents.map(p => ({ sha: nameSha(p), dashed: false })),
    refs: [...(c.refs ?? [])],
  }));
  const filtering = !!(filter.text || filter.author || filter.path);
  const graph = filtering
    ? keptOnly(all, new Set(all.filter((c, i) => matches(c, commits[i]!.paths ?? [], filter)).map(c => c.sha)))
    : all;
  const layout = layOut(graph, all[0]?.sha ?? null, order);
  return {
    total: layout.commits.length,
    row: r => rowOf(layout, r),
    find: sha => {
      const found = layout.commits.findIndex(c => c.sha.startsWith(sha.toLowerCase()));
      return found < 0 ? null : found;
    },
    headRow: layout.headRow,
    refs: layout.commits.flatMap((c, row) => c.refs.map(ref => ({ ...ref, row }))),
    ordered: other => namedModel(commits, other, filter),
    filtered: asked => namedModel(commits, order, asked),
  };
};

const hex = (n: number): string => n.toString(16).padStart(8, '0');

/** One line of `total` commits, made row by row (none is kept): for a history of any length. */
export const chainModel = (total: number): Model => ({
  total,
  row: r => ({
    row: r,
    sha: `${hex(r)}${hex(r ^ 0x5a5a5a5a)}${hex(r * 7)}${hex(r * 13)}${hex(r * 31)}`.slice(0, 40),
    short: hex(r).slice(1, 8),
    summary: `Commit ${r}`,
    author: 'Fixture Person',
    mine: false,
    timeMs: BASE_MS - r * 60_000,
    lane: 1,
    color: 585482318,
    parents: r + 1 < total ? [{ row: r + 1, lane: 1, color: 585482318, dashed: false }] : [],
    longChildren: [],
    children: r > 0 ? 1 : 0,
    parentCount: r + 1 < total ? 1 : 0,
    outside: 0,
    boundary: false,
    onHead: true,
    refs: r === 0 ? [{ name: 'HEAD', kind: 'head', current: false }] : [],
    refsMore: 0,
    edgesMore: 0,
  }),
  find: sha => {
    const r = parseInt(sha.slice(0, 8), 16);
    return Number.isSafeInteger(r) && r < total ? r : null;
  },
  headRow: total ? 0 : null,
  refs: total ? [{ name: 'HEAD', kind: 'head', current: false, row: 0 }] : [],
});

export interface Call {
  method: string;
  params: Record<string, unknown>;
}

export interface FakeGraphBackend extends ProjectBackend {
  calls: Call[];
  /** Calls of one method. */
  of(method: string): Call[];
  /** Windows wait until `release`; `holding` again holds the next ones. */
  holding: boolean;
  release(): Promise<void>;
  /** The next calls of a method fail with these (oldest first). */
  failNext(method: string, code: ErrorCode, data?: Record<string, unknown>): void;
  /** A window answers only this many of what it was asked (`served`). */
  serveAtMost: number | null;
  /** The model the next `git.graph.open` takes (a history changed). */
  model: Model;
  /** The project is a folder inside its repository: every snapshot is filtered. */
  subfolder: boolean;
  /** What `git.graph.containing` answers for a row; null: the branches the model's rows reach. */
  containing: ((row: number) => GraphContaining) | null;
}

/** The branches whose rows reach `row` (its descendants, itself included), in the order of labels, 100 at most. */
const containingIn = (m: Model, row: number, current: string): GraphContaining => {
  const reached = new Set([row]);
  for (let r = row - 1; r >= 0; r--) if (m.row(r).parents.some(p => reached.has(p.row))) reached.add(r);
  const rank = (ref: GraphRef): number =>
    ref.kind === 'local'
      ? ref.name === current
        ? 1
        : ref.name === 'main' || ref.name === 'master'
          ? 2
          : 4
      : ref.name === 'origin/main' || ref.name === 'origin/master'
        ? 3
        : 5;
  const branches = [...reached]
    .flatMap(r => m.row(r).refs)
    .filter(ref => ref.kind === 'local' || ref.kind === 'remote')
    .sort((a, b) => rank(a) - rank(b) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .map(ref => ({ name: ref.name, kind: ref.kind }));
  return { branches: branches.slice(0, 100), total: branches.length };
};

export const fakeGraphBackend = ({
  model,
  graph = true,
  repository = true,
}: {
  model: Model;
  /** Whether it offers the graph's methods (an older companion does not). */
  graph?: boolean;
  repository?: boolean;
}): FakeGraphBackend => {
  const failures = new Map<string, { code: ErrorCode; data?: Record<string, unknown> }[]>();
  const held: (() => void)[] = [];
  const snapshots = new Map<string, Model>();
  const filteredSnapshots = new Set<string>();
  let opened = 0;
  const methods: Method[] = [
    'git.refs',
    'git.log',
    'git.show',
    'git.changes',
    'git.diff',
    ...(graph ? GRAPH_METHODS : []),
  ];

  const shown = (m: Model, sha: string): CommitShown => {
    const r = m.find(sha);
    if (r === null) throw new CompanionError('not-found', `no commit ${sha}`);
    const row = m.row(r);
    return {
      sha: row.sha,
      short: row.short,
      summary: row.summary,
      author: row.author,
      mine: row.mine,
      timeMs: row.timeMs,
      parents: row.parents.map(p => m.row(p.row).sha),
      refs: [],
      message: row.summary,
      files: [],
      outside: 0,
      truncated: false,
    };
  };

  const answer = (method: string, params: Record<string, unknown>): unknown => {
    const m = fake.model;
    switch (method) {
      case 'git.refs':
        return {
          repository,
          branches: repository
            ? [{ name: 'main', current: true, remote: false, sha: m.total ? m.row(0).sha : '' }]
            : [],
          head: { branch: repository ? 'main' : null, sha: m.total ? m.row(0).sha : null },
          main: null,
          tags: [],
          truncated: false,
        } satisfies GitRefs;
      case 'git.log': {
        const commits = Array.from({ length: Math.min(m.total, 50) }, (_, r) => {
          const { sha, short, summary, author, mine, timeMs, parents, refs } = shown(m, m.row(r).sha);
          return { sha, short, summary, author, mine, timeMs, parents, refs };
        });
        return { commits, next: null };
      }
      case 'git.show':
        return shown(m, String(params.sha));
      case 'git.changes':
        return { from: params.from ?? null, to: params.to, files: [], outside: 0, truncated: false };
      case 'git.graph.open': {
        if (!repository)
          return {
            repository: false,
            snapshot: null,
            rows: 0,
            truncated: false,
            order: 'date',
            filtered: false,
            reused: false,
            headRow: null,
            current: null,
            detached: false,
            shallow: false,
            refs: [],
            refsTruncated: false,
          } satisfies GraphOpen;
        opened += 1;
        const snapshot = `g_${String(opened).padStart(10, '0')}`;
        const order = params.order === 'grouped' ? 'grouped' : 'date';
        // The model is the history by date (a test may have shaped its rows); grouped, the same history laid out again.
        const { text, author, path } = params as GraphFilter;
        const asked = text || author || path ? (m.filtered?.({ text, author, path }) ?? m) : m;
        const ordered = order === 'grouped' ? (asked.ordered?.(order) ?? asked) : asked;
        snapshots.set(snapshot, ordered);
        const filtered = fake.subfolder || !!(params.text || params.author || params.path);
        if (filtered) filteredSnapshots.add(snapshot);
        return {
          repository: true,
          snapshot,
          rows: ordered.total,
          truncated: false,
          order,
          filtered,
          reused: false,
          headRow: ordered.headRow,
          current: 'main',
          detached: false,
          shallow: false,
          refs: ordered.refs,
          refsTruncated: false,
        } satisfies GraphOpen;
      }
      case 'git.graph.rows': {
        const snap = snapshots.get(String(params.snapshot));
        if (!snap) throw new CompanionError('stale-snapshot', 'no such snapshot', { reason: 'unknown' });
        // A list: exactly those rows, in order, no neighbourhood.
        if (Array.isArray(params.list)) {
          const list = [...(params.list as number[])].sort((a, b) => a - b);
          return { snapshot: String(params.snapshot), served: list.length, rows: list.map(r => snap.row(r)) };
        }
        const start = Number(params.start);
        const asked = Number(params.count);
        const served = fake.serveAtMost === null ? asked : Math.min(asked, fake.serveAtMost);
        const rows: GraphRow[] = [];
        for (let r = Math.max(0, start - 30); r < Math.min(snap.total, start + served + 30); r++)
          rows.push(snap.row(r));
        return { snapshot: String(params.snapshot), served, rows } satisfies GraphRows;
      }
      case 'git.graph.find': {
        const snap = snapshots.get(String(params.snapshot));
        if (!snap) throw new CompanionError('stale-snapshot', 'no such snapshot', { reason: 'unknown' });
        return { row: snap.find(String(params.sha)) };
      }
      case 'git.graph.containing': {
        const snap = snapshots.get(String(params.snapshot));
        if (!snap) throw new CompanionError('stale-snapshot', 'no such snapshot', { reason: 'unknown' });
        if (filteredSnapshots.has(String(params.snapshot)))
          throw new CompanionError('invalid-params', 'a filtered snapshot', { field: 'snapshot' });
        const row = Number(params.row);
        return fake.containing ? fake.containing(row) : containingIn(snap, row, 'main');
      }
      default:
        throw new CompanionError('unknown-method', `unknown method ${method}`);
    }
  };

  const fake: FakeGraphBackend = {
    name: 'companion',
    calls: [],
    of: method => fake.calls.filter(c => c.method === method),
    holding: false,
    serveAtMost: null,
    model,
    subfolder: false,
    containing: null,
    async release() {
      while (held.length) held.shift()!();
      await Promise.resolve();
    },
    failNext(method, code, data) {
      failures.set(method, [...(failures.get(method) ?? []), { code, ...(data && { data }) }]);
    },
    connect: () => Promise.resolve({ state: 'ready' }),
    capabilities: () => ({ methods, demo: false }),
    call<M extends Method>(method: M, params: Params<M>): Promise<Result<M>> {
      const asked: Record<string, unknown> = { ...(params as object) };
      fake.calls.push({ method, params: asked });
      if (!methods.includes(method))
        return Promise.reject(new CompanionError('unknown-method', `unknown method ${method}`));
      const failure = failures.get(method)?.shift();
      const run = (): Promise<Result<M>> =>
        failure
          ? Promise.reject(new CompanionError(failure.code, `${method} failed`, failure.data))
          : new Promise((resolve, reject) => {
              try {
                resolve(answer(method, { ...asked }) as Result<M>);
              } catch (error) {
                reject(error);
              }
            });
      if (method === 'git.graph.rows' && fake.holding)
        return new Promise<Result<M>>((resolve, reject) => held.push(() => void run().then(resolve, reject)));
      return run();
    },
    subscribe: () => () => undefined,
    onState: () => () => undefined,
    status: () => ({ state: 'ready', connecting: false }),
    requestPermission: () => Promise.resolve(true),
    retry: () => undefined,
    dispose: () => undefined,
  };
  return fake;
};
