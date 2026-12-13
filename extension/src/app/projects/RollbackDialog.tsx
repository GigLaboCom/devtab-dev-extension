/**
 * Discard changes (§6.8; IntelliJ's Rollback, in the words of the other programs — D65): each file with what happens
 * to it — back to the last commit, or, for a new file, kept or moved to the Trash — and «Move new files to the Trash»,
 * off by default. It says first that this can be undone: the companion keeps each file's text as «Before rollback»
 * first, and the Commit view's Undo restores those points. Where the edition does not restore from the history (D96)
 * there is no Undo, and it says instead where the copies are (History). Where the companion has no Trash (it does not
 * offer `file.delete`), the box is not there and one line says new files stay. When nothing would change — only new
 * files, all kept — Discard is inactive and says so, rather than doing nothing.
 */
import { TEXT, printable } from './text';
import { Button } from '@workspace/ui/button';
import { Checkbox } from '@workspace/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/dialog';
import { Label } from '@workspace/ui/label';
import { useState } from 'react';
import type { ReactElement } from 'react';

export interface RollbackDialogProps {
  paths: readonly string[];
  /** The paths among them that are new files (not in the last commit): kept, or moved to the Trash. */
  added?: ReadonlySet<string>;
  /** Whether new files can go to the Trash. */
  trash: boolean;
  /** Whether the Commit view's «Undo» follows a discard: what the question says first. */
  undo: boolean;
  open: boolean;
  onOpenChange(open: boolean): void;
  onRollback(deleteAdded: boolean): void;
}

export const RollbackDialog = ({
  paths,
  added = new Set(),
  trash,
  undo,
  open,
  onOpenChange,
  onRollback,
}: RollbackDialogProps): ReactElement => {
  const [deleteAdded, setDeleteAdded] = useState(false);
  const trashes = trash && deleteAdded;
  const anyAdded = paths.some(path => added.has(path));
  const nothing = !trashes && paths.every(path => added.has(path));
  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        if (!next) setDeleteAdded(false);
        onOpenChange(next);
      }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{TEXT.rollbackTitle(paths.length)}</DialogTitle>
          <DialogDescription>{undo ? TEXT.rollbackBefore : TEXT.rollbackBeforeKept}</DialogDescription>
        </DialogHeader>
        <ul className="kit-projects-dialog-list" data-discard="">
          {paths.map(path => (
            <li key={path} className="kit-projects-discard-row">
              <span className="kit-projects-row-name">{printable(path)}</span>
              <span className="kit-projects-item-meta" data-discard-what="">
                {added.has(path) ? (trashes ? TEXT.discardNewTrash : TEXT.discardNewKept) : TEXT.discardBack}
              </span>
            </li>
          ))}
        </ul>
        {anyAdded &&
          (trash ? (
            <div className="kit-projects-check">
              <Checkbox
                id="rollback-delete-added"
                checked={deleteAdded}
                onCheckedChange={v => setDeleteAdded(v === true)}
              />
              <Label htmlFor="rollback-delete-added">{TEXT.rollbackDeleteAdded}</Label>
            </div>
          ) : (
            <p className="kit-projects-part-hint" data-no-trash="">
              {TEXT.rollbackNoTrash}
            </p>
          ))}
        {nothing && (
          <p className="kit-projects-part-hint" data-discard-nothing="">
            {TEXT.discardNothing}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {TEXT.cancel}
          </Button>
          <Button
            disabled={nothing}
            title={nothing ? TEXT.discardNothing : undefined}
            onClick={() => {
              onRollback(trashes);
              setDeleteAdded(false);
            }}>
            {TEXT.rollbackRun}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
