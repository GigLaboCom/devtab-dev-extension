/**
 * The companion as every page of ours reaches it — the Projects section (./behaviors.ts) and Settings → Projects &
 * Companion: one connection per page (./connection.ts) over Chrome's Native Messaging port, with this installation's
 * number, asking Chrome for the permission only from a click. Settings gets a little more: a way to give the permission
 * back, whether this build shows example projects while no companion is connected (seam `StandIn`), and the page's own
 * settings for files the companion sends (`OpenFilesSettings`) — the same store the Projects section reads — and whether
 * the extension sends its diagnostics to the companion (src/shared/diagnostics/setting.ts), the setting the Projects
 * section follows, and where scratches are kept (./scratch/place.ts, D58), which it follows too.
 *
 * Settings never changes what the companion allows (docs: companion.md §3.3, research/open-with.md §5.3): it reads the
 * companion's `welcome`, `companion.state` and `locations.list` (./companionReport.ts) and shows the command.
 */
import { standIn } from './index';
import { nativeLink } from './companion/link';
import { chromeCompanionInstall } from './companionInstall';
import { createConnection } from './connection';
import { chromeOpenFilesSettings } from './openFiles/settings';
import { chromePermission } from './permission';
import { chromeScratchPlace } from './scratch/place';
import { chromeDiagnosticsSetting } from '../shared/diagnostics/setting';
import type { DiagnosticsSetting } from '../shared/diagnostics/setting';
import type { CompanionConnection } from './connection';
import type { OpenFilesSettingsStore } from './openFiles/settings';
import type { PermissionGate } from './permission';
import type { ScratchPlaceSetting } from './scratch/place';

const extensionVersion = (): string => {
  try {
    return chrome.runtime.getManifest().version;
  } catch {
    return '0.0.0';
  }
};

/** A new connection for one page; nothing is opened until `start()` finds the permission held. */
export const companionConnection = (permission: PermissionGate = chromePermission()): CompanionConnection =>
  createConnection({
    permission,
    openLink: nativeLink,
    extension: extensionVersion(),
    install: chromeCompanionInstall(),
    reload: () => location.reload(),
  });

/** What Settings → Projects & Companion is given. */
export interface CompanionLink {
  connection: CompanionConnection;
  /** Gives Chrome's permission back; true when it was taken. */
  revoke(): Promise<boolean>;
  /** Whether Projects shows example projects while no companion is connected (a build with the demo). */
  examples: boolean;
  /** The page's own settings for a file the companion sends. */
  openFiles: OpenFilesSettingsStore;
  /** «Send diagnostics to the companion». */
  diagnostics: DiagnosticsSetting;
  /**
   * Where scratches are kept (D58), the setting the Projects section follows, and whether this page has Chrome's sync;
   * absent: no such setting is shown.
   */
  scratches?: { place: ScratchPlaceSetting; sync: boolean };
}

export const companionLink = (): CompanionLink => {
  const permission = chromePermission();
  return {
    connection: companionConnection(permission),
    revoke: () => permission.remove?.() ?? Promise.resolve(false),
    examples: standIn.backend !== undefined,
    openFiles: chromeOpenFilesSettings(),
    diagnostics: chromeDiagnosticsSetting(),
    scratches: {
      place: chromeScratchPlace(),
      sync: typeof chrome !== 'undefined' && chrome.storage?.sync !== undefined,
    },
  };
};
