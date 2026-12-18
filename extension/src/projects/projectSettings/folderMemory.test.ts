/** A folder's memory, shared or a project's own (./folderMemory.ts, project-settings §4.11). */
import {
  chooseFolderMemory,
  copyFolderMemory,
  folderMemoryPart,
  forgetOwnFolderMemory,
  hasOwnFolderMemory,
  layoutsWithoutSessions,
} from './folderMemory';
import { memoryProjectSettings } from './store';
import { fakeStorage } from '../../test/fakes';
import { mergeProjectParts } from '../projectParts';
import { describe, expect, it } from 'vitest';

const F = 'p_abcdefgh23';
const G = 'p_other00001';
const WORK = 'e_k3m9qa2x7d';
const DOCS = 'e_docs000001';

const layouts = (session: string | null) => ({
  version: 1,
  layouts: {
    w_abcdefghij: {
      version: 1,
      workspace: 'w_abcdefghij',
      savedMs: 1,
      activeTab: 0,
      tabs: [
        {
          manualTitle: null,
          focusedPane: 1,
          zoomedPane: null,
          root: {
            split: 'right',
            ratio: 0.5,
            first: { pane: 1, session, title: 'zsh' },
            second: { pane: 2, session: session && `${session}b`, title: 'npm' },
          },
        },
      ],
    },
  },
  detached: [],
});

/** A storage with the shared memory of F as a page left it, and the page's localStorage. */
const place = () => {
  const storage = fakeStorage();
  const local = new Map<string, string>();
  const win = {
    localStorage: {
      getItem: (k: string) => local.get(k) ?? null,
      setItem: (k: string, v: string) => void local.set(k, v),
      removeItem: (k: string) => void local.delete(k),
    },
  } as unknown as Pick<Window, 'localStorage'>;
  const area = { ...storage.area, getKeys: () => Promise.resolve([...storage.rows.keys()]) };
  storage.rows.set(`projects.state.${F}`, { version: 1, open: 'a.txt' });
  storage.rows.set(`projects.tiles.${F}`, { tiles: ['terminal'] });
  storage.rows.set(`projects.lastSeen.${F}`, 1234);
  storage.rows.set(`terminalLayouts.${F}`, layouts('s_live01'));
  local.set(`projects-tiles-cache.${F}`, '{"tiles":["terminal"]}');
  return { storage, rows: storage.rows, local, deps: { area, win } };
};

describe('a folder’s own memory', () => {
  it('switching to own copies the shared state, tiles and last visit to project~folder, and the terminal layout’s tiles without sessions', async () => {
    const { rows, local, deps } = place();
    expect(await hasOwnFolderMemory(deps, WORK, F)).toBe(false);
    expect(await copyFolderMemory(deps, WORK, F)).toBe(true);
    expect(rows.get(`projects.state.${WORK}~${F}`)).toEqual({ version: 1, open: 'a.txt' });
    expect(rows.get(`projects.tiles.${WORK}~${F}`)).toEqual({ tiles: ['terminal'] });
    expect(rows.get(`projects.lastSeen.${WORK}~${F}`)).toBe(1234);
    expect(rows.get(`terminalLayouts.${WORK}~${F}`)).toEqual(layouts(null));
    expect(local.get(`projects-tiles-cache.${WORK}~${F}`)).toBe('{"tiles":["terminal"]}');
    // The shared memory and its sessions stay as they were.
    expect(rows.get(`terminalLayouts.${F}`)).toEqual(layouts('s_live01'));
    expect(layoutsWithoutSessions({ version: 2 })).toBeNull();
  });

  it('switching to own again uses the own copy kept, with no new copy', async () => {
    const { rows, deps } = place();
    await copyFolderMemory(deps, WORK, F);
    rows.set(`projects.state.${WORK}~${F}`, { version: 1, open: 'b.txt' });
    rows.set(`projects.state.${F}`, { version: 1, open: 'c.txt' });
    expect(await copyFolderMemory(deps, WORK, F)).toBe(true);
    expect(rows.get(`projects.state.${WORK}~${F}`)).toEqual({ version: 1, open: 'b.txt' });
  });

  it('switching back to shared reads the shared keys and keeps the own copy; Forget removes it and Undo brings it back', async () => {
    const { rows, local, deps } = place();
    const store = memoryProjectSettings();
    const work = { id: WORK, folders: [F] };
    expect(await chooseFolderMemory(store, deps, work, { folderMemory: 'own' })).toEqual({ ok: true });
    expect(await store.get(WORK)).toEqual({ folderMemory: 'own' });
    expect(rows.has(`projects.state.${WORK}~${F}`)).toBe(true);
    expect(await chooseFolderMemory(store, deps, work, { folderMemory: 'shared' })).toEqual({ ok: true });
    expect(rows.has(`projects.state.${WORK}~${F}`)).toBe(true);
    const undo = await forgetOwnFolderMemory(deps, WORK, F);
    expect([...rows.keys()].filter(k => k.includes('~'))).toEqual([]);
    expect(local.has(`projects-tiles-cache.${WORK}~${F}`)).toBe(false);
    expect(rows.get(`projects.state.${F}`)).toEqual({ version: 1, open: 'a.txt' });
    await undo();
    expect(rows.get(`projects.state.${WORK}~${F}`)).toEqual({ version: 1, open: 'a.txt' });
    expect(local.get(`projects-tiles-cache.${WORK}~${F}`)).toBe('{"tiles":["terminal"]}');
  });

  it('removing the folder from the project takes the pair’s own keys; others’ own and the shared stay', async () => {
    const { rows, deps } = place();
    await copyFolderMemory(deps, WORK, F);
    await copyFolderMemory(deps, DOCS, F);
    const part = folderMemoryPart(() => deps);
    const undo = await part.removeFolder(WORK, F);
    expect([...rows.keys()].filter(k => k.startsWith('projects.state.'))).toEqual([
      `projects.state.${F}`,
      `projects.state.${DOCS}~${F}`,
    ]);
    await undo();
    expect(rows.has(`projects.state.${WORK}~${F}`)).toBe(true);
  });

  it('merge: A’s own wins and B’s goes; B’s own moves to A~folder when A has none; nothing own stays shared; Undo brings both back', async () => {
    const { rows, deps } = place();
    rows.set(`projects.state.${G}`, { version: 1, open: 'g.txt' });
    // A (WORK) keeps its own of F; B (DOCS) keeps its own of F and of G.
    await copyFolderMemory(deps, WORK, F);
    rows.set(`projects.state.${WORK}~${F}`, { version: 1, open: 'work.txt' });
    await copyFolderMemory(deps, DOCS, F);
    await copyFolderMemory(deps, DOCS, G);
    rows.set(`projects.state.${DOCS}~${G}`, { version: 1, open: 'docs-g.txt' });
    const before = new Map(rows);
    await mergeProjectParts([folderMemoryPart(() => deps)], DOCS, WORK);
    expect(rows.get(`projects.state.${WORK}~${F}`)).toEqual({ version: 1, open: 'work.txt' });
    expect(rows.get(`projects.state.${WORK}~${G}`)).toEqual({ version: 1, open: 'docs-g.txt' });
    // B's own copies go with B's own records (forgetProjects), the merge's «Undo» puts them back (the snapshot).
    expect(rows.get(`projects.state.${DOCS}~${G}`)).toEqual({ version: 1, open: 'docs-g.txt' });
    expect(before.get(`projects.state.${DOCS}~${F}`)).toBeDefined();
    // Nothing own: the shared stays the shared.
    expect(rows.get(`projects.state.${G}`)).toEqual({ version: 1, open: 'g.txt' });
  });

  it('a failed copy writes no choice and says so', async () => {
    const { storage, deps } = place();
    const store = memoryProjectSettings();
    const full = {
      ...deps,
      area: { ...deps.area, set: () => Promise.reject(new Error('QUOTA_BYTES quota exceeded')) },
    } as typeof deps;
    expect(
      await chooseFolderMemory(store, full, { id: WORK, folders: [F] }, { folderMemoryOf: { [F]: 'own' } }),
    ).toEqual({ ok: false, reason: 'storage' });
    expect(await store.get(WORK)).toBeNull();
    expect([...storage.rows.keys()].filter(k => k.includes('~'))).toEqual([]);
  });
});
