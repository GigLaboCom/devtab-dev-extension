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
 *
 * `offered` is whether this build offers the terminal at all: whether it is paid or free is the owner's question, and
 * this is its one condition — every edition until he decides.
 */
import { companionTerminal } from './backend/companion';
import type { CompanionConnection } from '../projects/connection';
import type { TerminalBackend } from './backend/types';

/** Seam `TerminalStandIn`. */
export type TerminalStandIn = 'explain' | 'hidden';

export interface TerminalBehaviors {
  backend: (connection: CompanionConnection) => TerminalBackend;
  offered: boolean;
  standIn: TerminalStandIn;
}

export const terminalBehaviors: TerminalBehaviors = {
  backend: companionTerminal,
  offered: true,
  standIn: 'explain',
};
