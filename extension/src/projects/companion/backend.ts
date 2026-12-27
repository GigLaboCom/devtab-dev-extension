/**
 * `companionBackend` — the seam `ProjectBackend` (../backend.ts) over the companion (../connection.ts): every call goes
 * to the companion as it is, and the answer comes back in the contract's shape. What the companion can do is what its
 * `welcome` lists: a method it does not list (every write of this stage) is refused here with `unknown-method` and
 * never sent, so the page shows it inactive instead of meeting a failing call.
 *
 * The page subscribes to a project's events through `events.subscribe`; the subscriptions are said again to a new
 * connection after a reconnect, since the companion forgets them with the old one.
 *
 * A companion started again after its server failed (D51) answers at once but holds its server back for a moment
 * (a pause that grows with failures in a row), answering `server-restarting {retryAfterMs}` meanwhile, and says
 * nothing when the server is ready. What the page reads right after the new `hello` would fail then; so a read —
 * never a write — is asked again after the time the companion names, for at most `SERVER_WAIT_MS` in all.
 */
import { companionServes } from '../backend';
import { CompanionError, isCompanionError } from '../types';
import type { CallOptions, Capabilities, ConnectionState, ProjectBackend } from '../backend';
import type { CompanionConnection } from '../connection';
import type { CompanionEvent, Method, Params, ProjectId, Result } from '../types';
import type { CompanionClient } from './client';

/** How long, in all, a read waits for a companion whose server is starting again. */
export const SERVER_WAIT_MS = 30_000;

/** Methods that only read: asked again while the companion's server starts again. */
const READS: ReadonlySet<string> = new Set([
  'companion.state',
  'projects.list',
  'project.state',
  'locations.list',
  'profiles.list',
  'tree.list',
  'file.read',
  'files.find',
  'search.start',
  'git.status',
  'git.identity',
  'git.messages',
  'git.outgoing',
  'diff.sides',
  'git.hunks',
  'history.file',
  'history.project',
  'history.group',
  'history.content',
  'openFile.pending',
  'openFile.list',
  'openFile.read',
  'openFile.history',
  'openFile.historyContent',
]);

/** Waits `ms`, or less when the signal aborts. */
const pause = (ms: number, signal?: AbortSignal): Promise<void> =>
  new Promise(resolve => {
    const done = (): void => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener('abort', done, { once: true });
  });

export const companionBackend = (connection: CompanionConnection): ProjectBackend => {
  const listeners = new Map<ProjectId | null, Set<(event: CompanionEvent) => void>>();
  const subscribed = new Set<ProjectId>();
  let told: CompanionClient | null = null;

  const methods = (): readonly Method[] => (connection.welcome()?.methods ?? []) as Method[];
  /** The page size the companion announces, when it does (a companion older than the full `welcome.limits` does not). */
  const announced = (value: number | undefined): number | undefined =>
    Number.isSafeInteger(value) && value! > 0 ? value : undefined;
  const historyPage = (): number | undefined => announced(connection.welcome()?.limits.maxHistoryPage);
  /**
   * The marks of the history, where the companion announces them (`maxMarks`: it serves `marks` in the feeds; one older
   * than them announces neither and is asked for none).
   */
  const historyMarks = (): Capabilities['historyMarks'] => {
    const limits = connection.welcome()?.limits;
    const most = announced(limits?.maxMarks);
    return most === undefined ? undefined : { most, nameChars: announced(limits?.maxMarkNameChars) ?? 100 };
  };
  /**
   * A file's history across the page's renames, where the companion announces it (`maxRenameHops`: it serves `renames`
   * in the feeds; one older than it announces nothing and is never sent the field).
   */
  const historyRenames = (): Capabilities['historyRenames'] => {
    const hops = announced(connection.welcome()?.limits.maxRenameHops);
    return hops === undefined ? undefined : { hops };
  };
  /** The limits of scratches the companion announced, only those it did. */
  const scratchLimits = (): Capabilities['scratchLimits'] => {
    const limits = connection.welcome()?.limits;
    const most = announced(limits?.maxScratches);
    const bytes = announced(limits?.maxScratchBytes);
    const nameChars = announced(limits?.maxScratchNameChars);
    return most === undefined && bytes === undefined && nameChars === undefined
      ? undefined
      : {
          ...(most !== undefined && { most }),
          ...(bytes !== undefined && { bytes }),
          ...(nameChars !== undefined && { nameChars }),
        };
  };
  /** The commit graph's limits the companion announced, only those it did. */
  const graphLimits = (): Capabilities['graphLimits'] => {
    const limits = connection.welcome()?.limits;
    const maxGraphWindow = announced(limits?.maxGraphWindow);
    const graphLongEdgeRows = announced(limits?.graphLongEdgeRows);
    return maxGraphWindow === undefined && graphLongEdgeRows === undefined
      ? undefined
      : {
          ...(maxGraphWindow !== undefined && { maxGraphWindow }),
          ...(graphLongEdgeRows !== undefined && { graphLongEdgeRows }),
        };
  };

  const undoEvents = connection.onEvent(frame => {
    const event = frame as CompanionEvent;
    const heard =
      event.project === null
        ? [...listeners.values()].flatMap(set => [...set])
        : [...(listeners.get(event.project) ?? [])];
    for (const listener of heard)
      try {
        listener(event);
      } catch {
        // One listener's failure spoils no other.
      }
  });

  /** A new connection hears the page's subscriptions again — once it knows the browser's profile: it refuses them before. */
  const resubscribe = (client: CompanionClient): void => {
    if (told === client || !companionServes(connection.status().state)) return;
    const first = told === null;
    told = client;
    if (first) return;
    for (const project of subscribed) void client.call('events.subscribe', { project }).catch(() => undefined);
  };

  return {
    name: 'companion',
    connect: () => connection.start().then(({ state, companion }) => ({ state, ...(companion && { companion }) })),
    capabilities: (): Capabilities => {
      const page = historyPage();
      const scratches = scratchLimits();
      const events = connection.welcome()?.events;
      const graph = graphLimits();
      const marks = historyMarks();
      const renames = historyRenames();
      const profileNameChars = announced(connection.welcome()?.limits.maxProfileNameChars);
      return {
        methods: methods(),
        demo: false,
        ...(events && { events }),
        ...(graph && { graphLimits: graph }),
        ...(page !== undefined && { historyPage: page }),
        ...(scratches && { scratchLimits: scratches }),
        ...(marks && { historyMarks: marks }),
        ...(renames && { historyRenames: renames }),
        ...(profileNameChars !== undefined && { profileNameChars }),
      };
    },
    async call<M extends Method>(method: M, params: Params<M>, options: CallOptions<M> = {}): Promise<Result<M>> {
      const client = await connection.client();
      resubscribe(client);
      if (!methods().includes(method))
        throw new CompanionError('unknown-method', `this companion does not offer ${String(method)}`, {
          method: String(method),
        });
      if (method === 'events.subscribe') subscribed.add((params as { project: ProjectId }).project);
      if (method === 'events.unsubscribe') subscribed.delete((params as { project: ProjectId }).project);
      const ask = (on: CompanionClient): Promise<Result<M>> =>
        on.call(method, params, {
          ...(options.signal && { signal: options.signal }),
          ...(options.onStream && { onStream: options.onStream as (part: unknown) => void }),
        }) as Promise<Result<M>>;
      let waited = 0;
      for (let on = client; ; on = await connection.client()) {
        try {
          return await ask(on);
        } catch (error) {
          if (!READS.has(method) || !isCompanionError(error, 'server-restarting') || options.signal?.aborted)
            throw error;
          const asked = error.data?.retryAfterMs;
          const ms = Math.min(Math.max(typeof asked === 'number' ? asked : 1000, 100), 5000);
          if (waited + ms > SERVER_WAIT_MS) throw error;
          waited += ms;
          await pause(ms, options.signal);
          if (options.signal?.aborted) throw new CompanionError('cancelled', 'the call was cancelled');
        }
      }
    },
    subscribe(project, onEvent) {
      const set = listeners.get(project) ?? new Set();
      set.add(onEvent);
      listeners.set(project, set);
      return () => set.delete(onEvent);
    },
    onState: (listener: (state: ConnectionState) => void) => connection.onStatus(status => listener(status.state)),
    status: () => connection.status(),
    requestPermission: () => connection.grant(),
    retry: () => connection.retry(),
    dispose() {
      undoEvents();
      listeners.clear();
      connection.dispose();
    },
  };
};
