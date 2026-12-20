/** The recent projects (./recentProjects.ts): newest first, at most 20, bad records read as none, a removal forgotten. */
import { memoryProjectEntities } from './projectEntities';
import {
  forgetFolders,
  forgetProjects,
  forgetViewKeys,
  projectEntitySnapshot,
  restoreProjectEntitySnapshot,
  sweepProjectEntities,
} from './projectRecords';
import { MAX_RECENT_PROJECTS, RECENT_PROJECTS_KEY, recentOf, storedRecentProjects, visited } from './recentProjects';
import { fakeStorage } from '../test/fakes';
import { describe, expect, it } from 'vitest';
import type { ProjectEntity } from './projectEntities';

describe('recent projects', () => {
  it('a visit moves the project first; the list keeps 20', () => {
    let list = visited([], { id: 'p_a', name: 'a' });
    list = visited(list, { id: 'p_b', name: 'b' });
    list = visited(list, { id: 'p_a', name: 'a2' });
    expect(list).toEqual([
      { id: 'p_a', name: 'a2' },
      { id: 'p_b', name: 'b' },
    ]);
    for (let i = 0; i < 30; i++) list = visited(list, { id: `p_${i}`, name: `${i}` });
    expect(list).toHaveLength(MAX_RECENT_PROJECTS);
    expect(list[0]!.id).toBe('p_29');
  });

  it('a bad record reads as none; a bad id is skipped', () => {
    expect(recentOf(undefined)).toEqual([]);
    expect(recentOf({ version: 2, projects: [] })).toEqual([]);
    expect(
      recentOf({
        version: 1,
        projects: [
          { id: '../x', name: 'x' },
          { id: 'p_ok', name: 'ok' },
        ],
      }),
    ).toEqual([{ id: 'p_ok', name: 'ok' }]);
  });

  it('stored: visits in a row are kept in order and watched', async () => {
    const storage = fakeStorage();
    const recent = storedRecentProjects(() => ({ area: storage.area, onChanged: storage.onChanged }));
    const seen: string[][] = [];
    const undo = recent.watch(list => seen.push(list.map(p => p.id)));
    await Promise.all([recent.visit({ id: 'p_a', name: 'a' }), recent.visit({ id: 'p_b', name: 'b' })]);
    expect((await recent.list()).map(p => p.id)).toEqual(['p_b', 'p_a']);
    expect(seen.at(-1)).toEqual(['p_b', 'p_a']);
    await recent.forget(['p_b']);
    expect((await recent.list()).map(p => p.id)).toEqual(['p_a']);
    undo();
    expect(storage.rows.get(RECENT_PROJECTS_KEY)).toEqual({ version: 1, projects: [{ id: 'p_a', name: 'a' }] });
  });
});

describe('a removed project’s records', () => {
  it('forgetProjects removes its own records — its mark, its links — and its recent row; forgetFolders a folder’s view — state, tiles, last seen, terminal layouts, the tiles’ copy', async () => {
    const storage = fakeStorage();
    const recent = storedRecentProjects(() => ({ area: storage.area }));
    await recent.visit({ id: 'p_a', name: 'a' });
    await recent.visit({ id: 'p_b', name: 'b' });
    await storage.area.set({
      'projects.state.p_a': {},
      'projects.tiles.p_a': {},
      'projects.lastSeen.p_a': 1,
      'terminalLayouts.p_a': {},
      'projects.mark.p_a': { version: 1, colour: 'green' },
      'projects.links.p_a': { version: 1, links: [] },
      'projects.state.p_b': {},
    });
    const local = new Map([['projects-tiles-cache.p_a', '{}']]);
    const win = { localStorage: { removeItem: (k: string) => void local.delete(k) } } as unknown as Window;
    await forgetProjects({ area: storage.area, win, recent }, ['p_a']);
    // The project's own records go; the folder's view stays (other projects may hold the folder).
    expect([...storage.rows.keys()].filter(k => k.includes('p_a')).sort()).toEqual([
      'projects.lastSeen.p_a',
      'projects.state.p_a',
      'projects.tiles.p_a',
      'terminalLayouts.p_a',
    ]);
    expect((await recent.list()).map(p => p.id)).toEqual(['p_b']);
    await forgetFolders({ area: storage.area, win, recent }, ['p_a']);
    expect([...storage.rows.keys()].filter(k => k.includes('p_a'))).toEqual([]);
    expect(storage.rows.has('projects.state.p_b')).toBe(true);
    expect(local.size).toBe(0);
  });

  it('the sweep goes by the registry: project keys by projects, folder-view keys by folders held or listed; a project without a folder is never swept; a recent entry goes only when its project is gone', async () => {
    const storage = fakeStorage();
    const recent = storedRecentProjects(() => ({ area: storage.area }));
    await recent.visit({ id: 'p_gone2', name: 'g' });
    await recent.visit({ id: 'e_k3m9qa2x7d', name: 'Docs' });
    await recent.visit({ id: 'p_kept', name: 'kept' });
    await storage.area.set({
      // A project gone: its own records and its folder's view, the folder neither listed nor held.
      'projects.state.p_gone': {},
      'projects.mark.p_gone': { version: 1, colour: 'red' },
      // A project whose only record is its mark, or its links.
      'projects.mark.p_gone3': { version: 1, letter: 'G' },
      'projects.links.p_gone4': {},
      // A project of the registry, listed.
      'projects.mark.p_kept': { version: 1, colour: 'cyan' },
      'terminalLayouts.p_kept': {},
      terminalLayouts: {},
      // A project without a folder: never swept.
      'projects.links.e_k3m9qa2x7d': { version: 1, links: [] },
      'projects.mark.e_k3m9qa2x7d': { version: 1, colour: 'cyan' },
      // A folder held by a project but not listed now (the companion stopped listing it a moment ago): kept.
      'projects.state.p_held': {},
      // A folder listed but held by no project (detached): its view stays.
      'projects.tiles.p_listed': {},
    });
    const entities: ProjectEntity[] = [
      { id: 'p_kept', name: 'kept', named: false, made: 'companion', created: 1, folders: [{ id: 'p_kept' }] },
      { id: 'e_k3m9qa2x7d', name: 'Docs', named: true, made: 'page', created: 1, folders: [{ id: 'p_held' }] },
    ];
    const listed = new Set(['p_kept', 'p_listed']);
    const area = { ...storage.area, getKeys: () => Promise.resolve([...storage.rows.keys()]) };
    const swept = await sweepProjectEntities({ area, recent }, { entities, listed });
    expect(swept.projects.sort()).toEqual(['p_gone', 'p_gone2', 'p_gone3', 'p_gone4']);
    expect(swept.views).toEqual(['projects.state.p_gone']);
    // Without `getKeys` (before Chrome 130): only the recent list.
    expect(await sweepProjectEntities({ area: storage.area, recent }, { entities, listed })).toEqual({
      projects: ['p_gone2'],
      views: [],
    });
  });

  // project-parts §12.1, 8 (with projectEntities.test.ts: a detached id the companion no longer lists leaves detached)
  it('the sweep: project keys by projects, folder keys by folders held, detached or listed', async () => {
    const storage = fakeStorage();
    const recent = storedRecentProjects(() => ({ area: storage.area }));
    await storage.area.set({
      // The folder the person took from every project, listed or not now: its view waits for it.
      'projects.state.p_detached': {},
      'terminalLayouts.p_detached': {},
      // A folder nobody holds, not detached, not listed: gone.
      'projects.tiles.p_nobody': {},
      // The folder shown last of a project gone, of one kept.
      'projects.shownFolder.e_gone000000': { version: 1, folder: 'p_kept' },
      'projects.shownFolder.e_k3m9qa2x7d': { version: 1, folder: 'p_kept' },
    });
    const entities: ProjectEntity[] = [
      { id: 'e_k3m9qa2x7d', name: 'Docs', named: true, made: 'page', created: 1, folders: [{ id: 'p_kept' }] },
    ];
    const area = { ...storage.area, getKeys: () => Promise.resolve([...storage.rows.keys()]) };
    const swept = await sweepProjectEntities(
      { area, recent },
      { entities, listed: new Set(['p_kept']), detached: ['p_detached'] },
    );
    expect(swept.projects).toEqual(['e_gone000000']);
    expect(swept.views).toEqual(['projects.tiles.p_nobody']);
  });

  it('the sweep leaves the shared view of a folder its list does not speak for; a project’s own records and recent rows still go by the registry (demo-projects)', async () => {
    const storage = fakeStorage();
    const recent = storedRecentProjects(() => ({ area: storage.area }));
    await recent.visit({ id: 'p_gone', name: 'gone' });
    await storage.area.set({
      // The demo's folder's view, held by no project now: the companion's list does not speak for it.
      'projects.tiles.p_demo0ledgr': {},
      'projects.state.p_demo0ledgr': {},
      // A companion's folder's view, held by no project and not listed: it goes.
      'projects.state.p_gone': {},
      'projects.mark.p_gone': { version: 1, colour: 'red' },
    });
    const area = { ...storage.area, getKeys: () => Promise.resolve([...storage.rows.keys()]) };
    const companion = (folder: string) => !folder.startsWith('p_demo0');
    const swept = await sweepProjectEntities(
      { area, recent },
      { entities: [], listed: new Set(), speaksFor: companion },
    );
    expect(swept.projects).toEqual(['p_gone']);
    expect(swept.views).toEqual(['projects.state.p_gone']);
    // The demo's list speaks for its folder: held by no project, not listed — it goes; the companion's is not its own.
    const demo = await sweepProjectEntities(
      { area, recent },
      { entities: [], listed: new Set(), speaksFor: folder => !companion(folder) },
    );
    expect(demo.views.sort()).toEqual(['projects.state.p_demo0ledgr', 'projects.tiles.p_demo0ledgr']);
  });

  it('the sweep keeps a project’s own memory keys while the project has the folder, drops them when it does not or is gone, and leaves keys it cannot read alone; removing a project takes its own keys and Undo brings them back', async () => {
    const storage = fakeStorage();
    const recent = storedRecentProjects(() => ({ area: storage.area }));
    const entities = memoryProjectEntities([
      { id: 'e_k3m9qa2x7d', name: 'Docs', named: true, made: 'page', created: 1, folders: [{ id: 'p_abcdefgh23' }] },
      {
        id: 'p_abcdefgh23',
        name: 'repo',
        named: false,
        made: 'companion',
        created: 1,
        folders: [{ id: 'p_abcdefgh23' }],
      },
    ]);
    await storage.area.set({
      // Its own copy of a folder it holds: kept.
      'projects.state.e_k3m9qa2x7d~p_abcdefgh23': { own: 1 },
      'projects.tiles.p_abcdefgh23~p_abcdefgh23': { own: 2 },
      // Of a folder it does not hold, of a project gone: dropped.
      'projects.lastSeen.e_k3m9qa2x7d~p_other00001': 3,
      'terminalLayouts.e_gone000001~p_abcdefgh23': {},
      // Neither form: not ours, left alone.
      'projects.state.e_k3m9qa2x7d~x': {},
      'projects.state.p_a~p_b~p_c': {},
    });
    const local = new Map([['projects-tiles-cache.p_abcdefgh23~p_abcdefgh23', '{}']]);
    const win = { localStorage: { removeItem: (k: string) => void local.delete(k) } } as unknown as Window;
    const area = { ...storage.area, getKeys: () => Promise.resolve([...storage.rows.keys()]) };
    const swept = await sweepProjectEntities(
      { area, recent },
      { entities: (await entities.list())!, listed: new Set(['p_abcdefgh23']) },
    );
    expect(swept.views.sort()).toEqual([
      'projects.lastSeen.e_k3m9qa2x7d~p_other00001',
      'terminalLayouts.e_gone000001~p_abcdefgh23',
    ]);
    await forgetViewKeys({ area, win }, swept.views);
    expect([...storage.rows.keys()].sort()).toEqual([
      'projects.state.e_k3m9qa2x7d~p_abcdefgh23',
      'projects.state.e_k3m9qa2x7d~x',
      'projects.state.p_a~p_b~p_c',
      'projects.tiles.p_abcdefgh23~p_abcdefgh23',
    ]);

    // Removing Docs takes its own copies with its own records; «Undo» gives them back.
    const deps = { area, recent, entities, win };
    const snapshot = await projectEntitySnapshot(deps, 'e_k3m9qa2x7d');
    await entities.remove('e_k3m9qa2x7d');
    await forgetProjects(deps, ['e_k3m9qa2x7d']);
    expect(storage.rows.has('projects.state.e_k3m9qa2x7d~p_abcdefgh23')).toBe(false);
    // Another project's own copy and a key not ours stay.
    expect(storage.rows.has('projects.tiles.p_abcdefgh23~p_abcdefgh23')).toBe(true);
    expect(storage.rows.has('projects.state.e_k3m9qa2x7d~x')).toBe(true);
    expect(await restoreProjectEntitySnapshot(deps, snapshot!)).toBe(true);
    expect(storage.rows.get('projects.state.e_k3m9qa2x7d~p_abcdefgh23')).toEqual({ own: 1 });
    // A folder gone: its shared view and every project's own copy of it go.
    await storage.area.set({ 'projects.state.p_abcdefgh23': {} });
    await forgetFolders({ area, win }, ['p_abcdefgh23']);
    expect([...storage.rows.keys()].filter(k => k.includes('p_abcdefgh23'))).toEqual([]);
    expect(local.size).toBe(0);
  });

  it('a snapshot of a project gives back its entry, its own records and its recent row', async () => {
    const storage = fakeStorage();
    const recent = storedRecentProjects(() => ({ area: storage.area }));
    const entities = memoryProjectEntities();
    const made = await entities.create('Docs');
    if (!made.ok) throw new Error('not made');
    const id = made.entity.id;
    await recent.visit({ id, name: 'Docs' });
    await storage.area.set({
      [`projects.mark.${id}`]: { version: 1, colour: 'cyan' },
      [`projects.links.${id}`]: { v: 1 },
    });
    const deps = { area: storage.area, recent, entities };
    const snapshot = await projectEntitySnapshot(deps, id);
    expect(snapshot?.rows).toEqual({
      [`projects.mark.${id}`]: { version: 1, colour: 'cyan' },
      [`projects.links.${id}`]: { v: 1 },
    });
    await entities.remove(id);
    await forgetProjects(deps, [id]);
    expect(storage.rows.has(`projects.mark.${id}`)).toBe(false);
    expect(await restoreProjectEntitySnapshot(deps, snapshot!)).toBe(true);
    expect(await entities.get(id)).toEqual(made.entity);
    expect(storage.rows.get(`projects.mark.${id}`)).toEqual({ version: 1, colour: 'cyan' });
    expect((await recent.list()).map(p => p.id)).toEqual([id]);
    expect(await projectEntitySnapshot(deps, 'e_nosuchone0')).toBeNull();
  });
});
