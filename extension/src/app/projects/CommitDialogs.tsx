/**
 * The Commit view's two questions (D65). «Undo the last commit?» — for a last commit this page did not make: it names
 * the commit (its message, author, time and id, from `git.outgoing`) before it is undone, so a click never takes away
 * a commit the person did not see. «Commit without hooks?» — after a hook stopped the commit: what skipping them skips.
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
import type { OutgoingCommit } from '@src/projects/types';
import type { ReactElement } from 'react';

export interface UndoCommitDialogProps {
  /** The last commit, as `git.outgoing` lists it; null: closed. */
  commit: OutgoingCommit | null;
  /** Where the branch is pushed to, as people name it (the remote's host). */
  host: string;
  onCancel(): void;
  onUndo(commit: OutgoingCommit): void;
}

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
            {TEXT.undoOtherBy(printable(commit.author), formatTime(commit.timeMs), printable(commit.short))}
          </p>
        </div>
      )}
      <p className="kit-projects-part-hint">{TEXT.undoOtherNotPushed(host)}</p>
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
