/**
 * What the page shows of a long action of git (D75, ./gitActivity.ts): a spinner for the button or the item that
 * started it, and the strip of progress in the project's bar — the spinner and the action's words, a moving line, what
 * the project does meanwhile (edits wait; reading and scrolling go on), and after a few seconds «Still working…» with
 * Cancel where the companion can stop the method, or that git cannot be stopped halfway through it.
 */
import { TEXT } from './text';
import { Button } from '@workspace/ui/button';
import { LoaderCircleIcon } from 'lucide-react';
import type { GitActivity } from './gitActivity';
import type { ReactElement } from 'react';

/** The spinner of an action going on (still where the person asked for less motion: the theme stops animations). */
export const Spinner = (): ReactElement => <LoaderCircleIcon aria-hidden="true" className="kit-projects-spinner" />;

export const GitProgress = ({ activity }: { activity: GitActivity }): ReactElement | null => {
  const running = activity.running;
  if (!running) return null;
  return (
    <div
      className="kit-projects-progress"
      role="status"
      aria-live="polite"
      data-git-progress={running.method}
      data-slow={running.slow ? '' : undefined}>
      <div className="kit-projects-progress-line">
        <Spinner />
        <span className="kit-projects-progress-label" data-progress-label="">
          {running.label}
        </span>
        <span className="kit-projects-part-hint">{TEXT.progress.readOnly}</span>
        {running.slow && (
          <>
            <span className="kit-projects-progress-slow" data-still-working="">
              {TEXT.progress.stillWorking}
              {!running.cancel && ` ${TEXT.progress.cannotCancel}`}
            </span>
            {running.cancel && (
              <Button size="sm" variant="outline" data-progress-cancel="" onClick={running.cancel}>
                {TEXT.cancel}
              </Button>
            )}
          </>
        )}
      </div>
      <div className="kit-projects-progress-bar" role="progressbar" aria-label={TEXT.progress.label} />
    </div>
  );
};
