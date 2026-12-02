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
import { createConnection } from '@src/projects/connection';
import { createRelayConnection } from '@src/projects/relayConnection';
import { isCompanionError } from '@src/projects/types';
import { describe, expect, it, vi } from 'vitest';
import type { OpenPlacement } from './hub';
import type { Timers } from '@src/projects/companion/client';
import type { RelayPort } from '@src/projects/companion/relayWire';
import type { CompanionConnection } from '@src/projects/connection';
import type { PermissionGate } from '@src/projects/permission';

/** Turns of the event loop: the fake relay and the ports deliver a task later, never in the same turn. */
const settle = async (): Promise<void> => {
  for (let i = 0; i < 30; i++) await new Promise(resolve => setTimeout(resolve, 0));
};

const permissionOf = (granted = true) => {
  const state = { granted };
  const gate: PermissionGate = {
    contains: () => Promise.resolve(state.granted),
    request: () => ((state.granted = true), Promise.resolve(true)),
    usable: () => state.granted,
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

type Options = Parameters<typeof fakeCompanion>[0] & { granted?: boolean; place?: OpenPlacement };

/** The worker: a hub over a connection to the fake relay; and pages that attach to it. */
const setup = (options: Options = {}) => {
  const { granted = true, place, ...companion } = options;
  const fake = fakeCompanion({ mode: 'normal', methods: 'all', ...companion });
  const permission = permissionOf(granted);
  const clock = manualTimers();
  const openTab = vi.fn<(hash: string) => Promise<void>>(() => Promise.resolve());
  const introduce = vi.fn(() => Promise.resolve());
  let workerPorts: RelayPort[] = [];
  const makeHub = () =>
    createCompanionHub({
      connection: keepTrying =>
        createConnection({
          permission: permission.gate,
          openLink: fake.openLink,
          extension: '1.2.3',
          timers: clock.timers,
          keepTrying,
        }),
      openTab,
      introduce: [introduce],
      ...(place && { place }),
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
  return { fake, permission, clock, openTab, introduce, world, page, restartWorker };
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
