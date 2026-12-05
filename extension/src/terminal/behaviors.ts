/**
 * The composition root of the Terminal section (AGENTS.md, "Replaceable Behavior"): the one place that names the
 * implementation behind each of its seams. The section and its page receive `TerminalBehaviors` and never import an
 * implementation.
 *
 *   TerminalBackend  where the terminal page takes its sessions from (./backend/types.ts): the companion's `terminal.*`
 *                    over the extension's one connection (./backend/companion.ts; the page's connection is
 *                    ./connection.ts); the fake in memory (./backend/fake.ts) is the tests'
 *   TerminalStandIn  what the section is while the terminal is `off` on this computer: `explain` — the section is
 *                    there and says how to turn the terminal on; `hidden` — it is not shown
 *   ShellExitPolicy  what a pane does when its program exited (./policies.ts): `closeOnCleanExit` — code 0 closes it,
 *                    any other code (or none) leaves the last screen and the line with the code; a session that
 *                    exited while its terminal was closed always keeps its line
 *   ClosePolicy      what closing a pane or a tab does to its sessions (./policies.ts): `settingWithPro` — the
 *                    setting `whenClosed` where the edition keeps sessions (`terminalKeepOnClose`), `end` where not
 *
 * `offered` is whether this build offers the terminal at all: whether it is paid or free is the owner's question, and
 * this is its one condition — every edition until he decides.
 */
import { companionTerminal } from './backend/companion';
import { closeOnCleanExit, settingWithPro } from './policies';
import type { CompanionConnection } from '../projects/connection';
import type { TerminalBackend } from './backend/types';
import type { ClosePolicy, ShellExitPolicy } from './policies';

/** Seam `TerminalStandIn`. */
export type TerminalStandIn = 'explain' | 'hidden';

export interface TerminalBehaviors {
  backend: (connection: CompanionConnection) => TerminalBackend;
  offered: boolean;
  standIn: TerminalStandIn;
  shellExit: ShellExitPolicy;
  closePolicy: ClosePolicy;
}

export const terminalBehaviors: TerminalBehaviors = {
  backend: companionTerminal,
  offered: true,
  standIn: 'explain',
  shellExit: closeOnCleanExit,
  closePolicy: settingWithPro,
};
