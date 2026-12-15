/**
 * Seam `ProjectFromOpenTabsBrowser` (project-from-open-tabs §4.5): what the page «New project» needs of Chrome to know
 * what is open, and the `tabs` permission's whole life there.
 *
 * - Before any click the page reads ids, places and groups only (`tabs.getCurrent`, `tabs.get`, `tabs.query` without a
 *   permission; `chrome.tabGroups` with `tabGroups`) — and the one address Chrome gives for the tab the toolbar button
 *   was pressed on (`activeTab`, project-add-open-tab). Never another tab's address or title.
 * - «Show this window's tabs», «Show the group's tabs», «Show my tabs» ask Chrome for `tabs` as the click's first call,
 *   before any await (`projectFromOpenTabsShow`); granted, the page writes itself into the reading record and reads one
 *   window (or one group, or the normal windows) — these fields of each tab only: id, window, place, group, pinned,
 *   incognito, address, title. Never the icon or the address a tab is loading.
 * - `tabs` goes back when this page asked for it or found it left over, «Recently closed» (the start page's part that
 *   needs it) is off and no other «New project» page holds a list (`projectFromOpenTabsGiveBack`, the rule in
 *   ./rules.ts); the page leaves the record last, so a page closed halfway stays in it. The page and the section, when
 *   they open, drop the record's entries of tabs that are gone or no longer on the page, and when that leaves nobody
 *   reading, give back what such a page left (`projectFromOpenTabsTidy`).
 *
 * The reading record — chrome.storage.session `projects.fromOpenTabs.reading` = `{ version: 1, tabs: [<tab ids>] }`,
 * at most PROJECT_FROM_OPEN_TABS_READING_MAX — holds tab ids only, never an address or a title. What is read lives in the
 * page's memory; only the tabs ticked are kept, as the project's links.
 *
 * No DOM, no React: `chrome` comes through the seam (the tests give a fake).
 */
import { PROJECT_FROM_OPEN_TABS_READING_MAX, projectFromOpenTabsRelease } from './rules';
import { SETTINGS_KEY, normalizeSettings } from '../../start/settings';
import type { ProjectFromOpenTabsTab } from './rules';

/** The permission that lists the tabs' titles and addresses: optional, declared by the start page's «Recently closed». */
export const PROJECT_FROM_OPEN_TABS_PERMISSION = 'tabs';
/** chrome.storage.session: the «New project» pages that hold a list now. */
export const PROJECT_FROM_OPEN_TABS_READING_KEY = 'projects.fromOpenTabs.reading';
/** The start page's part that holds `tabs` too (src/start/parts/recentlyClosed.ts — not loaded here: only its id). */
export const RECENTLY_CLOSED_PART = 'recentlyClosed';
/** The page's address word (src/app/route.ts): a tab still on it is a page that may hold a list. */
const NEW_PROJECT_HASH = '#/projects/new';

/** The only words this task says to the log (§11.4): no address, no title, no name, no error. */
export const PROJECT_FROM_OPEN_TABS_PHRASES = [
  'ask for tabs',
  'give tabs back',
  'read the tabs',
  'save the tabs as links',
  'adopt the group',
  'move the tabs',
  'close the tabs',
] as const;
export type ProjectFromOpenTabsPhrase = (typeof PROJECT_FROM_OPEN_TABS_PHRASES)[number];

/** Which tabs a click asks to see: one window, one group, or every normal window («Tabs I choose»). */
export type ProjectFromOpenTabsWhat = { windowId: number } | { groupId: number } | 'normal';

/** A group as the page reads it (with `tabGroups`). */
export interface ProjectFromOpenTabsLiveGroup {
  readonly id: number;
  readonly windowId: number;
  readonly title: string;
  readonly colour: string;
}

/** The record of the pages that hold a list now. */
export interface ProjectFromOpenTabsReading {
  list(): Promise<number[]>;
  add(tab: number): Promise<void>;
  /** Takes the tab out; the tabs left. */
  remove(tab: number): Promise<number[]>;
  /** Takes out the tabs `stale` names; the tabs left. */
  clean(stale: (tabs: readonly number[]) => Promise<ReadonlySet<number>>): Promise<number[]>;
}

export interface ProjectFromOpenTabsBrowser {
  /** This page's tab: its id, window and place; null — not in a tab. */
  self(): Promise<{ id: number; windowId: number; index: number } | null>;
  /** A tab as Chrome gives it now (its address and title only where Chrome gives them); null — gone. */
  tab(id: number): Promise<ProjectFromOpenTabsTab | null>;
  /** The tabs of a window or a group — ids, windows and whether pinned only (no permission). */
  idsIn(
    where: { windowId: number } | { groupId: number },
  ): Promise<{ id: number; windowId: number; pinned: boolean }[]>;
  /** Our own pages' tabs (`runtime.getContexts`, no permission): the tab and the page's hash. */
  ownTabs(): Promise<{ tabId: number; hash: string }[]>;
  /** Whether chrome.tabGroups is here (`tabGroups` held, the browser has it). */
  groupsHere(): boolean;
  /** A group's title and colour; null — gone, or not readable now. */
  group(id: number): Promise<ProjectFromOpenTabsLiveGroup | null>;
  /** `tabs` held now. */
  held(): Promise<boolean>;
  /** Asks Chrome for `tabs`: call it as the click's first call, before any await. Rejects where Chrome does. */
  ask(): Promise<boolean>;
  /** Gives `tabs` back; true when Chrome took it. */
  giveBack(): Promise<boolean>;
  /** The tabs read after a click: these fields only. */
  read(what: ProjectFromOpenTabsWhat): Promise<ProjectFromOpenTabsTab[]>;
  /** Calls `listener` when Chrome no longer holds `tabs` (given back here, elsewhere, or taken); the undo. */
  onTakenBack(listener: () => void): () => void;
  /** Whether «Recently closed» is switched on (the start page's settings, chrome.storage.local). */
  recentlyClosedOn(): Promise<boolean>;
  readonly reading: ProjectFromOpenTabsReading;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isTabId = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;

/** The record as this version reads it: of another shape — nobody reading. */
export const projectFromOpenTabsReadingOf = (raw: unknown): number[] => {
  if (!isObject(raw) || raw.version !== 1 || !Array.isArray(raw.tabs)) return [];
  return [...new Set(raw.tabs.filter(isTabId))].slice(-PROJECT_FROM_OPEN_TABS_READING_MAX);
};

/** The tab as this task reads it: these fields of what Chrome gave, and nothing else. */
export const projectFromOpenTabsTabOf = (tab: chrome.tabs.Tab): ProjectFromOpenTabsTab | null =>
  tab.id === undefined
    ? null
    : {
        id: tab.id,
        windowId: tab.windowId,
        index: tab.index,
        groupId: typeof tab.groupId === 'number' ? tab.groupId : -1,
        pinned: tab.pinned === true,
        incognito: tab.incognito === true,
        ...(typeof tab.url === 'string' && tab.url !== '' && { url: tab.url }),
        ...(typeof tab.title === 'string' && { title: tab.title }),
      };

/** The Web Lock the pages take turns on to change the record. */
const LOCK = 'devtab-project-from-open-tabs';

/** Over an area of chrome.storage.session's shape (null: none — nobody is ever reading). Never rejects. */
export const storedProjectFromOpenTabsReading = (
  area: () => Pick<chrome.storage.StorageArea, 'get' | 'set'> | null,
): ProjectFromOpenTabsReading => {
  let queue: Promise<unknown> = Promise.resolve();
  const turn = <T>(work: () => Promise<T>, fallback: T): Promise<T> => {
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
    if (locks) return locks.request(LOCK, work).catch(() => fallback) as Promise<T>;
    const next = queue.then(work, work);
    queue = next.catch(() => undefined);
    return next.catch(() => fallback);
  };
  const read = async (): Promise<number[]> => {
    const found = area();
    if (!found) return [];
    try {
      return projectFromOpenTabsReadingOf(
        (await found.get(PROJECT_FROM_OPEN_TABS_READING_KEY))[PROJECT_FROM_OPEN_TABS_READING_KEY],
      );
    } catch {
      return [];
    }
  };
  const change = (work: (tabs: number[]) => number[] | Promise<number[]>): Promise<number[]> =>
    turn(async () => {
      const found = area();
      if (!found) return [];
      const before = await read();
      const after = (await work(before)).slice(-PROJECT_FROM_OPEN_TABS_READING_MAX);
      if (after.join() !== before.join())
        await found.set({ [PROJECT_FROM_OPEN_TABS_READING_KEY]: { version: 1, tabs: after } });
      return after;
    }, []);
  return {
    list: read,
    add: async tab => {
      if (isTabId(tab)) await change(tabs => [...tabs.filter(t => t !== tab), tab]);
    },
    remove: tab => change(tabs => tabs.filter(t => t !== tab)),
    clean: stale =>
      change(async tabs => {
        if (tabs.length === 0) return tabs;
        const gone = await stale(tabs).catch(() => new Set<number>());
        return tabs.filter(t => !gone.has(t));
      }),
  };
};

/** The page's memory: tests, and a page without the session area. */
export const memoryProjectFromOpenTabsReading = (
  start: number[] = [],
): ProjectFromOpenTabsReading & { readonly kept: unknown } => {
  let kept: unknown = start.length ? { version: 1, tabs: start } : undefined;
  const area = {
    get: (() =>
      Promise.resolve({ [PROJECT_FROM_OPEN_TABS_READING_KEY]: kept })) as unknown as chrome.storage.StorageArea['get'],
    set: ((items: Record<string, unknown>) => {
      kept = JSON.parse(JSON.stringify(items[PROJECT_FROM_OPEN_TABS_READING_KEY]));
      return Promise.resolve();
    }) as unknown as chrome.storage.StorageArea['set'],
  };
  return {
    ...storedProjectFromOpenTabsReading(() => area),
    get kept() {
      return kept;
    },
  };
};

/** chrome.permissions as the page uses it, and its event. */
interface PermissionsApi {
  contains: typeof chrome.permissions.contains;
  request: typeof chrome.permissions.request;
  remove: typeof chrome.permissions.remove;
  onRemoved: {
    addListener(listener: (permissions: chrome.permissions.Permissions) => void): void;
    removeListener(listener: (permissions: chrome.permissions.Permissions) => void): void;
  };
}

/** What the Chrome implementation reads, at each call (the tests give a fake). */
export interface ProjectFromOpenTabsChromeApi {
  tabs: Pick<typeof chrome.tabs, 'getCurrent' | 'get' | 'query'>;
  tabGroups?: Pick<typeof chrome.tabGroups, 'get'>;
  runtime: Pick<typeof chrome.runtime, 'getContexts'>;
  permissions: PermissionsApi;
  storage: {
    local: Pick<chrome.storage.StorageArea, 'get'>;
    session?: Pick<chrome.storage.StorageArea, 'get' | 'set'>;
  };
}

const WANTED = { permissions: [PROJECT_FROM_OPEN_TABS_PERMISSION] };

/** The hash of one of our page's addresses; '' — none. */
const hashOf = (url: string | undefined): string => {
  const at = url?.indexOf('#') ?? -1;
  return url && at >= 0 ? url.slice(at) : '';
};

/** Chrome's, read at each call; `api` absent where the page has no `chrome` (nothing is read then). */
export const chromeProjectFromOpenTabsBrowser = (
  api: () => ProjectFromOpenTabsChromeApi | null = () =>
    typeof chrome !== 'undefined' && chrome.tabs && chrome.permissions
      ? (chrome as unknown as ProjectFromOpenTabsChromeApi)
      : null,
): ProjectFromOpenTabsBrowser => {
  const need = (): ProjectFromOpenTabsChromeApi => {
    const found = api();
    if (!found) throw new Error('no chrome here');
    return found;
  };
  const groups = () => {
    const found = api()?.tabGroups;
    return typeof found?.get === 'function' ? found : null;
  };
  return {
    async self() {
      const tab = await need()
        .tabs.getCurrent()
        .catch(() => undefined);
      return tab?.id === undefined ? null : { id: tab.id, windowId: tab.windowId, index: tab.index };
    },
    async tab(id) {
      try {
        return projectFromOpenTabsTabOf(await need().tabs.get(id));
      } catch {
        return null;
      }
    },
    async idsIn(where) {
      const tabs = await need().tabs.query(where);
      return tabs.flatMap(t =>
        t.id === undefined ? [] : [{ id: t.id, windowId: t.windowId, pinned: t.pinned === true }],
      );
    },
    async ownTabs() {
      const contexts = await need().runtime.getContexts({ contextTypes: ['TAB' as chrome.runtime.ContextType] });
      return contexts.flatMap(c => (c.tabId >= 0 ? [{ tabId: c.tabId, hash: hashOf(c.documentUrl) }] : []));
    },
    groupsHere: () => groups() !== null,
    async group(id) {
      const found = groups();
      if (!found) return null;
      try {
        const group = await found.get(id);
        return { id: group.id, windowId: group.windowId, title: group.title ?? '', colour: group.color };
      } catch {
        return null;
      }
    },
    held: async () =>
      (await api()
        ?.permissions.contains(WANTED)
        .catch(() => false)) ?? false,
    // No await before Chrome's call: the click's gesture must still be there.
    ask: () => need().permissions.request(WANTED),
    giveBack: async () =>
      (await api()
        ?.permissions.remove(WANTED)
        .catch(() => false)) ?? false,
    async read(what) {
      const tabs = await need().tabs.query(what === 'normal' ? { windowType: 'normal' } : what);
      return tabs.flatMap(tab => {
        const kept = projectFromOpenTabsTabOf(tab);
        return kept ? [kept] : [];
      });
    },
    onTakenBack(listener) {
      const found = api()?.permissions;
      if (!found) return () => undefined;
      // Whatever the event names: Chrome is asked whether it still holds `tabs`.
      const on = (): void =>
        void found.contains(WANTED).then(
          held => !held && listener(),
          () => undefined,
        );
      found.onRemoved.addListener(on);
      return () => found.onRemoved.removeListener(on);
    },
    async recentlyClosedOn() {
      try {
        const local = need().storage.local;
        const settings = normalizeSettings((await local.get(SETTINGS_KEY))[SETTINGS_KEY]);
        // Not switched: the part's default — off (src/start/parts/recentlyClosed.ts `defaultOn`).
        return settings.parts[RECENTLY_CLOSED_PART] ?? false;
      } catch {
        // Not readable: as if on — `tabs` is never taken from under the tiles.
        return true;
      }
    },
    reading: storedProjectFromOpenTabsReading(() => api()?.storage.session ?? null),
  };
};

/** Says a fixed phrase; the log is not this task's to keep. */
const said = (warn: (what: ProjectFromOpenTabsPhrase) => void, what: ProjectFromOpenTabsPhrase): void => {
  try {
    warn(what);
  } catch {
    // nothing
  }
};

/** What a click «Show …» came to. */
export type ProjectFromOpenTabsShown =
  | { readonly granted: true; readonly askedHere: boolean; readonly tabs: ProjectFromOpenTabsTab[] | null }
  | { readonly granted: false };

/**
 * A click «Show …» (§4.5): Chrome is asked for `tabs` first — this function's first call, so the handler calls it first
 * and synchronously —, then, granted, this page joins the reading record and the tabs are read. `heldBefore` — `tabs`
 * held before the click (then this page did not ask for it). Never rejects: refused or failing — `granted: false`
 * (said to the log as `ask for tabs`); a failed reading — `tabs: null` (`read the tabs`).
 */
export const projectFromOpenTabsShow = (
  deps: { browser: ProjectFromOpenTabsBrowser; self: number | null; warn(what: ProjectFromOpenTabsPhrase): void },
  heldBefore: boolean,
  what: ProjectFromOpenTabsWhat,
): Promise<ProjectFromOpenTabsShown> => {
  let asked: Promise<boolean>;
  try {
    asked = deps.browser.ask();
  } catch (error) {
    asked = Promise.reject(error);
  }
  return asked.then(
    async (granted): Promise<ProjectFromOpenTabsShown> => {
      if (!granted) {
        said(deps.warn, 'ask for tabs');
        return { granted: false };
      }
      if (deps.self !== null) await deps.browser.reading.add(deps.self);
      const tabs = await deps.browser.read(what).catch(() => {
        said(deps.warn, 'read the tabs');
        return null;
      });
      return { granted: true, askedHere: !heldBefore, tabs };
    },
    (): ProjectFromOpenTabsShown => {
      said(deps.warn, 'ask for tabs');
      return { granted: false };
    },
  );
};

/** The record's tabs that are gone or no longer on the page «New project». */
const staleOf =
  (browser: ProjectFromOpenTabsBrowser) =>
  async (tabs: readonly number[]): Promise<ReadonlySet<number>> => {
    const pages = await browser.ownTabs();
    const reading = new Set(pages.filter(p => p.hash.startsWith(NEW_PROJECT_HASH)).map(p => p.tabId));
    return new Set(tabs.filter(t => !reading.has(t)));
  };

/**
 * This page is done (created, «Cancel», left): `tabs` goes back by the rule (§4.5), then the page leaves the reading
 * record — last, so that a page closed halfway is still in it for the next tidy. Whether it went back. Never rejects
 * (`give tabs back` to the log when Chrome would not).
 */
export const projectFromOpenTabsGiveBack = async (
  deps: { browser: ProjectFromOpenTabsBrowser; self: number | null; warn(what: ProjectFromOpenTabsPhrase): void },
  state: { askedHere: boolean; heldAtOpen: boolean },
): Promise<boolean> => {
  const leave = async (): Promise<void> => {
    if (deps.self !== null) await deps.browser.reading.remove(deps.self);
  };
  try {
    if (!state.askedHere && !state.heldAtOpen) {
      await leave();
      return false;
    }
    const others = (await deps.browser.reading.clean(staleOf(deps.browser))).filter(t => t !== deps.self);
    const recentlyClosedOn = await deps.browser.recentlyClosedOn();
    const release = projectFromOpenTabsRelease({ ...state, recentlyClosedOn, othersReading: others.length > 0 });
    const given = release && (await deps.browser.held()) ? await deps.browser.giveBack() : null;
    await leave();
    if (given !== false) return given === true;
  } catch {
    // said below
  }
  said(deps.warn, 'give tabs back');
  return false;
};

/**
 * The page «New project» or the section opened (§4.5): the record's tabs that are gone or not on the page any more
 * leave it; when that leaves nobody reading, `tabs` held and «Recently closed» off — it goes back (a page closed before
 * it could give it back). Whether it went back. Never rejects.
 */
export const projectFromOpenTabsTidy = async (deps: {
  browser: ProjectFromOpenTabsBrowser;
  warn(what: ProjectFromOpenTabsPhrase): void;
}): Promise<boolean> => {
  try {
    const before = await deps.browser.reading.list();
    if (before.length === 0) return false;
    const left = await deps.browser.reading.clean(staleOf(deps.browser));
    if (left.length > 0 || left.length === before.length) return false;
    if (!(await deps.browser.held()) || (await deps.browser.recentlyClosedOn())) return false;
    if (await deps.browser.giveBack()) return true;
  } catch {
    // said below
  }
  said(deps.warn, 'give tabs back');
  return false;
};

/**
 * What the page «New project» reads besides the tabs (§4.1, §4.3): whether the toolbar menu's saving is on (`activeTab`,
 * project-add-open-tab), whether tab groups are on (project-tab-group: kept, `tabGroups` held, chrome.tabGroups here),
 * whose a group is (the worker's memory, read only), where our pages start, and Chrome's events after which what is
 * offered may differ — a permission given or taken, a tab or a group closed, the groups' setting changed.
 */
export interface ProjectFromOpenTabsPage {
  readonly browser: ProjectFromOpenTabsBrowser;
  activeTab(): Promise<boolean>;
  groupsOn(): Promise<boolean>;
  /** The project whose group it is, by the worker's memory; null — nobody's. */
  owner(groupId: number): Promise<string | null>;
  /** Where our own pages' addresses start (`chrome.runtime.getURL('')`); null — not known. */
  readonly own: string | null;
  /** Calls `listener` after each such event; the undo. */
  watch(listener: () => void): () => void;
  warn(what: ProjectFromOpenTabsPhrase): void;
}

/** An event of Chrome's as the page listens to it. */
interface Listened {
  addListener(listener: () => void): void;
  removeListener(listener: () => void): void;
}

/** Chrome's, where the page has it. */
export const chromeProjectFromOpenTabsPage = (deps: {
  activeTab(): Promise<boolean>;
  groupsOn(): Promise<boolean>;
  owner(groupId: number): Promise<string | null>;
  /** The groups' setting's changes; the undo. */
  onGroupsSetting(listener: () => void): () => void;
  warn(what: ProjectFromOpenTabsPhrase): void;
}): ProjectFromOpenTabsPage => ({
  browser: chromeProjectFromOpenTabsBrowser(),
  activeTab: deps.activeTab,
  groupsOn: deps.groupsOn,
  owner: deps.owner,
  own: typeof chrome !== 'undefined' && chrome.runtime?.getURL ? chrome.runtime.getURL('') : null,
  watch(listener) {
    const on = (): void => listener();
    const listened: Listened[] = [];
    if (typeof chrome !== 'undefined')
      for (const event of [
        chrome.permissions?.onAdded,
        chrome.permissions?.onRemoved,
        chrome.tabs?.onRemoved,
        chrome.tabGroups?.onRemoved,
      ])
        if (event) listened.push(event as unknown as Listened);
    for (const event of listened) event.addListener(on);
    const undoSetting = deps.onGroupsSetting(on);
    return () => {
      for (const event of listened) event.removeListener(on);
      undoSetting();
    };
  },
  warn: deps.warn,
});
