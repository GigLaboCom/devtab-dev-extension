/**
 * The demo's notice (§8.4, §8.5): what the page shows is an invented example, what of it is kept (its projects are
 * projects like any — their marks, links and names stay in this browser, demo-projects), and what the companion would
 * show instead. The stand-in of the demo brings it (src/projects/withDemo.ts, seam `StandIn`); a build without the demo
 * has neither. Shown only while the demo's projects are (`demo`); the companion's states have the connection bar.
 *
 * «Reset the examples» (demo-projects §4.9), where the page gives it: one question first — nothing brings a reset back —
 * then the examples' projects and what they kept go and the page starts again. A refused write is said here.
 */
import { DEMO_TEXT } from './demoText';
import { CompanionInstallLink } from '@src/shared/companionInstall';
import { Button } from '@workspace/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/dialog';
import { useState } from 'react';
import type { StandInNoticeProps } from '@src/projects/standIn';
import type { ReactElement } from 'react';

export type DemoNoticeProps = StandInNoticeProps;

/** «Reset the examples» and its question. */
const ResetExamples = ({ onReset }: { onReset: () => Promise<boolean> }): ReactElement => {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        aria-haspopup="dialog"
        data-reset-examples=""
        onClick={() => {
          setFailed(false);
          setAsking(true);
        }}>
        {DEMO_TEXT.reset}
      </Button>
      {failed && (
        <p className="kit-projects-demo-text" role="status" data-reset-examples-failed="">
          {DEMO_TEXT.resetFailed}
        </p>
      )}
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent data-reset-examples-dialog="">
          <DialogHeader>
            <DialogTitle>{DEMO_TEXT.resetTitle}</DialogTitle>
            <DialogDescription>{DEMO_TEXT.resetBody}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAsking(false)}>
              {DEMO_TEXT.resetCancel}
            </Button>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void onReset().then(done => {
                  setBusy(false);
                  setAsking(false);
                  setFailed(!done);
                });
              }}>
              {DEMO_TEXT.resetConfirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export const DemoNotice = ({ demo, state, onReset }: DemoNoticeProps): ReactElement | null =>
  demo ? (
    <div className="kit-projects-demo" role="note" data-state={state}>
      <span className="kit-projects-demo-badge">{DEMO_TEXT.badge}</span>
      <p className="kit-projects-demo-text">
        {DEMO_TEXT.notice} {DEMO_TEXT.companion}{' '}
        <CompanionInstallLink label={DEMO_TEXT.installLink} windows={DEMO_TEXT.installWindows} />
      </p>
      {onReset && <ResetExamples onReset={onReset} />}
    </div>
  ) : null;
