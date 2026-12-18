/**
 * Seam `ProjectPartHandlers` (project-parts §4.14) — the parts of a project besides its registry record and its own
 * records under a prefix (./projectRecords.ts), each saying what becomes of it when two projects merge and when a
 * project goes: a project's links and the tabs remembered for them, its chosen mark, its tab groups, the folder it
 * showed last, the editor profile chosen for it, its settings and its own memory of its folders (project-settings) —
 * and what a folder taken from it takes along (`removeFolder`). A merge and the removal of a project walk the list in
 * its order; a part that fails does not stop the others.
 *
 * Which parts there are is the Projects section's composition (src/app/projects/projectPartHandlers.ts): this module
 * names the shape and the walks. No DOM, no React.
 */

/** One part of a project. */
export interface ProjectPartHandler {
  /** Stable for the part (`links`, `mark`, …): what the dialog's line is of. */
  readonly id: string;
  /** What becomes of the part when `from` is merged into `into`, one line of the merge's dialog; null: nothing to say. */
  describe?(into: string, from: string): Promise<string | null>;
  /** `from` merged into `into`: the part of `from` becomes, or joins, `into`'s; `from`'s own record goes after. */
  merge(from: string, into: string): Promise<void>;
  /** The project went: its part goes (a record under a prefix goes with the project's own records already). */
  forget(id: string): Promise<void>;
  /**
   * What puts the project's part back as it is now — the merge's «Undo»; absent: the project's snapshot of its own
   * records gives it back.
   */
  keep?(id: string): Promise<() => Promise<void>>;
  /**
   * A folder taken from the project (project-parts §4.6): what of the part is of that folder in this project goes
   * (project-settings: the project's own memory of the folder); the answer puts it back — the removal's «Undo». Absent:
   * nothing of the part is a folder's.
   */
  removeFolder?(id: string, folder: string): Promise<() => Promise<void>>;
}

export type ProjectPartHandlers = readonly ProjectPartHandler[];

/** Every part's line of the merge's dialog, in the list's order; a part with nothing to say has none. */
export const describeProjectParts = async (
  handlers: ProjectPartHandlers,
  into: string,
  from: string,
): Promise<string[]> => {
  const lines: string[] = [];
  for (const handler of handlers) {
    const line = await handler.describe?.(into, from).catch(() => null);
    if (line) lines.push(line);
  }
  return lines;
};

/** Every part merged, in the list's order; a part that fails is passed over. Never rejects. */
export const mergeProjectParts = async (handlers: ProjectPartHandlers, from: string, into: string): Promise<void> => {
  for (const handler of handlers)
    try {
      await handler.merge(from, into);
    } catch {
      // the others still merge
    }
};

/** Every part of these projects forgotten. Never rejects. */
export const forgetProjectParts = async (handlers: ProjectPartHandlers, ids: readonly string[]): Promise<void> => {
  for (const id of ids)
    for (const handler of handlers)
      try {
        await handler.forget(id);
      } catch {
        // nothing more to lose
      }
};

/** What gives the parts of these projects back as they are now; one call puts every one back. Never rejects. */
export const keepProjectParts = async (
  handlers: ProjectPartHandlers,
  ids: readonly string[],
): Promise<() => Promise<void>> => {
  const back: (() => Promise<void>)[] = [];
  for (const id of ids)
    for (const handler of handlers)
      try {
        if (handler.keep) back.push(await handler.keep(id));
      } catch {
        // that part is not given back
      }
  return async () => {
    for (const put of back)
      try {
        await put();
      } catch {
        // the others still come back
      }
  };
};

/** A folder taken from a project: every part's share of it goes; one call puts every one back. Never rejects. */
export const removeFolderProjectParts = async (
  handlers: ProjectPartHandlers,
  id: string,
  folder: string,
): Promise<() => Promise<void>> => {
  const back: (() => Promise<void>)[] = [];
  for (const handler of handlers)
    try {
      if (handler.removeFolder) back.push(await handler.removeFolder(id, folder));
    } catch {
      // that part keeps its share
    }
  return async () => {
    for (const put of back)
      try {
        await put();
      } catch {
        // the others still come back
      }
  };
};
