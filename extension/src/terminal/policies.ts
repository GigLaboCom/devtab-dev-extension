/**
 * The terminal page's two seams over a pane's end (AGENTS.md, "Replaceable Behavior"), apart from the code that uses
 * them (./sessions.ts) so the composition root (./behaviors.ts), which the main page imports too, names them without
 * pulling the sessions' code into it.
 *
 *   ShellExitPolicy  what a pane does when its program exited
 *   ClosePolicy      what closing a pane or a tab of the terminal does to its sessions
 */
import type { TerminalSettings } from './settings';

/** Seam `ShellExitPolicy`: what a pane does when its program exited. */
export type ShellExitPolicy = (exit: { code: number | null; whileClosed: boolean }) => 'close' | 'line';

/** The default: code 0 closes the pane; another code — and a program that exited while the terminal was closed — the line. */
export const closeOnCleanExit: ShellExitPolicy = ({ code, whileClosed }) =>
  code === 0 && !whileClosed ? 'close' : 'line';

/** Seam `ClosePolicy`: what closing a pane or a tab of the terminal does to its sessions. */
export type ClosePolicy = (input: {
  whenClosed: TerminalSettings['whenClosed'];
  keepOnClose: boolean;
}) => TerminalSettings['whenClosed'];

/** The default: the setting with Pro (`terminalKeepOnClose`), `end` without it (the stored `keep` is kept, not applied). */
export const settingWithPro: ClosePolicy = ({ whenClosed, keepOnClose }) => (keepOnClose ? whenClosed : 'end');
