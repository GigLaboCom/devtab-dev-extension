/**
 * The layout's lines over the workspace, each until the person closes it (×): how long sessions live (once per
 * profile, ./told.ts; the free edition's words say what a reload brings back and what a closed tab's sessions become),
 * that the terminals of the last visit came back (a detached layout taken over), and — without Pro — that the page ended
 * the sessions a closed tab left, with the place's quiet Pro line (seam `ProNotice`), or, in a project's terminal panel,
 * that its terminals came back with new shells and the closed tab's sessions ended (specs/project-switching.md §6.2; it
 * stands in for the free lifetime line there), with the same quiet line; and, in a
 * project's panel opened in a second Chrome tab, that the project's terminals are open in another tab, with «Show them
 * here» (§6.3). Where a closed tab's sessions
 * come back (Pro), the lifetime's line also says the companion's time limit for sessions without a view (step 23).
 */
import { ProNotice } from '../../proNotice/ProNotice';
import { durationWords } from '../lostTime';
import { TERMINAL_TEXT } from '../text';
import type { TerminalSession } from '../backend/types';
import type { ReactElement, ReactNode } from 'react';

const T = TERMINAL_TEXT.layout;

export type LayoutLine =
  /** `lostAfterMs`: the companion's time limit for sessions without a view (step 23; null: never; absent: unknown). */
  | { kind: 'lifetime'; free: boolean; lostAfterMs?: number | null }
  | { kind: 'restored' }
  /** `ended` 0: nothing could be ended (`watch`), the quiet line alone. */
  | { kind: 'closed-tab'; ended: number }
  /** Without Pro, a project's terminal panel: a closed tab's layout came back with new shells. */
  | { kind: 'reshaped' }
  /** A project's terminal panel on a first visit: the sessions another open tab shows for the project. */
  | { kind: 'other-tab'; sessions: readonly TerminalSession[] };

export interface LayoutLinesProps {
  lines: readonly LayoutLine[];
  onDismiss(kind: LayoutLine['kind']): void;
  /** «Show them here» of the line about another tab's sessions; absent: the line has no button. */
  onShowHere?(sessions: readonly TerminalSession[]): void;
}

const words = (line: LayoutLine, onShowHere?: (sessions: readonly TerminalSession[]) => void): ReactNode => {
  switch (line.kind) {
    case 'other-tab':
      return (
        <>
          {T.otherTab}{' '}
          {onShowHere && (
            <button type="button" className="terminal-link" data-show-here="" onClick={() => onShowHere(line.sessions)}>
              {T.showHere}
            </button>
          )}
        </>
      );
    case 'lifetime':
      if (line.free) return T.lifetimeFree;
      return typeof line.lostAfterMs === 'number'
        ? `${T.lifetime} ${T.lifetimeLost(durationWords(line.lostAfterMs))}`
        : T.lifetime;
    case 'restored':
      return T.restored;
    case 'reshaped':
      return (
        <>
          {T.reopenedFree}{' '}
          <span data-pro-line="terminalRestoreAfterClose">
            <ProNotice feature="terminalRestoreAfterClose" place="terminal" />
          </span>
        </>
      );
    case 'closed-tab':
      return (
        <>
          {line.ended > 0 && <>{T.endedFree(line.ended)} </>}
          <span data-pro-line="terminalRestoreAfterClose">
            <ProNotice feature="terminalRestoreAfterClose" place="terminal" />
          </span>
        </>
      );
  }
};

export const LayoutLines = ({ lines, onDismiss, onShowHere }: LayoutLinesProps): ReactElement | null =>
  lines.length === 0 ? null : (
    <>
      {lines.map(line => (
        <div key={line.kind} className="terminal-line" role="status" data-terminal-line={line.kind}>
          <p>{words(line, onShowHere)}</p>
          <button
            type="button"
            className="terminal-dismiss"
            aria-label={T.dismiss}
            title={T.dismiss}
            onClick={() => onDismiss(line.kind)}>
            ×
          </button>
        </div>
      ))}
    </>
  );
