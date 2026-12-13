// The types of ./groups.mjs, for the extension's unit tests that run against it (src/projects/demo/groups.test.ts).

/** A point of the project's feed, as the rules of the groups read it. */
export interface ScriptedGroupPoint {
  point: string;
  path: string;
  label: string;
  timeMs: number;
  content?: boolean;
  group?: string | null;
}

export interface ScriptedGroupSummary {
  action: string;
  files: number;
  group: string;
  label: string;
  paths: string[];
  timeMs: number;
  withText: number;
}

export declare const groupKey: (group: string, timeMs: number) => string;
export declare const groupTime: (points: readonly { group?: string | null; timeMs: number }[], now: number) => number;
export declare const foldedKeys: (points: readonly ScriptedGroupPoint[]) => Set<string>;
export declare const inFolded: (folded: ReadonlySet<string>, point: ScriptedGroupPoint) => boolean;
export declare const windowGroups: (
  points: readonly ScriptedGroupPoint[],
  folded: ReadonlySet<string>,
  window: { hi: number | null; lo: number; since?: number | null },
) => ScriptedGroupSummary[];
export declare const groupPage: <P extends ScriptedGroupPoint>(
  points: readonly P[],
  group: string,
  timeMs: number,
  cursor: string | null | undefined,
  limit: number,
) => { files: number; next: string | null; points: P[] } | 'not-found' | 'cursor';
export declare const systemMarkName: (mark: {
  operation: string;
  sha?: string;
  branch?: string;
  from?: string;
  remote?: string;
  commits?: number;
}) => string;
