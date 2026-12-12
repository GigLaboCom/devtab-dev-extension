/**
 * One open project: its state and status, the file the address names and how the editor shows it, and the events
 * that make the parts read again. The parts take what they need from it; none of them talks to another.
 */
import { useGitActivity } from './gitActivity';
import { go, routeHash } from '../route';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { GitActivity } from './gitActivity';
import type { ProjectBackend } from '@src/projects/backend';
import type {
  FilePoint,
  GitStatus,
  HistoryPoint,
  Method,
  ProjectState,
  ProjectSummary,
  TreeEntry,
} from '@src/projects/types';

/** How long the page must have been left for a return to it to read everything again. */
export const RESYNC_AFTER_MS = 2000;

/** How the editor shows the open file. */
export type EditorView =
  /** The file itself: editable in a writable project. */
  | { kind: 'file' }
  /** HEAD on the left, the file on disk on the right. */
  | { kind: 'diff' }
  /** A point of the file's history on the left, the file on disk on the right. */
  | { kind: 'point'; point: HistoryPoint; label: string }
  /** Two points of the history. */
  | { kind: 'points'; a: FilePoint; b: FilePoint }
  /**
   * The file between two revisions of the git history (D71): `to` a commit or `now` (the disk); without `from`, the
   * first parent of `to`; `oldPath` the old side's path of a renamed file; `title` what the editor's bar says.
   */
  | { kind: 'revs'; from?: string; to: string; oldPath?: string; mergeBase?: boolean; title: string };

export interface Reveal {
  line?: number;
  column?: number;
  hunk?: number;
  /** A new number for each request, so the same line can be revealed twice. */
  n: number;
}

export interface Workspace {
  backend: ProjectBackend;
  project: ProjectSummary;
  state: ProjectState | null;
  status: GitStatus | null;
  /** Bumped by every event of the project and every write the page made: parts read again. */
  version: number;
  /** Bumped by every `git.changed` (something under `.git` changed): the Git log's graph is brought up to date. */
  gitVersion: number;
  /** The paths the last `files.changed` named, with its number. */
  changed: { paths: string[]; n: number };
  /**
   * How often the connection came back (a new `hello` answered, or an older companion's `server.restarted`): each time
   * every part reads again, the open file included.
   */
  generation: number;
  path: string | undefined;
  view: EditorView;
  reveal: Reveal | null;
  /**
   * Opens a file, or shows the open one another way. Without a `view` the file keeps how it is shown: the open file its
   * view (a second click on it changes nothing), another one the file or diff the person last chose for it while it
   * still has changes, else the file itself.
   */
  open(path: string, view?: EditorView, reveal?: Omit<Reveal, 'n'>): void;
  setView(view: EditorView): void;
  revealHunk(index: number): void;
  refresh(): void;
  /** Whether the backend offers the method: an action whose method it does not offer is inactive, with why. */
  can(method: Method): boolean;
  /**
   * Whether deleting goes to the Trash: the companion offers `file.delete` and its `companion.state.deletePolicy` is
   * not `unavailable` (an older companion says `trash` without one; for it the offer alone decides).
   */
  trash: boolean;
  /** Something failed: said once, in the page's status line. */
  error: string | null;
  setError(message: string | null): void;
  /** The project's root folder as the Files tree last listed it; null before it did (nothing reads it for this). */
  root: readonly TreeEntry[] | null;
  noteRoot(entries: readonly TreeEntry[]): void;
  /**
   * The long action of git running now, one at a time (D77, ./gitActivity.ts): parts run their writes of git through
   * it, take no edit and no other write while `activity.busy` says why, and read again on `activity.settled`.
   */
  activity: GitActivity;
}

export const useWorkspace = (
  backend: ProjectBackend,
  project: ProjectSummary,
  path: string | undefined,
  onProjectChanged: () => void,
  generation = 0,
  /** Where the caret goes in a file the address names that was just opened from the system (taken once), or null. */
  takeAt?: (path: string) => Omit<Reveal, 'n'> | null,
): Workspace => {
  const [state, setState] = useState<ProjectState | null>(null);
  const [status, setStatus] = useState<GitStatus | null>(null);
  const [version, setVersion] = useState(0);
  const [gitVersion, setGitVersion] = useState(0);
  const [changed, setChanged] = useState<{ paths: string[]; n: number }>({ paths: [], n: 0 });
  const [view, setView] = useState<EditorView>({ kind: 'file' });
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [root, setRoot] = useState<readonly TreeEntry[] | null>(null);
  const [deletePolicy, setDeletePolicy] = useState<string | null>(null);
  const counter = useRef(0);
  const nextView = useRef<{ path: string; view: EditorView; reveal?: Omit<Reveal, 'n'> } | null>(null);
  // File or diff, as last chosen for each path of the project while it is open (`chosenView`).
  const chosen = useRef(new Map<string, 'file' | 'diff'>());
  const statusRef = useRef(status);
  statusRef.current = status;
  // Another project: its own choices.
  const chosenFor = useRef(project.id);
  if (chosenFor.current !== project.id) {
    chosenFor.current = project.id;
    chosen.current = new Map();
  }
  const changedRef = useRef(onProjectChanged);
  changedRef.current = onProjectChanged;
  const takeAtRef = useRef(takeAt);
  takeAtRef.current = takeAt;

  const refresh = useCallback(() => setVersion(v => v + 1), []);
  // An action of git ended: everything reads again — the state and status, the tree, the branches, and the graph.
  const activity = useGitActivity(
    useCallback(() => {
      setVersion(v => v + 1);
      setGitVersion(v => v + 1);
    }, []),
  );

  // The address names the file; how it is shown comes with the request that opened it, else the file itself — at the
  // line it was opened from the system with (`devtab open <file>:<line>:<column>`), if it just was.
  useEffect(() => {
    const wanted = nextView.current;
    nextView.current = null;
    if (wanted && wanted.path === path) {
      remember(chosen.current, path, wanted.view);
      setView(wanted.view);
      setReveal(wanted.reveal ? { ...wanted.reveal, n: ++counter.current } : null);
    } else {
      setView({ kind: 'file' });
      const at = path === undefined ? null : (takeAtRef.current?.(path) ?? null);
      setReveal(at ? { ...at, n: ++counter.current } : null);
    }
  }, [path]);

  useEffect(() => {
    let live = true;
    Promise.all([
      backend.call('project.state', { project: project.id }),
      backend.call('git.status', { project: project.id }),
    ]).then(
      ([nextState, nextStatus]) => {
        if (!live) return;
        setState(nextState);
        setStatus(nextStatus);
        setError(null);
      },
      (e: unknown) => live && setError(e instanceof Error ? e.message : String(e)),
    );
    return () => {
      live = false;
    };
  }, [backend, project.id, project.class, version, generation]);

  useEffect(() => {
    void backend.call('events.subscribe', { project: project.id }).catch(() => undefined);
    const undo = backend.subscribe(project.id, event => {
      if (event.name === 'files.changed') setChanged(c => ({ paths: event.data.paths, n: c.n + 1 }));
      if (event.name === 'project.changed') changedRef.current();
      if (event.name === 'git.changed') setGitVersion(v => v + 1);
      if (event.name !== 'history.appeared') setVersion(v => v + 1);
    });
    return () => {
      undo();
      void backend.call('events.unsubscribe', { project: project.id }).catch(() => undefined);
    };
  }, [backend, project.id]);

  // Back to the page after a while elsewhere (another window, another tab): everything reads again, as the IDEs synchronise
  // on activation — a change the companion's watcher did not tell (an event lost while the page slept) is caught up.
  useEffect(() => {
    let awaySince: number | null = null;
    const away = (): void => {
      awaySince ??= Date.now();
    };
    const back = (): void => {
      if (awaySince === null || document.visibilityState === 'hidden') return;
      const long = Date.now() - awaySince >= RESYNC_AFTER_MS;
      awaySince = null;
      if (long) setVersion(v => v + 1);
    };
    const visibility = (): void => (document.visibilityState === 'hidden' ? away() : back());
    window.addEventListener('blur', away);
    window.addEventListener('focus', back);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.removeEventListener('blur', away);
      window.removeEventListener('focus', back);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);

  // Where deletions go: read once per connection, only from a backend that can delete at all.
  const deletes = backend.capabilities().methods.includes('file.delete');
  useEffect(() => {
    if (!deletes || !backend.capabilities().methods.includes('companion.state')) return setDeletePolicy(null);
    let live = true;
    backend.call('companion.state', {}).then(
      s => live && setDeletePolicy(s.deletePolicy ?? null),
      () => live && setDeletePolicy(null),
    );
    return () => {
      live = false;
    };
  }, [backend, deletes, generation]);

  // The connection came back: every part reads again (the backend says the subscriptions again itself).
  useEffect(() => {
    if (generation) setVersion(v => v + 1);
  }, [generation]);

  const choose = useCallback(
    (next: EditorView) => {
      if (path !== undefined) remember(chosen.current, path, next);
      setView(next);
    },
    [path],
  );

  const open = useCallback(
    (target: string, asked?: EditorView, nextReveal?: Omit<Reveal, 'n'>) => {
      if (target === path) {
        // The open file: how it is shown changes only when asked for.
        if (asked) choose(asked);
        setReveal(nextReveal ? { ...nextReveal, n: ++counter.current } : null);
        return;
      }
      const nextKind = asked ?? chosenView(chosen.current, target, statusRef.current);
      nextView.current = { path: target, view: nextKind, ...(nextReveal && { reveal: nextReveal }) };
      go(routeHash({ section: 'projects', project: project.id, path: target }));
    },
    [path, project.id, choose],
  );

  return {
    backend,
    project,
    state,
    status,
    version,
    gitVersion,
    changed,
    generation,
    path,
    view,
    reveal,
    open,
    setView: choose,
    revealHunk: index => setReveal({ hunk: index, n: ++counter.current }),
    refresh,
    can: method => backend.capabilities().methods.includes(method),
    trash: deletes && deletePolicy !== 'unavailable',
    error,
    setError,
    root,
    noteRoot: setRoot,
    activity,
  };
};

/** The person's choice of file or diff for a path; another view (a point, revisions) says nothing of it. */
const remember = (memory: Map<string, 'file' | 'diff'>, path: string, view: EditorView): void => {
  if (view.kind === 'file' || view.kind === 'diff') memory.set(path, view.kind);
};

/**
 * How a file is shown when nothing else is asked for: the diff, where the person chose it last for this path and the
 * file still has changes (or the status is not read yet); otherwise the file itself.
 */
export const chosenView = (
  memory: ReadonlyMap<string, 'file' | 'diff'>,
  path: string,
  status: GitStatus | null,
): EditorView =>
  memory.get(path) === 'diff' && (status === null || status.files.some(f => f.path === path))
    ? { kind: 'diff' }
    : { kind: 'file' };
