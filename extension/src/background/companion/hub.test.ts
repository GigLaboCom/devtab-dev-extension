/**
 * The extension's one connection to the companion (./hub.ts) and the pages that see it through ports of
 * `chrome.runtime` (src/projects/relayConnection.ts): three tabs, one port to the relay; the calls and their streams,
 * cancellation and errors; the subscriptions counted over the pages; the activity summed; a file opened from the system
 * handed to the page with the latest focus or to a new tab; the worker's own retry only while a page waits; the worker
 * started again under a page that holds on to the companion. The relay is the scripted companion of the e2e
 * (../../projects/companion/fakeLink.ts), the ports a pair in memory, the clock the test's.
 */
import { createCompanionHub } from './hub';
import { fakeCompanion } from '@src/projects/companion/fakeLink';
import { memoryCompanionInstall } from '@src/projects/companionInstall';
import { createConnection } from '@src/projects/connection';
import { memoryProfileName } from '@src/projects/profileName';
import { createRelayConnection } from '@src/projects/relayConnection';
import { isCompanionError } from '@src/projects/types';
import { describe, expect, it, vi } from 'vitest';
import type { OpenPlacement } from './hub';
import type { ConnectionStatus } from '@src/projects/backend';
import type { Timers } from '@src/projects/companion/client';
import type { RelayPort } from '@src/projects/companion/relayWire';
import type { CompanionInstall } from '@src/projects/companionInstall';
import type { CompanionConnection } from '@src/projects/connection';
import type { PermissionGate } from '@src/projects/permission';
import type { ProfileName } from '@src/projects/profileName';

/** Turns of the event loop: the fake relay and the ports deliver a task later, never in the same turn. */
const settle = async (): Promise<void> => {
  for (let i = 0; i < 30; i++) await new Promise(resolve => setTimeout(resolve, 0));
};

/**
 * Chrome's permission. `stale`: the worker started before the grant — Chrome holds the permission after the click, but
 * this worker's `chrome.runtime` has no `connectNative` (src/background/companion/restart.ts).
 */
const permissionOf = (granted = true, stale = false) => {
  const state = { granted, usable: granted };
  const gate: PermissionGate = {
    contains: () => Promise.resolve(state.granted),
    request: () => ((state.granted = true), (state.usable ||= !stale), Promise.resolve(true)),
    usable: () => state.usable,
    onAdded: () => () => undefined,
    onRemoved: () => () => undefined,
  };
  return { gate, state };
};

/** Timers the test runs by hand; the handshake's own (15 s) never fires. */
const manualTimers = () => {
  const pending = new Map<number, { run: () => void; ms: number }>();
  let next = 1;
  const timers: Timers = {
    set: (run, ms) => (pending.set(next, { run, ms }), next++),
    clear: handle => void pending.delete(handle as number),
  };
  return {
    timers,
    fire(): boolean {
      const [id, timer] = [...pending].filter(([, t]) => t.ms < 15_000).sort((a, b) => a[1].ms - b[1].ms)[0] ?? [];
      if (!timer) return false;
      pending.delete(id!);
      timer.run();
      return true;
    },
    delays: () => [...pending.values()].map(t => t.ms).filter(ms => ms < 15_000),
  };
};

/** Two ends of a port of `chrome.runtime`: each message a task later, as a copy; a disconnect tells the other end. */
const portPair = (): { page: RelayPort; worker: RelayPort } => {
  const make = () => ({
    message: new Set<(m: unknown) => void>(),
    gone: new Set<() => void>(),
    open: true,
  });
  const a = make();
  const b = make();
  const end = (mine: ReturnType<typeof make>, theirs: ReturnType<typeof make>): RelayPort => ({
    postMessage(message) {
      if (!mine.open) throw new Error('Attempting to use a disconnected port object');
      const copy = JSON.parse(JSON.stringify(message)) as unknown;
      setTimeout(() => theirs.open && theirs.message.forEach(l => l(copy)), 0);
    },
    disconnect() {
      if (!mine.open) return;
      mine.open = false;
      theirs.open = false;
      setTimeout(() => theirs.gone.forEach(l => l()), 0);
    },
    onMessage: { addListener: l => void mine.message.add(l) },
    onDisconnect: { addListener: l => void mine.gone.add(l) },
  });
  return { page: end(a, b), worker: end(b, a) };
};

/** The lease's clock (./lease.ts): its minute runs when the test says. */
const leaseClock = () => {
  const pending = new Map<number, { run: () => void; ms: number }>();
  let next = 1;
  const timers: Timers = {
    set: (run, ms) => (pending.set(next, { run, ms }), next++),
    clear: handle => void pending.delete(handle as number),
  };
  return {
    timers,
    /** The next minute passes: the timer due runs; false when none was set. */
    minute(): boolean {
      const [id, timer] = [...pending][0] ?? [];
      if (!timer) return false;
      pending.delete(id!);
      timer.run();
      return true;
    },
    delays: () => [...pending.values()].map(t => t.ms),
  };
};

type Options = Parameters<typeof fakeCompanion>[0] & {
  granted?: boolean;
  place?: OpenPlacement;
  /** The worker started before the grant (no `connectNative` after it); `reload`: its restart of the extension. */
  stale?: boolean;
  reload?: () => Promise<boolean>;
  /** The installation's number and the profile's name: the worker says both. */
  install?: CompanionInstall;
  profileName?: ProfileName;
};

/** The worker: a hub over a connection to the fake relay; and pages that attach to it. */
const setup = (options: Options = {}) => {
  const { granted = true, place, stale = false, reload, install, profileName, ...companion } = options;
  const fake = fakeCompanion({ mode: 'normal', methods: 'all', ...companion });
  const permission = permissionOf(granted, stale);
  // Chrome's port: refused as not available where this worker has no `connectNative` (src/projects/companion/link.ts).
  const openLink: typeof fake.openLink = events => {
    if (permission.state.usable) return fake.openLink(events);
    queueMicrotask(() => events.onClose({ kind: 'unavailable', message: 'connectNative is not available' }));
    return { send: () => undefined, close: () => undefined };
  };
  const clock = manualTimers();
  const lease = leaseClock();
  const openTab = vi.fn<(hash: string) => Promise<void>>(() => Promise.resolve());
  const introduce = vi.fn(() => Promise.resolve());
  let workerPorts: RelayPort[] = [];
  const makeHub = () =>
    createCompanionHub({
      connection: keepTrying =>
        createConnection({
          permission: permission.gate,
          openLink,
          extension: '1.2.3',
          timers: clock.timers,
          keepTrying,
          ...(install && { install }),
          ...(profileName && { profileName }),
          ...(reload && { reload }),
        }),
      openTab,
      introduce: [introduce],
      ...(place && { place }),
      leaseTimers: lease.timers,
    });
  const world = { hub: makeHub() };
  /** A page; `tabId`: in that tab, as Chrome says on the worker's side (none: the menu, or a host without tabs). */
  const page = (tabId?: number): CompanionConnection =>
    createRelayConnection({
      permission: permission.gate,
      timers: clock.timers,
      connect: () => {
        const pair = portPair();
        if (tabId !== undefined) pair.worker.sender = { tab: { id: tabId, windowId: 1 } };
        workerPorts.push(pair.worker);
        const hub = world.hub;
        setTimeout(() => hub.attach(pair.worker), 0);
        return pair.page;
      },
    });
  /** The worker goes (asleep, or started again): every page's port closes; a new worker answers the next ones. */
  const restartWorker = () => {
    const ports = workerPorts;
    workerPorts = [];
    world.hub = makeHub();
    for (const port of ports) port.disconnect();
  };
  return { fake, permission, clock, lease, openTab, introduce, world, page, restartWorker };
};

const sentCalls = (fake: ReturnType<typeof fakeCompanion>, method: string) =>
  fake.ports.flatMap(p => p.sent).filter(f => (f as { method?: string }).method === method);

describe('one connection to the companion for every page', () => {
  it('three tabs: all see the companion, and the relay has one port', async () => {
    const { fake, page } = setup();
    const tabs = [page(), page(), page()];
    const states = await Promise.all(tabs.map(t => t.start()));
    await settle();
    expect(states.map(s => s.state)).toEqual(['ready', 'ready', 'ready']);
    expect(tabs.map(t => t.status().state)).toEqual(['ready', 'ready', 'ready']);
    expect(tabs.every(t => t.welcome()?.methods.includes('projects.list'))).toBe(true);
    expect(fake.ports).toHaveLength(1);
    expect(fake.ports[0]!.sent.filter(f => (f as { type: string }).type === 'hello')).toHaveLength(1);
  });

  it('the worker connects when it starts if the permission is held — before any page', async () => {
    const { fake, world } = setup();
    await world.hub.start();
    expect(world.hub.connection.status().state).toBe('ready');
    expect(fake.ports).toHaveLength(1);
  });

  it('a tab that comes later finds the companion connected: no new handshake', async () => {
    const { fake, page, world } = setup();
    await world.hub.start();
    const late = page();
    await settle();
    expect(late.status()).toMatchObject({ state: 'ready', connecting: false });
    expect(fake.ports).toHaveLength(1);
  });

  it('without the permission nothing is opened; the page’s grant makes the worker connect', async () => {
    const { fake, page } = setup({ granted: false });
    const tab = page();
    expect((await tab.start()).state).toBe('no-permission');
    expect(fake.ports).toHaveLength(0);
    expect(await tab.grant()).toBe(true);
    await settle();
    expect(tab.status().state).toBe('ready');
    expect(fake.ports).toHaveLength(1);
  });

  it('granted on a page while the worker runs without connectNative: «connecting» at once, then «restarts to connect»; the extension restarts once, no port', async () => {
    const reload = vi.fn(() => new Promise<boolean>(() => undefined));
    const { fake, page, permission } = setup({ granted: false, stale: true, reload });
    const tab = page(1);
    expect((await tab.start()).state).toBe('no-permission');
    const seen: ConnectionStatus[] = [];
    tab.onStatus(status => seen.push(status));
    expect(await tab.grant()).toBe(true);
    // Before the worker says anything: the page shows that it connects, not «Not connected».
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ state: 'no-permission', connecting: true });
    expect(seen[0]?.restart).toBeUndefined();
    await settle();
    expect(permission.state).toEqual({ granted: true, usable: false });
    expect(tab.status()).toMatchObject({ state: 'no-permission', connecting: true, restart: 'extension' });
    expect(reload).toHaveBeenCalledTimes(1);
    expect(fake.ports).toHaveLength(0);
  });

  it('the restart that did not help: the page says to restart Chrome, settled, and nothing restarts again', async () => {
    const reload = vi.fn(() => Promise.resolve(false));
    const { fake, page, clock } = setup({ granted: false, stale: true, reload });
    const tab = page(1);
    await tab.start();
    await tab.grant();
    await settle();
    expect(tab.status()).toMatchObject({ state: 'no-permission', connecting: false, restart: 'browser' });
    while (clock.fire()) await settle();
    expect(reload).toHaveBeenCalledTimes(1);
    expect(fake.ports).toHaveLength(0);
  });

  it('calls of several pages are answered, each to its own page; an error comes back in the API’s form', async () => {
    const { page } = setup();
    const [a, b] = [page(), page()];
    await Promise.all([a.start(), b.start()]);
    const [ca, cb] = await Promise.all([a.client(), b.client()]);
    const [la, lb] = await Promise.all([ca.call('projects.list', {}), cb.call('projects.list', {})]);
    expect(la).toEqual(lb);
    expect(Array.isArray(la)).toBe(true);
    const failed = await ca.call('tree.list', { project: 'p_nosuchproj1', path: '' }).catch(e => e as unknown);
    expect(isCompanionError(failed)).toBe(true);
  });

  it('the parts of a stream reach the page that asked, in order', async () => {
    const { page } = setup();
    const tab = page();
    await tab.start();
    const client = await tab.client();
    const parts: unknown[] = [];
    const projects = (await client.call('projects.list', {})) as { id: string }[];
    await client.call(
      'search.start',
      { project: projects[0]!.id, pattern: 'e' },
      { onStream: part => parts.push(part) },
    );
    expect(parts.length).toBeGreaterThan(0);
  });

  it('subscriptions are counted over the pages: the companion hears the first and the last', async () => {
    const { fake, page } = setup();
    const [a, b] = [page(), page()];
    await Promise.all([a.start(), b.start()]);
    const [ca, cb] = await Promise.all([a.client(), b.client()]);
    const project = ((await ca.call('projects.list', {})) as { id: string }[])[0]!.id;
    await ca.call('events.subscribe', { project });
    await cb.call('events.subscribe', { project });
    expect(sentCalls(fake, 'events.subscribe')).toHaveLength(1);

    // A project's event reaches the pages subscribed to it.
    const heard = { a: 0, b: 0 };
    a.onEvent(e => e.project === project && heard.a++);
    b.onEvent(e => e.project === project && heard.b++);
    fake.emit('files.changed', project, { paths: ['x'], more: false });
    await settle();
    expect(heard).toEqual({ a: 1, b: 1 });

    await cb.call('events.unsubscribe', { project });
    expect(sentCalls(fake, 'events.unsubscribe')).toHaveLength(0);
    fake.emit('files.changed', project, { paths: ['y'], more: false });
    await settle();
    expect(heard).toEqual({ a: 2, b: 1 });

    // The last page with it goes: its subscription is given back.
    a.dispose();
    await settle();
    expect(sentCalls(fake, 'events.unsubscribe')).toHaveLength(1);
  });

  it('the activity of the pages is summed; a file goes to the visible page with the latest focus', async () => {
    const { fake, page } = setup({ openFiles: true });
    const [a, b, c] = [page(), page(), page()];
    await Promise.all([a.start(), b.start(), c.start()]);
    const [ca, cb] = await Promise.all([a.client(), b.client()]);
    await ca.call('page.activity', { visible: true, focusedAt: 1_000 });
    await cb.call('page.activity', { visible: false, focusedAt: 5_000 });
    const told = sentCalls(fake, 'page.activity').map(f => (f as { params: unknown }).params);
    // The companion sends `scratch.changed` (its welcome says so): scratches come to this worker too (D63).
    expect(told.at(-1)).toEqual({ visible: true, focusedAt: 5_000, opens: ['scratch'] });

    const got = { a: [] as unknown[], b: [] as unknown[], c: [] as unknown[] };
    a.onEvent(e => e.name === 'open.requested' && got.a.push(e.data));
    b.onEvent(e => e.name === 'open.requested' && got.b.push(e.data));
    c.onEvent(e => e.name === 'open.requested' && got.c.push(e.data));
    const token = 'a'.repeat(32);
    fake.emit('open.requested', null, { token });
    await settle();
    expect(got).toEqual({ a: [{ token }], b: [], c: [] });
  });

  it('a file with no page that told its activity opens a new tab on its token', async () => {
    const { fake, page, openTab } = setup({ openFiles: true });
    const tab = page();
    await tab.start();
    await settle();
    // The worker told the companion of itself, so it is handed the file and not left to start a browser.
    expect(sentCalls(fake, 'page.activity').map(f => (f as { params: unknown }).params)).toEqual([
      { visible: false, focusedAt: 0, opens: ['scratch'] },
    ]);
    const token = 'b'.repeat(32);
    fake.emit('open.requested', null, { token });
    fake.emit('open.requested', null, { token: '../not-a-token' });
    await settle();
    expect(openTab.mock.calls).toEqual([[`#/projects/open/${token}`]]);
  });

  it('a companion before `scratch.changed` is not told that scratches come: it would refuse the field', async () => {
    const { fake, world } = setup({ openFiles: true, scratchEvents: false });
    await world.hub.start();
    await settle();
    expect(sentCalls(fake, 'page.activity').map(f => (f as { params: unknown }).params)).toEqual([
      { visible: false, focusedAt: 0 },
    ]);
  });

  describe('by the setting «Open files and scratches in» (D63)', () => {
    /** The setting and the register of tabs, held by the test. */
    const placement = (openIn: 'last-active' | 'new-tab', last: number | null, bringForward = true) => {
      const shown: [number, string][] = [];
      const forward: [number, number][] = [];
      const place: OpenPlacement = {
        settings: () => Promise.resolve({ openIn, bringForward }),
        lastActive: () => (last === null ? null : { tabId: last, windowId: 1 }),
        show: (tabId, hash) => (shown.push([tabId, hash]), tabId !== 404),
        bringForward: (tabId, windowId) => (forward.push([tabId, windowId]), Promise.resolve()),
      };
      return { place, shown, forward };
    };
    const token = 'c'.repeat(32);
    const listen = (tab: CompanionConnection) => {
      const got: unknown[] = [];
      tab.onEvent(e => e.name === 'open.requested' && got.push(e.data));
      return got;
    };
    const told = async (tab: CompanionConnection, visible: boolean, focusedAt: number) =>
      (await tab.client()).call('page.activity', { visible, focusedAt });

    it('the last active tab has the Projects page: it gets the event (and claims it), even when another is seen and focused later', async () => {
      const { place, shown, forward } = placement('last-active', 2);
      const { fake, page, openTab } = setup({ openFiles: true, place });
      const [a, b] = [page(1), page(2)];
      await Promise.all([a.start(), b.start()]);
      await told(a, true, 9_000);
      await told(b, false, 1_000);
      const got = { a: listen(a), b: listen(b) };
      fake.emit('open.requested', null, { token });
      await settle();
      expect(got).toEqual({ a: [], b: [{ token }] });
      expect([shown, forward, openTab.mock.calls]).toEqual([[], [], []]);
    });

    it('the last active tab shows something else (the start page, a tool): it goes to the token’s address and comes forward', async () => {
      const { place, shown, forward } = placement('last-active', 3);
      const { fake, page, openTab } = setup({ openFiles: true, place });
      const a = page(1);
      await a.start();
      await told(a, true, 9_000);
      const got = listen(a);
      fake.emit('open.requested', null, { token });
      await settle();
      expect(got).toEqual([]);
      expect(shown).toEqual([[3, `#/projects/open/${token}`]]);
      expect(forward).toEqual([[3, 1]]);
      expect(openTab).not.toHaveBeenCalled();
    });

    it('not brought forward when the setting says so; a tab that cannot be told: a new tab', async () => {
      const quiet = placement('last-active', 3, false);
      const one = setup({ openFiles: true, place: quiet.place });
      await one.page(1).start();
      one.fake.emit('open.requested', null, { token });
      await settle();
      expect(quiet.shown).toHaveLength(1);
      expect(quiet.forward).toEqual([]);
      const gone = placement('last-active', 404);
      const two = setup({ openFiles: true, place: gone.place });
      await two.page(1).start();
      two.fake.emit('open.requested', null, { token });
      await settle();
      expect(two.openTab.mock.calls).toEqual([[`#/projects/open/${token}`]]);
    });

    it('«a new tab»: always a new tab, the Projects page that told the latest focus gets nothing', async () => {
      const { place, shown } = placement('new-tab', 1);
      const { fake, page, openTab } = setup({ openFiles: true, place });
      const a = page(1);
      await a.start();
      await told(a, true, 9_000);
      const got = listen(a);
      fake.emit('open.requested', null, { token });
      await settle();
      expect(got).toEqual([]);
      expect(shown).toEqual([]);
      expect(openTab.mock.calls).toEqual([[`#/projects/open/${token}`]]);
    });

    it('the register knows no tab yet (a page reports itself after its first content): the Projects page that told its activity', async () => {
      const { place, shown } = placement('last-active', null);
      const { fake, page, openTab } = setup({ openFiles: true, place });
      const a = page(1);
      await a.start();
      await told(a, true, 9_000);
      const got = listen(a);
      fake.emit('open.requested', null, { token });
      await settle();
      expect(got).toEqual([{ token }]);
      expect([shown, openTab.mock.calls]).toEqual([[], []]);
    });

    it('no tab of ours open: a new tab; a malformed token: nothing at all', async () => {
      const { place } = placement('last-active', null);
      const { fake, world, openTab } = setup({ openFiles: true, place });
      await world.hub.start();
      await settle();
      fake.emit('open.requested', null, { token: 'not-a-token' });
      fake.emit('open.requested', null, { token });
      await settle();
      expect(openTab.mock.calls).toEqual([[`#/projects/open/${token}`]]);
    });
  });

  it('what the extension tells of itself goes to every new connection, once each', async () => {
    const { fake, page, introduce, clock } = setup();
    const tab = page();
    await tab.start();
    await settle();
    expect(introduce).toHaveBeenCalledTimes(1);
    fake.ports[0]!.lose();
    await settle();
    clock.fire();
    await settle();
    expect(introduce).toHaveBeenCalledTimes(2);
  });

  it('a lost relay port is won back once for all the pages, and their subscriptions are said again', async () => {
    const { fake, page, clock } = setup();
    const [a, b] = [page(), page()];
    await Promise.all([a.start(), b.start()]);
    const ca = await a.client();
    const project = ((await ca.call('projects.list', {})) as { id: string }[])[0]!.id;
    await ca.call('events.subscribe', { project });
    fake.ports[0]!.lose();
    await settle();
    expect([a.status().state, b.status().state]).toEqual(['reconnecting', 'reconnecting']);
    clock.fire();
    await settle();
    expect([a.status().state, b.status().state]).toEqual(['ready', 'ready']);
    expect(fake.ports).toHaveLength(2);
    expect(fake.ports[1]!.sent.filter(f => (f as { method?: string }).method === 'events.subscribe')).toHaveLength(1);
    // The client of the lost connection is closed; the page gets the new one.
    expect(ca.closed).toBe(true);
    expect(await a.client()).not.toBe(ca);
  });

  it('`not-running` is tried again every 5 s while a page waits — not with none; a page that comes tries at once', async () => {
    const { fake, page, world, clock } = setup({ mode: 'not-running' });
    await world.hub.start();
    await settle();
    expect(world.hub.connection.status().state).toBe('not-running');
    expect(clock.delays()).toEqual([]);
    const tab = page();
    await settle();
    expect(fake.ports).toHaveLength(2);
    expect(tab.status().state).toBe('not-running');
    expect(clock.delays()).toEqual([5_000]);
  });

  it('the worker started again under a page: what was sent is cut off, and the page holds on to the companion', async () => {
    const { page, restartWorker, clock, fake } = setup();
    const tab = page();
    await tab.start();
    const client = await tab.client();
    const project = ((await client.call('projects.list', {})) as { id: string }[])[0]!.id;
    fake.companion.failNext('files.find', 'internal', undefined, { hang: true });
    const asked = client.call('files.find', { project, query: 'never answered' }).catch(e => e as unknown);
    await settle();
    // The new worker meets a companion that is not running: the page keeps what it showed (`held`), not the demo.
    fake.next = 'not-found';
    restartWorker();
    const failure = await asked;
    expect(isCompanionError(failure, 'not-running') && failure.data?.interrupted).toBe(true);
    expect(tab.status().state).toBe('reconnecting');
    while (clock.fire()) await settle();
    await settle();
    expect(tab.status()).toMatchObject({ state: 'not-installed', held: true });
    expect(tab.welcome()?.methods.includes('projects.list')).toBe(true);
    // Back: connected again, not held.
    fake.next = 'answer';
    tab.retry();
    await settle();
    expect(tab.status()).toMatchObject({ state: 'ready' });
    expect(tab.status().held).toBeUndefined();
  });

  it('a page that leaves closes only its own port to the worker; the relay’s port stays for the others', async () => {
    const { fake, page, world } = setup();
    const [a, b] = [page(), page()];
    await Promise.all([a.start(), b.start()]);
    a.dispose();
    await settle();
    expect(world.hub.attached()).toBe(1);
    expect(fake.ports[0]!.open).toBe(true);
    expect(b.status().state).toBe('ready');
  });

  it('a cancelled call is cancelled at the companion', async () => {
    const { fake, page } = setup();
    const tab = page();
    await tab.start();
    const client = await tab.client();
    const project = ((await client.call('projects.list', {})) as { id: string }[])[0]!.id;
    fake.companion.failNext('files.find', 'internal', undefined, { hang: true });
    const abort = new AbortController();
    const asked = client
      .call('files.find', { project, query: 'never answered' }, { signal: abort.signal })
      .catch(e => e as unknown);
    await settle();
    abort.abort();
    expect(isCompanionError(await asked, 'cancelled')).toBe(true);
    await settle();
    expect(fake.ports[0]!.sent.some(f => (f as { type: string }).type === 'cancel')).toBe(true);
  });

  it('no worker to attach to: the page settles on the permission it can see, with Chrome’s words', async () => {
    const make = (granted: boolean) =>
      createRelayConnection({
        permission: permissionOf(granted).gate,
        connect: () => {
          throw new Error('Extension context invalidated.');
        },
      });
    expect(await make(false).start()).toMatchObject({ state: 'no-permission', connecting: false });
    expect(await make(true).start()).toMatchObject({
      state: 'not-running',
      connecting: false,
      detail: 'Extension context invalidated.',
    });
  });
});

describe('the browser’s profile, one for all the pages', () => {
  const WORK = { id: 'b_workaaaaaa', name: 'Work' };
  const asked = (more: Options = {}) =>
    setup({
      install: memoryCompanionInstall(),
      profileName: memoryProfileName(),
      profiles: { others: [WORK] },
      openFiles: true,
      ...more,
    });

  it('every page waits for the answer, none asks for a list; chosen on one, the others go on by themselves', async () => {
    const { fake, page } = asked();
    const [a, b] = [page(1), page(2)];
    await Promise.all([a.start(), b.start()]);
    await settle();
    expect([a, b].map(t => t.status())).toEqual([
      expect.objectContaining({ state: 'profile-choice', connecting: false }),
      expect.objectContaining({ state: 'profile-choice', connecting: false }),
    ]);
    // What is answered before the choice goes through: the page's activity, the files waiting to be opened.
    const client = await a.client();
    await client.call('page.activity', { visible: true, focusedMs: 1 });
    await client.call('openFile.pending', {});
    expect(sentCalls(fake, 'projects.list')).toEqual([]);
    expect(sentCalls(fake, 'terminal.lease')).toEqual([]);
    await client.call('profile.choose', { profile: WORK.id });
    await settle();
    for (const tab of [a, b])
      expect(tab.status()).toMatchObject({ state: 'ready', profile: { id: WORK.id, name: 'Work' } });
    expect(fake.ports).toHaveLength(1);
    // A page that comes later finds the profile chosen.
    const late = page(3);
    await settle();
    expect(late.status()).toMatchObject({ state: 'ready', profile: { id: WORK.id } });
  });

  it('subscribed before the companion asked: the subscriptions are said again once it knows the profile, not before', async () => {
    const more = asked({ profiles: {} });
    const { fake, page, clock } = more;
    const tab = page(1);
    await tab.start();
    const client = await tab.client();
    await client.call('events.subscribe', { project: 'p_abcdefgh23' });
    expect(sentCalls(fake, 'events.subscribe')).toHaveLength(1);
    // The companion's record is made anew by another browser: it does not know this one any more.
    const { byProfile } = fake.companion;
    const [mine] = byProfile!.profiles.keys();
    byProfile!.profiles.set(WORK.id, { ...byProfile!.profiles.get(mine!)!, ...WORK });
    byProfile!.profiles.delete(mine!);
    fake.ports.at(-1)!.lose();
    await settle();
    clock.fire();
    await settle();
    expect(tab.status()).toMatchObject({ state: 'profile-choice', held: true });
    expect(sentCalls(fake, 'events.subscribe')).toHaveLength(1);
    await (await tab.client()).call('profile.choose', { profile: WORK.id });
    await settle();
    expect(tab.status()).toMatchObject({ state: 'ready' });
    expect(sentCalls(fake, 'events.subscribe')).toHaveLength(2);
  });

  it('the worker started again while the companion asks: the page connects again and still asks', async () => {
    const { page, restartWorker, clock } = asked();
    const tab = page(1);
    await tab.start();
    const seen: string[] = [];
    tab.onStatus(status => seen.push(status.state));
    restartWorker();
    await settle();
    clock.fire();
    await settle();
    expect(tab.status()).toMatchObject({ state: 'profile-choice', connecting: false });
    expect(tab.status().held).toBeUndefined();
    expect(seen).not.toContain('reconnecting');
  });
});

describe('the lease of the terminal’s views (step 23)', () => {
  /** A page's shell, attached: its stream's attachment, how it ends, and how the page lets it go. */
  const attached = async (tab: CompanionConnection) => {
    const client = await tab.client();
    const { session } = (await client.call('terminal.open', { columns: 80, rows: 24, start: { kind: 'home' } })) as {
      session: string;
    };
    const abort = new AbortController();
    let attachment: string | null = null;
    const done = client
      .call(
        'terminal.attach',
        { session },
        {
          signal: abort.signal,
          onStream: part => {
            const start = part as { kind?: string; attachment?: string };
            if (start.kind === 'start') attachment = start.attachment ?? null;
          },
        },
      )
      .catch((error: unknown) => error);
    await settle();
    expect(attachment).toMatch(/^a_/);
    return { session, attachment: attachment!, done, detach: () => abort.abort() };
  };
  const leases = (fake: ReturnType<typeof fakeCompanion>) =>
    sentCalls(fake, 'terminal.lease').map(f => (f as { params: { attachments: string[] } }).params.attachments);

  it('lease_lists_open_ports: three streams, one page gone — a minute later the lease names the other two', async () => {
    const { fake, page, lease } = setup();
    const tabs = [page(), page(), page()];
    await Promise.all(tabs.map(t => t.start()));
    const streams = [];
    for (const tab of tabs) streams.push(await attached(tab));
    expect(lease.delays()).toEqual([60_000]);
    tabs[1]!.dispose();
    await settle();
    expect(leases(fake)).toEqual([]);
    expect(lease.minute()).toBe(true);
    await settle();
    expect(leases(fake)).toEqual([[streams[0]!.attachment, streams[2]!.attachment]]);
    // A stream the page let go is no longer leased; with none left, the clock stops.
    streams[0]!.detach();
    streams[2]!.detach();
    await settle();
    expect(lease.delays()).toEqual([]);
  });

  it('lease_dropped_cancels: an attachment the companion dropped ends at its page with `cancelled`', async () => {
    const { fake, page, lease } = setup();
    const [a, b] = [page(), page()];
    await Promise.all([a.start(), b.start()]);
    const first = await attached(a);
    const second = await attached(b);
    fake.companion.answerNext('terminal.lease', { dropped: [first.attachment] });
    lease.minute();
    await settle();
    expect(isCompanionError(await first.done, 'cancelled')).toBe(true);
    // The companion heard the cancel: the attachment is let go there too; the other stream goes on.
    expect(fake.ports[0]!.sent.some(f => (f as { type: string }).type === 'cancel')).toBe(true);
    let ended = false;
    void second.done.then(() => (ended = true));
    await settle();
    expect(ended).toBe(false);
    lease.minute();
    await settle();
    expect(leases(fake).at(-1)).toEqual([second.attachment]);
  });

  it('hidden_page_keeps_view: ten minutes of a hidden page — ten leases, each with its attachment', async () => {
    const { fake, page, lease } = setup();
    const tab = page();
    await tab.start();
    const client = await tab.client();
    await client.call('page.activity', { visible: false, focusedAt: 0 });
    const stream = await attached(tab);
    for (let minute = 0; minute < 10; minute++) {
      expect(lease.minute()).toBe(true);
      await settle();
    }
    expect(leases(fake)).toEqual(Array.from({ length: 10 }, () => [stream.attachment]));
    const state = (await client.call('terminal.state', {})) as { sessions: { viewers: number }[] };
    expect(state.sessions[0]).toMatchObject({ viewers: 1, withoutViewSinceMs: null });
  });

  it('nothing is leased with the terminal off, nor to a companion without the method', async () => {
    const { fake, page, lease } = setup();
    const tab = page();
    await tab.start();
    const stream = await attached(tab);
    fake.companion.terminalPosition('off');
    await settle();
    // Off ends the page's sessions and their streams: nothing to lease, and the clock stops.
    expect(isCompanionError(await stream.done)).toBe(false);
    expect(lease.delays()).toEqual([]);
    expect(leases(fake)).toEqual([]);

    const old = setup({ terminal: 'allow' });
    const welcome = old.fake.companion.welcome as { methods: string[] };
    welcome.methods = welcome.methods.filter(m => m !== 'terminal.lease');
    const other = old.page();
    await other.start();
    await attached(other);
    old.lease.minute();
    await settle();
    expect(leases(old.fake)).toEqual([]);
  });
});
