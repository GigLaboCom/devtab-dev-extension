/** The recent projects (./recentProjects.ts): newest first, at most 20, bad records read as none, a removal forgotten. */
import { forgetProjects, unlistedProjects } from './projectRecords';
import { MAX_RECENT_PROJECTS, RECENT_PROJECTS_KEY, recentOf, storedRecentProjects, visited } from './recentProjects';
import { fakeStorage } from '../test/fakes';
import { describe, expect, it } from 'vitest';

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
  it('forgetProjects removes its state, tiles, last seen, terminal layouts, its mark, its links, the tiles’ copy and its recent row', async () => {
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
    expect([...storage.rows.keys()].filter(k => k.includes('p_a'))).toEqual([]);
    expect(storage.rows.has('projects.state.p_b')).toBe(true);
    expect(local.size).toBe(0);
    expect((await recent.list()).map(p => p.id)).toEqual(['p_b']);
  });

  it('unlistedProjects: the records of projects the companion no longer lists (needs the keys), and the recent ones', async () => {
    const storage = fakeStorage();
    const recent = storedRecentProjects(() => ({ area: storage.area }));
    await recent.visit({ id: 'p_gone2', name: 'g' });
    await storage.area.set({
      'projects.state.p_gone': {},
      'projects.mark.p_gone': { version: 1, colour: 'red' },
      // A project whose only record is its mark.
      'projects.mark.p_gone3': { version: 1, letter: 'G' },
      'projects.mark.p_kept': { version: 1, colour: 'cyan' },
      'terminalLayouts.p_kept': {},
      terminalLayouts: {},
    });
    // A project whose only record is its links is found as well; the listed one's links stay.
    await storage.area.set({ 'projects.links.p_gone4': {}, 'projects.links.p_kept': {} });
    const area = { ...storage.area, getKeys: () => Promise.resolve([...storage.rows.keys()]) };
    expect((await unlistedProjects({ area, recent }, new Set(['p_kept']))).sort()).toEqual([
      'p_gone',
      'p_gone2',
      'p_gone3',
      'p_gone4',
    ]);
    // Without `getKeys` (before Chrome 130): only the recent list.
    expect(await unlistedProjects({ area: storage.area, recent }, new Set(['p_kept']))).toEqual(['p_gone2']);
  });
});
