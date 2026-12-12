/**
 * The sessions' place (step 23, `#/terminal/sessions`): in place of the workspace, every session the companion has —
 * those this workspace shows, those another tab shows, those without a view and how long they have left, the person's
 * sessions to watch, the exited ones — in the order they started, with what can be done to each: «Show» (the pane of
 * this workspace), «Attach» (a new tab of the workspace on it), «End» (a running session of the page, while the
 * terminal is allowed). Over the list, how long a session without a view lives (`lostAfterMs`, with the way to change
 * it in Settings → Terminal) and «End all without a view»; while the terminal only watches, the line that ending needs
 * it allowed. The page reads the state when the place opens, on each `terminal.changed` and once a minute while it is
 * open (./section.tsx), so «ends in …» moves on.
 *
 * One session, many views (specs/project-panels.md): the Terminal section and each project's terminal panel are views of
 * the companion's one pool. A row says where else a session is shown («Shown in Terminal», «Shown in repo»), where the
 * shell was opened («from repo»), with «Go to …» there; «Attach» adds this view, the other stays — the line over the
 * list says so, and that ending a session closes it everywhere.
 *
 * Bringing back a session of the page that no tab shows is Pro's (`terminalRestoreAfterClose`, D81): without it its
 * «Attach» is off and the place's quiet Pro line is under the list; watching the person's sessions and «Show» are the
 * same in both. The place draws; what a button does is the section's.
 */
import { durationWords, fromNowWords, momentWords } from './lostTime';
import { TERMINAL_TEXT } from './text';
import { samePlace } from './views';
import { richText } from '../app/start/richText';
import { ProNotice } from '../proNotice/ProNotice';
import { useEffect, useRef } from 'react';
import type { TerminalSession, TerminalState } from './backend/types';
import type { ViewPlace, ViewsSeen } from './views';
import type { ReactElement, ReactNode } from 'react';

const T = TERMINAL_TEXT.sessionsPlace;

/** How a row stands: what the place says of its view. */
export type PlaceRowState = 'here' | 'elsewhere' | 'without-view' | 'person' | 'exited';

export interface SessionsPlaceProps {
  /** The companion's state as last read (null: not read yet). */
  state: TerminalState | null;
  position: 'allow' | 'watch';
  /** The sessions this workspace shows, each with its pane. */
  shownHere: ReadonlyMap<string, number>;
  /** Where the other views show the sessions and where the shells started (null: not known — «another tab»). */
  views?: ViewsSeen | null;
  /** Where this page is. */
  here?: ViewPlace;
  /** «Go to …»: another view's place. */
  onGo?(place: ViewPlace): void;
  /** The wall clock when the state was read (the times are said from it). */
  now: number;
  /** The edition's `terminalRestoreAfterClose`: whether a session of the page no tab shows can be attached. */
  restoreAfterClose: boolean;
  onBack(): void;
  onShow(session: string): void;
  onAttach(session: TerminalSession): void;
  onEnd(session: TerminalSession): void;
  onEndAll(sessions: readonly TerminalSession[]): void;
  /** «Change it»: the time limit's setting in Settings → Terminal. */
  onChange(): void;
}

/** The sessions worth a row: running, or exited with a code (a record whose code nobody knows is not). */
export const placeSessions = (state: TerminalState | null): TerminalSession[] =>
  (state?.sessions ?? [])
    .filter(s => s.state === 'running' || typeof s.code === 'number')
    .sort((a, b) => a.startedMs - b.startedMs);

export const rowState = (session: TerminalSession, shownHere: ReadonlyMap<string, number>): PlaceRowState => {
  if (shownHere.has(session.session)) return 'here';
  if (session.state === 'exited') return 'exited';
  if (session.origin === 'person') return 'person';
  return session.viewers > 0 ? 'elsewhere' : 'without-view';
};

/** A view's place in a row's words. */
const placeWords = (place: ViewPlace): string =>
  place.kind === 'terminal' ? T.shownInTerminal : T.shownInProject(place.name);

const Row = ({
  session,
  row,
  props,
}: {
  session: TerminalSession;
  row: PlaceRowState;
  props: SessionsPlaceProps;
}): ReactElement => {
  const { position, now, restoreAfterClose } = props;
  // The other views' places, not this one (a second tab of the same place is «another tab»).
  const elsewhere = (props.views?.shown.get(session.session) ?? []).filter(
    p => !props.here || !samePlace(p, props.here),
  );
  const from = props.views?.started.get(session.session);
  const goTo = row === 'elsewhere' ? elsewhere[0] : undefined;
  const status = session.state === 'running' ? T.running : T.exitedCode(session.code ?? 0);
  let view: string;
  let when: ReactNode;
  switch (row) {
    case 'here':
      view = T.here;
      break;
    case 'elsewhere':
      view = elsewhere.length > 0 ? elsewhere.map(placeWords).join(', ') : T.elsewhere;
      break;
    case 'person':
      view = T.person;
      break;
    case 'exited':
      view = T.exited(session.code ?? 0);
      break;
    case 'without-view':
      view = T.withoutView(momentWords(session.withoutViewSinceMs ?? session.startedMs, now));
  }
  if (row === 'without-view') {
    const ends = session.endsAtMs;
    if (typeof ends === 'number') {
      const at = fromNowWords(ends, now);
      // A program runs in it: the time limit will not spare it, and the person sees that ahead.
      when = session.busy ? (
        <span className="terminal-place-warning" data-running-ends="">
          {T.runningEnds(session.title, at)}
        </span>
      ) : (
        T.endsAt(at)
      );
    } else when = props.state?.lostAfterMs === null ? T.kept : T.started(momentWords(session.startedMs, now));
  } else when = T.started(momentWords(session.startedMs, now));
  // Bringing back a session of the page no tab shows is Pro's; watching the person's is not.
  const attachable = restoreAfterClose || session.origin !== 'page' || session.viewers > 0;
  const endable = position === 'allow' && session.origin === 'page' && session.state === 'running';
  return (
    <li data-session={session.session} data-place-row={row}>
      <span className="terminal-place-what">
        <span className="terminal-session-title">{session.title}</span>
        <span className="terminal-small"> · {status}</span>
        {from?.kind === 'project' && (
          <span className="terminal-small" data-started-in={from.project}>
            {' · '}
            {T.startedIn(from.name)}
          </span>
        )}
      </span>
      <span className="terminal-place-view">{view}</span>
      <span className="terminal-place-when terminal-small">{when}</span>
      <span className="terminal-session-actions">
        {row === 'here' ? (
          <button
            type="button"
            className="terminal-button"
            data-size="small"
            onClick={() => props.onShow(session.session)}>
            {T.show}
          </button>
        ) : (
          <button
            type="button"
            className="terminal-button"
            data-size="small"
            disabled={!attachable}
            data-pro={attachable ? undefined : 'terminalRestoreAfterClose'}
            onClick={() => props.onAttach(session)}>
            {T.attach}
          </button>
        )}
        {goTo && props.onGo && (
          <button
            type="button"
            className="terminal-button"
            data-size="small"
            data-go={goTo.kind === 'terminal' ? 'terminal' : goTo.project}
            onClick={() => props.onGo?.(goTo)}>
            {goTo.kind === 'terminal' ? T.goTerminal : T.goProject(goTo.name)}
          </button>
        )}
        {endable && (
          <button type="button" className="terminal-button" data-size="small" onClick={() => props.onEnd(session)}>
            {T.end}
          </button>
        )}
      </span>
    </li>
  );
};

export const SessionsPlace = (props: SessionsPlaceProps): ReactElement => {
  const { state, position, shownHere, restoreAfterClose } = props;
  const back = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  // The keyboard comes to the place as it opens.
  useEffect(() => back.current?.focus(), []);
  // Esc in the place goes back to the terminals (a question open over it takes its own Esc).
  useEffect(() => {
    const element = box.current;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      props.onBack();
    };
    element?.addEventListener('keydown', onKeyDown);
    return () => element?.removeEventListener('keydown', onKeyDown);
  }, [props]);
  const sessions = placeSessions(state);
  const rows = sessions.map(session => ({ session, row: rowState(session, shownHere) }));
  const lost = rows.filter(r => r.row === 'without-view').map(r => r.session);
  const lostAfter = state?.lostAfterMs;
  const locked =
    !restoreAfterClose &&
    rows.some(
      r => r.row === 'without-view' || (r.row === 'exited' && r.session.origin === 'page' && r.session.viewers === 0),
    );
  return (
    <div ref={box} className="terminal-place" data-terminal-place="sessions" role="region" aria-label={T.title}>
      <div className="terminal-place-body">
        <div className="terminal-place-head">
          <h1 className="terminal-standin-title">{T.title}</h1>
          <button ref={back} type="button" className="terminal-button" data-place-back="" onClick={props.onBack}>
            {T.back}
          </button>
        </div>
        {(lostAfter !== undefined || (position === 'allow' && lost.length > 0)) && (
          <div className="terminal-place-line">
            {lostAfter !== undefined && (
              <p data-place-lost-after={lostAfter ?? 'never'}>
                {lostAfter === null ? T.lostNever : T.lostAfter(durationWords(lostAfter))}{' '}
                <button type="button" className="terminal-link" data-place-change="" onClick={props.onChange}>
                  {T.change}
                </button>
              </p>
            )}
            {position === 'allow' && lost.length > 0 && (
              <button
                type="button"
                className="terminal-button"
                data-size="small"
                data-place-end-all={lost.length}
                onClick={() => props.onEndAll(lost)}>
                {T.endAll}
              </button>
            )}
          </div>
        )}
        {/* One session, many views: what Attach does, and what closing and ending do then. */}
        {rows.some(r => r.row !== 'here') && (
          <p className="terminal-place-hint terminal-small" data-place-attach-hint="">
            {T.attachHint}
          </p>
        )}
        {position === 'watch' && (
          <p className="terminal-small" data-place-watch-only="">
            {richText(T.watchOnly(), { command: <code>{TERMINAL_TEXT.commands.allow}</code> })}
          </p>
        )}
        {rows.length === 0 ? (
          <p className="terminal-small" data-place-empty="">
            {T.empty}
          </p>
        ) : (
          <ul className="terminal-place-list">
            {rows.map(({ session, row }) => (
              <Row key={session.session} session={session} row={row} props={props} />
            ))}
          </ul>
        )}
        {locked && (
          <p className="terminal-small" data-pro-line="terminalRestoreAfterClose">
            <ProNotice feature="terminalRestoreAfterClose" place="terminal" />
          </p>
        )}
      </div>
    </div>
  );
};
