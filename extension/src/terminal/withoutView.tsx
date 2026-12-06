/**
 * Sessions without a view: those the companion has that no pane of this workspace shows — closed with «keep», left by
 * a Chrome tab that closed, open in another tab, or started in a terminal with `devtab run`. Over the workspace a strip
 * says how many there are; a click lists them — the title, when it started, running or how it exited, whether another
 * tab shows it — with «Open» (a new tab of the workspace attached to it) and «End» (only while the terminal is allowed,
 * and only a session of the page). While the terminal only watches, the same list chooses the session of a new pane;
 * with none, the person learns how to start one. The list follows `terminal.changed` and is read again when it opens.
 *
 * What «Open» may bring back is the edition's (./sessions.ts, `terminalRestoreAfterClose`): the page shows a session
 * its place's quiet line instead of attaching it where restoring is Pro's.
 *
 * Step 23: when programs still run in sessions nobody shows, the strip says how many (the time limit will end them
 * all the same); under the list, «All sessions» opens the sessions' place (./sessionsPlace.tsx).
 */
import { TERMINAL_TEXT } from './text';
import { formatDateTime } from '../i18n/format';
import { useEffect, useRef } from 'react';
import type { TerminalSession } from './backend/types';
import type { ReactElement } from 'react';

const T = TERMINAL_TEXT.sessions;

export interface WithoutViewProps {
  sessions: readonly TerminalSession[];
  /** «End» only while the terminal is allowed. */
  allow: boolean;
  /** The pane of `watch` waiting for its session (null: none). */
  choosing: number | null;
  open: boolean;
  onToggle(open: boolean): void;
  onOpen(session: TerminalSession, pane?: number): void;
  onEnd(session: string): void;
  onRefuse(pane: number): void;
  /** «All sessions»: the sessions' place (step 23); absent, no such link. */
  onAll?(): void;
}

const SessionList = ({
  sessions,
  allow,
  onOpen,
  onEnd,
}: {
  sessions: readonly TerminalSession[];
  allow: boolean;
  onOpen(session: TerminalSession): void;
  onEnd(session: string): void;
}): ReactElement => (
  <ul className="terminal-sessions-list">
    {sessions.map(session => (
      <li key={session.session} data-session={session.session}>
        <span className="terminal-session-about">
          <span className="terminal-session-title">{session.title}</span>
          <span className="terminal-small">
            {T.started(formatDateTime(session.startedMs, { timeStyle: 'short' }))} ·{' '}
            {session.state === 'running' ? T.running : T.exited(session.code ?? 0)}
            {session.viewers > 0 && <> · {T.elsewhere}</>}
          </span>
        </span>
        <span className="terminal-session-actions">
          <button type="button" className="terminal-button" data-size="small" onClick={() => onOpen(session)}>
            {T.open}
          </button>
          {allow && session.origin === 'page' && (
            <button type="button" className="terminal-button" data-size="small" onClick={() => onEnd(session.session)}>
              {T.end}
            </button>
          )}
        </span>
      </li>
    ))}
  </ul>
);

/** Over a new pane of `watch`: which session it shows. */
const Chooser = ({
  pane,
  sessions,
  onOpen,
  onRefuse,
}: {
  pane: number;
  sessions: readonly TerminalSession[];
  onOpen(session: TerminalSession, pane: number): void;
  onRefuse(pane: number): void;
}): ReactElement => {
  const cancel = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (sessions.length === 0) cancel.current?.focus();
  }, [sessions.length]);
  // Esc anywhere in the choice refuses it.
  useEffect(() => {
    const element = box.current;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onRefuse(pane);
    };
    element?.addEventListener('keydown', onKeyDown);
    return () => element?.removeEventListener('keydown', onKeyDown);
  }, [onRefuse, pane]);
  return (
    <div ref={box} className="terminal-chooser" data-terminal-chooser={pane}>
      <div className="terminal-chooser-body" role="group" aria-label={T.chooseTitle}>
        <p className="terminal-standin-title">{T.chooseTitle}</p>
        {sessions.length === 0 ? (
          <>
            <p>{TERMINAL_TEXT.section.watchEmpty}</p>
            <p>
              <code>{TERMINAL_TEXT.commands.run}</code>
            </p>
          </>
        ) : (
          <SessionList sessions={sessions} allow={false} onOpen={s => onOpen(s, pane)} onEnd={() => undefined} />
        )}
        <button ref={cancel} type="button" className="terminal-button" onClick={() => onRefuse(pane)}>
          {T.cancel}
        </button>
      </div>
    </div>
  );
};

export const WithoutView = ({
  sessions,
  allow,
  choosing,
  open,
  onToggle,
  onOpen,
  onEnd,
  onRefuse,
  onAll,
}: WithoutViewProps): ReactElement | null => {
  if (choosing !== null) return <Chooser pane={choosing} sessions={sessions} onOpen={onOpen} onRefuse={onRefuse} />;
  if (sessions.length === 0) return null;
  // Sessions of the page nobody shows with a program still running in them (step 23).
  const running = sessions.filter(
    s => s.origin === 'page' && s.state === 'running' && s.viewers === 0 && s.busy,
  ).length;
  return (
    <div className="terminal-sessions" data-terminal-without-view={sessions.length}>
      <button
        type="button"
        className="terminal-link"
        aria-expanded={open}
        onClick={() => onToggle(!open)}
        onKeyDown={event => {
          if (event.key === 'Escape' && open) onToggle(false);
        }}>
        {running > 0 ? T.withoutViewRunning(sessions.length, running) : T.withoutView(sessions.length)}
      </button>
      {open && (
        <div className="terminal-sessions-panel">
          <SessionList
            sessions={sessions}
            allow={allow}
            onOpen={session => {
              onToggle(false);
              onOpen(session);
            }}
            onEnd={onEnd}
          />
          {onAll && (
            <p className="terminal-sessions-all">
              <button
                type="button"
                className="terminal-link"
                data-all-sessions=""
                onClick={() => {
                  onToggle(false);
                  onAll();
                }}>
                {T.allSessions}
              </button>
            </p>
          )}
        </div>
      )}
    </div>
  );
};
