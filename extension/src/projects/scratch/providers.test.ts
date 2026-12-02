/**
 * The providers of sync for scratches (D59): the contract (./providerContract.ts) on the fake one, Chrome sync (over an
 * area with its quotas) and the companion's disk (the scripted companion with the contract's `scratch.*`); what only
 * each meets — the sync's parts, quota, rate and versions, the companion's wire, limits, refusals and rules of names —;
 * the contract's vectors, read as the page reads them and answered so by the scripted companion; the factory; the
 * person's setting and how D58's one place becomes it.
 */
import { changeOf, diskProvider } from './disk';
import { SCRATCH_ID, SCRATCH_METHODS, summaryOf, textOf } from './diskWire';
import { onlyScratches, providersOn, scratchProviders } from './factory';
import { fakeProvider } from './fakeProvider';
import { providerContract } from './providerContract';
import {
  SCRATCH_PLACE_KEY,
  SCRATCH_PROVIDERS_DEFAULT,
  SCRATCH_PROVIDERS_KEY,
  memoryScratchProviders,
  storedScratchProviders,
} from './providers';
import { memoryArea, memoryScratches } from './storage';
import { nameProblem } from './store';
import {
  SYNC_ENTRY_PREFIX,
  SYNC_PART_BYTES,
  SYNC_PART_PREFIX,
  SYNC_SCRATCH_BYTES,
  jsonBytes,
  partsOf,
  quotaArea,
  syncProvider,
} from './sync';
import { companionBackend } from '../companion/backend';
import { fakeCompanion } from '../companion/fakeLink';
import { createConnection } from '../connection';
import { settle } from '@src/test/settle';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProjectBackend } from '../backend';
import type { PermissionGate } from '../permission';
import type { ProviderAnswer } from './provider';

const value = <T>(answer: ProviderAnswer<T>): T => {
  if (!answer.ok) throw new Error(`not done: ${JSON.stringify(answer)}`);
  return answer.value;
};

let versions = 0;
const synced = (area = quotaArea(memoryArea())) =>
  syncProvider(area, { writeGapMs: 0, makeVersion: () => `v${++versions}` });

providerContract('the fake one', () => ({ provider: fakeProvider() }));
providerContract('Chrome sync', () => ({ provider: synced() }));

const granted: PermissionGate = {
  contains: () => Promise.resolve(true),
  request: () => Promise.resolve(true),
  usable: () => true,
  onAdded: () => () => undefined,
  onRemoved: () => () => undefined,
};

const backends: ProjectBackend[] = [];
afterEach(() => {
  for (const b of backends.splice(0)) b.dispose();
});

const disk = (options: Parameters<typeof fakeCompanion>[0] = { scratches: true }) => {
  const fake = fakeCompanion(options);
  const backend = companionBackend(
    createConnection({ permission: granted, openLink: fake.openLink, extension: '1', reload: vi.fn() }),
  );
  backends.push(backend);
  const connected = backend.connect();
  const sent = (method: string): Record<string, unknown>[] =>
    fake.ports
      .flatMap(p => p.sent as Record<string, unknown>[])
      .filter(f => f.method === method)
      .map(f => f.params as Record<string, unknown>);
  return { fake, backend, provider: diskProvider(backend), sent, ready: () => connected.then(() => undefined) };
};

providerContract('the companion’s disk', () => {
  const { provider, ready } = disk();
  return { provider, ready };
});

describe('Chrome sync', () => {
  it('measures as Chrome does: escapes, `<`, multibyte characters, a surrogate pair as one', () => {
    expect(jsonBytes('ab')).toBe(4);
    expect(jsonBytes('"\n\\')).toBe(8);
    expect(jsonBytes('<\u0001')).toBe(14);
    expect(jsonBytes('é€')).toBe(7);
    expect(jsonBytes('😀')).toBe(6);
  });

  it('cuts a text in parts under the per-key quota, never inside a surrogate pair, and joins them back', () => {
    const text = `${'a'.repeat(7_990)}😀${'é'.repeat(5_000)}\n`.repeat(3);
    const parts = partsOf('s_aaaaaaaaaa', text);
    expect(parts.join('')).toBe(text);
    for (const [n, part] of parts.entries()) {
      expect(`scratch.t.s_aaaaaaaaaa.${n}`.length + jsonBytes(part)).toBeLessThanOrEqual(SYNC_PART_BYTES);
      expect(part.charCodeAt(part.length - 1) >= 0xd800 && part.charCodeAt(part.length - 1) <= 0xdbff).toBe(false);
    }
  });

  it('keeps the copy’s id, an entry and the parts; a shorter text takes its leftover parts away', async () => {
    const area = quotaArea(memoryArea());
    const provider = synced(area);
    const a = value(await provider.create({ id: 's_abcdefghij', name: 'a', language: 'text', text: '' }));
    expect(a.id).toBe('s_abcdefghij');
    const big = value(await provider.write(a.id, a.version, { text: 'x'.repeat(20_000) }));
    const keys = (): string[] => [...area.rows.keys()].filter(k => k.startsWith(`${SYNC_PART_PREFIX}${a.id}.`));
    expect(keys()).toHaveLength(3);
    expect(area.rows.get(`${SYNC_ENTRY_PREFIX}${a.id}`)).toMatchObject({ parts: 3, chars: 20_000, v: big.version });
    await provider.write(a.id, big.version, { text: 'short' });
    expect(keys()).toHaveLength(1);
    expect((await provider.read(a.id))?.text).toBe('short');
    // An id taken there already, or not of a copy's shape: one of its own.
    const b = value(await provider.create({ id: 's_abcdefghij', name: 'b', language: 'text', text: '' }));
    expect(b.id).not.toBe(a.id);
    expect(value(await provider.create({ id: '../x', name: 'c', language: 'text', text: '' })).id).toMatch(SCRATCH_ID);
  });

  it('an entry written before D59, with no version, has its time and size as one', async () => {
    const area = memoryArea();
    await area.set({
      [`${SYNC_ENTRY_PREFIX}s_oldoldoldo`]: {
        name: 'old',
        language: 'go',
        createdMs: 1,
        updatedMs: 7,
        chars: 3,
        parts: 1,
      },
      [`${SYNC_PART_PREFIX}s_oldoldoldo.0`]: 'abc',
    });
    const provider = synced(quotaArea(area));
    expect(await provider.list()).toEqual([
      { id: 's_oldoldoldo', name: 'old', language: 'go', version: '7.3', modifiedMs: 7, chars: 3 },
    ]);
    expect(value(await provider.write('s_oldoldoldo', '7.3', { text: 'abcd' })).version).not.toBe('7.3');
  });

  it(`refuses what would go over ${SYNC_SCRATCH_BYTES} bytes, before Chrome does; the stored text stays; room says so`, async () => {
    const area = quotaArea(memoryArea());
    const provider = synced(area);
    const a = value(await provider.create({ name: 'a', language: 'text', text: 'x'.repeat(50_000) }));
    const b = value(await provider.create({ name: 'b', language: 'text', text: '' }));
    const writes = area.writes;
    expect(await provider.write(b.id, b.version, { text: 'y'.repeat(50_000) })).toEqual({
      ok: false,
      refused: { kind: 'sync-full', maxBytes: SYNC_SCRATCH_BYTES },
    });
    expect(await provider.create({ name: 'c', language: 'text', text: 'y'.repeat(50_000) })).toEqual({
      ok: false,
      refused: { kind: 'sync-full', maxBytes: SYNC_SCRATCH_BYTES },
    });
    expect(area.writes).toBe(writes);
    expect((await provider.read(b.id))?.text).toBe('');
    const room = await provider.room!();
    expect(room!.maxBytes).toBe(SYNC_SCRATCH_BYTES);
    expect(room!.usedBytes).toBeGreaterThan(50_000);
    // Rewriting the big one in place fits: what it took is given back first.
    expect((await provider.write(a.id, a.version, { text: 'z'.repeat(50_000) })).ok).toBe(true);
  });

  it('Chrome’s own quota refusal is read the same way, and a write rate refusal is said as it is', async () => {
    const area = memoryArea();
    const failing = (message: string) =>
      syncProvider({ ...area, set: () => Promise.reject(new Error(message)) }, { writeGapMs: 0 });
    const content = { name: 'a', language: 'text', text: '' };
    expect(await failing('QUOTA_BYTES_PER_ITEM quota exceeded').create(content)).toEqual({
      ok: false,
      refused: { kind: 'sync-full', maxBytes: SYNC_SCRATCH_BYTES },
    });
    expect(await failing('MAX_WRITE_OPERATIONS_PER_MINUTE quota exceeded').create(content)).toEqual({
      ok: false,
      refused: { kind: 'failed', message: 'MAX_WRITE_OPERATIONS_PER_MINUTE quota exceeded' },
    });
  });

  it('writes at least the gap apart (Chrome takes 1 800 an hour)', async () => {
    let clock = 0;
    const waited: number[] = [];
    const provider = syncProvider(quotaArea(memoryArea()), {
      now: () => clock,
      writeGapMs: 2_000,
      wait: ms => {
        waited.push(ms);
        clock += ms;
        return Promise.resolve();
      },
    });
    const a = value(await provider.create({ name: 'a', language: 'text', text: '' }));
    clock += 500;
    const one = value(await provider.write(a.id, a.version, { text: 'one' }));
    await provider.write(a.id, one.version, { text: 'two' });
    expect(waited).toEqual([1_500, 2_000]);
  });

  it('tells its listener when another computer writes a scratch (the change event of area `sync`)', () => {
    const listeners = new Set<(changes: Record<string, chrome.storage.StorageChange>, area: string) => void>();
    const events = { addListener: (l: never) => listeners.add(l), removeListener: (l: never) => listeners.delete(l) };
    const provider = syncProvider(memoryArea(), { events: events as never });
    const told = vi.fn();
    const undo = provider.subscribe!(told);
    for (const l of listeners) l({ [`${SYNC_ENTRY_PREFIX}s_x`]: {} }, 'sync');
    for (const l of listeners) l({ [`${SYNC_ENTRY_PREFIX}s_x`]: {} }, 'local');
    for (const l of listeners) l({ 'other.key': {} }, 'sync');
    expect(told).toHaveBeenCalledTimes(1);
    undo();
    expect(listeners.size).toBe(0);
  });
});

describe('the companion’s disk', () => {
  it('reachable only while the companion is connected and lists all five methods', async () => {
    const off = disk();
    expect(off.provider.unavailable()).toBe('connecting');
    await off.ready();
    expect(off.provider.unavailable()).toBeNull();
    const without = disk({});
    await without.ready();
    expect(without.provider.unavailable()).toBe('not-offered');
    expect(without.sent('scratch.list')).toEqual([]);
  });

  it('names a scratch only by the companion’s id; a text from the version read, alone; ignores the copy’s id', async () => {
    const { fake, provider, sent, ready } = disk();
    await ready();
    const a = value(await provider.create({ id: 's_mineminemi', name: 'scratch', language: 'python', text: '' }));
    expect(a.id).toMatch(SCRATCH_ID);
    expect(a.id).not.toBe('s_mineminemi');
    expect(sent('scratch.write')[0]).toEqual({ name: 'scratch', language: 'python', text: '' });
    const written = value(await provider.write(a.id, a.version, { text: 'print(1)\n' }));
    expect(sent('scratch.write')[1]).toEqual({ id: a.id, baseVersion: a.version, text: 'print(1)\n' });
    expect(written.version).toBe(fake.companion.scratchFiles.get(a.id)!.version);
    for (const params of sent('scratch.write')) expect(Object.keys(params)).not.toContain('path');
  });

  it('a file changed on disk meanwhile: conflict with the version on disk, nothing written', async () => {
    const { fake, provider, ready } = disk();
    await ready();
    const a = value(await provider.create({ name: 'a', language: 'text', text: '' }));
    fake.companion.changeScratchOnDisk(a.id, 'theirs');
    expect(await provider.write(a.id, a.version, { text: 'mine' })).toEqual({
      ok: false,
      conflict: fake.companion.scratchFiles.get(a.id)!.version,
    });
    expect(fake.companion.scratchFiles.get(a.id)?.text).toBe('theirs');
  });

  it('a new name or language alone is scratch.rename (the language only when given); with a text, one write', async () => {
    const { fake, provider, sent, ready } = disk();
    await ready();
    const a = value(await provider.create({ name: 'notes', language: 'text', text: '# hi\n' }));
    value(await provider.write(a.id, a.version, { name: 'readme', language: 'markdown' }));
    value(await provider.write(a.id, a.version, { language: 'python' }));
    expect(sent('scratch.rename')).toEqual([
      { id: a.id, name: 'readme', language: 'markdown' },
      { id: a.id, name: 'readme', language: 'python' },
    ]);
    // A rename keeps the version on disk.
    expect(fake.companion.scratchFiles.get(a.id)!.version).toBe(a.version);
    value(await provider.write(a.id, a.version, { text: 'x', name: 'later' }));
    expect(sent('scratch.write').at(-1)).toEqual({ id: a.id, baseVersion: a.version, text: 'x', name: 'later' });
  });

  it('the companion’s limits: the most scratches and the bytes as announced, asked before; its refusals as the seam says them', async () => {
    const few = disk({ scratches: true, limits: { maxScratches: 1, maxScratchBytes: 8 } });
    await few.ready();
    const a = value(await few.provider.create({ name: 'a', language: 'text', text: '' }));
    expect(await few.provider.create({ name: 'b', language: 'text', text: '' })).toEqual({
      ok: false,
      refused: { kind: 'too-many', max: 1 },
    });
    expect(await few.provider.write(a.id, a.version, { text: 'more than eight' })).toEqual({
      ok: false,
      refused: { kind: 'too-large', max: 8, chars: 15 },
    });
    expect(few.sent('scratch.write')).toHaveLength(1);
    // One made elsewhere meanwhile: the companion's own refusal, with its limit.
    const { fake, provider, ready } = disk();
    await ready();
    fake.companion.failNext('scratch.write', 'too-many-scratches', { limit: 7 });
    expect(await provider.create({ name: 'a', language: 'text', text: '' })).toEqual({
      ok: false,
      refused: { kind: 'too-many', max: 7 },
    });
    fake.companion.failNext('scratch.write', 'paused', {});
    expect(await provider.create({ name: 'a', language: 'text', text: '' })).toMatchObject({
      ok: false,
      refused: { kind: 'failed' },
    });
  });

  it('a scratch the companion’s shortcut made (empty, plain text) is listed and read by its id', async () => {
    const { fake, provider, sent, ready } = disk();
    await ready();
    const id = fake.companion.addScratch();
    expect((await provider.list()).map(r => [r.id, r.name, r.language])).toEqual([[id, 'scratch', 'text']]);
    expect((await provider.read(id))?.text).toBe('');
    // An id that is no companion's is not asked for at all.
    const asked = sent('scratch.read').length;
    expect(await provider.read('s_nothing')).toBeNull();
    expect(sent('scratch.read')).toHaveLength(asked);
  });

  it('sends no name the companion refuses: one of the copy’s, cut to its length', async () => {
    const { fake, provider, ready } = disk({ scratches: true, limits: { maxScratchNameChars: 10 } });
    await ready();
    const a = value(await provider.create({ name: 'a'.repeat(30), language: 'text', text: '' }));
    expect(fake.companion.scratchFiles.get(a.id)?.name).toBe('a'.repeat(10));
    expect(await provider.write(a.id, a.version, { name: 'bad/name' })).toMatchObject({
      ok: false,
      refused: { kind: 'failed' },
    });
    for (const { name } of fake.companion.scratchFiles.values()) expect(nameProblem(name)).toBeNull();
  });

  it('an answer not in the contract’s shape is an error, not a scratch', () => {
    const summary = { id: 's_aaaaaaaaaa', name: 'x', language: 'text', size: 1, created: 0, modified: 0, version: 'v' };
    expect(summaryOf(summary)).toEqual(summary);
    expect(summaryOf({ ...summary, created: undefined })).toBeNull();
    expect(summaryOf({ ...summary, id: 'x' })).toBeNull();
    expect(summaryOf({ ...summary, version: 1 })).toBeNull();
    expect(textOf(summary)).toBeNull();
    expect(textOf({ ...summary, text: '' })).toEqual({ ...summary, text: '' });
  });
});

describe('the companion’s scratch.* contract', () => {
  type Response = { type: string; id: number; result?: unknown; error?: { code: string; data?: unknown } };
  type Vector = { request: { id: number; method: string; params: Record<string, unknown> }; response: Response };
  // The methods' vectors; the event's (`scratch.changed.json`, D63) are read below.
  const files = import.meta.glob<Vector[]>(
    ['../api/companion-api-v1/vectors/scratch.*.json', '!../api/companion-api-v1/vectors/scratch.changed.json'],
    { eager: true, import: 'default' },
  );
  const events = import.meta.glob<{ event: { name: string; project: null; data: unknown } }[]>(
    '../api/companion-api-v1/vectors/scratch.changed.json',
    { eager: true, import: 'default' },
  );
  const vectors = Object.values(files)
    .flat()
    .sort((a, b) => a.request.id - b.request.id);

  it('has the five methods, each with its schema and vectors', () => {
    const schemas = Object.keys(
      import.meta.glob('../api/companion-api-v1/methods/scratch.*.schema.json', { eager: true, import: 'default' }),
    );
    expect(schemas.map(p => p.slice(p.lastIndexOf('/') + 1, -'.schema.json'.length)).sort()).toEqual(
      [...SCRATCH_METHODS].sort(),
    );
    expect(new Set(vectors.map(v => v.request.method))).toEqual(new Set(SCRATCH_METHODS));
  });

  it('the page reads every `scratch.changed` of the vectors: a state, or gone with the rest null', () => {
    const said = Object.values(events)
      .flat()
      .map(v => changeOf(JSON.parse(JSON.stringify(v.event.data).replaceAll('s_<ID>', 's_aaaaaaaaaa'))));
    expect(said.length).toBeGreaterThan(0);
    expect(said.every(s => s !== null)).toBe(true);
    expect(said.filter(s => s!.deleted)).toEqual([
      { id: 's_aaaaaaaaaa', deleted: true, version: null, name: null, language: null },
    ]);
    expect(said.filter(s => !s!.deleted).every(s => s!.version !== null && s!.name !== null)).toBe(true);
    expect(changeOf({ id: 'not-an-id', deleted: false })).toBeNull();
    expect(changeOf({ id: 's_aaaaaaaaaa' })).toBeNull();
  });

  it('the page reads every answer of the vectors (their `s_<ID>` as an id the companion gives)', () => {
    for (const { request, response } of vectors) {
      if (response.result === undefined) continue;
      const result: unknown = JSON.parse(JSON.stringify(response.result).replaceAll('s_<ID>', 's_aaaaaaaaaa'));
      if (request.method === 'scratch.list') expect((result as unknown[]).every(e => summaryOf(e))).toBe(true);
      else if (request.method === 'scratch.read') expect(textOf(result)).not.toBeNull();
      else if (request.method !== 'scratch.delete') expect(summaryOf(result)).not.toBeNull();
    }
  });

  it('the scripted companion answers the vectors’ sequence as the companion did', async () => {
    const { companion } = fakeCompanion({ scratches: true });
    const answers: unknown[] = [];
    let id = '';
    // A write starts from the version last read (so the vectors' second write from it meets `conflict`).
    let readVersion = '';
    const fill = (value: unknown): unknown => {
      if (value === 's_<ID>') return id;
      if (value === '<VERSION>') return readVersion;
      if (Array.isArray(value)) return value.map(fill);
      if (value && typeof value === 'object')
        return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v)]));
      return value;
    };
    // What the vectors blank out, changing from run to run: the id, the versions, the times.
    const blank = (value: unknown, key = ''): unknown => {
      if (key === 'version' || key === 'currentVersion') return '<VERSION>';
      if (key === 'created' || key === 'modified') return 0;
      if (id && value === id) return 's_<ID>';
      if (Array.isArray(value)) return value.map(v => blank(v));
      if (value && typeof value === 'object')
        return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, blank(v, k)]));
      return value;
    };
    for (const { request } of vectors) {
      let answer: Response | undefined;
      await companion.handle(fill(request), frame => (answer = frame as Response));
      const result = answer?.result as { id?: string; version?: string } | undefined;
      if (request.method === 'scratch.write' && !request.params.id && result?.id) id = result.id;
      answers.push(blank(answer));
      if (request.method === 'scratch.read' && result?.version) readVersion = result.version;
    }
    expect(answers).toEqual(vectors.map(v => v.response));
  });
});

describe('the factory', () => {
  const backend = {
    call: vi.fn(),
    capabilities: () => ({ methods: [], demo: false }),
    status: () => ({ state: 'no-permission', connecting: false }),
    onState: () => () => undefined,
  } as never;

  it('the disk (one per backend), Chrome sync where the page has it, and the server’s place — not built: none', () => {
    const sync = fakeProvider({ id: 'sync' });
    const factory = scratchProviders(() => sync);
    expect(factory.offered).toEqual(['disk', 'sync']);
    const a = factory.make('disk', backend);
    expect(a?.id).toBe('disk');
    expect(factory.make('disk', backend)).toBe(a);
    expect(a?.unavailable()).toBe('no-companion');
    expect(factory.make('sync', backend)).toBe(sync);
    expect(factory.make('server', backend)).toBeNull();
    expect(scratchProviders(() => null).make('sync', backend)).toBeNull();
    expect(providersOn(factory, ['sync', 'server'], backend)).toEqual([sync]);
  });

  it('a copy and no provider: tests, a host that keeps scratches in this browser only', async () => {
    const only = onlyScratches(memoryScratches());
    expect(only.providers.offered).toEqual([]);
    expect(await only.setting.get()).toEqual([]);
  });
});

describe('the setting', () => {
  it(`the disk by default; kept in one key (${SCRATCH_PROVIDERS_KEY}); unknown providers dropped, order kept`, async () => {
    const area = memoryArea();
    const setting = storedScratchProviders(() => area);
    expect(await setting.get()).toEqual([...SCRATCH_PROVIDERS_DEFAULT]);
    await setting.set(['sync', 'disk', 'sync']);
    expect(area.rows.get(SCRATCH_PROVIDERS_KEY)).toEqual(['disk', 'sync']);
    await area.set({ [SCRATCH_PROVIDERS_KEY]: ['cloud', 'sync'] });
    expect(await setting.get()).toEqual(['sync']);
    await area.set({ [SCRATCH_PROVIDERS_KEY]: 'disk' });
    expect(await setting.get()).toEqual(['disk']);
    await setting.set([]);
    expect(await setting.get()).toEqual([]);
  });

  it(`D58’s one place (${SCRATCH_PLACE_KEY}) becomes the providers once: disk → disk, sync → sync, local → none`, async () => {
    for (const [place, providers] of [
      ['disk', ['disk']],
      ['sync', ['sync']],
      ['local', []],
    ] as const) {
      const area = memoryArea();
      await area.set({ [SCRATCH_PLACE_KEY]: place });
      expect(await storedScratchProviders(() => area).get()).toEqual(providers);
      expect(area.rows.get(SCRATCH_PROVIDERS_KEY)).toEqual(providers);
      expect(area.rows.has(SCRATCH_PLACE_KEY)).toBe(false);
    }
    // Something else under the old key: the default, and the old key left alone.
    const area = memoryArea();
    await area.set({ [SCRATCH_PLACE_KEY]: 'cloud' });
    expect(await storedScratchProviders(() => area).get()).toEqual(['disk']);
    expect(area.rows.get(SCRATCH_PLACE_KEY)).toBe('cloud');
  });

  it('follows a change of its key in this browser’s storage; the memory one tells its listeners', async () => {
    const area = memoryArea();
    const listeners = new Set<(changes: Record<string, chrome.storage.StorageChange>, name: string) => void>();
    const events = { addListener: (l: never) => listeners.add(l), removeListener: (l: never) => listeners.delete(l) };
    const setting = storedScratchProviders(
      () => area,
      () => events as never,
    );
    const heard: unknown[] = [];
    const undo = setting.subscribe!(p => heard.push(p));
    await area.set({ [SCRATCH_PROVIDERS_KEY]: ['sync'] });
    for (const l of listeners) l({ [SCRATCH_PROVIDERS_KEY]: {} }, 'local');
    await settle(() => expect(heard).toEqual([['sync']]));
    undo();
    const memory = memoryScratchProviders();
    const told = vi.fn();
    memory.subscribe!(told);
    await memory.set(['sync']);
    expect(told).toHaveBeenCalledWith(['sync']);
    expect(memory.providers).toEqual(['sync']);
  });
});
