/** The stored links (./storage.ts `storedProjectLinks`): the record, what is not written over, turns, refusals. */
import { chromeProjectLinks, storedProjectLinks } from './storage';
import { PROJECT_LINKS_PREFIX } from './store';
import { fakeStorage } from '../../test/fakes';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProjectLinksDeps } from './storage';

const P = 'p_abcdefgh23';
const KEY = `${PROJECT_LINKS_PREFIX}${P}`;
const link = (id: string, url: string, name = 'n') => ({ id, name, url });

/** One turn of a project's changes, shared by the pages over one place — as a Web Lock is. */
const sharedTurns = (): NonNullable<ProjectLinksDeps['serially']> => {
  let queue: Promise<unknown> = Promise.resolve();
  return <T>(_project: string, work: () => Promise<T>): Promise<T> => {
    const next = queue.then(work, work);
    queue = next.catch(() => undefined);
    return next;
  };
};

describe('the stored links', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('kept under projects.links.<id> with version 1 and nothing but id, name and url; an emptied list leaves no key', async () => {
    const storage = fakeStorage();
    const store = storedProjectLinks(() => ({ area: storage.area, onChanged: storage.onChanged, own: null }));
    const { added } = await store.add(P, [
      { url: 'tracker.example.com/browse/API-142', name: 'Tracker: API-142', extra: 'not kept' } as never,
    ]);
    expect(storage.rows.get(KEY)).toEqual({
      version: 1,
      links: [{ id: added[0]!.id, name: 'Tracker: API-142', url: 'https://tracker.example.com/browse/API-142' }],
    });
    expect(Object.keys((storage.rows.get(KEY) as { links: object[] }).links[0]!).sort()).toEqual(['id', 'name', 'url']);
    expect([...storage.rows.keys()]).toEqual([KEY]);
    await store.remove(P, added[0]!.id);
    expect(storage.rows.has(KEY)).toBe(false);
  });

  it('a record of another version is read as empty and never written over', async () => {
    const storage = fakeStorage();
    const newer = { version: 2, links: [{ id: 'l_aaaaaaaaaa', label: 'kept by a newer build' }] };
    await storage.area.set({ [KEY]: newer });
    const store = storedProjectLinks(() => ({ area: storage.area, onChanged: storage.onChanged, own: null }));
    expect(await store.list(P)).toEqual([]);
    expect(await store.add(P, [{ url: 'https://a.example.com/' }])).toEqual({
      added: [],
      refused: [{ index: 0, reason: 'failed' }],
    });
    expect(await store.change(P, 'l_aaaaaaaaaa', { name: 'x' })).toEqual({ ok: false, reason: 'failed' });
    expect(await store.remove(P, 'l_aaaaaaaaaa')).toBeNull();
    expect(await store.restore(P, link('l_bbbbbbbbbb', 'https://b.example.com/'), 0)).toBe(false);
    await store.move(P, 'l_aaaaaaaaaa', 1);
    expect(storage.rows.get(KEY)).toEqual(newer);
    // Not an object at all: the same.
    await storage.area.set({ [KEY]: 'what' });
    expect(await store.list(P)).toEqual([]);
    expect((await store.add(P, [{ url: 'https://a.example.com/' }])).refused[0]!.reason).toBe('failed');
    expect(storage.rows.get(KEY)).toBe('what');
  });

  it('a broken link in the record is dropped on reading, the others kept', async () => {
    const storage = fakeStorage();
    await storage.area.set({
      [KEY]: {
        version: 1,
        links: [
          link('l_aaaaaaaaaa', 'https://a.example.com/', 'A'),
          link('l_bbbbbbbbbb', 'javascript:alert(1)'),
          link('not-an-id', 'https://c.example.com/'),
          { id: 'l_dddddddddd', name: 7, url: 'https://d.example.com/' },
          link('l_eeeeeeeeee', 'https://user:pw@e.example.com/'),
          link('l_aaaaaaaaaa', 'https://f.example.com/'),
          link('l_gggggggggg', 'https://a.example.com'),
          link('l_hhhhhhhhhh', 'HTTPS://H.example.com/x', ' \u0007 '),
          null,
        ],
      },
    });
    const store = storedProjectLinks(() => ({ area: storage.area, own: null }));
    expect(await store.list(P)).toEqual([
      link('l_aaaaaaaaaa', 'https://a.example.com/', 'A'),
      link('l_hhhhhhhhhh', 'https://h.example.com/x', 'h.example.com/x'),
    ]);
  });

  it('two pages adding at once lose nothing: the changes of a project take turns', async () => {
    const storage = fakeStorage();
    const turns = sharedTurns();
    const page = () => storedProjectLinks(() => ({ area: storage.area, serially: turns, own: null }));
    const [a, b] = [page(), page()];
    await Promise.all([
      a.add(P, [{ url: 'https://a.example.com/' }]),
      b.add(P, [{ url: 'https://b.example.com/' }]),
      a.add(P, [{ url: 'https://c.example.com/' }]),
    ]);
    expect((await a.list(P)).map(l => l.url).sort()).toEqual([
      'https://a.example.com/',
      'https://b.example.com/',
      'https://c.example.com/',
    ]);
    // Without a shared turn the second page writes over the first: what the turn is for.
    const loose = fakeStorage();
    const alone = () => storedProjectLinks(() => ({ area: loose.area, own: null }));
    const [c, d] = [alone(), alone()];
    await Promise.all([c.add(P, [{ url: 'https://a.example.com/' }]), d.add(P, [{ url: 'https://b.example.com/' }])]);
    expect(await c.list(P)).toHaveLength(1);
  });

  it('a full storage says storage, another failure says failed; nothing rejects', async () => {
    const storage = fakeStorage();
    let failure: unknown = new Error('Resource::kQuotaBytes quota exceeded: QUOTA_BYTES');
    const area = {
      ...storage.area,
      set: () => Promise.reject(failure),
    } as typeof storage.area;
    const store = storedProjectLinks(() => ({ area, own: null }));
    expect(await store.add(P, [{ url: 'https://a.example.com/' }])).toEqual({
      added: [],
      refused: [{ index: 0, reason: 'storage' }],
    });
    failure = new Error('IO error: something else');
    expect((await store.add(P, [{ url: 'https://a.example.com/' }])).refused[0]!.reason).toBe('failed');
    failure = 'QUOTA_BYTES';
    expect((await store.add(P, [{ url: 'https://a.example.com/' }])).refused[0]!.reason).toBe('storage');
    const unreadable = storedProjectLinks(() => ({
      area: { ...storage.area, get: () => Promise.reject(new Error('no')) } as typeof storage.area,
      own: null,
    }));
    expect(await unreadable.list(P)).toEqual([]);
    expect((await unreadable.add(P, [{ url: 'https://a.example.com/' }])).refused[0]!.reason).toBe('failed');
    expect(await unreadable.remove(P, 'l_aaaaaaaaaa')).toBeNull();
    expect(await unreadable.restore(P, link('l_aaaaaaaaaa', 'https://a.example.com/'), 0)).toBe(false);
    await expect(unreadable.move(P, 'l_aaaaaaaaaa', 0)).resolves.toBeUndefined();
    expect(await unreadable.change(P, 'l_aaaaaaaaaa', { name: 'x' })).toEqual({ ok: false, reason: 'failed' });
    expect(storage.rows.size).toBe(0);
  });

  it('a project id of another shape builds no key', async () => {
    const storage = fakeStorage();
    const get = vi.fn(storage.area.get);
    const set = vi.fn(storage.area.set);
    const store = storedProjectLinks(() => ({
      area: { ...storage.area, get, set } as unknown as typeof storage.area,
      own: null,
    }));
    for (const project of ['../p_x', 'p_X', '', 'p_abc/def', `p_${'a'.repeat(33)}`]) {
      expect(await store.list(project)).toEqual([]);
      expect((await store.add(project, [{ url: 'https://a.example.com/' }])).refused[0]!.reason).toBe('failed');
      expect(store.watch(project, () => undefined)).toBeTypeOf('function');
    }
    expect(get).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });

  it('without chrome’s storage the list is empty and every change is refused; nothing throws', async () => {
    const none = storedProjectLinks(() => null);
    vi.stubGlobal('chrome', undefined);
    for (const store of [none, chromeProjectLinks()]) {
      expect(store.keeps).toBe(true);
      expect(await store.list(P)).toEqual([]);
      expect(await store.add(P, [{ url: 'https://a.example.com/' }])).toEqual({
        added: [],
        refused: [{ index: 0, reason: 'failed' }],
      });
      expect(await store.change(P, 'l_aaaaaaaaaa', { url: 'https://a.example.com/' })).toEqual({
        ok: false,
        reason: 'failed',
      });
      expect(await store.remove(P, 'l_aaaaaaaaaa')).toBeNull();
      expect(await store.restore(P, link('l_aaaaaaaaaa', 'https://a.example.com/'), 0)).toBe(false);
      await expect(store.move(P, 'l_aaaaaaaaaa', 0)).resolves.toBeUndefined();
      const undo = store.watch(P, () => undefined);
      expect(() => undo()).not.toThrow();
    }
  });
});
