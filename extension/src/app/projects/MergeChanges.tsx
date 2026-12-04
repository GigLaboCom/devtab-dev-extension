/**
 * A merge's files in its details (D71): a switch between the files changed against all its parents at once (the
 * default, as `git log -c`: where the merge settled something itself) and its changes against each parent, up to
 * MAX_MERGE_PARENTS_SHOWN of them. The first parent's list is the one `git.show` gave; another parent's is
 * `git.changes {from: <parent>, to: <merge>}`, asked the first time it is needed and kept while the commit is shown —
 * «against all» needs every one. A list that fails says so at its item; the others still work.
 */
import { ChangedFiles, FileNotes } from './commitParts';
import { errorLine } from './errors';
import { MAX_MERGE_PARENTS_SHOWN, againstAll } from './mergeFiles';
import { TEXT, printable } from './text';
import { isCompanionError } from '@src/projects/types';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { useEffect, useRef, useState } from 'react';
import type { ProjectBackend } from '@src/projects/backend';
import type { ChangedFile, CommitInfo, CommitShown } from '@src/projects/types';
import type { ReactElement } from 'react';

/** One parent's list: what the companion answered, or why not. Not there yet: still asked for. */
type ParentList =
  | { ok: true; files: ChangedFile[]; outside: number; truncated: boolean }
  | { ok: false; missing: boolean; line: string };

export interface MergeChangesProps {
  backend: ProjectBackend;
  project: string;
  /** The merge, as `git.show` answered (two parents or more). */
  shown: CommitShown;
  /** A commit the page already lists (its short sha and subject), for a parent's item. */
  commitOf(sha: string): Pick<CommitInfo, 'short' | 'summary'> | undefined;
  /** Which file the editor shows now, marked. */
  active?: string | undefined;
  /** A file chosen: its sides against parent `n` (from 1). */
  onOpen(file: ChangedFile, n: number): void;
  onOpenCurrent(path: string): void;
}

const ALL = 'all';

export const MergeChanges = ({
  backend,
  project,
  shown,
  commitOf,
  active,
  onOpen,
  onOpenCurrent,
}: MergeChangesProps): ReactElement => {
  const parents = shown.parents.slice(0, MAX_MERGE_PARENTS_SHOWN);
  /** `all`, or the parent's index (from 0). */
  const [view, setView] = useState<typeof ALL | number>(ALL);
  const [lists, setLists] = useState<ReadonlyMap<number, ParentList>>(
    () => new Map([[0, { ok: true, files: shown.files, outside: shown.outside, truncated: shown.truncated }]]),
  );
  // Each list is asked for once while the commit is shown (StrictMode's second run of the effect asks nothing new).
  const asked = useRef(new Set<number>([0]));

  useEffect(() => {
    const count = Math.min(shown.parents.length, MAX_MERGE_PARENTS_SHOWN);
    const wanted = view === ALL ? Array.from({ length: count }, (_, i) => i) : [view];
    for (const i of wanted) {
      if (asked.current.has(i)) continue;
      asked.current.add(i);
      const keep = (list: ParentList) => setLists(lists => new Map(lists).set(i, list));
      backend.call('git.changes', { project, from: shown.parents[i]!, to: shown.sha }).then(
        answer => keep({ ok: true, files: answer.files, outside: answer.outside, truncated: answer.truncated }),
        (error: unknown) =>
          keep({ ok: false, missing: isCompanionError(error, 'not-found'), line: errorLine(error, 'read', project) }),
      );
    }
  }, [view, backend, project, shown]);

  const shortOf = (sha: string) => commitOf(sha)?.short ?? sha.slice(0, 7);
  const failure = (line: string) => (
    <p className="kit-projects-note" data-tone="error" role="alert">
      {line}
    </p>
  );
  const loading = <p className="kit-projects-tree-note">{TEXT.log.loading}</p>;

  const body = (): ReactElement => {
    if (view !== ALL) {
      const list = lists.get(view);
      if (!list) return loading;
      if (!list.ok) return failure(list.line);
      return (
        <>
          <p className="kit-projects-log-count">
            {list.files.length ? TEXT.log.files(list.files.length) : TEXT.log.noFiles}
          </p>
          <ChangedFiles
            files={list.files}
            active={active}
            onOpen={file => onOpen(file, view + 1)}
            onOpenCurrent={onOpenCurrent}
          />
          <FileNotes outside={list.outside} truncated={list.truncated ? list.files.length : null} />
        </>
      );
    }
    const all = parents.map((_, i) => lists.get(i));
    if (all.some(list => !list)) return loading;
    const done = all.filter((list): list is Extract<ParentList, { ok: true }> => !!list?.ok);
    const files = againstAll(done.map(list => list.files));
    // Opened against the first parent, with the old path that parent gives it.
    const first = lists.get(0);
    const ofFirst = (file: ChangedFile) => (first?.ok && first.files.find(f => f.path === file.path)) || file;
    return (
      <>
        {all.map((list, i) =>
          list && !list.ok ? (
            list.missing ? (
              <p key={i} className="kit-projects-note" data-merge-missing={i + 1}>
                {TEXT.log.parentMissing(i + 1)}
              </p>
            ) : (
              <p key={i} className="kit-projects-note" data-tone="error" role="alert">
                {list.line}
              </p>
            )
          ) : null,
        )}
        {done.length > 0 && (
          <>
            <p className="kit-projects-log-count">
              {files.length ? TEXT.log.files(files.length) : TEXT.log.noneAgainstAll}
            </p>
            <ChangedFiles
              files={files}
              active={active}
              onOpen={file => onOpen(ofFirst(file), 1)}
              onOpenCurrent={onOpenCurrent}
            />
            {done.some(list => list.truncated) && <p className="kit-projects-note">{TEXT.log.allTruncated}</p>}
          </>
        )}
      </>
    );
  };

  return (
    <div className="kit-projects-log-merge" data-merge-view={view === ALL ? ALL : view + 1}>
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        className="kit-projects-log-merge-switch"
        value={view === ALL ? ALL : String(view)}
        aria-label={TEXT.log.mergeAgainst}
        onValueChange={value => {
          if (value === ALL) setView(ALL);
          else if (value) setView(Number(value));
        }}>
        <ToggleGroupItem value={ALL} data-against={ALL}>
          {TEXT.log.againstAll}
        </ToggleGroupItem>
        {parents.map((sha, i) => {
          const summary = commitOf(sha)?.summary;
          return (
            <ToggleGroupItem
              key={i}
              value={String(i)}
              data-against={i + 1}
              data-parent={sha}
              title={summary === undefined ? sha : printable(summary)}>
              {TEXT.log.parentItem(i + 1, shortOf(sha))}
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>
      {shown.parents.length > MAX_MERGE_PARENTS_SHOWN && (
        <p className="kit-projects-note" data-merge-capped="">
          {TEXT.log.parentsCapped(MAX_MERGE_PARENTS_SHOWN, shown.parents.length)}
        </p>
      )}
      {body()}
    </div>
  );
};
