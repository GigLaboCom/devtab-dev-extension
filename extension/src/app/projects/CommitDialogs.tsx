/**
 * The Commit view's two questions (D65). «Undo the last commit?» — for a last commit this page did not make: it names
 * the commit (its message, author — «you» when it is the person's —, time and id, from `git.status.head` or, for an older
 * companion, `git.outgoing`) before it is undone, so a click never takes away a commit the person did not see. «Commit without hooks?» — after a hook stopped the commit: what skipping them skips.
 */
import { TEXT, formatTime, printable } from './text';
import { Button } from '@workspace/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/dialog';
import type { Head, OutgoingCommit } from '@src/projects/types';
import type { ReactElement } from 'react';

export interface UndoCommitDialogProps {
  /** The last commit, as `git.status.head` or `git.outgoing` names it; null: closed. */
  commit: Head | OutgoingCommit | null;
  /** Where the branch is pushed to, as people name it (the remote's host); null: it has no remote. */
  host: string | null;
  onCancel(): void;
  onUndo(commit: Head | OutgoingCommit): void;
}

/** A commit's author as the page names it: «you» for the person's own (`mine`), the name otherwise. */
export const authorOf = (commit: { author: string; mine?: boolean }): string =>
  commit.mine ? TEXT.you : printable(commit.author);

export const UndoCommitDialog = ({ commit, host, onCancel, onUndo }: UndoCommitDialogProps): ReactElement => (
  <Dialog open={commit !== null} onOpenChange={next => !next && onCancel()}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{TEXT.undoOtherTitle}</DialogTitle>
        <DialogDescription>{TEXT.undoOtherBody}</DialogDescription>
      </DialogHeader>
      {commit && (
        <div className="kit-projects-undo-commit" data-undo-commit={commit.sha}>
          <p className="kit-projects-commit-summary">{`“${printable(commit.summary)}”`}</p>
          <p className="kit-projects-item-meta">
            {TEXT.undoOtherBy(authorOf(commit), formatTime(commit.timeMs), printable(commit.short))}
          </p>
        </div>
      )}
      <p className="kit-projects-part-hint">{host ? TEXT.undoOtherNotPushed(host) : TEXT.undoOtherNotOnRemote}</p>
      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>
          {TEXT.cancel}
        </Button>
        <Button onClick={() => commit && onUndo(commit)}>{TEXT.undoCommit}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

export interface SkipHooksDialogProps {
  open: boolean;
  onCancel(): void;
  onCommit(): void;
}

export const SkipHooksDialog = ({ open, onCancel, onCommit }: SkipHooksDialogProps): ReactElement => (
  <Dialog open={open} onOpenChange={next => !next && onCancel()}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{TEXT.commitWithoutHooksTitle}</DialogTitle>
        <DialogDescription>{TEXT.hooksSkipped}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button variant="outline" onClick={onCancel}>
          {TEXT.cancel}
        </Button>
        <Button onClick={onCommit}>{TEXT.commitWithoutHooksRun}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);
