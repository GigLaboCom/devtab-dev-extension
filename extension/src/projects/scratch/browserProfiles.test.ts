/**
 * No text is lost where whose scratches are whose changes: the whole way from the copy in the browser to the scripted
 * companion — the engine (./engine.ts), the disk's provider (./disk.ts), the page's backend, the connection's handshake —
 * while the companion is updated to one that keeps scratches by browser profile, put back, updated again, asks which
 * profile this is, cannot read its record, or a scratch leaves this profile only.
 */
import { scratchSync } from './engine';
import { scratchProviders } from './factory';
import { memoryScratches } from './storage';
import { companionBackend } from '../companion/backend';
import { fakeCompanion } from '../companion/fakeLink';
import { memoryCompanionInstall } from '../companionInstall';
import { createConnection } from '../connection';
import { memoryProfileName } from '../profileName';
import { idle } from '@src/test/settle';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProjectBackend } from '../backend';
import type { FakeCompanion } from '../companion/fakeLink';
import type { PermissionGate } from '../permission';

const granted: PermissionGate = {
  contains: () => Promise.resolve(true),
  request: () => Promise.resolve(true),
  usable: () => true,
  onAdded: () => () => undefined,
  onRemoved: () => () => undefined,
};

type Options = NonNullable<Parameters<typeof fakeCompanion>[0]>;
/** A companion before profiles. */
const OLD: Options = { profiles: false };
const WORK = 'b_workaaaaaa';

const backends: ProjectBackend[] = [];
afterEach(() => {
  for (const b of backends.splice(0)) b.dispose();
});

/** A browser and the companion of its computer, whose folder of scratches stays when another version is installed. */
const computer = (options: Options) => {
  let fake: FakeCompanion = fakeCompanion({ scratches: true, ...options });
  const connection = createConnection({
    permission: granted,
    openLink: events => fake.openLink(events),
    extension: '1',
    install: memoryCompanionInstall(),
    profileName: memoryProfileName(),
    reload: vi.fn(),
  });
  const backend = companionBackend(connection);
  backends.push(backend);
  const replica = memoryScratches();
  const factory = scratchProviders(() => null);
  const engine = scratchSync({ replica, providers: () => [factory.make('disk', backend)!] });
  const here = async (): Promise<Record<string, string>> =>
    Object.fromEntries(
      await Promise.all(
        (await replica.list()).scratches.map(async s => [s.name, (await replica.read(s.id)) ?? ''] as const),
      ),
    );
  return {
    connection,
    backend,
    replica,
    engine,
    here,
    companion: () => fake.companion,
    /** Every text in the folder, whosever it is. */
    folder: (): string[] => [...fake.companion.scratchFiles.values()].map(f => f.text).sort(),
    /** The names in a profile's list. */
    of: (profile: string): string[] =>
      [...fake.companion.byProfile!.profiles.get(profile)!.scratches]
        .map(id => fake.companion.scratchFiles.get(id)!.name)
        .sort(),
    mine: (): string => connection.status().profile!.id,
    calls: (): string[] =>
      fake.ports.flatMap(p => p.sent.map(f => (f as { method?: string }).method ?? '')).filter(m => m !== ''),
    idOf: async (name: string): Promise<string> => (await replica.list()).scratches.find(s => s.name === name)!.id,
    /** Another version of the companion runs over the same folder; the page connects to it. */
    async install(next: Options): Promise<void> {
      const before = fake;
      fake = fakeCompanion({ scratches: true, ...next });
      for (const [id, file] of before.companion.scratchFiles) fake.companion.scratchFiles.set(id, { ...file });
      before.ports.at(-1)!.lose();
      await idle(10);
      connection.retry();
      await idle(10);
    },
    async start(): Promise<void> {
      await backend.connect();
      await idle(10);
    },
  };
};

const others = (...scratches: string[]): Options => ({
  profiles: { others: [{ id: WORK, name: 'Work', projects: [], scratches }] },
});

describe('scratches while whose they are changes', () => {
  it('the companion updated under one browser: everything is its own, nothing is made twice', async () => {
    const c = computer(OLD);
    c.companion().addScratch({ name: 'notes', text: 'from the disk' });
    await c.start();
    await c.replica.create('text', { name: 'mine', text: 'typed here' });
    await c.engine.run();
    const all = { notes: 'from the disk', mine: 'typed here' };
    expect(await c.here()).toEqual(all);
    await c.install({ profiles: {} });
    expect(c.connection.status().profile).toBeDefined();
    for (let pass = 0; pass < 2; pass++) {
      await c.engine.run();
      expect(await c.here()).toEqual(all);
      expect(c.folder()).toEqual(['from the disk', 'typed here']);
    }
  });

  it('updated under a second browser: until its profile is said no list is asked for, and the copy is as it was', async () => {
    const c = computer(OLD);
    const shared = c.companion().addScratch({ name: 'notes', text: 'from the disk' });
    await c.start();
    await c.engine.run();
    await c.install(others(shared));
    expect(c.connection.status().state).toBe('profile-choice');
    await c.replica.create('text', { name: 'meanwhile', text: 'typed while it asks' });
    await c.engine.run();
    expect(c.engine.status().providers[0]).toMatchObject({ state: 'waiting', unavailable: 'profile-choice' });
    expect(await c.here()).toEqual({ notes: 'from the disk', meanwhile: 'typed while it asks' });
    expect(c.calls().filter(m => m.startsWith('scratch.') || m === 'projects.list')).toEqual([]);
  });

  it('«New profile»: its first list is empty and deletes nothing — the texts here are made in the new profile, the others’ stay theirs', async () => {
    const c = computer(OLD);
    const shared = c.companion().addScratch({ name: 'notes', text: 'from the disk' });
    await c.start();
    await c.replica.create('text', { name: 'mine', text: 'typed here' });
    await c.engine.run();
    await c.install(others(shared));
    await c.replica.write(await c.idOf('mine'), 'typed here, then changed');
    await c.backend.call('profile.choose', {});
    await idle(10);
    expect(c.of(c.mine())).toEqual([]);
    const all = { notes: 'from the disk', mine: 'typed here, then changed' };
    for (let pass = 0; pass < 3; pass++) {
      await c.engine.run();
      expect(await c.here()).toEqual(all);
    }
    expect(c.of(c.mine())).toEqual(['mine', 'notes']);
    expect(c.of(WORK)).toEqual(['notes']);
    expect(c.companion().scratchFiles.get(shared)?.text).toBe('from the disk');
  });

  it('«Continue as»: the same scratches, linked as they were; one that profile has not is made there', async () => {
    const c = computer(OLD);
    const shared = c.companion().addScratch({ name: 'notes', text: 'from the disk' });
    await c.start();
    await c.replica.create('text', { name: 'mine', text: 'typed here' });
    await c.engine.run();
    await c.install(others(shared));
    await c.backend.call('profile.choose', { profile: WORK });
    await idle(10);
    for (let pass = 0; pass < 2; pass++) {
      await c.engine.run();
      expect(await c.here()).toEqual({ notes: 'from the disk', mine: 'typed here' });
      expect(c.of(WORK)).toEqual(['mine', 'notes']);
    }
    expect([...c.companion().scratchFiles.values()].filter(f => f.name === 'notes')).toHaveLength(1);
  });

  it('put back to a companion before profiles, and updated again: another profile’s come and go, no text of either goes', async () => {
    const c = computer({ profiles: {} });
    await c.start();
    await c.replica.create('text', { name: 'mine', text: 'typed here' });
    await c.engine.run();
    const me = c.mine();
    const theirs = c.companion().addScratch({ name: 'theirs', text: 'of another browser' });
    await c.engine.run();
    expect(await c.here()).toEqual({ mine: 'typed here' });
    // Put back: everything is listed to everybody.
    await c.install(OLD);
    await c.engine.run();
    expect(await c.here()).toEqual({ mine: 'typed here', theirs: 'of another browser' });
    // Updated again, its record of the profiles as it was.
    const own = [...c.companion().scratchFiles.values()].find(f => f.name === 'mine')!.id;
    await c.install({
      profiles: {
        others: [
          { id: me, name: 'DevTabDev-0001', projects: [], scratches: [own] },
          { id: WORK, name: 'Work', projects: [], scratches: [theirs] },
        ],
      },
    });
    await c.backend.call('profile.choose', { profile: me });
    await idle(10);
    await c.engine.run();
    expect(await c.here()).toEqual({ mine: 'typed here' });
    expect(c.of(WORK)).toEqual(['theirs']);
    expect(c.folder()).toEqual(['of another browser', 'typed here']);
  });

  it('its record cannot be read: the copy waits, whole; read again, it goes on', async () => {
    const c = computer({ profiles: {} });
    await c.start();
    await c.replica.create('text', { name: 'mine', text: 'typed here' });
    await c.engine.run();
    await c.install({ profiles: { unavailable: true } });
    expect(c.connection.status().state).toBe('profile-unavailable');
    await c.replica.write(await c.idOf('mine'), 'changed meanwhile');
    await c.engine.run();
    expect(c.engine.status().providers[0]).toMatchObject({ state: 'waiting', unavailable: 'profile-unavailable' });
    expect(await c.here()).toEqual({ mine: 'changed meanwhile' });
    expect(c.calls()).not.toContain('scratch.list');
    // Its record made anew: this browser is a profile the companion never met.
    await c.install({ profiles: {} });
    await c.engine.run();
    await c.engine.run();
    expect(await c.here()).toEqual({ mine: 'changed meanwhile' });
    expect(c.folder()).toEqual(['changed meanwhile']);
  });

  it('a scratch taken out of this profile only: it goes here, and stays with the other; one changed here stays', async () => {
    const c = computer({ profiles: {} });
    await c.start();
    await c.replica.create('text', { name: 'kept there', text: 'both have it' });
    await c.replica.create('text', { name: 'changed here', text: 'both have it too' });
    await c.engine.run();
    const { byProfile } = c.companion();
    const mine = byProfile!.profiles.get(c.mine())!;
    const both = [...mine.scratches];
    byProfile!.profiles.set(WORK, { ...mine, id: WORK, name: 'Work', scratches: new Set(both) });
    await c.replica.write(await c.idOf('changed here'), 'with words only this browser has');
    for (const id of both) mine.scratches.delete(id);
    await c.engine.run();
    await c.engine.run();
    expect(await c.here()).toEqual({ 'changed here': 'with words only this browser has' });
    expect(c.of(WORK)).toEqual(['changed here', 'kept there']);
    expect(c.folder()).toEqual(['both have it', 'both have it too', 'with words only this browser has']);
  });

  it('deleted here: it leaves this profile, another that has it keeps it', async () => {
    const c = computer({ profiles: {} });
    await c.start();
    await c.replica.create('text', { name: 'shared', text: 'both have it' });
    await c.engine.run();
    const { byProfile } = c.companion();
    const mine = byProfile!.profiles.get(c.mine())!;
    byProfile!.profiles.set(WORK, { ...mine, id: WORK, name: 'Work', scratches: new Set(mine.scratches) });
    await c.replica.remove(await c.idOf('shared'));
    await c.engine.run();
    expect(c.of(c.mine())).toEqual([]);
    expect(c.of(WORK)).toEqual(['shared']);
    expect(c.folder()).toEqual(['both have it']);
  });
});
