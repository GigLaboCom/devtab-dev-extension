/**
 * The branches menu (D73), as an IDE's branches popup: the current branch's name in the project's bar opens it. At the
 * top a search for branches and actions and, in a writable project, Fetch; then «New Branch…» and the groups Recent,
 * Local and Remote (./branches.ts: empty ones left out, a branch of Recent not repeated under Local, the current one
 * and the favourites first). A local branch's row marks the current one, says what it tracks and how far it is from it
 * (↓ incoming as of the last fetch, ↑ to push).
 *
 * Choosing a branch does not switch: it opens the branch's actions beside it (the page's own menu, D65) — Checkout, New
 * Branch from it, Compare with Current (the git history's comparison, D71), Rename…, Delete; merge, rebase and a
 * remote's delete say the command for a terminal (D73). A remote's branch is checked out as a local branch that tracks
 * it. Changes on disk a switch would overwrite ask what to do, as an IDE does (D78): Smart Checkout (hidden, switched,
 * brought back — files that come back with conflicts are said with the command for afterwards), Force Checkout (the
 * changes discarded; they stay in the local history) or Don't Checkout. A switch the companion refuses otherwise — a
 * merge in progress, a file a filter would change — says why with the files and the command, under the bar. A branch with commits of its own is deleted only after a question, and
 * «Restore» makes it again.
 *
 * Keys (D65): the search has the keyboard — ↑ / ↓ move, Enter or → open a branch's actions (or run an action), Escape
 * closes; in the actions the menu's own keys, ← back. A project that is read only lists the branches and offers only the
 * comparison; a companion without the branches' methods shows them inactive, with why.
 *
 * Every write runs as a long action of git (D77, ./gitActivity.ts): the branch's button says what goes on with a
 * spinner («Switching to main…»), the project's bar shows the progress, and the writes are inactive meanwhile.
 */
import { BranchNameDialog, DeleteBranchDialog, OverwriteDialog } from './BranchDialogs';
import { FAVOURITES, filterGroups, groupBranches, localNameOf, matches, preferredBranch, shellWord } from './branches';
import { errorLine, errorText, toneOf } from './errors';
import { remoteOf } from './gitActivity';
import { Spinner } from './GitProgress';
import { SaidNote } from './SaidNote';
import { TEXT, nameList, printable } from './text';
import { isCompanionError } from '@src/projects/types';
import { Button } from '@workspace/ui/button';
import { useContextMenu } from '@workspace/ui/context-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@workspace/ui/popover';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CloudDownloadIcon,
  GitBranchIcon,
  PlusIcon,
  StarIcon,
  TagIcon,
} from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { BranchGroup } from './branches';
import type { Said } from './errors';
import type { Workspace } from './useWorkspace';
import type { BranchDeleted, CheckedOut, CheckoutMode, GitBranch, GitRefs, Method, Params } from '@src/projects/types';
import type { ContextMenuEntry } from '@workspace/ui/context-menu';
import type { KeyboardEvent, ReactElement } from 'react';

/** What came of a branch's action: said under the project's bar until the next one. */
export interface BranchNote {
  said: Said;
  tone: 'info' | 'success' | 'error';
  kind: string;
  /** One thing to do about it: «Restore» after a delete, another name for a remote's branch. */
  action?: { label: string; run(): void };
}

/**
 * «Compare with Current»: a branch and the current one, by name, for the Git log's two lists of commits (the graph's
 * branch comparison); and their commits, for the files between them where the companion has no graph (D71).
 */
export interface BranchComparison {
  branch: string;
  current: string;
  files: { from: string; to: string; title: string; oldName: string; newName: string };
}

export interface BranchMenuProps {
  workspace: Workspace;
  /** Says what came of an action under the bar; null takes it away. */
  onNote(note: BranchNote | null): void;
  /** Shows a branch against the current one in the Git log; absent: not offered. */
  onCompare?(comparison: BranchComparison): void;
  /** The folder's name before the branch (the one-tree view's current folder: «api · main»); absent: the branch alone. */
  folder?: string;
}

type Row =
  | { key: string; kind: 'action'; label: string; disabled: boolean; title?: string; run(): void }
  | { key: string; kind: 'branch'; group: BranchGroup; branch: GitBranch };

/** A switch the changes on disk are in the way of: the branch (and a local name for a remote's), the files, why. */
type Overwrite = { branch: GitBranch; name?: string; paths: string[]; outside: number; error: unknown };

type Asked =
  | { kind: 'new'; from: GitBranch | null }
  | { kind: 'rename'; branch: GitBranch }
  | { kind: 'checkout-as'; branch: GitBranch };

const GROUPS: readonly BranchGroup[] = ['recent', 'local', 'remote'];
/** The writes of a branch: while one runs, the menu's button says so. */
const BRANCH_METHODS: ReadonlySet<Method> = new Set<Method>([
  'git.checkout',
  'git.createBranch',
  'git.renameBranch',
  'git.deleteBranch',
]);

export const BranchMenu = ({ workspace, onNote, onCompare, folder }: BranchMenuProps): ReactElement => {
  const { backend, project, state, version, can, activity } = workspace;
  const T = TEXT.branches;
  const id = useId();
  const listId = `${id}-list`;
  const mine = project.class === 'mine';
  const [open, setOpen] = useState(false);
  const [refs, setRefs] = useState<GitRefs | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<string | null>(null);
  const [fetching, setFetching] = useState(false);
  const [fetchSaid, setFetchSaid] = useState<{ said: Said; tone: 'info' | 'success' | 'error' } | null>(null);
  const [asked, setAsked] = useState<Asked | null>(null);
  const [deleting, setDeleting] = useState<{ branch: GitBranch; commits: number } | null>(null);
  // A switch the changes on disk are in the way of: the question (D78).
  const [overwrite, setOverwrite] = useState<Overwrite | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  // A fetch is cancelled when the menu's project goes (nothing would be left to say what came of it).
  const fetchAbort = useRef<AbortController | null>(null);
  useEffect(() => () => fetchAbort.current?.abort(), []);

  // The branches, read when the menu opens and again while it is open and the project changes (a fetch, a switch).
  useEffect(() => {
    if (!open) return;
    let live = true;
    backend.call('git.refs', { project: project.id }).then(
      answer => {
        if (!live) return;
        setRefs(answer);
        setFailed(null);
      },
      (error: unknown) => live && setFailed(errorLine(error, 'read', project.id)),
    );
    return () => {
      live = false;
    };
  }, [open, backend, project.id, version]);

  const current = refs?.head.branch ?? state?.branch ?? null;
  const headSha = refs?.head.sha ?? null;
  /** Why a write is inactive: the companion does not offer it, or another action of git runs (D77). */
  const why = (method: Method): { disabled: boolean; title?: string } =>
    !can(method)
      ? { disabled: true, title: T.notOffered }
      : activity.busy
        ? { disabled: true, title: activity.busy }
        : { disabled: false };
  // A branch's action going on (D77): the button says it, with a spinner, until it ends.
  const going = activity.running && BRANCH_METHODS.has(activity.running.method) ? activity.running : null;

  // ---- the actions ------------------------------------------------------------------------------------------------

  const refused = (error: unknown, extra: Partial<BranchNote> = {}): BranchNote => ({
    said: errorText(error, 'branch', project.id),
    tone: toneOf(error),
    kind: 'branch-refused',
    ...extra,
  });
  const checkedOutText = (done: CheckedOut): string =>
    [
      done.created && done.upstream
        ? T.checkedOutNew(printable(done.branch), printable(done.upstream))
        : T.checkedOut(printable(done.branch)),
      done.files > 0 ? T.filesChanged(done.files) : null,
      done.behind > 0 && done.upstream ? T.behindAfter(done.behind, printable(done.upstream)) : null,
    ]
      .filter(Boolean)
      .join(' ');

  /** The changes on disk are in the way (`local-changes`): the question (D78) instead of the refusal. */
  const inTheWay = (error: unknown, branch: GitBranch, name?: string): boolean => {
    if (!isCompanionError(error, 'branch-unavailable') || error.data?.reason !== 'local-changes') return false;
    const paths = Array.isArray(error.data.paths) ? error.data.paths.filter(p => typeof p === 'string') : [];
    const outside = typeof error.data.outside === 'number' ? error.data.outside : 0;
    setOverwrite({ branch, ...(name !== undefined && { name }), paths, outside, error });
    return true;
  };

  /** Smart or Force Checkout, as the person chose (D78): the switch with the mode, what it did said under the bar. */
  const switchWith = async (asked: Overwrite, mode: CheckoutMode): Promise<void> => {
    setOverwrite(null);
    const { branch, name } = asked;
    const shown = name ?? (branch.remote ? localNameOf(branch.name) : branch.name);
    const params: Params<'git.checkout'> = branch.remote
      ? { project: project.id, branch: branch.name, remote: true, ...(name !== undefined && { name }), mode }
      : { project: project.id, branch: branch.name, mode };
    try {
      const done = await activity.run(
        {
          label: mode === 'smart' ? TEXT.progress.smart(printable(shown)) : TEXT.progress.force(printable(shown)),
          method: 'git.checkout',
          writesTree: true,
        },
        () => backend.call('git.checkout', params),
      );
      // What the mode did with the files in the way (`changes`; absent when nothing was in the way any more).
      const changes = done.changes ?? null;
      const conflicts = changes?.conflicts ?? [];
      const named = [
        ...conflicts.map(printable),
        ...(changes?.conflictsOutside ? [T.outside(changes.conflictsOutside)] : []),
      ];
      const outcome = !changes
        ? null
        : named.length
          ? T.smartConflicts(nameList(named))
          : changes.mode === 'smart'
            ? T.smartBack
            : [T.forceDiscarded(changes.paths.length + changes.outside), changes.stash ? T.forceKept : null]
                .filter(Boolean)
                .join(' ');
      onNote({
        said: {
          text: [checkedOutText(done), outcome].filter(Boolean).join(' '),
          ...(named.length > 0 && changes?.command && { command: printable(changes.command) }),
        },
        tone: named.length ? 'error' : 'success',
        kind: named.length ? 'branch-smart-conflicts' : 'branch-checked-out',
      });
    } catch (error) {
      // A companion before the modes refuses the parameter (its parameters take no unknown field): the refusal it gave
      // first, with why there is no choice.
      if (isCompanionError(error, 'invalid-params') && (error.data?.field ?? 'mode') === 'mode') {
        const first = errorText(asked.error, 'branch', project.id);
        onNote({
          said: { ...first, text: `${T.modesNotOffered} ${first.text}` },
          tone: 'error',
          kind: 'branch-refused',
        });
      } else onNote(refused(error));
    } finally {
      workspace.refresh();
    }
  };

  const checkout = async (branch: GitBranch): Promise<void> => {
    const shown = branch.remote ? localNameOf(branch.name) : branch.name;
    onNote(null);
    try {
      const done = await activity.run(
        { label: TEXT.branches.switching(printable(shown)), method: 'git.checkout', writesTree: true },
        () =>
          backend.call(
            'git.checkout',
            branch.remote
              ? { project: project.id, branch: branch.name, remote: true }
              : { project: project.id, branch: branch.name },
          ),
      );
      onNote({ said: { text: checkedOutText(done) }, tone: 'success', kind: 'branch-checked-out' });
    } catch (error) {
      if (inTheWay(error, branch)) return;
      // A local branch of that name that does not track it: another name, as an IDE asks for one.
      const exists = branch.remote && isCompanionError(error, 'branch-unavailable') && error.data?.reason === 'exists';
      onNote(
        refused(
          error,
          exists ? { action: { label: T.chooseName, run: () => setAsked({ kind: 'checkout-as', branch }) } } : {},
        ),
      );
    } finally {
      workspace.refresh();
    }
  };

  const restore = async (done: BranchDeleted): Promise<void> => {
    try {
      await activity.run({ label: TEXT.progress.restore(printable(done.branch)), method: 'git.createBranch' }, () =>
        backend.call('git.createBranch', {
          project: project.id,
          name: done.branch,
          from: done.sha,
          checkout: false,
        }),
      );
      onNote({ said: { text: T.restored(printable(done.branch)) }, tone: 'success', kind: 'branch-restored' });
    } catch (error) {
      onNote(refused(error));
    } finally {
      workspace.refresh();
    }
  };

  /** Deletes a local branch: a merged one at once; one with commits of its own after the question. */
  const remove = async (branch: GitBranch, unmerged = false): Promise<void> => {
    setDeleting(null);
    try {
      const done = await activity.run(
        { label: TEXT.progress.delete(printable(branch.name)), method: 'git.deleteBranch' },
        () =>
          backend.call('git.deleteBranch', {
            project: project.id,
            name: branch.name,
            ...(unmerged && { unmerged: true }),
          }),
      );
      onNote({
        said: {
          text: done.unmerged
            ? T.deletedUnmerged(printable(done.branch), done.unmerged, printable(current ?? ''))
            : T.deleted(printable(done.branch)),
        },
        tone: 'success',
        kind: 'branch-deleted',
        ...(can('git.createBranch') && { action: { label: T.restore, run: () => void restore(done) } }),
      });
    } catch (error) {
      const commits = isCompanionError(error, 'branch-unavailable') ? error.data?.commits : undefined;
      if (!unmerged && isCompanionError(error, 'branch-unavailable') && error.data?.reason === 'not-merged') {
        setDeleting({ branch, commits: typeof commits === 'number' ? commits : 1 });
        return;
      }
      onNote(refused(error));
    } finally {
      workspace.refresh();
    }
  };

  /** What is done in a terminal (D73: merge, rebase, a remote's delete): the command, said under the bar. */
  const inTerminal = (kind: 'merge' | 'rebase' | 'deleteRemote', branch: GitBranch): void => {
    const folder = shellWord(project.displayPath);
    const command =
      kind === 'deleteRemote'
        ? TEXT.branchCommands.deleteRemote(
            folder,
            shellWord(branch.name.slice(0, branch.name.indexOf('/'))),
            shellWord(localNameOf(branch.name)),
          )
        : TEXT.branchCommands[kind](folder, shellWord(branch.name));
    onNote({ said: { text: T.inTerminal[kind], command: printable(command) }, tone: 'info', kind: `branch-${kind}` });
  };

  const compare = (branch: GitBranch): void => {
    if (!headSha || !current || !onCompare) return;
    onCompare({
      branch: branch.name,
      current,
      files: {
        from: branch.sha,
        to: headSha,
        title: TEXT.log.changesBranches(printable(branch.name), printable(current)),
        oldName: printable(branch.name),
        newName: printable(current),
      },
    });
  };

  const fetchNow = async (): Promise<void> => {
    if (fetching || activity.busy) return;
    setFetching(true);
    setFetchSaid(null);
    const remote = remoteOf(refs?.branches.find(b => b.current)?.upstream ?? state?.upstream);
    const abort = new AbortController();
    fetchAbort.current = abort;
    try {
      const done = await activity.run(
        {
          label: remote ? TEXT.progress.fetch(printable(remote)) : TEXT.progress.fetchAny,
          method: 'git.fetch',
          abort,
        },
        () => backend.call('git.fetch', { project: project.id }, { signal: abort.signal }),
      );
      setFetchSaid({ said: { text: T.fetched(printable(done.remote), done.received) }, tone: 'success' });
      workspace.refresh();
    } catch (error) {
      setFetchSaid({
        said: errorText(error, 'fetch', project.id),
        tone: isCompanionError(error, 'cancelled') ? 'info' : toneOf(error),
      });
    } finally {
      setFetching(false);
      if (fetchAbort.current === abort) fetchAbort.current = null;
    }
  };

  /** Runs a branch's action once the menu has closed. */
  const then = (run: () => void) => () => {
    setOpen(false);
    run();
  };

  /** A branch's actions, by where it is and what the project allows. */
  const entriesOf = (branch: GitBranch): ContextMenuEntry[] => {
    const name = printable(branch.name);
    const entries: ContextMenuEntry[] = [];
    if (mine && !branch.current)
      entries.push({
        id: 'checkout',
        label: T.checkout,
        ...why('git.checkout'),
        onSelect: then(() => void checkout(branch)),
      });
    if (mine)
      entries.push({
        id: 'new-from',
        label: branch.current ? T.newFromCurrent : T.newFrom(name),
        ...why('git.createBranch'),
        onSelect: then(() => setAsked({ kind: 'new', from: branch })),
      });
    if (!branch.current && onCompare && headSha)
      entries.push({ id: 'compare', label: T.compare, onSelect: then(() => compare(branch)) });
    if (mine && !branch.remote) {
      entries.push('separator', {
        id: 'rename',
        label: T.rename,
        ...why('git.renameBranch'),
        onSelect: then(() => setAsked({ kind: 'rename', branch })),
      });
      if (!branch.current)
        entries.push({
          id: 'delete',
          label: T.delete,
          destructive: true,
          ...why('git.deleteBranch'),
          onSelect: then(() => void remove(branch)),
        });
    }
    if (mine && !branch.current)
      entries.push(
        'separator',
        { id: 'merge', label: T.merge, onSelect: then(() => inTerminal('merge', branch)) },
        { id: 'rebase', label: T.rebase(name), onSelect: then(() => inTerminal('rebase', branch)) },
      );
    if (mine && branch.remote)
      entries.push('separator', {
        id: 'delete-remote',
        label: T.deleteRemote,
        destructive: true,
        onSelect: then(() => inTerminal('deleteRemote', branch)),
      });
    return entries;
  };

  // ---- the rows ---------------------------------------------------------------------------------------------------

  const groups = refs?.repository ? filterGroups(groupBranches(refs), query) : null;
  const actions: Row[] = mine
    ? [
        {
          key: 'action:new-branch',
          kind: 'action' as const,
          label: T.newBranch,
          ...why('git.createBranch'),
          run: then(() => setAsked({ kind: 'new', from: null })),
        },
      ].filter(row => matches(row.label, query))
    : [];
  const branchRows: Row[] = groups
    ? GROUPS.flatMap(group =>
        groups[group].map(branch => ({ key: `${group}:${branch.name}`, kind: 'branch' as const, group, branch })),
      )
    : [];
  const rows = [...actions, ...branchRows];
  // Chosen as the menu opens: the branch the person came from, else the current one; with a search, its best match.
  const preferred = (): string | null => {
    if (query.trim()) return (branchRows[0] ?? rows[0])?.key ?? null;
    const name = refs ? preferredBranch(refs) : null;
    return branchRows.find(r => r.kind === 'branch' && r.branch.name === name && !r.branch.remote)?.key ?? null;
  };
  const activeKey = active !== null && rows.some(r => r.key === active) ? active : preferred();
  const activeIndex = rows.findIndex(r => r.key === activeKey);
  const optionId = (index: number): string => `${listId}-${index}`;

  useLayoutEffect(() => {
    if (activeIndex < 0) return;
    list.current?.querySelector<HTMLElement>(`[id="${optionId(activeIndex)}"]`)?.scrollIntoView?.({ block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex]);

  const menu = useContextMenu(
    target => {
      const key = target.closest<HTMLElement>('[data-row]')?.dataset.row;
      const row = rows.find(r => r.key === key);
      return row?.kind === 'branch' ? entriesOf(row.branch) : null;
    },
    T.actionsOf(printable(rows[activeIndex]?.kind === 'branch' ? rows[activeIndex].branch.name : '')),
  );

  /** Opens a branch's actions beside its row, or runs an action. */
  const choose = (index: number, keyboard: boolean): void => {
    const row = rows[index];
    if (!row) return;
    setActive(row.key);
    if (row.kind === 'action') {
      if (!row.disabled) row.run();
      return;
    }
    const element = list.current?.querySelector(`[id="${optionId(index)}"]`);
    if (element) menu.openAt(element, { beside: true, keyboard, back: field.current });
  };

  const onFieldKey = (event: KeyboardEvent<HTMLInputElement>): void => {
    const count = rows.length;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!count) return;
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive(rows[(Math.max(activeIndex, step > 0 ? -1 : 0) + step + count) % count]!.key);
    } else if ((event.key === 'Home' || event.key === 'End') && !query) {
      if (!count) return;
      event.preventDefault();
      setActive(rows[event.key === 'Home' ? 0 : count - 1]!.key);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose(activeIndex, true);
    } else if (
      (event.key === 'ArrowRight' && field.current?.selectionStart === query.length) ||
      event.key === 'ContextMenu' ||
      (event.key === 'F10' && event.shiftKey)
    ) {
      if (rows[activeIndex]?.kind !== 'branch') return;
      event.preventDefault();
      choose(activeIndex, true);
    }
  };

  const groupTitle: Record<BranchGroup, string> = { recent: T.recent, local: T.local, remote: T.remote };
  const fetches = mine && can('git.fetch');

  const rowOf = (row: Row, index: number): ReactElement => {
    const selected = index === activeIndex;
    const common = {
      id: optionId(index),
      'data-row': row.key,
      className: 'kit-command-result kit-projects-branches-row',
      onMouseDown: (e: { preventDefault(): void }) => e.preventDefault(),
      onMouseMove: () => !selected && setActive(row.key),
    };
    if (row.kind === 'action')
      return (
        <div
          key={row.key}
          role="option"
          aria-selected={selected}
          tabIndex={-1}
          {...common}
          aria-disabled={row.disabled || undefined}
          title={row.title}
          data-action="new-branch"
          onClick={() => choose(index, false)}
          onKeyDown={() => undefined}>
          <PlusIcon aria-hidden="true" className="kit-command-result-icon" />
          <span className="kit-command-result-title">{row.label}</span>
        </div>
      );
    const { branch } = row;
    const favourite = FAVOURITES.includes(branch.name);
    const ahead = branch.ahead ?? 0;
    const behind = branch.behind ?? 0;
    return (
      <div
        key={row.key}
        role="option"
        aria-selected={selected}
        tabIndex={-1}
        {...common}
        data-branch={branch.name}
        data-current={branch.current ? '' : undefined}
        aria-current={branch.current ? 'true' : undefined}
        onClick={() => choose(index, false)}
        onKeyDown={() => undefined}>
        {branch.current ? (
          <TagIcon role="img" aria-label={T.current} className="kit-command-result-icon" data-mark="current" />
        ) : favourite ? (
          <StarIcon role="img" aria-label={T.favourite} className="kit-command-result-icon" data-mark="favourite" />
        ) : (
          <GitBranchIcon aria-hidden="true" className="kit-command-result-icon" />
        )}
        <span className="kit-command-result-title" title={printable(branch.name)}>
          {printable(branch.name)}
        </span>
        {behind > 0 && (
          <span className="kit-projects-branches-count" data-behind={behind} title={T.behind(behind)}>
            <ArrowDownIcon aria-hidden="true" />
            {behind}
          </span>
        )}
        {ahead > 0 && (
          <span className="kit-projects-branches-count" data-ahead={ahead} title={T.ahead(ahead)}>
            <ArrowUpIcon aria-hidden="true" />
            {ahead}
          </span>
        )}
        {branch.upstream && (
          <span className="kit-command-result-kind" data-tracks="" title={T.tracks(printable(branch.upstream))}>
            {printable(branch.upstream)}
          </span>
        )}
        <ChevronRightIcon aria-hidden="true" className="kit-command-result-icon" />
      </div>
    );
  };

  let index = actions.length;
  const nameAsked = asked ? (asked.kind === 'new' ? asked.from : asked.branch) : null;
  const askedName = nameAsked ? printable(nameAsked.name) : '';

  return (
    <>
      <Popover
        open={open}
        onOpenChange={next => {
          setOpen(next);
          if (next) {
            // Read again as it opens: what was listed before may be gone (a delete, a switch in the terminal).
            setRefs(null);
            setQuery('');
            setActive(null);
            setFetchSaid(null);
          }
        }}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="kit-projects-bar-branch"
            data-branch-menu=""
            data-going={going ? '' : undefined}
            title={T.buttonTitle}>
            {going ? <Spinner /> : <GitBranchIcon aria-hidden="true" />}
            {going
              ? going.label
              : folder !== undefined
                ? TEXT.projectFoldersTree.branchOf(folder, printable(state?.branch ?? T.detached))
                : printable(state?.branch ?? T.detached)}
            <ChevronDownIcon aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="kit-projects-branches"
          aria-label={T.title}
          data-branch-popup=""
          onOpenAutoFocus={event => {
            event.preventDefault();
            field.current?.focus();
          }}>
          <div className="kit-palette-field">
            <input
              ref={field}
              className="kit-palette-input"
              type="text"
              role="combobox"
              aria-label={T.search}
              aria-autocomplete="list"
              aria-expanded={rows.length > 0}
              aria-controls={listId}
              aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
              placeholder={T.search}
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={event => {
                setQuery(event.target.value);
                setActive(null);
              }}
              onKeyDown={onFieldKey}
            />
            {fetches && (
              <Button
                variant="ghost"
                size="sm"
                data-branches-fetch=""
                data-going={fetching ? '' : undefined}
                disabled={fetching || !!activity.busy}
                title={activity.busy ?? T.fetchTitle}
                onClick={() => void fetchNow()}>
                {fetching ? <Spinner /> : <CloudDownloadIcon aria-hidden="true" />}
                {fetching ? T.fetching : T.fetch}
              </Button>
            )}
          </div>
          {fetchSaid && <SaidNote said={fetchSaid.said} tone={fetchSaid.tone} kind="branches-fetch" />}
          {failed ? (
            <p className="kit-palette-empty" role="alert">
              {failed}
            </p>
          ) : !refs ? (
            <p className="kit-palette-empty">{T.loading}</p>
          ) : !refs.repository ? (
            <p className="kit-palette-empty">{TEXT.log.notRepository}</p>
          ) : (
            <div
              ref={list}
              id={listId}
              role="listbox"
              tabIndex={-1}
              aria-label={T.title}
              className="kit-command-results kit-palette-results kit-projects-branches-list"
              onContextMenu={menu.area.onContextMenu}>
              {actions.map((row, i) => rowOf(row, i))}
              {groups &&
                GROUPS.filter(group => groups[group].length > 0).map(group => (
                  <div key={group} role="group" aria-labelledby={`${id}-${group}`} data-group={group}>
                    <div id={`${id}-${group}`} role="presentation" className="kit-command-group-label">
                      {groupTitle[group]}
                    </div>
                    {groups[group].map(() => {
                      const at = index++;
                      return rowOf(rows[at]!, at);
                    })}
                  </div>
                ))}
            </div>
          )}
          {refs?.repository && rows.length === 0 && (
            <p className="kit-palette-empty" role="status">
              {query.trim() ? T.noMatch(query.trim()) : T.noBranches}
            </p>
          )}
          <p className="kit-palette-hint">
            {T.hint({
              up: TEXT.keyUp,
              down: TEXT.keyDown,
              enter: TEXT.keyEnter,
              right: TEXT.keyRight,
              escape: TEXT.keyEscape,
            })}
          </p>
          {menu.menu}
        </PopoverContent>
      </Popover>

      <BranchNameDialog
        open={asked?.kind === 'new'}
        onOpenChange={next => !next && setAsked(null)}
        title={asked?.kind === 'new' && asked.from && !asked.from.current ? T.newFromTitle(askedName) : T.newTitle}
        initial={asked?.kind === 'new' && asked.from?.remote ? localNameOf(asked.from.name) : ''}
        action={T.create}
        refs={refs}
        checkoutChoice
        run={async (name, checkout) => {
          const from = asked?.kind === 'new' && asked.from && !asked.from.current ? asked.from.sha : 'HEAD';
          try {
            const done = await activity.run(
              {
                label: checkout ? TEXT.progress.createCheckout(printable(name)) : TEXT.progress.create(printable(name)),
                method: 'git.createBranch',
                writesTree: checkout,
              },
              () => backend.call('git.createBranch', { project: project.id, name, from, checkout }),
            );
            onNote({
              said: {
                text: done.checkedOut
                  ? [T.createdFrom(printable(done.branch)), done.files > 0 ? T.filesChanged(done.files) : null]
                      .filter(Boolean)
                      .join(' ')
                  : T.created(printable(done.branch)),
              },
              tone: 'success',
              kind: 'branch-created',
            });
          } finally {
            workspace.refresh();
          }
        }}
      />
      <BranchNameDialog
        open={asked?.kind === 'rename'}
        onOpenChange={next => !next && setAsked(null)}
        title={T.renameTitle(askedName)}
        initial={asked?.kind === 'rename' ? asked.branch.name : ''}
        action={T.renameRun}
        refs={refs}
        except={asked?.kind === 'rename' ? asked.branch.name : undefined}
        run={async name => {
          if (asked?.kind !== 'rename') return;
          try {
            const from = asked.branch.name;
            const done = await activity.run(
              { label: TEXT.progress.rename(printable(from), printable(name)), method: 'git.renameBranch' },
              () => backend.call('git.renameBranch', { project: project.id, from, to: name }),
            );
            onNote({
              said: { text: T.renamed(printable(asked.branch.name), printable(done.branch)) },
              tone: 'success',
              kind: 'branch-renamed',
            });
          } finally {
            workspace.refresh();
          }
        }}
      />
      <BranchNameDialog
        open={asked?.kind === 'checkout-as'}
        onOpenChange={next => !next && setAsked(null)}
        title={T.checkoutAsTitle(askedName)}
        initial={asked?.kind === 'checkout-as' ? localNameOf(asked.branch.name) : ''}
        action={T.checkoutRun}
        refs={refs}
        run={async name => {
          if (asked?.kind !== 'checkout-as') return;
          try {
            const branch = asked.branch.name;
            try {
              const done = await activity.run(
                { label: TEXT.branches.switching(printable(name)), method: 'git.checkout', writesTree: true },
                () => backend.call('git.checkout', { project: project.id, branch, remote: true, name }),
              );
              onNote({ said: { text: checkedOutText(done) }, tone: 'success', kind: 'branch-checked-out' });
            } catch (error) {
              // The changes on disk in the way: the dialog gives way to the question (D78).
              if (!inTheWay(error, asked.branch, name)) throw error;
              setAsked(null);
            }
          } finally {
            workspace.refresh();
          }
        }}
      />
      <OverwriteDialog
        asked={
          overwrite && {
            branch:
              overwrite.name ?? (overwrite.branch.remote ? localNameOf(overwrite.branch.name) : overwrite.branch.name),
            paths: overwrite.paths,
            outside: overwrite.outside,
          }
        }
        onSmart={() => overwrite && void switchWith(overwrite, 'smart')}
        onForce={() => overwrite && void switchWith(overwrite, 'force')}
        onCancel={() => setOverwrite(null)}
      />
      <DeleteBranchDialog
        asked={deleting && { branch: deleting.branch.name, commits: deleting.commits, current: current ?? '' }}
        onCancel={() => setDeleting(null)}
        onDelete={() => deleting && void remove(deleting.branch, true)}
      />
    </>
  );
};
