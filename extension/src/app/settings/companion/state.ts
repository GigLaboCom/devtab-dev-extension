/**
 * The companion's connection said in one sentence, and the command that moves it forward: what Settings → Projects &
 * Companion shows in its connection row (./CompanionSettings.tsx) and the companion's onboarding on its cards
 * (src/app/onboarding/companion/) — the same words for the same state in both places.
 */
import { COMPANION_COMMANDS, SETTINGS_TEXT } from '../settingsText';
import type { ConnectionStatus } from '@src/projects/backend';

const T = SETTINGS_TEXT.companion;

/**
 * The states with a companion connected (set up or not); while it waits for the browser's profile it reports its own
 * settings and updates all the same.
 */
export const CONNECTED: ReadonlySet<ConnectionStatus['state']> = new Set([
  'ready',
  'ready-empty',
  'not-initialised',
  'profile-choice',
  'profile-unavailable',
  'paused',
]);

/**
 * The state in one sentence; `examples`: the build shows example projects while none is connected; `updatingTo`: the
 * version the companion restarts into, while it does.
 */
export const connectionSentence = (status: ConnectionStatus, examples: boolean, updatingTo: string | null): string => {
  if (updatingTo !== null && (status.state === 'reconnecting' || status.state === 'not-running'))
    return T.updating(updatingTo);
  if (status.system === 'asking') return T.systemAsks;
  switch (status.state) {
    case 'no-permission':
      // Allowed while the worker ran: the extension restarts to connect, or, when that did not help, Chrome does.
      if (status.restart === 'extension') return T.restarting;
      if (status.restart === 'browser') return T.restartBrowser;
      return status.connecting ? T.connecting : examples ? T.noPermissionExamples : T.noPermission;
    case 'not-installed':
      return T.notInstalled;
    case 'not-running':
      return status.system === 'refused' ? T.systemRefused : T.notRunning;
    case 'version-mismatch':
      return status.update === 'extension' ? T.versionExtension : T.versionCompanion;
    case 'reconnecting':
      return T.reconnecting;
    case 'not-initialised':
      return T.notInitialised;
    case 'profile-choice':
      return T.profileChoice();
    case 'profile-unavailable':
      return T.profileUnavailable;
    default:
      return T.connected;
  }
};

/** The command that moves a state forward, where there is one. */
export const connectionCommand = (status: ConnectionStatus): string | null =>
  status.state === 'not-running' || status.state === 'profile-unavailable'
    ? COMPANION_COMMANDS.problemsCommand
    : status.state === 'not-initialised'
      ? COMPANION_COMMANDS.initCommand
      : null;
