/**
 * What Settings → Terminal is given (./TerminalSettings.tsx): the edition's conditions for the tab, the link to the
 * companion's terminal for «Access», the clipboard's permission for «Mouse» and Web Notifications' for «Notifications».
 *
 * The link is the extension's one connection to the companion, seen as Settings → Projects & Companion sees it
 * (src/projects/companionLink.ts: no `nativeMessaging` is asked for here), with the terminal's seam `TerminalBackend`
 * over it as the Terminal section's composition root names it (src/terminal/behaviors.ts). The tests give a fake.
 */
import { companionConnection } from '@src/projects/companionLink';
import { terminalBehaviors } from '@src/terminal/behaviors';
import type { ConnectionStatus } from '@src/projects/backend';
import type { NotificationPermission } from '@src/terminal/attention/notificationPermission';
import type { TerminalBackend } from '@src/terminal/backend/types';
import type { ClipboardPermission } from '@src/terminal/clipboardPermission';

/** What the edition in force lets the tab do (src/edition: `terminalSwitchInPage`, `terminalKeepOnClose`, …). */
export interface TerminalEdition {
  /** The page raises the terminal's position itself (D81); without it, the commands. */
  switchInPage: boolean;
  /** Closing may keep a terminal's sessions; without it, «End the session» holds. */
  keepOnClose: boolean;
  /** A closed tab's sessions come back (D81). */
  restoreAfterClose: boolean;
  /** Notifications about terminals (step 25); absent: the edition leaves them out. */
  attention?: boolean;
}

/** The companion's terminal for the tab's life. */
export interface TerminalLink {
  backend: TerminalBackend;
  /** Asks the connection to connect when it has not; what it is then. */
  start(): Promise<ConnectionStatus>;
  /** Whether this companion offers `terminal.setPosition` (its `welcome.methods`); an older one only shows the commands. */
  canSetPosition(): boolean;
  dispose(): void;
}

/** What a page may give the tab in place of Chrome's (a test's fakes). */
export interface TerminalSettingsSeams {
  link?: () => TerminalLink;
  permission?: ClipboardPermission;
  /** The permission for Web Notifications (step 25). */
  notificationPermission?: NotificationPermission;
}

export const companionTerminalLink = (): TerminalLink => {
  const connection = companionConnection();
  return {
    backend: terminalBehaviors.backend(connection),
    start: () => connection.start(),
    canSetPosition: () => connection.welcome()?.methods.includes('terminal.setPosition') ?? false,
    dispose: () => connection.dispose(),
  };
};
