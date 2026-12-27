/**
 * The connection's states (§8.5) with a fake `chrome.permissions` and a fake port: no permission, the click that asks,
 * the reload after a grant, not installed, not running and its retry every 5 s, another version, empty, ready, a lost
 * port won back, a restarted server, the permission removed — and the port closed by the page itself.
 */
import { companionBackend } from './companion/backend';
import { HANDSHAKE_MS } from './companion/client';
import { fakeCompanion } from './companion/fakeLink';
import { memoryCompanionInstall } from './companionInstall';
import { RECONNECT_MS, RETRY_MS, SYSTEM_ASKS_MS, createConnection } from './connection';
import { memoryProfileName } from './profileName';
import { isCompanionError } from './types';
import { describe, expect, it, vi } from 'vitest';
import type { Timers } from './companion/client';
import type { CompanionInstall } from './companionInstall';
import type { ConnectionDeps } from './connection';
import type { PermissionGate } from './permission';

const settle = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await new Promise(resolve => setTimeout(resolve, 0));
};

/** Chrome's permission, held by the test. */
const fakePermission = (granted: boolean, answer = true) => {
  const added = new Set<() => void>();
  const removed = new Set<() => void>();
  const state = { granted, usable: granted, asked: 0 };
  const gate: PermissionGate = {
    contains: () => Promise.resolve(state.granted),
    request: () => {
      state.asked++;
      if (answer) state.granted = true;
      return Promise.resolve(answer);
    },
    usable: () => state.usable,
    onAdded: l => (added.add(l), () => added.delete(l)),
    onRemoved: l => (removed.add(l), () => removed.delete(l)),
  };
  return {
    gate,
    state,
    remove() {
      state.granted = false;
      for (const l of removed) l();
    },
    /** Granted elsewhere (a page's click, the onboarding's): `permissions.onAdded` here. */
    add() {
      state.granted = true;
      for (const l of added) l();
    },
    listeners: () => added.size + removed.size,
  };
};

/** Timers the test runs by hand; the handshake's own timer never fires. */
const manualTimers = () => {
  const pending = new Map<number, { run: () => void; ms: number }>();
  let next = 1;
  const timers: Timers = {
    set: (run, ms) => (pending.set(next, { run, ms }), next++),
    clear: handle => void pending.delete(handle as number),
  };
  return {
    timers,
    /** Runs the earliest timer shorter than the handshake's, with its delay. */
    fire(): number | null {
      const [id, timer] = [...pending].filter(([, t]) => t.ms < 15_000).sort((a, b) => a[1].ms - b[1].ms)[0] ?? [];
      if (!timer) return null;
      pending.delete(id!);
      timer.run();
      return timer.ms;
    },
    delays: () => [...pending.values()].map(t => t.ms).filter(ms => ms < 15_000),
    /** The handshake's own time limit is running. */
    limited: () => [...pending.values()].some(t => t.ms === HANDSHAKE_MS),
  };
};

const setup = (
  options: {
    granted?: boolean;
    answer?: boolean;
    mode?: 'normal' | 'empty' | 'fresh' | 'version' | 'not-running';
    methods?: 'all' | 'stage3';
    companion?: {
      contentFlag?: boolean;
      limits?: Record<string, number>;
      helloLanguages?: 'take' | 'refuse';
      marks?: boolean;
      renames?: boolean;
      profiles?:
        | false
        | {
            others?: { id?: string; name: string; projects?: string[]; browsers?: string[] }[];
            unavailable?: boolean;
            browsers?: false;
          };
    };
    install?: CompanionInstall;
    profileName?: ConnectionDeps['profileName'];
    browser?: ConnectionDeps['browser'];
    languages?: ConnectionDeps['languages'];
    systemMayAsk?: boolean;
  } = {},
) => {
  const permission = fakePermission(options.granted ?? true, options.answer ?? true);
  const fake = fakeCompanion({
    mode: options.mode ?? 'normal',
    methods: options.methods ?? 'all',
    ...options.companion,
  });
  const clock = manualTimers();
  const reload = vi.fn();
  const links = { open: fake.openLink };
  const deps: ConnectionDeps = {
    permission: permission.gate,
    openLink: events => links.open(events),
    extension: '1.2.3',
    ...(options.install && { install: options.install }),
    ...(options.languages && { languages: options.languages }),
    ...(options.profileName && { profileName: options.profileName }),
    ...(options.browser && { browser: options.browser }),
    ...(options.systemMayAsk && { systemMayAsk: true }),
    reload,
    timers: clock.timers,
  };
  const connection = createConnection(deps);
  const states: string[] = [];
  connection.onStatus(s => states.push(s.connecting ? `${s.state}…` : s.state));
  return { permission, fake, clock, reload, connection, states, links };
};

describe('the connection', () => {
  it('no permission: `no-permission`, no port opened', async () => {
    const { connection, fake } = setup({ granted: false });
    expect((await connection.start()).state).toBe('no-permission');
    expect(fake.ports).toHaveLength(0);
  });

  it('the click asks Chrome; granted with connectNative already there → connects', async () => {
    const { connection, permission, fake } = setup({ granted: false });
    await connection.start();
    permission.state.usable = true;
    expect(await connection.grant()).toBe(true);
    expect(permission.state.asked).toBe(1);
    expect(connection.status().state).toBe('ready');
    expect(fake.ports).toHaveLength(1);
  });

  it('granted but connectNative not on this page yet → the page reloads instead (finding 8)', async () => {
    const { connection, permission, reload, fake } = setup({ granted: false });
    await connection.start();
    expect(await connection.grant()).toBe(true);
    expect(permission.state.usable).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(fake.ports).toHaveLength(0);
  });

  it('refused in Chrome’s prompt: stays `no-permission`', async () => {
    const { connection } = setup({ granted: false, answer: false });
    await connection.start();
    expect(await connection.grant()).toBe(false);
    expect(connection.status().state).toBe('no-permission');
  });

  it('no host: `not-installed`, with Chrome’s words; «Check again» tries once more', async () => {
    const { connection, fake } = setup();
    fake.next = 'not-found';
    expect(await connection.start()).toMatchObject({
      state: 'not-installed',
      detail: 'Specified native messaging host not found.',
    });
    fake.next = 'answer';
    connection.retry();
    await settle();
    expect(connection.status().state).toBe('ready');
  });

  it('`not-running`: says so and tries again every 5 s by itself', async () => {
    const { connection, fake, clock } = setup({ mode: 'not-running' });
    expect((await connection.start()).state).toBe('not-running');
    expect(connection.status().retryAt).toBeGreaterThan(Date.now());
    expect(clock.delays()).toEqual([RETRY_MS]);
    expect(clock.fire()).toBe(RETRY_MS);
    await settle();
    expect(fake.ports).toHaveLength(2);
    expect(connection.status().state).toBe('not-running');
    expect(clock.delays()).toEqual([RETRY_MS]);
  });

  it('another API version: `version-mismatch`, the companion is newer → update the extension', async () => {
    const { connection } = setup({ mode: 'version' });
    expect(await connection.start()).toMatchObject({ state: 'version-mismatch', update: 'extension' });
  });

  it('connected without projects: `ready-empty`; with them: `ready`', async () => {
    expect((await setup({ mode: 'empty' }).connection.start()).state).toBe('ready-empty');
    const { connection, states } = setup();
    expect(await connection.start()).toMatchObject({ state: 'ready', companion: '0.1.0' });
    expect(states).toEqual(['no-permission…', 'ready']);
  });

  it('a lost port: `reconnecting`, a new port at once, `ready` again; calls made meanwhile wait for it', async () => {
    const { connection, fake, clock, states } = setup();
    await connection.start();
    fake.ports[0]!.lose();
    await settle();
    expect(connection.status().state).toBe('reconnecting');
    const waiting = connection.client();
    expect(clock.fire()).toBe(0);
    await settle();
    expect(connection.status().state).toBe('ready');
    expect(fake.ports).toHaveLength(2);
    expect((await waiting).closed).toBe(false);
    expect(states.slice(-3)).toEqual(['reconnecting', 'reconnecting…', 'ready']);
  });

  it('a lost port that does not come back: a few tries, then `not-running` with its retry', async () => {
    const { connection, fake, clock, links } = setup();
    await connection.start();
    // From now on the supervisor is gone: the relay says so and exits.
    links.open = fakeCompanion({ mode: 'not-running' }).openLink;
    fake.ports[0]!.lose();
    await settle();
    let tries = 0;
    while (connection.status().state === 'reconnecting' && tries < 10) {
      clock.fire();
      await settle();
      tries++;
    }
    expect(connection.status().state).toBe('not-running');
  });

  it('a companion that stops and stays away: `not-running` held — what it offered stays known, calls fail at once; back: `ready`', async () => {
    const { connection, fake, clock, links } = setup();
    await connection.start();
    const offered = connection.welcome()!.methods;
    links.open = fakeCompanion({ mode: 'not-running' }).openLink;
    fake.ports[0]!.lose();
    await settle();
    expect(connection.status().state).toBe('reconnecting');
    expect(connection.welcome()?.methods).toEqual(offered);
    for (let tries = 0; connection.status().state === 'reconnecting' && tries < 10; tries++) {
      clock.fire();
      await settle();
    }
    expect(connection.status()).toMatchObject({ state: 'not-running', held: true });
    expect(connection.welcome()?.methods).toEqual(offered);
    const refused = (await connection.client().catch(e => e)) as unknown;
    expect(isCompanionError(refused, 'not-running')).toBe(true);
    // Its retry every 5 s keeps the page holding on.
    expect(clock.fire()).toBe(RETRY_MS);
    await settle();
    expect(connection.status()).toMatchObject({ state: 'not-running', held: true });
    links.open = fakeCompanion().openLink;
    clock.fire();
    await settle();
    expect(connection.status().state).toBe('ready');
    expect(connection.status().held).toBeFalsy();
  });

  /** Connected, then the companion stops and stays away: `not-running`, held. */
  const heldAway = async () => {
    const made = setup();
    const { connection, fake, clock, links } = made;
    await connection.start();
    links.open = fakeCompanion({ mode: 'not-running' }).openLink;
    fake.ports[0]!.lose();
    await settle();
    for (let tries = 0; connection.status().state === 'reconnecting' && tries < 10; tries++) {
      clock.fire();
      await settle();
    }
    expect(connection.status()).toMatchObject({ state: 'not-running', held: true });
    return made;
  };

  it('the companion removed while it is away: `not-installed` stays held — what it offered known, calls fail; «Check again» once it is back: `ready`', async () => {
    const { connection, clock, links } = await heldAway();
    const offered = connection.welcome()!.methods;
    const gone = fakeCompanion();
    gone.next = 'not-found';
    links.open = gone.openLink;
    expect(clock.fire()).toBe(RETRY_MS);
    await settle();
    expect(connection.status()).toMatchObject({ state: 'not-installed', held: true });
    expect(connection.welcome()?.methods).toEqual(offered);
    expect(isCompanionError(await connection.client().catch((e: unknown) => e), 'not-running')).toBe(true);
    // Nothing tries again by itself: the person installs it and checks again.
    expect(clock.delays()).toEqual([]);
    links.open = fakeCompanion().openLink;
    connection.retry();
    await settle();
    expect(connection.status().state).toBe('ready');
    expect(connection.status().held).toBeFalsy();
  });

  it('the permission taken back while it is away: `no-permission` stays held; given back, the page connects without a reload', async () => {
    const { connection, permission, links, reload } = await heldAway();
    permission.remove();
    expect(connection.status()).toMatchObject({ state: 'no-permission', held: true });
    expect(connection.welcome()).not.toBeNull();
    // «Check again» without the permission keeps holding too.
    connection.retry();
    await settle();
    expect(connection.status()).toMatchObject({ state: 'no-permission', held: true });
    links.open = fakeCompanion().openLink;
    expect(await connection.grant()).toBe(true);
    await settle();
    expect(connection.status().state).toBe('ready');
    expect(connection.status().held).toBeFalsy();
    expect(reload).not.toHaveBeenCalled();
  });

  it('another version while it is away: `version-mismatch` stays held', async () => {
    const { connection, clock, links } = await heldAway();
    links.open = fakeCompanion({ mode: 'version' }).openLink;
    clock.fire();
    await settle();
    expect(connection.status()).toMatchObject({ state: 'version-mismatch', held: true });
  });

  /** The companion lets this relay not in: it is another version's, or not its own at all. */
  const refusing =
    (opened: { count: number }): ConnectionDeps['openLink'] =>
    events => {
      opened.count++;
      const error = { code: 'peer-not-allowed', message: 'this process may not connect' };
      return {
        send: () => queueMicrotask(() => events.onMessage({ type: 'error', id: null, error })),
        close: () => undefined,
      };
    };

  it('an update taken back: the relay that waited is refused, a new one is tried at once — `ready`, never `not-installed`', async () => {
    const { connection, clock, links, states } = await heldAway();
    const offered = connection.welcome()!.methods;
    const opened = { count: 0 };
    links.open = refusing(opened);
    expect(clock.fire()).toBe(RETRY_MS);
    await settle();
    expect(opened.count).toBe(1);
    expect(connection.status()).toMatchObject({ state: 'not-running', held: true });
    expect(connection.welcome()?.methods).toEqual(offered);
    links.open = fakeCompanion().openLink;
    expect(clock.fire()).toBe(0);
    await settle();
    expect(connection.status().state).toBe('ready');
    expect(states.some(state => state.startsWith('not-installed'))).toBe(false);
  });

  it('a port lost a moment ago and the new relay refused: still `reconnecting`, then `ready`', async () => {
    const { connection, fake, clock, links } = setup();
    await connection.start();
    links.open = refusing({ count: 0 });
    fake.ports[0]!.lose();
    await settle();
    expect(clock.fire()).toBe(0);
    await settle();
    expect(connection.status().state).toBe('reconnecting');
    const waiting = connection.client();
    links.open = fakeCompanion().openLink;
    expect(clock.fire()).toBe(0);
    await settle();
    expect(connection.status().state).toBe('ready');
    expect((await waiting).closed).toBe(false);
  });

  it('refused every time: a few tries with their pauses, then `not-installed`, and nothing tries again by itself', async () => {
    const { connection, clock, links } = await heldAway();
    const opened = { count: 0 };
    links.open = refusing(opened);
    clock.fire();
    await settle();
    const pauses: (number | null)[] = [];
    while (clock.delays().length > 0 && pauses.length < 10) {
      pauses.push(clock.fire());
      await settle();
    }
    expect(pauses).toEqual([...RECONNECT_MS]);
    expect(opened.count).toBe(1 + RECONNECT_MS.length);
    expect(connection.status()).toMatchObject({ state: 'not-installed', held: true });
    // «Check again» asks once, not a few times more.
    connection.retry();
    await settle();
    expect(opened.count).toBe(2 + RECONNECT_MS.length);
    expect(clock.delays()).toEqual([]);
  });

  it('refused at the first connection, nothing waited for: `not-installed` at once', async () => {
    const { connection, clock, links } = setup();
    const opened = { count: 0 };
    links.open = refusing(opened);
    expect(await connection.start()).toMatchObject({ state: 'not-installed', detail: 'this process may not connect' });
    expect(opened.count).toBe(1);
    expect(clock.delays()).toEqual([]);
  });

  it('the permission taken back while connected, and a companion not installed from the start: not held', async () => {
    const connected = setup();
    await connected.connection.start();
    connected.permission.remove();
    expect(connected.connection.status().held).toBeFalsy();
    const none = setup();
    none.fake.next = 'not-found';
    expect(await none.connection.start()).toMatchObject({ state: 'not-installed' });
    expect(none.connection.status().held).toBeFalsy();
  });

  it('a companion not running from the start is not held: nothing was shown of it', async () => {
    const { connection } = setup({ mode: 'not-running' });
    await connection.start();
    expect(connection.status().state).toBe('not-running');
    expect(connection.status().held).toBeFalsy();
    expect(connection.welcome()).toBeNull();
  });

  it('the server restarted: `reconnecting` while the list is read again, then `ready`', async () => {
    const { connection, fake, states } = setup();
    await connection.start();
    fake.emit('server.restarted', null, {});
    await settle();
    expect(states.slice(-2)).toEqual(['reconnecting', 'ready']);
  });

  it('the permission removed: `no-permission`, and the page closes its port itself', async () => {
    const { connection, fake, permission } = setup();
    await connection.start();
    permission.remove();
    expect(connection.status().state).toBe('no-permission');
    expect(fake.ports[0]!.closedByPage).toBe(true);
    const error = await connection.client().catch((e: unknown) => e);
    expect(isCompanionError(error, 'not-running')).toBe(true);
  });

  it('leaving the section closes the port and forgets Chrome’s listeners', async () => {
    const { connection, fake, permission } = setup();
    await connection.start();
    connection.dispose();
    expect(fake.ports[0]!.closedByPage).toBe(true);
    expect(permission.listeners()).toBe(0);
  });
});

describe('granted while the service worker runs (companion-grant-connect)', () => {
  /** The worker's connection: `reload` restarts the extension (src/background/companion/restart.ts). */
  const worker = (answer: boolean | Promise<boolean> = true) => {
    const made = setup({ granted: false });
    made.reload.mockImplementation(() => answer);
    return made;
  };

  it('granted on a page, this worker without connectNative: `no-permission` restarting at once, the extension restarts once, no port', async () => {
    const { connection, permission, reload, fake } = worker(new Promise<boolean>(() => undefined));
    await connection.start();
    permission.add();
    await settle();
    expect(connection.status()).toMatchObject({ state: 'no-permission', connecting: true, restart: 'extension' });
    expect(reload).toHaveBeenCalledTimes(1);
    expect(fake.ports).toHaveLength(0);
    // The page's «granted» on top of Chrome's event: no second restart.
    connection.retry();
    await settle();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('granted, and this context has connectNative: it connects, never restarts', async () => {
    const { connection, permission, reload, fake } = worker();
    await connection.start();
    permission.state.usable = true;
    permission.add();
    await settle();
    expect(connection.status().state).toBe('ready');
    expect(reload).not.toHaveBeenCalled();
    expect(fake.ports).toHaveLength(1);
  });

  it('a worker started after the grant (connectNative there): connects at its start, no restart', async () => {
    const { connection, permission, reload } = setup();
    permission.state.usable = true;
    expect((await connection.start()).state).toBe('ready');
    expect(reload).not.toHaveBeenCalled();
  });

  it('a worker started with the permission held but no connectNative restarts the extension; it will not twice: «restart Chrome», no loop', async () => {
    const { connection, permission, reload, clock, fake } = worker(false);
    permission.state.granted = true;
    await connection.start();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(connection.status()).toMatchObject({ state: 'no-permission', connecting: false, restart: 'browser' });
    // Nothing tries it again by itself.
    expect(clock.fire()).toBeNull();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(fake.ports).toHaveLength(0);
  });

  it('the port refused as not available while Chrome holds the permission: the extension restarts', async () => {
    const { connection, permission, reload, links } = worker(new Promise<boolean>(() => undefined));
    permission.state.granted = true;
    permission.state.usable = true;
    links.open = events => {
      queueMicrotask(() => events.onClose({ kind: 'unavailable', message: 'connectNative is not available' }));
      return { send: () => undefined, close: () => undefined };
    };
    void connection.start();
    await settle();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(connection.status()).toMatchObject({ state: 'no-permission', restart: 'extension' });
  });

  it('not available and no longer held: `no-permission`, nothing restarts', async () => {
    const { connection, reload, links, permission } = worker();
    permission.state.granted = true;
    permission.state.usable = true;
    links.open = events => {
      // Taken back as the port was opened.
      permission.state.granted = false;
      queueMicrotask(() => events.onClose({ kind: 'unavailable', message: 'connectNative is not available' }));
      return { send: () => undefined, close: () => undefined };
    };
    void connection.start();
    await settle();
    expect(connection.status()).toMatchObject({ state: 'no-permission', connecting: false });
    expect(reload).not.toHaveBeenCalled();
  });

  it('the click on a page of the worker’s connection: granted without connectNative restarts instead of connecting', async () => {
    const { connection, reload, fake } = worker(new Promise<boolean>(() => undefined));
    await connection.start();
    expect(await connection.grant()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(connection.status().restart).toBe('extension');
    expect(fake.ports).toHaveLength(0);
  });
});

describe('the installation’s number in `hello` (D42, the companion’s step O3)', () => {
  const helloOf = (port: { sent: unknown[] }): Record<string, unknown> => port.sent[0] as Record<string, unknown>;

  it('said in every handshake, the same one; made at the first connection', async () => {
    const install = memoryCompanionInstall();
    const { connection, fake, clock } = setup({ install });
    expect(install.kept.value).toBeUndefined();
    await connection.start();
    const number = install.kept.value as string;
    expect(helloOf(fake.ports[0]!)).toEqual({ type: 'hello', extension: '1.2.3', api: [1], install: number });
    fake.ports[0]!.lose();
    await settle();
    clock.fire();
    await settle();
    expect(connection.status().state).toBe('ready');
    expect(helloOf(fake.ports[1]!).install).toBe(number);
    expect(fake.companion.installs).toEqual([number, number]);
  });

  it('no storage, a malformed number, a storage that fails: the handshake goes without it, no error', async () => {
    const cases: CompanionInstall[] = [
      { get: () => Promise.resolve(null) },
      { get: () => Promise.reject(new Error('storage')) },
      {
        get: () => {
          throw new Error('storage');
        },
      },
    ];
    for (const install of cases) {
      const { connection, fake } = setup({ install });
      await connection.start();
      expect(connection.status().state).toBe('ready');
      expect(helloOf(fake.ports[0]!)).not.toHaveProperty('install');
      expect(fake.companion.installs).toEqual([null]);
    }
  });

  it('a page without the seam says none', async () => {
    const { connection, fake } = setup();
    await connection.start();
    expect(helloOf(fake.ports[0]!)).toEqual({ type: 'hello', extension: '1.2.3', api: [1] });
  });
});

describe('the languages of the editor in `hello` (D62, `hello.languages`)', () => {
  const LIST = [
    { id: 'text', label: 'Plain text', extensions: ['txt'] },
    { id: 'rust', label: 'Rust', extensions: ['rs'] },
  ];
  const languages = () => Promise.resolve(LIST);
  const said = (port: { sent: unknown[] }) => (port.sent[0] as Record<string, unknown>).languages;

  it('a companion that takes them: said in every handshake, after a lost port too', async () => {
    const { connection, fake, clock } = setup({ languages });
    await connection.start();
    expect(connection.status().state).toBe('ready');
    expect(said(fake.ports[0]!)).toEqual(LIST);
    fake.ports[0]!.lose();
    await settle();
    clock.fire();
    await settle();
    expect(connection.status().state).toBe('ready');
    expect(fake.companion.languagesSaid).toEqual([LIST, LIST]);
  });

  it('a companion before the field: one more handshake at once without it, `ready`, no state in between; not sent again', async () => {
    const { connection, fake, clock, states } = setup({ languages, companion: { helloLanguages: 'refuse' } });
    await connection.start();
    expect(connection.status().state).toBe('ready');
    expect(fake.companion.languagesSaid).toEqual([LIST, null]);
    expect(states).toEqual(['no-permission…', 'ready']);
    // A lost port: the next handshake goes without the field — no refusal again.
    fake.ports.at(-1)!.lose();
    await settle();
    clock.fire();
    await settle();
    expect(connection.status().state).toBe('ready');
    expect(fake.companion.languagesSaid).toEqual([LIST, null, null]);
  });

  it('another refusal is not taken for the field: no second handshake without it', async () => {
    const { connection, fake } = setup({ languages, mode: 'not-running' });
    await connection.start();
    expect(connection.status().state).toBe('not-running');
    expect(fake.companion.languagesSaid).toEqual([LIST]);
  });

  it('a list that cannot be made, and a page without the seam: the handshake goes without it', async () => {
    const failing = setup({ languages: () => Promise.reject(new Error('no list')) });
    await failing.connection.start();
    expect(failing.connection.status().state).toBe('ready');
    expect(failing.fake.companion.languagesSaid).toEqual([null]);
    const none = setup();
    await none.connection.start();
    expect(none.fake.companion.languagesSaid).toEqual([null]);
  });
});

describe('the browser’s profile (`hello.profile`, `welcome.profile`)', () => {
  const helloOf = (port: { sent: unknown[] }) => port.sent[0] as Record<string, unknown>;
  const methodsOf = (port: { sent: unknown[] }): string[] =>
    port.sent.flatMap(f => ((f as { type?: string }).type === 'call' ? [(f as { method: string }).method] : []));
  const other = { id: 'b_workaaaaaa', name: 'Work' };
  /** A page with a number and a name store, and a companion as asked. */
  const paged = (options: Parameters<typeof setup>[0] = {}, name = memoryProfileName()) => ({
    name,
    ...setup({ install: memoryCompanionInstall(), profileName: name, ...options }),
  });

  it('nobody else’s projects there: this profile is chosen at the handshake, with the companion’s name for it', async () => {
    const { connection, fake } = paged();
    await connection.start();
    expect(helloOf(fake.ports[0]!).profile).toEqual({});
    expect(connection.status()).toMatchObject({
      state: 'ready',
      profile: { name: expect.stringMatching(/^DevTabDev-[0-9a-f]{4}$/), named: false, namedMs: 0 },
    });
  });

  it('a companion before profiles: one more handshake at once without the field, `ready` as always, no profile; asked anew each time', async () => {
    const { connection, fake, clock, states, name } = paged(
      { companion: { profiles: false } },
      memoryProfileName({ name: 'Home', namedMs: 1 }),
    );
    await connection.start();
    expect(fake.companion.profilesSaid).toEqual([{ name: 'Home', namedMs: 1 }, null]);
    expect(states).toEqual(['no-permission…', 'ready']);
    expect(connection.status().profile).toBeUndefined();
    // Nothing of profiles is sent to it, and the name stays here.
    await name.set({ name: 'Laptop', namedMs: 2 });
    await settle();
    expect(methodsOf(fake.ports.at(-1)!).filter(m => m.startsWith('profile'))).toEqual([]);
    // It may have been updated since: the next connection says it again.
    fake.ports.at(-1)!.lose();
    await settle();
    clock.fire();
    await settle();
    expect(connection.status().state).toBe('ready');
    expect(fake.companion.profilesSaid.slice(2)).toEqual([{ name: 'Laptop', namedMs: 2 }, null]);
  });

  it('one before `hello.languages` too: the profile goes first, then the languages; the languages are not said again', async () => {
    const list = [{ id: 'rust', label: 'Rust', extensions: ['rs'] }];
    const { connection, fake, clock } = paged({
      languages: () => Promise.resolve(list),
      companion: { profiles: false, helloLanguages: 'refuse' },
    });
    await connection.start();
    expect(connection.status().state).toBe('ready');
    expect(fake.companion.profilesSaid).toEqual([{}, null, null]);
    expect(fake.companion.languagesSaid).toEqual([list, list, null]);
    fake.ports.at(-1)!.lose();
    await settle();
    clock.fire();
    await settle();
    expect(fake.companion.profilesSaid.slice(3)).toEqual([{}, null]);
    expect(fake.companion.languagesSaid.slice(3)).toEqual([null, null]);
  });

  it('an extension before profiles with this companion: its `hello` without the field is taken, everything is listed', async () => {
    const { connection, fake } = setup({
      install: memoryCompanionInstall(),
      companion: { profiles: { others: [other] } },
    });
    await connection.start();
    expect(helloOf(fake.ports[0]!)).not.toHaveProperty('profile');
    expect(connection.status().state).toBe('ready');
    const client = await connection.client();
    expect(await client.call('projects.list', {})).toHaveLength(1);
  });

  it('a page without a number asks nothing about profiles', async () => {
    const { connection, fake } = setup({
      install: { get: () => Promise.resolve(null) },
      profileName: memoryProfileName({ name: 'Home', namedMs: 1 }),
      companion: { profiles: { others: [other] } },
    });
    await connection.start();
    expect(helloOf(fake.ports[0]!)).not.toHaveProperty('profile');
    expect(connection.status().state).toBe('ready');
    expect(connection.status().profile).toBeUndefined();
  });

  it('other profiles there: `profile-choice`, and no list is asked for; «New profile» — an empty list, rightly', async () => {
    const { connection, fake, states } = paged({ companion: { profiles: { others: [other] } } });
    await connection.start();
    expect(connection.status()).toMatchObject({ state: 'profile-choice', connecting: false });
    expect(connection.status().profile).toBeUndefined();
    // What the companion says meanwhile asks for no list either.
    fake.emit('projects.changed', null, {});
    fake.emit('server.restarted', null, {});
    await settle();
    expect(connection.status().state).toBe('profile-choice');
    expect(methodsOf(fake.ports[0]!)).toEqual([]);
    const client = await connection.client();
    await expect(client.call('scratch.list', {})).rejects.toMatchObject({ code: 'unknown-method' });
    await expect(client.call('projects.list', {})).rejects.toMatchObject({ code: 'profile-not-chosen' });
    const before = states.length;
    await client.call('profile.choose', {});
    await settle();
    expect(connection.status()).toMatchObject({ state: 'ready-empty', profile: { named: false } });
    expect(states.slice(before)).not.toContain('reconnecting');
  });

  it('«Continue as»: the projects of that profile, and its name', async () => {
    const { connection } = paged({ companion: { profiles: { others: [other] } } });
    await connection.start();
    await (await connection.client()).call('profile.choose', { profile: other.id });
    await settle();
    expect(connection.status()).toMatchObject({ state: 'ready', profile: { id: other.id, name: 'Work', named: true } });
  });

  describe('the browser this is (`profile.setBrowser`)', () => {
    const saidIn = (port: { sent: unknown[] }) =>
      port.sent.flatMap(f => {
        const { method, params } = f as { method?: string; params?: unknown };
        return method === 'profile.setBrowser' ? [params] : [];
      });

    it('said after every welcome: a profile known before the companion kept browsers gets its own', async () => {
      const { connection, fake, clock } = paged({ browser: 'chrome' });
      await connection.start();
      await settle();
      expect(saidIn(fake.ports[0]!)).toEqual([{ browser: 'chrome' }]);
      expect([...fake.companion.byProfile!.profiles.values()].map(p => [...p.browsers])).toEqual([['chrome']]);
      fake.ports[0]!.lose();
      await settle();
      clock.fire();
      await settle();
      expect(saidIn(fake.ports.at(-1)!)).toEqual([{ browser: 'chrome' }]);
    });

    it('said before the choice too: the profile it ends with has it', async () => {
      const { connection, fake } = paged({ browser: 'firefox', companion: { profiles: { others: [other] } } });
      await connection.start();
      await settle();
      expect(connection.status().state).toBe('profile-choice');
      await (await connection.client()).call('profile.choose', { profile: other.id });
      expect([...fake.companion.byProfile!.profiles.get(other.id)!.browsers]).toEqual(['firefox']);
    });

    it('a companion that does not keep it (0.3.0), a page without a number, a browser not known: not said, all as before', async () => {
      const before = paged({ browser: 'chrome', companion: { profiles: { browsers: false } } });
      await before.connection.start();
      const nameless = setup({ browser: 'chrome', install: { get: () => Promise.resolve(null) } });
      await nameless.connection.start();
      const unknown = paged();
      await unknown.connection.start();
      await settle();
      for (const { fake, connection } of [before, nameless, unknown]) {
        expect(connection.status().state).toBe('ready');
        expect(fake.ports.flatMap(saidIn)).toEqual([]);
        expect(fake.ports).toHaveLength(1);
      }
    });
  });

  it('the companion lost while it waits for the choice: connects again and asks again, nothing held', async () => {
    const { connection, fake, clock, states } = paged({ companion: { profiles: { others: [other] } } });
    await connection.start();
    fake.ports[0]!.lose();
    await settle();
    expect(connection.status()).toMatchObject({ state: 'profile-choice', connecting: true });
    clock.fire();
    await settle();
    expect(connection.status()).toMatchObject({ state: 'profile-choice', connecting: false });
    expect(states).not.toContain('reconnecting');
    expect(connection.status().held).toBeUndefined();
  });

  it('whose is whose cannot be read: `profile-unavailable`, no list asked for; «Check again» shakes hands anew', async () => {
    const { connection, fake } = paged({ companion: { profiles: { unavailable: true } } });
    await connection.start();
    expect(connection.status().state).toBe('profile-unavailable');
    expect(methodsOf(fake.ports[0]!)).toEqual([]);
    connection.retry();
    await settle();
    expect(fake.ports).toHaveLength(2);
    expect(connection.status().state).toBe('profile-unavailable');
  });

  it('the companion a page was connected to asks for the profile after an update: the page holds on to what it showed', async () => {
    const { connection, fake, clock, links } = paged();
    await connection.start();
    expect(connection.status().state).toBe('ready');
    const updated = fakeCompanion({ profiles: { others: [other] } });
    links.open = updated.openLink;
    fake.ports[0]!.lose();
    await settle();
    clock.fire();
    await settle();
    expect(connection.status()).toMatchObject({ state: 'profile-choice', held: true });
  });

  describe('its name, given here and in the companion: the later one on both sides', () => {
    it('named here before: said in `hello`, the profile has it', async () => {
      const { connection, name } = paged({}, memoryProfileName({ name: 'Home', namedMs: 5 }));
      await connection.start();
      await settle();
      expect(connection.status().profile).toMatchObject({ name: 'Home', named: true, namedMs: 5 });
      expect(name.kept).toEqual({ name: 'Home', namedMs: 5 });
    });

    it('named here while connected: the companion hears it, its time is kept; the same is not sent twice', async () => {
      const { connection, fake, name } = paged();
      await connection.start();
      await name.set({ name: 'Home', namedMs: Date.now() });
      await settle();
      const { profile } = connection.status();
      expect(profile).toMatchObject({ name: 'Home', named: true });
      expect(name.kept).toEqual({ name: 'Home', namedMs: profile!.namedMs });
      expect(methodsOf(fake.ports[0]!).filter(m => m === 'profile.setName')).toHaveLength(1);
    });

    it('renamed in the companion while connected: kept here; an older name of its own does not replace a later one', async () => {
      const { connection, fake, name } = paged();
      await connection.start();
      const [mine] = fake.companion.byProfile!.profiles.keys();
      fake.companion.byProfile!.rename(mine!, 'Office', 1_000);
      await settle();
      expect(connection.status().profile).toMatchObject({ name: 'Office', namedMs: 1_000 });
      expect(name.kept).toEqual({ name: 'Office', namedMs: 1_000 });
    });

    it('renamed in the companion while the page was closed: its later name is kept here; an earlier one is replaced there', async () => {
      const install = memoryCompanionInstall();
      const name = memoryProfileName({ name: 'Home', namedMs: 5 });
      const first = setup({ install, profileName: name });
      await first.connection.start();
      const mine = first.connection.status().profile!.id;
      const { byProfile } = first.fake.companion;
      first.connection.dispose();
      await settle();
      byProfile!.rename(mine, 'Office', 9);
      const again = createConnection({
        permission: first.permission.gate,
        openLink: first.fake.openLink,
        extension: '1.2.3',
        install,
        profileName: name,
        timers: first.clock.timers,
      });
      await again.start();
      await settle();
      expect(name.kept).toEqual({ name: 'Office', namedMs: 9 });
      expect(again.status().profile).toMatchObject({ name: 'Office' });
    });

    it('a name the companion refuses is asked once and stays here', async () => {
      const { connection, fake, name } = paged();
      await connection.start();
      fake.companion.failNext('profile.setName', 'invalid-params', { field: 'name' });
      await name.set({ name: 'Home', namedMs: 5 });
      await settle();
      fake.emit('profiles.changed', null, { profile: connection.status().profile });
      await settle();
      expect(name.kept).toEqual({ name: 'Home', namedMs: 5 });
      expect(methodsOf(fake.ports[0]!).filter(m => m === 'profile.setName')).toHaveLength(1);
    });
  });
});

describe('a companion never set up, and one that is', () => {
  it('no project, no trusted folder, no environment captured: `not-initialised`', async () => {
    const { connection } = setup({ mode: 'fresh' });
    expect((await connection.start()).state).toBe('not-initialised');
    // Calls still go: the page lists the (empty) projects and the companion's state.
    expect(await (await connection.client()).call('projects.list', {})).toEqual([]);
  });

  it('nothing here, but another browser profile has projects: the companion is set up — `ready-empty`', async () => {
    const { connection, fake } = setup({
      mode: 'fresh',
      install: memoryCompanionInstall(),
      profileName: memoryProfileName(),
      companion: { profiles: { others: [{ id: 'b_workaaaaaa', name: 'Work' }] } },
    });
    expect((await connection.start()).state).toBe('profile-choice');
    await (await connection.client()).call('profile.choose', {});
    await settle();
    expect(connection.status().state).toBe('ready-empty');
    expect(fake.companion.byProfile?.profiles.size).toBe(2);
  });

  it('the only other profile has no projects either: `not-initialised`', async () => {
    const { connection } = setup({
      mode: 'fresh',
      install: memoryCompanionInstall(),
      profileName: memoryProfileName(),
      companion: { profiles: { others: [{ id: 'b_workaaaaaa', name: 'Work', projects: [] }] } },
    });
    await connection.start();
    await (await connection.client()).call('profile.choose', {});
    await settle();
    expect(connection.status().state).toBe('not-initialised');
  });

  it('no project but a trusted folder: `ready-empty`', async () => {
    const { connection } = setup({ mode: 'empty' });
    expect((await connection.start()).state).toBe('ready-empty');
  });

  it('`projects.changed` reads the list again, quietly (no `reconnecting`)', async () => {
    const { connection, fake, states } = setup();
    await connection.start();
    const lists = () => fake.ports[0]!.sent.filter(f => (f as { method?: string }).method === 'projects.list').length;
    const before = lists();
    states.length = 0;
    fake.emit('projects.changed', null, {});
    await settle();
    expect(lists()).toBe(before + 1);
    expect(states).not.toContain('reconnecting');
    expect(connection.status().state).toBe('ready');
  });

  it('a companion of stage 3 (no `locations.list`) with no project is `ready-empty`, never `not-initialised`', async () => {
    const { connection } = setup({ mode: 'empty', methods: 'stage3' });
    expect((await connection.start()).state).toBe('ready-empty');
  });
});

describe('the companion’s backend', () => {
  it('offers what the welcome lists; a write an older companion does not list is refused here and never sent', async () => {
    const { connection, fake } = setup({ methods: 'stage3' });
    const backend = companionBackend(connection);
    await backend.connect();
    expect(backend.capabilities()).toMatchObject({ demo: false });
    expect(backend.capabilities().methods).toContain('search.start');
    expect(backend.capabilities().methods).not.toContain('file.save');
    const error = await backend
      .call('file.save', { project: 'p_abcdefgh23', path: 'x', baseHash: 'h', text: 't' })
      .catch((e: unknown) => e);
    expect(isCompanionError(error, 'unknown-method')).toBe(true);
    expect(fake.ports[0]!.sent.some(f => (f as { method?: string }).method === 'file.save')).toBe(false);
  });

  it('a read answered `server-restarting` (a companion started again, its server not ready) is asked again; a write is not', async () => {
    const { connection, fake } = setup();
    const backend = companionBackend(connection);
    await backend.connect();
    // Off the vectors' word-for-word answers, so the scripted failure is the one answered.
    fake.companion.addFile('p_abcdefgh23', 'added.txt', 'new\n');
    fake.companion.failNext('tree.list', 'server-restarting', { retryAfterMs: 120 });
    const listing = await backend.call('tree.list', { project: 'p_abcdefgh23', path: '' });
    expect(listing.entries.length).toBeGreaterThan(0);
    const sent = (method: string) =>
      fake.ports[0]!.sent.filter(f => (f as { method?: string }).method === method).length;
    expect(sent('tree.list')).toBe(2);
    fake.companion.failNext('file.save', 'server-restarting', { retryAfterMs: 120 });
    const refused = await backend
      .call('file.save', { project: 'p_abcdefgh23', path: 'src/new.txt', baseHash: 'h', text: 't' })
      .catch((e: unknown) => e);
    expect(isCompanionError(refused, 'server-restarting')).toBe(true);
    expect(sent('file.save')).toBe(1);
  });

  it('gives the history’s page the companion announces (`maxHistoryPage`); none when an older one does not', async () => {
    const announced = setup();
    const backend = companionBackend(announced.connection);
    await backend.connect();
    expect(backend.capabilities().historyPage).toBe(500);
    const smaller = setup({ companion: { limits: { maxHistoryPage: 40 } } });
    const small = companionBackend(smaller.connection);
    await small.connect();
    expect(small.capabilities().historyPage).toBe(40);
    const older = setup({ companion: { contentFlag: false } });
    const old = companionBackend(older.connection);
    await old.connect();
    expect(old.capabilities()).not.toHaveProperty('historyPage');
  });

  it('gives the marks of the history the companion announces (`maxMarks`, `maxMarkNameChars`); none from an older one', async () => {
    const announced = setup();
    const backend = companionBackend(announced.connection);
    await backend.connect();
    expect(backend.capabilities().historyMarks).toEqual({ most: 1000, nameChars: 100 });
    const smaller = setup({ companion: { limits: { maxMarks: 3, maxMarkNameChars: 20 } } });
    const small = companionBackend(smaller.connection);
    await small.connect();
    expect(small.capabilities().historyMarks).toEqual({ most: 3, nameChars: 20 });
    const older = setup({ companion: { marks: false } });
    const old = companionBackend(older.connection);
    await old.connect();
    expect(old.capabilities()).not.toHaveProperty('historyMarks');
    expect(old.capabilities().methods).not.toContain('history.putMark');
  });

  it('gives the history across renames the companion announces (`maxRenameHops`); none from an older one', async () => {
    const announced = setup();
    const backend = companionBackend(announced.connection);
    await backend.connect();
    expect(backend.capabilities().historyRenames).toEqual({ hops: 32 });
    const smaller = setup({ companion: { limits: { maxRenameHops: 4 } } });
    const small = companionBackend(smaller.connection);
    await small.connect();
    expect(small.capabilities().historyRenames).toEqual({ hops: 4 });
    const older = setup({ companion: { renames: false } });
    const old = companionBackend(older.connection);
    await old.connect();
    expect(old.capabilities()).not.toHaveProperty('historyRenames');
  });

  it('routes events by project (the companion’s own to every listener) and says the subscriptions again after a reconnect', async () => {
    const { connection, fake, clock } = setup();
    const backend = companionBackend(connection);
    await backend.connect();
    const heard: string[] = [];
    backend.subscribe('p_abcdefgh23', e => heard.push(`${e.name}:${e.project}`));
    await backend.call('events.subscribe', { project: 'p_abcdefgh23' });
    fake.emit('files.changed', 'p_abcdefgh23', { paths: ['a'], more: false });
    fake.emit('server.restarted', null, {});
    await settle();
    expect(heard).toEqual(['files.changed:p_abcdefgh23', 'server.restarted:null']);
    fake.ports[0]!.lose();
    await settle();
    clock.fire();
    await settle();
    await backend.call('projects.list', {});
    await settle();
    const resent = fake.ports[1]!.sent.filter(f => (f as { method?: string }).method === 'events.subscribe');
    expect(resent).toHaveLength(1);
  });
});

describe('the system may ask whether the browser may start the companion', () => {
  /** Connecting with a port the system holds back while it asks. */
  const asked = async (options: Parameters<typeof setup>[0] = {}) => {
    const s = setup({ systemMayAsk: true, ...options });
    s.fake.next = 'silent';
    void s.connection.start();
    await settle();
    return s;
  };
  const REFUSED = { kind: 'closed', message: 'An unexpected error occurred' } as const;

  it('waits with one port, however long, and says after a while what may be asked', async () => {
    const { connection, fake, clock } = await asked();
    expect(connection.status()).toMatchObject({ connecting: true });
    expect(connection.status().system).toBeUndefined();
    expect(clock.limited()).toBe(false);
    expect(clock.fire()).toBe(SYSTEM_ASKS_MS);
    expect(connection.status()).toMatchObject({ connecting: true, system: 'asking' });
    // «Check again», another page: the same port, no second question.
    connection.retry();
    await settle();
    expect(fake.ports).toHaveLength(1);
    expect(fake.ports[0]!.closedByPage).toBe(false);
    expect(clock.delays()).toEqual([]);
    fake.ports[0]!.allow();
    await settle();
    expect(connection.status().state).toBe('ready');
    expect(connection.status().system).toBeUndefined();
  });

  it('an answer at once: not a word of it', async () => {
    const { connection, clock } = setup({ systemMayAsk: true });
    const said: unknown[] = [];
    connection.onStatus(s => said.push(s.system));
    await connection.start();
    expect(connection.status().state).toBe('ready');
    expect(clock.delays()).toEqual([]);
    expect(said.filter(Boolean)).toEqual([]);
  });

  it('the port closed without a word: said, and not tried again until the person does', async () => {
    const { connection, fake, clock } = await asked();
    clock.fire();
    fake.ports[0]!.lose(REFUSED);
    await settle();
    expect(connection.status()).toEqual({
      state: 'not-running',
      connecting: false,
      detail: REFUSED.message,
      system: 'refused',
    });
    expect(clock.delays()).toEqual([]);
    connection.retry();
    await settle();
    expect(fake.ports).toHaveLength(2);
    expect(connection.status()).toMatchObject({ state: 'not-running', connecting: true });
    expect(connection.status().system).toBeUndefined();
    fake.ports[1]!.allow();
    await settle();
    expect(connection.status().state).toBe('ready');
  });

  it('the relay has spoken, so the system lets it start: the time limit and the tries are as everywhere', async () => {
    const { connection, fake, clock } = setup({ systemMayAsk: true, mode: 'not-running' });
    expect((await connection.start()).state).toBe('not-running');
    expect(connection.status().system).toBeUndefined();
    fake.next = 'silent';
    expect(clock.fire()).toBe(RETRY_MS);
    await settle();
    expect(clock.limited()).toBe(true);
    expect(clock.delays()).toEqual([]);
    fake.ports[1]!.lose(REFUSED);
    await settle();
    expect(connection.status().system).toBeUndefined();
    expect(clock.delays()).toEqual([RETRY_MS]);
  });

  it('a relay that ended without an error is no refusal', async () => {
    const { connection, fake, clock } = await asked();
    clock.fire();
    fake.ports[0]!.lose();
    await settle();
    expect(connection.status()).toMatchObject({ state: 'not-running', connecting: false });
    expect(connection.status().system).toBeUndefined();
    expect(clock.delays()).toEqual([RETRY_MS]);
  });

  it('elsewhere the same silence is only a companion that does not answer', async () => {
    const { connection, fake, clock } = await asked({ systemMayAsk: false });
    expect(clock.limited()).toBe(true);
    expect(clock.delays()).toEqual([]);
    fake.ports[0]!.lose(REFUSED);
    await settle();
    expect(connection.status().system).toBeUndefined();
    expect(clock.delays()).toEqual([RETRY_MS]);
  });
});
