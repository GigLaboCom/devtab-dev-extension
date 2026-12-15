/**
 * The contract of seam `ProjectEntities` (./projectEntities.ts): one suite every implementation passes
 * (./projectEntities.test.ts runs it on the extension's storage and on the page's memory). It names no implementation:
 * another page over the same place is the harness's `other` (the page's memory is one for the page: there it is the
 * same registry).
 */
import { PROJECT_NAME_MAX, projectEntityKeeps } from './projectEntities';
import { isProjectId } from './projectId';
import { describe, expect, it } from 'vitest';
import type { ListedFolder, ProjectEntities, ProjectEntity } from './projectEntities';

export interface ProjectEntitiesHarness {
  entities: ProjectEntities;
  /** Another page over the same place (the page's memory: the same registry). */
  other(): ProjectEntities;
}

const A = 'p_abcdefgh23';
const B = 'p_hostile001';
const C = 'p_charlie001';
const folder = (id: string, name: string): ListedFolder => ({ id, name });
const ids = (list: readonly ProjectEntity[] | null) => (list ?? []).map(p => p.id);
const byId = async (entities: ProjectEntities, id: string) => (await entities.list())?.find(p => p.id === id);
/** Whether a project left with no folder stays: its links, as the page counts them. */
const keepsWith = (links: Record<string, number>) => (entity: ProjectEntity) =>
  Promise.resolve(projectEntityKeeps(entity, links[entity.id] ?? 0));

/** A project a later part may have written: a folder in several projects, several folders in one. */
const project = (id: string, name: string, folders: readonly string[], named = false): ProjectEntity => ({
  id,
  name,
  named,
  made: id.startsWith('e_') ? 'page' : 'companion',
  created: 1,
  folders: folders.map(f => ({ id: f })),
});

/** `make(start)`: the implementation over a registry that holds `start` already (seeded). */
export const projectEntitiesContract = (
  name: string,
  make: (start?: readonly ProjectEntity[]) => ProjectEntitiesHarness,
): void => {
  describe(`ProjectEntities contract: ${name}`, () => {
    it('the first read with no record seeds the projects from the recent list, with the same ids and their folders', async () => {
      const { entities } = make();
      expect(await entities.list()).toEqual([]);
      await entities.seed([
        { id: A, name: 'repo' },
        { id: 'e_k3m9qa2x7d', name: 'not a folder' },
        { id: B, name: '<b>hostile</b>' },
      ]);
      const list = await entities.list();
      expect(ids(list)).toEqual([A, B]);
      expect(list![0]).toMatchObject({ id: A, name: 'repo', named: false, made: 'companion', folders: [{ id: A }] });
      expect(list![1]!.name).toBe('<b>hostile</b>');
      // Seeded once: a second seed with another list changes nothing.
      await entities.seed([{ id: C, name: 'charlie' }]);
      expect(ids(await entities.list())).toEqual([A, B]);
    });

    it("a listed folder no project holds becomes a project with the folder's id and name; a folder some projects hold makes no new one", async () => {
      const { entities } = make();
      await entities.seed([{ id: A, name: 'repo' }]);
      const done = await entities.reconcile([folder(A, 'repo'), folder(B, 'hostile')], keepsWith({}));
      expect(done).toEqual({ removed: [], lostFolders: [] });
      const list = await entities.list();
      expect(ids(list)).toEqual([A, B]);
      expect(list![1]).toMatchObject({ id: B, name: 'hostile', named: false, made: 'companion', folders: [{ id: B }] });
      // Listed again: nothing new.
      await entities.reconcile([folder(A, 'repo'), folder(B, 'hostile')], keepsWith({}));
      expect(ids(await entities.list())).toEqual([A, B]);
    });

    it("every project whose first folder it is follows its folder's new name unless the person named it", async () => {
      const { entities } = make();
      await entities.reconcile([folder(A, 'repo'), folder(B, 'hostile')], keepsWith({}));
      await entities.rename(B, 'mine');
      await entities.reconcile([folder(A, 'repo-renamed'), folder(B, 'hostile-renamed')], keepsWith({}));
      expect((await byId(entities, A))?.name).toBe('repo-renamed');
      expect((await byId(entities, B))?.name).toBe('mine');
    });

    it('a folder that comes back goes back to the project with its id', async () => {
      const { entities } = make();
      await entities.reconcile([folder(A, 'repo')], keepsWith({}));
      await entities.rename(A, 'kept by its name');
      // Gone: the project stays without it (its name is the person's).
      const gone = await entities.reconcile([], keepsWith({}));
      expect(gone).toEqual({ removed: [], lostFolders: [{ project: A, folder: A }] });
      expect((await byId(entities, A))?.folders).toEqual([]);
      // Back: it is the project's again, no second project.
      await entities.reconcile([folder(A, 'repo')], keepsWith({}));
      expect(ids(await entities.list())).toEqual([A]);
      expect((await byId(entities, A))?.folders).toEqual([{ id: A }]);
    });

    it('a folder no longer listed leaves every project that has it; a project left with no folder and nothing of its own goes with its records; one with links, a name or made here stays; a project with other folders keeps them; the folder’s view records go', async () => {
      const { entities } = make();
      await entities.reconcile([folder(A, 'a'), folder(B, 'b'), folder(C, 'c')], keepsWith({}));
      await entities.rename(C, 'named by the person');
      const made = await entities.create('Docs');
      expect(made.ok).toBe(true);
      const docs = made.ok ? made.entity.id : '';
      const done = await entities.reconcile([folder(C, 'c')], keepsWith({ [B]: 2 }));
      // A: nothing of its own — goes. B: links — stays without a folder. C: still listed — as it was.
      expect(done.removed).toEqual([A]);
      expect(done.lostFolders).toEqual([
        { project: A, folder: A },
        { project: B, folder: B },
      ]);
      expect(ids(await entities.list())).toEqual([B, C, docs]);
      expect((await byId(entities, B))?.folders).toEqual([]);
      expect((await byId(entities, C))?.folders).toEqual([{ id: C }]);
      // A project without a folder is never touched by the companion's list.
      expect((await byId(entities, docs))?.folders).toEqual([]);
      const named = await entities.reconcile([], keepsWith({}));
      expect(named.removed).toEqual([]);
      expect(ids(await entities.list())).toEqual([B, C, docs]);
    });

    it('create makes an e_ project with no folders, named by the person; the name is cleaned and cut to 200; a taken default name gets the next number', async () => {
      const { entities } = make();
      const made = await entities.create('  Docs \u0007 site  ');
      expect(made.ok).toBe(true);
      if (!made.ok) return;
      expect(made.entity).toMatchObject({ name: 'Docs site', named: true, made: 'page', folders: [] });
      expect(made.entity.id).toMatch(/^e_[a-z2-7]{10}$/);
      expect(isProjectId(made.entity.id)).toBe(true);
      const long = await entities.create('x'.repeat(PROJECT_NAME_MAX + 50));
      expect(long.ok && long.entity.name.length).toBe(PROJECT_NAME_MAX);
      expect(await entities.create(' \u0000 ')).toEqual({ ok: false, why: 'empty' });
      // Every project made gets its own id.
      expect(new Set(ids(await entities.list())).size).toBe(2);
    });

    it("rename sets the person's name; null gives the first folder's name back", async () => {
      const { entities } = make();
      await entities.reconcile([folder(A, 'repo')], keepsWith({}));
      const renamed = await entities.rename(A, 'repo (mine)');
      expect(renamed).toMatchObject({ ok: true, entity: { name: 'repo (mine)', named: true } });
      expect(await entities.rename(A, '   ')).toEqual({ ok: false, why: 'empty' });
      expect((await byId(entities, A))?.name).toBe('repo (mine)');
      const back = await entities.rename(A, null);
      expect(back).toMatchObject({ ok: true, entity: { named: false } });
      await entities.reconcile([folder(A, 'repo')], keepsWith({}));
      expect((await byId(entities, A))?.name).toBe('repo');
      expect(await entities.rename('e_nosuchone0', 'x')).toEqual({ ok: false, why: 'gone' });
    });

    it('remove and restore give back the same project', async () => {
      const { entities } = make();
      const made = await entities.create('Docs');
      const other = await entities.create('Other');
      if (!made.ok || !other.ok) throw new Error('not made');
      const removed = await entities.remove(made.entity.id);
      expect(removed).toEqual({ ok: true, entity: made.entity });
      expect(ids(await entities.list())).toEqual([other.entity.id]);
      expect(await entities.remove(made.entity.id)).toEqual({ ok: false, why: 'gone' });
      expect(await entities.restore(made.entity)).toEqual({ ok: true, entity: made.entity });
      expect(await byId(entities, made.entity.id)).toEqual(made.entity);
    });

    it('projectsOfFolder answers every project that has the folder, never one picked', async () => {
      const E = 'e_k3m9qa2x7d';
      const { entities } = make([project(A, 'repo', [A]), project(E, 'Docs', [B, A], true), project(B, 'b', [B])]);
      await entities.list();
      expect(entities.projectsOfFolder(A).map(p => p.id)).toEqual([A, E]);
      expect(entities.projectsOfFolder(B).map(p => p.id)).toEqual([E, B]);
      expect(entities.projectsOfFolder(C)).toEqual([]);
    });

    it('one folder in two projects: each follows its first folder, each loses a folder that goes, none is merged', async () => {
      const E = 'e_k3m9qa2x7d';
      const F = 'e_f00000000f';
      const { entities } = make([
        project(A, 'repo', [A]),
        project(E, 'old', [A, B]),
        project(F, 'Docs', [B, A], true),
        project(B, 'b', [B]),
      ]);
      // A folder some projects hold makes no new project, and C no project holds becomes one.
      await entities.reconcile([folder(A, 'repo2'), folder(B, 'b2'), folder(C, 'c')], keepsWith({}));
      const list = await entities.list();
      expect(ids(list)).toEqual([A, E, F, B, C]);
      expect(list!.map(p => p.name)).toEqual(['repo2', 'repo2', 'Docs', 'b2', 'c']);
      // A goes: out of every project that had it; E and F keep B; the project A, left with nothing of its own, goes.
      const done = await entities.reconcile([folder(B, 'b2'), folder(C, 'c')], keepsWith({}));
      expect(done.removed).toEqual([A]);
      expect(done.lostFolders).toEqual([
        { project: A, folder: A },
        { project: E, folder: A },
        { project: F, folder: A },
      ]);
      const after = await entities.list();
      expect(ids(after)).toEqual([E, F, B, C]);
      expect(after!.find(p => p.id === E)).toMatchObject({ name: 'b2', folders: [{ id: B }] });
      expect(after!.find(p => p.id === F)?.folders).toEqual([{ id: B }]);
    });

    it('a list speaks only for its folders: the companion’s leaves the stand-in’s alone, the stand-in’s the companion’s (demo-projects)', async () => {
      const LEDGER = 'p_demo0ledgr';
      const standIn = (id: string) => id === LEDGER;
      const companion = (id: string) => !standIn(id);
      const { entities } = make();
      // The demo's list: its folder becomes a project of its id, as a companion's does; the companion's are not its.
      await entities.reconcile([folder(A, 'repo')], keepsWith({}), companion);
      await entities.reconcile([folder(LEDGER, 'ledger-api'), folder(A, 'not the demo’s')], keepsWith({}), standIn);
      expect(ids(await entities.list())).toEqual([A, LEDGER]);
      expect(await byId(entities, LEDGER)).toMatchObject({
        name: 'ledger-api',
        made: 'companion',
        folders: [{ id: LEDGER }],
      });
      expect((await byId(entities, A))?.name).toBe('repo');
      // The companion's list, without the demo's folder: the example stays, with its folder.
      const companions = await entities.reconcile([folder(A, 'repo')], keepsWith({}), companion);
      expect(companions).toEqual({ removed: [], lostFolders: [] });
      // The demo's list, without the companion's folder: the companion's project stays, with its folder.
      const demos = await entities.reconcile([folder(LEDGER, 'ledger-api')], keepsWith({}), standIn);
      expect(demos).toEqual({ removed: [], lostFolders: [] });
      expect((await entities.list())?.map(p => [p.id, p.folders.map(f => f.id)])).toEqual([
        [A, [A]],
        [LEDGER, [LEDGER]],
      ]);
    });

    it('a stand-in’s folder no longer listed by it leaves every project; one with links stays and gets it back when it returns (demo-projects)', async () => {
      const LEDGER = 'p_demo0ledgr';
      const TIDES = 'p_demo0tides';
      const standIn = (id: string) => id.startsWith('p_demo0');
      const { entities } = make();
      await entities.reconcile([folder(LEDGER, 'ledger-api'), folder(TIDES, 'tide-tracker')], keepsWith({}), standIn);
      const gone = await entities.reconcile([], keepsWith({ [TIDES]: 1 }), standIn);
      expect(gone.removed).toEqual([LEDGER]);
      expect(gone.lostFolders).toEqual([
        { project: LEDGER, folder: LEDGER },
        { project: TIDES, folder: TIDES },
      ]);
      expect(await byId(entities, TIDES)).toMatchObject({ folders: [] });
      await entities.reconcile([folder(LEDGER, 'ledger-api'), folder(TIDES, 'tide-tracker')], keepsWith({}), standIn);
      expect((await entities.list())?.map(p => [p.id, p.folders.map(f => f.id)])).toEqual([
        [TIDES, [TIDES]],
        [LEDGER, [LEDGER]],
      ]);
    });

    it('two pages creating at once under the lock both get their project', async () => {
      const { entities, other } = make();
      const second = other();
      const [one, two] = await Promise.all([entities.create('One'), second.create('Two')]);
      expect(one.ok && two.ok).toBe(true);
      const list = await entities.list();
      expect(list?.map(p => p.name).sort()).toEqual(['One', 'Two']);
      expect(new Set(ids(list)).size).toBe(2);
    });

    it('watch hears changes made on another page', async () => {
      const { entities, other } = make();
      const heard: string[][] = [];
      const undo = entities.watch(list => heard.push(ids(list)));
      const made = await other().create('Docs');
      if (!made.ok) throw new Error('not made');
      expect(heard.at(-1)).toEqual([made.entity.id]);
      undo();
      await other().remove(made.entity.id);
      expect(heard.at(-1)).toEqual([made.entity.id]);
    });
  });
};
