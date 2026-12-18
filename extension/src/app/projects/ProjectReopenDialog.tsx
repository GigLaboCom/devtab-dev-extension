/**
 * The questions of «Reopen project» (project-tab-group §4.16), asked before anything opens: after a restart, when the
 * project's tab group holds tabs of other sites the browser brought back that the extension cannot tell from the links
 * (`restored`: «Only the project» has the focus), and when fifteen tabs or more would open at once (`many`: «Cancel»
 * has the focus). Escape and a click outside are the first answer.
 */
import { printable, TEXT } from './text';
import { Button } from '@workspace/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/dialog';
import { useRef } from 'react';
import type { ProjectReopenQuestion } from './useProjectReopen';
import type { ReactElement } from 'react';

export interface ProjectReopenDialogProps {
  /** The project's name. */
  name: string;
  question: ProjectReopenQuestion | null;
  /** The answer: open the links (true) or not. */
  onAnswer(run: boolean): void;
}

export const ProjectReopenDialog = ({ name, question, onAnswer }: ProjectReopenDialogProps): ReactElement => {
  const T = TEXT.projectReopen;
  const first = useRef<HTMLButtonElement | null>(null);
  const shown = printable(name);
  const restored = question?.kind === 'restored';
  const count = question?.links.length ?? 0;
  return (
    <Dialog open={question !== null} onOpenChange={next => !next && onAnswer(false)}>
      <DialogContent
        data-project-reopen-dialog={question?.kind}
        onOpenAutoFocus={event => {
          event.preventDefault();
          first.current?.focus();
        }}>
        <DialogHeader>
          <DialogTitle>{restored ? T.restoredTitle(shown) : T.manyTitle(shown, count)}</DialogTitle>
          <DialogDescription>{restored ? T.restoredBody(question.unknown) : T.manyBody}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button ref={first} variant="outline" data-project-reopen-skip="" onClick={() => onAnswer(false)}>
            {restored ? T.restoredSkip : TEXT.cancel}
          </Button>
          <Button data-project-reopen-run="" onClick={() => onAnswer(true)}>
            {restored ? T.restoredRun(count) : T.manyRun(count)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
