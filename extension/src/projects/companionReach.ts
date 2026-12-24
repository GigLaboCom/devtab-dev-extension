/**
 * Whether the companion is within reach, as every page and the toolbar menu see it (projects-offline-hide, D105): one
 * rule over the one connection the service worker holds (./connection.ts, src/background/companion), and what follows
 * from it for the projects the menu and the Projects list show.
 *
 *   connected   the companion answers: `ready`, `ready-empty`, `not-initialised`, `paused`
 *   lost        settled without it: no permission, not installed, not running, another version — and `reconnecting`
 *               for longer than COMPANION_REACH_GRACE_MS
 *   unknown     before the first settled state (a handshake under way, the first attempt): nothing is hidden, so the
 *               lists never flicker; a handshake later on keeps what was decided before
 *
 * The worker writes what it decided to chrome.storage.session (`companion.reach`, src/background/companionReach.ts),
 * with the folders of the companion's last full list (connected, not held, `ready` or `ready-empty`), so the menu knows
 * at once when it opens; a page decides the same from the state its relay hears (src/app/projects/useCompanionReach.ts).
 *
 * What follows (`companionHides`): a project whose folders are all the companion's and which holds nothing of its own
 * (project-entity, D99: made here, named by the person, links, settings of its own — a mark is no such thing) is hidden
 * while the companion is lost, and when its full list names none of them any more. Hidden only: the registry keeps it,
 * and it is back, with what it had, once the companion is. Projects without a folder, with something of their own, or
 * with a stand-in's folder (the demo's, `projects.standInFolders`) stay as they are.
 *
 * Only relative imports of plain modules: the toolbar menu reads this. No DOM.
 */
import { companionAnswers } from './backend';
import type { ConnectionStatus } from './backend';
import type { Timers } from './companion/timers';

/** chrome.storage.session key of what the worker decided. */
export const COMPANION_REACH_KEY = 'companion.reach';
/** chrome.storage.local key of the stand-in's folders (the demo's), written by a Projects page of a build with them. */
export const STAND_IN_FOLDERS_KEY = 'projects.standInFolders';
const RECORD_VERSION = 1;
/** How long `reconnecting` counts as connected still: a companion's server comes back within it as a rule. */
export const COMPANION_REACH_GRACE_MS = 5_000;

export interface CompanionReach {
  /** Whether the companion answers. */
  readonly connected: boolean;
  /** The folders its last full list named while connected; null — no such list now (not connected, not trusted). */
  readonly folders: readonly string[] | null;
}

export const LOST: CompanionReach = { connected: false, folders: null };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(item => typeof item === 'string');

/** The stored record as this version reads it; null — none, of another version or of another shape. */
export const companionReachOf = (raw: unknown): CompanionReach | null => {
  if (!isObject(raw) || raw.version !== RECORD_VERSION || typeof raw.connected !== 'boolean') return null;
  if (raw.folders !== null && !isStrings(raw.folders)) return null;
  return { connected: raw.connected, folders: raw.connected ? (raw.folders as string[] | null) : null };
};

export const companionReachStored = (reach: CompanionReach): Record<string, unknown> => ({
  version: RECORD_VERSION,
  connected: reach.connected,
  folders: reach.connected ? reach.folders : null,
});

/** The stand-in's folders as stored; none — no record, or of another shape. */
export const standInFoldersOf = (raw: unknown): readonly string[] =>
  isObject(raw) && raw.version === RECORD_VERSION && isStrings(raw.folders) ? raw.folders : [];

export const standInFoldersStored = (folders: readonly string[]): Record<string, unknown> => ({
  version: RECORD_VERSION,
  folders: [...folders],
});

/** Within reach: it answers — while it waits for the browser's profile too, with no list to hide anything by. */
const reached = (state: ConnectionStatus['state']): boolean => companionAnswers(state) || state === 'paused';

/** Whether the connection's list now is the companion's whole list: connected, not held, not before its first project. */
export const fullListNow = (status: Pick<ConnectionStatus, 'state' | 'connecting' | 'held'>): boolean =>
  !status.connecting && status.held !== true && (status.state === 'ready' || status.state === 'ready-empty');

export interface CompanionReachTracker {
  /** true — connected, false — lost, null — not known yet. */
  now(): boolean | null;
  /** The connection's state now. */
  feed(status: Pick<ConnectionStatus, 'state' | 'connecting'>): void;
  /** What a record said before this tracker heard a settled state; once it has, nothing. */
  seed(connected: boolean): void;
  dispose(): void;
}

/** Follows the connection's states and says connected or lost by the rule above; `onChange` hears each change. */
export const companionReachTracker = (options: {
  timers: Timers;
  graceMs?: number;
  onChange?: (connected: boolean) => void;
}): CompanionReachTracker => {
  const graceMs = options.graceMs ?? COMPANION_REACH_GRACE_MS;
  let current: boolean | null = null;
  let heard = false;
  let grace: unknown = null;
  const decide = (next: boolean): void => {
    if (current === next) return;
    current = next;
    options.onChange?.(next);
  };
  const stopGrace = (): void => {
    if (grace === null) return;
    options.timers.clear(grace);
    grace = null;
  };
  return {
    now: () => current,
    feed(status) {
      if (status.state === 'reconnecting') {
        // Winning its port back, or reading again after its server restarted: lost once that takes too long.
        grace ??= options.timers.set(() => {
          grace = null;
          heard = true;
          decide(false);
        }, graceMs);
        return;
      }
      // A handshake under way: what was decided stays (nothing yet at the first attempt).
      if (status.connecting) return;
      stopGrace();
      heard = true;
      decide(reached(status.state));
    },
    seed(connected) {
      if (!heard && current === null) decide(connected);
    },
    dispose: stopGrace,
  };
};

/** A project as the rule sees it: what the registry says of it, and whether it holds something of its own. */
export interface ReachProject {
  readonly folders: readonly string[];
  /** Made here, named by the person, links or settings of its own (`projectEntityKeeps`). */
  readonly own: boolean;
}

/**
 * Whether the menu and the Projects list leave the project out now: all its folders the companion's, nothing of its
 * own, and the companion lost — or connected with a full list that names none of its folders. Unknown: never.
 */
export const companionHides = (
  project: ReachProject,
  reach: CompanionReach | null,
  standIn: (folder: string) => boolean,
): boolean => {
  if (!reach || project.own || project.folders.length === 0) return false;
  if (project.folders.some(standIn)) return false;
  if (!reach.connected) return true;
  const listed = reach.folders;
  return listed !== null && !project.folders.some(folder => listed.includes(folder));
};

/** A page's side of the records: the worker's word, and the stand-in's folders for the menu. */
export interface CompanionReachStore {
  /** What the worker decided last; null — nothing yet, or none to read. Never rejects. */
  read(): Promise<CompanionReach | null>;
  /** The stand-in's folders, for the menu (none: the record goes), written only when they changed. Never rejects. */
  standIn(folders: readonly string[]): Promise<void>;
}

/** Over chrome.storage (session for the word, local for the stand-in's folders); absent outside an extension page. */
export const chromeCompanionReachStore = (): CompanionReachStore | undefined => {
  const storage = typeof chrome !== 'undefined' ? chrome.storage : undefined;
  if (!storage?.local) return undefined;
  return {
    read: async () => {
      try {
        return companionReachOf((await storage.session?.get(COMPANION_REACH_KEY))?.[COMPANION_REACH_KEY]);
      } catch {
        return null;
      }
    },
    standIn: async folders => {
      try {
        const before = standInFoldersOf((await storage.local.get(STAND_IN_FOLDERS_KEY))[STAND_IN_FOLDERS_KEY]);
        if (before.join('\n') === folders.join('\n')) return;
        if (folders.length === 0) await storage.local.remove(STAND_IN_FOLDERS_KEY);
        else await storage.local.set({ [STAND_IN_FOLDERS_KEY]: standInFoldersStored(folders) });
      } catch {
        // Not written: the menu treats every folder as the companion's until a page writes it.
      }
    },
  };
};
