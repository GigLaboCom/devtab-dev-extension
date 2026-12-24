/**
 * The companion as every page of ours reaches it — the Projects section (./behaviors.ts) and Settings → Projects &
 * Companion: the extension's one connection, which the service worker holds over Chrome's Native Messaging port with
 * this installation's number (src/background/companion), seen through a port of `chrome.runtime`
 * (./relayConnection.ts); the permission is asked for only from a click. Settings gets a little more: a way to give the
 * permission back, whether this build shows example projects while no companion is connected (seam `StandIn`), and the
 * page's own settings for files the companion sends (`OpenFilesSettings`) — the same store the Projects section reads —
 * and whether the extension sends its diagnostics to the companion (src/shared/diagnostics/setting.ts), the setting the
 * Projects section follows, which providers scratches are synced with (./scratch/providers.ts, D59), which it follows
 * too, and the name the person gave this browser profile (./profileName.ts), which the worker says to the companion.
 *
 * Settings never changes what the companion allows (docs: companion.md §3.3, research/open-with.md §5.3): it reads the
 * companion's `welcome`, `companion.state` and `locations.list` (./companionReport.ts) and shows the command.
 */
import { standIn } from './index';
import { COMPANION_PORT } from './companion/relayWire';
import { chromeOpenFilesSettings } from './openFiles/settings';
import { chromePermission } from './permission';
import { chromeProfileName } from './profileName';
import { createRelayConnection } from './relayConnection';
import { chromeScratchProviders } from './scratch/providers';
import { chromeDiagnosticsSetting } from '../shared/diagnostics/setting';
import type { DiagnosticsSetting } from '../shared/diagnostics/setting';
import type { CompanionConnection } from './connection';
import type { OpenFilesSettingsStore } from './openFiles/settings';
import type { PermissionGate } from './permission';
import type { ProfileName } from './profileName';
import type { ScratchProvidersSetting } from './scratch/providers';

/** The page's view of the worker's connection; `start()` asks the worker to connect when it has not. */
export const companionConnection = (permission: PermissionGate = chromePermission()): CompanionConnection =>
  createRelayConnection({ permission, connect: () => chrome.runtime.connect({ name: COMPANION_PORT }) });

/** What Settings → Projects & Companion is given. */
export interface CompanionLink {
  connection: CompanionConnection;
  /** Gives Chrome's permission back; true when it was taken. */
  revoke(): Promise<boolean>;
  /**
   * Chrome's permission as `chrome.permissions` says it, which the «Permission» line follows — not the worker's state:
   * granted while the worker runs, it is held before the worker can connect. Absent: the line follows the state.
   */
  permission?: Pick<PermissionGate, 'contains' | 'onAdded' | 'onRemoved'>;
  /** Whether Projects shows example projects while no companion is connected (a build with the demo). */
  examples: boolean;
  /** The page's own settings for a file the companion sends. */
  openFiles: OpenFilesSettingsStore;
  /** The name of this browser profile, the extension's own. */
  profileName: ProfileName;
  /** «Send diagnostics to the companion». */
  diagnostics: DiagnosticsSetting;
  /**
   * Which providers scratches are synced with (D59), the setting the Projects section follows, and whether this page
   * has Chrome's sync; absent: no such setting is shown.
   */
  scratches?: { providers: ScratchProvidersSetting; sync: boolean };
}

export const companionLink = (): CompanionLink => {
  const permission = chromePermission();
  return {
    connection: companionConnection(permission),
    revoke: () => permission.remove?.() ?? Promise.resolve(false),
    permission,
    examples: standIn.backend !== undefined,
    openFiles: chromeOpenFilesSettings(),
    profileName: chromeProfileName(),
    diagnostics: chromeDiagnosticsSetting(),
    scratches: {
      providers: chromeScratchProviders(),
      sync: typeof chrome !== 'undefined' && chrome.storage?.sync !== undefined,
    },
  };
};
