/**
 * Long actions of git on the page (D75): a switch of branches, a branch made, renamed or deleted, a fetch, a pull, a
 * push, a commit, its undo, changes discarded. One runs at a time, and while it runs the page shows it — the button or
 * the item that started it says what goes on with a spinner, the project's bar has a strip of progress with the same
 * words, and after `STILL_WORKING_AFTER_MS` the strip says it is still working, with «Cancel» where the companion can
 * stop the method (its contract says so: `CANCELLABLE`) and that it cannot be stopped where it cannot.
 *
 * Meanwhile the project takes no edits and no other write (`busy`, the reason the parts give for an inactive write;
 * the editor is read only), while reading and scrolling go on. An action that rewrites files on disk (a switch, a pull,
 * discarded changes) first writes what waits to be saved in the editor (`beforeTree`, as an IDE saves its documents
 * before a checkout), so no edit is caught halfway. When the action ends — done, refused or cancelled — `settled` is
 * bumped and every part reads again: the tree, the open file, the Commit view, the Git log and its graph, the branches.
 *
 * No timers of its own beyond the one that says «still working»: a test steps it on fake timers.
 */
import { TEXT } from './text';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Method } from '@src/projects/types';

/** After this long an action still running says so (and offers Cancel where the companion can stop it). */
export const STILL_WORKING_AFTER_MS = 3_000;

/** The writes of git the companion's contract says it can cancel (a `cancel` frame ends them with `cancelled`). */
export const CANCELLABLE: ReadonlySet<Method> = new Set<Method>(['git.fetch', 'git.push', 'git.commit']);

export interface GitActionSpec {
  /** What goes on, in the page's words: «Switching to main…». */
  label: string;
  /** The companion's method: a part shows its own button as going while this method runs. */
  method: Method;
  /** Aborts the call: Cancel is offered with it only where the companion cancels the method (`CANCELLABLE`). */
  abort?: AbortController;
  /** The action rewrites files on disk: what waits to be saved in the editor is written first. */
  writesTree?: boolean;
}

/** The action running now. */
export interface RunningGitAction {
  label: string;
  method: Method;
  /** Past `STILL_WORKING_AFTER_MS`: «still working…». */
  slow: boolean;
  /** Stops it; null where the companion cannot. */
  cancel: (() => void) | null;
  /** A new number for each action. */
  n: number;
}

export interface GitActivity {
  running: RunningGitAction | null;
  /** Why an edit or a write is not taken now (an action runs); null when nothing runs. */
  busy: string | null;
  /**
   * Runs one action, the only one: it is shown while `work` runs, and every part reads again once it ends. Rejects at
   * once, running nothing, while another runs.
   */
  run<T>(spec: GitActionSpec, work: () => Promise<T>): Promise<T>;
  /** Something to write before an action that rewrites files (the editor's waiting edit); returns the undo. */
  beforeTree(flush: () => Promise<void>): () => void;
  /** Bumped when an action ends (done, refused or cancelled): every part reads again. */
  settled: number;
}

export const useGitActivity = (onSettled?: () => void): GitActivity => {
  const [running, setRunning] = useState<RunningGitAction | null>(null);
  const [settled, setSettled] = useState(0);
  // The lock is a ref, not the state: a second click in the same turn finds it taken.
  const lock = useRef(false);
  const counter = useRef(0);
  const befores = useRef(new Set<() => Promise<void>>());
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const settledRef = useRef(onSettled);
  settledRef.current = onSettled;

  const n = running?.n ?? null;
  const slow = running?.slow ?? false;
  useEffect(() => {
    if (n === null || slow) return;
    const timer = setTimeout(
      () => setRunning(r => (r && r.n === n ? { ...r, slow: true } : r)),
      STILL_WORKING_AFTER_MS,
    );
    return () => clearTimeout(timer);
  }, [n, slow]);

  const run = useCallback(async <T>(spec: GitActionSpec, work: () => Promise<T>): Promise<T> => {
    if (lock.current) throw new Error(TEXT.progress.oneAtATime);
    lock.current = true;
    const abort = spec.abort;
    const cancel = abort && CANCELLABLE.has(spec.method) ? () => abort.abort() : null;
    setRunning({ label: spec.label, method: spec.method, slow: false, cancel, n: ++counter.current });
    try {
      // A waiting edit that cannot be written now (the companion refused it) stays in the editor: the action goes on.
      if (spec.writesTree) for (const flush of [...befores.current]) await flush().catch(() => undefined);
      return await work();
    } finally {
      lock.current = false;
      if (live.current) {
        setRunning(null);
        setSettled(s => s + 1);
        settledRef.current?.();
      }
    }
  }, []);

  const beforeTree = useCallback((flush: () => Promise<void>) => {
    befores.current.add(flush);
    return () => {
      befores.current.delete(flush);
    };
  }, []);

  return useMemo(
    () => ({
      running,
      busy: running ? TEXT.progress.busy(running.label) : null,
      run,
      beforeTree,
      settled,
    }),
    [running, run, beforeTree, settled],
  );
};

/** The remote of an upstream (`origin/main` → `origin`), for an action's words; null without one. */
export const remoteOf = (upstream: string | null | undefined): string | null => {
  const at = upstream ? upstream.indexOf('/') : -1;
  return upstream && at > 0 ? upstream.slice(0, at) : null;
};

/** An activity that shows nothing and holds nothing (a part rendered alone, in a test): each action just runs. */
export const NO_GIT_ACTIVITY: GitActivity = {
  running: null,
  busy: null,
  run: (_spec, work) => work(),
  beforeTree: () => () => undefined,
  settled: 0,
};
