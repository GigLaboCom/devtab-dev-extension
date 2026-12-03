/**
 * The parts of the git history (D71) that do not know where they stand: how a commit is named in one line, its refs,
 * a list of changed files (a commit's, or two revisions') with its notes, and one revision of a block's history.
 * ./CommitsPanel.tsx puts them together; each takes what it shows and says what was chosen.
 */
import { TEXT, formatTime, printable } from './text';
import { Button } from '@workspace/ui/button';
import { useContextMenu } from '@workspace/ui/context-menu';
import { LockIcon } from 'lucide-react';
import type { BlockRevision, ChangedFile, CommitInfo } from '@src/projects/types';
import type { ContextMenuEntry } from '@workspace/ui/context-menu';
import type { ReactElement } from 'react';

/** Who made a commit, as the page says it: «you» for the person's own (D65). */
export const whoOf = (commit: Pick<CommitInfo, 'author' | 'mine'>): string =>
  commit.mine ? TEXT.log.you : printable(commit.author);

/** «you · 14:05» — who and when, in one line. */
export const byLine = (commit: Pick<CommitInfo, 'author' | 'mine' | 'timeMs'>): string =>
  TEXT.log.by(whoOf(commit), formatTime(commit.timeMs));

/** A commit's refs as badges: its branches and tags (HEAD itself is the current branch's mark). */
export const CommitRefs = ({
  refs,
  current,
}: {
  refs: CommitInfo['refs'];
  current: string | null;
}): ReactElement | null => {
  const shown = refs.filter(ref => ref.kind !== 'head');
  if (!shown.length) return null;
  return (
    <span className="kit-projects-log-refs">
      {shown.map(ref => (
        <span
          key={`${ref.kind}:${ref.name}`}
          className="kit-projects-log-ref"
          data-kind={ref.kind}
          data-current={ref.kind === 'branch' && ref.name === current ? '' : undefined}>
          {printable(ref.name)}
        </span>
      ))}
    </span>
  );
};

/** Under a list of files: how many changed outside the project, and that the list stops short (`truncated`: its length). */
export const FileNotes = ({ outside, truncated }: { outside: number; truncated: number | null }): ReactElement => (
  <>
    {outside > 0 && <p className="kit-projects-note">{TEXT.log.outside(outside)}</p>}
    {truncated !== null && <p className="kit-projects-note">{TEXT.log.truncated(truncated)}</p>}
  </>
);

export interface ChangedFilesProps {
  files: readonly ChangedFile[];
  /** A file chosen: its two sides in the editor. Not offered for a secret file. */
  onOpen(file: ChangedFile): void;
  /** «Open file» in a row's menu: the file as it is on disk; absent, not offered. */
  onOpenCurrent?: (path: string) => void;
  /** Which file the editor shows now, marked. */
  active?: string | undefined;
}

/** The files two revisions differ in: the kind's letter, the path, where a rename came from, the lines' numbers. */
export const ChangedFiles = ({ files, onOpen, onOpenCurrent, active }: ChangedFilesProps): ReactElement => {
  const menu = useContextMenu((target): ContextMenuEntry[] | null => {
    const path = target.closest<HTMLElement>('[data-path]')?.dataset.path;
    const file = files.find(f => f.path === path);
    if (!file) return null;
    return [
      {
        id: 'show-changes',
        label: TEXT.menu.showChanges,
        onSelect: () => onOpen(file),
        disabled: file.secret,
        ...(file.secret && { title: TEXT.log.secretFile }),
      },
      ...(onOpenCurrent
        ? [
            {
              id: 'open',
              label: TEXT.menu.openFile,
              onSelect: () => onOpenCurrent(file.path),
              disabled: file.change === 'deleted',
              ...(file.change === 'deleted' && { title: TEXT.menu.fileDeleted }),
            },
          ]
        : []),
    ];
  }, TEXT.log.commitActions);
  return (
    <>
      <ul className="kit-projects-log-files" {...menu.area}>
        {files.map(file => (
          <li key={file.path} data-path={file.path}>
            <button
              type="button"
              className="kit-projects-log-file"
              data-change={file.change}
              data-active={active === file.path ? '' : undefined}
              disabled={file.secret}
              title={file.secret ? TEXT.log.secretFile : TEXT.log.change(file.change)}
              onClick={() => onOpen(file)}>
              <span className="kit-projects-change-letter" aria-hidden="true">
                {TEXT.changeLetters[file.change] ?? ''}
              </span>
              <span className="kit-projects-log-file-path">{printable(file.path)}</span>
              {file.renamedFrom && (
                <span className="kit-projects-item-meta">{TEXT.log.renamedFrom(printable(file.renamedFrom))}</span>
              )}
              {file.secret && <LockIcon className="kit-projects-mark-icon" data-mark="secret" aria-hidden="true" />}
              {file.added != null && file.removed != null && (file.added > 0 || file.removed > 0) && (
                <span className="kit-projects-log-lines">{TEXT.log.lines(file.added, file.removed)}</span>
              )}
              {file.added === 0 && file.removed === 0 && file.change === 'modified' && (
                <span className="kit-projects-item-meta">{TEXT.log.binary}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {menu.menu}
    </>
  );
};

export interface BlockRevisionRowProps {
  revision: BlockRevision;
  onOpen(): void;
  onShowCommit(): void;
  onCopy?: () => void;
}

/** One commit of a block's history: what it was, who and when; chosen, its change of the file in the editor. */
export const BlockRevisionRow = ({ revision, onOpen, onShowCommit, onCopy }: BlockRevisionRowProps): ReactElement => {
  const menu = useContextMenu(
    (): ContextMenuEntry[] => [
      { id: 'show-changes', label: TEXT.menu.showChanges, onSelect: onOpen, disabled: revision.path == null },
      { id: 'show-commit', label: TEXT.log.showCommit, onSelect: onShowCommit },
      ...(onCopy ? ['separator' as const, { id: 'copy-hash', label: TEXT.log.copyHash, onSelect: onCopy }] : []),
    ],
    revision.summary,
  );
  return (
    <li className="kit-projects-log-commit" data-sha={revision.sha} {...menu.area}>
      <button
        type="button"
        className="kit-projects-log-commit-main"
        disabled={revision.path == null}
        title={TEXT.log.shaTitle(revision.short)}
        onClick={onOpen}>
        <span className="kit-projects-log-summary">{printable(revision.summary)}</span>
        <span className="kit-projects-log-meta">
          {byLine(revision)}
          {revision.before === '' && ` · ${TEXT.log.blockAdded}`}
          {revision.path == null && ` · ${TEXT.log.blockOutside}`}
        </span>
      </button>
      <Button size="sm" variant="ghost" onClick={onShowCommit}>
        {TEXT.log.showCommit}
      </Button>
      {menu.menu}
    </li>
  );
};
