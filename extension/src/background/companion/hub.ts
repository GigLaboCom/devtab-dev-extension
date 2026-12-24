/**
 * The extension's one connection to the companion, held by the service worker, and the pages that use it — the way
 * password managers hold their one Native Messaging port in the background and let their pages speak to it by messages.
 * Three tabs of ours are one port to the relay and one connection in the companion's list, connected whether or not a
 * tab has the Projects section open; a tab that opens it finds the companion already there.
 *
 * Each page attaches a port of `chrome.runtime` (`COMPANION_PORT`, ../../projects/relayConnection.ts on its side) and
 * gets the connection's state at once and on every change, the companion's events and its calls' answers. What one
 * connection must share between pages is decided here:
 *
 * - **Subscriptions** (`events.subscribe` / `events.unsubscribe`): counted per project over the pages — the companion
 *   hears the first subscription and the last unsubscription, and a page that goes away gives back its own. A new
 *   connection hears them all again (the companion forgets them with the old one). A project's event goes to the pages
 *   subscribed to it; an event of no project to every page.
 * - **Which tab a file or a scratch the companion opens goes to** (`page.activity`, `open.requested`; D42, D63): each
 *   Projects page tells its visibility and focus as before, the worker tells the companion the extension's sum (visible
 *   if any page is, the latest focus of any) — also with no page, so the companion hands the opening to this browser
 *   profile's worker instead of starting a browser (research/chrome-profiles-macos-privacy.md, (б2)). Where it goes is
 *   the person's setting «Open files and scratches in» (`HubDeps.place`): the DevTab.Dev tab used last — whatever it
 *   shows: a Projects page there gets the event and claims it, any other page of ours is sent to
 *   `#/projects/open/<token>`, which claims it — or a new tab on that address; with no tab in the register yet,
 *   the Projects page that told the latest focus, and with none, a new tab. Scratches
 *   the companion opens (its menu bar's New Scratch) come the same way: the sum says `opens: ["scratch"]` to a companion
 *   that names `scratch.changed` in its `welcome.events`, and the claim answers `kind: "scratch"`. Without
 *   `place` (a host with no register of tabs): the Projects page that told the latest focus, a visible one first — the
 *   companion's own rule, applied among the pages — or a new tab.
 * - **The browser profile** (../../projects/profiles.ts): one for all the pages, since they are one installation. While
 *   the companion waits for it, the pages' calls go through all the same — the profiles' own, `page.activity` and the
 *   opened files are answered —, and the projects' subscriptions are told once there is one.
 * - **Calls**: forwarded as they are, with their cancellation and the parts of a stream; a call made for a connection
 *   that is gone is refused (`not-running`), as on a closed port.
 * - **The terminal's views** (step 23, ./lease.ts): the attachment each page's `terminal.attach` stream holds, leased
 *   to the companion once a minute while the terminal is on (`terminal.lease`); one the companion dropped is cut here
 *   as the page's own cancel would be.
 *
 * The companion's per-port limits (§4.8: one search at a time, reads and writes per second) are now shared by all the
 * pages — the price of one port, which the companion's contract does not change.
 */
import { createViewLease } from './lease';
import { companionAnswers, companionServes } from '@src/projects/backend';
import { COMPANION_PORT } from '@src/projects/companion/relayWire';
import { CompanionError } from '@src/projects/types';
import type { ConnectionStatus } from '@src/projects/backend';
import type { CompanionClient, CompanionEventFrame, Welcome } from '@src/projects/companion/client';
import type { PageMessage, RelayPort, WorkerMessage } from '@src/projects/companion/relayWire';
import type { Timers } from '@src/projects/companion/timers';
import type { CompanionConnection } from '@src/projects/connection';
import type { OpenFilesSettings } from '@src/projects/openFiles/settings';

export { COMPANION_PORT };

/** The event that hands a file to one page (the companion's contract). */
const OPEN_REQUESTED = 'open.requested';
/** What a token looks like (the companion's contract); anything else never reaches an address. */
const TOKEN = /^[0-9a-f]{32}$/;

/** Where an opening goes (D63): the person's setting, and the register of our tabs (src/background/tabs). */
export interface OpenPlacement {
  /** The setting «Open files and scratches in», and whether the tab comes forward. */
  settings(): Promise<Pick<OpenFilesSettings, 'openIn' | 'bringForward'>>;
  /** The tab of ours the person used last, or null when none is open. */
  lastActive(): { tabId: number; windowId: number } | null;
  /** Sends a tab of ours to an address; false when it cannot be told. */
  show(tabId: number, hash: string): boolean;
  /** Brings a tab and its window forward; resolves whatever happens. */
  bringForward(tabId: number, windowId: number): Promise<void>;
}

export interface HubDeps {
  /** Makes the one connection; `keepTrying` says whether a page is there to wait for the companion. */
  connection(keepTrying: () => boolean): CompanionConnection;
  /** Opens a page of ours at `hash` in a new tab and brings it forward (a file with no page to show it). */
  openTab(hash: string): Promise<void>;
  /** Where a file or a scratch the companion opens goes; absent: to the Projects page with the latest focus. */
  place?: OpenPlacement;
  /**
   * What the extension tells about itself to every new connection, sent first on each connection (ahead of the
   * subscriptions, the activity and the calls of the pages, which hear of the connection only after it): the place for D62's list of scratch kinds (languages, names, file extensions), which the
   * companion's contract does not have yet. Each runs with the new connection's client and `welcome` (so it sends only
   * what the companion offers); a failure is nobody's — the connection stands. Absent or empty: nothing is told.
   */
  introduce?: readonly ((client: CompanionClient, welcome: Welcome) => Promise<void>)[];
  now?: () => number;
  /** This start of the worker, in every `gen` (a page tells a worker started again from the one it knew). */
  boot?: string;
  /** The clock of the terminal's lease (./lease.ts); the worker's own by default. */
  leaseTimers?: Timers;
}

export interface CompanionHub {
  /** A page's port: called from `chrome.runtime.onConnect` for `COMPANION_PORT`. */
  attach(port: RelayPort): void;
  /** Connects now when the permission is held (the worker's start); otherwise waits for a page to ask. */
  start(): Promise<ConnectionStatus>;
  /** The pages attached. */
  attached(): number;
  readonly connection: CompanionConnection;
}

interface Page {
  port: RelayPort;
  /** The page's tab, as Chrome says (none from the menu). */
  tabId: number | null;
  subscribed: Set<string>;
  activity: { visible: boolean; focusedAt: number; at: number } | null;
  calls: Map<number, AbortController>;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const projectOf = (params: unknown): string | null =>
  isObject(params) && typeof params.project === 'string' ? params.project : null;

export const createCompanionHub = (deps: HubDeps): CompanionHub => {
  const now = deps.now ?? Date.now;
  const boot = deps.boot ?? Math.random().toString(36).slice(2, 10);
  const pages = new Set<Page>();
  const connection = deps.connection(() => pages.size > 0);
  /** How many pages hold each project's subscription. */
  const counts = new Map<string, number>();
  /** The latest focus any page ever told (it stays when the page goes). */
  let focusedAt = 0;
  let told = '';
  let welcomeSeen: unknown = null;
  let number = 0;
  let gen: string | null = null;
  let toldClient: CompanionClient | null = null;
  /** The connection that heard the projects' subscriptions (the first one: from the pages' own calls). */
  let subscribedClient: CompanionClient | null = null;
  /** The terminal's position as `terminal.changed` last said it; null: not told on this connection yet. */
  let terminalPosition: string | null = null;

  const post = (page: Page, message: WorkerMessage): void => {
    try {
      page.port.postMessage(message);
    } catch {
      // A port that just closed: its onDisconnect lets the page go.
    }
  };
  const statusMessage = (): WorkerMessage => ({
    t: 'status',
    status: connection.status(),
    welcome: connection.welcome(),
    gen,
  });
  const connected = (): boolean => {
    const status = connection.status();
    return !status.connecting && companionAnswers(status.state);
  };
  /** Connected, and it knows this browser's profile: projects, scratches and the terminal answer. */
  const serves = (): boolean => connected() && companionServes(connection.status().state);
  const offers = (method: string): boolean => connection.welcome()?.methods.includes(method) ?? false;
  /** A call of the worker's own (subscriptions, activity): only on a connection that stands; failures are nobody's. */
  const own = (method: string, params: unknown): void => {
    if (!connected()) return;
    void connection
      .client()
      .then(client => client.call(method, params))
      .catch(() => undefined);
  };

  /**
   * The terminal's views (step 23): `terminal.lease` with the attachments the pages' streams hold — only on a connection
   * that stands, to a companion that offers it, with the terminal not off.
   */
  const lease = createViewLease({
    ...(deps.leaseTimers && { timers: deps.leaseTimers }),
    lease: async attachments => {
      if (!serves() || !offers('terminal.lease') || terminalPosition === 'off') return null;
      const client = await connection.client();
      const answer = (await client.call('terminal.lease', { attachments })) as { dropped?: unknown };
      return Array.isArray(answer?.dropped) ? answer.dropped.filter((id): id is string => typeof id === 'string') : [];
    },
  });

  /** The extension's sum of the pages' activity, told when it changed (and to every new connection). */
  const tellActivity = (): void => {
    if (!connected() || !offers('page.activity')) return;
    let visible = false;
    let latest = focusedAt;
    for (const page of pages)
      if (page.activity) {
        visible ||= page.activity.visible;
        latest = Math.max(latest, page.activity.focusedAt);
      }
    // Scratches come too (D63) — said only to a companion that sends `scratch.changed`: an older one refuses the field.
    const opens = connection.welcome()?.events?.includes('scratch.changed') === true;
    const sum = `${gen}:${visible}:${latest}:${opens}`;
    if (sum === told) return;
    told = sum;
    own('page.activity', {
      visible,
      focusedAt: Math.max(0, Math.floor(latest)),
      ...(opens && { opens: ['scratch'] }),
    });
  };

  /**
   * A new connection hears what the extension tells about itself (`introduce`), the subscriptions again (the first one
   * hears them from the pages' own calls) and the activity. One that waits for the browser's profile hears the
   * subscriptions once it has it: it refuses them until then.
   */
  const reconcile = async (): Promise<void> => {
    if (!connected()) return;
    const client = await connection.client().catch(() => null);
    if (!client) return;
    const fresh = client !== toldClient;
    toldClient = client;
    if (fresh) for (const tell of deps.introduce ?? []) void tell(client, client.welcome).catch(() => undefined);
    if (client !== subscribedClient && serves()) {
      const first = subscribedClient === null;
      subscribedClient = client;
      if (!first)
        for (const project of counts.keys()) void client.call('events.subscribe', { project }).catch(() => undefined);
    }
    if (fresh) tellActivity();
  };

  connection.onStatus(() => {
    const welcome = connection.welcome();
    if (welcome && welcome !== welcomeSeen) {
      welcomeSeen = welcome;
      gen = `${boot}:${++number}`;
      terminalPosition = null;
    }
    const message = statusMessage();
    for (const page of pages) post(page, message);
    void reconcile();
  });

  connection.onEvent(event => {
    if (event.name === 'terminal.changed' && isObject(event.data) && typeof event.data.position === 'string')
      terminalPosition = event.data.position;
    if (event.name === OPEN_REQUESTED && event.project === null) return void handOver(event);
    for (const page of pages)
      if (event.project === null || page.subscribed.has(event.project)) post(page, { t: 'event', event });
  });

  /** A file or a scratch the companion opens: where the setting says (`place`), else by the pages' activity. */
  const handOver = (event: CompanionEventFrame): void => {
    const token = isObject(event.data) ? event.data.token : undefined;
    if (deps.place && typeof token === 'string' && TOKEN.test(token)) return void placed(deps.place, event, token);
    byActivity(event);
  };

  /**
   * By the setting: a new tab, or the tab used last — its Projects page gets the event and claims the token itself
   * (bringing itself forward, as before); any other page of ours goes to the token's address and comes forward here.
   */
  const placed = async (place: OpenPlacement, event: CompanionEventFrame, token: string): Promise<void> => {
    const hash = `#/projects/open/${token}`;
    const { openIn, bringForward } = await place
      .settings()
      .catch(() => ({ openIn: 'last-active' as const, bringForward: true }));
    if (openIn !== 'last-active') return deps.openTab(hash);
    const last = place.lastActive();
    // No tab told the register yet (a page reports itself after its first content): a Projects page that told its
    // activity is a tab of ours all the same.
    if (!last) return byActivity(event);
    const listening = [...pages].find(page => page.tabId === last.tabId && page.activity);
    if (listening) return post(listening, { t: 'event', event });
    if (!place.show(last.tabId, hash)) return deps.openTab(hash);
    if (bringForward) await place.bringForward(last.tabId, last.windowId);
  };

  /** A file opened from the system: to the page with the latest focus (a visible one first), or a new page. */
  const byActivity = (event: CompanionEventFrame): void => {
    let chosen: Page | null = null;
    const key = (p: Page) => [p.activity!.visible ? 1 : 0, p.activity!.focusedAt, p.activity!.at] as const;
    for (const page of pages) {
      if (!page.activity) continue;
      if (!chosen) {
        chosen = page;
        continue;
      }
      const [a, b] = [key(page), key(chosen)];
      if (a[0] > b[0] || (a[0] === b[0] && (a[1] > b[1] || (a[1] === b[1] && a[2] > b[2])))) chosen = page;
    }
    if (chosen) return post(chosen, { t: 'event', event });
    const token = isObject(event.data) ? event.data.token : undefined;
    if (typeof token === 'string' && TOKEN.test(token)) void deps.openTab(`#/projects/open/${token}`);
  };

  const answer = (page: Page, id: number, run: () => Promise<unknown>): void => {
    void run().then(
      result => post(page, { t: 'result', id, result: result ?? null }),
      (error: unknown) => {
        const failure =
          error instanceof CompanionError
            ? error
            : new CompanionError('internal', error instanceof Error ? error.message : String(error));
        post(page, {
          t: 'error',
          id,
          code: failure.code,
          message: failure.message,
          ...(failure.data && { data: { ...failure.data } }),
        });
      },
    );
  };

  /** The connection a page's call was made for, or a refusal as a closed port gave one. */
  const clientFor = async (asked: string): Promise<CompanionClient> => {
    const client = await connection.client();
    if (asked !== gen) throw new CompanionError('not-running', 'the connection to the companion closed');
    return client;
  };

  const call = (page: Page, message: Extract<PageMessage, { t: 'call' }>): void => {
    const { id, method, params } = message;
    if (method === 'events.subscribe' || method === 'events.unsubscribe') {
      const project = projectOf(params);
      if (project === null) return answer(page, id, async () => (await clientFor(message.gen)).call(method, params));
      if (method === 'events.subscribe') {
        if (page.subscribed.has(project)) return answer(page, id, async () => ({}));
        page.subscribed.add(project);
        const held = counts.get(project) ?? 0;
        counts.set(project, held + 1);
        if (held > 0) return answer(page, id, async () => ({}));
        return answer(page, id, async () => {
          try {
            return await (await clientFor(message.gen)).call(method, params);
          } catch (error) {
            release(page, project, false);
            throw error;
          }
        });
      }
      if (!page.subscribed.has(project)) return answer(page, id, async () => ({}));
      release(page, project, false);
      if (counts.has(project)) return answer(page, id, async () => ({}));
      return answer(page, id, async () => (await clientFor(message.gen)).call(method, params));
    }
    if (method === 'page.activity') {
      return answer(page, id, async () => {
        await clientFor(message.gen);
        const visible = isObject(params) && params.visible === true;
        const at = isObject(params) && Number.isFinite(params.focusedAt) ? (params.focusedAt as number) : 0;
        page.activity = { visible, focusedAt: at, at: now() };
        focusedAt = Math.max(focusedAt, at);
        tellActivity();
        return {};
      });
    }
    const abort = new AbortController();
    page.calls.set(id, abort);
    /** The lease of the attachment a terminal's stream holds (its first part names it), given back as it ends. */
    let leased: (() => void) | null = null;
    const watched = method === 'terminal.attach';
    answer(page, id, async () => {
      try {
        const client = await clientFor(message.gen);
        return await client.call(method, params, {
          signal: abort.signal,
          ...(message.stream && {
            onStream: (part: unknown) => {
              if (watched && leased === null && isObject(part) && part.kind === 'start') {
                const attachment = part.attachment;
                if (typeof attachment === 'string') leased = lease.hold(attachment, () => abort.abort());
              }
              post(page, { t: 'stream', id, part });
            },
          }),
        });
      } finally {
        leased?.();
        page.calls.delete(id);
      }
    });
  };

  /** A page gives a project back; the last one tells the companion (`tell`: at once, not as a call's answer). */
  const release = (page: Page, project: string, tell: boolean): void => {
    if (!page.subscribed.delete(project)) return;
    const left = (counts.get(project) ?? 1) - 1;
    if (left > 0) return void counts.set(project, left);
    counts.delete(project);
    if (tell) own('events.unsubscribe', { project });
  };

  const hub: CompanionHub = {
    connection,
    attached: () => pages.size,
    start: async () => connection.start(),
    attach(port) {
      const tab = port.sender?.tab?.id;
      const page: Page = {
        port,
        tabId: Number.isSafeInteger(tab) ? tab! : null,
        subscribed: new Set(),
        activity: null,
        calls: new Map(),
      };
      const wasAlone = pages.size === 0;
      pages.add(page);
      port.onMessage.addListener(raw => {
        if (!pages.has(page) || !isObject(raw)) return;
        const message = raw as PageMessage;
        switch (message.t) {
          case 'start':
            return void connection.start();
          case 'retry':
            return connection.retry();
          case 'granted':
            return connection.retry();
          case 'call':
            if (typeof message.id === 'number' && typeof message.method === 'string') call(page, message);
            return;
          case 'cancel':
            return void page.calls.get(message.id)?.abort();
        }
      });
      port.onDisconnect.addListener(() => {
        if (!pages.delete(page)) return;
        for (const abort of page.calls.values()) abort.abort();
        page.calls.clear();
        for (const project of [...page.subscribed]) release(page, project, true);
        tellActivity();
      });
      post(page, statusMessage());
      // Nobody waited for the companion meanwhile, so it was not tried again: a page that comes tries now.
      const status = connection.status();
      if (wasAlone && status.state === 'not-running' && !status.connecting) connection.retry();
    },
  };
  return hub;
};
