/**
 * What the Terminal section shows around the module's workspace, in the terminal page (seam `TerminalStandIn`'s
 * `explain`): a sentence for each state the workspace cannot be shown in — no companion connected (and the way to
 * Projects, where it is connected), a companion without the terminal, one that cannot tell the page is not sandboxed —;
 * while the terminal is off, how to turn it on; over the workspace in `watch`, the strip that says typing is off; an
 * empty workspace's line or button; and in the workspace's place, why the terminal cannot be drawn (`failure`).
 *
 * Where the terminal needs the companion — none connected, or the terminal off — «Set up the companion» asks the main
 * page for the companion's onboarding, for the terminal (`terminal/onboarding`); «How to install the companion» and «Open
 * Projects» stay.
 *
 * Raising the position from here (`off` → `allow` or `watch`, `watch` → `allow`) is the edition's
 * (`terminalSwitchInPage`, D81): with it, «Allow the terminal», «Only watch sessions I start myself» and «Allow typing»;
 * without it, the commands to run in a terminal, each with «Copy», and one quiet line of seam `ProNotice`. Lowering it is
 * never the edition's: «Turn off» is in both, and asks first when sessions this page opened would end. Commands are
 * shown in the monospaced face; «Copy» writes the clipboard from the click (the page's own writer).
 */
import { TERMINAL_TEXT } from './text';
import { ONBOARDING_TEXT } from '../app/onboarding/text';
import { richText } from '../app/start/richText';
import { ProNotice } from '../proNotice/ProNotice';
import { CompanionInstallLink } from '../shared/companionInstall';
import { useEffect, useRef, useState } from 'react';
import type { TerminalPosition } from './backend/types';
import type { SectionState } from './sectionState';
import type { ReactElement, ReactNode } from 'react';

const T = TERMINAL_TEXT.section;
const COMMANDS = TERMINAL_TEXT.commands;

/** What the section's buttons do: the page's, so the view knows no backend, no clipboard and no parent. */
export interface SectionActions {
  /** Sends the main page to Projects (`terminal/navigate`). */
  openProjects(): void;
  /** Asks the main page for the companion's onboarding, for the terminal (`terminal/onboarding`). */
  setUpCompanion(): void;
  /** Moves the terminal's position (`terminal.setPosition`); rejects with the companion's error. */
  setPosition(position: TerminalPosition): Promise<unknown>;
  /** How many sessions this page opened still run (read when «Turn off» is pressed). */
  pageSessions(): Promise<number>;
  /** Writes a command to the clipboard, from the click. */
  copy(text: string): Promise<void>;
  /** «New terminal» of an empty workspace (its shell comes with the sessions of a later step). */
  newTerminal(): void;
  /** «All sessions» where the terminal cannot be drawn: the sessions' place, which is the page's own DOM. */
  openSessions(): void;
}

/** Why there is no workspace to draw: the browser gives the module no graphics, or the module did not start. */
export type WorkspaceFailure = 'graphics' | 'start';

export interface SectionViewProps {
  state: SectionState;
  /** The edition's `terminalSwitchInPage`: whether the page raises the position itself. */
  switchInPage: boolean;
  /** Whether the workspace shows no session of this page yet. */
  workspaceEmpty: boolean;
  /** The workspace cannot be drawn (null: it can, or it is not known yet). */
  failure: WorkspaceFailure | null;
  actions: SectionActions;
}

/** A command as the person types it, with the button that copies it. */
const Command = ({ command, copy }: { command: string; copy: (text: string) => Promise<void> }): ReactElement => (
  <span className="terminal-command" data-command={command}>
    <code>{command}</code>
    <button
      type="button"
      className="terminal-button"
      data-size="small"
      onClick={() => void copy(command).catch(() => undefined)}>
      {T.copy}
    </button>
  </span>
);

const StandIn = ({ kind, children }: { kind: string; children: ReactNode }): ReactElement => (
  <div className="terminal-standin" data-terminal-state={kind}>
    <div className="terminal-standin-body">{children}</div>
  </div>
);

/** «Set up the companion»: the companion's onboarding, for the terminal — a button where it is the way on, else a link. */
const SetUpCompanion = ({ actions, primary }: { actions: SectionActions; primary: boolean }): ReactElement => (
  <button
    type="button"
    className={primary ? 'terminal-button' : 'terminal-link'}
    {...(primary && { 'data-tone': 'primary' })}
    data-companion-set-up=""
    onClick={actions.setUpCompanion}>
    {ONBOARDING_TEXT.companion.setUp}
  </button>
);

/** The reason a call failed, as the companion said it. */
const reasonOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

const OffWithSwitch = ({ actions }: { actions: SectionActions }): ReactElement => {
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const move = (position: TerminalPosition) => {
    setBusy(true);
    setFailed(null);
    actions
      .setPosition(position)
      .catch((error: unknown) => setFailed(reasonOf(error)))
      .finally(() => setBusy(false));
  };
  return (
    <StandIn kind="off">
      <p className="terminal-standin-title">{T.off}</p>
      <button
        type="button"
        className="terminal-button"
        data-tone="primary"
        disabled={busy}
        onClick={() => move('allow')}>
        {T.allow}
      </button>
      {failed !== null && (
        <p className="terminal-error" role="alert">
          {T.allowFailed(failed)}
        </p>
      )}
      <p>{T.allowMeans}</p>
      <button type="button" className="terminal-link" disabled={busy} onClick={() => move('watch')}>
        {T.allowWatch}
      </button>
      <p className="terminal-small">{richText(T.allowAlso(), { command: <code>{COMMANDS.allow}</code> })}</p>
      <SetUpCompanion actions={actions} primary={false} />
    </StandIn>
  );
};

const OffWithCommands = ({ actions }: { actions: SectionActions }): ReactElement => (
  <StandIn kind="off">
    <p className="terminal-standin-title">{T.off}</p>
    <p>{T.offAllow}</p>
    <Command command={COMMANDS.allow} copy={actions.copy} />
    <p>{T.offMenu}</p>
    <p>{T.offWatch}</p>
    <Command command={COMMANDS.watch} copy={actions.copy} />
    <p>{T.offWarning}</p>
    <SetUpCompanion actions={actions} primary={false} />
    <p className="terminal-small" data-pro-line="terminalSwitchInPage">
      <ProNotice feature="terminalSwitchInPage" place="terminal" />
    </p>
  </StandIn>
);

/** The strip over the workspace while the terminal only watches. */
const WatchStrip = ({ switchInPage, actions }: { switchInPage: boolean; actions: SectionActions }): ReactElement => {
  const [asking, setAsking] = useState<number | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (asking !== null) cancel.current?.focus();
  }, [asking]);
  const move = (position: TerminalPosition) => {
    setFailed(null);
    actions
      .setPosition(position)
      .catch((error: unknown) => setFailed(position === 'allow' ? T.allowFailed(reasonOf(error)) : reasonOf(error)));
  };
  const turnOff = () => {
    void actions.pageSessions().then(count => (count > 0 ? setAsking(count) : move('off')));
  };
  return (
    <div className="terminal-strip" data-terminal-strip="watch">
      <p className="terminal-strip-text">
        {richText(T.watchBanner(), { command: <Command command={COMMANDS.run} copy={actions.copy} /> })}
      </p>
      {asking === null ? (
        <div className="terminal-strip-actions">
          <button type="button" className="terminal-button" onClick={turnOff}>
            {T.turnOff}
          </button>
          {switchInPage && (
            <button type="button" className="terminal-button" onClick={() => move('allow')}>
              {T.allowTyping}
            </button>
          )}
        </div>
      ) : (
        <div className="terminal-strip-actions" role="group" aria-label={T.turnOffQuestion(asking)}>
          <span>{T.turnOffQuestion(asking)}</span>
          <button
            type="button"
            className="terminal-button"
            data-tone="primary"
            onClick={() => {
              setAsking(null);
              move('off');
            }}>
            {T.turnOff}
          </button>
          <button ref={cancel} type="button" className="terminal-button" onClick={() => setAsking(null)}>
            {T.cancel}
          </button>
        </div>
      )}
      {failed !== null && (
        <p className="terminal-error" role="alert">
          {failed}
        </p>
      )}
    </div>
  );
};

/**
 * In the workspace's place: why it cannot be drawn. Sessions the companion runs meanwhile are nowhere on this page, so
 * the way to their place, where they are seen and ended, stands under the words.
 */
const NotDrawn = ({
  failure,
  sessions,
  actions,
}: {
  failure: WorkspaceFailure;
  sessions: number;
  actions: SectionActions;
}): ReactElement => (
  <div className="terminal-empty" data-terminal-failure={failure}>
    <div className="terminal-not-drawn" role="status">
      <p>{failure === 'graphics' ? T.noGraphics : T.notStarted}</p>
      {sessions > 0 && (
        <button type="button" className="terminal-link" onClick={actions.openSessions}>
          {TERMINAL_TEXT.sessions.allSessions}
        </button>
      )}
    </div>
  </div>
);

export const SectionView = ({
  state,
  switchInPage,
  workspaceEmpty,
  failure,
  actions,
}: SectionViewProps): ReactElement | null => {
  switch (state.kind) {
    case 'waiting':
      return null;
    case 'no-companion':
      return (
        <StandIn kind="no-companion">
          <p>{T.noCompanion}</p>
          <p>
            <CompanionInstallLink label={T.installLink} windows={T.installWindows} />
          </p>
          <div className="terminal-standin-actions">
            <SetUpCompanion actions={actions} primary />
            <button type="button" className="terminal-button" onClick={actions.openProjects}>
              {T.openProjects}
            </button>
          </div>
        </StandIn>
      );
    case 'old-companion':
      return (
        <StandIn kind="old-companion">
          <p>{T.oldCompanion}</p>
        </StandIn>
      );
    case 'profile-choice':
      return (
        <StandIn kind="profile-choice">
          <p>{T.profileChoice}</p>
          <div className="terminal-standin-actions">
            <button type="button" className="terminal-button" data-tone="primary" onClick={actions.openProjects}>
              {T.openProjects}
            </button>
          </div>
        </StandIn>
      );
    case 'profile-unavailable':
      return (
        <StandIn kind="profile-unavailable">
          <p>{richText(T.profileUnavailable(), { command: <code>{COMMANDS.doctor}</code> })}</p>
        </StandIn>
      );
    case 'unsafe-peer':
      return (
        <StandIn kind="unsafe-peer">
          <p>{richText(T.unsafePeer(), { command: <code>{COMMANDS.doctor}</code> })}</p>
        </StandIn>
      );
    case 'off':
      return switchInPage ? <OffWithSwitch actions={actions} /> : <OffWithCommands actions={actions} />;
    case 'watch':
      return (
        <>
          <WatchStrip switchInPage={switchInPage} actions={actions} />
          {failure !== null && <NotDrawn failure={failure} sessions={state.sessions} actions={actions} />}
          {failure === null && workspaceEmpty && state.sessions === 0 && (
            <div className="terminal-empty" data-terminal-empty="watch">
              <p>{T.watchEmpty}</p>
            </div>
          )}
        </>
      );
    case 'allow':
      if (failure !== null) return <NotDrawn failure={failure} sessions={state.sessions} actions={actions} />;
      return workspaceEmpty ? (
        <div className="terminal-empty" data-terminal-empty="allow">
          <button type="button" className="terminal-button" data-tone="primary" onClick={actions.newTerminal}>
            {T.newTerminal}
          </button>
        </div>
      ) : null;
  }
};
