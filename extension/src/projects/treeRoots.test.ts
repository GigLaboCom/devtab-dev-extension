/**
 * The one-tree view's records of a project (./treeRoots.ts, ./tilesMemory.ts `TREE_TILES`; project-folders-tree §5,
 * §4.8): the collapsed roots and the tiles are the project's own — they go with it, come back with «Undo», and merge
 * as the part «folder views».
 */
import { memoryProjectEntities } from './projectEntities';
import { mergeProjectParts } from './projectParts';
import { forgetProjects, projectEntitySnapshot, restoreProjectEntitySnapshot } from './projectRecords';
import { singleTile } from './tiles';
import { TREE_TILES, storedTiles } from './tilesMemory';
import { collapsedRootsOf, memoryTreeRoots, storedTreeRoots, treeRootsRecordOf } from './treeRoots';
import { projectPartHandlers } from '@src/app/projects/projectPartHandlers';
import { fakeStorage } from '@src/test/fakes';
import { describe, expect, it } from 'vitest';
import type { ProjectsBehaviors } from './behaviors';

const ID = 'e_k3m9qa2x7d';
const OTHER = 'e_zz9zz9zz9z';
const A = 'p_aaaaaaaaaa';
const B = 'p_bbbbbbbbbb';
const C = 'p_cccccccccc';

describe('collapsed roots', () => {
  // project-folders-tree §12.1, 5
  it('nothing kept: the current folder’s root expanded, the others collapsed; kept: of the project’s folders only', () => {
    expect([...collapsedRootsOf(null, [A, B, C], B)]).toEqual([A, C]);
    expect([...collapsedRootsOf([C, 'p_gone000000', A], [A, B, C], B)]).toEqual([C, A]);
  });

  it('a record is read with its folders once each, of the id’s form; another version reads as none', () => {
    expect(treeRootsRecordOf({ version: 1, collapsed: [A, A, 'x', B] })).toEqual([A, B]);
    expect(treeRootsRecordOf({ version: 2, collapsed: [A] })).toBeNull();
    expect(treeRootsRecordOf({ version: 1 })).toBeNull();
    expect(treeRootsRecordOf(null)).toBeNull();
  });

  it('kept in chrome.storage.local under the project’s id; a refused write is false', async () => {
    const storage = fakeStorage();
    const roots = storedTreeRoots(() => storage.area);
    expect(await roots.get(ID)).toBeNull();
    expect(await roots.set(ID, [B, B, C])).toBe(true);
    expect(storage.rows.get(`projects.treeRoots.${ID}`)).toEqual({ version: 1, collapsed: [B, C] });
    expect(await roots.get(ID)).toEqual([B, C]);
    const refusing = storedTreeRoots(() => ({ ...storage.area, set: () => Promise.reject(new Error('full')) }));
    expect(await refusing.set(ID, [A])).toBe(false);
  });
});

it('the one-tree view’s tiles are the project’s record: projects.treeTiles.<id> and a copy of their own', async () => {
  const storage = fakeStorage();
  const local = new Map<string, string>();
  const win = {
    localStorage: {
      getItem: (k: string) => local.get(k) ?? null,
      setItem: (k: string, v: string) => void local.set(k, v),
    },
  } as unknown as Window;
  const tiles = storedTiles(() => ({ area: storage.area, win }), TREE_TILES);
  tiles.save(ID, singleTile('find'));
  await Promise.resolve();
  expect(storage.rows.get(`projects.treeTiles.${ID}`)).toEqual(singleTile('find'));
  expect(storage.rows.has(`projects.tiles.${ID}`)).toBe(false);
  expect(JSON.parse(local.get(`projects-tree-tiles-cache.${ID}`)!)).toEqual(singleTile('find'));
  expect(await tiles.load(ID)).toEqual(singleTile('find'));
});

// project-folders-tree §12.1, 15
describe('with the project', () => {
  it('treeRoots and treeTiles go with the project and come back with Undo', async () => {
    const storage = fakeStorage();
    const entities = memoryProjectEntities([
      { id: ID, name: 'Mono', named: true, made: 'page', created: 1, folders: [{ id: A }, { id: B }] },
    ]);
    await storage.area.set({
      [`projects.treeRoots.${ID}`]: { version: 1, collapsed: [B] },
      [`projects.treeTiles.${ID}`]: singleTile('log'),
    });
    const deps = { area: storage.area, entities };
    const snapshot = await projectEntitySnapshot(deps, ID);
    expect(snapshot?.rows).toMatchObject({
      [`projects.treeRoots.${ID}`]: { version: 1, collapsed: [B] },
      [`projects.treeTiles.${ID}`]: singleTile('log'),
    });
    await forgetProjects({ area: storage.area }, [ID]);
    expect(storage.rows.has(`projects.treeRoots.${ID}`)).toBe(false);
    expect(storage.rows.has(`projects.treeTiles.${ID}`)).toBe(false);
    await entities.remove(ID);
    expect(await restoreProjectEntitySnapshot(deps, snapshot!)).toBe(true);
    expect(storage.rows.get(`projects.treeRoots.${ID}`)).toEqual({ version: 1, collapsed: [B] });
    expect(storage.rows.get(`projects.treeTiles.${ID}`)).toEqual(singleTile('log'));
  });

  it('merge as the part «folder views»: what stays keeps its own; what it has none of comes from the other', async () => {
    const roots = memoryTreeRoots({ [OTHER]: [C] });
    const kept: Record<string, unknown> = { [OTHER]: singleTile('history') };
    const behaviors = {
      treeRoots: roots,
      treeTilesMemory: {
        initial: (p: string) => kept[p] ?? null,
        load: (p: string) => Promise.resolve(kept[p] ?? null),
        save: (p: string, t: unknown) => void (kept[p] = t),
      },
    } as unknown as ProjectsBehaviors;
    const parts = projectPartHandlers(behaviors);
    expect(parts.map(p => p.id)).toContain('folder-views');
    await mergeProjectParts(parts, OTHER, ID);
    expect(await roots.get(ID)).toEqual([C]);
    expect(kept[ID]).toEqual(singleTile('history'));
    // What stays has its own: it is kept.
    await roots.set(ID, [A]);
    kept[ID] = singleTile('find');
    await mergeProjectParts(parts, OTHER, ID);
    expect(await roots.get(ID)).toEqual([A]);
    expect(kept[ID]).toEqual(singleTile('find'));
  });
});
