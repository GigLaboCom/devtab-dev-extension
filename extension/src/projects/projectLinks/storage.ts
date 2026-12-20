/**
 * The implementations of seam `ProjectLinks` (./store.ts): the extension's storage and the page's memory.
 *
 *   storedProjectLinks   over an area of chrome.storage.local's shape: one record a project, `projects.links.<id>` —
 *                        `{ version: 1, links: [{ id, name, url }] }`, no key for an empty list. Each change reads,
 *                        changes and writes under one turn of its project: a Web Lock `devtab-project-links:<id>` (shared
 *                        by every page of the extension), or the page's own queue where there are no locks — so two
 *                        tabs that change one list lose nothing. A record of another version is read as none and never
 *                        written over (a list typed by a person is not lost to an older build). No storage: no links,
 *                        and every change is refused (`failed`) — never a list that silently ends with the page.
 *   chromeProjectLinks   the same over chrome.storage.local, read when it is called: any page of the extension and its
 *                        worker may use it.
 *   memoryProjectLinks   the page's memory (`keeps: false`): the tests (the demo's projects keep theirs as any project,
 *                        demo-projects).
 *
 * Nothing is written to chrome.storage.sync and nothing is logged: a refusal is an answer with its reason.
 */
import {
  addProjectLinks,
  adoptProjectLinks,
  changeProjectLink,
  moveProjectLink,
  projectLinksKey,
  projectLinksOf,
  projectLinksRecord,
  removeProjectLink,
  restoreProjectLink,
  sameProjectLinks,
} from './store';
import type { ProjectLink, ProjectLinks, ProjectLinksStep } from './store';

/** The Web Lock a project's changes take turns on: this and the project's id. */
export const PROJECT_LINKS_LOCK = 'devtab-project-links:';

/** What the stored links need of a storage area: `chrome.storage.local`'s promise form. */
export interface ProjectLinksDeps {
  area: Pick<chrome.storage.StorageArea, 'get' | 'set' | 'remove'>;
  onChanged?: Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;
  /** One project's changes, one at a time; absent: a Web Lock, or the page's own queue. */
  serially?: <T>(project: string, work: () => Promise<T>) => Promise<T>;
  /** Where the extension's own pages start (`chrome-extension://<id>/`), or null. */
  own: string | null;
}

/** Where the extension's own pages start, when there is an extension. */
export const extensionPagesStart = (): string | null =>
  typeof chrome !== 'undefined' && typeof chrome.runtime?.getURL === 'function' ? chrome.runtime.getURL('') : null;

/** Whether a refused write says the storage is full (Chrome's message names its quota; read for this only). */
const isQuota = (error: unknown): boolean =>
  /QUOTA_BYTES/.test(error instanceof Error ? error.message : typeof error === 'string' ? error : '');

/** The page's own queue for each project, where the browser has no Web Locks. */
const pageQueue = (): (<T>(project: string, work: () => Promise<T>) => Promise<T>) => {
  const queues = new Map<string, Promise<unknown>>();
  return <T>(project: string, work: () => Promise<T>): Promise<T> => {
    const next = (queues.get(project) ?? Promise.resolve()).then(work, work);
    queues.set(
      project,
      next.catch(() => undefined),
    );
    return next;
  };
};

export const storedProjectLinks = (deps: () => ProjectLinksDeps | null): ProjectLinks => {
  const queue = pageQueue();
  const turn = <T>(found: ProjectLinksDeps, project: string, work: () => Promise<T>): Promise<T> => {
    if (found.serially) return found.serially(project, work);
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
    return locks ? (locks.request(PROJECT_LINKS_LOCK + project, work) as Promise<T>) : queue(project, work);
  };
  /** Reads, changes and writes one project's record in its turn; `fail` answers what could not be done. */
  const change = <T>(
    project: string,
    work: (list: ProjectLink[], own: string | null) => ProjectLinksStep<T>,
    fail: (reason: 'storage' | 'failed') => T,
  ): Promise<T> => {
    const found = deps();
    const key = projectLinksKey(project);
    if (!found || !key) return Promise.resolve(fail('failed'));
    return turn(found, project, async () => {
      const before = projectLinksOf((await found.area.get(key))[key]);
      if (before === null) return fail('failed');
      const { list, answer } = work(before, found.own);
      if (sameProjectLinks(list, before)) return answer;
      try {
        if (list.length === 0) await found.area.remove(key);
        else await found.area.set({ [key]: projectLinksRecord(list) });
      } catch (error) {
        return fail(isQuota(error) ? 'storage' : 'failed');
      }
      return answer;
    }).catch(() => fail('failed'));
  };
  return {
    keeps: true,
    async list(project) {
      const found = deps();
      const key = projectLinksKey(project);
      if (!found || !key) return [];
      try {
        return projectLinksOf((await found.area.get(key))[key]) ?? [];
      } catch {
        return [];
      }
    },
    add: (project, links) =>
      change(
        project,
        (list, own) => addProjectLinks(list, links, own),
        reason => ({ added: [], refused: links.map((_, index) => ({ index, reason })) }),
      ),
    change: (project, id, patch) =>
      change(
        project,
        (list, own) => changeProjectLink(list, id, patch, own),
        reason => ({ ok: false, reason }),
      ),
    remove: (project, id) =>
      change(
        project,
        list => removeProjectLink(list, id),
        () => null,
      ),
    restore: (project, link, index) =>
      change(
        project,
        list => restoreProjectLink(list, link, index),
        () => false,
      ),
    move: (project, id, to) =>
      change(
        project,
        list => moveProjectLink(list, id, to),
        () => undefined,
      ),
    adopt: (project, links) =>
      change(
        project,
        (list, own) => adoptProjectLinks(list, links, own),
        reason => ({ added: [], refused: links.map((_, index) => ({ index, reason })) }),
      ),
    watch(project, listener) {
      const found = deps();
      const key = projectLinksKey(project);
      if (!found?.onChanged || !key) return () => undefined;
      const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area?: string): void => {
        if (area !== undefined && area !== 'local') return;
        const changed = changes[key];
        if (changed) listener(projectLinksOf(changed.newValue) ?? []);
      };
      found.onChanged.addListener(onChanged);
      return () => found.onChanged?.removeListener(onChanged);
    },
  };
};

/** chrome.storage.local, read when called: any page of the extension, and its worker. */
export const chromeProjectLinks = (): ProjectLinks =>
  storedProjectLinks(() =>
    typeof chrome !== 'undefined' && chrome.storage?.local
      ? { area: chrome.storage.local, onChanged: chrome.storage.onChanged, own: extensionPagesStart() }
      : null,
  );

/** The page's memory (`keeps: false`): the tests. */
export const memoryProjectLinks = (
  start: Readonly<Record<string, readonly ProjectLink[]>> = {},
  own: () => string | null = extensionPagesStart,
): ProjectLinks & { readonly kept: ReadonlyMap<string, readonly ProjectLink[]> } => {
  const kept = new Map<string, ProjectLink[]>(Object.entries(start).map(([p, links]) => [p, [...links]]));
  const listeners = new Map<string, Set<(links: ProjectLink[]) => void>>();
  const step = <T>(project: string, work: (list: ProjectLink[]) => ProjectLinksStep<T>): Promise<T> => {
    const before = kept.get(project) ?? [];
    const { list, answer } = work(before);
    if (!sameProjectLinks(list, before)) {
      if (list.length === 0) kept.delete(project);
      else kept.set(project, list);
      for (const listener of listeners.get(project) ?? []) listener([...list]);
    }
    return Promise.resolve(answer);
  };
  return {
    keeps: false,
    kept,
    list: project => Promise.resolve([...(kept.get(project) ?? [])]),
    add: (project, links) => step(project, list => addProjectLinks(list, links, own())),
    change: (project, id, patch) => step(project, list => changeProjectLink(list, id, patch, own())),
    remove: (project, id) => step(project, list => removeProjectLink(list, id)),
    restore: (project, link, index) => step(project, list => restoreProjectLink(list, link, index)),
    move: (project, id, to) => step(project, list => moveProjectLink(list, id, to)),
    adopt: (project, links) => step(project, list => adoptProjectLinks(list, links, own())),
    watch(project, listener) {
      const set = listeners.get(project) ?? new Set();
      set.add(listener);
      listeners.set(project, set);
      return () => void set.delete(listener);
    },
  };
};
