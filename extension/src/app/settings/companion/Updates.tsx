/**
 * Settings → Projects & Companion → Updates (the companion's update specification §5.4): the companion's update as it
 * tells the page (src/projects/companionUpdate.ts) — the state in words, «Check now», «Restart to update» when a
 * version is ready, and how it updates, its channel and where it looks first, shown read-only with the `devtab`
 * commands that change them. The state is read when the companion connects and follows `update.changed`; nothing is
 * asked on a timer. A companion that does not offer the update to the page gets one plain line and no button.
 *
 * «Restart to update» asks the companion to restart into the version it already downloaded and checked — the one it
 * would install by itself. Terminal sessions running programs, a git operation or a waiting confirmation end with the
 * restart: the person is asked here first, and only a yes sends `endBusySessions`.
 */
import { Line } from './parts';
import { updateNotes, updateSentence, updateSettingLines, waitsWords } from './updateLines';
import { SETTINGS_TEXT } from '../settingsText';
import {
  checkUpdate,
  holdsForThePerson,
  offersUpdates,
  readUpdate,
  restartUpdate,
  updateStatusOf,
} from '@src/projects/companionUpdate';
import { Button } from '@workspace/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/dialog';
import { useEffect, useState } from 'react';
import type { CheckOutcome, Restart, RestartOutcome, UpdateStatus, UpdateWaits } from '@src/projects/companionUpdate';
import type { CompanionConnection } from '@src/projects/connection';
import type { ReactElement } from 'react';

const T = SETTINGS_TEXT.companion;

export interface UpdatesProps {
  connection: Pick<CompanionConnection, 'client' | 'welcome' | 'onEvent'>;
  /** The companion answers now. */
  connected: boolean;
  /** A restart the page was told of, and how it ended (../../projects/useCompanionRestart.ts). */
  restart: Restart | null;
}

const checkWords = (outcome: CheckOutcome): string | null => {
  switch (outcome.kind) {
    case 'none':
      return T.updatesCheckNone;
    case 'failed':
      return T.updatesCheckFailed;
    case 'refused':
      return T.updatesCheckRefused;
    case 'later':
      return T.updatesCheckLater(Math.max(1, Math.ceil(outcome.retryAfterMs / 60_000)));
    case 'error':
      return T.updatesCheckError;
    default:
      // A newer version: the state's sentence says it (`update.changed`).
      return null;
  }
};

const restartWords = (outcome: RestartOutcome): string | null => {
  switch (outcome.kind) {
    case 'restarting':
      return T.updatesRestarting(outcome.version);
    case 'unavailable':
      return outcome.reason in T.updatesRestartRefused
        ? T.updatesRestartRefused[outcome.reason as keyof typeof T.updatesRestartRefused]
        : T.updatesRestartRefused.failed;
    case 'error':
      return T.updatesRestartRefused.failed;
    default:
      return null;
  }
};

export const Updates = ({ connection, connected, restart }: UpdatesProps): ReactElement | null => {
  const offered = offersUpdates(connection.welcome()?.methods);
  const [status, setStatus] = useState<UpdateStatus | null>(null);
  const [checked, setChecked] = useState<CheckOutcome | 'asking' | null>(null);
  const [restarted, setRestarted] = useState<RestartOutcome | 'asking' | null>(null);
  // The question about busy sessions, with what they are.
  const [asking, setAsking] = useState<UpdateWaits | null>(null);

  // The state: read when the companion answers, then followed by its event (the event carries the same answer).
  useEffect(
    () =>
      connection.onEvent(event => {
        if (event.name !== 'update.changed') return;
        const next = updateStatusOf(event.data);
        if (next) setStatus(next);
      }),
    [connection],
  );
  useEffect(() => {
    if (!connected || !offered) return setStatus(null);
    let live = true;
    void connection
      .client()
      .then(client => readUpdate(client))
      .then(next => live && next && setStatus(next))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [connection, connected, offered]);

  if (!connected) return null;

  const check = (): void => {
    setChecked('asking');
    void connection
      .client()
      .then(client => checkUpdate(client))
      .then(setChecked, () => setChecked({ kind: 'error', message: '' }));
  };
  const restartNow = (endBusySessions: boolean): void => {
    setAsking(null);
    setRestarted('asking');
    void connection
      .client()
      .then(client => restartUpdate(client, endBusySessions))
      .then(
        outcome => {
          // The companion found something running since the state was read: the person is asked now.
          if (outcome.kind === 'busy') {
            setRestarted(null);
            setAsking(outcome.waitsFor);
          } else setRestarted(outcome);
        },
        () => setRestarted({ kind: 'error', message: '' }),
      );
  };
  const askToRestart = (): void => {
    if (status && holdsForThePerson(status.waitsFor)) setAsking(status.waitsFor ?? null);
    else restartNow(false);
  };

  const checkNote = checked && checked !== 'asking' ? checkWords(checked) : null;
  const restartNote = restarted && restarted !== 'asking' ? restartWords(restarted) : null;
  const ended =
    restart && restart.phase !== 'updating'
      ? restart.phase === 'updated'
        ? T.updatesUpdated(restart.to)
        : T.updatesNotUpdated(restart.to, restart.running)
      : null;

  return (
    <section
      className="kit-settings-group"
      aria-labelledby="settings-companion-updates"
      data-settings="updates"
      data-updates={offered ? (status?.state ?? (status ? 'idle' : 'reading')) : 'not-offered'}>
      <h2 id="settings-companion-updates" className="kit-settings-group-title">
        {T.updatesTitle}
      </h2>
      {!offered ? (
        <p className="kit-settings-hint kit-settings-intro" data-updates-not-offered="">
          {T.updatesNotOffered}
        </p>
      ) : (
        status && (
          <>
            <div className="kit-settings-row" data-setting="companion-updates">
              <div className="kit-settings-text">
                <span className="kit-settings-label" role="status">
                  {updateSentence(status)}
                </span>
                {updateNotes(status).map(note => (
                  <span key={note} className="kit-settings-hint">
                    {note}
                  </span>
                ))}
                {ended && (
                  <span className="kit-settings-note" role="status" data-update-ended={restart?.phase}>
                    {ended}
                  </span>
                )}
                {checked === 'asking' && <span className="kit-settings-hint">{T.updatesChecking}</span>}
                {checkNote && (
                  <span className="kit-settings-note" role="status" data-update-check={(checked as CheckOutcome).kind}>
                    {checkNote}
                  </span>
                )}
                {restartNote && (
                  <span
                    className="kit-settings-note"
                    role="status"
                    data-update-restart={(restarted as RestartOutcome).kind}>
                    {restartNote}
                  </span>
                )}
              </div>
              <div className="kit-settings-controls">
                <Button size="sm" variant="outline" disabled={checked === 'asking'} onClick={check}>
                  {T.updatesCheck}
                </Button>
                {status.restartable && (
                  <Button size="sm" disabled={restarted === 'asking'} onClick={askToRestart}>
                    {T.updatesRestart}
                  </Button>
                )}
              </div>
            </div>
            <p className="kit-settings-hint">{T.updatesSettingsNote}</p>
            {updateSettingLines(status).map(line => (
              <Line key={line.id} line={line} />
            ))}
          </>
        )
      )}
      <Dialog open={asking !== null} onOpenChange={open => !open && setAsking(null)}>
        <DialogContent data-update-question="">
          <DialogHeader>
            <DialogTitle>{T.updatesBusyTitle}</DialogTitle>
            <DialogDescription>
              {T.updatesBusyBody(waitsWords(asking ? { ...asking, pageActive: false } : undefined))}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAsking(null)}>
              {T.updatesBusyCancel}
            </Button>
            <Button onClick={() => restartNow(true)}>{T.updatesBusyConfirm}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
};
