/**
 * A row of the commit graph as the companion sends it (`git.graph.rows`). Declared here until the contract's copy in the
 * extension has the type; then it comes from `@src/projects/types`.
 */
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
  /** The children L rows above or more, by ascending row. */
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
