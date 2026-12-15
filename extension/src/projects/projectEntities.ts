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
 * otherwise. Nothing takes a folder for one project's: `projectsOfFolder` answers with every project that holds it. In
 * this task the page opens the files of a project's first folder, and only when its id is the project's own
 * (`openedFolder`) — every project a companion's folder became.
 *
 * The demo's list goes the same way (demo-projects, D100): its folders become projects with their ids, as the
 * companion's do. Each list speaks only for its own folders (`speaksFor`): the companion's never takes away a folder of
 * the stand-in (../projects/standIn.ts), nor the stand-in's one of the companion.
 *
 * Kept in chrome.storage.local `projects.entities` (`{ version: 1, projects, detached, aliases }`; `detached` and
 * `aliases` are project-parts' fields, read and written back as they were), each change read, made and written under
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
  /** project-parts: the folders the person detached; read and written back as they were. */
  readonly detached: readonly string[];
  /** project-parts: a merged project's id → the project it went into; read and written back as they were. */
  readonly aliases: Readonly<Record<string, string>>;
}

/** Why a change was not made: the storage refusing (its quota among), the record unreadable, the project gone, no name. */
export type ProjectEntityRefusal = 'storage' | 'unreadable' | 'gone' | 'empty';

export type ProjectEntityAnswer = { ok: true; entity: ProjectEntity } | { ok: false; why: ProjectEntityRefusal };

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
  remove(id: string): Promise<ProjectEntityAnswer>;
  /** «Undo»: the project back as it was, with the same id. */
  restore(entity: ProjectEntity): Promise<ProjectEntityAnswer>;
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

/**
 * The folder whose files the project's page opens in this task: its first, and only when its id is the project's own
 * (every project a companion's folder became) — the page's parts call the companion and keep the project's records by
 * one id, so the companion is never called with an `e_…` id; null — none here (project-parts opens any folder).
 */
export const openedFolder = (entity: ProjectEntity): ProjectFolder | null => {
  const first = entity.folders[0];
  return first && first.id === entity.id ? first : null;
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
 * The stored record as this version reads it. No record: none yet, an empty registry. Null: a record of another version
 * or shape — read as none and never written over. A row with a bad id, a repeated id or no name is dropped; a folder
 * of another shape or repeated in its project is dropped; the same folder in two projects is two projects' part.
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
  return { version: PROJECT_ENTITIES_VERSION, projects, detached, aliases };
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
  return { record: { ...record, projects: followed }, removed, lostFolders, taken };
};

/** What the person's name for a new project becomes, or null when nothing is left of it. */
const personName = (name: string): string | null => cleanProjectName(name, PROJECT_NAME_MAX) || null;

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
  remove(record: ProjectEntitiesRecord, id: string): Step<ProjectEntityAnswer> {
    const entity = record.projects.find(p => p.id === id);
    if (!entity) return { next: null, answer: refused('gone') };
    return {
      next: { ...record, projects: record.projects.filter(p => p.id !== id) },
      answer: { ok: true, entity },
    };
  },
  restore(record: ProjectEntitiesRecord, given: ProjectEntity): Step<ProjectEntityAnswer> {
    const entity = entityOf(given);
    if (!entity) return { next: null, answer: refused('gone') };
    const at = record.projects.findIndex(p => p.id === entity.id);
    const projects = at < 0 ? [...record.projects, entity] : record.projects.map((p, i) => (i === at ? entity : p));
    return { next: { ...record, projects }, answer: { ok: true, entity } };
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
  // The list read or heard last, for `projectsOfFolder`.
  let last: readonly ProjectEntity[] = [];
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
    else last = record.projects;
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
      last = next.projects;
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
    remove: id => change((record, mine) => mine.remove(record, id), answerOf),
    restore: entity => change((record, mine) => mine.restore(record, entity), answerOf),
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
    projectsOfFolder: folder => projectsOfFolderIn(last, folder),
    watch(listener) {
      const found = deps();
      if (!found?.onChanged) return () => undefined;
      const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area?: string): void => {
        if (area !== undefined && area !== 'local') return;
        const changed = changes[PROJECT_ENTITIES_KEY];
        if (!changed) return;
        const list = projectEntitiesOf(changed.newValue)?.projects ?? null;
        if (list) last = list;
        listener(list);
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
    remove: id => Promise.resolve(apply(mine.remove(record, id))),
    restore: entity => Promise.resolve(apply(mine.restore(record, entity))),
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
