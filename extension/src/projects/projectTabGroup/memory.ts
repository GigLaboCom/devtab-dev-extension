/**
 * Seam `ProjectTabGroupMemory` (project-tab-group §5.2): the service worker's memory of the projects' tab groups, for
 * the browser's session — which group is whose project, how it became one, what the extension wrote as its title and
 * colour (null: the person's — never written again), and which project came forward last in each window. In
 * chrome.storage.session `projectTabGroup.groups`, as group and window ids end with the session (and with a reload or
 * an update of the extension).
 *
 * Only the worker's queue writes it, whole, one `set` at a time — one writer, no race; the start page in a group reads
 * it (and hears it change). Never in it: a tab's id, an address, a page's title, an icon, the title or colour of a group
 * the person made — only the project's name the extension itself wrote as a title.
 *
 * Read: not an object, or another version — an empty memory; a group whose record has one field of another shape is
 * dropped whole; fields it does not know are not read. A bad record is not wiped when read: the next write replaces it.
 *
 * No DOM and no React: the service worker and the start page load it.
 */
import { isProjectId } from '../projectId';
import { PROJECT_MARK_COLOURS } from '../projectMark';
import type { ProjectMarkColour } from '../projectMark';

/** chrome.storage.session key. */
export const PROJECT_TAB_GROUP_MEMORY_KEY = 'projectTabGroup.groups';
/** The record's version. */
export const PROJECT_TAB_GROUP_MEMORY_VERSION = 1;
/** Groups remembered at most; past it, the oldest go first. */
export const PROJECT_TAB_GROUP_MEMORY_MAX = 200;
/** Windows whose project came forward, remembered at most. */
export const PROJECT_TAB_GROUP_WINDOWS_MAX = 50;
/** A title is kept up to this many characters. */
export const PROJECT_TAB_GROUP_TITLE_MAX = 1_000;

/**
 * How a group became a project's: `made` by the worker's queue, taken at its `anchor` (a tab of ours that was given
 * its group for the project), a `guess` (its title and colour exactly the project's), or `adopted` — a group of the
 * person's made a new project's on the page «New project» (project-from-open-tabs §4.4). The same behaviour for each;
 * «Reopen project» counts every one but `made` as a group from before, with tabs the links' memory may not know.
 */
export type ProjectTabGroupHow = 'made' | 'anchor' | 'guess' | 'adopted';

export interface ProjectTabGroupRecord {
  readonly project: string;
  readonly how: ProjectTabGroupHow;
  /** What the extension wrote as its title last (or took as its own); null: the person's, never written. */
  readonly title: string | null;
  /** The same for its colour. */
  readonly colour: ProjectMarkColour | null;
}

export interface ProjectTabGroupState {
  readonly version: 1;
  /** By the group's id (a decimal string). */
  readonly groups: Readonly<Record<string, ProjectTabGroupRecord>>;
  /** By the window's id: the project that came forward there last. */
  readonly forward: Readonly<Record<string, string>>;
}

export const emptyProjectTabGroupState = (): ProjectTabGroupState => ({
  version: PROJECT_TAB_GROUP_MEMORY_VERSION,
  groups: {},
  forward: {},
});

const ID = /^(0|[1-9][0-9]{0,15})$/;
const HOW: readonly unknown[] = ['made', 'anchor', 'guess', 'adopted'];
const COLOURS: readonly unknown[] = PROJECT_MARK_COLOURS;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const recordOf = (raw: unknown): ProjectTabGroupRecord | null => {
  if (!isObject(raw)) return null;
  const { project, how, title, colour } = raw;
  if (!isProjectId(project) || !HOW.includes(how)) return null;
  if (title !== null && (typeof title !== 'string' || title.length > PROJECT_TAB_GROUP_TITLE_MAX)) return null;
  if (colour !== null && !COLOURS.includes(colour)) return null;
  return {
    project,
    how: how as ProjectTabGroupHow,
    title: title as string | null,
    colour: colour as ProjectMarkColour | null,
  };
};

/** The ids in the order they are dropped: the smallest first (Chrome's ids grow through the session). */
const byAge = (ids: readonly string[]): string[] => [...ids].sort((a, b) => Number(a) - Number(b));

/** The state within its limits: the oldest groups and windows over them go. */
export const keptProjectTabGroupState = (state: ProjectTabGroupState): ProjectTabGroupState => {
  const groups = byAge(Object.keys(state.groups)).slice(-PROJECT_TAB_GROUP_MEMORY_MAX);
  const windows = byAge(Object.keys(state.forward)).slice(-PROJECT_TAB_GROUP_WINDOWS_MAX);
  return {
    version: PROJECT_TAB_GROUP_MEMORY_VERSION,
    groups: Object.fromEntries(groups.map(id => [id, state.groups[id]!])),
    forward: Object.fromEntries(windows.map(id => [id, state.forward[id]!])),
  };
};

/** The stored record as this version reads it. */
export const projectTabGroupMemoryOf = (raw: unknown): ProjectTabGroupState => {
  if (!isObject(raw) || raw.version !== PROJECT_TAB_GROUP_MEMORY_VERSION) return emptyProjectTabGroupState();
  const groups: Record<string, ProjectTabGroupRecord> = {};
  if (isObject(raw.groups))
    for (const [id, value] of Object.entries(raw.groups)) {
      const record = ID.test(id) ? recordOf(value) : null;
      if (record) groups[id] = record;
    }
  const forward: Record<string, string> = {};
  if (isObject(raw.forward))
    for (const [id, project] of Object.entries(raw.forward))
      if (ID.test(id) && isProjectId(project)) forward[id] = project;
  return keptProjectTabGroupState({ version: PROJECT_TAB_GROUP_MEMORY_VERSION, groups, forward });
};

/** Whose project the group is, by the memory; null: nobody's (a group the person made, or one not known yet). */
export const projectTabGroupOwner = (state: ProjectTabGroupState, groupId: number): string | null =>
  Number.isSafeInteger(groupId) && groupId >= 0 ? (state.groups[String(groupId)]?.project ?? null) : null;

export interface ProjectTabGroupMemory {
  /** The memory now; rejects when the area cannot be read (the reader takes it as empty). */
  read(): Promise<ProjectTabGroupState>;
  /** Writes it whole, within its limits — the worker's queue only; rejects when it cannot. */
  write(state: ProjectTabGroupState): Promise<void>;
  /** Calls `listener` with the memory whenever it changes; the undo. */
  watch(listener: (state: ProjectTabGroupState) => void): () => void;
}

/** chrome.storage's change event, as the memory listens to it. */
type StorageEvents = Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;

/** Over an area of chrome.storage.session's shape (null: none — nothing is remembered) and its change event. */
export const storedProjectTabGroupMemory = (
  area: () => Pick<chrome.storage.StorageArea, 'get' | 'set'> | null,
  events?: () => StorageEvents | null,
): ProjectTabGroupMemory => ({
  async read() {
    const found = area();
    if (!found) return emptyProjectTabGroupState();
    return projectTabGroupMemoryOf((await found.get(PROJECT_TAB_GROUP_MEMORY_KEY))[PROJECT_TAB_GROUP_MEMORY_KEY]);
  },
  async write(state) {
    await area()?.set({ [PROJECT_TAB_GROUP_MEMORY_KEY]: keptProjectTabGroupState(state) });
  },
  watch(listener) {
    let target: StorageEvents | null | undefined;
    try {
      target = events?.();
    } catch {
      target = null;
    }
    if (!target) return () => undefined;
    const on = (changes: Record<string, chrome.storage.StorageChange>, name?: string): void => {
      const change = changes[PROJECT_TAB_GROUP_MEMORY_KEY];
      if (change && (name === undefined || name === 'session')) listener(projectTabGroupMemoryOf(change.newValue));
    };
    target.addListener(on);
    return () => target.removeListener(on);
  },
});

/** chrome.storage.session, where this page or the worker has it. */
export const chromeProjectTabGroupMemory = (): ProjectTabGroupMemory =>
  storedProjectTabGroupMemory(
    () => (typeof chrome !== 'undefined' && chrome.storage?.session ? chrome.storage.session : null),
    () => (typeof chrome !== 'undefined' && chrome.storage?.onChanged ? chrome.storage.onChanged : null),
  );

/** For the life of the page or the test: what `write` was given, as JSON would keep it. */
export const memoryProjectTabGroupMemory = (
  start: unknown = undefined,
): ProjectTabGroupMemory & { readonly kept: unknown; readonly writes: number } => {
  let kept: unknown = start === undefined ? undefined : JSON.parse(JSON.stringify(start));
  let writes = 0;
  const listeners = new Set<(state: ProjectTabGroupState) => void>();
  return {
    get kept() {
      return kept;
    },
    get writes() {
      return writes;
    },
    read: () => Promise.resolve(projectTabGroupMemoryOf(kept)),
    write(state) {
      writes += 1;
      kept = JSON.parse(JSON.stringify(keptProjectTabGroupState(state)));
      const now = projectTabGroupMemoryOf(kept);
      for (const listener of [...listeners]) listener(now);
      return Promise.resolve();
    },
    watch(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
};
