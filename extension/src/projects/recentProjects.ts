/**
 * Seam `RecentProjects` (docs: specs/project-switching.md §2, §7) — the projects the person opened last, one list for
 * the Chrome profile: the project switcher puts them first, the shell's palette finds them by name, and «Previous
 * project» goes to the one before. The default keeps them in chrome.storage.local under `projects.recent`: the id and
 * the name the companion gave (the switcher still says them while no companion is connected), newest first, at most
 * MAX_RECENT_PROJECTS. A project the companion no longer lists leaves it. Nothing goes to chrome.storage.sync.
 *
 * Small and free of the section's code: the shell reads it for the palette on every page.
 */

/** chrome.storage.local key. */
export const RECENT_PROJECTS_KEY = 'projects.recent';
/** The record's version. */
export const RECENT_VERSION = 1;
/** Projects remembered. */
export const MAX_RECENT_PROJECTS = 20;
/** A name is kept up to this many characters. */
const MAX_NAME = 200;

export interface RecentProject {
  id: string;
  name: string;
}

export interface RecentProjects {
  /** Newest first; empty when nothing is kept or the storage cannot be read. Never rejects. */
  list(): Promise<RecentProject[]>;
  /** The project was opened: it goes first. */
  visit(project: RecentProject): Promise<void>;
  /** These projects are gone (removed, or no longer listed): they leave the list. */
  forget(ids: readonly string[]): Promise<void>;
  /** Calls `listener` with the list whenever it changes on any page; returns the undo. */
  watch(listener: (list: RecentProject[]) => void): () => void;
}

const PROJECT_ID = /^p_[a-z0-9]{1,32}$/;

const isRecent = (value: unknown): value is RecentProject =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as RecentProject).id === 'string' &&
  PROJECT_ID.test((value as RecentProject).id) &&
  typeof (value as RecentProject).name === 'string';

/** The stored record as this version reads it: a bad one is no list. */
export const recentOf = (raw: unknown): RecentProject[] => {
  if (typeof raw !== 'object' || raw === null) return [];
  const { version, projects } = raw as { version?: unknown; projects?: unknown };
  if (version !== RECENT_VERSION || !Array.isArray(projects)) return [];
  const seen = new Set<string>();
  const out: RecentProject[] = [];
  for (const p of projects) {
    if (!isRecent(p) || seen.has(p.id)) continue;
    seen.add(p.id);
    out.push({ id: p.id, name: p.name.slice(0, MAX_NAME) });
    if (out.length >= MAX_RECENT_PROJECTS) break;
  }
  return out;
};

/** The list after opening `project`: it moves first. */
export const visited = (list: readonly RecentProject[], project: RecentProject): RecentProject[] =>
  [{ id: project.id, name: project.name.slice(0, MAX_NAME) }, ...list.filter(p => p.id !== project.id)].slice(
    0,
    MAX_RECENT_PROJECTS,
  );

export interface RecentProjectsDeps {
  area: Pick<chrome.storage.StorageArea, 'get' | 'set'>;
  onChanged?: Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;
}

export const storedRecentProjects = (deps: () => RecentProjectsDeps | null): RecentProjects => {
  // One change at a time: a visit and a forget of the same page never write over each other.
  let queue: Promise<unknown> = Promise.resolve();
  const read = async (): Promise<RecentProject[]> => {
    const found = deps();
    if (!found) return [];
    return recentOf((await found.area.get(RECENT_PROJECTS_KEY))[RECENT_PROJECTS_KEY]);
  };
  const change = (work: (list: RecentProject[]) => RecentProject[]): Promise<void> => {
    const next = queue.then(async () => {
      const found = deps();
      if (!found) return;
      const before = await read();
      const after = work(before);
      if (JSON.stringify(after) !== JSON.stringify(before))
        await found.area.set({ [RECENT_PROJECTS_KEY]: { version: RECENT_VERSION, projects: after } });
    });
    queue = next.catch(() => undefined);
    return next.catch(() => undefined);
  };
  return {
    list: () => read().catch(() => []),
    visit: project => change(list => visited(list, project)),
    forget: ids => change(list => list.filter(p => !ids.includes(p.id))),
    watch(listener) {
      const found = deps();
      if (!found?.onChanged) return () => undefined;
      const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area?: string): void => {
        if (area !== undefined && area !== 'local') return;
        const change = changes[RECENT_PROJECTS_KEY];
        if (change) listener(recentOf(change.newValue));
      };
      found.onChanged.addListener(onChanged);
      return () => found.onChanged?.removeListener(onChanged);
    },
  };
};

/** chrome.storage.local of the page, when there is one. */
export const chromeRecentProjects = (): RecentProjects =>
  storedRecentProjects(() =>
    typeof chrome !== 'undefined' && chrome.storage?.local
      ? { area: chrome.storage.local, onChanged: chrome.storage.onChanged }
      : null,
  );

/** For the page's life only: a host without storage, and tests. */
export const memoryRecentProjects = (start: RecentProject[] = []): RecentProjects & { kept: RecentProject[] } => {
  const listeners = new Set<(list: RecentProject[]) => void>();
  const self = {
    kept: [...start],
    list: () => Promise.resolve([...self.kept]),
    visit(project: RecentProject) {
      self.kept = visited(self.kept, project);
      for (const l of listeners) l([...self.kept]);
      return Promise.resolve();
    },
    forget(ids: readonly string[]) {
      self.kept = self.kept.filter(p => !ids.includes(p.id));
      for (const l of listeners) l([...self.kept]);
      return Promise.resolve();
    },
    watch(listener: (list: RecentProject[]) => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  return self;
};
