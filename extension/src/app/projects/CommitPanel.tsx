/**
 * The commit part, structured as IntelliJ's Commit window (Р27, §6.0, §8.4) and worded as the other programs word it
 * (D65): a toolbar (refresh, discard changes, show diff, expand / collapse, group by folder); the tree of changes with
 * checkboxes — «Changes» and «New files», files and their chunks (what is checked is committed, from HEAD; the person's
 * index is not touched; new files are checked as changed ones are); the message with its history; one button that says
 * what it commits and where — «Commit 3 files to main» — with «as <name>» under it (the address, the hooks' names in
 * the tooltips) and a menu beside it: «Commit and Push…», «Skip hooks for the next commit», and «Undo last commit…» for
 * a last commit this page did not make. No confirmation before a commit (§6.2): it can be undone while not pushed.
 * A file whose name says it holds secrets carries a lock: it is not checked unless the person checks it, and Discard
 * changes leaves it out (D65 p. 4).
 *
 * What was last done stays in one strip under the button until the next action: the commit with Undo — for that commit
 * only, while it is HEAD and not pushed; once undone, the strip says so and offers no other —, the discarded changes
 * with Undo (a restore from the history: where the edition does not restore, D96, one quiet line says the copies are in
 * History instead), the push. Its output (git's, the hooks') is folded away there; a failure shows it open, with what to do
 * («Try again», «Commit without hooks…» after a hook stopped the commit) and no Undo beside it.
 *
 * Below, what waits to be pushed, one line with its action: «↑ 2 commits to push to <host>» with Push — one click when
 * the push is ordinary (the branch is on the remote under its name, pushes there are allowed, it was not behind at the
 * last fetch), the push window otherwise (./PushDialog.tsx); «<branch> isn't on <host> yet» with «Publish branch»; the
 * remote's commits this branch does not have, as of the last fetch (and its time), with Pull — a fast-forward, offered
 * only while the branch has nothing of its own to push — or else the command to pull them in the terminal; no remote,
 * with the command to add one. «Check for new commits» fetches, on a click only (D65 p. 7): beside the commits to pull,
 * or on a quiet line saying there was nothing new as of the last fetch. A fetch says what it found under its line; a
 * pull says what it brought in the strip; a refusal of either is one line with what to do. The remote branch and the
 * host are details: in the tooltip and in the window. A companion that does not push (before stage 6a) shows the action
 * inactive with one line, and is asked nothing about it; one without `git.fetch` or `git.pull` shows the line as before.
 * A project that cannot commit (read only, or a companion that does not offer it) shows its changes, their diffs and
 * chunks, and one line saying why there is nothing more: no checkboxes, no message, no branch, no buttons (D35).
 *
 * What is checked goes to the companion with what the page showed (`expect`: HEAD and each file's version — the text's
 * hash, or the bytes' for a binary file), so a file that changed since is refused (`stale-selection`) rather than
 * committed unseen. The output of git and the hooks streams into a live region as it comes; every refusal is said in
 * the page's words with what to do (./errors.ts), the message and the checks stay. Keys (D38): Commit while the keyboard
 * is in this view, Undo last commit while the strip offers it.
 *
 * Each write of git runs as a long action (D77, ./gitActivity.ts): its button says what goes on with a spinner, the
 * project's bar shows the progress, and every write here is inactive, with why, while any action runs.
 */
import { SkipHooksDialog, UndoCommitDialog } from './CommitDialogs';
import { errorText, toneOf } from './errors';
import { remoteOf } from './gitActivity';
import { Spinner } from './GitProgress';
import { PushDialog, READ_AGAIN, fetchedTime, hostOf, pushShown, pushedText } from './PushDialog';
import { RollbackDialog } from './RollbackDialog';
import { SaidNote } from './SaidNote';
import { useStatusMenu } from './statusMenu';
import { TEXT, nameList, printable, terminalText } from './text';
import { hintOf, useOffer } from '../shell/sectionKeys';
import { isCompanionError } from '@src/projects/types';
import { ProNotice } from '@src/proNotice/ProNotice';
import { Button } from '@workspace/ui/button';
import { Checkbox } from '@workspace/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@workspace/ui/dropdown-menu';
import { Label } from '@workspace/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { Textarea } from '@workspace/ui/textarea';
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  FileDiffIcon,
  FolderTreeIcon,
  LockIcon,
  RefreshCwIcon,
  Undo2Icon,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { SectionKeys } from '../shell/sectionKeys';
import type { Said } from './errors';
import type { Workspace } from './useWorkspace';
import type {
  CommitSelection,
  FileHunks,
  GitIdentity,
  Head,
  Outgoing,
  OutgoingCommit,
  StatusFile,
} from '@src/projects/types';
import type { ReactElement } from 'react';

/** A file's checks: the whole file, or some of its chunks (by index). */
type Check = 'all' | ReadonlySet<number>;

type Note = {
  tone: 'info' | 'success' | 'error';
  said: Said;
  kind: string;
  retry?: boolean;
  capture?: boolean;
  withoutHooks?: boolean;
  /** The commit that failed was «Commit and Push…»: what repeats it pushes too. */
  thenPush?: boolean;
  /** A fetch that did not reach the remote: «Check again» beside it. */
  fetchAgain?: boolean;
};

/** What was done last, said in the strip under the button until the next action. */
type Last =
  | { kind: 'committed'; sha: string; summary: string; branch: string | null; files: number; notes: string[] }
  | { kind: 'undone' }
  | { kind: 'discarded'; files: number }
  | { kind: 'discard-undone'; files: number }
  | { kind: 'pushed'; text: string }
  | { kind: 'pulled'; text: string };

const checkable = (file: StatusFile): boolean => file.change !== 'conflicted';
/** Checked when it appears: a secret is not (D65 p. 4), the person may check it. */
const checkedFirst = (file: StatusFile): boolean => checkable(file) && file.secret !== true;

/** The checkbox's state for a file. */
const stateOf = (check: Check | undefined): boolean | 'indeterminate' =>
  check === undefined ? false : check === 'all' ? true : check.size ? 'indeterminate' : false;

const folderOf = (path: string): string => (path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '');

const changeLabel = (file: StatusFile): string =>
  TEXT.changeKind(file.change, file.renamedFrom ? printable(file.renamedFrom) : null);

export interface CommitPanelProps {
  workspace: Workspace;
  /** The user's shortcuts as the section gets them; absent: no keys. */
  keys?: SectionKeys;
  /** Whether «Undo» of discarded changes is offered (the edition's `historyRestore`, D96); it is where this is not said. */
  historyRestore?: boolean;
}

/** The paths a result names, shown as text. */
const pathList = (paths: readonly string[]): string => nameList(paths.map(printable));

export const CommitPanel = ({ workspace, keys, historyRestore = true }: CommitPanelProps): ReactElement => {
  const { backend, project, status, state, version, path: openPath, can, activity } = workspace;
  // What is written needs a writable project and a backend that offers the write: otherwise inactive, with why.
  const commits = can('git.commit');
  const mine = project.class === 'mine' && commits;
  // A project that cannot commit shows its changes and their diffs; what only serves a commit is not drawn (D35).
  const readOnly = !mine;
  const [identity, setIdentity] = useState<GitIdentity | null>(null);
  const [messages, setMessages] = useState<string[]>([]);
  const [outgoing, setOutgoing] = useState<Outgoing | null>(null);
  // What the view held when the project was left (seam `ProjectMemory`, the page's memory only): the file chosen, what
  // is checked, the message being written, the grouping.
  const [kept] = useState(() => workspace.memory?.get().commit);
  const [checks, setChecks] = useState<ReadonlyMap<string, Check>>(
    () => new Map((kept?.checks ?? []).map(([path, check]) => [path, check === 'all' ? 'all' : new Set(check)])),
  );
  const seen = useRef(new Set<string>(kept?.seen ?? []));
  const [selected, setSelected] = useState<string | null>(kept?.selected ?? null);
  const [hunks, setHunks] = useState<FileHunks | null>(null);
  /** Why the selected file's chunks could not be read: said in their place, not an empty list. */
  const [hunksError, setHunksError] = useState<string | null>(null);
  const [byFolder, setByFolder] = useState(kept?.byFolder ?? false);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set(kept?.collapsed ?? []));
  const [message, setMessage] = useState(kept?.message ?? '');
  // «Skip hooks for the next commit» (the menu by the button): on for one commit, off again after it.
  const [skipHooks, setSkipHooks] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [pulling, setPulling] = useState(false);
  // What the last fetch found, said under its line until the next action.
  const [fetched, setFetched] = useState<string | null>(null);
  const [output, setOutput] = useState<string[]>([]);
  const [note, setNote] = useState<Note | null>(null);
  // What was done last; a commit of this page is the only one its strip may undo.
  const [last, setLast] = useState<Last | null>(null);
  const [rollbackOpen, setRollbackOpen] = useState(false);
  const [rolledBack, setRolledBack] = useState<string[]>([]);
  const [pushOpen, setPushOpen] = useState(false);
  // Why what waits to be pushed was not read (no remote, no rule that chooses one): said by the push line.
  const [outgoingRefusal, setOutgoingRefusal] = useState<Said | null>(null);
  // Whether what waits to be pushed was read once: the line about the remote waits for the remote's host.
  const [outgoingRead, setOutgoingRead] = useState(false);
  // A last commit this page did not make, asked about before it is undone; and one hook failure, committed without them.
  const [undoAsk, setUndoAsk] = useState<Head | OutgoingCommit | null>(null);
  const [skipAsk, setSkipAsk] = useState(false);
  // The HEADs the companion would not undo.
  const [notUndoable, setNotUndoable] = useState<ReadonlySet<string>>(new Set());
  // The keyboard is in this view: Commit's key is offered only then, as in an IDE's commit window.
  const [focused, setFocused] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const pushAbort = useRef<AbortController | null>(null);
  const fetchAbort = useRef<AbortController | null>(null);
  // Leaving the project (or the page) while a push or a fetch runs cancels it: nothing would be left to show what came
  // of it. A pull is not: it writes files, and the companion finishes it.
  useEffect(
    () => () => {
      pushAbort.current?.abort();
      fetchAbort.current?.abort();
    },
    [],
  );
  // A note that appears is brought into view, to its end: in a short panel it may land below the fold.
  const noteFrame = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (note || last) noteFrame.current?.scrollIntoView?.({ block: 'nearest' });
  }, [note, last]);

  const keep = workspace.memory;
  useEffect(
    () =>
      keep?.put({
        commit: {
          selected,
          checks: [...checks].map(([path, check]) => [path, check === 'all' ? 'all' : [...check]]),
          seen: [...seen.current],
          byFolder,
          collapsed: [...collapsed],
          message,
        },
      }),
    [keep, selected, checks, byFolder, collapsed, message],
  );

  const files = useMemo(() => status?.files ?? [], [status]);
  const fileOf = (path: string): StatusFile | undefined => files.find(f => f.path === path);

  useEffect(() => {
    let live = true;
    Promise.all([
      backend.call('git.identity', { project: project.id }),
      can('git.messages') ? backend.call('git.messages', { project: project.id }) : { messages: [] },
      // What waits to be pushed: asked only where a push could go (a writable project, a companion that pushes); a
      // branch without a remote or a detached HEAD is no failure of the rest.
      // No remote, nothing that chooses one, or no branch: said in place of the push line, with the companion's command.
      mine && can('git.outgoing')
        ? backend.call('git.outgoing', { project: project.id }).then(
            next => ({ next, refusal: null }),
            (error: unknown) => ({
              next: null,
              refusal:
                isCompanionError(error, 'push-remote-ambiguous') || isCompanionError(error, 'push-detached')
                  ? errorText(error, 'push', project.id)
                  : null,
            }),
          )
        : { next: null, refusal: null },
    ]).then(
      ([nextIdentity, nextMessages, nextOutgoing]) => {
        if (!live) return;
        setIdentity(nextIdentity);
        setMessages(nextMessages.messages);
        setOutgoing(nextOutgoing.next);
        setOutgoingRefusal(nextOutgoing.refusal);
        setOutgoingRead(true);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
    // `can` follows the backend.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backend, project.id, version, mine]);

  // New changes are checked, new files too (D65: a file made on this page is expected in the commit); what the person
  // checked or unchecked stays while the file is changed. Nothing is checked where nothing can be committed.
  useEffect(() => {
    // Not before the status is read: what was kept stays until the files are known.
    if (!status) return;
    setChecks(previous => {
      const next = new Map<string, Check>();
      for (const file of files) {
        const kept = previous.get(file.path);
        if (kept !== undefined) next.set(file.path, kept);
        else if (mine && !seen.current.has(file.path) && checkedFirst(file)) next.set(file.path, 'all');
        seen.current.add(file.path);
      }
      for (const path of [...seen.current]) if (!files.some(f => f.path === path)) seen.current.delete(path);
      return next;
    });
    // `status` is followed through `files`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, mine]);

  // The chunks of the selected file, read again when the files change.
  useEffect(() => {
    if (!selected || !fileOf(selected)) {
      setHunks(null);
      setHunksError(null);
      return;
    }
    let live = true;
    backend.call('git.hunks', { project: project.id, path: selected }).then(
      next => {
        if (!live) return;
        setHunks(next);
        setHunksError(null);
      },
      error => {
        if (!live) return;
        setHunks(null);
        setHunksError(errorText(error, 'read', project.id).text);
      },
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backend, project.id, selected, version]);

  const setCheck = (path: string, check: Check | undefined): void =>
    setChecks(previous => {
      const next = new Map(previous);
      if (check === undefined || (check !== 'all' && check.size === 0)) next.delete(path);
      else next.set(path, check);
      return next;
    });
  const toggleFile = (file: StatusFile): void =>
    setCheck(file.path, checks.get(file.path) === 'all' ? undefined : 'all');
  const toggleGroup = (group: StatusFile[]): void => {
    const on = group.filter(checkable).every(f => checks.get(f.path) === 'all');
    for (const file of group.filter(checkable)) setCheck(file.path, on ? undefined : 'all');
  };
  const toggleChunk = (index: number): void => {
    if (!selected || !hunks) return;
    const all = hunks.hunks.map(h => h.index);
    const current = checks.get(selected);
    const set = new Set(current === 'all' ? all : current ? [...current] : []);
    if (set.has(index)) set.delete(index);
    else set.add(index);
    setCheck(selected, set.size === all.length ? 'all' : set);
  };

  const select = (file: StatusFile): void => {
    setSelected(file.path);
    workspace.open(file.path, { kind: 'diff' });
  };

  const checkedFiles = files.filter(f => checks.has(f.path) && checkable(f));
  const chunkCount = checkedFiles.reduce((n, f) => {
    const check = checks.get(f.path);
    return n + (check && check !== 'all' ? check.size : 0);
  }, 0);
  // Push needs both of its methods: what would go, and the push (a companion before stage 6a offers neither).
  const pushes = can('git.push') && can('git.outgoing');
  const runningHooks = (state?.hooks ?? []).filter(h => h === 'pre-commit' || h === 'commit-msg');
  const hooksShown = runningHooks.length > 0;
  const hasMessage = message.trim().length > 0;
  // Another action of git running (D77: the branches menu's, the push window's) holds every write here too.
  const blocked = activity.busy;
  const canCommit =
    mine && !busy && !pushing && !pulling && !blocked && checkedFiles.length > 0 && hasMessage && !!identity?.email;
  const branch = state?.branch ?? status?.branch ?? null;
  const wholeFiles = checkedFiles.filter(f => checks.get(f.path) === 'all').length;
  const commitLabel = checkedFiles.length
    ? TEXT.commitTo(TEXT.commitWhat(wholeFiles, chunkCount), branch === null ? null : printable(branch))
    : TEXT.commit;
  const commitWhyNot = blocked
    ? blocked
    : !checkedFiles.length
      ? TEXT.commitWhyNot.nothing
      : !hasMessage
        ? TEXT.commitWhyNot.message
        : undefined;
  // Undo in the strip is for the commit this page made, while it is HEAD and the companion would undo it — said by
  // the companion beforehand (`git.status.headUndoable`, stage 7); an older one is asked, and its no is kept for that
  // HEAD (a HEAD that moved, another git operation running). Once undone, the strip offers no other commit.
  const head = status?.headSha ?? null;
  const told = typeof status?.headUndoable === 'boolean';
  const undoes = can('git.undoCommit') && head !== null && !notUndoable.has(head);
  const ownHead = last?.kind === 'committed' && last.sha === head;
  const undoable = ownHead && undoes && (told ? status!.headUndoable : true);
  // Why not, said quietly in the strip of a commit made here that cannot be undone (the first of a branch).
  const undoReason = ownHead && told && !status!.headUndoable ? headUndoText(status!.headUndoReason ?? null) : null;
  // A last commit made elsewhere is undone only through the menu, after a window names it: its message and author
  // come from `git.status.head` (with no remote too), or from what waits to be pushed (HEAD, not pushed, is the first of
  // it) for a companion older than that field.
  const headCommit: Head | OutgoingCommit | null =
    status?.head && status.head.sha === head
      ? status.head
      : outgoing && outgoing.commits[0]?.sha === head
        ? outgoing.commits[0]!
        : null;
  const otherUndoable =
    !ownHead && headCommit !== null && undoes && (told ? status!.headUndoable : (outgoing?.commits.length ?? 0) > 0);
  // What waits to be pushed, and whether a click pushes it: the push window is for what is out of the ordinary (D65).
  const behind = state?.behind || outgoing?.behindAtLastFetch || 0;
  const toPush = outgoing
    ? outgoing.more
      ? Math.max(state?.ahead ?? 0, outgoing.commits.length)
      : outgoing.commits.length
    : 0;
  const ordinaryPush =
    !!outgoing?.headSha && outgoing.allowed && !outgoing.setUpstream && !behind && outgoing.target === outgoing.branch;
  const host = outgoing ? hostOf(outgoing) : printable(state?.upstream?.split('/')[0] ?? '');
  const busyAny = busy || pushing || fetching || pulling || !!blocked;
  // The remote's name for an action's words: «Fetching from origin…».
  const remoteName = outgoing?.remote ?? remoteOf(state?.upstream);
  // Fetch and pull (D65 p. 7–8): each where the companion offers it, for a branch that has an upstream to fetch from.
  const upstream = outgoing ? (outgoing.setUpstream ? null : (outgoing.upstream ?? null)) : (state?.upstream ?? null);
  const fetches = can('git.fetch') && upstream !== null;
  // A fast-forward only: offered while the branch has nothing of its own to push.
  const pulls = can('git.pull') && upstream !== null && behind > 0 && !(state?.ahead ?? 0) && toPush === 0;
  // As of when the page knows what the remote has: the last fetch's time, never, or unknown (an older companion).
  const fetchTime = fetchedTime(state?.lastFetchMs);
  const remoteWords = { host, branch: printable(branch ?? '') };

  const commit = async (andPush: boolean, skip = skipHooks): Promise<void> => {
    if (!status || !canCommit) return;
    const selection: CommitSelection[] = checkedFiles.map(file => {
      const check = checks.get(file.path)!;
      return check === 'all' ? { path: file.path } : { path: file.path, chunks: [...check].sort((a, b) => a - b) };
    });
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true);
    setOutput([]);
    setLast(null);
    setFetched(null);
    setNote({ tone: 'info', kind: 'committing', said: { text: TEXT.committing } });
    try {
      const done = await activity.run(
        {
          label: branch === null ? TEXT.progress.commitAny : TEXT.progress.commit(printable(branch)),
          method: 'git.commit',
          abort: controller,
        },
        () =>
          backend.call(
            'git.commit',
            {
              project: project.id,
              message,
              selection,
              runHooks: hooksShown ? !skip : true,
              expect: { headSha: status.headSha, files: checkedFiles.map(expected) },
            },
            { signal: controller.signal, onStream: part => setOutput(o => [...o, part.text]) },
          ),
      );
      const notes = [
        done.hooksSkipped?.length ? TEXT.hooksWereSkipped(pathList(done.hooksSkipped)) : null,
        done.indexKept.length ? TEXT.indexKept(pathList(done.indexKept)) : null,
        done.hookChangedCommit.length ? TEXT.hookChangedCommit(pathList(done.hookChangedCommit)) : null,
        done.changedAfter.length ? TEXT.changedAfter(pathList(done.changedAfter)) : null,
      ];
      setNote(null);
      setLast({
        kind: 'committed',
        sha: done.sha,
        summary: message.trim().split('\n')[0] ?? '',
        branch,
        files: selection.length,
        notes: notes.filter((n): n is string => n !== null),
      });
      // The committed files' checks go: what is left of them are other hunks now, with other numbers.
      setChecks(previous => {
        const next = new Map(previous);
        for (const { path } of selection) next.delete(path);
        return next;
      });
      setMessage('');
      setSkipHooks(false);
      setSelected(null);
      workspace.refresh();
      if (andPush) setPushOpen(true);
    } catch (error) {
      setNote({ ...commitNote(error, project.id), thenPush: andPush });
      if (isCompanionError(error, 'stale-selection') || isCompanionError(error, 'undo-unavailable'))
        workspace.refresh();
    } finally {
      setBusy(false);
      abort.current = null;
    }
  };

  /** Undoes the commit named — the one the strip or the window showed, never whatever HEAD is by then. */
  const undo = async (undoing: string): Promise<void> => {
    setUndoAsk(null);
    try {
      const done = await activity.run({ label: TEXT.progress.undo, method: 'git.undoCommit' }, () =>
        backend.call('git.undoCommit', { project: project.id, headSha: undoing }),
      );
      setMessage(done.message);
      setOutput([]);
      setNote(null);
      setFetched(null);
      setLast({ kind: 'undone' });
      workspace.refresh();
    } catch (error) {
      if (isCompanionError(error, 'undo-unavailable')) setNotUndoable(s => new Set([...s, undoing]));
      setNote({ tone: 'error', kind: 'undo', said: errorText(error, 'undo', project.id) });
      workspace.refresh();
    }
  };
  /** The companion's window may capture the environment again; without one it says the command. */
  const capture = async (): Promise<void> => {
    try {
      await backend.call('env.requestCapture', {});
      setNote({ tone: 'success', kind: 'captured', said: { text: TEXT.retry } });
    } catch (error) {
      setNote({ tone: toneOf(error), kind: 'capture', said: errorText(error, 'capture', project.id) });
    }
  };

  // The changes' own menu (./statusMenu.ts, D65); its «Discard changes…» asks about the one file it was opened on.
  const statusMenu = useStatusMenu({
    files,
    readOnly,
    discards: can('git.rollback'),
    asking: rollbackOpen,
    onShowDiff: select,
    onOpen: path => workspace.open(path),
    onDiscard: () => setRollbackOpen(true),
  });
  // A secret is never discarded from the page (D65 p. 4): the companion would refuse to write it anyway.
  const discardable = (path: string): boolean => fileOf(path)?.secret !== true;
  const rollbackPaths = (
    statusMenu.only
      ? [statusMenu.only]
      : checkedFiles.length
        ? checkedFiles.map(f => f.path)
        : selected
          ? [selected]
          : []
  ).filter(discardable);
  const addedPaths = new Set(files.filter(f => wholeOnly(f)).map(f => f.path));
  const rollback = async (deleteAdded: boolean): Promise<void> => {
    setRollbackOpen(false);
    setOutput([]);
    setLast(null);
    setFetched(null);
    try {
      const paths = rollbackPaths;
      const done = await activity.run(
        { label: TEXT.progress.discard(paths.length), method: 'git.rollback', writesTree: true },
        () =>
          backend.call('git.rollback', {
            project: project.id,
            paths,
            deleteAdded,
            expect: {
              files: paths.map(path => {
                const file = fileOf(path);
                return file ? expected(file) : { path, diskHash: null };
              }),
            },
          }),
      );
      setRolledBack(done.rolledBack);
      setNote(null);
      setLast({ kind: 'discarded', files: done.rolledBack.length + done.trashed.length });
      workspace.refresh();
    } catch (error) {
      setNote({ tone: 'error', kind: 'rollback', said: errorText(error, 'rollback', project.id) });
      if (isCompanionError(error, 'stale-selection')) workspace.refresh();
    }
  };
  // Undo of discarded changes: each file's «Before rollback» point (the newest), restored (§6.8); a refusal stops and
  // is said.
  const undoRollback = async (): Promise<void> => {
    const left = [...rolledBack];
    const count = left.length;
    try {
      while (left.length) {
        const path = left[0]!;
        const [{ points }, file] = await Promise.all([
          backend.call('history.file', { project: project.id, path }),
          backend.call('file.read', { project: project.id, path }).catch(() => null),
        ]);
        const before = points.find(p => p.label === 'Before rollback');
        if (before)
          await backend.call('history.restore', {
            project: project.id,
            path,
            point: before.point,
            currentHash: file?.hash ?? null,
          });
        left.shift();
      }
      setNote(null);
      setLast({ kind: 'discard-undone', files: count });
    } catch (error) {
      setNote({ tone: 'error', kind: 'undo-rollback', said: errorText(error, 'restore', project.id) });
    }
    setRolledBack(left);
    workspace.refresh();
  };

  // The ordinary push, one click: what came of it in the strip, git's output folded there.
  const pushNow = async (): Promise<void> => {
    if (!outgoing?.headSha || busyAny) return;
    const shown = { ...outgoing, headSha: outgoing.headSha };
    const controller = new AbortController();
    pushAbort.current = controller;
    setPushing(true);
    setOutput([]);
    setLast(null);
    setFetched(null);
    setNote({ tone: 'info', kind: 'pushing', said: { text: TEXT.push.pushing } });
    let streamed = false;
    try {
      const pushed = await activity.run(
        {
          label: remoteName ? TEXT.progress.push(printable(remoteName)) : TEXT.progress.pushAny,
          method: 'git.push',
          abort: controller,
        },
        () =>
          pushShown(workspace, shown, controller.signal, text => {
            streamed = true;
            setOutput(o => [...o, text]);
          }),
      );
      setNote(null);
      setLast({ kind: 'pushed', text: pushedText(pushed, shown) });
      workspace.refresh();
    } catch (error) {
      const code = isCompanionError(error) ? error.code : 'failed';
      const said = errorText(error, 'push', project.id);
      setNote({
        tone: code === 'cancelled' ? 'info' : toneOf(error),
        kind: code,
        said: said.output && streamed ? { ...said, output: undefined } : said,
      });
      if (READ_AGAIN.has(code)) workspace.refresh();
    } finally {
      setPushing(false);
      pushAbort.current = null;
    }
  };
  const push = (): void => (ordinaryPush ? void pushNow() : setPushOpen(true));

  // «Check for new commits»: a fetch, on this click only (D65 p. 7). What it found is said under its line; the commits
  // to pull and the time of the fetch come with the state read again.
  const fetchNow = async (): Promise<void> => {
    if (busyAny) return;
    const controller = new AbortController();
    fetchAbort.current = controller;
    setFetching(true);
    setFetched(null);
    setNote(null);
    try {
      const done = await activity.run(
        {
          label: remoteName ? TEXT.progress.fetch(printable(remoteName)) : TEXT.progress.fetchAny,
          method: 'git.fetch',
          abort: controller,
        },
        () => backend.call('git.fetch', { project: project.id }, { signal: controller.signal }),
      );
      setFetched(TEXT.fetched(done.received, host, printable(branch ?? '')));
      workspace.refresh();
    } catch (error) {
      const code = isCompanionError(error) ? error.code : 'failed';
      setNote({
        tone: code === 'cancelled' ? 'info' : toneOf(error),
        kind: `fetch-${code}`,
        said: errorText(error, 'fetch', project.id, remoteWords),
        fetchAgain: fetchAgain(error),
      });
    } finally {
      setFetching(false);
      fetchAbort.current = null;
    }
  };

  // «Pull»: a fast-forward to what the last fetch brought (D65 p. 8; no network), said in the strip. A refusal (not a
  // fast-forward, changes it would overwrite) says why with the command for the terminal.
  const pullNow = async (): Promise<void> => {
    if (busyAny) return;
    setPulling(true);
    setOutput([]);
    setLast(null);
    setFetched(null);
    setNote({ tone: 'info', kind: 'pulling', said: { text: TEXT.pulling } });
    try {
      const done = await activity.run(
        {
          label: remoteName ? TEXT.progress.pull(printable(remoteName)) : TEXT.progress.pullAny,
          method: 'git.pull',
          writesTree: true,
        },
        () => backend.call('git.pull', { project: project.id }),
      );
      setNote(null);
      setLast({ kind: 'pulled', text: TEXT.pulled(done.pulled, host, printable(done.branch)) });
    } catch (error) {
      const code = isCompanionError(error) ? error.code : 'failed';
      setNote({ tone: toneOf(error), kind: `pull-${code}`, said: errorText(error, 'pull', project.id, remoteWords) });
    } finally {
      setPulling(false);
      workspace.refresh();
    }
  };
  /** What the last fetch found, under the line it was asked from. */
  const fetchedNote = (
    <p className="kit-projects-part-hint" data-fetched="" role="status">
      {fetched}
    </p>
  );
  /** The fetch's button, where it goes: beside the commits to pull, or on its own quiet line. */
  const fetchButton = (
    <Button
      size="sm"
      variant="ghost"
      data-fetch=""
      disabled={busyAny}
      title={blocked ?? TEXT.fetchRunTitle(host)}
      data-going={fetching ? '' : undefined}
      onClick={() => void fetchNow()}>
      {fetching && <Spinner />}
      {fetching ? TEXT.fetching : TEXT.fetchRun}
    </Button>
  );

  useOffer(keys, {
    'projects:commit-checked': focused && canCommit && (() => void commit(false)),
    'projects:undo-commit': undoable && !busyAny && head !== null && (() => void undo(head)),
  });

  const groups = [
    { id: 'changes', title: TEXT.changes, files: files.filter(f => f.group === 'changes') },
    { id: 'unversioned', title: TEXT.unversioned, files: files.filter(f => f.group === 'unversioned') },
  ].filter(g => g.files.length > 0);
  const folders = [...new Set(files.map(f => folderOf(f.path)))];

  const fileRow = (file: StatusFile): ReactElement => (
    <li key={file.path} className="kit-projects-change" data-change={file.change} data-path={file.path}>
      {!readOnly && (
        <Checkbox
          aria-label={file.path}
          checked={stateOf(checks.get(file.path))}
          disabled={!checkable(file)}
          onCheckedChange={() => toggleFile(file)}
        />
      )}
      <button
        type="button"
        className="kit-projects-row"
        aria-current={file.path === (selected ?? openPath) ? 'true' : undefined}
        title={file.change === 'conflicted' ? TEXT.conflicted : undefined}
        onClick={() => select(file)}>
        <span className="kit-projects-row-name" title={printable(file.path)}>
          {printable(byFolder ? file.path.slice(file.path.lastIndexOf('/') + 1) : file.path)}
        </span>
        {/* Both give way in a narrow panel: each keeps its whole text in its title. */}
        <span className="kit-projects-change-kind" title={changeLabel(file)}>
          {changeLabel(file)}
        </span>
        {file.stagedOutside && (
          <span className="kit-projects-mark" data-mark="staged" title={TEXT.stagedOutside}>
            {TEXT.stagedOutside}
          </span>
        )}
        {file.secret && (
          <span className="kit-projects-mark" data-mark="secret" title={TEXT.secretChangeTitle}>
            <LockIcon aria-hidden="true" className="kit-projects-mark-icon" />
            {TEXT.secretChange}
          </span>
        )}
      </button>
    </li>
  );

  return (
    <section
      className="kit-projects-commit"
      aria-labelledby="projects-commit-title"
      onFocus={() => setFocused(true)}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}>
      <div className="kit-projects-commit-head">
        <h2 id="projects-commit-title" className="kit-projects-part-title">
          {TEXT.commitTitle}
        </h2>
        <div className="kit-projects-commit-tools" role="toolbar" aria-label={TEXT.commitTitle}>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={TEXT.refresh}
            title={TEXT.refresh}
            onClick={workspace.refresh}>
            <RefreshCwIcon aria-hidden="true" />
          </Button>
          {!readOnly && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={TEXT.rollback}
              title={blocked ?? TEXT.rollback}
              disabled={!can('git.rollback') || rollbackPaths.length === 0 || !!blocked}
              onClick={() => setRollbackOpen(true)}>
              <Undo2Icon aria-hidden="true" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={TEXT.showDiff}
            title={TEXT.showDiff}
            disabled={!selected}
            onClick={() => selected && workspace.open(selected, { kind: 'diff' })}>
            <FileDiffIcon aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={TEXT.expandAll}
            title={TEXT.expandAll}
            disabled={!byFolder}
            onClick={() => setCollapsed(new Set())}>
            <ChevronsUpDownIcon aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={TEXT.collapseAll}
            title={TEXT.collapseAll}
            disabled={!byFolder}
            onClick={() => setCollapsed(new Set(folders))}>
            <ChevronsDownUpIcon aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={TEXT.groupByFolder}
            title={TEXT.groupByFolder}
            aria-pressed={byFolder}
            data-pressed={byFolder ? '' : undefined}
            onClick={() => setByFolder(b => !b)}>
            <FolderTreeIcon aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="kit-projects-changes" {...statusMenu.area}>
        {status && groups.length === 0 && <p className="kit-projects-tree-note">{TEXT.clean}</p>}
        {groups.map(group => {
          const on = group.files.filter(checkable);
          const all = on.length > 0 && on.every(f => checks.get(f.path) === 'all');
          const some = on.some(f => checks.has(f.path));
          return (
            <div key={group.id} className="kit-projects-change-group" role="group" aria-label={group.title}>
              <div className="kit-projects-change-group-head">
                {!readOnly && (
                  <Checkbox
                    aria-label={group.title}
                    checked={all ? true : some ? 'indeterminate' : false}
                    disabled={on.length === 0}
                    onCheckedChange={() => toggleGroup(group.files)}
                  />
                )}
                <span className="kit-projects-change-group-title">{group.title}</span>
                <span className="kit-projects-item-meta">{group.files.length}</span>
              </div>
              <ul className="kit-projects-change-list">
                {byFolder
                  ? folders
                      .filter(folder => group.files.some(f => folderOf(f.path) === folder))
                      .map(folder => (
                        <li key={folder} className="kit-projects-change-folder">
                          <button
                            type="button"
                            className="kit-projects-row"
                            aria-expanded={!collapsed.has(folder)}
                            onClick={() =>
                              setCollapsed(c => {
                                const next = new Set(c);
                                if (next.has(folder)) next.delete(folder);
                                else next.add(folder);
                                return next;
                              })
                            }>
                            <span className="kit-projects-row-name">{printable(folder) || '/'}</span>
                          </button>
                          {!collapsed.has(folder) && (
                            <ul className="kit-projects-tree-group">
                              {group.files.filter(f => folderOf(f.path) === folder).map(fileRow)}
                            </ul>
                          )}
                        </li>
                      ))
                  : group.files.map(fileRow)}
              </ul>
            </div>
          );
        })}
        {statusMenu.menu}
      </div>

      {selected && !hunks && hunksError && (
        <div className="kit-projects-chunks" role="group" aria-label={TEXT.chunksOf(selected)}>
          <div className="kit-projects-change-group-title">{TEXT.chunksOf(selected)}</div>
          <p className="kit-projects-tree-note">{hunksError}</p>
        </div>
      )}
      {selected && hunks && (
        <div className="kit-projects-chunks" role="group" aria-label={TEXT.chunksOf(selected)}>
          <div className="kit-projects-change-group-title">{TEXT.chunksOf(selected)}</div>
          {/* A companion of stage 7 says a new file is whole itself (`reason: new-file`); for an older one the page does. */}
          {!hunks.chunkable || (!told && wholeOnly(fileOf(selected))) ? (
            <p className="kit-projects-tree-note">
              {hunks.reason === 'conflicted' ? TEXT.conflicted : TEXT.wholeFileOnly}
            </p>
          ) : (
            <ul className="kit-projects-change-list">
              {hunks.hunks.map(hunk => {
                const check = checks.get(selected);
                const on = check === 'all' || (check !== undefined && check.has(hunk.index));
                return (
                  <li key={hunk.index} className="kit-projects-chunk">
                    {!readOnly && (
                      <Checkbox
                        aria-label={TEXT.chunk(hunk.index, hunk.start, hunk.lines)}
                        checked={on}
                        onCheckedChange={() => toggleChunk(hunk.index)}
                      />
                    )}
                    <button type="button" className="kit-projects-row" onClick={() => workspace.revealHunk(hunk.index)}>
                      <span className="kit-projects-row-name">{TEXT.chunk(hunk.index, hunk.start, hunk.lines)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {readOnly ? (
        <p className="kit-projects-note" data-read-only="">
          {project.class !== 'mine' ? TEXT.commitReadOnly : TEXT.commitNotOffered}
        </p>
      ) : (
        <>
          {identity && !identity.email && (
            <SaidNote said={{ text: TEXT.noIdentity, command: TEXT.noIdentityCommand }} kind="identity" />
          )}
          <div className="kit-projects-message">
            <Label htmlFor="projects-commit-message" className="sr-only">
              {TEXT.message}
            </Label>
            <Textarea
              id="projects-commit-message"
              placeholder={TEXT.message}
              value={message}
              disabled={busy}
              onChange={e => setMessage(e.target.value)}
            />
            {messages.length > 0 && (
              <Select value="" onValueChange={value => setMessage(value)} disabled={busy}>
                <SelectTrigger size="sm" aria-label={TEXT.recentMessages}>
                  <SelectValue placeholder={TEXT.recentMessages} />
                </SelectTrigger>
                <SelectContent>
                  {messages.map(m => (
                    <SelectItem key={m} value={m}>
                      {printable(m.split('\n')[0] ?? '')}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          <div className="kit-projects-commit-actions">
            <div className="kit-projects-commit-split">
              <Button
                disabled={!canCommit}
                data-commit=""
                data-going={busy ? '' : undefined}
                onClick={() => void commit(false)}
                {...(canCommit || !commitWhyNot
                  ? hintOf(keys, 'projects:commit-checked', commitLabel)
                  : { title: commitWhyNot })}>
                {busy && <Spinner />}
                {busy ? TEXT.committing : commitLabel}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={TEXT.commitMore}
                    title={TEXT.commitMore}
                    disabled={busyAny}>
                    <ChevronDownIcon aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    disabled={!canCommit || !pushes}
                    title={pushes ? undefined : TEXT.push.notOffered}
                    onSelect={() => void commit(true)}>
                    {TEXT.commitAndPush}
                  </DropdownMenuItem>
                  {hooksShown && (
                    <DropdownMenuCheckboxItem checked={skipHooks} onCheckedChange={v => setSkipHooks(v === true)}>
                      {TEXT.skipHooks}
                    </DropdownMenuCheckboxItem>
                  )}
                  {otherUndoable && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => setUndoAsk(headCommit)}>{TEXT.undoOther}</DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            {busy && (
              <Button variant="ghost" onClick={() => abort.current?.abort()}>
                {TEXT.cancel}
              </Button>
            )}
          </div>
          {(identity?.name || identity?.email) && (
            <p className="kit-projects-part-hint" data-commit-as="">
              <span title={TEXT.commitAsTitle(whoOf(identity))}>
                {TEXT.commitAs(printable(identity.name || identity.email || ''))}
              </span>
              {hooksShown && !skipHooks && (
                <>
                  {' · '}
                  <span title={TEXT.runsHooksTitle(nameList(runningHooks.map(printable)))} data-hooks="">
                    {TEXT.runsHooks}
                  </span>
                </>
              )}
            </p>
          )}
          {hooksShown && skipHooks && (
            <p className="kit-projects-part-hint" data-hooks-skipped="">
              {TEXT.hooksSkipped}
            </p>
          )}
          {!pushes && (
            <p className="kit-projects-part-hint" data-push-offered="no">
              {TEXT.push.notOffered}
            </p>
          )}
          {(busy || pushing || (output.length > 0 && !last)) && (
            <pre
              className="kit-projects-output"
              role="log"
              aria-live="polite"
              aria-label={pushing ? TEXT.push.output : TEXT.hookOutput}
              data-output="">
              {terminalText(output.join(''))}
            </pre>
          )}
          {note && (
            <SaidNote
              said={output.length > 0 && note.said.output ? { ...note.said, output: undefined } : note.said}
              tone={note.tone}
              kind={note.kind}>
              {note.retry && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!canCommit}
                  onClick={() => void commit(note.thenPush === true)}>
                  {TEXT.retry}
                </Button>
              )}
              {note.withoutHooks && hooksShown && (
                <Button size="sm" variant="ghost" disabled={!canCommit} onClick={() => setSkipAsk(true)}>
                  {TEXT.commitWithoutHooks}
                </Button>
              )}
              {note.fetchAgain && fetches && (
                <Button size="sm" variant="outline" disabled={busyAny} onClick={() => void fetchNow()}>
                  {TEXT.fetch.retry}
                </Button>
              )}
              {note.capture && can('env.requestCapture') && (
                <Button size="sm" variant="ghost" onClick={() => void capture()}>
                  {TEXT.captureAgain}
                </Button>
              )}
            </SaidNote>
          )}
          {last && (
            <div className="kit-projects-last" data-last={last.kind} role="status">
              <div className="kit-projects-last-head">
                {(last.kind === 'committed' ||
                  last.kind === 'discarded' ||
                  last.kind === 'pushed' ||
                  last.kind === 'pulled') && <CheckIcon aria-hidden="true" className="kit-projects-last-icon" />}
                <p
                  className="kit-projects-last-text"
                  title={last.kind === 'committed' ? TEXT.committedSha(last.sha.slice(0, 7)) : undefined}>
                  {lastText(last)}
                </p>
                {last.kind === 'committed' && undoable && !busyAny && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void undo(last.sha)}
                    {...hintOf(keys, 'projects:undo-commit', TEXT.undoCommitTitle)}>
                    {TEXT.undoCommit}
                  </Button>
                )}
                {last.kind === 'discarded' && historyRestore && can('history.restore') && rolledBack.length > 0 && (
                  <Button variant="outline" size="sm" disabled={!!blocked} onClick={() => void undoRollback()}>
                    {TEXT.undoCommit}
                  </Button>
                )}
              </div>
              {last.kind === 'committed' && (
                <p className="kit-projects-part-hint">{[TEXT.committedFiles(last.files), ...last.notes].join(' · ')}</p>
              )}
              {/* Undo would restore from the history: where the edition does not (D96), where the copies are. */}
              {last.kind === 'discarded' && !historyRestore && can('history.restore') && rolledBack.length > 0 && (
                <p className="kit-projects-part-hint" data-discard-pro="">
                  <ProNotice feature="historyRestore" place="discard-undo" />
                </p>
              )}
              {undoReason && (
                <p className="kit-projects-part-hint" data-undo-reason={status?.headUndoReason ?? ''}>
                  {undoReason}
                </p>
              )}
              {output.length > 0 && (
                <details className="kit-projects-last-output">
                  <summary>{last.kind === 'pushed' ? TEXT.push.output : TEXT.hookOutput}</summary>
                  <pre className="kit-projects-output" data-output="">
                    {terminalText(output.join(''))}
                  </pre>
                </details>
              )}
            </div>
          )}
          {behind > 0 && branch !== null && outgoingRead && (
            <SaidNote
              said={
                pulls
                  ? { text: TEXT.behindRow(behind, host, printable(branch), TEXT.fetchedAt(fetchTime)) }
                  : {
                      text: `${TEXT.behindRow(behind, host, printable(branch), TEXT.fetchedAt(fetchTime))} ${TEXT.behindPull(behind)}`,
                      command: TEXT.pullCommand,
                    }
              }
              tone="info"
              kind="behind">
              {pulls && (
                <Button
                  size="sm"
                  data-pull=""
                  disabled={busyAny}
                  title={TEXT.pullRunTitle(host, printable(branch))}
                  data-going={pulling ? '' : undefined}
                  onClick={() => void pullNow()}>
                  {pulling && <Spinner />}
                  {pulling ? TEXT.pulling : TEXT.pullRun}
                </Button>
              )}
              {fetches && fetchButton}
            </SaidNote>
          )}
          {fetched && behind > 0 && fetchedNote}
          {pushes && outgoing && (outgoing.setUpstream || toPush > 0) && (
            <div
              className="kit-projects-push-line"
              data-push-line={outgoing.setUpstream ? 'publish' : 'push'}
              title={`${TEXT.push.target(printable(outgoing.branch), printable(`${outgoing.remote}/${outgoing.target}`))} ${TEXT.push.host(host)}`}>
              <span className="kit-projects-push-line-text">
                {outgoing.setUpstream ? TEXT.publishRow(printable(outgoing.branch), host) : TEXT.pushRow(toPush, host)}
              </span>
              <Button
                size="sm"
                variant={outgoing.setUpstream ? 'outline' : 'default'}
                disabled={busyAny}
                title={blocked ?? undefined}
                data-going={pushing ? '' : undefined}
                onClick={push}>
                {pushing && <Spinner />}
                {pushing ? TEXT.push.pushing : outgoing.setUpstream ? TEXT.publishRun : TEXT.pushRun}
              </Button>
              {pushing && (
                <Button size="sm" variant="ghost" onClick={() => pushAbort.current?.abort()}>
                  {TEXT.cancel}
                </Button>
              )}
            </div>
          )}
          {pushes && outgoingRefusal && <SaidNote said={outgoingRefusal} tone="info" kind="push-refused" />}
          {/* Nothing new as of the last fetch: below the push, a quiet line with the check. */}
          {behind === 0 && fetches && branch !== null && outgoingRead && (
            <div className="kit-projects-push-line" data-fetch-line="">
              <span className="kit-projects-push-line-text kit-projects-part-hint">
                {TEXT.fetchLine(host, fetchTime)}
              </span>
              {fetchButton}
            </div>
          )}
          {fetched && behind === 0 && fetchedNote}
          {/* The end of what was said: brought into view when a note appears. */}
          <div ref={noteFrame} />
        </>
      )}

      <RollbackDialog
        paths={rollbackPaths}
        added={addedPaths}
        trash={workspace.trash}
        undo={historyRestore}
        open={rollbackOpen}
        onOpenChange={setRollbackOpen}
        onRollback={deleteAdded => void rollback(deleteAdded)}
      />
      <PushDialog
        workspace={workspace}
        open={pushOpen}
        onOpenChange={setPushOpen}
        onPushed={text => {
          setOutput([]);
          setNote(null);
          setLast({ kind: 'pushed', text });
        }}
      />
      <UndoCommitDialog
        commit={undoAsk}
        host={host || null}
        onCancel={() => setUndoAsk(null)}
        onUndo={commit => void undo(commit.sha)}
      />
      <SkipHooksDialog
        open={skipAsk}
        onCancel={() => setSkipAsk(false)}
        onCommit={() => {
          setSkipAsk(false);
          void commit(note?.thenPush === true, true);
        }}
      />
    </section>
  );
};

/** Why HEAD cannot be undone, in the page's words (`git.status.headUndoReason`); null: nothing worth saying. */
const headUndoText = (reason: string | null): string | null =>
  reason === null || reason === 'not-mine'
    ? null
    : reason === 'unknown'
      ? TEXT.headUndo.unknown
      : (TEXT.errors.undoUnavailable[reason] ?? TEXT.errors.undoUnavailableOther);

/** Who commits, as the tooltip of «as <name>» writes it: the name and the address, or the one there is. */
const whoOf = (identity: GitIdentity): string =>
  identity.name && identity.email
    ? `${printable(identity.name)} <${printable(identity.email)}>`
    : printable(identity.name || identity.email || '');

/** What the strip says of what was done last. */
const lastText = (last: Last): string => {
  switch (last.kind) {
    case 'committed':
      return TEXT.committedTo(printable(last.summary), last.branch === null ? null : printable(last.branch));
    case 'undone':
      return TEXT.undone;
    case 'discarded':
      return TEXT.rolledBack(last.files);
    case 'discard-undone':
      return TEXT.discardUndone(last.files);
    case 'pushed':
    case 'pulled':
      return last.text;
  }
};

/** A new file is committed whole (the companion takes no chunks of it). */
const wholeOnly = (file: StatusFile | undefined): boolean => file?.change === 'untracked' || file?.change === 'added';

/** What a file's version was when it was shown: the text's hash, or the bytes' for a binary or very large file. */
const expected = (file: StatusFile): { path: string; diskHash: string | null; diskBytesHash?: string | null } => ({
  path: file.path,
  diskHash: file.diskHash ?? null,
  ...(file.diskBytesHash != null && { diskBytesHash: file.diskBytesHash }),
});

/** A fetch that may go if tried again: the remote not reached, out of time, the companion gone meanwhile. */
const fetchAgain = (error: unknown): boolean =>
  isCompanionError(error, 'not-running') ||
  (isCompanionError(error, 'fetch-failed') && (error.data?.reason === 'network' || error.data?.reason === 'timeout'));

/** A failed commit, said: the page's words by the code, what to do, the hook's output when none was streamed. */
const commitNote = (error: unknown, project: string): Note => {
  const said = errorText(error, 'commit', project);
  const code = isCompanionError(error) ? error.code : 'failed';
  return {
    tone: code === 'cancelled' ? 'info' : 'error',
    kind: code,
    said,
    retry: code === 'hook-failed' || code === 'hook-tool-missing' || code === 'hook-timeout' || code === 'index-locked',
    capture: code === 'hook-tool-missing',
    withoutHooks: code === 'hook-failed' || code === 'hook-timeout',
  };
};
