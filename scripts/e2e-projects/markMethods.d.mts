// The types of ./markMethods.mjs, for the extension's unit tests that run against it (src/projects/demo/marks.test.ts).
export declare const MARK_METHODS: string[];

/** A point of a file's feed, as the rule of the file at a label reads it. */
export interface ScriptedMarkedPoint {
  point: string;
  label: string;
  source: string;
  timeMs: number;
  content?: boolean;
}

export type ScriptedMarkState =
  { state: 'version'; point: string } | { state: 'now' } | { state: 'absent' } | { state: 'unknown' };

/** The file at `at` by its points, newest first; `fileNow`: a regular file is there now. */
export declare const stateAt: (
  points: readonly ScriptedMarkedPoint[],
  at: number,
  fileNow: boolean,
) => ScriptedMarkState;
