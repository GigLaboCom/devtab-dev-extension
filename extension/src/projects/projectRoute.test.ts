/**
 * What the Projects section shows for its address (./projectRoute.ts, project-entity §4.6): a table of addresses, and the
 * projects the page knows — the registry's, the folders it takes next, the demo's.
 */
import { resolveProjectRoute, shownProjectEntities } from './projectRoute';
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
  it('the registry’s, named after their first folder unless the person named them; then the folders no project holds; then the demo’s', () => {
    const shown = shownProjectEntities({
      registry: [project(A, [A], 'repo'), project(E, [A], 'Docs', true), project(F, [])],
      listed: [folder(A, 'repo-renamed'), folder(B, 'hostile')],
      recent: [],
      demo: null,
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

  it('with no registry: the companion’s folders, or the recent list while none is connected; the demo’s marked', () => {
    expect(
      shownProjectEntities({
        registry: null,
        listed: [folder(A, 'repo')],
        recent: [{ id: B, name: 'b' }],
        demo: null,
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
        demo: null,
      }).map(p => [p.id, p.folders.length]),
    ).toEqual([[B, 1]]);
    const demo = shownProjectEntities({
      registry: [project(E, [])],
      listed: null,
      recent: [],
      demo: [folder('p_demo0ledgr', 'ledger')],
    });
    expect(demo.map(p => [p.id, !!p.demo])).toEqual([
      [E, false],
      ['p_demo0ledgr', true],
    ]);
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
      newProject: route.newProject === true,
      entities: shownProjectEntities({
        registry,
        listed: input.backend === 'none' ? null : listed,
        recent: [],
        demo: null,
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
    return {
      show: view.show,
      ...('entity' in view && { entity: view.entity.id }),
      ...('folder' in view && { folder: view.folder.id }),
      ...('folders' in view && { folders: view.folders }),
      ...('gone' in view && { gone: view.gone }),
      ...('id' in view && { id: view.id }),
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
      // A first folder not of the project's id: the parts, never the companion called with an e_ id.
      [{ hash: `#/projects/${F}` }, { show: 'parts', entity: F, folders: 'newer' }],
      // Several folders, the first its own: the first folder's page.
      [{ hash: `#/projects/${B}` }, { show: 'folder', entity: B, folder: B }],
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
    ).toEqual({ show: 'other', id: F });
  });

  it('the demo’s projects open on the demo; a registry’s project with a folder needs the companion while the demo shows', () => {
    const entities = shownProjectEntities({
      registry: [project(A, [A], 'repo')],
      listed: null,
      recent: [],
      demo: [folder('p_demo0ledgr', 'ledger')],
    });
    const at = (id: string) =>
      resolveProjectRoute({
        project: id,
        entities,
        registryRead: true,
        backend: 'demo',
        listed: [folder('p_demo0ledgr', 'ledger')],
        recent: [],
      }).show;
    expect(at('p_demo0ledgr')).toBe('folder');
    expect(at(A)).toBe('parts');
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
