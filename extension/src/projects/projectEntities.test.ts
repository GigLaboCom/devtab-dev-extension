/**
 * Seam `ProjectEntities` (./projectEntities.ts): one suite for the extension's storage and the page's memory
 * (./projectEntitiesContract.ts), and what only the stored record has — its reading, its refusals, the fields of
 * project-parts written back as they were.
 */
import {
  PROJECT_ENTITIES_KEY,
  memoryProjectEntities,
  mergeProjectEntities,
  nextProjectName,
  projectEntitiesOf,
  projectEntityKeeps,
  projectForFolderIn,
  reconcileProjectEntities,
  resolvedIn,
  storedProjectEntities,
} from './projectEntities';
import { projectEntitiesContract } from './projectEntitiesContract';
import { fakeStorage } from '../test/fakes';
import { describe, expect, it } from 'vitest';
import type { ProjectEntitiesDeps, ProjectEntity } from './projectEntities';

/** One turn at a time for every page over the same storage: the Web Lock, as the pages share it. */
const sharedLock = () => {
  let queue: Promise<unknown> = Promise.resolve();
  return <T>(work: () => Promise<T>): Promise<T> => {
    const next = queue.then(work, work);
    queue = next.catch(() => undefined);
    return next;
  };
};

const stored = (start?: readonly ProjectEntity[]) => {
  const storage = fakeStorage();
  if (start) storage.rows.set(PROJECT_ENTITIES_KEY, { version: 1, projects: start, detached: [], aliases: {} });
  const serially = sharedLock();
  const page = (more: Partial<ProjectEntitiesDeps> = {}) =>
    storedProjectEntities(() => ({ area: storage.area, onChanged: storage.onChanged, serially, ...more }));
  return { storage, page };
};

projectEntitiesContract('chrome.storage.local', start => {
  const { page } = stored(start);
  return { entities: page(), other: () => page() };
});

projectEntitiesContract('the page’s memory', start => {
  const entities = memoryProjectEntities(start);
  return { entities, other: () => entities };
});

describe('the stored registry', () => {
  it('an unreadable record and a failed write (the quota among them) answer with their reason; there is no count limit; nothing rejects', async () => {
    const { storage, page } = stored();
    const phrases: string[] = [];
    // Many projects: none is refused for their number.
    const many = page();
    for (let i = 0; i < 520; i++) expect((await many.create(`P${i}`)).ok).toBe(true);
    expect((await many.list())?.length).toBe(520);

    const full = page({
      area: {
        get: storage.area.get,
        set: () => Promise.reject(new Error('Resource::kQuotaBytes quota exceeded: QUOTA_BYTES')),
      },
      warn: phrase => phrases.push(phrase),
    });
    expect(await full.create('One more')).toEqual({ ok: false, why: 'storage' });
    expect(phrases).toEqual(['save the projects']);

    const broken = storedProjectEntities(() => ({
      area: { get: () => Promise.reject(new Error('gone')), set: () => Promise.resolve() },
    }));
    expect(await broken.list()).toBeNull();
    expect(await broken.create('x')).toEqual({ ok: false, why: 'storage' });
    expect(await broken.reconcile([], () => Promise.resolve(false))).toEqual({ removed: [], lostFolders: [] });

    storage.rows.set(PROJECT_ENTITIES_KEY, 'nonsense');
    const unreadable = page({ warn: phrase => phrases.push(phrase) });
    expect(await unreadable.list()).toBeNull();
    expect(await unreadable.create('x')).toEqual({ ok: false, why: 'unreadable' });
    expect(phrases).toContain('read the projects');

    // No storage at all: no list, and every change refused.
    const none = storedProjectEntities(() => null);
    expect(await none.list()).toBeNull();
    expect(await none.create('x')).toEqual({ ok: false, why: 'storage' });
  });

  it('a record of another version is read as unreadable and never written over', async () => {
    const { storage, page } = stored();
    const newer = { version: 2, projects: [{ id: 'e_k3m9qa2x7d', name: 'Docs', folders: [] }], more: true };
    storage.rows.set(PROJECT_ENTITIES_KEY, newer);
    const entities = page();
    expect(projectEntitiesOf(newer)).toBeNull();
    expect(await entities.list()).toBeNull();
    await entities.seed([{ id: 'p_abcdefgh23', name: 'repo' }]);
    expect(await entities.create('x')).toEqual({ ok: false, why: 'unreadable' });
    expect(await entities.reconcile([{ id: 'p_abcdefgh23', name: 'repo' }], () => Promise.resolve(false))).toEqual({
      removed: [],
      lostFolders: [],
    });
    expect(storage.rows.get(PROJECT_ENTITIES_KEY)).toBe(newer);
  });

  it('detached and aliases are written back as read; a folder list keeps its order, drops bad and repeated ids; one folder in two projects is read as such', async () => {
    const { storage, page } = stored();
    storage.rows.set(PROJECT_ENTITIES_KEY, {
      version: 1,
      projects: [
        {
          id: 'e_k3m9qa2x7d',
          name: 'Docs',
          named: true,
          made: 'page',
          created: 5,
          folders: [{ id: 'p_bbbbbbbbb2' }, { id: '../x' }, { id: 'p_abcdefgh23' }, { id: 'p_bbbbbbbbb2' }, 'p_x'],
          later: { kept: 'as it was' },
        },
        {
          id: 'p_abcdefgh23',
          name: 'repo',
          named: false,
          made: 'companion',
          created: 1,
          folders: [{ id: 'p_abcdefgh23' }],
        },
        // Dropped: a repeated id, a bad id, no name.
        { id: 'p_abcdefgh23', name: 'again', folders: [] },
        { id: 'x_bad', name: 'bad', folders: [] },
        { id: 'p_noname0001', name: ' \u0000 ', folders: [] },
      ],
      detached: ['p_ccccccccc3', 'bad'],
      aliases: { p_merged0001: 'e_k3m9qa2x7d', bad: 'x' },
    });
    const entities = page();
    const list = await entities.list();
    expect(list?.map(p => [p.id, p.folders.map(f => f.id)])).toEqual([
      ['e_k3m9qa2x7d', ['p_bbbbbbbbb2', 'p_abcdefgh23']],
      ['p_abcdefgh23', ['p_abcdefgh23']],
    ]);
    expect(entities.projectsOfFolder('p_abcdefgh23').map(p => p.id)).toEqual(['e_k3m9qa2x7d', 'p_abcdefgh23']);
    // A change writes back what this version does not change: project-parts' fields, a row's fields it does not know.
    await entities.rename('p_abcdefgh23', 'repo (mine)');
    const written = storage.rows.get(PROJECT_ENTITIES_KEY) as Record<string, unknown>;
    expect(written.detached).toEqual(['p_ccccccccc3']);
    expect(written.aliases).toEqual({ p_merged0001: 'e_k3m9qa2x7d' });
    expect((written.projects as Record<string, unknown>[])[0]).toMatchObject({
      id: 'e_k3m9qa2x7d',
      folders: [{ id: 'p_bbbbbbbbb2' }, { id: 'p_abcdefgh23' }],
      later: { kept: 'as it was' },
    });
  });

  it('a listed folder whose id is another project’s second name becomes a project of a new id; a detached one is left alone', async () => {
    const { storage, page } = stored();
    const phrases: string[] = [];
    storage.rows.set(PROJECT_ENTITIES_KEY, {
      version: 1,
      projects: [{ id: 'e_k3m9qa2x7d', name: 'Docs', named: true, made: 'page', created: 1, folders: [] }],
      detached: ['p_ccccccccc3'],
      aliases: { p_merged0001: 'e_k3m9qa2x7d' },
    });
    const entities = page({ warn: phrase => phrases.push(phrase) });
    await entities.reconcile(
      [
        { id: 'p_merged0001', name: 'merged' },
        { id: 'p_ccccccccc3', name: 'detached' },
      ],
      () => Promise.resolve(false),
    );
    const list = await entities.list();
    expect(list).toHaveLength(2);
    expect(list![1]!.id).toMatch(/^e_[a-z2-7]{10}$/);
    expect(list![1]).toMatchObject({ name: 'merged', folders: [{ id: 'p_merged0001' }] });
    expect(phrases).toEqual(['a folder id taken']);
  });
});

describe('the rules', () => {
  it('a taken default name gets the next number, compared without case', () => {
    expect(nextProjectName([])).toBe('New project');
    expect(nextProjectName(['new PROJECT'])).toBe('New project 2');
    expect(nextProjectName(['New project', 'New project 2', 'New project 3', 'New project 4', 'New project 5'])).toBe(
      'New project 6',
    );
  });

  it('what is a project’s own: made here, named by the person, links, or what a later part adds; never its mark', () => {
    const base: ProjectEntity = {
      id: 'p_abcdefgh23',
      name: 'repo',
      named: false,
      made: 'companion',
      created: 1,
      folders: [],
    };
    expect(projectEntityKeeps(base, 0)).toBe(false);
    expect(projectEntityKeeps(base, 1)).toBe(true);
    expect(projectEntityKeeps({ ...base, named: true }, 0)).toBe(true);
    expect(projectEntityKeeps({ ...base, made: 'page' }, 0)).toBe(true);
    expect(projectEntityKeeps(base, 0, true)).toBe(true);
  });

  it('without a stand-in a folder of a demo id is a companion’s like any: unlisted, it leaves; a project with links stays without it (demo-projects §4.10)', () => {
    const example = (id: string): ProjectEntity => ({
      id,
      name: id,
      named: false,
      made: 'companion',
      created: 1,
      folders: [{ id }],
    });
    const record = {
      version: 1 as const,
      projects: [example('p_demo0ledgr'), example('p_demo0tides'), example('p_abcdefgh23')],
      detached: [],
      aliases: {},
    };
    const done = reconcileProjectEntities(
      record,
      [{ id: 'p_abcdefgh23', name: 'repo' }],
      entity => entity.id === 'p_demo0tides',
      { now: 2, newId: () => 'e_k3m9qa2x7d' },
    );
    expect(done.removed).toEqual(['p_demo0ledgr']);
    expect(done.lostFolders.map(l => l.folder)).toEqual(['p_demo0ledgr', 'p_demo0tides']);
    expect(done.record.projects.map(p => [p.id, p.folders.length])).toEqual([
      ['p_demo0tides', 0],
      ['p_abcdefgh23', 1],
    ]);
  });
});

describe('a project’s parts (project-parts)', () => {
  const entity = (id: string, folders: readonly string[], name = id): ProjectEntity => ({
    id,
    name,
    named: false,
    made: 'companion',
    created: 1,
    folders: folders.map(f => ({ id: f })),
  });
  const A = 'p_abcdefgh23';
  const B = 'p_hostile001';
  const C = 'p_charlie001';
  const url = (n: number) => ({ url: `https://s${n}.example.com/` });

  // §12.1, 5
  it('merge plans the union of folders (A first, no repeats), links (A first, no repeats, the storage limit and the count left out), the mark; nothing refuses', () => {
    const plan = mergeProjectEntities(entity('e_aaaaaaaaaa', [A, B]), entity('e_bbbbbbbbbb', [C, A]), {
      links: { into: [url(1), url(2)], from: [url(2), url(3), url(4), url(5)], max: 4 },
      marks: { into: false, from: true },
    });
    expect(plan.folders).toEqual({ kept: [A, B], added: [C], all: [A, B, C] });
    expect(plan.links).toEqual({ moving: 2, here: 1, left: 1 });
    expect(plan.mark).toBe('from');
    expect(mergeProjectEntities(entity('e_a', []), entity('e_b', [])).folders.all).toEqual([]);
    expect(mergeProjectEntities(entity('e_a', [A]), entity('e_b', [A]), { marks: { into: true, from: true } })).toEqual(
      {
        folders: { kept: [A], added: [], all: [A] },
        links: { moving: 0, here: 0, left: 0 },
        mark: 'into',
      },
    );
  });

  // §12.1, 9
  it('projectForFolder: the project shown here, else the latest recent one with the folder, else the project of its id, else the first by name', () => {
    const list = [entity('e_zzzzzzzzzz', [A], 'Zed'), entity(A, [A], 'repo'), entity('e_aaaaaaaaaa', [A], 'Alpha')];
    expect(projectForFolderIn(list, A, { here: 'e_zzzzzzzzzz', recent: ['e_aaaaaaaaaa'] })?.id).toBe('e_zzzzzzzzzz');
    expect(projectForFolderIn(list, A, { here: 'e_other00000', recent: ['p_x', 'e_aaaaaaaaaa', A] })?.id).toBe(
      'e_aaaaaaaaaa',
    );
    expect(projectForFolderIn(list, A)?.id).toBe(A);
    expect(
      projectForFolderIn(
        list.filter(p => p.id !== A),
        A,
      )?.id,
    ).toBe('e_aaaaaaaaaa');
    expect(projectForFolderIn(list, B)).toBeNull();
  });

  it('the record reads second names that lead to a project, a chain made one step; none is a project’s id; a held folder is not detached', () => {
    const read = projectEntitiesOf({
      version: 1,
      projects: [entity('e_aaaaaaaaaa', [A]), entity(B, [B])],
      detached: [A, C, C],
      aliases: {
        e_bbbbbbbbbb: 'e_cccccccccc',
        e_cccccccccc: 'e_aaaaaaaaaa',
        e_dddddddddd: 'e_nowhere000',
        [B]: 'e_aaaaaaaaaa',
        e_round00000: 'e_round00001',
        e_round00001: 'e_round00000',
      },
    });
    expect(read?.aliases).toEqual({ e_bbbbbbbbbb: 'e_aaaaaaaaaa', e_cccccccccc: 'e_aaaaaaaaaa' });
    expect(read?.detached).toEqual([C]);
    expect(resolvedIn(read!, 'e_bbbbbbbbbb')).toBe('e_aaaaaaaaaa');
    expect(resolvedIn(read!, 'toString')).toBeNull();
  });

  it('a detached folder the list no longer names leaves detached; one it names stays, and no project is made of it', () => {
    const record = { version: 1 as const, projects: [entity(A, [A])], detached: [B, C], aliases: {} };
    const done = reconcileProjectEntities(
      record,
      [
        { id: A, name: 'repo' },
        { id: B, name: 'hostile' },
      ],
      () => false,
      { now: 1, newId: () => 'e_newnewnew0' },
    );
    expect(done.record.detached).toEqual([B]);
    expect(done.record.projects.map(p => p.id)).toEqual([A]);
  });
});
