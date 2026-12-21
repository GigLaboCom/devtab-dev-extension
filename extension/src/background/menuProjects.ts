/**
 * The toolbar menu's projects (popup-projects-on-open; projects-offline-hide, D105). The menu lists the registry
 * (chrome.storage.local `projects.entities`, src/projects/projectEntities.ts), and until now only the Projects section
 * made it — at its first visit, from the companion's list —, so after a fresh start, in a profile or an unpacked
 * build's copy where the section was never opened, the menu had no project though the companion was connected. The
 * menu asks here (src/shared/menuProjectsWire.ts) when it opens with none, and when the worker's word on the connection
 * (./companionReach.ts) says the companion is lost or says nothing yet. The worker, which holds the extension's one
 * connection (./companion), lets the connection settle — connecting first when the permission is held and nobody asked
 * yet, and trying once more a companion found not installed or not running (a page that comes tries one not running) —;
 * with an empty registry it makes the projects of the companion's folders as the section does at its first visit (the
 * record seeded from the recent list, then each folder no project holds a project of its id, a folder the person
 * detached left alone); and once its word on the connection is written it answers how many projects the registry has.
 * The menu then reads the registry and that word again.
 *
 * Makes, never takes away: projects are made here only in an empty registry, and the list speaks for the folders it
 * names alone, so nothing is taken from a project and no project goes. What the companion no longer lists, and what only
 * it holds while it cannot be reached, the menu leaves out by the worker's word (src/projects/companionReach.ts
 * `companionHides`): a project with nothing but the companion's folders and nothing of its own is not shown while the
 * companion is lost, nor once its full list names none of its folders. The registry changes on the Projects page only:
 * there a folder no longer listed leaves every project, and a project left with nothing of its own goes, with «Undo»
 * (src/app/projects/useProjectEntities.ts). The demo's projects (demo-projects, D100), which the companion never names,
 * stay as they are. A registry with projects is not written; one that cannot be read is never written over. Without a
 * companion — no permission, another version, still not installed or not running after the try — nothing is made; the
 * try is bounded (`waitMs`), so the answer always comes.
 *
 * At the worker's first run, so the menu's ask that woke the worker reaches its listener. No DOM.
 */
import { realTimers } from '@src/projects/companion/timers';
import { MENU_PROJECTS_QUERY } from '@src/shared/menuProjectsWire';
import type { CompanionHub } from './companion/hub';
import type { CompanionReachWriter } from './companionReach';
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
  /** The worker's word on the connection (./companionReach.ts): the answer waits until it is written. */
  reach?: Pick<CompanionReachWriter, 'written'>;
  waitMs?: number;
  timers?: Timers;
  /** Fixed phrases only: never a project, a path or an error. */
  warn?: (what: string) => void;
}

export interface MenuProjects {
  /**
   * Lets the connection settle and makes the companion's projects when the registry has none; resolves with the
   * registry's count once the word on the connection is written. Never rejects.
   */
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

  /** The connection once it settles, tried once more when the companion was not installed or not running. */
  const settle = async (): Promise<ConnectionStatus> => {
    const { connection } = deps.hub;
    // Once per worker: the permission read, and the companion connected when it is held.
    await deps.hub.start();
    const now = connection.status();
    return settled(connection, !now.connecting && TRIED_AGAIN.has(now.state), timers, waitMs);
  };

  /** The companion's folders, as its `projects.list` names them; none without a connection that stands. */
  const companionList = async (): Promise<ListedFolder[]> => {
    const status = await settle();
    if (!settledNow(status) || !CONNECTED.has(status.state)) return [];
    const client = await deps.hub.connection.client();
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
    // Unreadable (another version): never written over. With projects: nothing to make — the connection settles for
    // the worker's word alone.
    if (before === null || before.length > 0) {
      await within(settle, null);
      return before?.length ?? 0;
    }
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
      .then(async projects => {
        // The menu reads the word on the connection after the answer: written first, the list read with it.
        const reach = deps.reach;
        if (reach) await within(() => reach.written(), undefined);
        return projects;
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
