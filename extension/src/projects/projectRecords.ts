/**
 * What the extension keeps per project, and its removal (docs: specs/project-switching.md §4.3, the open question 6 of
 * specs/project-panels.md closed so): a project removed — on this page, or no longer in the companion's list — leaves
 * no record behind. Its records: the memory (`projects.state.<id>`, ./projectMemory.ts), the bottom panel's tiles
 * (`projects.tiles.<id>` and its localStorage copy, ./tilesMemory.ts), the last visit (`projects.lastSeen.<id>`,
 * ./lastSeen.ts), the terminal panel's layouts (`terminalLayouts.<id>`, src/terminal/layout/store.ts), the mark the
 * person chose (`projects.mark.<id>`, ./projectMarks.ts), and its place in the recent list (./recentProjects.ts). The
 * terminal's sessions are the companion's: they end by its own rules.
 * Its links (`projects.links.<id>`, ./projectLinks/storage.ts) go the same way, by the same code.
 */
import { LAST_SEEN_PREFIX } from './lastSeen';
import { PROJECT_LINKS_PREFIX } from './projectLinks/store';
import { PROJECT_MARK_PREFIX } from './projectMarks';
import { STATE_PREFIX } from './projectMemory';
import { TILES_CACHE_PREFIX, TILES_PREFIX } from './tilesMemory';
import type { RecentProjects } from './recentProjects';

/** The terminal panel's record of a project: `terminalLayouts.` and the id (src/terminal/layout/store.ts). */
const TERMINAL_LAYOUTS_PREFIX = 'terminalLayouts.';

/** The chrome.storage.local prefixes of a project's records, each followed by the project's id. */
export const PROJECT_RECORD_PREFIXES = [
  STATE_PREFIX,
  TILES_PREFIX,
  LAST_SEEN_PREFIX,
  TERMINAL_LAYOUTS_PREFIX,
  PROJECT_MARK_PREFIX,
  PROJECT_LINKS_PREFIX,
] as const;

const PROJECT_ID = /^p_[a-z0-9]{1,32}$/;

export interface ProjectRecordsDeps {
  area: Pick<chrome.storage.StorageArea, 'remove'> & { getKeys?: () => Promise<string[]> };
  win?: Pick<Window, 'localStorage'>;
  recent?: RecentProjects;
}

/** Removes every record of these projects. Never rejects. */
export const forgetProjects = async (deps: ProjectRecordsDeps, ids: readonly string[]): Promise<void> => {
  if (ids.length === 0) return;
  try {
    await deps.area.remove(ids.flatMap(id => PROJECT_RECORD_PREFIXES.map(prefix => prefix + id)));
  } catch {
    // nothing more to lose
  }
  for (const id of ids)
    try {
      deps.win?.localStorage.removeItem(TILES_CACHE_PREFIX + id);
    } catch {
      // a copy only
    }
  await deps.recent?.forget(ids);
};

/**
 * The projects whose records are kept but which the companion no longer lists (`listed`: every id it lists now).
 * Needs the storage's keys (`getKeys`, Chrome 130); without it, nothing is found (a removal on this page still cleans).
 */
export const unlistedProjects = async (
  deps: Pick<ProjectRecordsDeps, 'area' | 'recent'>,
  listed: ReadonlySet<string>,
): Promise<string[]> => {
  const found = new Set<string>();
  try {
    const keys = deps.area.getKeys ? await deps.area.getKeys() : [];
    for (const key of keys)
      for (const prefix of PROJECT_RECORD_PREFIXES)
        if (key.startsWith(prefix)) {
          const id = key.slice(prefix.length);
          if (PROJECT_ID.test(id) && !listed.has(id)) found.add(id);
        }
  } catch {
    // the keys cannot be read: only the recent list below
  }
  for (const { id } of (await deps.recent?.list()) ?? []) if (!listed.has(id)) found.add(id);
  return [...found];
};

/** chrome.storage.local and this page's localStorage, when there are. */
export const chromeProjectRecords = (recent?: RecentProjects): ProjectRecordsDeps | null =>
  typeof chrome !== 'undefined' && chrome.storage?.local
    ? {
        area: chrome.storage.local as ProjectRecordsDeps['area'],
        win: window,
        ...(recent && { recent }),
      }
    : null;
