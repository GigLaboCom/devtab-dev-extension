/**
 * Seam `ProjectLinkOpener` (project-links) — the one way a project's link is opened: no other part of the extension
 * makes a tab for a link. The address is read again first (a record is not trusted): only http and https reach
 * `chrome.tabs.create`. A new tab stands right of the project's tab — or at the end of its window's strip, where the
 * project's setting «Links open» says so (`placeOf`, project-settings §4.5) —, its opener the project's tab (as
 * `OwnTab` does, ../openFiles/ownTab.ts); then the placement (./placement.ts) is asked where it belongs, and the
 * extension remembers it as the link's tab for this browser session (./tabs.ts), so the next click brings it forward
 * instead of opening a copy. Nothing here needs a permission: `tabs.create`, `get`, `update`, `getCurrent`,
 * `onRemoved`, `windows.update`.
 *
 * What the extension does not know, and does not guess: the address a tab shows now (no `tabs` permission), a tab the
 * person opened, a tab Chrome restored after a restart. The log hears only the opener's own fixed phrases — never an
 * address, a name or an error, whose message may carry the address. No DOM, no React.
 */
import { readLinkAddress } from './address';
import type { ProjectLinkOwner, ProjectLinkPageTab, ProjectLinkPlacement, ProjectLinkTab } from './placement';
import type { ProjectLink, ProjectLinkRefusal } from './store';
import type { ProjectLinkTabs } from './tabs';

/** What the opener needs of Chrome; none of it needs a permission. */
export interface ProjectLinkBrowser {
  /** The tab this page is in (`chrome.tabs.getCurrent`), or null outside a tab. */
  current(): Promise<ProjectLinkPageTab | null>;
  create(tab: {
    url: string;
    active: boolean;
    windowId?: number;
    index?: number;
    openerTabId?: number;
  }): Promise<ProjectLinkTab>;
  /** The tab if it is still open (`chrome.tabs.get`), with the window it is in now; null when it is gone. */
  find(tab: number): Promise<ProjectLinkTab | null>;
  /** Brings the tab and its window forward (`tabs.update {active}`, `windows.update {focused}`). */
  focus(tab: ProjectLinkTab): Promise<void>;
  /** Calls `listener` when any tab closes (`chrome.tabs.onRemoved`); returns the undo. */
  onRemoved(listener: (tab: number) => void): () => void;
}

export type ProjectLinkOpenWay = 'front' | 'background' | 'fresh';

export type ProjectLinkOpenResult =
  | { did: 'opened'; tab: number }
  | { did: 'focused'; tab: number }
  | { did: 'already'; tab: number }
  | { did: 'refused'; reason: ProjectLinkRefusal }
  | { did: 'failed' };

export interface ProjectLinkOpener {
  /** The one way a project's link is opened. Never rejects. */
  open(project: ProjectLinkOwner, link: ProjectLink, way: ProjectLinkOpenWay): Promise<ProjectLinkOpenResult>;
  /** The links with no tab of their own open now — what «Open all» would open. Never rejects. */
  closed(project: ProjectLinkOwner, links: readonly ProjectLink[]): Promise<ProjectLink[]>;
  /** Opens each of them in the background, in order. Never rejects. */
  openAll(
    project: ProjectLinkOwner,
    links: readonly ProjectLink[],
  ): Promise<{ opened: number; already: number; failed: number }>;
  /** Calls `listener` when a tab closes while the list is shown (the dots are asked again); returns the undo. */
  onTabClosed(listener: () => void): () => void;
}

/** The only phrases the opener says to the log: fixed words of its own (never an address, a name or an error). */
export const PROJECT_LINK_OPENER_PHRASES = [
  'open a project link',
  'place a project link’s tab',
  'focus a project link’s tab',
] as const;

export type ProjectLinkOpenerPhrase = (typeof PROJECT_LINK_OPENER_PHRASES)[number];

export const createProjectLinkOpener = (deps: {
  browser: ProjectLinkBrowser;
  tabs: ProjectLinkTabs;
  placement: ProjectLinkPlacement;
  own: () => string | null;
  /**
   * Where a new tab of the project's link stands (project-settings «Links open»): right of the project's page
   * (`beside`), or at the end of its window's strip (`end`: no place given, Chrome puts it last); absent — beside.
   */
  placeOf?: (project: string) => Promise<'beside' | 'end'>;
  /** A fixed phrase from the opener's own list — never an address, a name or an error. */
  warn?: (what: ProjectLinkOpenerPhrase) => void;
}): ProjectLinkOpener => {
  const { browser, tabs, placement } = deps;
  const say = (what: ProjectLinkOpenerPhrase): void => {
    try {
      deps.warn?.(what);
    } catch {
      // the log is not the opener's to keep
    }
  };
  /** The link's tab if the extension opened one this session and it is still open; a gone one is forgotten. */
  const live = async (project: ProjectLinkOwner, link: ProjectLink): Promise<ProjectLinkTab | null> => {
    const known = await tabs.get(project.id, link.id);
    if (known === null) return null;
    const found = await browser.find(known).catch(() => null);
    if (found) return found;
    await tabs.forget(project.id, link.id);
    return null;
  };
  const current = (): Promise<ProjectLinkPageTab | null> => browser.current().catch(() => null);
  /** Whether the project's links open at the end of the strip (its setting); unreadable — beside its page. */
  const atEnd = async (project: ProjectLinkOwner): Promise<boolean> =>
    (await deps.placeOf?.(project.id).catch(() => 'beside' as const)) === 'end';
  /** Makes the tab (the `n`-th of this call beside the page's), places it, remembers it; null when Chrome said no. */
  const make = async (
    project: ProjectLinkOwner,
    link: ProjectLink,
    url: string,
    active: boolean,
    page: ProjectLinkPageTab | null,
    n: number,
    end = false,
  ): Promise<ProjectLinkTab | null> => {
    let tab: ProjectLinkTab;
    try {
      tab = await browser.create({
        url,
        active,
        ...(page && { windowId: page.windowId, ...(!end && { index: page.index + 1 + n }), openerTabId: page.id }),
      });
    } catch {
      say('open a project link');
      return null;
    }
    try {
      await placement.place(tab, project, page);
    } catch {
      say('place a project link’s tab');
    }
    await tabs.set(project.id, link.id, tab.id);
    return tab;
  };
  return {
    async open(project, link, way) {
      try {
        const read = readLinkAddress(link.url, deps.own());
        if (!read.ok) return { did: 'refused', reason: read.reason };
        if (way !== 'fresh') {
          const found = await live(project, link);
          if (found && way === 'background') return { did: 'already', tab: found.id };
          if (found) {
            try {
              await browser.focus(found);
            } catch {
              // asked; the browser or the system said no
              say('focus a project link’s tab');
            }
            return { did: 'focused', tab: found.id };
          }
        }
        const tab = await make(project, link, read.url, way !== 'background', await current(), 0, await atEnd(project));
        return tab ? { did: 'opened', tab: tab.id } : { did: 'failed' };
      } catch {
        return { did: 'failed' };
      }
    },
    async closed(project, links) {
      const open = await Promise.all(links.map(link => live(project, link).catch(() => null)));
      return links.filter((_, i) => open[i] === null);
    },
    async openAll(project, links) {
      const counted = { opened: 0, already: 0, failed: 0 };
      const page = await current();
      const end = await atEnd(project);
      for (const link of links) {
        try {
          if (await live(project, link)) {
            counted.already += 1;
            continue;
          }
          const read = readLinkAddress(link.url, deps.own());
          const tab = read.ok ? await make(project, link, read.url, false, page, counted.opened, end) : null;
          if (tab) counted.opened += 1;
          else counted.failed += 1;
        } catch {
          counted.failed += 1;
        }
      }
      return counted;
    },
    onTabClosed(listener) {
      try {
        return browser.onRemoved(() => listener());
      } catch {
        return () => undefined;
      }
    },
  };
};

/** Chrome's tabs and windows, read when used; outside an extension page every answer is «none» or a refusal. */
export const chromeProjectLinkBrowser = (): ProjectLinkBrowser => {
  const api = () => (typeof chrome !== 'undefined' && chrome.tabs ? chrome : null);
  return {
    async current() {
      try {
        const tab = await api()?.tabs.getCurrent();
        return tab?.id !== undefined ? { id: tab.id, windowId: tab.windowId, index: tab.index } : null;
      } catch {
        return null;
      }
    },
    async create(tab) {
      const found = api();
      if (!found) throw new Error('no tabs');
      const made = await found.tabs.create(tab);
      if (made.id === undefined) throw new Error('no tab');
      return { id: made.id, windowId: made.windowId };
    },
    async find(id) {
      try {
        const tab = await api()?.tabs.get(id);
        return tab?.id !== undefined ? { id: tab.id, windowId: tab.windowId } : null;
      } catch {
        return null;
      }
    },
    async focus(tab) {
      const found = api();
      if (!found) throw new Error('no tabs');
      await found.tabs.update(tab.id, { active: true });
      await found.windows.update(tab.windowId, { focused: true });
    },
    onRemoved(listener) {
      const event = api()?.tabs.onRemoved;
      if (!event) return () => undefined;
      const heard = (tab: number): void => listener(tab);
      event.addListener(heard);
      return () => event.removeListener(heard);
    },
  };
};
