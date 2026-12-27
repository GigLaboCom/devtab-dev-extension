/**
 * The connection part (§8.4, §8.5): how the section stands with the companion and what can be done about it — connect
 * (asks Chrome for the permission, from this click only), check again, the command that explains a stopped companion,
 * which side to update, `devtab init` for a companion never set up. Nothing is shown once the companion is connected
 * but its version and this browser's name. What Chrome or the companion
 * said is shown as text, never thrown. Without the permission the demo's notice says what the companion is for; where
 * no demo is shown (a build without it, src/projects/standIn.ts) the bar says the state itself beside the button.
 * While the page holds on to a companion that stopped (`held`, D51) the bar says that what is open stays — also once
 * the companion is removed, the permission is taken back or the version differs, with the way to connect again.
 * While the companion restarts into a new version (`companion.restarting`) the bar says so instead of «Reconnecting»,
 * and once it answers again, whether it was updated (./useCompanionRestart.ts). Where the bar says how to get the
 * companion — no permission, not installed, not set up — «Set up the companion» (`setUp`, ./SetUpCompanion.tsx) opens
 * the companion's onboarding beside the ways that were there. Allowed while the service worker ran, the bar says that
 * DevTab.Dev restarts to connect and opens the page again — or, when that did not help, that Chrome is to restart.
 * Firefox on Linux: the bar says when the system may be asking whether the browser may start the companion, and when it
 * may have refused (`system`).
 * Connected to a companion older than this extension, the bar says its version, that some features are off, and how to
 * update it: the command (companionUpdateCommand), or the install page where there is none.
 * Connected to a companion that does not know this browser profile, the bar asks whether it has projects of its own
 * (../profiles/ProfileChoice.tsx); to one that cannot read which profile holds what, it says so, as an error. To one that
 * has a profile for it, the bar says beside the version what this browser is called, with a way to rename it there
 * (../profiles/OwnNameHere.tsx).
 */
import { TEXT, printable } from './text';
import { useCompanionRestart } from './useCompanionRestart';
import { OwnNameHere } from '../profiles/OwnNameHere';
import { ProfileChoice } from '../profiles/ProfileChoice';
import { PROFILES_TEXT } from '../profiles/text';
import { isOlderCompanion, offersUpdates, readUpdate } from '@src/projects/companionUpdate';
import { memoryOwnBrowser } from '@src/projects/ownBrowser';
import { CompanionInstallLink, companionInstallCommand, companionUpdateCommand } from '@src/shared/companionInstall';
import { Button } from '@workspace/ui/button';
import { useCallback, useEffect, useState } from 'react';
import type { ConnectionStatus, ProjectBackend } from '@src/projects/backend';
import type { OwnBrowser } from '@src/projects/ownBrowser';
import type { ReactElement, ReactNode } from 'react';

export interface ConnectionBarProps {
  backend: ProjectBackend;
  status: ConnectionStatus;
  /** What the page knows of this browser: its name and which one it is; absent: neither. */
  own?: OwnBrowser | undefined;
  /** «Set up the companion» while no companion is connected or set up; absent: none. */
  setUp?: ReactNode;
}

/** Seconds until the next automatic try, counted down while `not-running`. */
const useSecondsTo = (at: number | undefined): number | null => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (at === undefined) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [at]);
  return at === undefined ? null : Math.max(0, Math.ceil((at - now) / 1000));
};

export const ConnectionBar = ({ backend, status, own: given, setUp }: ConnectionBarProps): ReactElement | null => {
  const [asked, setAsked] = useState<'asking' | 'denied' | null>(null);
  const [unknown] = useState(() => memoryOwnBrowser());
  const own = given ?? unknown;
  const seconds = useSecondsTo(status.state === 'not-running' ? status.retryAt : undefined);
  const listen = useCallback(
    (onEvent: (event: { name: string; data?: unknown }) => void) => backend.subscribe(null, onEvent),
    [backend],
  );
  const readUpdateNow = useCallback(
    () => (offersUpdates(backend.capabilities().methods) ? readUpdate(backend) : Promise.resolve(null)),
    [backend],
  );
  const restart = useCompanionRestart(listen, readUpdateNow, status);
  const updating =
    restart?.phase === 'updating' && (status.state === 'reconnecting' || status.state === 'not-running')
      ? restart.to
      : null;
  const ended =
    restart && restart.phase !== 'updating' ? (
      <span className="kit-projects-part-hint" data-update-ended={restart.phase} role="status">
        {restart.phase === 'updated' ? TEXT.updated(restart.to) : TEXT.notUpdated(restart.to, restart.running)}
      </span>
    ) : null;

  const connect = (): void => {
    setAsked('asking');
    // Straight from the click: Chrome takes a permission request only inside the user's gesture.
    void backend.requestPermission().then(granted => setAsked(granted ? null : 'denied'));
  };

  const checkAgain = (
    <Button size="sm" variant="outline" disabled={status.connecting} onClick={() => backend.retry()}>
      {TEXT.checkAgain}
    </Button>
  );
  const detail = status.detail ? (
    <span className="kit-projects-part-hint">{TEXT.said(printable(status.detail))}</span>
  ) : null;
  // What is open stays: until it is back by itself (`not-running`), or until it is connected again.
  const heldHint = status.held ? (
    <span className="kit-projects-part-hint" data-held="">
      {status.state === 'not-running' ? TEXT.heldWhileAway : TEXT.heldUntilConnected}
    </span>
  ) : null;

  const install = (
    <CompanionInstallLink className="kit-projects-part-hint" label={TEXT.installLink} windows={TEXT.installWindows} />
  );

  const { demo, methods, profileNameChars } = backend.capabilities();
  const older = !demo && isOlderCompanion(methods);
  const updateCommand = older ? companionUpdateCommand(methods, companionInstallCommand()) : undefined;
  const version = !status.companion ? null : older ? (
    <>
      <span data-companion-older="">{TEXT.olderCompanion(printable(status.companion))}</span>
      {updateCommand ? <code className="kit-projects-command">{updateCommand}</code> : install}
    </>
  ) : (
    <span className="kit-projects-part-hint">{TEXT.connected(status.companion)}</span>
  );
  const ownName = !demo && status.profile ? <OwnNameHere own={own} status={status} limit={profileNameChars} /> : null;

  let body: ReactElement | null = null;
  switch (updating === null ? status.state : 'updating') {
    case 'updating':
      body = (
        <span data-updating="" role="status">
          {TEXT.updating(updating ?? '')}
        </span>
      );
      break;
    case 'no-permission':
      // Allowed while the worker ran: it restarts the extension to connect, or Chrome is to restart (connection.ts).
      if (status.restart) {
        body = (
          <span data-restart={status.restart} role="status">
            {status.restart === 'extension' ? TEXT.restarting : TEXT.restartBrowser}
          </span>
        );
        break;
      }
      body = (
        <>
          {!backend.capabilities().demo && <span>{TEXT.noDemo.notConnected}</span>}
          {!backend.capabilities().demo && install}
          <Button size="sm" disabled={asked === 'asking' || status.connecting} onClick={connect}>
            {TEXT.connect}
          </Button>
          {setUp}
          {asked === 'asking' && <span className="kit-projects-part-hint">{TEXT.connectAsked}</span>}
          {asked === 'denied' && <span className="kit-projects-part-hint">{TEXT.connectDenied}</span>}
          {heldHint}
        </>
      );
      break;
    case 'not-installed':
      body = (
        <>
          <span>{TEXT.notInstalled}</span>
          {install}
          {setUp}
          {detail}
          {heldHint}
          {checkAgain}
        </>
      );
      break;
    case 'not-running':
      body = (
        <>
          <span>{status.system === 'refused' ? TEXT.systemRefused : status.held ? TEXT.stopped : TEXT.notRunning}</span>
          <code className="kit-projects-command">{TEXT.notRunningCommand}</code>
          {heldHint}
          {seconds !== null && <span className="kit-projects-part-hint">{TEXT.retryIn(seconds)}</span>}
          {detail}
          {checkAgain}
        </>
      );
      break;
    case 'version-mismatch':
      body = (
        <>
          <span>{status.update === 'extension' ? TEXT.updateExtension : TEXT.updateCompanion}</span>
          {detail}
          {heldHint}
          {checkAgain}
        </>
      );
      break;
    case 'reconnecting':
      body = <span>{TEXT.reconnecting}</span>;
      break;
    case 'not-initialised':
      body = (
        <>
          <span>{TEXT.notInitialised}</span>
          <code className="kit-projects-command" data-command="">
            {TEXT.notInitialisedCommand}
          </code>
          {setUp}
          {checkAgain}
        </>
      );
      break;
    case 'profile-choice':
      body = (
        <>
          <ProfileChoice
            caller={backend}
            own={own}
            status={status}
            limit={profileNameChars}
            onEvent={listen}
            retry={backend.retry}
          />
          {heldHint}
        </>
      );
      break;
    case 'profile-unavailable':
      body = (
        <>
          <span className="kit-projects-note" data-tone="error" role="alert">
            {PROFILES_TEXT.unavailable}
          </span>
          <code className="kit-projects-command">{TEXT.notRunningCommand}</code>
          {heldHint}
          {checkAgain}
        </>
      );
      break;
    case 'ready-empty':
      body = (
        <>
          {version}
          {ownName}
          {ended}
          {checkAgain}
        </>
      );
      break;
    default:
      body =
        status.companion || ended ? (
          <>
            {version}
            {ownName}
            {ended}
          </>
        ) : null;
  }
  return (
    <div
      className="kit-projects-connection"
      role="group"
      aria-label={TEXT.connectionLabel}
      data-state={status.state}
      data-connecting={status.connecting ? '' : undefined}>
      {status.connecting && status.state !== 'reconnecting' && updating === null && !status.restart && (
        <span className="kit-projects-part-hint" role={status.system && 'status'}>
          {status.system === 'asking' ? TEXT.systemAsks : TEXT.connecting}
        </span>
      )}
      {body}
    </div>
  );
};
