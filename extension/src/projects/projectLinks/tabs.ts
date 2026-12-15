/**
 * Seam `ProjectLinkTabs` (project-links) — which Chrome tab the extension opened for which project's link, for this
 * browser session: a second click on the link brings that tab forward instead of opening another. Only the tabs' ids,
 * by project and link — never an address or a name — in chrome.storage.session `projects.projectLinkTabs`
 * (`{ "<project>": { "<link>": <tab id> } }`): tab ids, like that area, end with Chrome, and the extension's reload or
 * update empties it too. A tab is never recognised by its address (the extension cannot see it) or by its place.
 *
 * Anyone may read it; two write it: the opener (./open.ts), and the page «New project» for the tabs it saved as a new
 * project's links that stay open (project-from-open-tabs §4.8: the link and the tab are one, so a click or «Reopen»
 * brings that tab forward). A removed project's record forgets its links. It never rejects: a failure is «not
 * remembered». No DOM, no React.
 */
import { PROJECT_LINK_ID } from './store';
import { isProjectId } from '../projectId';

/** chrome.storage.session key. */
export const PROJECT_LINK_TABS_KEY = 'projects.projectLinkTabs';

/** Which Chrome tab the extension opened for which project's link, for this browser session (tab ids end with it). */
export interface ProjectLinkTabs {
  get(project: string, link: string): Promise<number | null>;
  set(project: string, link: string, tab: number): Promise<void>;
  forget(project: string, link: string): Promise<void>;
  forgetProject(project: string): Promise<void>;
  /** Every link of the project with a tab remembered. */
  of(project: string): Promise<ReadonlyMap<string, number>>;
}

/** What the memory needs of a storage area: `chrome.storage.session`'s promise form. */
export type ProjectLinkTabsArea = Pick<chrome.storage.StorageArea, 'get' | 'set'>;

/** The Web Lock the pages take turns on to change the record. */
const LOCK = 'devtab-project-link-tabs';

type Records = Record<string, Record<string, number>>;

/** The record as this version reads it: what is of another shape is no memory. */
const recordsOf = (raw: unknown): Records => {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};
  const out: Records = {};
  for (const [project, links] of Object.entries(raw)) {
    if (!isProjectId(project) || typeof links !== 'object' || links === null || Array.isArray(links)) continue;
    const kept = Object.entries(links).filter(
      (entry): entry is [string, number] =>
        PROJECT_LINK_ID.test(entry[0]) && Number.isSafeInteger(entry[1]) && (entry[1] as number) >= 0,
    );
    if (kept.length > 0) out[project] = Object.fromEntries(kept);
  }
  return out;
};

const without = (records: Records, project: string): Records =>
  Object.fromEntries(Object.entries(records).filter(([id]) => id !== project));

/** Over an area of chrome.storage.session's shape, read when it is used (null: none — nothing is remembered). */
export const storedProjectLinkTabs = (area: () => ProjectLinkTabsArea | null): ProjectLinkTabs => {
  let queue: Promise<unknown> = Promise.resolve();
  const turn = (work: () => Promise<void>): Promise<void> => {
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
    if (locks)
      return locks.request(LOCK, work).then(
        () => undefined,
        () => undefined,
      );
    const next = queue.then(work, work);
    queue = next.catch(() => undefined);
    return next.catch(() => undefined);
  };
  const read = async (): Promise<Records> => {
    const found = area();
    if (!found) return {};
    try {
      return recordsOf((await found.get(PROJECT_LINK_TABS_KEY))[PROJECT_LINK_TABS_KEY]);
    } catch {
      return {};
    }
  };
  const change = (work: (records: Records) => Records | null): Promise<void> =>
    turn(async () => {
      const found = area();
      if (!found) return;
      const next = work(await read());
      if (next) await found.set({ [PROJECT_LINK_TABS_KEY]: next });
    });
  return {
    async get(project, link) {
      return (await read())[project]?.[link] ?? null;
    },
    set: (project, link, tab) =>
      isProjectId(project) && PROJECT_LINK_ID.test(link) && Number.isSafeInteger(tab) && tab >= 0
        ? change(records => ({ ...records, [project]: { ...records[project], [link]: tab } }))
        : Promise.resolve(),
    forget: (project, link) =>
      change(records => {
        const links = records[project];
        if (links?.[link] === undefined) return null;
        const rest = Object.entries(links).filter(([id]) => id !== link);
        const others = without(records, project);
        return rest.length > 0 ? { ...others, [project]: Object.fromEntries(rest) } : others;
      }),
    forgetProject: project => change(records => (records[project] ? without(records, project) : null)),
    async of(project) {
      return new Map(Object.entries((await read())[project] ?? {}));
    },
  };
};

/** chrome.storage.session, where the page has it. */
export const chromeProjectLinkTabs = (): ProjectLinkTabs =>
  storedProjectLinkTabs(() => (typeof chrome !== 'undefined' && chrome.storage?.session) || null);

/** The page's memory: tests, and a host without the session area. */
export const memoryProjectLinkTabs = (): ProjectLinkTabs & { readonly kept: Records } => {
  let kept: Records = {};
  const area: ProjectLinkTabsArea = {
    get: (() => Promise.resolve({ [PROJECT_LINK_TABS_KEY]: kept })) as unknown as ProjectLinkTabsArea['get'],
    set: ((items: Record<string, unknown>) => {
      kept = items[PROJECT_LINK_TABS_KEY] as Records;
      return Promise.resolve();
    }) as unknown as ProjectLinkTabsArea['set'],
  };
  const stored = storedProjectLinkTabs(() => area);
  return {
    ...stored,
    get kept() {
      return kept;
    },
  };
};
