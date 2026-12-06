/**
 * Seam `TerminalKeepAlive` (AGENTS.md, "Replaceable Behavior") — whether the main page keeps the Terminal section
 * mounted, hidden, while another section of the same Chrome tab is shown (step 25, §5.10). Today the main page mounts a
 * section by the address (app/Shell.tsx): gone to Projects in the same tab, the person unloads the terminal page, and
 * nothing reads the programs' signals. The default, `whileNotifying`: with the edition's `terminalAttention` and at
 * least one channel outside the terminal's own tab on (the title's count, the button's, the notification over the
 * pages, a system notification, the sound), the section once opened in this Chrome tab stays mounted and hidden; the
 * main page tells the terminal page `terminal/shown`. `never`: as before step 25.
 */
import { notifiesOutside } from './settings';
import type { TerminalAttentionSettings } from './settings';

export interface KeepAliveContext {
  /** The edition's `terminalAttention`. */
  attention: boolean;
  settings: TerminalAttentionSettings;
}

export interface TerminalKeepAlive {
  /** Whether the section, once opened, stays mounted behind another section. */
  keep(context: KeepAliveContext): boolean;
}

/** The default: while the terminal notifies outside its own tab (Pro). */
export const whileNotifying: TerminalKeepAlive = {
  keep: ({ attention, settings }) => attention && notifiesOutside(settings),
};

/** As before step 25: the section goes with its address. */
export const neverKept: TerminalKeepAlive = { keep: () => false };
