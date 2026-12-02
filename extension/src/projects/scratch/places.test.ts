/**
 * Where scratches are kept (D58): the seam's contract (./contract.ts) on Chrome's sync (over an area with its quotas)
 * and on the companion's disk (the scripted companion with the contract's `scratch.*`); what only each meets — the
 * sync's parts and quota, the companion's versions, limits, refusals and rules of names —; the contract's vectors, read
 * as the page reads them and answered so by the scripted companion; the factory's choice and its fallback; moving
 * scratches between places without a loss; the person's setting.
 */
import { scratchStoreContract } from './contract';
import { companionScratches } from './disk';
import { SCRATCH_ID, SCRATCH_METHODS, summaryOf, textOf } from './diskWire';
import { chooseScratches, otherScratches } from './factory';
import { moveScratches } from './move';
import { SCRATCH_PLACE_DEFAULT, SCRATCH_PLACE_KEY, memoryScratchPlace, storedScratchPlace } from './place';
import { memoryArea, memoryScratches } from './storage';
import { SCRATCH_MAX_CHARS, SCRATCH_MAX_COUNT, fileName, nameProblem } from './store';
import {
  SYNC_ENTRY_PREFIX,
  SYNC_PART_BYTES,
  SYNC_PART_PREFIX,
  SYNC_SCRATCH_BYTES,
  jsonBytes,
  partsOf,
  quotaArea,
  syncScratches,
} from './sync';
import { companionBackend } from '../companion/backend';
import { fakeCompanion } from '../companion/fakeLink';
import { createConnection } from '../connection';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProjectBackend } from '../backend';
import type { PermissionGate } from '../permission';
import type { ScratchStoreFactory } from './factory';
import type { ScratchResult, ScratchStore } from './store';

const value = <T>(result: ScratchResult<T>): T => {
  if (!result.ok) throw new Error(`refused: ${JSON.stringify(result.refused)}`);
  return result.value;
};

const synced = (area = quotaArea(memoryArea())) => syncScratches(area, { writeGapMs: 0 });

scratchStoreContract('Chrome’s sync', () => {
  const area = quotaArea(memoryArea());
  return { store: synced(area), reopen: () => synced(area), fits: 60_000 };
});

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
  void backend.connect();
  const sent = (method: string): Record<string, unknown>[] =>
    fake.ports
      .flatMap(p => p.sent as Record<string, unknown>[])
      .filter(f => f.method === method)
      .map(f => f.params as Record<string, unknown>);
  return { fake, backend, store: companionScratches(backend), sent };
};

scratchStoreContract('the companion’s disk', () => {
  const { backend, store } = disk({ scratches: true, limits: { maxScratches: SCRATCH_MAX_COUNT } });
  return { store, reopen: () => companionScratches(backend), most: SCRATCH_MAX_COUNT };
});

describe('Chrome’s sync', () => {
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

  it('keeps an entry and the parts; a shorter text takes its leftover parts away', async () => {
    const area = quotaArea(memoryArea());
    const store = synced(area);
    const a = value(await store.create('text'));
    await store.write(a.id, 'x'.repeat(20_000));
    const keys = (): string[] => [...area.rows.keys()].filter(k => k.startsWith(`${SYNC_PART_PREFIX}${a.id}.`));
    expect(keys()).toHaveLength(3);
    expect(area.rows.get(`${SYNC_ENTRY_PREFIX}${a.id}`)).toMatchObject({ parts: 3, chars: 20_000 });
    await store.write(a.id, 'short');
    expect(keys()).toHaveLength(1);
    expect(await store.read(a.id)).toBe('short');
  });

  it(`refuses what would go over ${SYNC_SCRATCH_BYTES} bytes, before Chrome does; the stored text stays; room says so`, async () => {
    const area = quotaArea(memoryArea());
    const store = synced(area);
    const a = value(await store.create('text'));
    await store.write(a.id, 'x'.repeat(50_000));
    const b = value(await store.create('text'));
    const writes = area.writes;
    expect(await store.write(b.id, 'y'.repeat(50_000))).toEqual({
      ok: false,
      refused: { kind: 'sync-full', maxBytes: SYNC_SCRATCH_BYTES },
    });
    expect(area.writes).toBe(writes);
    expect(await store.read(b.id)).toBe('');
    const room = await store.room!();
    expect(room!.maxBytes).toBe(SYNC_SCRATCH_BYTES);
    expect(room!.usedBytes).toBeGreaterThan(50_000);
    // Rewriting the big one in place fits: what it took is given back first.
    expect((await store.write(a.id, 'z'.repeat(50_000))).ok).toBe(true);
  });

  it('Chrome’s own quota refusal is read the same way, and a write rate refusal is said as it is', async () => {
    const area = memoryArea();
    const failing = (message: string) =>
      syncScratches({ ...area, set: () => Promise.reject(new Error(message)) }, { writeGapMs: 0 });
    expect(await failing('QUOTA_BYTES_PER_ITEM quota exceeded').create('text')).toEqual({
      ok: false,
      refused: { kind: 'sync-full', maxBytes: SYNC_SCRATCH_BYTES },
    });
    expect(await failing('MAX_WRITE_OPERATIONS_PER_MINUTE quota exceeded').create('text')).toEqual({
      ok: false,
      refused: { kind: 'failed', message: 'MAX_WRITE_OPERATIONS_PER_MINUTE quota exceeded' },
    });
  });

  it('writes at least the gap apart (Chrome takes 1 800 an hour)', async () => {
    let clock = 0;
    const waited: number[] = [];
    const store = syncScratches(quotaArea(memoryArea()), {
      now: () => clock,
      writeGapMs: 2_000,
      wait: ms => {
        waited.push(ms);
        clock += ms;
        return Promise.resolve();
      },
    });
    const a = value(await store.create('text'));
    clock += 500;
    await store.write(a.id, 'one');
    await store.write(a.id, 'two');
    expect(waited).toEqual([1_500, 2_000]);
  });
});

describe('the companion’s disk', () => {
  it('offered only while the companion lists all five methods', async () => {
    const { backend, store } = disk();
    await backend.connect();
    expect(store.offered()).toBe(true);
    const without = disk({});
    await without.backend.connect();
    expect(without.store.offered()).toBe(false);
    expect(await without.store.create('text')).toMatchObject({ ok: false, refused: { kind: 'failed' } });
    expect(without.sent('scratch.write')).toEqual([]);
  });

  it('names a scratch only by the companion’s id; writes the text alone, from the version it read', async () => {
    const { fake, store, sent } = disk();
    const a = value(await store.create('python'));
    expect(a.id).toMatch(SCRATCH_ID);
    expect(sent('scratch.write')[0]).toEqual({ name: 'scratch', language: 'python', text: '' });
    await store.read(a.id);
    const read = fake.companion.scratchFiles.get(a.id)!.version;
    expect(value(await store.write(a.id, 'print(1)\n')).chars).toBe(9);
    expect(sent('scratch.write')[1]).toEqual({ id: a.id, baseVersion: read, text: 'print(1)\n' });
    // The next write starts from the version the last one gave back.
    const written = fake.companion.scratchFiles.get(a.id)!.version;
    expect(written).not.toBe(read);
    await store.write(a.id, 'print(2)\n');
    expect(sent('scratch.write')[2]).toEqual({ id: a.id, baseVersion: written, text: 'print(2)\n' });
    for (const params of sent('scratch.write')) expect(Object.keys(params)).not.toContain('path');
  });

  it('a scratch changed on disk meanwhile: conflict, nothing written, the file as the other program left it', async () => {
    const { fake, store } = disk();
    const a = value(await store.create('text'));
    await store.read(a.id);
    fake.companion.changeScratchOnDisk(a.id, 'theirs');
    expect(await store.write(a.id, 'mine')).toEqual({ ok: false, refused: { kind: 'conflict' } });
    expect(fake.companion.scratchFiles.get(a.id)?.text).toBe('theirs');
    // Read again, it is written from the version on disk now.
    expect(await store.read(a.id)).toBe('theirs');
    expect((await store.write(a.id, 'mine')).ok).toBe(true);
  });

  it('a new name or language is scratch.rename: the language only when it changes; the text and version stay', async () => {
    const { fake, store, sent } = disk();
    const a = value(await store.create('text', { name: 'notes', text: '# hi\n' }));
    const before = fake.companion.scratchFiles.get(a.id)!.version;
    expect(fileName(value(await store.rename(a.id, 'readme.md')))).toBe('readme.md');
    expect(fake.companion.scratchFiles.get(a.id)).toMatchObject({
      name: 'readme',
      language: 'markdown',
      text: '# hi\n',
      version: before,
    });
    await store.rename(a.id, 'later');
    expect(fileName(value(await store.setLanguage(a.id, 'python')))).toBe('later.py');
    expect(sent('scratch.rename')).toEqual([
      { id: a.id, name: 'readme', language: 'markdown' },
      { id: a.id, name: 'later' },
      { id: a.id, name: 'later', language: 'python' },
    ]);
    expect(sent('scratch.write')).toHaveLength(1);
    // The version did not move, so the text the page has is still the one to write from.
    expect((await store.write(a.id, 'print(1)\n')).ok).toBe(true);
  });

  it('the companion’s limits: the most scratches as announced, asked before; its refusals said as the seam says them', async () => {
    const few = disk({ scratches: true, limits: { maxScratches: 1, maxScratchBytes: 8 } });
    const a = value(await few.store.create('text'));
    expect(await few.store.create('text')).toEqual({ ok: false, refused: { kind: 'too-many', max: 1 } });
    expect(few.sent('scratch.write')).toHaveLength(1);
    // A text above an announced maxScratchBytes smaller than the page's bound: the companion's words.
    expect(await few.store.write(a.id, 'more than eight')).toMatchObject({ ok: false, refused: { kind: 'failed' } });
    // One made elsewhere meanwhile: the companion's own refusal, with its limit.
    const { fake, store } = disk();
    fake.companion.failNext('scratch.write', 'too-many-scratches', { limit: 7 });
    expect(await store.create('text')).toEqual({ ok: false, refused: { kind: 'too-many', max: 7 } });
  });

  it('a scratch the companion’s shortcut made (empty, plain text) is listed and read by the id in the address', async () => {
    const { fake, store, sent } = disk();
    const id = fake.companion.addScratch();
    expect((await store.list()).scratches.map(fileName)).toEqual(['scratch.txt']);
    expect(await store.read(id)).toBe('');
    expect(await store.read('s_aaaaaaaaaa')).toBeNull();
    // An id that is no companion's is not asked for at all.
    const asked = sent('scratch.read').length;
    expect(await store.read('s_nothing')).toBeNull();
    expect(sent('scratch.read')).toHaveLength(asked);
  });

  it('sends no name the companion refuses: typed, made free, or moved here from another place', async () => {
    const { fake, store, sent } = disk();
    const a = value(await store.create('text'));
    const typed = [
      'a\u202Eexe.txt',
      'zero\u200Bwidth',
      ' .hidden. ',
      'tab\there',
      'line\u2028break',
      'a/b:c*d?"e"<f>|g',
      'x'.repeat(150),
      `${'😀'.repeat(99)}😀😀`,
      `${'y'.repeat(99)}. z`,
      'C\u0085D',
    ];
    for (const name of typed) expect((await store.rename(a.id, name)).ok).toBe(true);
    for (const { name } of sent('scratch.rename')) expect(nameProblem(name as string)).toBeNull();
    // Names a place kept under the page's earlier rules, moved here: each made one the companion keeps.
    const old = ['bidi\u202Etxt', 'zero\u200Bwidth', '😀'.repeat(100), 'e\u0301', 'scratch'];
    const from: ScratchStore = {
      ...memoryScratches(),
      list: () =>
        Promise.resolve({
          scratches: old.map((name, n) => ({
            id: `s_aaaaaaaaa${n + 2}`,
            name,
            language: 'text',
            createdMs: n,
            updatedMs: n,
            chars: 1,
          })),
          lastLanguage: 'text',
        }),
      read: () => Promise.resolve('x'),
      remove: () => Promise.resolve({ ok: true, value: null }),
    };
    const report = await moveScratches(from, store);
    expect(report.left).toEqual([]);
    expect(report.moved).toHaveLength(old.length);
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
  const files = import.meta.glob<Vector[]>('../api/companion-api-v1/vectors/scratch.*.json', {
    eager: true,
    import: 'default',
  });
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

/** A factory over given stores: `disk` available or not, `sync` there or not. */
const factory = (stores: { disk?: ScratchStore | null; sync?: ScratchStore | null; local: ScratchStore }) =>
  ({
    id: 'test',
    places: ['disk', 'sync', 'local'],
    local: stores.local,
    make: (place, { status }) => {
      if (place === 'local') return stores.local;
      if (place === 'sync') return stores.sync ?? { unavailable: 'no-sync' };
      if (status.connecting) return { unavailable: 'connecting' };
      return stores.disk ?? { unavailable: status.state === 'ready' ? 'not-offered' : 'no-companion' };
    },
  }) satisfies ScratchStoreFactory;

describe('the factory’s choice', () => {
  const backend = { call: vi.fn(), capabilities: () => ({ methods: [], demo: false }) } as never;
  const ready = { state: 'ready', connecting: false } as const;
  it('the place chosen when it can be had; else this browser, with why; nothing while the companion is reached', () => {
    const local = memoryScratches();
    const onDisk = memoryScratches();
    const stores = factory({ disk: onDisk, local });
    expect(chooseScratches(stores, 'disk', { backend, status: ready })).toEqual({
      chosen: 'disk',
      store: onDisk,
      place: 'disk',
    });
    expect(chooseScratches(factory({ local }), 'disk', { backend, status: ready })).toMatchObject({
      store: local,
      place: 'local',
      unavailable: 'not-offered',
    });
    expect(
      chooseScratches(factory({ local }), 'disk', { backend, status: { state: 'not-running', connecting: false } }),
    ).toMatchObject({ store: local, unavailable: 'no-companion' });
    expect(
      chooseScratches(stores, 'disk', { backend, status: { state: 'no-permission', connecting: true } }),
    ).toMatchObject({ store: null, place: null, unavailable: 'connecting' });
    expect(chooseScratches(factory({ local }), 'sync', { backend, status: ready })).toMatchObject({
      store: local,
      unavailable: 'no-sync',
    });
  });

  it('the other places that can be had now', () => {
    const local = memoryScratches();
    const sync = memoryScratches();
    const others = otherScratches(factory({ local, sync }), { backend, status: ready }, 'local');
    expect(others.map(o => o.place)).toEqual(['sync']);
  });
});

describe('moving scratches between places', () => {
  it('copies name, language and text, reads it back, then deletes the original; a name there gets a free one', async () => {
    const from = memoryScratches();
    const to = synced();
    const a = value(await from.create('python', { name: 'probe', text: 'print(1)\n' }));
    await from.create('rust', { name: 'main', text: 'fn main() {}\n' });
    await to.create('python', { name: 'probe', text: 'already here' });
    const report = await moveScratches(from, to);
    expect(report.moved.map(fileName).sort()).toEqual(['main.rs', 'probe_1.py']);
    expect(report.left).toEqual([]);
    expect((await from.list()).scratches).toEqual([]);
    const moved = report.moved.find(s => s.name === 'probe_1')!;
    expect(await to.read(moved.id)).toBe('print(1)\n');
    expect(await from.read(a.id)).toBeNull();
  });

  it('a copy refused there leaves the original where it was, with why; the others still move', async () => {
    const from = memoryScratches();
    const to = synced();
    const big = value(await from.create('text', { name: 'big', text: 'x'.repeat(SCRATCH_MAX_CHARS) }));
    await from.create('text', { name: 'small', text: 'ok' });
    const report = await moveScratches(from, to);
    expect(report.moved.map(fileName)).toEqual(['small.txt']);
    expect(report.left).toEqual([
      {
        scratch: expect.objectContaining({ id: big.id }),
        refused: { kind: 'sync-full', maxBytes: SYNC_SCRATCH_BYTES },
      },
    ]);
    expect(await from.read(big.id)).toBe('x'.repeat(SCRATCH_MAX_CHARS));
  });

  it('an original that cannot be deleted stays too: two copies, said, nothing lost', async () => {
    const area = memoryArea();
    const from = memoryScratches(area);
    await from.create('text', { name: 'kept', text: 'both' });
    const stuck: ScratchStore = { ...from, remove: () => Promise.resolve({ ok: false, refused: { kind: 'full' } }) };
    const to = memoryScratches();
    const report = await moveScratches(stuck, to);
    expect(report.moved).toEqual([]);
    expect(report.doubled).toHaveLength(1);
    expect((await from.list()).scratches).toHaveLength(1);
    expect((await to.list()).scratches).toHaveLength(1);
  });
});

describe('the setting', () => {
  it(`disk by default; kept in one key (${SCRATCH_PLACE_KEY}); anything else read as the default`, async () => {
    const area = memoryArea();
    const setting = storedScratchPlace(() => area);
    expect(await setting.get()).toBe(SCRATCH_PLACE_DEFAULT);
    await setting.set('sync');
    expect(area.rows.get(SCRATCH_PLACE_KEY)).toBe('sync');
    expect(await setting.get()).toBe('sync');
    area.rows.set(SCRATCH_PLACE_KEY, 'cloud');
    expect(await setting.get()).toBe('disk');
    expect(await storedScratchPlace(() => null).get()).toBe('disk');
  });

  it('the memory one tells its listeners', async () => {
    const setting = memoryScratchPlace();
    const heard: string[] = [];
    setting.subscribe!(p => heard.push(p));
    await setting.set('local');
    expect(heard).toEqual(['local']);
  });
});
