/**
 * The connection to the companion and its states (the companion's specification §8.2, §8.3, §8.5). The extension holds
 * ONE: the service worker runs this state machine over the one Native Messaging port (src/background/companion), and
 * every page of ours sees it through a port of `chrome.runtime` (./relayConnection.ts, the same interface) — three
 * tabs are one port to the relay, not three. What follows is the worker's view; a page mirrors it.
 *
 *   no-permission     `nativeMessaging` is not granted: the demo, and «Connect the companion» (a click on a page asks
 *                     Chrome, the worker connects once it is granted)
 *   not-installed     Chrome finds no host (no manifest, no program — finding 6), or the host does not allow this
 *                     extension. A companion that refuses the relay (`peer-not-allowed`) while it is being waited
 *                     for is asked again first, a few times, each with a new relay: after an update that was taken
 *                     back, the relay still waiting is the other version's, and only the one beside the companion
 *                     is let in
 *   not-running       the relay could not reach the supervisor (its `not-running` before it exits, finding 7), or the
 *                     supervisor is full: tried again every 5 s by itself while a page is there to see it
 *                     (`keepTrying`). Reached from a lost connection it is `held`:
 *                     the page keeps the companion's projects, what is open and its unsaved edits (not the demo) and
 *                     what the companion offered, while every call fails at once. The hold lasts until a companion
 *                     answers again: a state reached while holding — the companion removed (`not-installed`), the
 *                     permission taken back (`no-permission`), another version (`version-mismatch`) — is held too,
 *                     so that an unsaved edit is not swapped for the demo; connected again, it is reconciled.
 *                     Where the system may ask the person first (`systemMayAsk`) and the port closed without a word,
 *                     it is not tried again by itself
 *   version-mismatch  no API version in common (`unsupported-version`), with which side to update
 *   not-initialised   connected, but set up never: no project, no trusted folder and no environment captured
 *                     (`devtab init` was not run) — the page says to run it
 *   profile-choice    connected to a companion that keeps projects and scratches by browser profile (./profiles.ts) and
 *                     does not know this installation's number yet, while it has other profiles: the person says which
 *                     one this browser is. Nothing is listed and no list is asked for until the companion names the
 *                     page's own profile (`profiles.changed`, after `profile.choose`)
 *   profile-unavailable  connected; the companion cannot read which profile holds what: an error, never an empty list
 *   ready-empty       connected; `projects.list` is empty
 *   ready             connected, with projects
 *   reconnecting      the port was lost — since D51 also when the companion's server fails: the companion ends and
 *                     comes back — or an older companion said `server.restarted`: tried again at once, then after a
 *                     pause; the page reads everything again once a new `hello` is answered, as it did for
 *                     `server.restarted`
 * `paused` is typed but not reached (no companion version pauses its writes yet). `projects.changed` — a project added
 * or removed — reads the list again, so an added first project turns `ready-empty` into `ready`. The permission removed
 * in chrome://extensions → `no-permission`, and the port is closed here: Chrome does not close an open one (finding 8).
 * A page that held a companion's projects when it is asked for its profile keeps them on the screen (`held`).
 *
 * The profile's name (./profileName.ts) is settled here, on each welcome, each `profiles.changed` and each change of the
 * name kept in the extension: of that name and the companion's the later one is kept on both sides.
 *
 * The permission granted while this context runs (a click on a page, `permissions.onAdded`): Chrome gives the port's
 * function, `connectNative`, only to a context started after the grant — the `chrome.runtime` a context made before it
 * stays without one (src/background/companion/restart.ts says how this was found). So when Chrome holds the permission
 * and this context cannot open a port, it is started again (`reload`): `no-permission` with `restart: 'extension'`,
 * connecting, meanwhile; the next start connects. A start again that did not help is not repeated: `restart: 'browser'`.
 */
import { awaitsProfile, companionAnswers } from './backend';
import { API_VERSIONS, openClient, realTimers } from './companion/client';
import { changedProfileOf, foldersElsewhere, ownProfileOf, readProfiles } from './profiles';
import { CompanionError } from './types';
import type { HelloProfile, OwnProfile, ScratchLanguage } from './api/types.gen';
import type { ConnectionStatus } from './backend';
import type { CompanionClient, CompanionEventFrame, Handshake, Timers, Welcome } from './companion/client';
import type { OpenLink } from './companion/link';
import type { CompanionInstall } from './companionInstall';
import type { PageBrowser } from './pageBrowser';
import type { PermissionGate } from './permission';
import type { ProfileName } from './profileName';

/** How often `not-running` tries again (§8.5). */
export const RETRY_MS = 5_000;
/** Without a word for so long, the system may be asking the person (`systemMayAsk`): the page says so. */
export const SYSTEM_ASKS_MS = 3_000;
/** The pauses before each new try after the port was lost; the last one repeats until `not-running` takes over. */
export const RECONNECT_MS: readonly number[] = [0, 1_000, 2_000];

export interface ConnectionDeps {
  permission: PermissionGate;
  openLink: OpenLink;
  /** The extension's version, said in `hello`. */
  extension: string;
  /** This installation's number, said in every `hello` (./companionInstall.ts); absent or null: said without it. */
  install?: CompanionInstall;
  /**
   * The languages of the page's editor, said in every `hello` (D62, `hello.languages`); absent, null or failing: said
   * without them. A companion before the field refuses a `hello` that has it (`invalid-params`, before its `welcome`):
   * the connection then shakes hands again at once without it, and leaves it out until this connection is made again
   * or a companion announces the field's limits (`welcome.limits.maxScratchLanguages`) — one more handshake per start
   * of the worker with an older companion, never a loop.
   */
  languages?: () => Promise<readonly ScratchLanguage[] | null>;
  /**
   * The name the person gave this browser profile (./profileName.ts), said in `hello.profile` with its time; without
   * one the field is empty, which says that this page can ask which profile it is. Absent: the handshake goes without
   * the field, as an extension before profiles did. A companion before profiles refuses it (`invalid-params`): the same
   * handshake is made again at once without it. Every connection says it anew — the companion may have been updated
   * since, and one that knows profiles gives an unknown number that does not say it everything, without a question.
   */
  profileName?: ProfileName;
  /**
   * The browser this is (./pageBrowser.ts), said after each welcome that offers `profile.setBrowser`, so that the
   * companion's list of profiles says which browser is which. A companion without the method is told nothing, and lists
   * them without; absent or null: not said.
   */
  browser?: PageBrowser | null;
  /**
   * Starts this context again when Chrome holds the permission but `connectNative` is not here (it started before the
   * grant): the service worker restarts the extension and opens its pages again (src/background/companion/restart.ts).
   * Resolves false when it will not — it did a moment ago, and that did not help: the person restarts Chrome. Absent:
   * it connects anyway, and a port that cannot be opened says `no-permission`.
   */
  reload?(): void | Promise<boolean>;
  /**
   * The system may ask the person whether the browser may start the relay (Firefox from a Snap,
   * ./companion/link.firefox.ts). Until the relay has said a word here, one port waits for the answer with no time
   * limit of ours — a second port would be a second question —, the status says after a while that there may be one
   * (`system`), and a port closed without a word is not tried again by itself.
   */
  systemMayAsk?: boolean;
  /**
   * Whether `not-running` is tried again on its timer; absent: always. The worker's answer is «while a page is
   * attached»: with none, nobody waits for the companion, and the worker tries again when one comes (or at its next
   * start) instead of starting the relay every 5 s in the background.
   */
  keepTrying?: () => boolean;
  retryMs?: number;
  reconnectMs?: readonly number[];
  timers?: Timers;
  now?: () => number;
}

export interface CompanionConnection {
  status(): ConnectionStatus;
  onStatus(listener: (status: ConnectionStatus) => void): () => void;
  /** Checks the permission and connects; once. */
  start(): Promise<ConnectionStatus>;
  /** Tries again now. */
  retry(): void;
  /** Asks for the permission (from a click) and connects. */
  grant(): Promise<boolean>;
  /** The connected client: at once when ready, after the handshake under way, else a `CompanionError`. */
  client(): Promise<CompanionClient>;
  /** The companion's `welcome` of the current connection — or of the last one, while the page holds on to it. */
  welcome(): Welcome | null;
  /** The events of every connection, the ones after a reconnect included. */
  onEvent(listener: (event: CompanionEventFrame) => void): () => void;
  dispose(): void;
}

export const createConnection = (deps: ConnectionDeps): CompanionConnection => {
  const timers = deps.timers ?? realTimers;
  const now = deps.now ?? Date.now;
  const retryMs = deps.retryMs ?? RETRY_MS;
  const reconnectMs = deps.reconnectMs ?? RECONNECT_MS;
  const keepTrying = deps.keepTrying ?? (() => true);
  const statusListeners = new Set<(status: ConnectionStatus) => void>();
  const eventListeners = new Set<(event: CompanionEventFrame) => void>();
  let current: ConnectionStatus = { state: 'no-permission', connecting: true };
  let client: CompanionClient | null = null;
  // The last companion's welcome: what it offered stays known while the page holds on to it (reconnecting, `held`).
  let lastWelcome: Welcome | null = null;
  let attempt: Promise<void> | null = null;
  let started: Promise<ConnectionStatus> | null = null;
  let timer: unknown;
  let lost = 0;
  /** The times in a row the companion refused the relay while it was being waited for; a welcome ends the row. */
  let refused = 0;
  let disposed = false;
  let generation = 0;
  /** The relay has said a word since this context started: the system lets the browser start it. */
  let heard = false;
  let waiters: { resolve(client: CompanionClient): void; reject(error: CompanionError): void }[] = [];
  /** False once a companion refused `hello.languages`; true again when one announces the field's limits. */
  let takesLanguages = true;
  /** The state the companion's profile leaves this connection in; null: a profile is chosen, or it has none. */
  let waitsForProfile: 'profile-choice' | 'profile-unavailable' | null = null;
  /** This page's own profile, as the companion said it last; null: not said. */
  let own: OwnProfile | null = null;
  /** The name sent to the companion last (`profile.setName`), with its time: a refusal is not repeated. */
  let nameSent = '';

  /** The page holds on to a companion it was connected to: winning its port back, or `held`. */
  const holding = (): boolean => current.state === 'reconnecting' || current.held === true;
  /** A state without the companion, held while the page holds on to it. */
  const held = (next: ConnectionStatus): ConnectionStatus => (holding() ? { ...next, held: true } : next);

  const set = (given: ConnectionStatus): void => {
    if (disposed) return;
    const next = { ...given };
    delete next.profile;
    if (!next.connecting && next.system === 'asking') delete next.system;
    if (own && (companionAnswers(next.state) || next.state === 'reconnecting' || next.held)) next.profile = own;
    current = next;
    // A call waits while a handshake is under way or the port is being won back; it fails once the outcome is not one.
    if (!next.connecting && next.state !== 'reconnecting') {
      const ready = companionAnswers(next.state) && client && !client.closed ? client : null;
      const settled = waiters;
      waiters = [];
      for (const w of settled)
        if (ready) w.resolve(ready);
        else w.reject(new CompanionError('not-running', `the companion is not connected (${next.state})`));
    }
    for (const listener of [...statusListeners]) listener(next);
  };

  const later = (run: () => void, ms: number): void => {
    if (timer !== undefined) timers.clear(timer);
    timer = timers.set(() => {
      timer = undefined;
      run();
    }, ms);
  };
  const stopTimer = (): void => {
    if (timer !== undefined) timers.clear(timer);
    timer = undefined;
  };

  const drop = (): void => {
    const old = client;
    client = null;
    old?.close();
  };

  /** What a failed handshake means (the welcome is handled by `connect`). */
  const failed = (handshake: Exclude<Handshake, { kind: 'welcome' }>): ConnectionStatus => {
    if (handshake.kind === 'unsupported') {
      const theirs = Math.max(...handshake.supported, 0);
      return {
        state: 'version-mismatch',
        connecting: false,
        detail: handshake.message,
        update: theirs > Math.max(...API_VERSIONS) ? 'extension' : 'companion',
      };
    }
    if (handshake.kind === 'refused') {
      if (handshake.code === 'peer-not-allowed')
        return { state: 'not-installed', connecting: false, detail: handshake.message };
      return { state: 'not-running', connecting: false, detail: handshake.message, retryAt: now() + retryMs };
    }
    const { reason } = handshake;
    if (reason.kind === 'not-found' || reason.kind === 'forbidden')
      return { state: 'not-installed', connecting: false, detail: reason.message };
    if (reason.kind === 'unavailable') return { state: 'no-permission', connecting: false };
    return { state: 'not-running', connecting: false, detail: reason.message, retryAt: now() + retryMs };
  };

  /** The list for `hello.languages`, unless this companion did not take it; any failure only leaves it out. */
  const languagesOf = async (): Promise<readonly ScratchLanguage[] | null> => {
    if (!takesLanguages || !deps.languages) return null;
    try {
      return await deps.languages();
    } catch {
      return null;
    }
  };

  /** The number for `hello`, made at the first connection; any failure of its storage only leaves it out. */
  const installNumber = async (): Promise<string | null> => {
    try {
      return (await deps.install?.get()) ?? null;
    } catch {
      return null;
    }
  };

  /** What `hello.profile` says: the name kept here, or nothing but that this page can ask. Null: not said at all. */
  const helloProfile = async (): Promise<HelloProfile | null> => {
    if (!deps.profileName) return null;
    try {
      return { ...(await deps.profileName.get()) };
    } catch {
      return {};
    }
  };

  /**
   * Of the name kept here and the companion's the later one is kept on both sides. A failure leaves both as they are:
   * the name goes with the next `hello`.
   */
  const settleName = async (of: CompanionClient): Promise<void> => {
    const store = deps.profileName;
    if (!store) return;
    try {
      const kept = await store.get();
      const theirs = own;
      if (disposed || client !== of || !theirs) return;
      if (theirs.named && (!kept || theirs.namedMs > kept.namedMs || theirs.name === kept.name)) {
        if (kept?.name !== theirs.name || kept.namedMs !== theirs.namedMs)
          await store.set({ name: theirs.name, namedMs: theirs.namedMs });
        return;
      }
      if (!kept || (theirs.named && theirs.namedMs === kept.namedMs)) return;
      const sending = `${kept.namedMs}:${kept.name}`;
      if (sending === nameSent || !of.welcome.methods.includes('profile.setName')) return;
      nameSent = sending;
      // The answer's time is the companion's: that one is kept. `profiles.changed` says the same, before it or after.
      const answer = ownProfileOf(await of.call('profile.setName', { name: kept.name }));
      if (answer && own && answer.namedMs > own.namedMs) profileChanged(of, answer);
    } catch {
      // Refused, or the storage failed: the page shows the name in effect.
    }
  };

  /** Before the profile is chosen too: the companion keeps it for the choice. Refused, the list is without it. */
  const sayBrowser = (of: CompanionClient): void => {
    if (deps.browser && of.welcome.methods.includes('profile.setBrowser'))
      of.call('profile.setBrowser', { browser: deps.browser }).catch(() => undefined);
  };

  const connect = (): Promise<void> => {
    if (attempt) return attempt;
    stopTimer();
    const mine = ++generation;
    const trying: ConnectionStatus = { ...current, connecting: true };
    delete trying.restart;
    delete trying.system;
    set(trying);
    const mayAsk = deps.systemMayAsk === true && !heard;
    let asks: unknown;
    attempt = (async () => {
      const install = await installNumber();
      const languages = await languagesOf();
      // Said only with the number: a profile is known by it.
      const profile = install === null ? null : await helloProfile();
      // Left, or the permission removed, while the storage answered: no port is opened for nothing.
      if (disposed || mine !== generation) return;
      if (mayAsk)
        asks = timers.set(() => {
          if (mine === generation && current.connecting) set({ ...current, system: 'asking' });
        }, SYSTEM_ASKS_MS);
      const shake = (withLanguages: boolean, withProfile: boolean) =>
        openClient({
          openLink: deps.openLink,
          extension: deps.extension,
          ...(install !== null && { install }),
          ...(withLanguages && languages && { languages }),
          ...(withProfile && profile && { profile }),
          ...(mayAsk && { handshakeMs: null }),
          timers,
        });
      let { handshake, client: next } = await shake(true, true);
      if (asks !== undefined) timers.clear(asks);
      if (handshake.kind !== 'closed') heard = true;
      const refusedField = (): boolean => handshake.kind === 'refused' && handshake.code === 'invalid-params';
      if (profile && refusedField()) {
        // A companion before profiles: the same handshake again at once, without `hello.profile`.
        if (disposed || mine !== generation) return;
        ({ handshake, client: next } = await shake(true, false));
      }
      if (languages && refusedField()) {
        // One before `hello.languages` too: again without both, and the languages are left out from now on.
        takesLanguages = false;
        if (disposed || mine !== generation) return;
        ({ handshake, client: next } = await shake(false, false));
      }
      if (disposed || mine !== generation) {
        next?.close();
        return;
      }
      if (handshake.kind !== 'welcome' || !next) {
        const status = failed(handshake as Exclude<Handshake, { kind: 'welcome' }>);
        if (handshake.kind === 'closed' && handshake.reason.kind === 'unavailable' && deps.reload) {
          // No port's function here: granted after this context started (it is started again), or not granted.
          const granted = await deps.permission.contains();
          if (disposed || mine !== generation) return;
          if (granted) return void restartForPort();
        }
        if (mayAsk && handshake.kind === 'closed' && handshake.reason.kind === 'closed') {
          // Refused by the system, or something else: the browser says the same. A new port may ask the person again.
          set({ state: 'not-running', connecting: false, detail: handshake.reason.message, system: 'refused' });
          return;
        }
        const waitedFor = holding() || current.state === 'not-running';
        if (
          handshake.kind === 'refused' &&
          handshake.code === 'peer-not-allowed' &&
          waitedFor &&
          refused < reconnectMs.length
        ) {
          // The relay waited through an update that was taken back and is not this companion's: a new one is.
          const pause = reconnectMs[refused++]!;
          set({
            ...current,
            connecting: false,
            ...(current.state === 'not-running' && { retryAt: now() + pause }),
          });
          later(() => void connect(), pause);
          return;
        }
        const wasLost = current.state === 'reconnecting';
        if (wasLost && status.state === 'not-running' && lost < reconnectMs.length) {
          // Lost a moment ago: try again a few times before saying the companion is not running.
          set({ state: 'reconnecting', connecting: false });
          later(() => void connect(), reconnectMs[lost++]!);
          return;
        }
        // A companion the page was connected to stopped: the page holds on to what it showed while it tries again, and
        // while it cannot (removed, another version): what is open waits for a companion that answers.
        set(held(status));
        if (status.state === 'not-running' && keepTrying()) later(() => void connect(), retryMs);
        return;
      }
      client = next;
      lastWelcome = next.welcome;
      // A companion that announces the field's limits takes it: the next `hello` says the languages again.
      if (next.welcome.limits.maxScratchLanguages !== undefined) takesLanguages = true;
      lost = 0;
      refused = 0;
      nameSent = '';
      const said = next.welcome.profile;
      own =
        said?.state === 'chosen' ? { id: said.id, name: said.name, named: said.named, namedMs: said.namedMs } : null;
      waitsForProfile =
        said?.state === 'choose' ? 'profile-choice' : said?.state === 'unavailable' ? 'profile-unavailable' : null;
      next.onEvent(event => {
        if (event.name === 'profiles.changed') profileChanged(next, changedProfileOf(event.data));
        else if (event.name === 'server.restarted') void relist(next);
        else if (event.name === 'projects.changed') void relist(next, true);
        for (const listener of [...eventListeners]) listener(event);
      });
      next.onClose(() => {
        if (client !== next || disposed) return;
        client = null;
        // Nothing of the companion's was shown while it waited for the profile: nothing is won back, it connects again.
        if (awaitsProfile(current.state) && !current.held) set({ ...current, connecting: true });
        else set({ state: 'reconnecting', connecting: false, companion: next.welcome.companion });
        later(() => void connect(), reconnectMs[lost++] ?? retryMs);
      });
      if (own) void settleName(next);
      if (install !== null) sayBrowser(next);
      await relist(next, true);
    })().finally(() => {
      attempt = null;
    });
    return attempt;
  };

  /**
   * `profiles.changed`: this page's own profile as it is now — the person chose it (here or in another tab: the lists are
   * read for the first time), or it was renamed.
   */
  const profileChanged = (of: CompanionClient, mine: OwnProfile | null): void => {
    if (client !== of || disposed || !mine) return;
    own = mine;
    void settleName(of);
    if (waitsForProfile === null) return set(current);
    waitsForProfile = null;
    void relist(of, true);
  };

  /**
   * `ready` or `ready-empty` by the projects the companion has — `not-initialised` when there is none, no trusted folder
   * and no environment captured; `reconnecting` while it reads them again after a restart (`quiet`: no such state).
   * While the companion waits for the profile no list is asked for: the state says so instead.
   */
  const relist = async (of: CompanionClient, quiet = false): Promise<void> => {
    if (waitsForProfile !== null)
      return set(held({ state: waitsForProfile, connecting: false, companion: of.welcome.companion }));
    if (!quiet) set({ state: 'reconnecting', connecting: false, companion: of.welcome.companion });
    let empty = false;
    let fresh = false;
    try {
      empty = ((await of.call('projects.list', {})) as unknown[]).length === 0;
      if (empty) fresh = await neverSetUp(of);
    } catch {
      // The list's own error is the page's to show; the connection stands.
    }
    if (client !== of || disposed || waitsForProfile !== null) return;
    set({
      state: fresh ? 'not-initialised' : empty ? 'ready-empty' : 'ready',
      connecting: false,
      companion: of.welcome.companion,
    });
  };

  /**
   * No environment captured and no trusted folder: `devtab init` never ran (an older companion cannot say). Not so while
   * another browser profile has projects: the companion is set up, only this profile is empty.
   */
  const neverSetUp = async (of: CompanionClient): Promise<boolean> => {
    const offers = (method: string): boolean => of.welcome.methods.includes(method);
    if (!offers('locations.list') || !offers('companion.state')) return false;
    const [state, locations] = await Promise.all([
      of.call('companion.state', {}) as Promise<{ env?: { capturedAt?: number | null } }>,
      of.call('locations.list', {}) as Promise<unknown[]>,
    ]);
    if ((state.env?.capturedAt ?? null) !== null || locations.length > 0) return false;
    return !own || !offers('profiles.list') || foldersElsewhere(await readProfiles(of)).length === 0;
  };

  /** While this context is being started again for the port: a second ask changes nothing. */
  let restarting = false;
  /**
   * Chrome holds the permission and this context has no port's function: it is started again (`reload`), connecting
   * meanwhile; when it will not be (it was a moment ago), the person is told to restart Chrome. Without `reload`: it
   * connects anyway.
   */
  const restartForPort = async (): Promise<void> => {
    if (!deps.reload) return connect();
    if (restarting || disposed) return;
    restarting = true;
    stopTimer();
    generation++;
    drop();
    set(held({ state: 'no-permission', connecting: true, restart: 'extension' }));
    let will: boolean | void = false;
    try {
      will = await deps.reload();
    } catch {
      will = false;
    }
    if (will !== false) return;
    restarting = false;
    set(held({ state: 'no-permission', connecting: false, restart: 'browser' }));
  };
  /**
   * Connects, or starts this context again first when it cannot open a port — said at once (`restart`), not waited
   * for: the restart ends this context.
   */
  const connectOrRestart = async (): Promise<void> => {
    if (deps.permission.usable()) return connect();
    void restartForPort();
  };

  const removed = (): void => {
    stopTimer();
    generation++;
    drop();
    set(held({ state: 'no-permission', connecting: false }));
  };

  const undoRemoved = deps.permission.onRemoved(removed);
  // The person named this profile in Settings: the companion hears it at once.
  const undoName = deps.profileName?.subscribe(() => {
    if (client && own) void settleName(client);
  });
  // Granted anywhere — a page's click, the onboarding's: this context connects, or is started again to.
  const undoAdded = deps.permission.onAdded(() => {
    if (current.state === 'no-permission' && !current.connecting) void connectOrRestart();
  });

  return {
    status: () => current,
    onStatus(listener) {
      statusListeners.add(listener);
      return () => statusListeners.delete(listener);
    },
    start() {
      started ??= (async () => {
        if (!(await deps.permission.contains())) set({ state: 'no-permission', connecting: false });
        else await connectOrRestart();
        return current;
      })();
      return started;
    },
    retry() {
      if (disposed) return;
      void (async () => {
        if (!(await deps.permission.contains())) return set(held({ state: 'no-permission', connecting: false }));
        // The companion waits for the profile: a new `hello` hears what it knows now.
        if (client && !client.closed && waitsForProfile !== null) drop();
        if (client && !client.closed) return relist(client);
        return connectOrRestart();
      })();
    },
    async grant() {
      // First thing in the click: Chrome takes a request only inside the user's gesture.
      const granted = await deps.permission.request();
      if (!granted || disposed) return false;
      await connectOrRestart();
      return true;
    },
    client() {
      if (client && !client.closed && companionAnswers(current.state)) return Promise.resolve(client);
      if (current.connecting || current.state === 'reconnecting')
        return new Promise((resolve, reject) => waiters.push({ resolve, reject }));
      return Promise.reject(new CompanionError('not-running', `the companion is not connected (${current.state})`));
    },
    welcome: () => client?.welcome ?? (current.state === 'reconnecting' || current.held === true ? lastWelcome : null),
    onEvent(listener) {
      eventListeners.add(listener);
      return () => eventListeners.delete(listener);
    },
    dispose() {
      if (disposed) return;
      stopTimer();
      undoRemoved();
      undoAdded();
      undoName?.();
      drop();
      const settled = waiters;
      waiters = [];
      for (const w of settled) w.reject(new CompanionError('not-running', 'the page left the section'));
      disposed = true;
      statusListeners.clear();
      eventListeners.clear();
    },
  };
};
