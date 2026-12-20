/**
 * The toolbar menu's list of every project (popup-all-projects, D101; popup-open-project, D103): the popup's view becomes
 * the list (./projectList.ts) of every project of the registry (chrome.storage.local `projects.entities`, project-entity)
 * and of the recent list — the recent ones first, then the others by name, as the shell's palette places them
 * (src/app/shell/useProjectPlaces.ts `placedProjects`; allProjects.test.ts holds the two together) —, each with its
 * mark, and a field to search them. Two items show it, each with what choosing a project does:
 *
 *   «All projects…»        open        the project, as a row of the menu opens it (./openProject.ts); the tab the menu
 *                                      was opened on stays as it was. Last of the menu's projects, when there are more
 *                                      of them than its rows
 *   «Save this tab to a project…» (`tab-to-project`), the menu's own action on this tab, when there is one and a
 *   project; each row says its state:
 *                          save        `activeTab` held and the address can be kept, groups off: the address as a link
 *                                      (./projectOpenTab.ts)
 *                          add         groups on, nothing to save: the tab into the project's group of its window, made
 *                                      when there is none (./projectTabGroup.ts) — «Add this tab to a project…»
 *                          addAndSave  both: grouped, then saved where the address is not kept yet and the list has
 *                                      room; the project of the tab's group is only saved — «… and save it…»
 *
 * The registry is read when the menu opens — its ids and names, as project-entity reads its record, by a reader of this
 * module's own: the registry's module is a chunk shared with the main page, whole, and the menu has a byte budget
 * (Check 16) —; the links and the marks when the list opens. Nothing is written but what the person chose. The demo's
 * projects are rows of the registry as any (D100): nothing here names them (Check 19).
 *
 * Only relative imports of plain modules: no React, nothing of the main page.
 */
import { POPUP_TEXT } from './text';
import { isProjectId } from '../projects/projectId';
import { PROJECT_LINKS_MAX } from '../projects/projectLinks/store';
import { projectMarkIconPath, projectMarkOf } from '../projects/projectMark';
import { projectTabGroupTitle } from '../projects/projectTabGroup/wire';
import type { ProjectMarks } from '../projects/projectMarks';
import type { ProjectOpenTabState } from '../projects/projectOpenTab/offer';
import type { RecentProjects } from '../projects/recentProjects';
import type { MenuItem } from './items';
import type { ProjectOpenTabSaving } from './projectOpenTab';
import type { ProjectTabGroupPicking } from './projectTabGroup';

/** «All projects…»: the menu's `data-item`. */
export const ALL_PROJECTS_ITEM = 'all-projects';
/** «Save this tab to a project…» and its words with groups: the menu's `data-item`. */
export const TAB_TO_PROJECT_ITEM = 'tab-to-project';

export interface AllProjectsProject {
  readonly id: string;
  readonly name: string;
}

/** The recent ones first, in their order, then the registry's others by name: the palette's `placedProjects`. */
export const allProjectsOrder = (
  entities: readonly AllProjectsProject[] | null,
  recent: readonly AllProjectsProject[],
): AllProjectsProject[] => {
  const known = new Map((entities ?? []).map(p => [p.id, p]));
  const first = recent.map(r => ({ id: r.id, name: known.get(r.id)?.name ?? r.name }));
  const taken = new Set(first.map(p => p.id));
  const others = (entities ?? [])
    .filter(p => !taken.has(p.id))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || (a.id < b.id ? -1 : 1))
    .map(p => ({ id: p.id, name: p.name }));
  return [...first, ...others];
};

/** The registry's key and version (project-entity's; allProjects.test.ts holds them to its module's). */
export const ALL_PROJECTS_REGISTRY_KEY = 'projects.entities';
const REGISTRY_VERSION = 1;
/** A project's name, in UTF-16 units, as the registry keeps it. */
const NAME_MAX = 200;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A name cleaned as the registry cleans it: control characters out, runs of spaces one, the ends trimmed, cut. */
const cleanName = (input: string): string => {
  const text = input
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= NAME_MAX) return text;
  const code = text.charCodeAt(NAME_MAX - 1);
  return text.slice(0, code >= 0xd800 && code <= 0xdbff ? NAME_MAX - 1 : NAME_MAX).trimEnd();
};

/**
 * The registry's projects, their ids and names, read as project-entity reads its record (`projectEntitiesOf`; the test
 * holds the two to one table): no record — none yet; another version or shape — null; a row with a bad id, no name or
 * an id seen before — left out.
 */
export const allProjectsOfRegistry = (raw: unknown): AllProjectsProject[] | null => {
  if (raw === undefined) return [];
  if (!isObject(raw) || raw.version !== REGISTRY_VERSION || !Array.isArray(raw.projects)) return null;
  const seen = new Set<string>();
  const out: AllProjectsProject[] = [];
  for (const row of raw.projects) {
    if (!isObject(row) || !isProjectId(row.id) || typeof row.name !== 'string') continue;
    const name = cleanName(row.name);
    if (!name || seen.has(row.id)) continue;
    seen.add(row.id);
    out.push({ id: row.id, name });
  }
  return out;
};

export interface AllProjectsReadDeps {
  area: Pick<chrome.storage.StorageArea, 'get'>;
  recent: Pick<RecentProjects, 'list'>;
}

/** Every project in the list's order; the registry unreadable or absent — the recent ones alone. Never rejects. */
export const readAllProjects = async (deps: AllProjectsReadDeps): Promise<AllProjectsProject[]> => {
  const [raw, recent] = await Promise.all([
    deps.area.get(ALL_PROJECTS_REGISTRY_KEY).then(
      (found): unknown => found?.[ALL_PROJECTS_REGISTRY_KEY],
      () => undefined,
    ),
    deps.recent.list().catch(() => []),
  ]);
  return allProjectsOrder(allProjectsOfRegistry(raw), recent);
};

/** What the menu can do with the tab it was opened on. */
export type AllProjectsTabAction = 'save' | 'add' | 'addAndSave';
/** What choosing a row of the list does: open the project, or the menu's action on the tab. */
export type AllProjectsAction = 'open' | AllProjectsTabAction;

/** The menu's action on this tab, from what it can do there; null — nothing, and no «Save this tab to a project…». */
export const allProjectsAction = (saving: boolean, grouping: boolean): AllProjectsTabAction | null =>
  saving ? (grouping ? 'addAndSave' : 'save') : grouping ? 'add' : null;

/** current: the tab's group is the project's; here: its group is in the tab's window; saved, full: as the menu's rows. */
export type AllProjectsHint = 'current' | 'here' | 'saved' | 'full';

export interface AllProjectsRow {
  readonly id: string;
  readonly name: string;
  /** What choosing it does; none — the row is shown and never chosen. */
  readonly open: boolean;
  readonly group: boolean;
  readonly save: boolean;
  /** The link's state, where the action saves. */
  readonly state?: ProjectOpenTabState;
  readonly hints: readonly AllProjectsHint[];
}

export interface AllProjectsRowsInput {
  readonly action: AllProjectsAction;
  readonly projects: readonly AllProjectsProject[];
  /** Each project's link state (the actions that save); a project not here counts as one with room. */
  readonly states: ReadonlyMap<string, ProjectOpenTabState>;
  /** The project of the tab's group, or null (the actions that group). */
  readonly current: string | null;
  /** The projects whose groups are in the tab's window. */
  readonly here: ReadonlySet<string>;
}

/** One row per project, in their order: what choosing it does and what it says. */
export const allProjectsRows = (input: AllProjectsRowsInput): AllProjectsRow[] =>
  input.projects.map(({ id, name }) => {
    // Opening: every project, nothing to say about the tab.
    if (input.action === 'open') return { id, name, open: true, group: false, save: false, hints: [] };
    const grouping = input.action !== 'save';
    const saving = input.action !== 'add';
    const state = saving ? (input.states.get(id) ?? 'save') : undefined;
    const current = grouping && id === input.current;
    const hints: AllProjectsHint[] = [];
    if (current) hints.push('current');
    else if (grouping && input.here.has(id)) hints.push('here');
    if (state === 'saved' || state === 'full') hints.push(state);
    return {
      id,
      name,
      open: false,
      group: grouping && !current,
      save: state === 'save',
      ...(state !== undefined && { state }),
      hints,
    };
  });

export const allProjectsChosen = (row: AllProjectsRow): boolean => row.open || row.group || row.save;

/** The words of the list's heading. */
export const allProjectsHeading = (action: AllProjectsAction): string =>
  action === 'open'
    ? POPUP_TEXT.allProjectsOpen
    : action === 'save'
      ? POPUP_TEXT.allProjectsSave
      : action === 'add'
        ? POPUP_TEXT.allProjectsAdd
        : POPUP_TEXT.allProjectsAddAndSave;

/** The words of the menu's item that saves the tab to a project, by its action. */
export const tabToProjectTitle = (action: AllProjectsTabAction): string =>
  action === 'save'
    ? POPUP_TEXT.tabToProjectSave
    : action === 'add'
      ? POPUP_TEXT.tabToProjectAdd
      : POPUP_TEXT.tabToProjectAddAndSave;

/** A state's words, short, after the name. */
export const allProjectsHint = (hint: AllProjectsHint): string =>
  hint === 'current'
    ? POPUP_TEXT.allProjectsCurrent
    : hint === 'here'
      ? POPUP_TEXT.allProjectsHere
      : hint === 'saved'
        ? POPUP_TEXT.allProjectsSaved
        : POPUP_TEXT.allProjectsFull;

/** What choosing the row does, in the words of a project's row of the menu (the row's tooltip). */
export const allProjectsTitle = (row: AllProjectsRow): string => {
  const name = projectTabGroupTitle(row.name);
  if (row.group && row.save) return POPUP_TEXT.projectOpenTabAddAndSave(name);
  if (row.group) return POPUP_TEXT.projectTabGroupAdd(name);
  if (row.save) return POPUP_TEXT.projectOpenTabSave(name);
  if (row.state === 'saved') return POPUP_TEXT.projectOpenTabSaved(name);
  if (row.state === 'full') return POPUP_TEXT.projectOpenTabFull(name, PROJECT_LINKS_MAX);
  return name;
};

/** Folded for the search: no case, no diacritics. */
const fold = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();

/** The search: the name holds what was typed, its ends trimmed, without case or diacritics; nothing typed — every name. */
export const allProjectsMatch = (query: string): ((name: string) => boolean) => {
  const wanted = fold(query.trim());
  return name => wanted === '' || fold(name).includes(wanted);
};

export interface AllProjectsListRow extends AllProjectsRow {
  /** The address of its mark's picture in the package. */
  readonly icon: string;
}

/** What the list's view draws and does. */
export interface AllProjectsList {
  readonly action: AllProjectsAction;
  readonly rows: readonly AllProjectsListRow[];
  /** Does what the row says; resolves when it is done. Never rejects. */
  choose(row: AllProjectsRow): Promise<void>;
}

export interface AllProjectsMenuDeps {
  /** Every project, as `readAllProjects` read them when the menu opened. */
  readonly projects: readonly AllProjectsProject[];
  /** How many of them the menu shows as rows to open (./openProject.ts): «All projects…» is there for the others. */
  readonly rows: number;
  /** Opens a project as a row of the menu does (./openProject.ts). Never rejects. */
  open(project: string): Promise<unknown>;
  /** Saving the tab (./projectOpenTab.ts); absent — nothing to save here. */
  readonly saving?: ProjectOpenTabSaving;
  /** Putting the tab into a group (./projectTabGroup.ts); absent — groups off here. */
  readonly picking?: ProjectTabGroupPicking;
  readonly marks: Pick<ProjectMarks, 'getMany'>;
  /** Shows the list in the popup (./projectList.ts), from the item `item` (its `data-item`), which Back returns to. */
  show(list: AllProjectsList, item: string): void;
}

/** The list, its states and marks read now. */
export const allProjectsList = async (
  deps: AllProjectsMenuDeps,
  action: AllProjectsAction,
): Promise<AllProjectsList> => {
  const { saving, picking } = deps;
  const ids = deps.projects.map(p => p.id);
  const none = new Map<string, never>();
  const [states, chosen] = await Promise.all([
    action !== 'open' && action !== 'add' && saving ? saving.states(ids) : Promise.resolve(none),
    deps.marks.getMany(ids).catch(() => none),
  ]);
  const rows = allProjectsRows({
    action,
    projects: deps.projects,
    states,
    current: picking?.current ?? null,
    here: picking?.here ?? new Set(),
  }).map(row => ({
    ...row,
    icon: projectMarkIconPath(projectMarkOf({ id: row.id, name: row.name }, chosen.get(row.id))),
  }));
  return {
    action,
    rows,
    choose: async row => {
      if (row.open) await deps.open(row.id);
      if (row.group) await picking?.add(row.id);
      if (row.save) await saving?.save(row.id);
    },
  };
};

/** An item that keeps the popup open and shows the list for `action`. */
const listItem = (deps: AllProjectsMenuDeps, id: string, title: () => string, action: AllProjectsAction): MenuItem => ({
  id,
  get title() {
    return title();
  },
  keepsOpen: true,
  open: async () => deps.show(await allProjectsList(deps, action), id),
});

/**
 * «All projects…»: last of the menu's projects, when there are more of them than its rows — or null. Chosen, the popup
 * stays and shows the list; a row opens its project.
 */
export const allProjectsItem = (deps: AllProjectsMenuDeps): MenuItem | null =>
  deps.projects.length > deps.rows ? listItem(deps, ALL_PROJECTS_ITEM, () => POPUP_TEXT.allProjects, 'open') : null;

/**
 * «Save this tab to a project…» («Add this tab to a project…», «… and save it…» with groups): the only way the menu
 * saves the tab it was opened on or puts it into a group — when it can do either, and there is a project. Chosen, the
 * popup stays and shows the list; a row does the action to its project.
 */
export const tabToProjectItem = (deps: AllProjectsMenuDeps): MenuItem | null => {
  const action = allProjectsAction(deps.saving !== undefined, deps.picking !== undefined);
  if (!action || deps.projects.length === 0) return null;
  return listItem(deps, TAB_TO_PROJECT_ITEM, () => tabToProjectTitle(action), action);
};
