/**
 * Seam `TerminalViews` (AGENTS.md, "Replaceable Behavior"; specs/project-panels.md in the docs): one companion session,
 * many views. The Terminal section's tab and each project's terminal panel (the Projects section) are workspaces of
 * their own over the companion's one pool of sessions; a session may be shown in several at once («Attach» in the
 * sessions' place adds a view, it does not move the session). The companion does not know which page a view is, nor
 * where a shell started — each page says it here: the sessions it shows and where it is (the Terminal section, or a
 * project with its name), and the shells it opened. The sessions' place reads it back: «Shown in Terminal», «Shown in
 * repo», «from repo», and the way there.
 *
 * The default, `chromeViews`, keeps it in `chrome.storage.session` (it ends with Chrome, as the pages do): one record
 * per workspace (`terminalViews.<workspace>`), so two pages never write the same key, and one per shell a page opened
 * (`terminalStarted.<session>`). A workspace's record counts while a page holds its Web Lock (./layout/holders.ts):
 * a page that went (a project's panel unloaded, a tab closed) says nothing any more, even before its record is removed.
 */
import { pageLocks } from './layout/holders';
import type { WorkspaceHolders } from './layout/holders';

/** Where a view is: the Terminal section, or a project's terminal panel. */
export type ViewPlace = { kind: 'terminal' } | { kind: 'project'; project: string; name: string };

export interface ViewsSeen {
  /** By session: where the other open workspaces show it. */
  shown: ReadonlyMap<string, readonly ViewPlace[]>;
  /** By session: where the shell was opened (a page's own `terminal.open`), when one said so. */
  started: ReadonlyMap<string, ViewPlace>;
}

export interface TerminalViews {
  /** The sessions a workspace shows now (none: its record goes). */
  publish(workspace: string, place: ViewPlace, sessions: readonly string[]): void;
  /** A shell the page opened, and where. */
  started(session: string, place: ViewPlace): void;
  /** What the open workspaces other than `workspace` show, and where the shells started. */
  read(workspace: string): Promise<ViewsSeen>;
}

export const VIEWS_PREFIX = 'terminalViews.';
export const STARTED_PREFIX = 'terminalStarted.';

const placeOf = (raw: unknown): ViewPlace | null => {
  if (!raw || typeof raw !== 'object') return null;
  const v = raw as Record<string, unknown>;
  if (v['kind'] === 'terminal') return { kind: 'terminal' };
  if (v['kind'] === 'project' && typeof v['project'] === 'string' && typeof v['name'] === 'string')
    return { kind: 'project', project: v['project'], name: v['name'] };
  return null;
};

export const samePlace = (a: ViewPlace, b: ViewPlace): boolean =>
  a.kind === b.kind && (a.kind === 'terminal' || (b.kind === 'project' && a.project === b.project));

type Area = Pick<chrome.storage.StorageArea, 'get' | 'set' | 'remove'>;

/** Views kept in a storage area, the open workspaces as `holders` say. */
export const storedViews = (
  area: () => Area,
  holders: Pick<WorkspaceHolders, 'held'> = pageLocks,
  warn: (what: string, error: unknown) => void = () => undefined,
): TerminalViews => {
  // The last sessions written for each workspace: the same list is not written again.
  const written = new Map<string, string>();
  return {
    publish(workspace, place, sessions) {
      const key = `${VIEWS_PREFIX}${workspace}`;
      const value = JSON.stringify({ place, sessions: [...sessions].sort() });
      if (written.get(workspace) === value) return;
      written.set(workspace, value);
      const done =
        sessions.length === 0 ? area().remove(key) : area().set({ [key]: { place, sessions: [...sessions] } });
      done.catch(error => warn('tell the other views what this one shows', error));
    },
    started(session, place) {
      area()
        .set({ [`${STARTED_PREFIX}${session}`]: place })
        .catch(error => warn('tell where a shell started', error));
    },
    async read(workspace) {
      const [all, held] = await Promise.all([area().get(null), holders.held().catch(() => new Set<string>())]);
      const shown = new Map<string, ViewPlace[]>();
      const started = new Map<string, ViewPlace>();
      for (const [key, value] of Object.entries(all)) {
        if (key.startsWith(STARTED_PREFIX)) {
          const place = placeOf(value);
          if (place) started.set(key.slice(STARTED_PREFIX.length), place);
          continue;
        }
        if (!key.startsWith(VIEWS_PREFIX)) continue;
        const id = key.slice(VIEWS_PREFIX.length);
        if (id === workspace || !held.has(id)) continue;
        const record = value as { place?: unknown; sessions?: unknown };
        const place = placeOf(record?.place);
        if (!place || !Array.isArray(record.sessions)) continue;
        for (const session of record.sessions) {
          if (typeof session !== 'string') continue;
          const places = shown.get(session) ?? [];
          if (!places.some(p => samePlace(p, place))) places.push(place);
          shown.set(session, places);
        }
      }
      return { shown, started };
    },
  };
};

/** The default: `chrome.storage.session`, the pages' Web Locks. */
export const chromeViews = (): TerminalViews => storedViews(() => chrome.storage.session);

/** Views of this page alone (tests, a page without the extension's storage). */
export const noViews: TerminalViews = {
  publish: () => undefined,
  started: () => undefined,
  read: async () => ({ shown: new Map(), started: new Map() }),
};
