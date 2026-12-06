/**
 * The layout's lines over the workspace, each until the person closes it (×): how long sessions live (once per
 * profile, ./told.ts; the free edition's words say what a reload brings back and what a closed tab's sessions become),
 * that the terminals of the last visit came back (a detached layout taken over), and — without Pro — that the page ended
 * the sessions a closed tab left, with the place's quiet Pro line (seam `ProNotice`). Where a closed tab's sessions
 * come back (Pro), the lifetime's line also says the companion's time limit for sessions without a view (step 23).
 */
import { ProNotice } from '../../proNotice/ProNotice';
import { durationWords } from '../lostTime';
import { TERMINAL_TEXT } from '../text';
import type { ReactElement, ReactNode } from 'react';

const T = TERMINAL_TEXT.layout;

export type LayoutLine =
  /** `lostAfterMs`: the companion's time limit for sessions without a view (step 23; null: never; absent: unknown). */
  | { kind: 'lifetime'; free: boolean; lostAfterMs?: number | null }
  | { kind: 'restored' }
  /** `ended` 0: nothing could be ended (`watch`), the quiet line alone. */
  | { kind: 'closed-tab'; ended: number };

export interface LayoutLinesProps {
  lines: readonly LayoutLine[];
  onDismiss(kind: LayoutLine['kind']): void;
}

const words = (line: LayoutLine): ReactNode => {
  switch (line.kind) {
    case 'lifetime':
      if (line.free) return T.lifetimeFree;
      return typeof line.lostAfterMs === 'number'
        ? `${T.lifetime} ${T.lifetimeLost(durationWords(line.lostAfterMs))}`
        : T.lifetime;
    case 'restored':
      return T.restored;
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

export const LayoutLines = ({ lines, onDismiss }: LayoutLinesProps): ReactElement | null =>
  lines.length === 0 ? null : (
    <>
      {lines.map(line => (
        <div key={line.kind} className="terminal-line" role="status" data-terminal-line={line.kind}>
          <p>{words(line)}</p>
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
