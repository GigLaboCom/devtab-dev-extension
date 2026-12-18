/**
 * One open project: its state and status, the file the address names and how the editor shows it, and the events
 * that make the parts read again. The parts take what they need from it; none of them talks to another.
 *
 * What the project's parts keep between visits (seam `ProjectMemory`, src/projects/projectMemory.ts) reaches them as
 * `workspace.memory`, bound to the project: the open file and its view, the file or diff chosen for each path and the
 * recent files' carets are kept here. The project opened without a file in its address (the switcher, the list, a new
 * tab) opens the file it was left at, the address replaced, not pushed; an address with a file wins over the memory.
 * A file opened without a line asked for gets its caret back from the recent files (shown alone, not in a diff).
 *
 * The folder and the project are two things (project-parts §4.1): `project` is the companion's folder shown — every
 * call of the companion names it, the memory is its view's —, `entity` the project of the registry that shows it — the
 * address names it (`#/projects/<entity>[~<folder>]/<path>`, the folder only when it has several), and its own records
 * are kept by its id. A project a companion's folder became has the folder's id: the two are one id, as before.
 */
import { useGitActivity } from './gitActivity';
import { go, parseRoute, replaceRoute, routeHash } from '../route';
import { LIMITS } from '@src/projects/projectMemory';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GitActivity } from './gitActivity';
import type { ProjectBackend } from '@src/projects/backend';
import type { ProjectRecord, RecentFile } from '@src/projects/projectMemory';
import type {
  FilePoint,
  GitStatus,
  HistoryGap,
  HistoryPoint,
  Method,
  ProjectState,
  ProjectSummary,
  RenameJunction,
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
   * A point and the one before it in the file's feed (`points`, newest first, as the companion ordered it; `at` the
   * point on the right; `gaps` the feed's stretches the companion did not watch; `renames` where it crosses the
   * renames the page made, when it was asked across them): the feed as it was when asked, not followed;
   * ./comparePrevious.ts says which row stands on the left.
   */
  | { kind: 'previous'; points: FilePoint[]; at: number; gaps: HistoryGap[]; renames?: RenameJunction[] }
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

/** The project's memory, bound to it (seam `ProjectMemory`): what it keeps now, and a change. */
export interface ProjectKeep {
  get(): ProjectRecord;
  put(pieces: Partial<ProjectRecord>): void;
}

/**
 * The project of the registry a folder's page is of (project-parts §4.1): its id and name — its own records and the
 * address are by them — and, when it has several folders, the folder the address names after `~`.
 */
export interface WorkspaceEntity {
  id: string;
  name: string;
  /** The folder written in the address (`~<folder>`): set only for a project with more than one folder. */
  folder?: string;
}

export interface Workspace {
  backend: ProjectBackend;
  /** The companion's folder shown: every call of the companion names its id. */
  project: ProjectSummary;
  /** The project of the registry that shows it: its own records and the address are by its id. */
  entity: WorkspaceEntity;
  /** The address of a file of the folder (none: the folder's page): the project's, with the folder when it has several. */
  placeOf(path?: string): string;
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
  /** What the parts keep between visits; absent: nothing is kept (a host without memory). */
  memory?: ProjectKeep;
  /** Where the caret stood in a file of the project when it was left: kept with the recent files. */
  noteCaret?(path: string, line: number, column: number): void;
  /** The open file could not be read because it is gone: it leaves the recent files, and the project opens without it. */
  fileGone?(path: string): void;
}

/** A recent file moved to the front, its caret kept or given. */
const withRecent = (
  recent: readonly RecentFile[],
  path: string,
  caret?: { line: number; column: number },
): RecentFile[] => {
  const before = recent.find(r => r.path === path);
  const entry = { path, line: caret?.line ?? before?.line ?? 0, column: caret?.column ?? before?.column ?? 0 };
  return [entry, ...recent.filter(r => r.path !== path)].slice(0, LIMITS.recent);
};

export const useWorkspace = (
  backend: ProjectBackend,
  project: ProjectSummary,
  path: string | undefined,
  onProjectChanged: () => void,
  generation = 0,
  /** Where the caret goes in a file the address names that was just opened from the system (taken once), or null. */
  takeAt?: (path: string) => Omit<Reveal, 'n'> | null,
  /** What the project's parts keep between visits; absent: nothing. */
  memory?: ProjectKeep,
  /** The project of the registry that shows the folder; absent: the folder's own (one id, as before). */
  entity?: WorkspaceEntity,
  /**
   * `editor: false` — the folder is not the editor's (project-folders-tree: a root of the one-tree view that holds no
   * open file): it shows no file, opens none from its memory, and writes nothing of the open file to its memory; its
   * `open` goes to the folder's file (the address names the folder, so it becomes the editor's).
   */
  options: { editor?: boolean } = {},
): Workspace => {
  const editor = options.editor ?? true;
  const editorRef = useRef(editor);
  editorRef.current = editor;
  const owner = useMemo<WorkspaceEntity>(
    () => entity ?? { id: project.id, name: project.name },
    // Its parts, not the object: a new object of the same project is the same place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entity?.id, entity?.name, entity?.folder, project.id, project.name],
  );
  // Where a file of the folder is in the address: the project, the folder when it has several, the path.
  const placeOf = useCallback(
    (path?: string) =>
      routeHash({
        section: 'projects',
        project: owner.id,
        ...(owner.folder && { folder: owner.folder }),
        ...(path !== undefined && { path }),
      }),
    [owner],
  );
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
  const memoryRef = useRef(memory);
  memoryRef.current = memory;
  // File or diff, as last chosen for each path of the project while it is open (`chosenView`) — and when it was last.
  const chosen = useRef(new Map<string, 'file' | 'diff'>(memory?.get().chosen ?? []));
  const statusRef = useRef(status);
  statusRef.current = status;
  // Another project: its own choices.
  const chosenFor = useRef(project.id);
  if (chosenFor.current !== project.id) {
    chosenFor.current = project.id;
    chosen.current = new Map(memory?.get().chosen ?? []);
  }
  // The file the memory opened (not the address): a diff of it with no changes left shows the file; gone, no file.
  const restored = useRef<string | null>(null);
  // The project opened with no file in its address: the file it was left at, in place of the address.
  const [opening] = useState(() => {
    const file = path === undefined && editor ? memory?.get().file : null;
    if (!file) return null;
    restored.current = file.path;
    nextView.current = { path: file.path, view: file.view === 'diff' ? { kind: 'diff' } : { kind: 'file' } };
    return file.path;
  });
  useEffect(() => {
    if (opening === null) return;
    // Only while the address is still this project's with no file: one that named a file while the project opened wins,
    // and so does a place the page moved on to meanwhile (another project or folder, another section) — the memory's
    // file never takes their place, nor pulls the page back.
    const now = parseRoute(window.location.hash);
    if (now.section !== 'projects' || now.project !== owner.id || now.path !== undefined) return;
    if (now.folder !== undefined && now.folder !== owner.folder) return;
    replaceRoute(placeOf(opening));
    // Once, as the project opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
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
    // Not the editor's folder: no file is shown, and its memory keeps the file it was left at.
    if (!editorRef.current) return;
    // The memory's file is being put in the address: nothing is shown or kept until it is there.
    if (path === undefined && restored.current !== null) return;
    const wanted = nextView.current;
    nextView.current = null;
    // The caret the file was left with, for a file shown alone and no line asked for.
    const kept = (target: string, shown: EditorView): Omit<Reveal, 'n'> | null => {
      if (shown.kind !== 'file') return null;
      const found = memoryRef.current?.get().recent?.find(r => r.path === target);
      return found && (found.line > 0 || found.column > 0) ? { line: found.line, column: found.column } : null;
    };
    let shown: EditorView;
    if (wanted && wanted.path === path) {
      remember(chosen.current, path, wanted.view);
      shown = wanted.view;
      setView(wanted.view);
      const at = wanted.reveal ?? kept(path, wanted.view);
      setReveal(at ? { ...at, n: ++counter.current } : null);
    } else {
      shown = { kind: 'file' };
      setView(shown);
      const at = path === undefined ? null : (takeAtRef.current?.(path) ?? kept(path, shown));
      setReveal(at ? { ...at, n: ++counter.current } : null);
    }
    if (path !== restored.current) restored.current = null;
    const keep = memoryRef.current;
    if (!keep) return;
    keep.put({
      file: path === undefined ? null : { path, view: shown.kind === 'diff' ? 'diff' : 'file' },
      ...(path !== undefined && { recent: withRecent(keep.get().recent ?? [], path) }),
      chosen: [...chosen.current],
    });
  }, [path]);

  // A diff the memory opened whose file has no changes any more shows the file itself (as `chosenView` would).
  useEffect(() => {
    if (!status || restored.current === null || restored.current !== path || view.kind !== 'diff') return;
    if (!status.files.some(f => f.path === path)) setView({ kind: 'file' });
    restored.current = null;
  }, [status, path, view.kind]);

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
      if (path !== undefined) {
        remember(chosen.current, path, next);
        if (next.kind === 'file' || next.kind === 'diff')
          memoryRef.current?.put({ file: { path, view: next.kind }, chosen: [...chosen.current] });
      }
      setView(next);
    },
    [path],
  );

  const noteCaret = useCallback((target: string, line: number, column: number) => {
    const keep = memoryRef.current;
    if (!keep) return;
    const recent = keep.get().recent ?? [];
    // Only a file the memory still lists (the newest first stay in their order).
    if (!recent.some(r => r.path === target)) return;
    keep.put({ recent: recent.map(r => (r.path === target ? { path: target, line, column } : r)) });
  }, []);

  const fileGone = useCallback(
    (target: string) => {
      const keep = memoryRef.current;
      if (keep) {
        const now = keep.get();
        keep.put({
          recent: (now.recent ?? []).filter(r => r.path !== target),
          ...(now.file?.path === target && { file: null }),
        });
      }
      // The memory's file is gone: the project opens without one, as if it had none.
      if (restored.current === target) {
        restored.current = null;
        replaceRoute(placeOf());
      }
    },
    [placeOf],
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
      go(placeOf(target));
    },
    [path, placeOf, choose],
  );

  const revealHunk = useCallback((index: number) => setReveal({ hunk: index, n: ++counter.current }), []);
  const can = useCallback((method: Method) => backend.capabilities().methods.includes(method), [backend]);
  const trash = deletes && deletePolicy !== 'unavailable';
  const shownPath = editor ? path : undefined;
  // One object while nothing in it changed: a page that holds several folders' workspaces (project-folders-tree) is
  // handed each as it changes, not at every render.
  return useMemo<Workspace>(
    () => ({
      backend,
      project,
      entity: owner,
      placeOf,
      state,
      status,
      version,
      gitVersion,
      changed,
      generation,
      path: shownPath,
      view,
      reveal,
      open,
      setView: choose,
      revealHunk,
      refresh,
      can,
      trash,
      error,
      setError,
      root,
      noteRoot: setRoot,
      activity,
      ...(memory && { memory, noteCaret, fileGone }),
    }),
    [
      backend,
      project,
      owner,
      placeOf,
      state,
      status,
      version,
      gitVersion,
      changed,
      generation,
      shownPath,
      view,
      reveal,
      open,
      choose,
      revealHunk,
      refresh,
      can,
      trash,
      error,
      root,
      activity,
      memory,
      noteCaret,
      fileGone,
    ],
  );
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
