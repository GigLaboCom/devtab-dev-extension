/**
 * The toolbar menu's list of every project (./allProjects.ts, popup-all-projects §4, popup-open-project §4.3–§4.4): which
 * projects and in what order, the action on this tab, when «All projects…» and «Save this tab to a project…» are there,
 * each row's state and words, the search, and what a choice does — open, save, group — over the stores in memory and
 * fakes of the menu's seams.
 */
import {
  ALL_PROJECTS_ITEM,
  ALL_PROJECTS_REGISTRY_KEY,
  allProjectsAction,
  allProjectsChosen,
  allProjectsHeading,
  allProjectsHint,
  allProjectsItem,
  allProjectsList,
  allProjectsMatch,
  allProjectsOfRegistry,
  allProjectsOrder,
  allProjectsRows,
  allProjectsTitle,
  readAllProjects,
  TAB_TO_PROJECT_ITEM,
  tabToProjectItem,
  tabToProjectTitle,
} from './allProjects';
import { placedProjects } from '@src/app/shell/useProjectPlaces';
import { PROJECT_ENTITIES_KEY, PROJECT_ENTITIES_VERSION, projectEntitiesOf } from '@src/projects/projectEntities';
import { PROJECT_LINKS_MAX } from '@src/projects/projectLinks/store';
import { projectMarkIconPath, projectMarkOf } from '@src/projects/projectMark';
import { memoryProjectMarks } from '@src/projects/projectMarks';
import { memoryRecentProjects } from '@src/projects/recentProjects';
import { describe, expect, it, vi } from 'vitest';
import type { AllProjectsList, AllProjectsMenuDeps, AllProjectsProject } from './allProjects';
import type { ProjectOpenTabSaving } from './projectOpenTab';
import type { ProjectTabGroupPicking } from './projectTabGroup';
import type { ProjectEntity } from '@src/projects/projectEntities';
import type { ProjectOpenTabState } from '@src/projects/projectOpenTab/offer';

const entity = (id: string, name: string, over: Partial<ProjectEntity> = {}): ProjectEntity => ({
  id,
  name,
  named: false,
  made: 'page',
  created: 1,
  folders: [],
  ...over,
});

const REPO = { id: 'p_abcdefgh23', name: 'repo' };
const DOCS = { id: 'e_docs000001', name: 'Docs' };
const API = { id: 'e_api0000001', name: 'api-gateway' };
const ZED = { id: 'e_zed0000001', name: 'zebra' };
const ACCENT = { id: 'e_accent0001', name: 'Éclair' };
const BILL = { id: 'e_bill000001', name: 'billing' };
const CORE = { id: 'e_core000001', name: 'core' };

const project = (n: number): AllProjectsProject => ({
  id: `e_proj${String(n).padStart(6, '0')}`,
  name: `project ${n}`,
});

describe('which projects the list shows, and in what order', () => {
  it('the recent ones first in their order, then the registry’s others by name — the same as the palette’s', () => {
    const entities = [
      entity(ZED.id, ZED.name),
      entity(API.id, API.name),
      entity(REPO.id, 'repo (renamed)', { made: 'companion', folders: [{ id: REPO.id }] }),
      entity(ACCENT.id, ACCENT.name),
      entity('e_same000002', 'same'),
      entity('e_same000001', 'Same'),
      entity(DOCS.id, DOCS.name),
    ];
    const recent = [DOCS, REPO, { id: 'e_notyet0001', name: 'not in the registry yet' }];
    const order = allProjectsOrder(entities, recent);
    expect(order).toEqual(placedProjects(entities, recent));
    expect(order.map(p => p.name)).toEqual([
      'Docs',
      'repo (renamed)',
      'not in the registry yet',
      'api-gateway',
      'Éclair',
      'Same',
      'same',
      'zebra',
    ]);
    // No registry: the recent ones alone, as the palette.
    expect(allProjectsOrder(null, recent)).toEqual(placedProjects(null, recent));
  });

  it('reads the registry’s ids and names as project-entity reads its record — one table for both readers', () => {
    expect(ALL_PROJECTS_REGISTRY_KEY).toBe(PROJECT_ENTITIES_KEY);
    const long = `${'n'.repeat(199)}\u{1F600}tail`;
    const records: unknown[] = [
      undefined,
      null,
      [],
      'text',
      { version: 2, projects: [entity(API.id, API.name)] },
      { version: PROJECT_ENTITIES_VERSION },
      { version: PROJECT_ENTITIES_VERSION, projects: {} },
      { version: PROJECT_ENTITIES_VERSION, projects: [] },
      {
        version: PROJECT_ENTITIES_VERSION,
        projects: [
          entity(API.id, API.name),
          entity(API.id, 'the same id again'),
          { id: 'x_notanid0001', name: 'bad id' },
          { id: 'e_noname00001' },
          { id: 'e_blank000001', name: ' \t\n ' },
          { id: 'e_blank000001', name: 'after a blank one' },
          { id: 'e_spaced00001', name: '  tab\there\u0007  and   spaces ' },
          { id: 'e_long0000001', name: long },
          'not a row',
          [API.id, API.name],
          entity(REPO.id, REPO.name, { made: 'companion', folders: [{ id: REPO.id }], extra: true } as never),
        ],
        detached: [],
        aliases: {},
      },
    ];
    for (const raw of records)
      expect(allProjectsOfRegistry(raw)).toEqual(
        projectEntitiesOf(raw)?.projects.map(({ id, name }) => ({ id, name })) ?? null,
      );
    expect(allProjectsOfRegistry(records.at(-1))!.map(p => p.name)).toEqual([
      'api-gateway',
      'after a blank one',
      'tab here and spaces',
      'n'.repeat(199),
      'repo',
    ]);
  });

  it('reads the registry and the recent list once; a registry of another version, an error or none — the recent ones alone', async () => {
    const recent = memoryRecentProjects([DOCS]);
    const record = { version: 1, projects: [entity(API.id, API.name), entity(DOCS.id, DOCS.name)], detached: [] };
    const get = vi.fn(async (key: string) => ({ [key]: record }));
    expect(await readAllProjects({ area: { get } as never, recent })).toEqual([DOCS, API]);
    expect(get).toHaveBeenCalledWith(PROJECT_ENTITIES_KEY);
    const other = vi.fn(async (key: string) => ({ [key]: { version: 2, projects: [entity(API.id, API.name)] } }));
    expect(await readAllProjects({ area: { get: other } as never, recent })).toEqual([DOCS]);
    const failing = vi.fn(async () => Promise.reject(new Error('storage')));
    expect(await readAllProjects({ area: { get: failing } as never, recent })).toEqual([DOCS]);
    const empty = vi.fn(async () => ({}));
    expect(await readAllProjects({ area: { get: empty } as never, recent })).toEqual([DOCS]);
  });
});

describe('the menu’s two items: «All projects…» to open, «Save this tab to a project…» to save', () => {
  const picking = (over: Partial<ProjectTabGroupPicking> = {}): ProjectTabGroupPicking => ({
    current: null,
    here: new Set(),
    add: vi.fn(async () => 'grouped' as const),
    ...over,
  });
  const saving = (states: Record<string, ProjectOpenTabState> = {}): ProjectOpenTabSaving => ({
    states: vi.fn(async (ids: readonly string[]) => new Map(ids.map(id => [id, states[id] ?? 'save'] as const))),
    save: vi.fn(async () => undefined),
  });
  const deps = (over: Partial<AllProjectsMenuDeps>): AllProjectsMenuDeps => ({
    projects: [],
    rows: 5,
    open: vi.fn(async () => undefined),
    marks: memoryProjectMarks(),
    show: vi.fn(),
    ...over,
  });
  const five = [1, 2, 3, 4, 5].map(project);

  it('the tab’s action: save, add or both, by what the menu can do on this tab; nothing — none', () => {
    expect(allProjectsAction(true, false)).toBe('save');
    expect(allProjectsAction(false, true)).toBe('add');
    expect(allProjectsAction(true, true)).toBe('addAndSave');
    expect(allProjectsAction(false, false)).toBeNull();
  });

  it('«All projects…» only when there are more projects than the menu’s rows to open — whatever the tab allows', () => {
    expect(allProjectsItem(deps({ projects: five }))).toBeNull();
    expect(allProjectsItem(deps({ projects: five, saving: saving(), picking: picking() }))).toBeNull();
    const item = allProjectsItem(deps({ projects: [...five, project(6)] }))!;
    expect(item.id).toBe(ALL_PROJECTS_ITEM);
    expect(item.title).toBe('All projects…');
    expect(item.keepsOpen).toBe(true);
    expect(item.disabled).toBeUndefined();
    expect(item.opens).toBeUndefined();
    // Fewer rows shown: what they leave out brings it.
    expect(allProjectsItem(deps({ projects: [REPO, DOCS], rows: 1 }))).not.toBeNull();
    expect(allProjectsItem(deps({ projects: [], rows: 0 }))).toBeNull();
  });

  it('«Save this tab to a project…» says the action, whenever there is one and a project; nothing to do — none', () => {
    expect(tabToProjectItem(deps({ projects: [REPO] }))).toBeNull();
    expect(tabToProjectItem(deps({ projects: [], saving: saving(), picking: picking() }))).toBeNull();
    const save = tabToProjectItem(deps({ projects: [REPO], saving: saving() }))!;
    expect([save.id, save.title, save.keepsOpen]).toEqual([TAB_TO_PROJECT_ITEM, 'Save this tab to a project…', true]);
    expect(tabToProjectItem(deps({ projects: five, picking: picking() }))!.title).toBe('Add this tab to a project…');
    expect(tabToProjectItem(deps({ projects: five, saving: saving(), picking: picking() }))!.title).toBe(
      'Add this tab to a project and save it…',
    );
    expect(tabToProjectTitle('save')).toBe('Save this tab to a project…');
  });

  it('«Save this tab to a project…» chosen: the states and the marks read now, the list shown from it', async () => {
    const show = vi.fn();
    const keep = saving({ [DOCS.id]: 'saved' });
    const marks = memoryProjectMarks([[API.id, { colour: 'green', letter: 'Q' }]]);
    const item = tabToProjectItem(deps({ projects: [DOCS, API], saving: keep, marks, show }))!;
    await item.open({} as never);
    expect(keep.states).toHaveBeenCalledWith([DOCS.id, API.id]);
    const [list, from] = show.mock.calls[0]! as [AllProjectsList, string];
    expect(from).toBe(TAB_TO_PROJECT_ITEM);
    expect(list.action).toBe('save');
    expect(list.rows.map(r => [r.id, r.open, r.save, r.hints, r.icon])).toEqual([
      [DOCS.id, false, false, ['saved'], projectMarkIconPath(projectMarkOf(DOCS))],
      [API.id, false, true, [], projectMarkIconPath(projectMarkOf(API, { colour: 'green', letter: 'Q' }))],
    ]);
  });

  it('«All projects…» chosen: every project to open, no states read, none said, none never chosen; the heading', async () => {
    const show = vi.fn();
    const keep = saving({ [DOCS.id]: 'saved' });
    const here = picking({ here: new Set([API.id]), current: DOCS.id });
    const item = allProjectsItem(deps({ projects: [DOCS, API, ZED], rows: 2, saving: keep, picking: here, show }))!;
    await item.open({} as never);
    expect(keep.states).not.toHaveBeenCalled();
    const [list, from] = show.mock.calls[0]! as [AllProjectsList, string];
    expect(from).toBe(ALL_PROJECTS_ITEM);
    expect(list.action).toBe('open');
    expect(
      list.rows.map(r => [r.id, r.open, r.group, r.save, r.hints, allProjectsChosen(r), allProjectsTitle(r)]),
    ).toEqual([
      [DOCS.id, true, false, false, [], true, 'Docs'],
      [API.id, true, false, false, [], true, 'api-gateway'],
      [ZED.id, true, false, false, [], true, 'zebra'],
    ]);
    expect(allProjectsHeading('open')).toBe('Open a project');
  });
});

describe('each row: what choosing it does, and what it says', () => {
  const states = new Map<string, ProjectOpenTabState>([
    [DOCS.id, 'saved'],
    [API.id, 'full'],
  ]);
  const projects = [REPO, DOCS, API, BILL, CORE];

  it('saving: a row with room saves; «Saved already» and «Full» are shown and never chosen', () => {
    const rows = allProjectsRows({ action: 'save', projects, states, current: REPO.id, here: new Set([BILL.id]) });
    expect(rows.map(r => [r.id, r.group, r.save, r.state, r.hints, allProjectsChosen(r)])).toEqual([
      [REPO.id, false, true, 'save', [], true],
      [DOCS.id, false, false, 'saved', ['saved'], false],
      [API.id, false, false, 'full', ['full'], false],
      [BILL.id, false, true, 'save', [], true],
      [CORE.id, false, true, 'save', [], true],
    ]);
    expect(rows.map(allProjectsTitle)).toEqual([
      'Save this tab to repo',
      'Saved to Docs already',
      `api-gateway keeps ${PROJECT_LINKS_MAX.toLocaleString('en')} links at most`,
      'Save this tab to billing',
      'Save this tab to core',
    ]);
  });

  it('groups: every project but the tab’s own group’s; a group in the window is said', () => {
    const rows = allProjectsRows({ action: 'add', projects, states, current: REPO.id, here: new Set([BILL.id]) });
    expect(rows.map(r => [r.id, r.group, r.save, r.state, r.hints, allProjectsChosen(r)])).toEqual([
      [REPO.id, false, false, undefined, ['current'], false],
      [DOCS.id, true, false, undefined, [], true],
      [API.id, true, false, undefined, [], true],
      [BILL.id, true, false, undefined, ['here'], true],
      [CORE.id, true, false, undefined, [], true],
    ]);
    expect(rows.map(allProjectsTitle)).toEqual([
      'repo',
      'Add this tab to Docs',
      'Add this tab to api-gateway',
      'Add this tab to billing',
      'Add this tab to core',
    ]);
  });

  it('both: grouped and saved where it can be; the tab’s own group’s project only saved; nothing to do — never chosen', () => {
    const own = new Map<string, ProjectOpenTabState>([...states, [REPO.id, 'save']]);
    const rows = allProjectsRows({
      action: 'addAndSave',
      projects,
      states: own,
      current: REPO.id,
      here: new Set([BILL.id]),
    });
    expect(rows.map(r => [r.id, r.group, r.save, r.hints, allProjectsChosen(r)])).toEqual([
      [REPO.id, false, true, ['current'], true],
      [DOCS.id, true, false, ['saved'], true],
      [API.id, true, false, ['full'], true],
      [BILL.id, true, true, ['here'], true],
      [CORE.id, true, true, [], true],
    ]);
    expect(rows.map(allProjectsTitle)).toEqual([
      'Save this tab to repo',
      'Add this tab to Docs',
      'Add this tab to api-gateway',
      'Add this tab to billing and save it',
      'Add this tab to core and save it',
    ]);
    const saved = allProjectsRows({
      action: 'addAndSave',
      projects: [REPO],
      states: new Map([[REPO.id, 'saved']]),
      current: REPO.id,
      here: new Set(),
    });
    expect(saved.map(r => [r.hints, allProjectsChosen(r), allProjectsTitle(r)])).toEqual([
      [['current', 'saved'], false, 'Saved to repo already'],
    ]);
  });

  it('a project without a state counts as one with room; a name with control characters is shown as symbols', () => {
    const odd = { id: 'e_odd0000001', name: 'tab\there' };
    const [row] = allProjectsRows({
      action: 'save',
      projects: [odd],
      states: new Map(),
      current: null,
      here: new Set(),
    });
    expect(row!.save).toBe(true);
    expect(allProjectsTitle(row!)).toBe('Save this tab to tab␉here');
  });

  it('the heading and the states’ words', () => {
    expect([allProjectsHeading('save'), allProjectsHeading('add'), allProjectsHeading('addAndSave')]).toEqual([
      'Save this tab to a project',
      'Add this tab to a project',
      'Add this tab to a project and save it',
    ]);
    expect((['current', 'here', 'saved', 'full'] as const).map(allProjectsHint)).toEqual([
      'This tab’s group',
      'Group in this window',
      'Saved already',
      'Full',
    ]);
  });
});

describe('the search', () => {
  it('a part of the name, without case or diacritics, its ends trimmed; nothing typed — every name', () => {
    const names = ['Éclair', 'eclipse', 'Docs', 'api-gateway', 'Straße'];
    const found = (query: string) => names.filter(allProjectsMatch(query));
    expect(found('')).toEqual(names);
    expect(found('   ')).toEqual(names);
    expect(found('ecl')).toEqual(['Éclair', 'eclipse']);
    expect(found(' ÉCL ')).toEqual(['Éclair', 'eclipse']);
    expect(found('GATE')).toEqual(['api-gateway']);
    expect(found('straße')).toEqual(['Straße']);
    expect(found('nothing')).toEqual([]);
  });
});

describe('what a choice does', () => {
  const setUp = (action: 'save' | 'add' | 'addAndSave', current: string | null = null) => {
    const order: string[] = [];
    const saving: ProjectOpenTabSaving = {
      states: async ids => new Map(ids.map(id => [id, id === DOCS.id ? 'saved' : 'save'] as const)),
      save: vi.fn(async (id: string) => void order.push(`save ${id}`)),
    };
    const picking: ProjectTabGroupPicking = {
      current,
      here: new Set(),
      add: vi.fn(async (id: string) => {
        order.push(`group ${id}`);
        return 'grouped' as const;
      }),
    };
    const deps: AllProjectsMenuDeps = {
      projects: [REPO, DOCS, API],
      rows: 5,
      open: vi.fn(async (id: string) => void order.push(`open ${id}`)),
      ...(action !== 'add' && { saving }),
      ...(action !== 'save' && { picking }),
      marks: memoryProjectMarks(),
      show: vi.fn(),
    };
    return { deps, order, saving, picking };
  };
  const row = (list: AllProjectsList, id: string) => list.rows.find(r => r.id === id)!;

  it('saving: the address to that project, nothing grouped', async () => {
    const { deps, order } = setUp('save');
    const list = await allProjectsList(deps, 'save');
    await list.choose(row(list, API.id));
    expect(order).toEqual([`save ${API.id}`]);
  });

  it('groups: the tab into that project’s group (the queue makes one when the window has none), nothing saved', async () => {
    const { deps, order } = setUp('add');
    const list = await allProjectsList(deps, 'add');
    await list.choose(row(list, API.id));
    expect(order).toEqual([`group ${API.id}`]);
  });

  it('both: grouped first, then saved; a project with the address only grouped; the tab’s own group’s project only saved', async () => {
    const { deps, order } = setUp('addAndSave', REPO.id);
    const list = await allProjectsList(deps, 'addAndSave');
    await list.choose(row(list, API.id));
    await list.choose(row(list, DOCS.id));
    await list.choose(row(list, REPO.id));
    expect(order).toEqual([`group ${API.id}`, `save ${API.id}`, `group ${DOCS.id}`, `save ${REPO.id}`]);
  });

  it('opening: that project, as a row of the menu opens it — the tab neither saved nor grouped, whatever it allows', async () => {
    const { deps, order } = setUp('addAndSave', REPO.id);
    const list = await allProjectsList(deps, 'open');
    await list.choose(row(list, REPO.id));
    await list.choose(row(list, DOCS.id));
    expect(order).toEqual([`open ${REPO.id}`, `open ${DOCS.id}`]);
  });
});
