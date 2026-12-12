/**
 * The Commits view of the bottom panel (D71, roadmap 3B): the project's git history, read only — in a project «view»
 * too. On the left the log, newest first: with a companion that offers the commit graph (`git.graph.*`), a table of
 * the whole history with its graph, scrolled through in windows (./graph/GraphTable.tsx); otherwise a list a page at a
 * time («Show more»). Either of the whole project, the open file, or a path the Files tree asked for; found by a part
 * of the message and of the author's name. On the right what was chosen:
 *
 * - **a commit** — its whole message, who and when (with the graph, which branches hold it: ./graph/containing.ts), the
 *   files it changed against its parent with the lines' numbers; a merge's against all its parents at once or against
 *   each one (./MergeChanges.tsx); a file chosen shows its two sides in the editor;
 * - **two revisions compared** — a commit and now («Show changes since this commit»), two commits (⌘-click or Ctrl-click
 *   the second, or «Compare with …» in its menu), or the branch and where it left the main branch («Changes in
 *   <branch>»: what was done in this branch, with what is not committed yet);
 * - **two branches against each other** — in the graph, what only one has and what only the other has, as two lists
 *   («Compare branches…», a row's «Compare <branch> with <current>», or the branches menu's «Compare with Current»,
 *   D73; ./graph/BranchCompare.tsx); without the graph, the files between the two branches' commits;
 * - **a block's history** — the commits that changed the lines the editor's selection covers («History of these
 *   lines», D71 `vcs_block_history`), each opening its change of the file at those lines.
 *
 * Who made a commit is «you» for the person's own (D65); the sha, the full time and the author's name are in the
 * tooltip. A commit's right click, Shift+F10 or the menu key opens the page's menu (D65): Show changes, Show changes
 * since this commit, Compare with the chosen one, in the graph Go to parent / child commit, Copy commit hash. Only with a companion that lists the methods
 * (`git.log`, `git.show`, `git.changes`, `git.diff`, `git.refs`); otherwise one sentence and no call.
 */
import { BlockRevisionRow, ChangedFiles, CommitRefs, FileNotes, byLine, whoOf } from './commitParts';
import { errorLine } from './errors';
import { graphBehaviors } from './graph/behaviors';
import { BranchCompare } from './graph/BranchCompare';
import { useInBranches } from './graph/containing';
import { filterNoted } from './graph/filters';
import { GraphTable, refsOf } from './graph/GraphTable';
import { HighlightMenu } from './graph/HighlightMenu';
import { useRowHighlights } from './graph/highlights';
import { InBranchesLine } from './graph/InBranches';
import { OrderSwitch } from './graph/OrderSwitch';
import { useBranchCompare } from './graph/useBranchCompare';
import { useGraph } from './graph/useGraph';
import { MergeChanges } from './MergeChanges';
import { TEXT, formatTime, printable } from './text';
import { isCompanionError } from '@src/projects/types';
import { Button } from '@workspace/ui/button';
import { useContextMenu } from '@workspace/ui/context-menu';
import { Input } from '@workspace/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { GitCompareArrowsIcon, XIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ContainingSource } from './graph/containing';
import type { RowSource } from './graph/geometry';
import type { GraphRow } from './graph/types';
import type { FollowTo } from './graph/useFollow';
import type { TableSnapshot } from './graph/usePlainSnapshot';
import type { Workspace } from './useWorkspace';
import type { Clipboard } from '@src/compare/clipboard';
import type {
  BlockHistory,
  ChangedFile,
  CommitInfo,
  CommitShown,
  GitChanges,
  GitRefs,
  Method,
} from '@src/projects/types';
import type { ContextMenuEntry } from '@workspace/ui/context-menu';
import type { KeyboardEvent, MouseEvent, ReactElement } from 'react';

/** Commits on one page of the log: within every companion's `limits.maxLogPage`. */
export const LOG_PAGE = 50;
/** How long typing in a filter pauses before the log is asked again. */
export const FILTER_PAUSE_MS = 300;

/** The methods the view needs; without one of them it says so and asks nothing. */
export const LOG_METHODS: readonly Method[] = ['git.refs', 'git.log', 'git.show', 'git.changes', 'git.diff'];
/** What the table with the graph needs besides them: without one of them the view keeps its list. */
export const GRAPH_TABLE_METHODS: readonly Method[] = ['git.graph.open', 'git.graph.rows', 'git.graph.find'];

/** What another part asks the view to show. */
export type LogRequest =
  | { kind: 'commit'; sha: string }
  | { kind: 'branches'; branch: string; current: string; files: Comparison }
  | { kind: 'path'; path: string }
  | { kind: 'block'; path: string; start: number; end: number; text?: string };

/** A request, with a new `n` each time (the same one asked twice is shown twice). */
export type LogAsk = LogRequest & { n: number };

type Scope = { kind: 'project' } | { kind: 'file' } | { kind: 'path'; path: string };

/** → or ← asked from a commit's menu in the graph's table, with a new `n` each time. */
interface GraphWalk {
  to: FollowTo;
  row: number;
  n: number;
}

/** Two revisions compared: `to` a commit or `now`; without `from`, the first parent of `to`. */
export interface Comparison {
  from?: string;
  to: string;
  mergeBase?: boolean;
  title: string;
  /** What the editor's title names the old side. */
  oldName: string;
  newName: string;
}

type Detail =
  | { kind: 'commit'; sha: string }
  | ({ kind: 'compare' } & Comparison)
  | { kind: 'block'; path: string; start: number; end: number; text?: string }
  /**
   * Two branches against each other, by name ('' when not chosen yet). `defaults`: asked for before the branches were
   * known — the fields start as they would have, once they are.
   */
  | { kind: 'branches'; a: string; b: string; defaults?: true; fallback?: Comparison };

export interface CommitsPanelProps {
  workspace: Workspace;
  ask?: LogAsk | null;
  /** The commits' «Copy commit hash» (seam `Clipboard`); absent: not offered. */
  clipboard?: Clipboard;
}

interface Log {
  commits: CommitInfo[];
  next: string | null;
  /** What it was asked for: a page of another question is dropped. */
  key: string;
}

const sameCommits = (a: readonly CommitInfo[], b: readonly CommitInfo[]): CommitInfo[] => {
  const seen = new Set(a.map(c => c.sha));
  return [...a, ...b.filter(c => !seen.has(c.sha))];
};

/** A row of the graph as the right side names a commit; its parents those of the rows the store holds. */
const commitOfRow = (row: GraphRow, store: RowSource | null): CommitInfo => ({
  sha: row.sha,
  parents: row.parents.flatMap(edge => {
    const sha = store?.get(edge.row)?.sha;
    return sha === undefined ? [] : [sha];
  }),
  short: row.short,
  summary: row.summary,
  author: row.author,
  mine: row.mine,
  timeMs: row.timeMs,
  refs: refsOf(row),
});

export const CommitsPanel = ({ workspace, ask = null, clipboard }: CommitsPanelProps): ReactElement => {
  const { backend, project, path, generation } = workspace;
  const offered = LOG_METHODS.every(method => workspace.can(method));
  // The table with the graph, when the companion offers it; the list otherwise.
  const graphed = offered && GRAPH_TABLE_METHODS.every(method => workspace.can(method));
  // The scope, the filters and the commit chosen as the project was left (the page's memory, specs/project-switching.md):
  // the commit is found in the graph again, as after a change of filter.
  const [kept] = useState(() => workspace.memory?.get().log);
  const [scope, setScope] = useState<Scope>(kept?.scope ?? { kind: 'project' });
  const [typed, setTyped] = useState({ text: kept?.text ?? '', author: kept?.author ?? '' });
  const [filters, setFilters] = useState({ text: kept?.text ?? '', author: kept?.author ?? '' });
  const [log, setLog] = useState<Log | null>(null);
  const [refs, setRefs] = useState<GitRefs | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(kept?.selected ?? null);
  const [detail, setDetail] = useState<Detail | null>(kept?.selected ? { kind: 'commit', sha: kept.selected } : null);
  const keep = workspace.memory;
  useEffect(
    () => keep?.put({ log: { scope, text: filters.text, author: filters.author, selected } }),
    [keep, scope, filters, selected],
  );
  const [said, setSaid] = useState<string | null>(null);
  const headSha = workspace.status?.headSha ?? null;

  const scopePath = scope.kind === 'project' ? null : scope.kind === 'file' ? (path ?? null) : scope.path;
  const key = JSON.stringify([project.id, scopePath, filters.text, filters.author]);
  const keyRef = useRef(key);
  keyRef.current = key;

  // A refresh found the chosen commit gone from the history: said; its details stay on the right.
  const [selectedGone, setSelectedGone] = useState(false);
  const graph = useGraph({
    backend,
    project: project.id,
    query: { text: filters.text, author: filters.author, path: scopePath },
    generation,
    enabled: graphed && !(scope.kind === 'file' && !path),
    limits: backend.capabilities().graphLimits,
    gitVersion: workspace.gitVersion,
    head: headSha,
    selected,
    onSelectedGone: () => {
      setSelected(null);
      setSelectedGone(true);
    },
    // Not among the commits a filter shows: let go quietly; its details stay on the right.
    onSelectedHidden: () => setSelected(null),
  });
  const store = graph.state.kind === 'open' ? graph.state.store : null;
  const highlights = useRowHighlights(graphBehaviors.highlighters, graphBehaviors.highlightMemory);
  // The table's snapshot: the snapshot without a filter, shared by the two features below, is worked out from it.
  const table: TableSnapshot | undefined =
    graph.state.kind === 'open'
      ? { backend, project: project.id, open: graph.state.open, store: graph.state.store, query: graph.state.query }
      : undefined;
  // Which branches hold the commit shown: asked from the table's snapshot (./graph/containing.ts).
  const branchesFrom: ContainingSource | undefined =
    table && workspace.can('git.graph.containing') ? { ...table, place: graph.place } : undefined;
  // A commit asked for from elsewhere, to find in the graph; the row found, to put in the middle of the table.
  const [seek, setSeek] = useState<{ sha: string; n: number } | null>(() =>
    kept?.selected && graphed ? { sha: kept.selected, n: -0.5 } : null,
  );
  const [reveal, setReveal] = useState<{ row: number; n: number } | null>(null);
  const [notInGraph, setNotInGraph] = useState(false);
  // Two branches against each other (./graph/BranchCompare.tsx), on the snapshot without a filter.
  const branchCompare = useBranchCompare({
    table,
    graph,
    limits: backend.capabilities().graphLimits,
    enabled: graphed && workspace.can('git.graph.compare'),
    wanted: detail?.kind === 'branches',
    onError: error => setFailed(errorLine(error, 'read', project.id)),
  });

  const comparesBranches = graphed && workspace.can('git.graph.compare');
  // Another part asks (the blame's commit, the tree's «Show commits», the editor's block of lines).
  const askedN = useRef(0);
  useEffect(() => {
    if (!ask || ask.n === askedN.current) return;
    askedN.current = ask.n;
    if (ask.kind === 'commit') {
      setSelected(ask.sha);
      setDetail({ kind: 'commit', sha: ask.sha });
      setNotInGraph(false);
      setSelectedGone(false);
      if (graphed) setSeek({ sha: ask.sha, n: ask.n });
    } else if (ask.kind === 'branches') {
      // The branches menu's «Compare with Current» (D73): the graph's two lists where the companion compares branches,
      // else the files between the two branches' commits.
      if (graphed && comparesBranches)
        setDetail({ kind: 'branches', a: ask.branch, b: ask.current, fallback: ask.files });
      else setDetail({ kind: 'compare', ...ask.files });
    } else if (ask.kind === 'path') setScope({ kind: 'path', path: ask.path });
    else
      setDetail({
        kind: 'block',
        path: ask.path,
        start: ask.start,
        end: ask.end,
        ...(ask.text !== undefined && { text: ask.text }),
      });
  }, [ask, graphed, comparesBranches]);

  // The asked commit's row in the snapshot shown (again in a new one, when the old went stale on the way): in the
  // middle of the table; not in the graph, said — its commit is shown all the same.
  const { find } = graph;
  const open = graph.state.kind === 'open';
  // A row put in the middle belongs to its snapshot: a new table starts at its top.
  const snapshot = graph.state.kind === 'open' ? graph.state.open.snapshot : null;
  useEffect(() => setReveal(null), [snapshot]);
  useEffect(() => {
    if (!seek || !open) return;
    let live = true;
    find(seek.sha).then(
      row => {
        if (!live) return;
        setSeek(null);
        if (row === null) setNotInGraph(true);
        else setReveal({ row, n: seek.n });
      },
      (error: unknown) => {
        if (!live || isCompanionError(error, 'stale-snapshot')) return;
        setSeek(null);
        setFailed(errorLine(error, 'read', project.id));
      },
    );
    return () => {
      live = false;
    };
  }, [seek, open, find, project.id]);

  // A filter is asked for once the typing pauses; Enter asks at once.
  useEffect(() => {
    if (typed.text === filters.text && typed.author === filters.author) return;
    const timer = setTimeout(() => setFilters(typed), FILTER_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [typed, filters]);

  const page = useCallback(
    (cursor: string | null) =>
      backend.call('git.log', {
        project: project.id,
        limit: LOG_PAGE,
        ...(scopePath !== null && { path: scopePath }),
        ...(filters.text && { text: filters.text }),
        ...(filters.author && { author: filters.author }),
        ...(cursor !== null && { cursor }),
      }),
    [backend, project.id, scopePath, filters],
  );

  // The first page, again when HEAD moves (a commit, a pull — here or in the terminal) or the connection comes back.
  useEffect(() => {
    if (!offered || graphed) return;
    if (scope.kind === 'file' && !path) {
      setLog({ commits: [], next: null, key });
      return;
    }
    let live = true;
    setFailed(null);
    page(null).then(
      answer => live && setLog({ commits: answer.commits, next: answer.next ?? null, key }),
      (error: unknown) => live && setFailed(errorLine(error, 'read', project.id)),
    );
    return () => {
      live = false;
    };
  }, [offered, graphed, page, key, headSha, generation, scope.kind, path, project.id]);

  useEffect(() => {
    if (!offered) return;
    let live = true;
    backend.call('git.refs', { project: project.id }).then(
      answer => live && setRefs(answer),
      () => live && setRefs(null),
    );
    return () => {
      live = false;
    };
  }, [offered, backend, project.id, headSha, generation]);

  const more = async (): Promise<void> => {
    if (!log?.next) return;
    const asked = key;
    try {
      const answer = await page(log.next);
      if (keyRef.current !== asked) return;
      setLog(l =>
        l && l.key === asked ? { ...l, commits: sameCommits(l.commits, answer.commits), next: answer.next ?? null } : l,
      );
    } catch (error) {
      setFailed(errorLine(error, 'read', project.id));
    }
  };

  const commits = useMemo(() => (log?.key === key ? log.commits : []), [log, key]);
  const current = refs?.head.branch ?? null;

  const copy = async (sha: string, short: string): Promise<void> => {
    try {
      await clipboard!.write(sha);
      setSaid(TEXT.log.copied(short));
    } catch (error) {
      setSaid(TEXT.log.notCopied(error instanceof Error ? error.message : String(error)));
    }
  };

  /** Where a commit stands, newest 0: its row in the graph, its place in the list. */
  const rank = (sha: string): number => (store ? (store.rowOf(sha) ?? -1) : commits.findIndex(c => c.sha === sha));
  /** Two commits compared, the older (lower in the table or the list) on the left. */
  const compareTwo = (a: CommitInfo, b: CommitInfo): void => {
    const [older, newer] = rank(a.sha) > rank(b.sha) ? [a, b] : [b, a];
    setDetail({
      kind: 'compare',
      from: older.sha,
      to: newer.sha,
      title: TEXT.log.changesBetween(older.short, newer.short),
      oldName: older.short,
      newName: newer.short,
    });
  };
  const since = (commit: CommitInfo): void =>
    setDetail({
      kind: 'compare',
      from: commit.sha,
      to: 'now',
      title: TEXT.log.changesSince(commit.short),
      oldName: commit.short,
      newName: TEXT.now,
    });
  const show = (commit: CommitInfo): void => {
    setSelected(commit.sha);
    setDetail({ kind: 'commit', sha: commit.sha });
    setNotInGraph(false);
    setSelectedGone(false);
  };
  // A commit of the branches' lists: chosen in the table and put in its middle (found first when the table is filtered).
  const picked = useRef(0);
  const pick = (sha: string, row: number): void => {
    setSelected(sha);
    setNotInGraph(false);
    setSelectedGone(false);
    // Below zero: never the `n` of an ask from elsewhere.
    const n = -++picked.current;
    if (branchCompare.plain.kind === 'open' && branchCompare.plain.table) setReveal({ row, n });
    else setSeek({ sha, n });
  };
  /** A commit the table or the list holds. */
  const commitOf = useCallback(
    (sha: string): CommitInfo | undefined => {
      if (!store) return commits.find(c => c.sha === sha);
      const row = store.rowOf(sha);
      const found = row === undefined ? undefined : store.get(row);
      return found && commitOfRow(found, store);
    },
    [commits, store],
  );
  const chosen = (selected !== null && commitOf(selected)) || null;
  // «Go to parent commit» / «Go to child commit» of the menu: what → and ← do, from the menu's row.
  const [walk, setWalk] = useState<GraphWalk | null>(null);
  const walkItems = (sha: string): ContextMenuEntry[] => {
    const row = store?.rowOf(sha);
    const found = row === undefined ? undefined : store?.get(row);
    if (!found) return [];
    const go = (to: GraphWalk['to']) => () => setWalk(w => ({ to, row: found.row, n: (w?.n ?? 0) + 1 }));
    return [
      'separator',
      { id: 'go-to-parent', label: TEXT.log.goToParent, disabled: found.parents.length === 0, onSelect: go('parent') },
      { id: 'go-to-child', label: TEXT.log.goToChild, disabled: found.children === 0, onSelect: go('child') },
    ];
  };
  // «Compare {branch} with {current}» for the row's branches.
  const branchItems = (sha: string): ContextMenuEntry[] => {
    const row = store?.rowOf(sha);
    const found = row === undefined ? undefined : store?.get(row);
    return found ? branchCompare.menuItems(found.refs, (a, b) => setDetail({ kind: 'branches', a, b })) : [];
  };

  const menu = useContextMenu((target): ContextMenuEntry[] | null => {
    // A row's own, or — from the table itself (its keys) — the chosen row's.
    const sha = target.closest<HTMLElement>('[data-sha]')?.dataset.sha ?? (store ? selected : null);
    const commit = sha ? commitOf(sha) : undefined;
    if (!commit) return null;
    return [
      { id: 'show-changes', label: TEXT.log.showChanges, onSelect: () => show(commit) },
      { id: 'show-changes-since', label: TEXT.log.showChangesSince, onSelect: () => since(commit) },
      ...(chosen && chosen.sha !== commit.sha
        ? [
            {
              id: 'compare-with',
              label: TEXT.log.compareWith(chosen.short),
              onSelect: () => compareTwo(chosen, commit),
            },
          ]
        : []),
      ...branchItems(commit.sha),
      ...walkItems(commit.sha),
      ...(clipboard
        ? [
            'separator' as const,
            { id: 'copy-hash', label: TEXT.log.copyHash, onSelect: () => void copy(commit.sha, commit.short) },
          ]
        : []),
    ];
  }, TEXT.log.commitActions);

  const onRowClick =
    (commit: CommitInfo) =>
    (event: MouseEvent): void => {
      if ((event.metaKey || event.ctrlKey) && chosen && chosen.sha !== commit.sha) compareTwo(chosen, commit);
      else show(commit);
    };
  // The arrows move between the commits, as a list's do; the commit under the keyboard is shown.
  const onListKey = (event: KeyboardEvent<HTMLUListElement>): void => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const at = commits.findIndex(c => c.sha === selected);
    const next = commits[Math.max(0, Math.min(commits.length - 1, at + (event.key === 'ArrowDown' ? 1 : -1)))];
    if (!next) return;
    event.preventDefault();
    show(next);
    event.currentTarget.querySelector<HTMLElement>(`[data-sha="${next.sha}"] button`)?.focus();
  };

  // The menu's keys (Shift+F10, the menu key) and the arrows, on the list that holds the commits' buttons.
  const listArea = {
    onContextMenu: menu.area.onContextMenu,
    onKeyDown: (event: KeyboardEvent<HTMLUListElement>) => {
      onListKey(event);
      menu.area.onKeyDown(event);
    },
  };

  if (!offered)
    return (
      <section className="kit-projects-log" aria-label={TEXT.log.title}>
        <p className="kit-projects-tree-note" data-log="not-offered">
          {TEXT.log.notOffered}
        </p>
      </section>
    );

  const branch = refs?.head.branch ?? null;
  const mainSha = refs?.main ? (refs.branches.find(b => b.name === refs.main)?.sha ?? null) : null;
  const branchChanges =
    refs?.repository && branch && refs.main && mainSha && branch !== refs.main
      ? {
          kind: 'compare' as const,
          from: mainSha,
          to: 'now',
          mergeBase: true,
          title: TEXT.log.changesInBranch(printable(branch), printable(refs.main)),
          oldName: TEXT.log.branchBase(printable(refs.main), printable(branch)),
          newName: TEXT.now,
        }
      : null;
  const filtered = !!(filters.text || filters.author);

  return (
    <section className="kit-projects-log" aria-label={TEXT.log.title}>
      <div className="kit-projects-log-bar">
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={scope.kind}
          aria-label={TEXT.log.scopeLabel}
          onValueChange={value => {
            if (value === 'project' || value === 'file') setScope({ kind: value });
          }}>
          <ToggleGroupItem value="project">{TEXT.log.scopeProject}</ToggleGroupItem>
          <ToggleGroupItem value="file">{TEXT.log.scopeFile}</ToggleGroupItem>
          {scope.kind === 'path' && (
            <ToggleGroupItem value="path" data-log-path={scope.path}>
              {printable(scope.path)}
            </ToggleGroupItem>
          )}
        </ToggleGroup>
        {graphed && <OrderSwitch order={graph.order} busy={graph.ordering} onOrder={graph.setOrder} />}
        <form
          className="kit-projects-log-filters"
          aria-busy={graphed && graph.filtering}
          onSubmit={event => {
            event.preventDefault();
            setFilters(typed);
          }}>
          <Input
            type="search"
            aria-label={TEXT.log.filterText}
            placeholder={TEXT.log.filterText}
            aria-invalid={(graphed && graph.fieldError?.field === 'text') || undefined}
            value={typed.text}
            onChange={event => setTyped(t => ({ ...t, text: event.target.value }))}
          />
          <Input
            type="search"
            aria-label={TEXT.log.filterAuthor}
            placeholder={TEXT.log.filterAuthor}
            aria-invalid={(graphed && graph.fieldError?.field === 'author') || undefined}
            value={typed.author}
            onChange={event => setTyped(t => ({ ...t, author: event.target.value }))}
          />
          {/* Enter in a field asks at once. */}
          <button type="submit" hidden />
        </form>
        {(filtered || typed.text || typed.author) && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setTyped({ text: '', author: '' });
              setFilters({ text: '', author: '' });
            }}>
            <XIcon aria-hidden="true" />
            {TEXT.log.clearFilters}
          </Button>
        )}
        {branchChanges && (
          <Button
            size="sm"
            variant="outline"
            data-branch-changes=""
            title={TEXT.log.branchChangesTitle(printable(branch!), printable(refs!.main!))}
            onClick={() => setDetail(branchChanges)}>
            {TEXT.log.branchChanges(printable(branch!))}
          </Button>
        )}
        {graphed && <HighlightMenu highlights={highlights} />}
        {branchCompare.offered && (
          // An icon, its words the name and the tooltip: the bar stays one line where the table needs its rows.
          <Button
            size="icon-sm"
            variant="outline"
            aria-label={TEXT.log.compareBranches}
            title={TEXT.log.compareBranches}
            data-compare-branches=""
            onClick={() =>
              setDetail(
                branchCompare.plain.kind === 'open'
                  ? { kind: 'branches', ...branchCompare.pair(refs?.main ?? null) }
                  : { kind: 'branches', a: '', b: '', defaults: true },
              )
            }>
            <GitCompareArrowsIcon aria-hidden="true" />
          </Button>
        )}
        {said && (
          <span className="kit-projects-note" role="status" data-log-said="">
            {said}
          </span>
        )}
      </div>
      {graphed && graph.fieldError && (
        <p className="kit-projects-note" data-tone="error" role="alert" data-log-field={graph.fieldError.field}>
          {graph.fieldError.line}
        </p>
      )}
      {(failed ?? (graphed ? graph.failed : null)) && (
        <p className="kit-projects-note" data-tone="error" role="alert">
          {failed ?? graph.failed}
        </p>
      )}
      {graphed && graph.stale && (
        <p className="kit-projects-note kit-projects-log-graph-stale" data-tone="error" role="alert" data-log="stale">
          {TEXT.log.graphStale}
          <Button size="sm" variant="outline" onClick={graph.reload}>
            {TEXT.log.graphReload}
          </Button>
        </p>
      )}
      <div className="kit-projects-log-body">
        <div className="kit-projects-log-list">
          {graphed ? (
            scope.kind === 'file' && !path ? (
              <p className="kit-projects-tree-note">{TEXT.log.scopeNoFile}</p>
            ) : graph.state.kind === 'not-repository' ? (
              <p className="kit-projects-tree-note" data-log="not-repository">
                {TEXT.log.notRepository}
              </p>
            ) : graph.state.kind === 'loading' ? (
              <p className="kit-projects-tree-note">{TEXT.log.loading}</p>
            ) : graph.state.open.rows === 0 ? (
              <p className="kit-projects-tree-note" data-log="empty">
                {filtered ? TEXT.log.noMatches : TEXT.log.noCommits}
              </p>
            ) : (
              <>
                {graph.state.open.truncated && (
                  <p className="kit-projects-note" data-log="truncated">
                    {TEXT.log.graphTruncated(graph.state.open.rows)}
                  </p>
                )}
                {graph.state.open.shallow && (
                  <p className="kit-projects-note" data-log="shallow">
                    {TEXT.log.graphShallow}
                  </p>
                )}
                {filterNoted(graph.state.open.filtered, { ...filters, path: scopePath }) && (
                  <p className="kit-projects-note" data-log="filtered">
                    {TEXT.log.graphFiltered}
                  </p>
                )}
                {notInGraph && (
                  <p className="kit-projects-note" data-log="not-in-graph">
                    {TEXT.log.graphNotFound}
                  </p>
                )}
                {selectedGone && (
                  <p className="kit-projects-note" data-log="selected-gone">
                    {TEXT.log.graphSelectedGone}
                  </p>
                )}
                <GraphTable
                  store={graph.state.store}
                  geometry={graph.geometry}
                  selected={selected}
                  labels={graphBehaviors.labels}
                  upstream={workspace.state?.upstream ?? null}
                  reveal={reveal}
                  place={graph.place}
                  menu={menu.area}
                  longEdgeRows={graph.longEdgeRows}
                  highlight={graph.highlight}
                  walk={walk}
                  styleOf={highlights.styleOf}
                  onSay={setSaid}
                  onChoose={(row, compare) => {
                    const commit = commitOfRow(row, store);
                    if (compare && chosen && chosen.sha !== commit.sha) compareTwo(chosen, commit);
                    else show(commit);
                  }}
                  onShow={row => {
                    if (selected === row.sha && detail?.kind === 'commit' && detail.sha === row.sha) return;
                    show(commitOfRow(row, store));
                  }}
                />
              </>
            )
          ) : refs && !refs.repository ? (
            <p className="kit-projects-tree-note" data-log="not-repository">
              {TEXT.log.notRepository}
            </p>
          ) : scope.kind === 'file' && !path ? (
            <p className="kit-projects-tree-note">{TEXT.log.scopeNoFile}</p>
          ) : log?.key !== key ? (
            <p className="kit-projects-tree-note">{TEXT.log.loading}</p>
          ) : commits.length === 0 ? (
            <p className="kit-projects-tree-note" data-log="empty">
              {filtered ? TEXT.log.noMatches : TEXT.log.noCommits}
            </p>
          ) : (
            <ul className="kit-projects-log-commits" aria-label={TEXT.log.listLabel} {...listArea}>
              {commits.map(commit => (
                <li
                  key={commit.sha}
                  className="kit-projects-log-commit"
                  data-sha={commit.sha}
                  data-selected={commit.sha === selected ? '' : undefined}
                  data-mine={commit.mine ? '' : undefined}>
                  <button
                    type="button"
                    className="kit-projects-log-commit-main"
                    aria-current={commit.sha === selected ? 'true' : undefined}
                    title={`${TEXT.log.shaTitle(commit.short)} · ${printable(commit.author)} · ${formatTime(commit.timeMs)}`}
                    onClick={onRowClick(commit)}>
                    <span className="kit-projects-log-summary">{printable(commit.summary)}</span>
                    <CommitRefs refs={commit.refs} current={current} />
                    <span className="kit-projects-log-meta">{byLine(commit)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {!graphed && log?.key === key && log.next && (
            <Button size="sm" variant="ghost" className="kit-projects-history-more" onClick={() => void more()}>
              {TEXT.log.showMore}
            </Button>
          )}
          {menu.menu}
        </div>
        <div className="kit-projects-log-detail">
          {detail?.kind === 'commit' ? (
            <CommitDetail
              key={detail.sha}
              workspace={workspace}
              sha={detail.sha}
              current={current}
              commitOf={commitOf}
              branches={branchesFrom}
              onSince={since}
              {...(clipboard && { onCopy: (sha: string, short: string) => void copy(sha, short) })}
            />
          ) : detail?.kind === 'compare' ? (
            <ComparisonDetail key={JSON.stringify(detail)} workspace={workspace} comparison={detail} />
          ) : detail?.kind === 'branches' && branchCompare.plain.kind === 'hidden' && detail.fallback ? (
            <ComparisonDetail
              key={JSON.stringify(detail.fallback)}
              workspace={workspace}
              comparison={detail.fallback}
            />
          ) : detail?.kind === 'branches' && branchCompare.plain.kind !== 'hidden' ? (
            branchCompare.plain.kind === 'open' ? (
              <BranchCompare
                backend={backend}
                project={project.id}
                plain={branchCompare.plain}
                a={detail.defaults ? branchCompare.pair(refs?.main ?? null).a : detail.a}
                b={detail.defaults ? branchCompare.pair(refs?.main ?? null).b : detail.b}
                selected={selected}
                window={branchCompare.window}
                onPair={(a, b) => setDetail({ kind: 'branches', a, b })}
                onPick={pick}
                onShow={(sha, row) => {
                  pick(sha, row);
                  setDetail({ kind: 'commit', sha });
                }}
                onShowFiles={files => setDetail({ kind: 'compare', mergeBase: true, ...files })}
                onStale={branchCompare.reopen}
              />
            ) : (
              <p className="kit-projects-tree-note">{TEXT.log.loading}</p>
            )
          ) : detail?.kind === 'block' ? (
            <BlockDetail
              key={JSON.stringify(detail)}
              workspace={workspace}
              block={detail}
              onShowCommit={sha => {
                setSelected(sha);
                setDetail({ kind: 'commit', sha });
              }}
              {...(clipboard && { onCopy: (sha: string, short: string) => void copy(sha, short) })}
            />
          ) : (
            <p className="kit-projects-tree-note">
              {TEXT.log.pick} {(store ? store.total : commits.length) > 1 && TEXT.log.compareHint}
            </p>
          )}
        </div>
      </div>
    </section>
  );
};

/** Opens a changed file's two sides in the editor. */
const openFile = (workspace: Workspace, file: ChangedFile, comparison: Comparison): void =>
  workspace.open(file.path, {
    kind: 'revs',
    to: comparison.to,
    ...(comparison.from !== undefined && { from: comparison.from }),
    ...(comparison.mergeBase && { mergeBase: true }),
    ...(file.renamedFrom && { oldPath: file.renamedFrom }),
    title: TEXT.comparing(comparison.oldName, comparison.newName),
  });

const CommitDetail = ({
  workspace,
  sha,
  current,
  commitOf,
  branches,
  onSince,
  onCopy,
}: {
  workspace: Workspace;
  sha: string;
  current: string | null;
  /** A commit the log lists: a merge's parents are named by it. */
  commitOf(sha: string): CommitInfo | undefined;
  /** The graph's snapshot «which branches hold it» is asked from; absent: not said. */
  branches?: ContainingSource | undefined;
  onSince(commit: CommitInfo): void;
  onCopy?: (sha: string, short: string) => void;
}): ReactElement => {
  const { backend, project } = workspace;
  const inBranches = useInBranches(branches, sha);
  const [shown, setShown] = useState<CommitShown | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    backend.call('git.show', { project: project.id, sha }).then(
      answer => live && setShown(answer),
      (error: unknown) => live && setFailed(errorLine(error, 'read', project.id)),
    );
    return () => {
      live = false;
    };
  }, [backend, project.id, sha]);
  if (failed)
    return (
      <p className="kit-projects-note" data-tone="error" role="alert">
        {failed}
      </p>
    );
  if (!shown) return <p className="kit-projects-tree-note">{TEXT.log.loading}</p>;
  const body = shown.message.split('\n').slice(1).join('\n').trim();
  const comparison: Comparison = {
    to: shown.sha,
    title: shown.summary,
    oldName: TEXT.log.before(shown.short),
    newName: shown.short,
  };
  const active = workspace.view.kind === 'revs' && workspace.view.to === shown.sha ? workspace.path : undefined;
  return (
    <div className="kit-projects-log-shown" data-commit={shown.sha}>
      <h3 className="kit-projects-log-title">{printable(shown.summary)}</h3>
      <p className="kit-projects-log-meta">
        <span title={printable(shown.author)}>{whoOf(shown)}</span> · {formatTime(shown.timeMs)} ·{' '}
        <span className="kit-projects-log-sha" title={shown.sha}>
          {shown.short}
        </span>
        <CommitRefs refs={shown.refs} current={current} />
      </p>
      <InBranchesLine state={inBranches} />
      {body && <pre className="kit-projects-log-message">{printable(body)}</pre>}
      <div className="kit-projects-log-actions">
        <Button size="sm" variant="ghost" onClick={() => onSince(shown)}>
          {TEXT.log.showChangesSince}
        </Button>
        {onCopy && (
          <Button size="sm" variant="ghost" onClick={() => onCopy(shown.sha, shown.short)}>
            {TEXT.log.copyHash}
          </Button>
        )}
      </div>
      {shown.parents.length === 0 && <p className="kit-projects-note">{TEXT.log.firstCommit}</p>}
      {shown.parents.length > 1 ? (
        <MergeChanges
          backend={workspace.backend}
          project={workspace.project.id}
          shown={shown}
          commitOf={commitOf}
          active={active}
          onOpen={(file, n) =>
            openFile(workspace, file, {
              ...comparison,
              from: shown.parents[n - 1]!,
              oldName: TEXT.log.parentOf(n, shown.short),
            })
          }
          onOpenCurrent={target => workspace.open(target)}
        />
      ) : (
        <>
          <p className="kit-projects-log-count">
            {shown.files.length ? TEXT.log.files(shown.files.length) : TEXT.log.noFiles}
          </p>
          <ChangedFiles
            files={shown.files}
            active={active}
            onOpen={file => openFile(workspace, file, comparison)}
            onOpenCurrent={target => workspace.open(target)}
          />
          <FileNotes outside={shown.outside} truncated={shown.truncated ? shown.files.length : null} />
        </>
      )}
    </div>
  );
};

const ComparisonDetail = ({
  workspace,
  comparison,
}: {
  workspace: Workspace;
  comparison: Comparison;
}): ReactElement => {
  const { backend, project } = workspace;
  const [changes, setChanges] = useState<GitChanges | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    backend
      .call('git.changes', {
        project: project.id,
        to: comparison.to,
        ...(comparison.from !== undefined && { from: comparison.from }),
        ...(comparison.mergeBase && { mergeBase: true }),
      })
      .then(
        answer => live && setChanges(answer),
        (error: unknown) => live && setFailed(errorLine(error, 'read', project.id)),
      );
    return () => {
      live = false;
    };
  }, [backend, project.id, comparison.from, comparison.to, comparison.mergeBase]);
  // The files' sides from the old side the companion settled on (the merge base, for a branch).
  const settled: Comparison | null = changes
    ? { ...comparison, ...(changes.from != null && { from: changes.from }), mergeBase: false }
    : null;
  return (
    <div className="kit-projects-log-shown" data-compare={`${comparison.from ?? ''}..${comparison.to}`}>
      <h3 className="kit-projects-log-title">{comparison.title}</h3>
      {comparison.to === 'now' && <p className="kit-projects-note">{TEXT.log.nowNote}</p>}
      {failed ? (
        <p className="kit-projects-note" data-tone="error" role="alert">
          {failed}
        </p>
      ) : !changes || !settled ? (
        <p className="kit-projects-tree-note">{TEXT.log.loading}</p>
      ) : (
        <>
          <p className="kit-projects-log-count">
            {changes.files.length ? TEXT.log.files(changes.files.length) : TEXT.log.noFiles}
          </p>
          <ChangedFiles
            files={changes.files}
            active={workspace.view.kind === 'revs' && workspace.view.to === changes.to ? workspace.path : undefined}
            onOpen={file => openFile(workspace, file, settled)}
            onOpenCurrent={target => workspace.open(target)}
          />
          <FileNotes outside={changes.outside} truncated={changes.truncated ? changes.files.length : null} />
        </>
      )}
    </div>
  );
};

const BlockDetail = ({
  workspace,
  block,
  onShowCommit,
  onCopy,
}: {
  workspace: Workspace;
  block: { path: string; start: number; end: number; text?: string };
  onShowCommit(sha: string): void;
  onCopy?: (sha: string, short: string) => void;
}): ReactElement => {
  const { backend, project } = workspace;
  const [history, setHistory] = useState<BlockHistory | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const offered = workspace.can('git.blockHistory');
  useEffect(() => {
    if (!offered) return;
    const abort = new AbortController();
    backend
      .call(
        'git.blockHistory',
        {
          project: project.id,
          path: block.path,
          start: block.start,
          end: block.end,
          ...(block.text !== undefined && { text: block.text }),
        },
        { signal: abort.signal },
      )
      .then(
        answer => !abort.signal.aborted && setHistory(answer),
        (error: unknown) => !abort.signal.aborted && setFailed(errorLine(error, 'read', project.id)),
      );
    // A block asked for anew (or the view left) cancels the one before: the server's work stops.
    return () => abort.abort();
  }, [offered, backend, project.id, block.path, block.start, block.end, block.text]);
  return (
    <div className="kit-projects-log-shown" data-block={`${block.path}:${block.start}-${block.end}`}>
      <h3 className="kit-projects-log-title">{TEXT.log.blockTitle(block.start, block.end, printable(block.path))}</h3>
      {!offered ? (
        <p className="kit-projects-tree-note">{TEXT.notOffered}</p>
      ) : failed ? (
        <p className="kit-projects-note" data-tone="error" role="alert">
          {failed}
        </p>
      ) : !history ? (
        <p className="kit-projects-tree-note">{TEXT.log.loading}</p>
      ) : history.headLines === null && history.revisions.length === 0 ? (
        <p className="kit-projects-tree-note">{TEXT.log.blockNotCommitted}</p>
      ) : history.revisions.length === 0 ? (
        <p className="kit-projects-tree-note">{TEXT.log.blockEmpty}</p>
      ) : (
        <>
          <ul className="kit-projects-log-commits">
            {history.revisions.map(revision => (
              <BlockRevisionRow
                key={revision.sha}
                revision={revision}
                onOpen={() =>
                  revision.path != null &&
                  workspace.open(
                    revision.path,
                    {
                      kind: 'revs',
                      to: revision.sha,
                      title: TEXT.comparing(TEXT.log.before(revision.short), revision.short),
                    },
                    { line: revision.afterLine },
                  )
                }
                onShowCommit={() => onShowCommit(revision.sha)}
                {...(onCopy && { onCopy: () => onCopy(revision.sha, revision.short) })}
              />
            ))}
          </ul>
          {history.truncated && (
            <p className="kit-projects-note">{TEXT.log.blockTruncated(history.revisions.length)}</p>
          )}
        </>
      )}
    </div>
  );
};
