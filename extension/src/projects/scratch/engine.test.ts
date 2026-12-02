/**
 * The sync engine of scratches (D59) over fake providers (./fakeProvider.ts) and the copy in the page's memory: both
 * directions; a change on one side, on both (the other version kept as a copy with a new name, nothing lost), a rename
 * on either; deletions both ways and against an edit; a provider that cannot be reached, then can; a pass that fails,
 * then does; what a provider refuses and what the copy cannot take; two providers through the copy (the DevTab.Dev
 * server's place among them); the occasions of a pass; the revision read guarding a person's edit made meanwhile.
 */
import { scratchSync } from './engine';
import { fakeProvider } from './fakeProvider';
import { memoryScratches } from './storage';
import { SCRATCH_MAX_CHARS, fileName } from './store';
import { describe, expect, it } from 'vitest';
import type { ScratchSyncOptions } from './engine';
import type { FakeProvider } from './fakeProvider';
import type { ScratchSyncProvider } from './provider';
import type { ScratchReplica } from './storage';
import type { ScratchResult } from './store';

const value = <T>(result: ScratchResult<T>): T => {
  if (!result.ok) throw new Error(`refused: ${JSON.stringify(result.refused)}`);
  return result.value;
};

const setup = (providers: ScratchSyncProvider[], options: Partial<ScratchSyncOptions> = {}) => {
  const replica = memoryScratches();
  const engine = scratchSync({ replica, providers: () => providers, ...options });
  return { replica, engine };
};

/** File name and text of each scratch here, in code point order. */
const here = async (replica: ScratchReplica): Promise<[string, string][]> =>
  (
    await Promise.all(
      (await replica.list()).scratches.map(
        async s => [fileName(s), (await replica.read(s.id)) ?? ''] as [string, string],
      ),
    )
  ).sort(([a], [b]) => (a < b ? -1 : 1));

/** Name and text of each scratch there, by name. */
const there = (provider: FakeProvider): [string, string][] =>
  [...provider.files.values()].map(f => [`${f.name}:${f.language}`, f.text] as [string, string]).sort();

const status = (engine: ReturnType<typeof scratchSync>, id: string) =>
  engine.status().providers.find(p => p.id === id)!;

/** Lets the engine's checks of the copy (promises) run until it sets one more timer than `count`, or a few turns pass. */
const settleTimers = async (timers: unknown[], count: number): Promise<void> => {
  for (let i = 0; i < 20 && timers.length <= count; i++) await Promise.resolve();
};

describe('the sync engine', () => {
  it('first pass: the provider’s scratches come here under their ids, this browser’s go there; then nothing to do', async () => {
    const disk = fakeProvider({ id: 'disk' });
    const made = disk.add({ name: 'from disk', language: 'rust', text: 'fn main() {}\n' });
    const { replica, engine } = setup([disk]);
    await replica.create('python', { name: 'mine', text: 'print(1)\n' });
    await engine.run();
    expect(await here(replica)).toEqual([
      ['from disk.rs', 'fn main() {}\n'],
      ['mine.py', 'print(1)\n'],
    ]);
    expect((await replica.list()).scratches.map(s => s.id)).toContain(made);
    expect(there(disk)).toEqual([
      ['from disk:rust', 'fn main() {}\n'],
      ['mine:python', 'print(1)\n'],
    ]);
    expect(status(engine, 'disk')).toMatchObject({ state: 'synced', notThere: [], notHere: [] });
    const calls = { ...disk.calls };
    await engine.run();
    expect(disk.calls).toEqual({ ...calls, list: calls.list! + 1 });
  });

  it('a change here goes there from the version there; a change there comes here', async () => {
    const disk = fakeProvider({ id: 'disk' });
    const { replica, engine } = setup([disk]);
    const a = value(await replica.create('text', { name: 'a', text: 'one' }));
    await engine.run();
    await replica.write(a.id, 'two');
    await engine.run();
    expect(there(disk)).toEqual([['a:text', 'two']]);
    const [remoteId] = disk.files.keys();
    disk.edit(remoteId!, { text: 'three' });
    await engine.run();
    expect(await here(replica)).toEqual([['a.txt', 'three']]);
  });

  it('a rename on either side goes to the other — the companion’s rename keeps its version', async () => {
    const disk = fakeProvider({ id: 'disk' });
    const { replica, engine } = setup([disk]);
    const a = value(await replica.create('text', { name: 'notes', text: '# hi' }));
    await engine.run();
    await replica.rename(a.id, 'readme.md');
    await engine.run();
    expect(there(disk)).toEqual([['readme:markdown', '# hi']]);
    const [remoteId] = disk.files.keys();
    disk.edit(remoteId!, { name: 'later', language: 'python' });
    await engine.run();
    expect(await here(replica)).toEqual([['later.py', '# hi']]);
    // A rename there and a text here: both kept.
    disk.edit(remoteId!, { name: 'both' });
    await replica.write(a.id, 'print(1)');
    await engine.run();
    expect(await here(replica)).toEqual([['both.py', 'print(1)']]);
    expect(there(disk)).toEqual([['both:python', 'print(1)']]);
  });

  it('changed on both sides: the version there is kept here as a copy with a new name, this browser’s goes there', async () => {
    const disk = fakeProvider({ id: 'disk' });
    const { replica, engine } = setup([disk]);
    const a = value(await replica.create('python', { name: 'probe', text: 'base' }));
    await engine.run();
    const [remoteId] = disk.files.keys();
    disk.edit(remoteId!, { text: 'theirs' });
    await replica.write(a.id, 'mine');
    await engine.run();
    expect(await here(replica)).toEqual([
      ['probe.py', 'mine'],
      ['probe_1.py', 'theirs'],
    ]);
    expect(engine.status().conflicts).toEqual([
      expect.objectContaining({
        provider: 'disk',
        scratch: { name: 'probe', language: 'python' },
        copy: { name: 'probe_1', language: 'python' },
      }),
    ]);
    expect(disk.files.get(remoteId!)?.text).toBe('mine');
    // The copy is this browser's now: it goes there on the next pass.
    await engine.run();
    expect(there(disk)).toEqual([
      ['probe:python', 'mine'],
      ['probe_1:python', 'theirs'],
    ]);
  });

  it('changed on both sides to the same text: linked again, no copy', async () => {
    const disk = fakeProvider({ id: 'disk' });
    const { replica, engine } = setup([disk]);
    const a = value(await replica.create('text', { name: 'a', text: 'base' }));
    await engine.run();
    const [remoteId] = disk.files.keys();
    disk.edit(remoteId!, { text: 'same' });
    await replica.write(a.id, 'same');
    const writes = disk.calls.write;
    await engine.run();
    expect(await here(replica)).toEqual([['a.txt', 'same']]);
    expect(disk.calls.write).toBe(writes);
    expect(engine.status().conflicts).toEqual([]);
  });

  it('deleted here → deleted there; deleted there and not changed here → deleted here, and at the other provider', async () => {
    const disk = fakeProvider({ id: 'disk' });
    const sync = fakeProvider({ id: 'sync', keepsIds: true });
    const { replica, engine } = setup([disk, sync]);
    const a = value(await replica.create('text', { name: 'a', text: '' }));
    const b = value(await replica.create('text', { name: 'b', text: '' }));
    await engine.run();
    expect(disk.files.size).toBe(2);
    expect([...sync.files.keys()].sort()).toEqual([a.id, b.id].sort());
    await replica.remove(a.id);
    await engine.run();
    expect(there(disk)).toEqual([['b:text', '']]);
    expect([...sync.files.keys()]).toEqual([b.id]);
    expect((await replica.sync.state()).deleted).toEqual([]);
    // Deleted on disk (in its trash): here, then at Chrome sync.
    disk.drop([...disk.files.keys()][0]!);
    await engine.run();
    expect(await here(replica)).toEqual([]);
    expect(sync.files.size).toBe(0);
  });

  it('deleted here but changed there since: it comes back; deleted there but changed here: made there again', async () => {
    const disk = fakeProvider({ id: 'disk' });
    const { replica, engine } = setup([disk]);
    const a = value(await replica.create('text', { name: 'a', text: 'one' }));
    const b = value(await replica.create('text', { name: 'b', text: 'one' }));
    await engine.run();
    const remote = new Map([...disk.files.values()].map(f => [f.name, f.id]));
    await replica.remove(a.id);
    disk.edit(remote.get('a')!, { text: 'changed there' });
    disk.drop(remote.get('b')!);
    await replica.write(b.id, 'changed here');
    await engine.run();
    expect(await here(replica)).toEqual([
      ['a.txt', 'changed there'],
      ['b.txt', 'changed here'],
    ]);
    expect(there(disk)).toEqual([
      ['a:text', 'changed there'],
      ['b:text', 'changed here'],
    ]);
  });

  it('a provider that cannot be reached waits, said; the changes go when it can', async () => {
    const disk = fakeProvider({ id: 'disk' });
    disk.reach = 'no-companion';
    const { replica, engine } = setup([disk]);
    await replica.create('text', { name: 'a', text: 'x' });
    await engine.run();
    expect(status(engine, 'disk')).toMatchObject({ state: 'waiting', unavailable: 'no-companion' });
    expect(disk.calls.list).toBe(0);
    disk.reach = null;
    await engine.run();
    expect(status(engine, 'disk').state).toBe('synced');
    expect(there(disk)).toEqual([['a:text', 'x']]);
  });

  it('a pass that fails is said, and the next one does it', async () => {
    const disk = fakeProvider({ id: 'disk' });
    const { replica, engine } = setup([disk]);
    await replica.create('text', { name: 'a', text: 'x' });
    disk.failNext('list', 'the companion went away');
    await engine.run();
    expect(status(engine, 'disk')).toMatchObject({ state: 'failed', error: 'the companion went away' });
    expect(disk.files.size).toBe(0);
    await engine.run();
    expect(status(engine, 'disk')).toMatchObject({ state: 'synced', error: undefined });
    expect(there(disk)).toEqual([['a:text', 'x']]);
  });

  it('what a provider refuses stays here, said; what the copy cannot take stays there, said', async () => {
    const sync = fakeProvider({ id: 'sync', most: 1 });
    const big = sync.add({ name: 'huge', text: 'x'.repeat(SCRATCH_MAX_CHARS + 1) });
    const { replica, engine } = setup([sync]);
    const a = value(await replica.create('text', { name: 'a', text: '' }));
    await engine.run();
    expect(status(engine, 'sync').notThere).toEqual([
      expect.objectContaining({ id: a.id, name: 'a', refused: { kind: 'too-many', max: 1 } }),
    ]);
    expect(status(engine, 'sync').notHere).toEqual([
      expect.objectContaining({ name: 'huge', refused: expect.objectContaining({ kind: 'too-large' }) }),
    ]);
    expect(await here(replica)).toEqual([['a.txt', '']]);
    expect(sync.files.has(big)).toBe(true);
    // The long one is not read again until it changes; it is still said.
    const reads = sync.calls.read;
    await engine.run();
    expect(sync.calls.read).toBe(reads);
    expect(status(engine, 'sync').notHere).toHaveLength(1);
    // Room there: the one refused goes.
    sync.drop(big);
    await engine.run();
    expect(there(sync)).toEqual([['a:text', '']]);
    expect(status(engine, 'sync').notThere).toEqual([]);
  });

  it('two providers through the copy: a scratch of the disk reaches Chrome sync and the server’s place alike', async () => {
    const disk = fakeProvider({ id: 'disk' });
    const sync = fakeProvider({ id: 'sync', keepsIds: true, renameMovesVersion: true });
    const server = fakeProvider({ id: 'server', keepsIds: true });
    disk.add({ name: 'shortcut', text: '' });
    const { replica, engine } = setup([disk, sync, server]);
    await engine.run();
    // The disk's scratch came here in the disk's pass, and went to the others in theirs.
    expect(there(sync)).toEqual([['shortcut:text', '']]);
    expect(there(server)).toEqual([['shortcut:text', '']]);
    // Changed on another computer (Chrome sync): here, then on disk and the server, in one pass.
    const [syncId] = sync.files.keys();
    sync.edit(syncId!, { text: 'from the other computer' });
    await engine.run();
    await engine.run();
    expect(there(disk)).toEqual([['shortcut:text', 'from the other computer']]);
    expect(there(server)).toEqual([['shortcut:text', 'from the other computer']]);
    expect(await here(replica)).toEqual([['shortcut.txt', 'from the other computer']]);
  });

  it('a person’s edit made during a pass is never covered: met on the next pass', async () => {
    const disk = fakeProvider({ id: 'disk' });
    const { replica, engine } = setup([disk]);
    const a = value(await replica.create('text', { name: 'a', text: 'one' }));
    await engine.run();
    const [remoteId] = disk.files.keys();
    disk.edit(remoteId!, { text: 'theirs' });
    // The person types while the engine reads the disk.
    const read = disk.read;
    disk.read = async id => {
      await replica.write(a.id, 'typed meanwhile');
      return read(id);
    };
    await engine.run();
    disk.read = read;
    expect(await replica.read(a.id)).toBe('typed meanwhile');
    await engine.run();
    expect(await here(replica)).toEqual([
      ['a.txt', 'typed meanwhile'],
      ['a_1.txt', 'theirs'],
    ]);
  });

  it('its occasions: at once, a moment after a change here, when a provider says so, and every period', async () => {
    const timers: { run: () => void; ms: number; every?: boolean }[] = [];
    const disk = fakeProvider({ id: 'disk' });
    const { replica, engine } = setup([disk], {
      delayMs: 1_500,
      periodMs: 30_000,
      timers: {
        set: (run, ms) => (timers.push({ run, ms }), timers.length - 1),
        clear: n => (timers[n as number]!.run = () => undefined),
        every: (run, ms) => (timers.push({ run, ms, every: true }), timers.length - 1),
        stop: n => (timers[n as number]!.run = () => undefined),
      },
    });
    const stop = engine.start();
    expect(timers.map(t => [t.ms, !!t.every])).toEqual([
      [0, false],
      [30_000, true],
    ]);
    timers[0]!.run();
    await engine.run();
    expect(disk.calls.list).toBe(2);
    await replica.create('text');
    expect(timers.at(-1)).toMatchObject({ ms: 1_500 });
    disk.tell();
    expect(timers.at(-1)).toMatchObject({ ms: 1_500 });
    timers[1]!.run();
    expect(timers.at(-1)).toMatchObject({ ms: 0 });
    stop();
    const count = timers.length;
    await replica.create('text');
    disk.tell();
    expect(timers).toHaveLength(count);
  });
  it('a provider that tells its changes (D63): no pass every period; at once for a state the copy has not, none for one it has', async () => {
    const timers: { run: () => void; ms: number; every?: boolean }[] = [];
    const disk = fakeProvider({ id: 'disk', pushes: true });
    const { replica, engine } = setup([disk], {
      delayMs: 1_500,
      periodMs: 30_000,
      timers: {
        set: (run, ms) => (timers.push({ run, ms }), timers.length - 1),
        clear: n => (timers[n as number]!.run = () => undefined),
        every: (run, ms) => (timers.push({ run, ms, every: true }), timers.length - 1),
        stop: n => (timers[n as number]!.run = () => undefined),
      },
    });
    const a = value(await replica.create('text', { name: 'a', text: 'one' }));
    const stop = engine.start();
    timers[0]!.run();
    await engine.run();
    const [remoteId] = disk.files.keys();
    const count = timers.length;
    // The period: nothing asked of a provider that tells its changes.
    timers.find(t => t.every)!.run();
    expect(timers).toHaveLength(count);
    // Its own write told back: the copy has that state — no pass.
    const file = disk.files.get(remoteId!)!;
    disk.tell({ id: remoteId!, deleted: false, version: file.version, name: file.name, language: file.language });
    await engine.run();
    const lists = disk.calls.list;
    expect(timers).toHaveLength(count);
    // Another program's edit: a pass at once (no pause), which brings it.
    disk.edit(remoteId!, { text: 'two' });
    const edited = disk.files.get(remoteId!)!;
    disk.tell({ id: remoteId!, deleted: false, version: edited.version, name: edited.name, language: edited.language });
    await settleTimers(timers, count);
    expect(timers.at(-1)).toMatchObject({ ms: 0 });
    timers.at(-1)!.run();
    await engine.run();
    expect(await replica.read(a.id)).toBe('two');
    expect(disk.calls.list).toBeGreaterThan(lists);
    // Deleted there: told, a pass at once.
    const before = timers.length;
    disk.drop(remoteId!);
    disk.tell({ id: remoteId!, deleted: true, version: null, name: null, language: null });
    await settleTimers(timers, before);
    expect(timers.at(-1)).toMatchObject({ ms: 0 });
    stop();
  });

  it('a provider that does not tell its changes is asked every period, another that does notwithstanding', async () => {
    const timers: { run: () => void; ms: number; every?: boolean }[] = [];
    const pushing = fakeProvider({ id: 'disk', pushes: true });
    const quiet = fakeProvider({ id: 'sync' });
    const { engine } = setup([pushing, quiet], {
      timers: {
        set: (run, ms) => (timers.push({ run, ms }), timers.length - 1),
        clear: n => (timers[n as number]!.run = () => undefined),
        every: (run, ms) => (timers.push({ run, ms, every: true }), timers.length - 1),
        stop: n => (timers[n as number]!.run = () => undefined),
      },
    });
    const stop = engine.start();
    const count = timers.length;
    timers.find(t => t.every)!.run();
    expect(timers).toHaveLength(count + 1);
    // The one that does not tell cannot be reached: nothing to ask on a timer.
    quiet.reach = 'no-sync';
    timers.find(t => t.every)!.run();
    expect(timers).toHaveLength(count + 1);
    stop();
  });
});
