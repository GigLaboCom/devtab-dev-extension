/**
 * The toolbar menu's projects when it opens with none (./menuProjects.ts, popup-projects-on-open): the worker's real
 * hub and connection over the scripted companion of the e2e (src/projects/companion/fakeLink.ts), the registry and
 * the recent list in memory, the clock the test's. Asked with an empty registry, the worker connects, reads the
 * companion's list and makes each folder a project of its id; a registry with projects or one it cannot read is left
 * alone, the connection settled all the same; without a companion the answer is 0 and comes; the answer waits for the
 * word on the connection (projects-offline-hide), within the wait; two asks are one; other messages are not its.
 */
import { createCompanionHub } from './companion/hub';
import { startMenuProjects } from './menuProjects';
import { fakeCompanion } from '@src/projects/companion/fakeLink';
import { memoryCompanionInstall } from '@src/projects/companionInstall';
import { createConnection } from '@src/projects/connection';
import { memoryProfileName } from '@src/projects/profileName';
import { memoryProjectEntities } from '@src/projects/projectEntities';
import { memoryRecentProjects } from '@src/projects/recentProjects';
import { MENU_PROJECTS_QUERY } from '@src/shared/menuProjectsWire';
import { describe, expect, it, vi } from 'vitest';
import type { MenuProjectsDeps } from './menuProjects';
import type { Timers } from '@src/projects/companion/timers';
import type { PermissionGate } from '@src/projects/permission';
import type { ProjectEntities } from '@src/projects/projectEntities';

const REPO = 'p_abcdefgh23';
const HOSTILE = 'p_hostile001';

/** Turns of the event loop: the fake relay delivers a task later, never in the same turn. */
const settle = async (): Promise<void> => {
  for (let i = 0; i < 40; i++) await new Promise(resolve => setTimeout(resolve, 0));
};

/** Timers the test runs by hand. */
const manualTimers = () => {
  const pending = new Map<number, () => void>();
  let next = 1;
  const timers: Timers = {
    set: run => (pending.set(next, run), next++),
    clear: handle => void pending.delete(handle as number),
  };
  return {
    timers,
    fireAll: () => {
      const runs = [...pending.values()];
      pending.clear();
      for (const run of runs) run();
    },
  };
};

const permissionOf = (granted: boolean): PermissionGate => ({
  contains: () => Promise.resolve(granted),
  request: () => Promise.resolve(granted),
  usable: () => granted,
  onAdded: () => () => undefined,
  onRemoved: () => () => undefined,
});

type Listener = (message: unknown, sender: unknown, sendResponse: (answer: unknown) => void) => unknown;

const setup = (
  options: {
    granted?: boolean;
    registry?: Pick<ProjectEntities, 'list' | 'seed' | 'reconcile'>;
    reach?: MenuProjectsDeps['reach'];
  } & Parameters<typeof fakeCompanion>[0] = {},
) => {
  const { granted = true, registry, reach, ...companion } = options;
  const fake = fakeCompanion({ mode: 'normal', methods: 'all', hostile: true, ...companion });
  const connectionClock = manualTimers();
  const hub = createCompanionHub({
    connection: keepTrying =>
      createConnection({
        permission: permissionOf(granted),
        openLink: fake.openLink,
        extension: '1.2.3',
        timers: connectionClock.timers,
        keepTrying,
        install: memoryCompanionInstall(),
        profileName: memoryProfileName(),
      }),
    openTab: () => Promise.resolve(),
  });
  const entities = memoryProjectEntities();
  const recent = memoryRecentProjects();
  const clock = manualTimers();
  const listeners: Listener[] = [];
  const runtime = {
    onMessage: { addListener: (listener: Listener) => void listeners.push(listener) },
  } as unknown as MenuProjectsDeps['runtime'];
  const warn = vi.fn();
  const menu = startMenuProjects({
    runtime,
    hub,
    entities: registry ?? entities,
    recent,
    timers: clock.timers,
    warn,
    ...(reach && { reach }),
  });
  /** What the menu's ask is answered with. */
  const ask = (message: unknown = { type: MENU_PROJECTS_QUERY }) =>
    new Promise<{ kept: unknown; answer?: unknown }>(resolve => {
      const kept = listeners[0]!(message, {}, answer => resolve({ kept, answer }));
      if (kept !== true) resolve({ kept });
    });
  /** How many times the companion was asked for its list. */
  const listed = () =>
    fake.ports.flatMap(p => p.sent).filter(f => (f as { method?: string }).method === 'projects.list').length;
  return { fake, hub, entities, recent, clock, menu, ask, listed, warn, listeners };
};

describe('the toolbar menu’s projects when it opens with none', () => {
  it('connects the companion on demand and makes each of its folders a project of its id, as the section does', async () => {
    const t = setup();
    expect(t.fake.ports).toHaveLength(0);
    const asked = t.ask();
    await settle();
    expect(await asked).toEqual({ kept: true, answer: { projects: 2 } });
    expect(t.fake.ports).toHaveLength(1);
    expect(t.entities.record().projects).toEqual([
      { id: REPO, name: 'repo', named: false, made: 'companion', created: expect.any(Number), folders: [{ id: REPO }] },
      expect.objectContaining({ id: HOSTILE, named: false, made: 'companion', folders: [{ id: HOSTILE }] }),
    ]);
    expect(t.warn).not.toHaveBeenCalled();
  });

  it('the companion asks which browser profile this is: no list is asked for, none made, and the menu is answered', async () => {
    const t = setup({ profiles: { others: [{ name: 'Work' }] } });
    const asked = t.ask();
    await settle();
    expect((await asked).answer).toEqual({ projects: 0 });
    expect(t.hub.connection.status().state).toBe('profile-choice');
    expect(t.listed()).toBe(0);
    expect(t.entities.record().projects).toEqual([]);
    expect(t.warn).not.toHaveBeenCalled();
  });

  it('asks the connection that stands: no second port, the list asked once more', async () => {
    const t = setup();
    await t.hub.start();
    await settle();
    const before = t.listed();
    const asked = t.ask();
    await settle();
    expect((await asked).answer).toEqual({ projects: 2 });
    expect(t.fake.ports).toHaveLength(1);
    expect(t.listed()).toBe(before + 1);
  });

  it('leaves a registry with projects alone: the connection settles for the word on it, nothing made, its count answered', async () => {
    const t = setup();
    await t.entities.create('Notes');
    const asked = t.ask();
    await settle();
    expect((await asked).answer).toEqual({ projects: 1 });
    // Connected on demand (projects-offline-hide: the menu reads whether the companion is), the registry as it was.
    expect(t.fake.ports).toHaveLength(1);
    expect(t.hub.connection.status().state).toBe('ready');
    expect(t.entities.record().projects.map(p => p.name)).toEqual(['Notes']);
  });

  it('never writes over a registry it cannot read', async () => {
    const registry = {
      list: vi.fn(() => Promise.resolve(null)),
      seed: vi.fn(() => Promise.resolve()),
      reconcile: vi.fn(() => Promise.resolve({ removed: [], lostFolders: [] })),
    };
    const t = setup({ registry });
    const asked = t.ask();
    await settle();
    expect((await asked).answer).toEqual({ projects: 0 });
    expect(registry.seed).not.toHaveBeenCalled();
    expect(registry.reconcile).not.toHaveBeenCalled();
  });

  it('answers once the word on the connection is written (projects-offline-hide), within the wait', async () => {
    let written = (): void => undefined;
    const reach = { written: vi.fn(() => new Promise<void>(resolve => (written = resolve))) };
    const t = setup({ granted: false, reach });
    let answer: unknown = null;
    void t.ask().then(a => (answer = a.answer));
    await settle();
    expect(reach.written).toHaveBeenCalledTimes(1);
    expect(answer).toBeNull();
    written();
    await settle();
    expect(answer).toEqual({ projects: 0 });

    // A word that never comes: the answer at the wait's end all the same.
    const stuck = setup({ granted: false, reach: { written: () => new Promise<void>(() => undefined) } });
    let late: unknown = null;
    void stuck.ask().then(a => (late = a.answer));
    await settle();
    expect(late).toBeNull();
    stuck.clock.fireAll();
    await settle();
    expect(late).toEqual({ projects: 0 });
  });

  it('without the permission answers 0 at once: no port, nothing written', async () => {
    const t = setup({ granted: false });
    const asked = t.ask();
    await settle();
    expect((await asked).answer).toEqual({ projects: 0 });
    expect(t.fake.ports).toHaveLength(0);
    expect(t.entities.record().projects).toEqual([]);
  });

  it('tries a companion found not installed again when asked: still none — 0; installed since — its projects', async () => {
    const t = setup();
    t.fake.next = 'not-found';
    await t.hub.start();
    await settle();
    expect(t.hub.connection.status().state).toBe('not-installed');
    const first = t.ask();
    await settle();
    expect((await first).answer).toEqual({ projects: 0 });
    expect(t.fake.ports).toHaveLength(2);
    t.fake.next = 'answer';
    const second = t.ask();
    await settle();
    expect((await second).answer).toEqual({ projects: 2 });
    expect(t.entities.record().projects.map(p => p.id)).toEqual([REPO, HOSTILE]);
  });

  it('a companion not set up yet, or with no project: 0, nothing written', async () => {
    for (const mode of ['fresh', 'empty'] as const) {
      const t = setup({ mode });
      const asked = t.ask();
      await settle();
      expect((await asked).answer).toEqual({ projects: 0 });
      expect(t.entities.record().projects).toEqual([]);
    }
  });

  it('another API version: 0, not tried again', async () => {
    const t = setup({ mode: 'version' });
    await t.hub.start();
    await settle();
    expect(t.hub.connection.status().state).toBe('version-mismatch');
    const asked = t.ask();
    await settle();
    expect((await asked).answer).toEqual({ projects: 0 });
    expect(t.fake.ports).toHaveLength(1);
  });

  it('the answer always comes: a companion that never settles is given up at the limit — 0', async () => {
    const t = setup();
    const never = {
      start: () => new Promise<never>(() => undefined),
      connection: t.hub.connection,
    };
    const listeners: Listener[] = [];
    const clock = manualTimers();
    startMenuProjects({
      runtime: {
        onMessage: { addListener: (l: Listener) => void listeners.push(l) },
      } as unknown as MenuProjectsDeps['runtime'],
      hub: never,
      entities: t.entities,
      recent: t.recent,
      timers: clock.timers,
    });
    const answered = new Promise(resolve => listeners[0]!({ type: MENU_PROJECTS_QUERY }, {}, resolve));
    await settle();
    clock.fireAll();
    expect(await answered).toEqual({ projects: 0 });
    expect(t.entities.record().projects).toEqual([]);
  });

  it('two asks at once are one: the companion asked for its list once', async () => {
    const t = setup();
    await t.hub.start();
    await settle();
    const before = t.listed();
    const [a, b] = [t.ask(), t.ask()];
    await settle();
    expect([(await a).answer, (await b).answer]).toEqual([{ projects: 2 }, { projects: 2 }]);
    expect(t.listed()).toBe(before + 1);
  });

  it('leaves other messages to their own listeners', async () => {
    const t = setup();
    expect(await t.ask({ type: 'terminal-attention/query' })).toEqual({ kept: undefined });
    expect(await t.ask(null)).toEqual({ kept: undefined });
    await settle();
    expect(t.fake.ports).toHaveLength(0);
  });
});
