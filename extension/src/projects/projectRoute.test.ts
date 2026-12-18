/**
 * What the Projects section shows for its address (./projectRoute.ts, project-entity §4.6): a table of addresses, and the
 * projects the page knows — the registry's (the demo's among them, demo-projects), the folders it takes next.
 */
import { resolveProjectRoute, revealRoute, shownProjectEntities } from './projectRoute';
import { parseRoute } from '../app/route';
import { describe, expect, it } from 'vitest';
import type { ProjectEntity } from './projectEntities';
import type { ProjectRouteInput, ShownProjectEntity } from './projectRoute';
import type { ProjectSummary } from './types';

const folder = (id: string, name: string): ProjectSummary =>
  ({ id, name, displayPath: `~/work/${name}`, class: 'mine', state: 'open', via: 'person' }) as ProjectSummary;
const project = (id: string, folders: readonly string[], name = id, named = false): ProjectEntity => ({
  id,
  name,
  named,
  made: id.startsWith('e_') ? 'page' : 'companion',
  created: 1,
  folders: folders.map(f => ({ id: f })),
});

const A = 'p_abcdefgh23';
const B = 'p_hostile001';
const E = 'e_k3m9qa2x7d';
const F = 'e_f00000000f';

describe('the projects the page knows', () => {
  it('the registry’s, named after their first folder unless the person named them; then the folders no project holds', () => {
    const shown = shownProjectEntities({
      registry: [project(A, [A], 'repo'), project(E, [A], 'Docs', true), project(F, [])],
      listed: [folder(A, 'repo-renamed'), folder(B, 'hostile')],
      recent: [],
    });
    expect(shown.map(p => [p.id, p.name])).toEqual([
      [A, 'repo-renamed'],
      [E, 'Docs'],
      [F, F],
      [B, 'hostile'],
    ]);
    // One folder in two projects: two projects, nothing merged.
    expect(shown.filter(p => p.folders.some(f => f.id === A)).map(p => p.id)).toEqual([A, E]);
  });

  it('with no registry: the companion’s folders, or the recent list while none is connected, the demo’s beside it', () => {
    expect(
      shownProjectEntities({
        registry: null,
        listed: [folder(A, 'repo')],
        recent: [{ id: B, name: 'b' }],
      }).map(p => p.id),
    ).toEqual([A]);
    expect(
      shownProjectEntities({
        registry: undefined,
        listed: null,
        recent: [
          { id: B, name: 'b' },
          { id: E, name: 'e' },
        ],
      }).map(p => [p.id, p.folders.length]),
    ).toEqual([[B, 1]]);
    expect(
      shownProjectEntities({
        registry: undefined,
        listed: [folder('p_demo0ledgr', 'ledger')],
        recent: [
          { id: B, name: 'b' },
          { id: 'p_demo0ledgr', name: 'ledger' },
        ],
        standInListed: true,
      }).map(p => p.id),
    ).toEqual([B, 'p_demo0ledgr']);
  });

  it('shown projects are the registry’s whoever shows their folders; a demo’s folder no project holds yet follows, as a companion’s does (demo-projects)', () => {
    const shown = shownProjectEntities({
      registry: [project(E, []), project('p_demo0ledgr', ['p_demo0ledgr'], 'ledger-api')],
      listed: [folder('p_demo0ledgr', 'ledger-api'), folder('p_demo0tides', 'tide-tracker')],
      recent: [],
      standInListed: true,
    });
    expect(shown.map(p => [p.id, p.folders.map(f => f.id)])).toEqual([
      [E, []],
      ['p_demo0ledgr', ['p_demo0ledgr']],
      ['p_demo0tides', ['p_demo0tides']],
    ]);
    expect(shown.every(p => !('demo' in p))).toBe(true);
  });
});

describe('an address of the section', () => {
  const registry = [
    project(A, [A], 'repo'),
    project(E, [], 'Docs'),
    project(F, [B, A], 'two'),
    project(B, [B, A], 'b'),
  ];
  const listed = [folder(A, 'repo'), folder(B, 'hostile')];
  const base = (input: Partial<ProjectRouteInput> & { hash: string }): ProjectRouteInput => {
    const route = parseRoute(input.hash);
    return {
      ...(route.project && { project: route.project }),
      ...(route.folder && { folder: route.folder }),
      newProject: route.newProject === true,
      entities: shownProjectEntities({
        registry,
        listed: input.backend === 'none' ? null : listed,
        recent: [],
      }),
      registryRead: true,
      backend: 'companion',
      listed,
      recent: [],
      ...input,
    };
  };
  const show = (input: Partial<ProjectRouteInput> & { hash: string }) => {
    const view = resolveProjectRoute(base(input));
    if (view.show === 'redirect') return view;
    return {
      show: view.show,
      ...('entity' in view && { entity: view.entity.id }),
      ...(view.show === 'folder' && { folder: view.folder.id }),
      ...('folders' in view && { folders: view.folders }),
      ...('gone' in view && { gone: view.gone }),
      ...('detached' in view && { detached: view.detached }),
    };
  };

  it("each address resolves to the folder's page, the parts page, the new project page or home, as the table says", () => {
    const rows: Array<[Partial<ProjectRouteInput> & { hash: string }, ReturnType<typeof show>]> = [
      // A project with a folder, the companion shown: the first folder's page.
      [{ hash: `#/projects/${A}` }, { show: 'folder', entity: A, folder: A }],
      [{ hash: `#/projects/${A}/src%2Fa.ts` }, { show: 'folder', entity: A, folder: A }],
      // Its folders without the companion: the parts.
      [
        { hash: `#/projects/${A}`, backend: 'none', listed: null },
        { show: 'parts', entity: A, folders: 'offline' },
      ],
      // No folder: the parts (the page takes a path off the address).
      [{ hash: `#/projects/${E}` }, { show: 'parts', entity: E, folders: 'none' }],
      [
        { hash: `#/projects/${E}/x`, backend: 'none', listed: null },
        { show: 'parts', entity: E, folders: 'none' },
      ],
      // A first folder not of the project's id (project-parts): that folder's page, whatever the project's id.
      [{ hash: `#/projects/${F}` }, { show: 'folder', entity: F, folder: B }],
      // Several folders, none chosen: the first one's page; the one the address names after `~`.
      [{ hash: `#/projects/${B}` }, { show: 'folder', entity: B, folder: B }],
      [{ hash: `#/projects/${F}~${A}` }, { show: 'folder', entity: F, folder: A }],
      [{ hash: `#/projects/${F}~${A}/src%2Fa.ts` }, { show: 'folder', entity: F, folder: A }],
      // The companion's list not read yet: wait.
      [{ hash: `#/projects/${A}`, listed: null }, { show: 'wait' }],
      // Its first folder not listed now (it is going): the parts.
      [
        { hash: `#/projects/${A}`, listed: [folder(B, 'hostile')] },
        { show: 'parts', entity: A, folders: 'unlisted' },
      ],
      // No one knows it, the companion's list here: home, «not here any more».
      [{ hash: '#/projects/p_unknown01' }, { show: 'home', gone: true }],
      [
        { hash: '#/projects/e_unknown01', backend: 'none', listed: null },
        { show: 'home', gone: true },
      ],
      // The registry not read yet: wait.
      [{ hash: '#/projects/e_unknown01', registryRead: false }, { show: 'wait' }],
      // The section's home, and the new project's page.
      [{ hash: '#/projects' }, { show: 'home' }],
      [{ hash: '#/projects/new' }, { show: 'new' }],
      [{ hash: '#/projects/new?tab=3' }, { show: 'new' }],
    ];
    for (const [input, expected] of rows) expect(show(input), input.hash).toEqual(expected);
  });

  it('an id of a folder some projects hold, no project of its own: the first of them by the recent list', () => {
    const entities: ShownProjectEntity[] = [project(E, ['p_shared0001'], 'Docs'), project(F, ['p_shared0001'], 'two')];
    expect(
      resolveProjectRoute({
        project: 'p_shared0001',
        entities,
        registryRead: true,
        backend: 'companion',
        listed: [folder('p_shared0001', 'shared')],
        recent: [{ id: F, name: 'two' }],
      }),
    ).toEqual({ show: 'redirect', project: F });
  });

  // project-parts §12.1, 12
  it("a second name and a folder of other projects are replaced with the project's address by the rule, the folder and path kept; a project's own id wins", () => {
    const alias = (id: string) => (id === 'e_merged0000' ? F : null);
    expect(show({ hash: `#/projects/e_merged0000~${A}/x`, alias })).toEqual({
      show: 'redirect',
      project: F,
      folder: A,
    });
    expect(show({ hash: '#/projects/e_merged0000', alias })).toEqual({ show: 'redirect', project: F });
    // A folder's id of no project of its own: the project this tab shows, with the folder after `~` (it has several).
    const shared = [project(E, ['p_shared0001'], 'Docs'), project(F, [A, 'p_shared0001'], 'two')];
    const of = (here?: string) =>
      resolveProjectRoute({
        project: 'p_shared0001',
        entities: shared,
        registryRead: true,
        backend: 'companion',
        listed: [folder('p_shared0001', 'shared'), folder(A, 'repo')],
        recent: [{ id: E, name: 'Docs' }],
        ...(here && { here }),
      });
    expect(of(F)).toEqual({ show: 'redirect', project: F, folder: 'p_shared0001' });
    expect(of()).toEqual({ show: 'redirect', project: E });
    // A project's own id wins over a folder of the same id other projects hold.
    expect(show({ hash: `#/projects/${A}` })).toEqual({ show: 'folder', entity: A, folder: A });
  });

  // project-parts §12.1, 13
  it("a detached folder's address is home with its line; a ~ folder not in the project gives the shown one and replaces the address", () => {
    expect(show({ hash: '#/projects/p_detached01', detached: ['p_detached01'] })).toEqual({
      show: 'home',
      detached: 'p_detached01',
    });
    // Not in the project: the one chosen in it last, else the first; one folder: no `~` at all.
    expect(show({ hash: `#/projects/${F}~p_notthere01/x` })).toEqual({ show: 'redirect', project: F, folder: B });
    expect(show({ hash: `#/projects/${F}~p_notthere01`, chosen: () => A })).toEqual({
      show: 'redirect',
      project: F,
      folder: A,
    });
    expect(show({ hash: `#/projects/${A}~${A}` })).toEqual({ show: 'redirect', project: A });
    expect(show({ hash: `#/projects/${E}~${A}` })).toEqual({ show: 'redirect', project: E });
    // No folder in the address: the one chosen last is read first.
    expect(show({ hash: `#/projects/${F}`, chosen: () => undefined })).toEqual({ show: 'wait' });
    expect(show({ hash: `#/projects/${F}`, chosen: () => A })).toEqual({ show: 'folder', entity: F, folder: A });
    expect(show({ hash: `#/projects/${F}`, chosen: () => 'p_notthere01' })).toEqual({
      show: 'folder',
      entity: F,
      folder: B,
    });
  });

  it('a stand-in’s folder opens on the demo, and by its parts (standIn) while the companion shows; a companion’s folder needs the companion while the demo shows', () => {
    const LEDGER = 'p_demo0ledgr';
    const standIn = (id: string) => id === LEDGER;
    const entities = [project(A, [A], 'repo'), project(LEDGER, [LEDGER], 'ledger-api')];
    const at = (id: string, backend: ProjectRouteInput['backend'], connecting = false) => {
      const view = resolveProjectRoute({
        project: id,
        entities,
        registryRead: true,
        backend,
        connecting,
        listed: backend === 'demo' ? [folder(LEDGER, 'ledger-api')] : [folder(A, 'repo')],
        recent: [],
        standIn,
      });
      return view.show === 'parts' ? `parts:${view.folders}` : view.show;
    };
    expect(at(LEDGER, 'demo')).toBe('folder');
    expect(at(A, 'demo')).toBe('parts:offline');
    expect(at(A, 'demo', true)).toBe('wait');
    expect(at(LEDGER, 'companion')).toBe('parts:standIn');
    expect(at(LEDGER, 'companion', true)).toBe('parts:standIn');
    expect(at(A, 'companion')).toBe('folder');
    // Without a stand-in (a build without the demo) the demo's id is a companion's folder like any.
    expect(
      resolveProjectRoute({
        project: LEDGER,
        entities,
        registryRead: true,
        backend: 'none',
        listed: null,
        recent: [],
      }),
    ).toMatchObject({ show: 'parts', folders: 'offline' });
  });

  it('new is a reserved word and never a project', () => {
    expect(parseRoute('#/projects/new')).toEqual({ section: 'projects', newProject: true });
    expect(parseRoute('#/projects/new').project).toBeUndefined();
    expect(parseRoute('#/projects/new?group=4')).toEqual({
      section: 'projects',
      newProject: true,
      newProjectFrom: { group: 4 },
    });
    expect(resolveProjectRoute({ ...base({ hash: '#/projects/new' }), project: 'new', newProject: false })).toEqual({
      show: 'home',
      gone: true,
    });
  });
});

describe('«Show in Projects» from the terminal (D102)', () => {
  it('the project whose panel asked when it holds the folder; else the folder named after itself', () => {
    const entities = [project(A, [A], 'repo'), project(E, [A, B], 'Docs', true), project(F, [B])];
    expect(revealRoute(entities, A, E)).toEqual({ project: E, folder: A });
    expect(revealRoute(entities, A, F)).toEqual({ project: A, folder: A });
    expect(revealRoute(entities, A)).toEqual({ project: A, folder: A });
    expect(revealRoute([], A, E)).toEqual({ project: A, folder: A });
  });

  it('the folder named after itself: the registry’s project of that id, the folder’s rule, or no project', () => {
    const input = (
      entities: readonly ShownProjectEntity[],
      extra: Partial<ProjectRouteInput> = {},
    ): ProjectRouteInput => ({
      project: A,
      folder: A,
      entities,
      registryRead: true,
      backend: 'companion',
      listed: [folder(A, 'repo'), folder(B, 'other')],
      recent: [],
      ...extra,
    });
    // A project of that id with one folder: the same project, the `~` dropped.
    expect(resolveProjectRoute(input([project(A, [A])]))).toEqual({ show: 'redirect', project: A });
    // No project of that id: the folder's rule (the latest recent one holding it).
    expect(resolveProjectRoute(input([project(E, [A, B]), project(F, [A])], { recent: [{ id: F } as never] }))).toEqual(
      { show: 'redirect', project: F },
    );
    // In no project now (taken from every one): the section's line, nothing thrown.
    expect(resolveProjectRoute(input([project(E, [B])], { detached: [A] }))).toEqual({ show: 'home', detached: A });
    expect(resolveProjectRoute(input([project(E, [B])]))).toEqual({ show: 'home', gone: true });
  });
});
