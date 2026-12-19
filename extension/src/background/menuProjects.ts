/**
 * The toolbar menu's projects when it opens with none (popup-projects-on-open). The menu lists the registry
 * (chrome.storage.local `projects.entities`, src/projects/projectEntities.ts), and until now only the Projects section
 * made it — at its first visit, from the companion's list —, so after a fresh start, in a profile or an unpacked
 * build's copy where the section was never opened, the menu had no project though the companion was connected. With
 * none, the menu asks here (src/shared/menuProjectsWire.ts), and the worker, which holds the extension's one connection
 * (./companion), gets the companion's list — connecting first when the permission is held and nobody asked yet, and
 * trying once more a companion found not installed or not running (a page that comes tries one not running) —, makes
 * the projects of its
 * folders in the registry as the section does at its first visit (the record seeded from the recent list, then each
 * folder no project holds a project of its id, a folder the person detached left alone), and answers how many
 * projects the registry has.
 *
 * Only ever adds: the list speaks here for the folders it names alone, so nothing is taken from a project and no
 * project goes — that stays the section's, with the records a gone project leaves (src/app/projects/
 * useProjectEntities.ts) —, and the demo's projects (demo-projects, D100), which the companion never names, stay as
 * they are. A registry with projects is not touched; one that cannot be read is never written over. Without a
 * companion — no permission, another version, still not installed or not running after the try — the answer is 0 and
 * the menu stays as it is; the try is bounded (`waitMs`), so the answer always comes.
 *
 * At the worker's first run, so the menu's ask that woke the worker reaches its listener. No DOM.
 */
import { realTimers } from '@src/projects/companion/timers';
import { MENU_PROJECTS_QUERY } from '@src/shared/menuProjectsWire';
import type { CompanionHub } from './companion/hub';
import type { ConnectionStatus } from '@src/projects/backend';
import type { Timers } from '@src/projects/companion/timers';
import type { CompanionConnection } from '@src/projects/connection';
import type { ListedFolder, ProjectEntities } from '@src/projects/projectEntities';
import type { RecentProjects } from '@src/projects/recentProjects';

/** How long the menu's ask waits for the companion at most: a relay that cannot reach it says so within 5 s. */
const MENU_PROJECTS_WAIT_MS = 10_000;

/** A connection that stands: the companion's list can be asked for. */
const CONNECTED = new Set(['ready', 'ready-empty', 'not-initialised']);
/**
 * Tried once more when the menu asks: a companion installed or started since the worker last tried. Nobody else tries
 * then — the worker's own retry runs only while a page waits (./companion/hub.ts `attach`).
 */
const TRIED_AGAIN = new Set(['not-installed', 'not-running']);

export interface MenuProjectsDeps {
  runtime: { onMessage: Pick<chrome.runtime.ExtensionMessageEvent, 'addListener'> };
  /** The extension's one connection to the companion (./companion/hub.ts). */
  hub: Pick<CompanionHub, 'start' | 'connection'>;
  entities: Pick<ProjectEntities, 'list' | 'seed' | 'reconcile'>;
  recent: Pick<RecentProjects, 'list'>;
  waitMs?: number;
  timers?: Timers;
  /** Fixed phrases only: never a project, a path or an error. */
  warn?: (what: string) => void;
}

export interface MenuProjects {
  /** Makes the companion's projects when the registry has none; resolves with the registry's count. Never rejects. */
  fill(): Promise<number>;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const settledNow = (status: ConnectionStatus): boolean => !status.connecting && status.state !== 'reconnecting';

/**
 * The connection's state once it settles (no handshake under way, not winning its port back); `nudge` tries it again
 * first, and the state that follows the try is the answer. At `ms` — the state as it is then.
 */
const settled = (connection: CompanionConnection, nudge: boolean, timers: Timers, ms: number) =>
  new Promise<ConnectionStatus>(resolve => {
    let undo = (): void => undefined;
    const done = (status: ConnectionStatus): void => {
      undo();
      timers.clear(timer);
      resolve(status);
    };
    const timer = timers.set(() => done(connection.status()), ms);
    undo = connection.onStatus(status => {
      if (settledNow(status)) done(status);
    });
    if (nudge) connection.retry();
    else if (settledNow(connection.status())) done(connection.status());
  });

export const startMenuProjects = (deps: MenuProjectsDeps): MenuProjects => {
  const timers = deps.timers ?? realTimers;
  const waitMs = deps.waitMs ?? MENU_PROJECTS_WAIT_MS;

  /** `work`, or `fallback` once `waitMs` passed or it failed. */
  const within = <T>(work: () => Promise<T>, fallback: T): Promise<T> =>
    new Promise(resolve => {
      const timer = timers.set(() => resolve(fallback), waitMs);
      work().then(
        value => {
          timers.clear(timer);
          resolve(value);
        },
        () => {
          timers.clear(timer);
          resolve(fallback);
        },
      );
    });

  /** The companion's folders, as its `projects.list` names them; none without a connection that stands. */
  const companionList = async (): Promise<ListedFolder[]> => {
    const { connection } = deps.hub;
    // Once per worker: the permission read, and the companion connected when it is held.
    await deps.hub.start();
    const now = connection.status();
    const status = await settled(connection, !now.connecting && TRIED_AGAIN.has(now.state), timers, waitMs);
    if (!settledNow(status) || !CONNECTED.has(status.state)) return [];
    const client = await connection.client();
    const answer: unknown = await client.call('projects.list', {});
    if (!Array.isArray(answer)) return [];
    return answer.flatMap(row =>
      isObject(row) && typeof row.id === 'string' && typeof row.name === 'string'
        ? [{ id: row.id, name: row.name }]
        : [],
    );
  };

  const fillNow = async (): Promise<number> => {
    const before = await deps.entities.list();
    // Unreadable (another version): never written over. With projects: the menu has them already.
    if (before === null) return 0;
    if (before.length > 0) return before.length;
    const listed = await within(companionList, []);
    if (listed.length === 0) return 0;
    await deps.entities.seed(await deps.recent.list());
    // The list speaks for the folders it names alone: nothing is taken from a project, no project goes.
    const named = new Set(listed.map(folder => folder.id));
    await deps.entities.reconcile(
      listed,
      async () => true,
      folder => named.has(folder),
    );
    return (await deps.entities.list())?.length ?? 0;
  };

  let running: Promise<number> | null = null;
  const fill = (): Promise<number> =>
    (running ??= fillNow()
      .catch(() => {
        deps.warn?.('make the menu’s projects');
        return 0;
      })
      .finally(() => {
        running = null;
      }));

  deps.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
    if (!isObject(message) || message.type !== MENU_PROJECTS_QUERY) return undefined;
    void fill().then(projects => sendResponse({ projects }));
    // The answer comes later: the channel stays open for it.
    return true;
  });

  return { fill };
};
