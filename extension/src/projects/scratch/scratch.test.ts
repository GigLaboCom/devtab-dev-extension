/**
 * Seam `ScratchStore` (D34, D59): its contract (./contract.ts) on both implementations of the copy — the extension's
 * storage (over an area shaped as `chrome.storage.local`) and the page's memory — and what only the storage meets: a
 * full area, a record of another shape, the two kinds of records. What only the copy of D59 has: revisions, a write
 * from an older revision kept as a copy, deleted scratches that wait for their providers, the part the sync engine uses,
 * the listeners. The names (`parseName`, `newName`) and the editor's languages.
 */
import { scratchStoreContract } from './contract';
import {
  SCRATCHES_KEY,
  SCRATCH_TEXT_PREFIX,
  TOMBSTONE_DAYS,
  areaScratches,
  memoryArea,
  memoryScratches,
  normalizeList,
  textHash,
} from './storage';
import {
  SCRATCH_MAX_CHARS,
  SCRATCH_NAME_MAX,
  compareNames,
  fileName,
  freeName,
  nameProblem,
  newName,
  parseName,
  scratchId,
} from './store';
import { LANGUAGES } from '@src/compare/languages';
import { describe, expect, it, vi } from 'vitest';
import type { ReplicaEntry, ScratchArea, ScratchLink } from './storage';
import type { ScratchResult } from './store';

const value = <T>(result: ScratchResult<T>): T => {
  if (!result.ok) throw new Error(`refused: ${JSON.stringify(result.refused)}`);
  return result.value;
};

const stored = (area: ScratchArea, options: { now?: () => number } = {}) =>
  areaScratches(area, { id: 'chrome-storage-local', keeps: true, ...options });

scratchStoreContract('the extension’s storage', () => {
  const area = memoryArea();
  return { store: stored(area), reopen: () => stored(area) };
});

scratchStoreContract('the page’s memory', () => ({ store: memoryScratches(), reopen: () => memoryScratches() }));

/** An area that refuses writes past a size, as Chrome does past its quota. */
const fullArea = (bytes: number): ScratchArea & { rows: Map<string, unknown> } => {
  const area = memoryArea();
  const set = area.set;
  return {
    ...area,
    set: ((items: Record<string, unknown>) => {
      const after = new Map(area.rows);
      for (const [k, v] of Object.entries(items)) after.set(k, v);
      const size = [...after].reduce((n, [k, v]) => n + k.length + JSON.stringify(v).length, 0);
      return size > bytes ? Promise.reject(new Error('QUOTA_BYTES quota exceeded')) : set(items);
    }) as ScratchArea['set'],
  };
};

describe('the extension’s storage', () => {
  it('keeps a list and one record per text; a write changes only its own text', async () => {
    const area = memoryArea();
    const store = stored(area, { now: () => 1000 });
    const a = await store.create('rust');
    const b = await store.create('rust');
    if (!a.ok || !b.ok) throw new Error('not created');
    await store.write(a.value.id, 'fn main() {}\n');
    expect([...area.rows.keys()].sort()).toEqual(
      [SCRATCHES_KEY, `${SCRATCH_TEXT_PREFIX}${a.value.id}`, `${SCRATCH_TEXT_PREFIX}${b.value.id}`].sort(),
    );
    expect(area.rows.get(`${SCRATCH_TEXT_PREFIX}${b.value.id}`)).toBe('');
    expect(area.rows.get(SCRATCHES_KEY)).toMatchObject({ version: 1, lastLanguage: 'rust' });
  });

  it('a full storage refuses plainly and keeps what was stored', async () => {
    const area = fullArea(2000);
    const store = stored(area);
    const a = await store.create('text');
    if (!a.ok) throw new Error('not created');
    await store.write(a.value.id, 'kept');
    expect(await store.write(a.value.id, 'x'.repeat(5000))).toEqual({ ok: false, refused: { kind: 'full' } });
    expect(await store.read(a.value.id)).toBe('kept');
  });

  it('another failure of the storage is said with its message', async () => {
    const area = memoryArea();
    const store = stored({ ...area, set: (() => Promise.reject(new Error('disk said no'))) as ScratchArea['set'] });
    expect(await store.create('text')).toEqual({ ok: false, refused: { kind: 'failed', message: 'disk said no' } });
  });

  it('a list it cannot read is an empty one; nothing is deleted for it', async () => {
    const area = memoryArea();
    area.rows.set(SCRATCHES_KEY, 'not a list');
    const store = stored(area);
    expect((await store.list()).scratches).toEqual([]);
    expect(area.rows.get(SCRATCHES_KEY)).toBe('not a list');
  });

  it('a record of another shape: broken entries left out, repeated ids once, an unknown language as plain text', () => {
    const good = { id: 's_a', name: 'a', language: 'cobol', createdMs: 1, updatedMs: 2, chars: 0 };
    expect(
      normalizeList({ lastLanguage: 42, items: [good, { ...good }, { id: 's_b' }, null, 'x', { ...good, id: '' }] }),
    ).toEqual({
      version: 1,
      lastLanguage: 'text',
      items: [{ ...good, language: 'text', rev: 1, links: {} }],
      deleted: [],
    });
  });

  it('a listed scratch whose text record is gone reads as empty', async () => {
    const area = memoryArea();
    const store = stored(area);
    const a = await store.create('text');
    if (!a.ok) throw new Error('not created');
    area.rows.delete(`${SCRATCH_TEXT_PREFIX}${a.value.id}`);
    expect(await store.read(a.value.id)).toBe('');
  });
});

const link = (remoteId: string, rev = 1): ScratchLink => ({
  remoteId,
  version: 'v1',
  rev,
  name: 'scratch',
  language: 'text',
  hash: textHash(''),
});

describe('the copy (D59)', () => {
  it('a revision moves with every change of the text, name or language; not with nothing changed', async () => {
    const store = stored(memoryArea());
    const a = value(await store.create('text'));
    expect(a.rev).toBe(1);
    expect(value(await store.write(a.id, 'x')).rev).toBe(2);
    expect(value(await store.rename(a.id, 'probe')).rev).toBe(3);
    expect(value(await store.setLanguage(a.id, 'python')).rev).toBe(4);
    expect(value(await store.setLanguage(a.id, 'python')).rev).toBe(4);
    expect((await store.list()).scratches[0]?.rev).toBe(4);
  });

  it('a write from an older revision keeps the version it found as a copy with a new name; nothing is lost', async () => {
    const store = stored(memoryArea());
    const a = value(await store.create('python', { name: 'probe', text: 'mine' }));
    // Another tab (or the engine) writes meanwhile.
    value(await store.write(a.id, 'theirs'));
    const written = value(await store.write(a.id, 'mine, edited', a.rev));
    expect(written.copied).toMatchObject({ name: 'probe_1', language: 'python' });
    expect(await store.read(a.id)).toBe('mine, edited');
    expect(await store.read(written.copied!.id)).toBe('theirs');
    // From the revision it got back: no copy.
    expect(value(await store.write(a.id, 'again', written.rev)).copied).toBeUndefined();
    // The same text as the other version: nothing to keep.
    value(await store.write(a.id, 'same'));
    expect(value(await store.write(a.id, 'same', written.rev)).copied).toBeUndefined();
    expect((await store.list()).scratches).toHaveLength(2);
  });

  it('a deleted scratch that was at a provider waits there to be deleted; one that was nowhere goes', async () => {
    const area = memoryArea();
    const store = stored(area);
    const a = value(await store.create('text'));
    const b = value(await store.create('text'));
    await store.sync.link(a.id, 'disk', link('s_ondiskondi'));
    await store.remove(a.id);
    await store.remove(b.id);
    const { items, deleted } = await store.sync.state();
    expect(items).toEqual([]);
    expect(deleted).toEqual([expect.objectContaining({ id: a.id, links: { disk: link('s_ondiskondi') } })]);
    await store.sync.unlinkDeleted(a.id, 'disk');
    expect((await store.sync.state()).deleted).toEqual([]);
  });

  it(`a deleted scratch waits for its providers at most ${TOMBSTONE_DAYS} days`, async () => {
    let clock = 0;
    const area = memoryArea();
    const store = stored(area, { now: () => clock });
    const a = value(await store.create('text'));
    await store.sync.link(a.id, 'disk', link('s_ondiskondi'));
    await store.remove(a.id);
    clock = TOMBSTONE_DAYS * 24 * 60 * 60 * 1000;
    await store.create('text');
    expect((await store.sync.state()).deleted).toEqual([]);
  });

  it('the engine’s part: a provider’s scratch made here under its id when free, linked; its change taken only from the revision read', async () => {
    const store = stored(memoryArea());
    const made = await store.sync.adopt(
      { name: 'from disk', language: 'rust', text: 'fn main() {}\n' },
      'disk',
      { remoteId: 's_diskdiskdi', version: 'v1', name: 'from disk', language: 'rust', hash: 'h' },
      's_diskdiskdi',
    );
    const e = value(made);
    expect([e.id, e.name, e.language, e.rev]).toEqual(['s_diskdiskdi', 'from disk', 'rust', 1]);
    expect(e.links.disk).toMatchObject({ remoteId: 's_diskdiskdi', rev: 1 });
    // Taken: from the revision read only.
    expect(await store.sync.take(e.id, 7, { text: 'x' }, 'disk', { ...e.links.disk!, version: 'v2' })).toEqual({
      ok: false,
      moved: true,
    });
    const taken = value(
      (await store.sync.take(e.id, 1, { text: 'fn main() { 1 }\n' }, 'disk', {
        ...e.links.disk!,
        version: 'v2',
      })) as ScratchResult<ReplicaEntry>,
    );
    expect([taken.rev, taken.links.disk?.rev, taken.links.disk?.version]).toEqual([2, 2, 'v2']);
    expect(await store.read(e.id)).toBe('fn main() { 1 }\n');
    // The same id again: one of its own.
    const again = value(
      await store.sync.adopt({ name: 'x', language: 'text', text: '' }, 'sync', link('s_diskdiskdi'), 's_diskdiskdi'),
    );
    expect(again.id).not.toBe('s_diskdiskdi');
    // A provider's scratch longer than the copy keeps is refused.
    expect(
      await store.sync.adopt(
        { name: 'big', language: 'text', text: 'x'.repeat(SCRATCH_MAX_CHARS + 1) },
        'disk',
        link('s_bigbigbigb'),
      ),
    ).toMatchObject({ ok: false, refused: { kind: 'too-large' } });
  });

  it('the engine’s part: a link of a scratch deleted meanwhile goes to its tombstone; forget only from the revision read', async () => {
    const store = stored(memoryArea());
    const a = value(await store.create('text'));
    await store.remove(a.id);
    await store.sync.link(a.id, 'disk', link('s_pushedpush'));
    expect((await store.sync.state()).deleted).toEqual([
      expect.objectContaining({ id: a.id, links: { disk: link('s_pushedpush') } }),
    ]);
    const b = value(await store.create('text'));
    await store.sync.link(b.id, 'disk', link('s_bbbbbbbbbb', 1));
    await store.sync.link(b.id, 'sync', link(b.id, 1));
    expect(await store.sync.forget(b.id, 2, 'disk')).toBe(false);
    expect(await store.sync.forget(b.id, 1, 'disk')).toBe(true);
    const { items, deleted } = await store.sync.state();
    expect(items).toEqual([]);
    // Still at Chrome sync: deleted there next.
    expect(deleted.find(t => t.id === b.id)?.links).toEqual({ sync: link(b.id, 1) });
  });

  it('a version of another scratch kept as a copy: a free name in its language, not linked anywhere', async () => {
    const store = stored(memoryArea());
    await store.create('python', { name: 'probe', text: '' });
    const copy = value(await store.sync.fork({ name: 'probe', language: 'python', text: 'theirs' }));
    expect([copy.name, copy.links]).toEqual(['probe_1', {}]);
  });

  it('tells its listeners of each change, and of another tab’s (the change event of area `local`)', async () => {
    const area = memoryArea();
    const listeners = new Set<(changes: Record<string, chrome.storage.StorageChange>, name: string) => void>();
    const events = { addListener: (l: never) => listeners.add(l), removeListener: (l: never) => listeners.delete(l) };
    const store = areaScratches(area, { id: 'test', keeps: true, events: events as never });
    const told = vi.fn();
    const undo = store.subscribe!(told);
    const a = value(await store.create('text'));
    await store.write(a.id, 'x');
    expect(told).toHaveBeenCalledTimes(2);
    for (const l of listeners) l({ [SCRATCHES_KEY]: {} }, 'local');
    for (const l of listeners) l({ [SCRATCHES_KEY]: {} }, 'sync');
    expect(told).toHaveBeenCalledTimes(3);
    undo();
    await store.write(a.id, 'y');
    expect(told).toHaveBeenCalledTimes(3);
    expect(listeners.size).toBe(0);
  });

  it('the tabs take turns: each change runs inside the lock it is given', async () => {
    const turns: string[] = [];
    const store = areaScratches(memoryArea(), {
      id: 'test',
      keeps: true,
      lock: async run => {
        turns.push('in');
        const result = await run();
        turns.push('out');
        return result;
      },
    });
    await store.create('text');
    expect(turns).toEqual(['in', 'out']);
  });

  it('a list of the scratches kept before D59 (no revisions, no links) reads as scratches nowhere yet', async () => {
    const area = memoryArea();
    area.rows.set(SCRATCHES_KEY, {
      version: 1,
      lastLanguage: 'go',
      items: [{ id: 's_oldoldoldo', name: 'old', language: 'go', createdMs: 1, updatedMs: 2, chars: 3 }],
    });
    area.rows.set(`${SCRATCH_TEXT_PREFIX}s_oldoldoldo`, 'abc');
    const store = stored(area);
    expect((await store.sync.state()).items).toEqual([
      expect.objectContaining({ id: 's_oldoldoldo', rev: 1, links: {} }),
    ]);
    expect(await store.read('s_oldoldoldo')).toBe('abc');
  });
});

describe('names', () => {
  it('the file name is the name and the language’s first extension', () => {
    expect(fileName({ name: 'scratch', language: 'cpp' })).toBe('scratch.cpp');
    expect(fileName({ name: 'scratch', language: 'text' })).toBe('scratch.txt');
    expect(fileName({ name: 'a', language: 'tsx' })).toBe('a.tsx');
  });

  it('a new name is the first free one in its language', () => {
    expect(newName([], 'python')).toBe('scratch');
    expect(newName([{ name: 'scratch', language: 'rust' }], 'python')).toBe('scratch');
    expect(
      newName(
        [
          { name: 'scratch', language: 'python' },
          { name: 'scratch_2', language: 'python' },
        ],
        'python',
      ),
    ).toBe('scratch_1');
  });

  it('a typed name: unsafe characters, spaces and dots at the ends, the length, an extension of a known language', () => {
    expect(parseName('  my notes ', 'text')).toEqual({ name: 'my notes', language: 'text' });
    expect(parseName('query.SQL', 'text')).toEqual({ name: 'query', language: 'sql' });
    expect(parseName('archive.tar', 'go')).toEqual({ name: 'archive.tar', language: 'go' });
    expect(parseName('..hidden..', 'go')).toEqual({ name: 'hidden', language: 'go' });
    expect(parseName('a\u0007b|c', 'go')).toEqual({ name: 'a_b_c', language: 'go' });
    expect(parseName('.py', 'go')).toEqual({ name: 'py', language: 'go' });
    expect(parseName('  ', 'go')).toBeNull();
    expect(parseName('x'.repeat(300), 'go')?.name).toHaveLength(SCRATCH_NAME_MAX);
  });

  it('every name made is one the companion keeps (D58): invisible and direction-changing characters go, no cut pair', () => {
    expect(parseName('a\u202Eexe.txt', 'go')).toEqual({ name: 'aexe', language: 'text' });
    expect(parseName('zero\u200Bwidth\uFEFF', 'go')).toEqual({ name: 'zerowidth', language: 'go' });
    expect(parseName('line\u2028two\u0085', 'go')).toEqual({ name: 'line_two_', language: 'go' });
    expect(parseName(`${'y'.repeat(99)}. z`, 'go')).toEqual({ name: 'y'.repeat(99), language: 'go' });
    const emoji = parseName('😀'.repeat(150), 'go')!.name;
    expect([...emoji]).toHaveLength(SCRATCH_NAME_MAX);
    expect(nameProblem(emoji)).toBeNull();
    expect(newName([{ name: 'x'.repeat(SCRATCH_NAME_MAX), language: 'go' }], 'go')).toBe('scratch');
    // Cut for the suffix: no dot left at the cut.
    expect(freeName([{ name: `${'y'.repeat(97)}.ab`, language: 'go' }], `${'y'.repeat(97)}.ab`, 'go')).toBe(
      `${'y'.repeat(97)}_1`,
    );
    expect(nameProblem('')).toBe('empty');
    expect(nameProblem('x'.repeat(101))).toBe('long');
    expect(nameProblem('a:b')).toBe('character');
    expect(nameProblem('a\u200Db')).toBe('character');
    expect(nameProblem('a.')).toBe('ends');
    expect(nameProblem(' a')).toBe('ends');
    expect(nameProblem('notes 2.0')).toBeNull();
  });

  it('sorted as a file tree: numbers by their value', () => {
    const sorted = ['scratch_10.txt', 'scratch_2.txt', 'notes.md'].sort(compareNames);
    expect(sorted).toEqual(['notes.md', 'scratch_2.txt', 'scratch_10.txt']);
  });

  it('ids: s_ and ten base32 characters', () => {
    expect(scratchId()).toMatch(/^s_[a-z2-7]{10}$/);
    expect(scratchId(b => b.fill(255))).toBe('s_7777777777');
  });

  it('every language of the editor can be chosen, kept and given its extension (no list of its own)', async () => {
    const store = memoryScratches();
    const made = await store.create(LANGUAGES[0]!.id);
    if (!made.ok) throw new Error('not created');
    for (const language of LANGUAGES) {
      const changed = await store.setLanguage(made.value.id, language.id);
      expect(changed.ok && fileName(changed.value)).toBe(`scratch.${language.extensions[0]}`);
    }
  });
});
