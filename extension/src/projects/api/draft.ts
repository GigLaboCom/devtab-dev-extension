/**
 * DRAFT of the companion's methods `git.graph.*` (the commit graph read in windows: `open`, `rows`, `find`,
 * `containing`, `compare`) and of its error `stale-snapshot`, typed by hand until the companion's contract carries
 * them: ./companion-api-v1/ stays its byte-for-byte copy. When it does, scripts/contract-sync.mjs brings the schemas,
 * the vectors and the generated types (./types.gen.ts): this module goes, its types come from there (through
 * ../types.ts), the methods are called as every other one and the error code is the contract's.
 *
 * The page calls them only while the backend's `methods` lists `open`, `rows` and `find` (`offersGraph`).
 */
import { CompanionError } from '../types';
import type { CallOptions, ProjectBackend } from '../backend';
import type { ErrorCode } from './types.gen';

export type GraphOrder = 'date' | 'grouped';
export type GraphRefKind = 'head' | 'local' | 'remote' | 'tag';
export interface GraphRef {
  name: string;
  kind: GraphRefKind;
  current: boolean;
}
export interface GraphEdge {
  row: number;
  lane: number;
  color: number;
  dashed: boolean;
}
export interface GraphRow {
  row: number;
  sha: string;
  short: string;
  summary: string;
  author: string;
  mine: boolean;
  timeMs: number;
  lane: number;
  color: number;
  /** To the parents, in the parents' order. */
  parents: GraphEdge[];
  /** The children `graphLongEdgeRows` rows above or more, by ascending row. */
  longChildren: GraphEdge[];
  children: number;
  parentCount: number;
  outside: number;
  boundary: boolean;
  onHead: boolean;
  refs: GraphRef[];
  refsMore: number;
  edgesMore: number;
}

export interface GraphOpenParams {
  project: string;
  order: GraphOrder;
  text?: string | null;
  author?: string | null;
  path?: string | null;
}
export interface GraphOpen {
  repository: boolean;
  snapshot: string | null;
  rows: number;
  truncated: boolean;
  order: GraphOrder;
  filtered: boolean;
  reused: boolean;
  headRow: number | null;
  current: string | null;
  detached: boolean;
  shallow: boolean;
  refs: { name: string; kind: GraphRefKind; row: number; current: boolean }[];
  refsTruncated: boolean;
}

/** A window (`start`, `count`; the companion adds 30 rows above and below) or a list of rows. */
export type GraphRowsParams =
  | { project: string; snapshot: string; start: number; count: number }
  | { project: string; snapshot: string; list: number[] };
export interface GraphRows {
  snapshot: string;
  /** How many of `count` were served: rows `max(0, start − 30) … min(rows, start + served + 30) − 1`. */
  served: number;
  rows: GraphRow[];
}

export interface GraphFindParams {
  project: string;
  snapshot: string;
  sha: string;
}
export interface GraphFound {
  row: number | null;
}

export interface GraphContainingParams {
  project: string;
  snapshot: string;
  row: number;
}
export interface GraphContaining {
  branches: { name: string; kind: 'local' | 'remote' }[];
  total: number;
}

export interface GraphCompareParams {
  project: string;
  snapshot: string;
  a: number;
  b: number;
}
export interface GraphCompared {
  onlyA: number[];
  onlyB: number[];
  totalA: number;
  totalB: number;
  base: number | null;
}

export interface GraphMethods {
  'git.graph.open': { params: GraphOpenParams; result: GraphOpen };
  'git.graph.rows': { params: GraphRowsParams; result: GraphRows };
  'git.graph.find': { params: GraphFindParams; result: GraphFound };
  'git.graph.containing': { params: GraphContainingParams; result: GraphContaining };
  'git.graph.compare': { params: GraphCompareParams; result: GraphCompared };
}
export type GraphMethod = keyof GraphMethods;

/** Every method of the draft. */
export const GRAPH_METHODS: readonly GraphMethod[] = [
  'git.graph.open',
  'git.graph.rows',
  'git.graph.find',
  'git.graph.containing',
  'git.graph.compare',
];

/** What the Git log's table needs: without one of them the view keeps its list. */
export const GRAPH_TABLE_METHODS: readonly GraphMethod[] = ['git.graph.open', 'git.graph.rows', 'git.graph.find'];

/** Whether a backend's methods let the page show the graph. */
export const offersGraph = (methods: readonly string[]): boolean =>
  GRAPH_TABLE_METHODS.every(method => methods.includes(method));

/** A draft method, called by name through the page's backend (not in the contract's types yet). */
export const callGraph = <M extends GraphMethod>(
  backend: Pick<ProjectBackend, 'call'>,
  method: M,
  params: GraphMethods[M]['params'],
  options?: Pick<CallOptions<'git.log'>, 'signal'>,
): Promise<GraphMethods[M]['result']> =>
  (
    backend.call as unknown as (
      method: string,
      params: unknown,
      options?: Pick<CallOptions<'git.log'>, 'signal'>,
    ) => Promise<GraphMethods[M]['result']>
  )(method, params, options);

const staleCode: string = 'stale-snapshot';
/**
 * The snapshot is unknown (dropped, the companion restarted, another project's), the history changed since it was
 * opened, or the refs kept changing while it was built: open it again. `data.reason` says which.
 */
export const STALE_SNAPSHOT = staleCode as ErrorCode;
export type StaleReason = 'unknown' | 'changed' | 'changing';

/** The draft's error codes, which a companion may send before the contract's copy names them. */
export const DRAFT_ERRORS: readonly ErrorCode[] = [STALE_SNAPSHOT];

/** The reason of a `stale-snapshot`, or null for another error. */
export const staleReason = (error: unknown): StaleReason | null => {
  if (!(error instanceof CompanionError) || error.code !== STALE_SNAPSHOT) return null;
  const reason = error.data?.reason;
  return reason === 'changed' || reason === 'changing' ? reason : 'unknown';
};

/** The graph's limits the companion announced (`welcome.limits`), each absent when it did not. */
export interface GraphLimits {
  /** The largest `count` of `git.graph.rows`. */
  maxGraphWindow?: number;
  /** An edge of this many rows or more is long. */
  graphLongEdgeRows?: number;
}

/** The graph's limits out of a `welcome.limits` (any shape): only positive integers are taken. */
export const graphLimitsOf = (limits: unknown): GraphLimits | undefined => {
  if (typeof limits !== 'object' || limits === null) return undefined;
  const of = (key: string): number | undefined => {
    const value = (limits as Record<string, unknown>)[key];
    return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined;
  };
  const window = of('maxGraphWindow');
  const long = of('graphLongEdgeRows');
  return window === undefined && long === undefined
    ? undefined
    : {
        ...(window !== undefined && { maxGraphWindow: window }),
        ...(long !== undefined && { graphLongEdgeRows: long }),
      };
};
