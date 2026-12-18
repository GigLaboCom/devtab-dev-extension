/**
 * «Reopen project» (project-tab-group §4.16; the owner's «да», 2026-12-14): a project opened as it was — its page,
 * which brings back from the project's memory its file, folders, tiles and terminal, and all its links at once, in its
 * tab group when the person keeps one, without opening again what is open.
 *
 * - On the project's own page (`plan`, `open`): the links with no tab of theirs known open (task 2's
 *   `ProjectLinkOpener.closed`) — none where the project's setting «Reopen opens» says «The project only»
 *   (project-settings §4.5: then nothing is asked after a restart either) —, opened only through task 2's opener
 *   (`openAll`: in the background, right of this page, each through the placement — into the project's group). After a
 *   restart the memory of the links' tabs is empty: the group the project's tabs stand in, when it was taken from before
 *   this session (`anchor`, `guess`), may hold tabs of other sites Chrome brought back — counted (`unknownInGroup`),
 *   never read: the page asks before opening the links — from as many as the section's «Ask before opening this many
 *   tabs at once».
 * - On another page (`hand`, the switcher): the project's page of this window comes forward (the leftmost of two) or a
 *   new one opens right of this tab; then a one-shot ask in chrome.storage.session (`projectTabGroup.reopen`: the
 *   project, the tab that is to carry it out, when) — that page takes it (`asked`) within 30 seconds and reopens.
 *
 * Only ids, places and groups of tabs are read (`tabs.query`, `runtime.getContexts`, no permission); never an address,
 * a title or an icon of another site's tab. No DOM, no React: `chrome` comes through the dependencies.
 */
import { isProjectId } from './projectId';
import { projectOfHash } from './projectMark';
import { PROJECT_ASK_AT_BUILT_IN, projectAskAtOf, projectSettingsOf } from './projectSettings/settings';
import { chromeProjectSettings } from './projectSettings/store';
import { chromeProjectTabGroupMemory, emptyProjectTabGroupState, projectTabGroupOwner } from './projectTabGroup/memory';
import { APP_PAGE } from '../shared/pages';
import type { ProjectLinkOpener } from './projectLinks/open';
import type { ProjectLinkOwner } from './projectLinks/placement';
import type { ProjectLink, ProjectLinks } from './projectLinks/store';
import type { ProjectLinkTabs } from './projectLinks/tabs';
import type { ProjectTabGroupMemory } from './projectTabGroup/memory';

/** chrome.storage.session key of the one-shot ask. */
export const PROJECT_REOPEN_KEY = 'projectTabGroup.reopen';
/** How long an ask may wait for the project's page to take it. */
export const PROJECT_REOPEN_ASK_MS = 30_000;

/** The one-shot ask of §5.6: this project's page in this tab is to reopen the project. */
export interface ProjectReopenAsk {
  readonly version: 1;
  readonly project: string;
  readonly tab: number;
  readonly at: number;
}

/** What Reopen will do on the project's own page, worked out before anything opens. */
export interface ProjectReopenPlan {
  /** The project's links with no tab of theirs known open (task 2: ProjectLinkOpener.closed), in the list's order. */
  readonly links: readonly ProjectLink[];
  /**
   * Tabs of other sites in the project's group of this window that neither this extension nor task 2's memory knows,
   * counted only when the group was taken from before this session (`anchor`, `guess`); 0 otherwise (§4.16).
   */
  readonly unknownInGroup: number;
  /** From how many links at once Reopen asks first (the section's «Ask before opening this many tabs at once»; 0: never). */
  readonly askAt: number;
}

/** Task 2's links of the project, its opener and the memory of the links' tabs. */
export interface ProjectReopenLinks {
  store: ProjectLinks;
  opener: ProjectLinkOpener;
  tabs: ProjectLinkTabs;
}

export interface ProjectReopenDeps {
  /** The tab this page is in (chrome.tabs.getCurrent): its id, window and place. */
  current(): Promise<{ id: number; windowId: number; index: number } | null>;
  /** Our own tabs: chrome.runtime.getContexts({ contextTypes: ['TAB'] }) — tab, window, address. */
  ownTabs(): Promise<ReadonlyArray<{ tabId: number; windowId: number; url: string }>>;
  /** The tabs of a window: id, place, group only (chrome.tabs.query; no permission). */
  tabsIn(windowId: number): Promise<ReadonlyArray<{ id: number; index: number; groupId: number }>>;
  /** The service worker's memory, read only (§5.2), and whether the project's tabs are kept in a group now. */
  memory: Pick<ProjectTabGroupMemory, 'read'>;
  groupsOn(project: string): Promise<boolean>;
  /**
   * The project's settings Reopen follows (project-settings): what it opens, and from how many tabs at once it asks
   * first (0: never); absent — the project and its links, from 15.
   */
  settings?(project: string): Promise<{ reopen: 'all' | 'page'; askAt: number }>;
  /** Task 2: the project's links, the opener, the memory of the links' tabs. Absent: the edition has no links. */
  links?: ProjectReopenLinks;
  /** Opens or brings forward a tab of ours (chrome.tabs.create / update; no permission). */
  open(url: string, at: { windowId: number; index: number }): Promise<{ id: number } | null>;
  focus(tabId: number): Promise<void>;
  /** The one-shot ask in chrome.storage.session (PROJECT_REOPEN_KEY). */
  ask: {
    write(ask: ProjectReopenAsk): Promise<void>;
    take(tab: number, project: string, now: number): Promise<boolean>;
    watch(listener: () => void): () => void;
  };
  /** The address of our main page at a hash (chrome.runtime.getURL(APP_PAGE) + hash). */
  pageAt(hash: string): string;
  now(): number;
  /** Whether another page's tab can be found and asked (chrome.runtime.getContexts is here); absent: yes. */
  hands?: boolean;
}

export interface ProjectReopen {
  /** On the project's own page: what will open. Never rejects; an unreadable part counts as nothing to open. */
  plan(project: ProjectLinkOwner): Promise<ProjectReopenPlan>;
  /** On the project's own page: opens the plan's links (all, or none: «Only the project»). Never rejects. */
  open(
    project: ProjectLinkOwner,
    links: readonly ProjectLink[],
  ): Promise<{ opened: number; already: number; failed: number }>;
  /**
   * On another page (the switcher): brings the project's page of this window forward, or opens one, and asks it.
   * Absent where another page's tab cannot be found (no chrome.runtime.getContexts).
   */
  hand?(project: string): Promise<'asked' | 'failed'>;
  /** On the project's own page: whether an ask for this tab and this project waits — taken (wiped) if so. */
  asked(project: string): Promise<boolean>;
  /** Calls `listener` when an ask is written (by another page); the undo. */
  onAsk(listener: () => void): () => void;
}

const isAsk = (raw: unknown): raw is ProjectReopenAsk => {
  if (typeof raw !== 'object' || raw === null) return false;
  const { version, project, tab, at } = raw as Record<string, unknown>;
  return (
    version === 1 && isProjectId(project) && Number.isSafeInteger(tab) && (tab as number) >= 0 && Number.isFinite(at)
  );
};

/** What the ask's record says now: to take, to wipe (an old one, or nonsense), or to leave for its own page. */
export const projectReopenAskVerdict = (
  raw: unknown,
  tab: number,
  project: string,
  now: number,
): 'take' | 'wipe' | 'leave' | 'none' => {
  if (raw === undefined) return 'none';
  if (!isAsk(raw) || now - raw.at > PROJECT_REOPEN_ASK_MS) return 'wipe';
  return raw.tab === tab && raw.project === project ? 'take' : 'leave';
};

const NOTHING = { opened: 0, already: 0, failed: 0 } as const;

export const createProjectReopen = (deps: ProjectReopenDeps): ProjectReopen => {
  const ourPage = (url: string): string | null => {
    const [path, hash = ''] = url.split('#');
    return path!.split('?')[0] === deps.pageAt('') ? `#${hash}` : null;
  };
  const plan = async (project: ProjectLinkOwner): Promise<ProjectReopenPlan> => {
    const said = (await deps.settings?.(project.id).catch(() => null)) ?? null;
    const askAt = said?.askAt ?? PROJECT_ASK_AT_BUILT_IN;
    let links: readonly ProjectLink[] = [];
    try {
      if (deps.links && said?.reopen !== 'page')
        links = await deps.links.opener.closed(project, await deps.links.store.list(project.id));
    } catch {
      links = [];
    }
    let unknownInGroup = 0;
    try {
      if (links.length > 0 && (await deps.groupsOn(project.id))) {
        const current = await deps.current();
        if (current) {
          const state = await deps.memory.read().catch(() => emptyProjectTabGroupState());
          const tabs = await deps.tabsIn(current.windowId);
          // The project's group of this window, the leftmost: where the project's tabs stand.
          const group = [...tabs]
            .sort((a, b) => a.index - b.index)
            .find(t => t.groupId >= 0 && projectTabGroupOwner(state, t.groupId) === project.id)?.groupId;
          const record = group === undefined ? undefined : state.groups[String(group)];
          if (record && record.how !== 'made') {
            const ours = new Set((await deps.ownTabs()).map(t => t.tabId));
            const linkTabs = new Set(deps.links ? (await deps.links.tabs.of(project.id)).values() : []);
            unknownInGroup = tabs.filter(t => t.groupId === group && !ours.has(t.id) && !linkTabs.has(t.id)).length;
          }
        }
      }
    } catch {
      unknownInGroup = 0;
    }
    return { links, unknownInGroup, askAt };
  };
  const reopen: ProjectReopen = {
    plan,
    async open(project, links) {
      if (!deps.links || links.length === 0) return { ...NOTHING };
      try {
        return await deps.links.opener.openAll(project, links);
      } catch {
        return { ...NOTHING, failed: links.length };
      }
    },
    async asked(project) {
      try {
        const current = await deps.current();
        return current ? await deps.ask.take(current.id, project, deps.now()) : false;
      } catch {
        return false;
      }
    },
    onAsk: listener => deps.ask.watch(listener),
  };
  if (deps.hands !== false)
    reopen.hand = async project => {
      try {
        const current = await deps.current();
        if (!current) return 'failed';
        const places = new Map((await deps.tabsIn(current.windowId)).map(t => [t.id, t.index]));
        const pages = (await deps.ownTabs())
          .filter(t => t.windowId === current.windowId && places.has(t.tabId))
          .filter(t => {
            const hash = ourPage(t.url);
            return hash !== null && projectOfHash(hash) === project;
          })
          .sort((a, b) => places.get(a.tabId)! - places.get(b.tabId)!);
        let tab = pages[0]?.tabId;
        if (tab !== undefined) await deps.focus(tab);
        else {
          const opened = await deps.open(deps.pageAt(`#/projects/${project}`), {
            windowId: current.windowId,
            index: current.index + 1,
          });
          if (!opened) return 'failed';
          tab = opened.id;
        }
        await deps.ask.write({ version: 1, project, tab, at: deps.now() });
        return 'asked';
      } catch {
        return 'failed';
      }
    };
  return reopen;
};

/** The ask over chrome.storage.session (none: nothing is asked, nothing taken). */
export const storedProjectReopenAsk = (
  area: () => Pick<chrome.storage.StorageArea, 'get' | 'set' | 'remove'> | null,
  events: () => Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'> | null,
): ProjectReopenDeps['ask'] => ({
  async write(ask) {
    await area()?.set({ [PROJECT_REOPEN_KEY]: ask });
  },
  async take(tab, project, now) {
    const found = area();
    if (!found) return false;
    const verdict = projectReopenAskVerdict(
      (await found.get(PROJECT_REOPEN_KEY))[PROJECT_REOPEN_KEY],
      tab,
      project,
      now,
    );
    if (verdict === 'take' || verdict === 'wipe') await found.remove(PROJECT_REOPEN_KEY);
    return verdict === 'take';
  },
  watch(listener) {
    const target = events();
    if (!target) return () => undefined;
    const on = (changes: Record<string, chrome.storage.StorageChange>, name?: string): void => {
      if ((name === undefined || name === 'session') && changes[PROJECT_REOPEN_KEY]?.newValue !== undefined) listener();
    };
    target.addListener(on);
    return () => target.removeListener(on);
  },
});

/** Chrome's, as our main page has it; `links`: task 2's, where the edition has them. */
export const chromeProjectReopen = (links?: ProjectReopenLinks): ProjectReopen => {
  const store = chromeProjectSettings();
  /** The project's settings now: its own word over the section's (project-settings §4.1). */
  const settingsOf = async (project: string) => {
    const [own, section] = await Promise.all([store.get(project), store.defaults()]);
    return { ...projectSettingsOf(own, section), askAt: projectAskAtOf(section) };
  };
  return createProjectReopen({
    async current() {
      const tab = await chrome.tabs.getCurrent();
      return tab?.id === undefined ? null : { id: tab.id, windowId: tab.windowId, index: tab.index };
    },
    async ownTabs() {
      const contexts = await chrome.runtime.getContexts({ contextTypes: ['TAB' as chrome.runtime.ContextType] });
      return contexts.flatMap(c =>
        c.tabId >= 0 ? [{ tabId: c.tabId, windowId: c.windowId, url: c.documentUrl ?? '' }] : [],
      );
    },
    async tabsIn(windowId) {
      const tabs = await chrome.tabs.query({ windowId });
      return tabs.flatMap(t => (t.id === undefined ? [] : [{ id: t.id, index: t.index, groupId: t.groupId ?? -1 }]));
    },
    memory: chromeProjectTabGroupMemory(),
    groupsOn: async project => typeof chrome.tabGroups?.update === 'function' && (await settingsOf(project)).group,
    settings: settingsOf,
    ...(links && { links }),
    async open(url, at) {
      const tab = await chrome.tabs.create({ url, active: true, windowId: at.windowId, index: at.index });
      return tab.id === undefined ? null : { id: tab.id };
    },
    async focus(tabId) {
      await chrome.tabs.update(tabId, { active: true });
    },
    ask: storedProjectReopenAsk(
      () => chrome.storage?.session ?? null,
      () => chrome.storage?.onChanged ?? null,
    ),
    pageAt: hash => chrome.runtime.getURL(APP_PAGE) + hash,
    now: () => Date.now(),
    hands: typeof chrome.runtime?.getContexts === 'function',
  });
};
