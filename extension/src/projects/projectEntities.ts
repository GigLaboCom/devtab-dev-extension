/**
 * Seam `ProjectEntities` (project-entity, D99 and its supplements) — the projects of this Chrome profile. A project is
 * one thing with an id of its own that never changes; what it holds are its parts: folders of the companion (each a
 * reference by the folder's id — a project may hold several, and one folder may be in several projects), its links,
 * its mark, its tab group, later its settings. All but the folders are kept by the project's id in records of their own
 * (./projectRecords.ts); this registry keeps the project itself: its id, its name, whether the person gave the name,
 * where it was made, when, and the folders it holds. Which parts a page shows is read from what the project has — there
 * is no kind of project.
 *
 * The companion's folders became projects with the same ids (`p_…`): nothing kept by a project's id moved. A project
 * made in the extension has an `e_…` id (./projectId.ts). The registry is built from the recent list the first time
 * (`seed`), and follows the companion's list (`reconcile`): a folder no project holds becomes a project; a project not
 * named by the person follows its first folder's name; a folder the companion no longer lists leaves every project that
 * held it, and a project left with no folder stays when it holds something of its own (`projectEntityKeeps`) and goes
 * otherwise. Nothing takes a folder for one project's: `projectsOfFolder` answers with every project that holds it. The
 * page opens one of a project's folders at a time (project-parts §4.3), any of them, whatever the project's id.
 *
 * The demo's list goes the same way (demo-projects, D100): its folders become projects with their ids, as the
 * companion's do. Each list speaks only for its own folders (`speaksFor`): the companion's never takes away a folder of
 * the stand-in (../projects/standIn.ts), nor the stand-in's one of the companion.
 *
 * The person changes a project's parts (project-parts, D99: «жесткого нет ничего но все гибко» — nothing refuses):
 * a folder is added to any project — one no project holds, one other projects hold (they keep it), by its path —
 * (`addFolder`), taken from one project only (`removeFolder`: held by no project any more, it is `detached` — the
 * companion's next list makes no project of it), put in another place of its list (`moveFolder`); a folder becomes a
 * project of its own (`makeFromFolder`); two projects become one (`merge`: the folders of both, the first's first). A
 * project that goes into another — merged, or a folder-only project taken in with its folder (`absorb`) — leaves its
 * id behind as the other's second name (`aliases`), never given again and never a chain: an address by it leads to
 * the project (`resolve`). Which project a folder's address opens when several hold it is `projectForFolder`'s rule.
 *
 * Kept in chrome.storage.local `projects.entities` (`{ version: 1, projects, detached, aliases }`), each change read, made and written under
 * the Web Lock `devtab-project-entities` (the page's own queue where there are no locks). A record of another version is
 * not read and never written over. No count is limited but by the storage's quota. Nothing goes to chrome.storage.sync
 * or to the companion; no folder's path is kept. A refusal is an answer with its reason, never a rejected promise.
 *
 * Small and without the section's code: the shell reads it for the palette on every page. No DOM, no React.
 */
import { isFolderId, isProjectId, newProjectId } from './projectId';

/** chrome.storage.local key. */
export const PROJECT_ENTITIES_KEY = 'projects.entities';
/** The record's version. A record of another one is not read and never written over. */
export const PROJECT_ENTITIES_VERSION = 1;
/** The Web Lock the pages take turns on to change the record. */
export const PROJECT_ENTITIES_LOCK = 'devtab-project-entities';
/** A project's name, in UTF-16 units: as much as a row of the recent list keeps (./recentProjects.ts). */
export const PROJECT_NAME_MAX = 200;
/** The name «New project» starts with, numbered when taken (`nextProjectName`). */
export const PROJECT_DEFAULT_NAME = 'New project';

/** A folder a project holds: the companion's id of it (`p_…`). */
export interface ProjectFolder {
  readonly id: string;
}

export interface StoredProjectEntity {
  /** The project's id (./projectId.ts `isProjectId`): `p_…` a companion's folder became, `e_…` made here. */
  readonly id: string;
  /** 1 to PROJECT_NAME_MAX units, cleaned. */
  readonly name: string;
  /** The person gave the name: the first folder's name does not change it. */
  readonly named: boolean;
  /** Where the project came from: a companion's folder, or a page of the extension. */
  readonly made: 'companion' | 'page';
  /** When it was made, in ms since the epoch. */
  readonly created: number;
  /** The companion's folders it holds, in the person's order; none — a project without a folder. A folder may be in several. */
  readonly folders: readonly ProjectFolder[];
}

export type ProjectEntity = StoredProjectEntity;

export interface ProjectEntitiesRecord {
  readonly version: typeof PROJECT_ENTITIES_VERSION;
  readonly projects: readonly StoredProjectEntity[];
  /**
   * The folders the person took from the last project that held them (project-parts §4.6), and those of a project
   * removed while they stayed with the companion: no project holds them, and
   * the companion's list makes none of them; they wait in «Folders not in a project». No repeats.
   */
  readonly detached: readonly string[];
  /** A project's second names (project-parts §4.9): an id that went into another project → that project's id. */
  readonly aliases: Readonly<Record<string, string>>;
}

/** Why a change was not made: the storage refusing (its quota among), the record unreadable, the project gone, no name. */
export type ProjectEntityRefusal = 'storage' | 'unreadable' | 'gone' | 'empty';

export type ProjectEntityAnswer = { ok: true; entity: ProjectEntity } | { ok: false; why: ProjectEntityRefusal };

/** `addFolder`'s answer: the project after it, and the folder-only project taken in with the folder, if one was. */
export type ProjectFolderAdded =
  { ok: true; entity: ProjectEntity; absorbed: ProjectEntity | null } | { ok: false; why: ProjectEntityRefusal };

/**
 * `removeFolder`'s answer: the project after it, where the folder stood in its list (for «Undo»), and whether no project
 * holds it now (it went to `detached`).
 */
export type ProjectFolderRemoved =
  { ok: true; entity: ProjectEntity; at: number; detached: boolean } | { ok: false; why: ProjectEntityRefusal };

/** `merge`'s answer: the project that stays, the one that went, and the second names that led to it before. */
export type ProjectEntitiesMerged =
  | { ok: true; entity: ProjectEntity; gone: ProjectEntity; redirected: readonly string[] }
  | { ok: false; why: ProjectEntityRefusal };

/** What decides which project a folder's address opens when several hold it (`projectForFolder`). */
export interface ProjectForFolderHint {
  /** The project the tab shows now: it wins when it holds the folder. */
  here?: string;
  /** The recent projects' ids, the newest first. */
  recent?: readonly string[];
}

/** A folder as the companion lists it: its id and name. */
export interface ListedFolder {
  readonly id: string;
  readonly name: string;
}

export interface ProjectEntitiesReconciled {
  /** The projects that went (no folder left and nothing of their own): their own records go too. */
  readonly removed: readonly string[];
  /** Which project lost which folder, the projects that went among them: those folders' view records go. */
  readonly lostFolders: readonly { readonly project: string; readonly folder: string }[];
}

export interface ProjectEntities {
  /** Every project, in the record's order; null — the record cannot be read. Never rejects. */
  list(): Promise<readonly ProjectEntity[] | null>;
  get(id: string): Promise<ProjectEntity | null>;
  /** A project made here: `e_…`, named by the person, no folder. */
  create(name: string): Promise<ProjectEntityAnswer>;
  /** The person's name; null — the name follows the first folder again (the next list of the companion names it). */
  rename(id: string, name: string | null): Promise<ProjectEntityAnswer>;
  /**
   * The project leaves the registry. `detach` — its folders that stay with the companion: one no project holds now goes
   * to `detached`, so that the next list makes no project of it. Absent: the next list makes one again.
   */
  remove(id: string, options?: { detach?: readonly string[] }): Promise<ProjectEntityAnswer>;
  /**
   * «Undo»: the project back as it was, with the same id — no longer anyone's second name; `aliases` — second names
   * that lead to it again (those that led to it before a merge).
   */
  restore(entity: ProjectEntity, options?: { aliases?: readonly string[] }): Promise<ProjectEntityAnswer>;
  /**
   * project-parts §4.2: the folder at the end of the project's list (`at`: in that place — «Undo» of a removal), also
   * when other projects hold it (they keep it); it leaves `detached`. A folder already there changes nothing. `absorb` —
   * a project that holds nothing but this folder goes, its id this project's second name.
   */
  addFolder(id: string, folder: string, options?: { absorb?: string; at?: number }): Promise<ProjectFolderAdded>;
  /**
   * project-parts §4.6: the folder leaves this project only; held by no project now, it goes to `detached`. A project not
   * named by the person keeps its name when its last folder goes (it becomes the person's).
   */
  removeFolder(id: string, folder: string): Promise<ProjectFolderRemoved>;
  /** project-parts §4.3: the folder to that place of the project's list (clamped); the first is where it opens. */
  moveFolder(id: string, folder: string, to: number): Promise<ProjectEntityAnswer>;
  /**
   * project-parts §4.7: a new project with the folder, named after it (`name`, not the person's): `companion` — «Make a
   * project» of a folder no project holds, the folder's id when no project and no second name has it, else an `e_…`;
   * `page` — «New project with …» of a folder in use, always an `e_…`. The folder leaves `detached`.
   */
  makeFromFolder(folder: string, options: { made: 'companion' | 'page'; name: string }): Promise<ProjectEntityAnswer>;
  /**
   * project-parts §4.8: `from` goes into `into` — the folders of both (`into`'s first, no repeats), `into`'s name; `from`
   * leaves the registry and its id is `into`'s second name, as are the second names that led to it.
   */
  merge(into: string, from: string): Promise<ProjectEntitiesMerged>;
  /** The project an id names now: itself, or the project a second name leads to; null — neither (by the list read last). */
  resolve(id: string): string | null;
  /** The folders no project holds that the person took away (by the record read last). */
  detached(): readonly string[];
  /** project-parts §4.10: the project a folder's address opens, when several hold it (by the list read last); null: none. */
  projectForFolder(folder: string, hint?: ProjectForFolderHint): ProjectEntity | null;
  /** The first time only (no record yet): the recent projects become projects, each holding its folder. */
  seed(recent: readonly { id: string; name: string }[]): Promise<void>;
  /**
   * The companion's list now, or the stand-in's (project-entity §4.3, §4.5; demo-projects §4.2); `keeps` — whether a
   * project left with no folder stays; `speaksFor` — the folders this list speaks for: one it does not, it neither
   * makes a project of nor takes away (absent: every folder).
   */
  reconcile(
    listed: readonly ListedFolder[],
    keeps: (entity: ProjectEntity) => Promise<boolean>,
    speaksFor?: (folder: string) => boolean,
  ): Promise<ProjectEntitiesReconciled>;
  /** Every project that holds the folder, by the list read last (none read yet: none); always a list, never one picked. */
  projectsOfFolder(folder: string): readonly ProjectEntity[];
  /** Calls `listener` with every project whenever the record changes, on any page; returns the undo. */
  watch(listener: (list: readonly ProjectEntity[] | null) => void): () => void;
}

/** One of the fixed phrases the registry may log: never a name, an id or an error. */
export type ProjectEntitiesPhrase = 'read the projects' | 'save the projects' | 'a folder id taken';

const cut = (text: string, max: number): string => {
  if (text.length <= max) return text;
  const code = text.charCodeAt(max - 1);
  return text.slice(0, code >= 0xd800 && code <= 0xdbff ? max - 1 : max);
};

/** A name, cleaned as a link's name is: control characters out, runs of spaces one space, the ends trimmed, cut. */
export const cleanProjectName = (input: string, max = PROJECT_NAME_MAX): string =>
  cut(
    input
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
    max,
  ).trimEnd();

/** The name of a new project: `base`, or the first `base N` from 2 no project has (names compared without case). */
export const nextProjectName = (taken: Iterable<string>, base = PROJECT_DEFAULT_NAME): string => {
  const names = new Set([...taken].map(name => name.toLocaleLowerCase()));
  if (!names.has(base.toLocaleLowerCase())) return base;
  for (let n = 2; ; n++) {
    const name = `${base} ${n}`;
    if (!names.has(name.toLocaleLowerCase())) return name;
  }
};

/**
 * Whether a project holds something of its own, so that it stays when its last folder goes: made here, named by the
 * person, or with links; `extra` — what a later part adds (project-settings: settings of its own). A chosen mark is
 * not its own: it goes with the folder, as before.
 */
export const projectEntityKeeps = (entity: ProjectEntity, links: number, extra = false): boolean =>
  entity.made === 'page' || entity.named || links > 0 || extra;

/** Every project of the list that holds the folder, in the list's order. */
export const projectsOfFolderIn = (list: readonly ProjectEntity[], folder: string): ProjectEntity[] =>
  list.filter(p => p.folders.some(f => f.id === folder));

/** The project an id names in the record: itself, or the one its second name leads to; null — neither. */
export const resolvedIn = (record: Pick<ProjectEntitiesRecord, 'projects' | 'aliases'>, id: string): string | null =>
  record.projects.some(p => p.id === id) ? id : owns(record.aliases, id) ? record.aliases[id]! : null;

/** Whether the record has the key itself (an id is never read off an object's prototype). */
const owns = (record: object, key: string): boolean => Object.prototype.hasOwnProperty.call(record, key);

/**
 * The folder a project's page shows (project-parts §4.3): the one the address names, when the project holds it; else
 * the one chosen in it last (`kept`), when it still holds it; else its first. Undefined: no folder.
 */
export const shownFolderOf = (
  entity: Pick<ProjectEntity, 'folders'>,
  asked: string | undefined,
  kept: string | null | undefined,
): string | undefined => {
  const holds = (folder: string | null | undefined): folder is string =>
    !!folder && entity.folders.some(f => f.id === folder);
  return holds(asked) ? asked : holds(kept) ? kept : entity.folders[0]?.id;
};

/** Names in the language's order of names, the same every time (`localeCompare`, then the id). */
const byName = (a: ProjectEntity, b: ProjectEntity): number =>
  a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || (a.id < b.id ? -1 : 1);

/**
 * The project a folder's address opens when several hold it (project-parts §4.10, a default — never asked): the one the
 * tab shows now, else the one opened last (the recent list), else the one of the folder's id, else the first by name.
 * Null: no project holds it.
 */
export const projectForFolderIn = (
  list: readonly ProjectEntity[],
  folder: string,
  { here, recent = [] }: ProjectForFolderHint = {},
): ProjectEntity | null => {
  const holders = projectsOfFolderIn(list, folder);
  if (holders.length === 0) return null;
  const shown = here === undefined ? undefined : holders.find(p => p.id === here);
  if (shown) return shown;
  for (const id of recent) {
    const opened = holders.find(p => p.id === id);
    if (opened) return opened;
  }
  return holders.find(p => p.id === folder) ?? [...holders].sort(byName)[0]!;
};

/** What merging `from` into `into` makes (project-parts §4.8): said in the dialog before anything changes. */
export interface ProjectMergePlan {
  /** `into`'s folders as they are, then `from`'s it did not hold; `added` — those; `all` — the list after. */
  readonly folders: {
    readonly kept: readonly string[];
    readonly added: readonly string[];
    readonly all: readonly string[];
  };
  /** Links: how many of `from`'s come, how many are there already (the same address), how many do not fit. */
  readonly links: { readonly moving: number; readonly here: number; readonly left: number };
  /** Whose chosen mark the project keeps: `into`'s, `from`'s (into chose none), or none (the mark of `into`'s id). */
  readonly mark: 'into' | 'from' | 'none';
}

/**
 * The plan of a merge (project-parts §4.8), pure: the folders of both, `into`'s first and none twice; the links of both,
 * `into`'s first, an address there already once, past `max` left out and counted; the mark chosen for `into`, else the
 * one chosen for `from`, else none. Nothing refuses: any two projects can be merged.
 */
export const mergeProjectEntities = (
  into: Pick<ProjectEntity, 'folders'>,
  from: Pick<ProjectEntity, 'folders'>,
  parts: {
    links?: { into: readonly { url: string }[]; from: readonly { url: string }[]; max: number };
    marks?: { into: boolean; from: boolean };
  } = {},
): ProjectMergePlan => {
  const kept = into.folders.map(f => f.id);
  const added = from.folders.map(f => f.id).filter(id => !kept.includes(id));
  let moving = 0;
  let here = 0;
  let left = 0;
  if (parts.links) {
    const urls = new Set(parts.links.into.map(l => l.url));
    let count = parts.links.into.length;
    for (const link of parts.links.from) {
      if (urls.has(link.url)) here += 1;
      else if (count >= parts.links.max) left += 1;
      else {
        urls.add(link.url);
        count += 1;
        moving += 1;
      }
    }
  }
  return {
    folders: { kept, added, all: [...kept, ...added] },
    links: { moving, here, left },
    mark: parts.marks?.into ? 'into' : parts.marks?.from ? 'from' : 'none',
  };
};

const EMPTY: ProjectEntitiesRecord = { version: PROJECT_ENTITIES_VERSION, projects: [], detached: [], aliases: {} };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A row as this version reads it, or null: a bad id or name drops it; fields it does not know are kept. */
const entityOf = (raw: unknown): StoredProjectEntity | null => {
  if (!isObject(raw) || !isProjectId(raw.id) || typeof raw.name !== 'string') return null;
  const name = cleanProjectName(raw.name, PROJECT_NAME_MAX);
  if (!name) return null;
  const seen = new Set<string>();
  const folders: ProjectFolder[] = [];
  for (const folder of Array.isArray(raw.folders) ? raw.folders : []) {
    if (!isObject(folder) || !isFolderId(folder.id) || seen.has(folder.id)) continue;
    seen.add(folder.id);
    folders.push({ id: folder.id });
  }
  return {
    ...raw,
    id: raw.id,
    name,
    named: raw.named === true,
    made: raw.made === 'page' ? 'page' : 'companion',
    created: typeof raw.created === 'number' && Number.isFinite(raw.created) ? raw.created : 0,
    folders,
  };
};

/**
 * The second names as they may stand (project-parts §5): each leads to a project of the registry — a chain is followed
 * to its end, one that leads nowhere (or round) is dropped — and none is a project's own id.
 */
const aliasesOf = (raw: Readonly<Record<string, string>>, projects: ReadonlySet<string>): Record<string, string> => {
  const aliases: Record<string, string> = {};
  for (const from of Object.keys(raw)) {
    if (projects.has(from)) continue;
    let to = raw[from];
    const seen = new Set([from]);
    while (to !== undefined && !projects.has(to) && !seen.has(to)) {
      seen.add(to);
      to = raw[to];
    }
    if (to !== undefined && projects.has(to)) aliases[from] = to;
  }
  return aliases;
};

/** The detached folders as they may stand: none twice, none a project holds. */
const detachedOf = (raw: readonly string[], projects: readonly StoredProjectEntity[]): string[] => {
  const held = new Set(projects.flatMap(p => p.folders.map(f => f.id)));
  return [...new Set(raw)].filter(id => !held.has(id));
};

/** A record with its second names and detached folders as they may stand after its projects changed. */
const settled = (record: ProjectEntitiesRecord): ProjectEntitiesRecord => ({
  ...record,
  detached: detachedOf(record.detached, record.projects),
  aliases: aliasesOf(record.aliases, new Set(record.projects.map(p => p.id))),
});

/**
 * The stored record as this version reads it. No record: none yet, an empty registry. Null: a record of another version
 * or shape — read as none and never written over. A row with a bad id, a repeated id or no name is dropped; a folder
 * of another shape or repeated in its project is dropped; the same folder in two projects is two projects' part. A
 * second name that leads to no project is dropped, a chain of them made one step; a detached folder a project holds is
 * not detached.
 */
export const projectEntitiesOf = (raw: unknown): ProjectEntitiesRecord | null => {
  if (raw === undefined) return EMPTY;
  if (!isObject(raw) || raw.version !== PROJECT_ENTITIES_VERSION || !Array.isArray(raw.projects)) return null;
  const ids = new Set<string>();
  const projects: StoredProjectEntity[] = [];
  for (const row of raw.projects) {
    const entity = entityOf(row);
    if (!entity || ids.has(entity.id)) continue;
    ids.add(entity.id);
    projects.push(entity);
  }
  const detached = Array.isArray(raw.detached) ? raw.detached.filter(isFolderId) : [];
  const aliases: Record<string, string> = {};
  if (isObject(raw.aliases))
    for (const [from, to] of Object.entries(raw.aliases)) if (isProjectId(from) && isProjectId(to)) aliases[from] = to;
  return settled({ version: PROJECT_ENTITIES_VERSION, projects, detached, aliases });
};

const same = (a: ProjectEntitiesRecord, b: ProjectEntitiesRecord): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The registry the first time: each recent project of a folder's id holds that folder; nothing else is made. */
export const seededProjectEntities = (
  recent: readonly { id: string; name: string }[],
  now: number,
): ProjectEntitiesRecord => {
  const seen = new Set<string>();
  const projects: StoredProjectEntity[] = [];
  for (const { id, name } of recent) {
    if (!isFolderId(id) || seen.has(id)) continue;
    seen.add(id);
    projects.push({
      id,
      name: cleanProjectName(name, PROJECT_NAME_MAX) || id,
      named: false,
      made: 'companion',
      created: now,
      folders: [{ id }],
    });
  }
  return { ...EMPTY, projects };
};

/** Every folder: a list that speaks for all of them (the companion's where nothing stands in for it). */
const EVERY_FOLDER = (): boolean => true;

/**
 * The projects that hold folders and would hold none once the folders the list no longer names leave them — only the
 * folders it speaks for can leave.
 */
export const projectEntitiesLosingAll = (
  record: ProjectEntitiesRecord,
  listed: readonly ListedFolder[],
  speaksFor: (folder: string) => boolean = EVERY_FOLDER,
): ProjectEntity[] => {
  const known = new Set(listed.map(f => f.id));
  return record.projects.filter(p => p.folders.length > 0 && p.folders.every(f => speaksFor(f.id) && !known.has(f.id)));
};

export interface ReconcileProjectEntities {
  record: ProjectEntitiesRecord;
  removed: string[];
  lostFolders: { project: string; folder: string }[];
  /** How many folders became projects of a new id, their own being another project's second name. */
  taken: number;
}

/**
 * The registry after the companion's list (project-entity §4.3 п. 2, §4.5): every project drops the folders no longer
 * listed — a project left with none stays without a folder when `keeps` says so, and goes otherwise; every project not
 * named by the person takes its first folder's name; a listed folder some projects hold makes no new one; one no project
 * holds goes back to the end of the project of its id, or becomes a project of its id — of a new id when that one is
 * another project's second name (`aliases`). A folder the person detached (`detached`) is left alone. The list speaks
 * only for the folders `speaksFor` says (demo-projects §4.2: the stand-in's, or the companion's): another one it
 * neither takes away nor makes a project of. Pure.
 */
export const reconcileProjectEntities = (
  record: ProjectEntitiesRecord,
  listed: readonly ListedFolder[],
  keeps: (entity: ProjectEntity) => boolean,
  make: { now: number; newId: (taken: (id: string) => boolean) => string },
  speaksFor: (folder: string) => boolean = EVERY_FOLDER,
): ReconcileProjectEntities => {
  const names = new Map<string, string>();
  for (const folder of listed)
    if (isFolderId(folder.id) && speaksFor(folder.id) && !names.has(folder.id))
      names.set(folder.id, cleanProjectName(folder.name, PROJECT_NAME_MAX) || folder.id);
  const gone = (folder: string): boolean => speaksFor(folder) && !names.has(folder);
  const removed: string[] = [];
  const lostFolders: { project: string; folder: string }[] = [];
  const projects: StoredProjectEntity[] = [];
  for (const project of record.projects) {
    const folders = project.folders.filter(f => !gone(f.id));
    if (folders.length === project.folders.length) {
      projects.push(project);
      continue;
    }
    for (const folder of project.folders)
      if (gone(folder.id)) lostFolders.push({ project: project.id, folder: folder.id });
    if (folders.length === 0 && !keeps(project)) removed.push(project.id);
    else projects.push({ ...project, folders });
  }
  const held = new Set(projects.flatMap(p => p.folders.map(f => f.id)));
  const detached = new Set(record.detached);
  let taken = 0;
  for (const [id, name] of names) {
    if (held.has(id) || detached.has(id)) continue;
    held.add(id);
    const at = projects.findIndex(p => p.id === id);
    if (at >= 0) {
      const own = projects[at]!;
      projects[at] = { ...own, folders: [...own.folders, { id }] };
      continue;
    }
    const aliased = id in record.aliases;
    if (aliased) taken += 1;
    const used = new Set([...projects.map(p => p.id), ...Object.keys(record.aliases)]);
    projects.push({
      id: aliased ? make.newId(candidate => used.has(candidate)) : id,
      name,
      named: false,
      made: 'companion',
      created: make.now,
      folders: [{ id }],
    });
  }
  // A name the person did not give follows the project's first folder.
  const followed = projects.map(project => {
    const first = project.named ? undefined : project.folders[0];
    const name = first ? names.get(first.id) : undefined;
    return name !== undefined && name !== project.name ? { ...project, name } : project;
  });
  // A detached folder the list no longer names is gone from the companion: nothing waits for it (project-parts §4.15).
  const stillDetached = record.detached.filter(id => !gone(id));
  return {
    record: settled({ ...record, projects: followed, detached: stillDetached }),
    removed,
    lostFolders,
    taken,
  };
};

/** What the person's name for a new project becomes, or null when nothing is left of it. */
const personName = (name: string): string | null => cleanProjectName(name, PROJECT_NAME_MAX) || null;

/** The second names after `from` went into `into`: `from` leads there, and so does every one that led to `from`. */
const redirected = (aliases: Readonly<Record<string, string>>, from: string, into: string): Record<string, string> => {
  const next: Record<string, string> = {};
  for (const [id, to] of Object.entries(aliases)) next[id] = to === from ? into : to;
  next[from] = into;
  return next;
};

/** One change to the record: the record after it (null — no write) and the answer. */
interface Step<T> {
  next: ProjectEntitiesRecord | null;
  answer: T;
}

const refused = (why: ProjectEntityRefusal): { ok: false; why: ProjectEntityRefusal } => ({ ok: false, why });

/** The pure steps every implementation takes, over the record read in its turn. */
const steps = (now: () => number, random: (bytes: Uint8Array) => Uint8Array) => ({
  create(record: ProjectEntitiesRecord, given: string): Step<ProjectEntityAnswer> {
    const name = personName(given);
    if (!name) return { next: null, answer: refused('empty') };
    const used = new Set([...record.projects.map(p => p.id), ...Object.keys(record.aliases)]);
    const entity: ProjectEntity = {
      id: newProjectId(random, id => used.has(id)),
      name,
      named: true,
      made: 'page',
      created: now(),
      folders: [],
    };
    return { next: { ...record, projects: [...record.projects, entity] }, answer: { ok: true, entity } };
  },
  rename(record: ProjectEntitiesRecord, id: string, given: string | null): Step<ProjectEntityAnswer> {
    const at = record.projects.findIndex(p => p.id === id);
    if (at < 0) return { next: null, answer: refused('gone') };
    const before = record.projects[at]!;
    let entity: ProjectEntity;
    if (given === null) entity = { ...before, named: false };
    else {
      const name = personName(given);
      if (!name) return { next: null, answer: refused('empty') };
      entity = { ...before, name, named: true };
    }
    const projects = [...record.projects];
    projects[at] = entity;
    return { next: { ...record, projects }, answer: { ok: true, entity } };
  },
  remove(record: ProjectEntitiesRecord, id: string, detach: readonly string[] = []): Step<ProjectEntityAnswer> {
    const entity = record.projects.find(p => p.id === id);
    if (!entity) return { next: null, answer: refused('gone') };
    const projects = record.projects.filter(p => p.id !== id);
    const left = entity.folders.map(f => f.id).filter(folder => detach.includes(folder));
    return {
      next: { ...record, projects, detached: detachedOf([...record.detached, ...left], projects) },
      answer: { ok: true, entity },
    };
  },
  restore(
    record: ProjectEntitiesRecord,
    given: ProjectEntity,
    aliases: readonly string[] = [],
  ): Step<ProjectEntityAnswer> {
    const entity = entityOf(given);
    if (!entity) return { next: null, answer: refused('gone') };
    const at = record.projects.findIndex(p => p.id === entity.id);
    const projects = at < 0 ? [...record.projects, entity] : record.projects.map((p, i) => (i === at ? entity : p));
    // Its own id is no second name any more; the second names that led to it before lead to it again.
    const named: Record<string, string> = { ...record.aliases };
    delete named[entity.id];
    for (const id of aliases) if (isProjectId(id) && id !== entity.id && owns(named, id)) named[id] = entity.id;
    return { next: settled({ ...record, projects, aliases: named }), answer: { ok: true, entity } };
  },
  addFolder(
    record: ProjectEntitiesRecord,
    id: string,
    folder: string,
    options: { absorb?: string; at?: number },
  ): Step<ProjectFolderAdded> {
    const at = record.projects.findIndex(p => p.id === id);
    const before = record.projects[at];
    if (!before || !isFolderId(folder)) return { next: null, answer: refused('gone') };
    // A project with nothing but this folder (none, or this one) goes into this one, if it is still so.
    const absorbed =
      options.absorb !== undefined && options.absorb !== id
        ? (record.projects.find(p => p.id === options.absorb && p.folders.every(f => f.id === folder)) ?? null)
        : null;
    let folders = before.folders;
    if (!folders.some(f => f.id === folder)) {
      const more: ProjectFolder[] = [...folders];
      const place = options.at === undefined ? more.length : Math.max(0, Math.min(options.at, more.length));
      more.splice(place, 0, { id: folder });
      folders = more;
    }
    const entity: ProjectEntity = { ...before, folders };
    let projects = record.projects.map((p, i) => (i === at ? entity : p));
    let aliases = record.aliases;
    if (absorbed) {
      projects = projects.filter(p => p.id !== absorbed.id);
      aliases = redirected(aliases, absorbed.id, id);
    }
    const detached = record.detached.filter(d => d !== folder);
    return {
      next: settled({ ...record, projects, detached, aliases }),
      answer: { ok: true, entity, absorbed },
    };
  },
  removeFolder(record: ProjectEntitiesRecord, id: string, folder: string): Step<ProjectFolderRemoved> {
    const at = record.projects.findIndex(p => p.id === id);
    const before = record.projects[at];
    const place = before ? before.folders.findIndex(f => f.id === folder) : -1;
    if (!before || place < 0) return { next: null, answer: refused('gone') };
    const folders = before.folders.filter(f => f.id !== folder);
    // Its last folder gone, a name the person did not give would follow nothing: it becomes the person's (§4.6 п. 4).
    const entity: ProjectEntity = { ...before, folders, ...(folders.length === 0 && { named: true }) };
    const projects = record.projects.map((p, i) => (i === at ? entity : p));
    const held = projects.some(p => p.folders.some(f => f.id === folder));
    const detached = held ? record.detached : [...record.detached.filter(d => d !== folder), folder];
    return {
      next: settled({ ...record, projects, detached }),
      answer: { ok: true, entity, at: place, detached: !held },
    };
  },
  moveFolder(record: ProjectEntitiesRecord, id: string, folder: string, to: number): Step<ProjectEntityAnswer> {
    const at = record.projects.findIndex(p => p.id === id);
    const before = record.projects[at];
    const from = before ? before.folders.findIndex(f => f.id === folder) : -1;
    if (!before || from < 0) return { next: null, answer: refused('gone') };
    const folders = [...before.folders];
    const [moved] = folders.splice(from, 1);
    folders.splice(Math.max(0, Math.min(to, folders.length)), 0, moved!);
    const entity: ProjectEntity = { ...before, folders };
    return {
      next: { ...record, projects: record.projects.map((p, i) => (i === at ? entity : p)) },
      answer: { ok: true, entity },
    };
  },
  makeFromFolder(
    record: ProjectEntitiesRecord,
    folder: string,
    made: 'companion' | 'page',
    given: string,
  ): Step<ProjectEntityAnswer> {
    if (!isFolderId(folder)) return { next: null, answer: refused('gone') };
    const used = new Set([...record.projects.map(p => p.id), ...Object.keys(record.aliases)]);
    const id = made === 'companion' && !used.has(folder) ? folder : newProjectId(random, taken => used.has(taken));
    const entity: ProjectEntity = {
      id,
      name: personName(given) ?? folder,
      named: false,
      made,
      created: now(),
      folders: [{ id: folder }],
    };
    return {
      next: settled({
        ...record,
        projects: [...record.projects, entity],
        detached: record.detached.filter(d => d !== folder),
      }),
      answer: { ok: true, entity },
    };
  },
  merge(record: ProjectEntitiesRecord, into: string, from: string): Step<ProjectEntitiesMerged> {
    const at = record.projects.findIndex(p => p.id === into);
    const kept = record.projects[at];
    const gone = record.projects.find(p => p.id === from);
    if (!kept || !gone || into === from) return { next: null, answer: refused('gone') };
    const plan = mergeProjectEntities(kept, gone);
    const entity: ProjectEntity = { ...kept, folders: plan.folders.all.map(id => ({ id })) };
    const projects = record.projects.flatMap((p, i) => (i === at ? [entity] : p.id === from ? [] : [p]));
    const before = Object.keys(record.aliases).filter(id => record.aliases[id] === from);
    return {
      next: settled({ ...record, projects, aliases: redirected(record.aliases, from, into) }),
      answer: { ok: true, entity, gone, redirected: before },
    };
  },
  reconcile(
    record: ProjectEntitiesRecord,
    listed: readonly ListedFolder[],
    keeps: (entity: ProjectEntity) => boolean,
    speaksFor?: (folder: string) => boolean,
  ): Step<ProjectEntitiesReconciled & { taken: number }> {
    const done = reconcileProjectEntities(
      record,
      listed,
      keeps,
      { now: now(), newId: taken => newProjectId(random, taken) },
      speaksFor,
    );
    return {
      next: done.record,
      answer: { removed: done.removed, lostFolders: done.lostFolders, taken: done.taken },
    };
  },
});

const NOT_RECONCILED = { removed: [], lostFolders: [] } as const;

/** What the stored registry needs: chrome.storage.local's promise form, and what it is told with. */
export interface ProjectEntitiesDeps {
  area: Pick<chrome.storage.StorageArea, 'get' | 'set'>;
  onChanged?: Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;
  /** One change at a time; absent: the Web Lock, or the page's own queue. */
  serially?: <T>(work: () => Promise<T>) => Promise<T>;
  now?: () => number;
  random?: (bytes: Uint8Array) => Uint8Array;
  /** The registry's fixed phrases (`ProjectEntitiesPhrase`); absent: nothing is logged. */
  warn?: (phrase: ProjectEntitiesPhrase) => void;
}

/**
 * The registry over an area of chrome.storage.local's shape: one record, each change read, made and written in one
 * turn — the Web Lock shared by every page of the extension, or the page's own queue without locks.
 */
export const storedProjectEntities = (deps: () => ProjectEntitiesDeps | null): ProjectEntities => {
  let queue: Promise<unknown> = Promise.resolve();
  // The record read or heard last, for `projectsOfFolder`, `resolve`, `detached` and `projectForFolder`.
  let lastRecord: ProjectEntitiesRecord = EMPTY;
  const turn = <T>(found: ProjectEntitiesDeps, work: () => Promise<T>): Promise<T> => {
    if (found.serially) return found.serially(work);
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
    if (locks) return locks.request(PROJECT_ENTITIES_LOCK, work) as Promise<T>;
    const next = queue.then(work, work);
    queue = next.catch(() => undefined);
    return next;
  };
  const read = async (found: ProjectEntitiesDeps): Promise<{ raw: unknown; record: ProjectEntitiesRecord | null }> => {
    const raw = (await found.area.get(PROJECT_ENTITIES_KEY))[PROJECT_ENTITIES_KEY];
    const record = projectEntitiesOf(raw);
    if (record === null) found.warn?.('read the projects');
    else lastRecord = record;
    return { raw, record };
  };
  /** Reads, changes and writes the record in its turn; `fail` answers what could not be done. */
  const change = <T>(
    work: (record: ProjectEntitiesRecord, mine: ReturnType<typeof steps>, raw: unknown) => Promise<Step<T>> | Step<T>,
    fail: (why: 'storage' | 'unreadable') => T,
  ): Promise<T> => {
    const found = deps();
    if (!found) return Promise.resolve(fail('storage'));
    const mine = steps(found.now ?? Date.now, found.random ?? (bytes => crypto.getRandomValues(bytes)));
    return turn(found, async () => {
      const { raw, record } = await read(found);
      if (record === null) return fail('unreadable');
      const { next, answer } = await work(record, mine, raw);
      if (next === null || same(next, record)) return answer;
      try {
        // Refused — the storage's quota (QUOTA_BYTES) or another reason: said as one, `storage`.
        await found.area.set({ [PROJECT_ENTITIES_KEY]: next });
      } catch {
        found.warn?.('save the projects');
        return fail('storage');
      }
      lastRecord = next;
      return answer;
    }).catch(() => {
      found.warn?.('save the projects');
      return fail('storage');
    });
  };
  const answerOf = (why: 'storage' | 'unreadable'): ProjectEntityAnswer => refused(why);
  const list = async (): Promise<readonly ProjectEntity[] | null> => {
    const found = deps();
    if (!found) return null;
    try {
      return (await read(found)).record?.projects ?? null;
    } catch {
      return null;
    }
  };
  return {
    list,
    get: async id => (await list())?.find(p => p.id === id) ?? null,
    create: name => change((record, mine) => mine.create(record, name), answerOf),
    rename: (id, name) => change((record, mine) => mine.rename(record, id, name), answerOf),
    remove: (id, options) => change((record, mine) => mine.remove(record, id, options?.detach), answerOf),
    restore: (entity, options) => change((record, mine) => mine.restore(record, entity, options?.aliases), answerOf),
    addFolder: (id, folder, options = {}) =>
      change<ProjectFolderAdded>((record, mine) => mine.addFolder(record, id, folder, options), refused),
    removeFolder: (id, folder) =>
      change<ProjectFolderRemoved>((record, mine) => mine.removeFolder(record, id, folder), refused),
    moveFolder: (id, folder, to) => change((record, mine) => mine.moveFolder(record, id, folder, to), answerOf),
    makeFromFolder: (folder, { made, name }) =>
      change((record, mine) => mine.makeFromFolder(record, folder, made, name), answerOf),
    merge: (into, from) => change<ProjectEntitiesMerged>((record, mine) => mine.merge(record, into, from), refused),
    resolve: id => resolvedIn(lastRecord, id),
    detached: () => lastRecord.detached,
    projectForFolder: (folder, hint) => projectForFolderIn(lastRecord.projects, folder, hint),
    seed: recent =>
      change(
        (_record, _mine, raw) => ({
          next: raw === undefined ? seededProjectEntities(recent, (deps()?.now ?? Date.now)()) : null,
          answer: undefined,
        }),
        () => undefined,
      ),
    reconcile: (listed, keeps, speaksFor) =>
      change<ProjectEntitiesReconciled>(
        async (record, mine) => {
          const kept = new Set<string>();
          for (const entity of projectEntitiesLosingAll(record, listed, speaksFor))
            if (await keeps(entity).catch(() => true)) kept.add(entity.id);
          const { next, answer } = mine.reconcile(record, listed, entity => kept.has(entity.id), speaksFor);
          if (answer.taken > 0) deps()?.warn?.('a folder id taken');
          return { next, answer: { removed: answer.removed, lostFolders: answer.lostFolders } };
        },
        () => NOT_RECONCILED,
      ),
    projectsOfFolder: folder => projectsOfFolderIn(lastRecord.projects, folder),
    watch(listener) {
      const found = deps();
      if (!found?.onChanged) return () => undefined;
      const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area?: string): void => {
        if (area !== undefined && area !== 'local') return;
        const changed = changes[PROJECT_ENTITIES_KEY];
        if (!changed) return;
        const record = projectEntitiesOf(changed.newValue);
        if (record) lastRecord = record;
        listener(record?.projects ?? null);
      };
      found.onChanged.addListener(onChanged);
      return () => found.onChanged?.removeListener(onChanged);
    },
  };
};

/** chrome.storage.local of the page, read when called; `warn` takes the registry's fixed phrases. */
export const chromeProjectEntities = (warn?: (phrase: ProjectEntitiesPhrase) => void): ProjectEntities =>
  storedProjectEntities(() =>
    typeof chrome !== 'undefined' && chrome.storage?.local
      ? { area: chrome.storage.local, onChanged: chrome.storage.onChanged, ...(warn && { warn }) }
      : null,
  );

/**
 * The page's memory: the tests, and a host without the extension's storage. `start` — the projects it begins with (a
 * record of its own: it is seeded already).
 */
export const memoryProjectEntities = (
  start: readonly ProjectEntity[] = [],
  options: { now?: () => number; random?: (bytes: Uint8Array) => Uint8Array } = {},
): ProjectEntities & { readonly record: () => ProjectEntitiesRecord } => {
  let record: ProjectEntitiesRecord = { ...EMPTY, projects: [...start] };
  let seeded = start.length > 0;
  const listeners = new Set<(list: readonly ProjectEntity[] | null) => void>();
  const mine = steps(options.now ?? Date.now, options.random ?? (bytes => crypto.getRandomValues(bytes)));
  const apply = <T>(step: Step<T>): T => {
    if (step.next && !same(step.next, record)) {
      record = step.next;
      seeded = true;
      for (const listener of listeners) listener(record.projects);
    }
    return step.answer;
  };
  return {
    record: () => record,
    list: () => Promise.resolve(record.projects),
    get: id => Promise.resolve(record.projects.find(p => p.id === id) ?? null),
    create: name => Promise.resolve(apply(mine.create(record, name))),
    rename: (id, name) => Promise.resolve(apply(mine.rename(record, id, name))),
    remove: (id, options) => Promise.resolve(apply(mine.remove(record, id, options?.detach))),
    restore: (entity, options) => Promise.resolve(apply(mine.restore(record, entity, options?.aliases))),
    addFolder: (id, folder, options = {}) => Promise.resolve(apply(mine.addFolder(record, id, folder, options))),
    removeFolder: (id, folder) => Promise.resolve(apply(mine.removeFolder(record, id, folder))),
    moveFolder: (id, folder, to) => Promise.resolve(apply(mine.moveFolder(record, id, folder, to))),
    makeFromFolder: (folder, { made, name }) => Promise.resolve(apply(mine.makeFromFolder(record, folder, made, name))),
    merge: (into, from) => Promise.resolve(apply(mine.merge(record, into, from))),
    resolve: id => resolvedIn(record, id),
    detached: () => record.detached,
    projectForFolder: (folder, hint) => projectForFolderIn(record.projects, folder, hint),
    seed(recent) {
      if (!seeded) {
        seeded = true;
        apply({ next: seededProjectEntities(recent, (options.now ?? Date.now)()), answer: undefined });
      }
      return Promise.resolve();
    },
    async reconcile(listed, keeps, speaksFor) {
      const kept = new Set<string>();
      for (const entity of projectEntitiesLosingAll(record, listed, speaksFor))
        if (await keeps(entity).catch(() => true)) kept.add(entity.id);
      const { removed, lostFolders } = apply(mine.reconcile(record, listed, entity => kept.has(entity.id), speaksFor));
      return { removed, lostFolders };
    },
    projectsOfFolder: folder => projectsOfFolderIn(record.projects, folder),
    watch(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
};
