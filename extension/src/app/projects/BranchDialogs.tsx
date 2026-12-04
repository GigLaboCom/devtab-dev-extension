/**
 * The branches menu's dialogs (D73), as an IDE's: a new branch's name — with «Checkout branch», on by default —, a
 * branch's new name, a local name for a remote's branch, and the question before a branch with commits the current one
 * does not have is deleted. The name is checked while it is typed (git's rules and the branches the page knows: ./branches.ts),
 * a space becomes `_`, and the companion has the last word: what it refuses is said in the dialog, the name kept. And
 * the question when changes on disk are in the way of a switch (D76): Smart Checkout, Force Checkout, Don't Checkout.
 */
import { nameIssue } from './branches';
import { errorText, toneOf } from './errors';
import { SaidNote } from './SaidNote';
import { TEXT, printable } from './text';
import { typedBranchName } from '@src/projects/branchName';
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
import { Input } from '@workspace/ui/input';
import { Label } from '@workspace/ui/label';
import { useEffect, useId, useRef, useState } from 'react';
import type { Said } from './errors';
import type { GitRefs } from '@src/projects/types';
import type { ReactElement } from 'react';

export interface BranchNameDialogProps {
  open: boolean;
  onOpenChange(open: boolean): void;
  title: string;
  /** What the field holds when the dialog opens. */
  initial: string;
  action: string;
  /** The branches the name is checked against; null: only git's rules. */
  refs: GitRefs | null;
  /** The branch being renamed: its own name is no clash. */
  except?: string;
  /** Whether «Checkout branch» is offered (a new branch); on by default. */
  checkoutChoice?: boolean;
  /** Runs it; a rejection is said in the dialog. Resolves when done: the dialog closes. */
  run(name: string, checkout: boolean): Promise<void>;
}

export const BranchNameDialog = ({
  open,
  onOpenChange,
  title,
  initial,
  action,
  refs,
  except,
  checkoutChoice = false,
  run,
}: BranchNameDialogProps): ReactElement => {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(initial);
  const [checkout, setCheckout] = useState(true);
  const [running, setRunning] = useState(false);
  const [refused, setRefused] = useState<{ said: Said; tone: 'info' | 'error' } | null>(null);
  useEffect(() => {
    if (!open) return;
    setValue(initial);
    setCheckout(true);
    setRefused(null);
    setRunning(false);
  }, [open, initial]);

  const issue = nameIssue(value, refs, except);
  // Nothing typed yet is no problem to say; it only keeps the button inactive.
  const said = issue && value !== '' ? TEXT.branches.nameProblem(issue, printable(value)) : null;
  const unchanged = except !== undefined && value === except;
  const submit = (): void => {
    if (issue || unchanged || running) return;
    setRunning(true);
    setRefused(null);
    run(value, checkoutChoice ? checkout : false).then(
      () => {
        setRunning(false);
        onOpenChange(false);
      },
      (error: unknown) => {
        setRunning(false);
        setRefused({ said: errorText(error, 'branch'), tone: toneOf(error) });
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-branch-dialog=""
        onOpenAutoFocus={event => {
          // The keyboard goes to the field, its text selected, as an IDE's dialog for a branch does.
          event.preventDefault();
          field.current?.focus();
          field.current?.select();
        }}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form
          className="kit-projects-path-form"
          onSubmit={event => {
            event.preventDefault();
            submit();
          }}>
          <Label htmlFor={id}>{TEXT.branches.name}</Label>
          <Input
            id={id}
            ref={field}
            value={value}
            spellCheck={false}
            autoComplete="off"
            disabled={running}
            aria-invalid={said ? true : undefined}
            aria-describedby={said ? `${id}-problem` : undefined}
            onChange={event => setValue(typedBranchName(event.target.value))}
          />
          {said && (
            <p id={`${id}-problem`} className="kit-projects-part-hint" data-name-problem={issue ?? ''} role="status">
              {said}
            </p>
          )}
          {checkoutChoice && (
            <div className="kit-projects-check">
              <Checkbox id={`${id}-checkout`} checked={checkout} onCheckedChange={v => setCheckout(v === true)} />
              <Label htmlFor={`${id}-checkout`}>{TEXT.branches.checkoutBranch}</Label>
            </div>
          )}
          {refused && <SaidNote said={refused.said} tone={refused.tone} kind="branch-refused" />}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {TEXT.cancel}
            </Button>
            <Button type="submit" disabled={running || issue !== null || unchanged}>
              {action}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export interface DeleteBranchDialogProps {
  /** The branch asked about, and how many of its commits the current branch does not have; null: closed. */
  asked: { branch: string; commits: number; current: string } | null;
  onCancel(): void;
  onDelete(): void;
}

/** Before a branch with commits of its own goes: how many, and that it can be restored right after. */
export const DeleteBranchDialog = ({ asked, onCancel, onDelete }: DeleteBranchDialogProps): ReactElement => (
  <Dialog open={asked !== null} onOpenChange={next => !next && onCancel()}>
    <DialogContent data-branch-delete="">
      {asked && (
        <>
          <DialogHeader>
            <DialogTitle>{TEXT.branches.deleteTitle(printable(asked.branch))}</DialogTitle>
            <DialogDescription>
              {TEXT.branches.deleteBody(printable(asked.branch), asked.commits, printable(asked.current))}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={onCancel}>
              {TEXT.cancel}
            </Button>
            <Button variant="destructive" onClick={onDelete}>
              {TEXT.branches.deleteRun}
            </Button>
          </DialogFooter>
        </>
      )}
    </DialogContent>
  </Dialog>
);

export interface OverwriteDialogProps {
  /** The switch the changes on disk are in the way of: the branch as the page names it, the files, those outside. */
  asked: { branch: string; paths: readonly string[]; outside: number } | null;
  onSmart(): void;
  onForce(): void;
  onCancel(): void;
}

/**
 * The switch the changes on disk are in the way of (D76), as an IDE asks: the files, and Smart Checkout (the changes
 * hidden, the switch, the changes brought back), Force Checkout (the changes discarded — said plainly: they stay in the
 * local history) or Don't Checkout.
 */
export const OverwriteDialog = ({ asked, onSmart, onForce, onCancel }: OverwriteDialogProps): ReactElement => {
  const T = TEXT.branches;
  return (
    <Dialog open={asked !== null} onOpenChange={next => !next && onCancel()}>
      <DialogContent data-checkout-overwrite="">
        {asked && (
          <>
            <DialogHeader>
              <DialogTitle>{T.overwriteTitle}</DialogTitle>
              <DialogDescription>{T.overwriteBody(printable(asked.branch))}</DialogDescription>
            </DialogHeader>
            <ul className="kit-projects-dialog-list" data-overwrite-files="">
              {asked.paths.map(path => (
                <li key={path} className="kit-projects-discard-row">
                  <span className="kit-projects-row-name">{printable(path)}</span>
                </li>
              ))}
              {asked.outside > 0 && (
                <li className="kit-projects-discard-row">
                  <span className="kit-projects-item-meta">{T.outside(asked.outside)}</span>
                </li>
              )}
            </ul>
            <p className="kit-projects-part-hint">{T.smartHint}</p>
            <p className="kit-projects-part-hint" data-force-warning="">
              {T.forceWarning(asked.paths.length + asked.outside)}
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={onCancel}>
                {T.dontRun}
              </Button>
              <Button variant="destructive" onClick={onForce}>
                {T.forceRun}
              </Button>
              <Button onClick={onSmart}>{T.smartRun}</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
