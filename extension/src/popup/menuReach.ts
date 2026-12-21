/**
 * Which projects the toolbar menu leaves out while the companion cannot be reached, or no longer lists their folders
 * (projects-offline-hide, D105): the service worker's word on the connection (chrome.storage.session
 * `companion.reach`, src/background/companionReach.ts) over the registry's projects, by the rule the Projects list
 * follows too (../projects/companionReach.ts `companionHides`). A project with nothing but the companion's folders and
 * nothing of its own — made in a page, named by the person, links or settings of its own; a mark is not — is not a row
 * of the menu, nor of «All projects…» and «Save this tab to a project…»; the registry keeps it, and it is back once the
 * companion is. While the companion is lost, one row in their place says so — «Companion not connected» — and opens
 * Settings → Projects & Companion, where the companion is set up and connected (as «Set up the companion» and the
 * Projects page's connection bar lead). No word yet (the worker has not settled since the browser started): nothing is
 * left out, the menu asks the worker (./projectsOnOpen.ts) and draws its rows again with the answer.
 *
 * The demo's folders are the stand-in's (`projects.standInFolders`, written by the Projects page of a build with them):
 * their projects stay, and nothing here names them (Check 19).
 *
 * Only relative imports of plain modules: no React, nothing of the main page. Never rejects.
 */
import { POPUP_TEXT } from './text';
import {
  COMPANION_REACH_KEY,
  STAND_IN_FOLDERS_KEY,
  companionHides,
  companionReachOf,
  standInFoldersOf,
} from '../projects/companionReach';
import { isFolderId, isProjectId } from '../projects/projectId';
import { PROJECT_LINKS_PREFIX, projectLinksOf } from '../projects/projectLinks/store';
import { PROJECT_SETTINGS_PREFIX, projectSettingsRecordOf } from '../projects/projectSettings/settings';
import { openTarget } from '../toolbar/target';
import type { CompanionReach } from '../projects/companionReach';
import type { FromTab } from '../shared/pages';
import type { MenuItem } from './items';

/** «Companion not connected»: the menu's `data-item`. */
export const COMPANION_NOT_CONNECTED_ITEM = 'companion-not-connected';
/** Settings → Projects & Companion: the companion's state, its set-up and «Connect the companion». */
const COMPANION_SETTINGS = '#/settings/projects';

export interface MenuReach {
  /** The worker's word; null — none yet. */
  readonly reach: CompanionReach | null;
  /** The projects the menu leaves out now. */
  readonly hidden: ReadonlySet<string>;
}

export const NO_REACH: MenuReach = { reach: null, hidden: new Set() };

export interface MenuReachDeps {
  local: Pick<chrome.storage.StorageArea, 'get'>;
  /** chrome.storage.session; absent — no word. */
  session?: Pick<chrome.storage.StorageArea, 'get'>;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

interface RegistryRow {
  readonly id: string;
  readonly folders: readonly string[];
  /** Made in a page or named by the person: its own already, whatever else it has. */
  readonly made: boolean;
}

/** The registry's projects as the rule reads them (project-entity's record; a row it cannot read is passed over). */
const registryRowsOf = (raw: unknown): RegistryRow[] => {
  if (!isObject(raw) || raw.version !== 1 || !Array.isArray(raw.projects)) return [];
  return raw.projects.flatMap(row => {
    if (!isObject(row) || !isProjectId(row.id) || !Array.isArray(row.folders)) return [];
    const folders = row.folders.flatMap(folder =>
      isObject(folder) && isFolderId(folder.id) ? [folder.id as string] : [],
    );
    return [{ id: row.id, folders, made: row.made === 'page' || row.named === true }];
  });
};

const valueOf = (area: Pick<chrome.storage.StorageArea, 'get'> | undefined, keys: string[]) =>
  area && keys.length > 0
    ? area.get(keys).then(
        (found): Record<string, unknown> => found ?? {},
        (): Record<string, unknown> => ({}),
      )
    : Promise.resolve<Record<string, unknown>>({});

/** The worker's word and the projects the menu leaves out by it. Never rejects. */
export const readMenuReach = async (deps: MenuReachDeps, registryKey: string): Promise<MenuReach> => {
  const [session, local] = await Promise.all([
    valueOf(deps.session, [COMPANION_REACH_KEY]),
    valueOf(deps.local, [registryKey, STAND_IN_FOLDERS_KEY]),
  ]);
  const reach = companionReachOf(session[COMPANION_REACH_KEY]);
  if (!reach) return NO_REACH;
  const standIn = new Set(standInFoldersOf(local[STAND_IN_FOLDERS_KEY]));
  const isStandIn = (folder: string): boolean => standIn.has(folder);
  // Before the links and the settings: only the ones the rule would leave out if they had nothing of their own.
  const maybe = registryRowsOf(local[registryKey]).filter(
    row => !row.made && companionHides({ folders: row.folders, own: false }, reach, isStandIn),
  );
  const own = await valueOf(
    deps.local,
    maybe.flatMap(row => [PROJECT_LINKS_PREFIX + row.id, PROJECT_SETTINGS_PREFIX + row.id]),
  );
  const hidden = new Set(
    maybe
      .filter(
        row =>
          !((projectLinksOf(own[PROJECT_LINKS_PREFIX + row.id]) ?? []).length > 0) &&
          projectSettingsRecordOf(own[PROJECT_SETTINGS_PREFIX + row.id]) === null,
      )
      .map(row => row.id),
  );
  return { reach, hidden };
};

/** «Companion not connected», in place of the projects left out while the companion is lost; null — none to say. */
export const companionNotConnectedItem = (now: MenuReach): MenuItem | null => {
  if (!now.reach || now.reach.connected || now.hidden.size === 0) return null;
  const opens = { route: COMPANION_SETTINGS };
  return {
    id: COMPANION_NOT_CONNECTED_ITEM,
    get title() {
      return POPUP_TEXT.companionNotConnected;
    },
    opens,
    open: async api => {
      // The current tab, as the menu's other items open from it (./items.ts).
      const [current] = await api.tabs.query({ active: true, currentWindow: true });
      await openTarget(opens, api, current as FromTab | undefined);
    },
  };
};
