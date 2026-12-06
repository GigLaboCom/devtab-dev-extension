/**
 * A system notification through the companion's menu bar program (step 25, §5.9; part A's `terminal.notify`): the
 * companion's own words by default; with «The program's message» and in `allow`, the program's title and text (in
 * `watch` the companion would refuse them, so they are not sent). Only for a pane with a session, and only when the
 * companion offers the method (its `welcome.methods`). What its answer says of the menu bar program is kept for
 * Settings (`terminalNoticesSeen`, ../seen.ts); a click comes back as `terminal.reveal` with the notification's id,
 * which this channel maps back to its pane. Its errors (a rate limit, a session gone) are reported without words.
 */
import { cut, NOTICE_BODY_MAX_CHARS, NOTICE_TITLE_MAX_CHARS } from '../words';
import type { TerminalNotifyParams, TerminalNotified } from '../../../projects/api/types.gen';
import type { TerminalNoticesSeen } from '../seen';
import type { AttentionChannel, AttentionNotice } from './types';

/** The longest a command may have run, as the contract counts it (a week). */
const SECONDS_MAX = 604_800;
/** The notifications whose click still reveals their pane (one seen stays in the system's list). */
export const NOTICES_KEPT = 64;

export interface CompanionNotices {
  offered(): boolean;
  notify(params: TerminalNotifyParams): Promise<TerminalNotified>;
}

export interface CompanionChannel extends AttentionChannel {
  /** The pane a notification of this page was about (a `terminal.reveal`'s `notice`); null: not this page's. */
  paneOf(notice: string): number | null;
}

export interface CompanionChannelDeps {
  backend: CompanionNotices;
  position(): 'allow' | 'watch' | null;
  /** What the setting «In system notifications, show» says. */
  show(): 'generic' | 'program';
  /** Keeps what the companion said of its menu bar program. */
  keep(change: Partial<TerminalNoticesSeen>): void;
  warn(what: string, error: unknown): void;
}

export const paramsOf = (notice: AttentionNotice, program: boolean): TerminalNotifyParams | null => {
  if (notice.session === null) return null;
  const { event } = notice;
  const params: TerminalNotifyParams = { session: notice.session, kind: event.kind };
  if (event.kind === 'waiting' && event.need) params.need = event.need;
  if (event.seconds !== null) params.seconds = Math.min(SECONDS_MAX, Math.max(0, event.seconds));
  if (event.code !== null) params.code = event.code;
  const body = event.text?.body.trim() ?? '';
  if (program && event.text && body !== '')
    params.text = {
      title: cut(event.text.title.trim() || notice.program.trim() || notice.system.title, NOTICE_TITLE_MAX_CHARS),
      body: cut(body, NOTICE_BODY_MAX_CHARS),
    };
  return params;
};

export const companionChannel = (deps: CompanionChannelDeps): CompanionChannel => {
  /** The notifications asked for, by their id: the pane each was about. */
  const notices = new Map<string, number>();
  return {
    tell(notice) {
      const position = deps.position();
      if (!deps.backend.offered() || position === null) return;
      const params = paramsOf(notice, deps.show() === 'program' && position === 'allow');
      if (!params) return;
      deps.backend.notify(params).then(
        answer => {
          notices.set(answer.notice, notice.pane);
          // The oldest go: a click on a notification that old reveals nothing.
          for (const id of notices.keys()) {
            if (notices.size <= NOTICES_KEPT) break;
            notices.delete(id);
          }
          deps.keep({ menuBar: answer.menuBar });
        },
        (error: unknown) => deps.warn('ask the companion for a system notification', error),
      );
    },
    paneOf: notice => notices.get(notice) ?? null,
  };
};
