/**
 * Where a chosen project opens (project-settings §4.8, «Own window»): the switcher's choice and a row of the list of
 * projects go through `openProjectWhere`. A plain choice (Enter, a click) of a project whose setting says «Own window»
 * brings forward the window that has its page — the window where its page was used last, of several — and that page;
 * with none, a new window opens with it (`window`, project-mark). The tab chosen from is left as it was either way: one
 * project, one window. ⌘ / Ctrl (a new tab) and ⇧ (a new window) are the person's word, as before; with the setting off
 * a plain choice opens in this tab, as before.
 *
 * Which window is the project's (`ProjectWindows`): a normal window, not incognito, with a tab of ours at the project's
 * address — read with `chrome.runtime.getContexts` and `tabs.get` (`lastAccessed`), no permission; another site's tab
 * is never read. Without `chrome.windows` the setting changes nothing. The toolbar menu finds and brings forward a
 * project's page the same way when a project is chosen there (popup-open-project, src/popup/openProject.ts). No React;
 * only relative imports of plain modules (the menu loads it).
 */
import { APP_PAGE } from '../../shared/pages';
import { projectOfHash } from '../projectMark';

/** How the person asked: a plain choice, ⌘ / Ctrl (a new tab), ⇧ (a new window). */
export type ProjectOpenAsked = 'here' | 'tab' | 'window';

/** A tab of ours with the project's page, and its window. */
export interface ProjectWindowPlace {
  readonly tabId: number;
  readonly windowId: number;
}

/** Seam `ProjectWindows`: the project's window, and bringing it forward. */
export interface ProjectWindows {
  /** The tab of ours with the project's page in a normal window, the last used of several; null — none. */
  find(project: string): Promise<ProjectWindowPlace | null>;
  /** The tab the active one of its window, and the window to the front, focused. */
  focus(place: ProjectWindowPlace): Promise<void>;
}

export interface OpenProjectWhereDeps {
  /** Whether the project's setting says «Own window» (its own word, the section's, the built-in). */
  ownWindow(project: string): Promise<boolean>;
  /** The project's window; absent — none can be found (no `chrome.windows`): the setting changes nothing. */
  windows?: ProjectWindows;
  /** This tab's id, when it is a tab: the project's page found in it is no other window's. */
  current?(): Promise<number | null>;
  /** Opens the address in this tab. */
  here(hash: string): void;
  /** Opens it in a new tab. */
  tab(hash: string): void;
  /** Opens it in a new window; absent — none can be opened (then this tab). */
  window?(hash: string): Promise<void>;
}

/** What came of a choice: opened here, in a new tab, in a new window, or the project's window brought forward. */
export type ProjectOpened = 'here' | 'tab' | 'window' | 'forward';

export const openProjectWhere = async (
  id: string,
  asked: ProjectOpenAsked,
  deps: OpenProjectWhereDeps,
): Promise<ProjectOpened> => {
  const hash = `#/projects/${id}`;
  if (asked === 'tab') {
    deps.tab(hash);
    return 'tab';
  }
  if (asked === 'window' && deps.window) {
    await deps.window(hash).catch(() => undefined);
    return 'window';
  }
  const own = deps.windows && deps.window ? await deps.ownWindow(id).catch(() => false) : false;
  if (!own || !deps.windows || !deps.window) {
    deps.here(hash);
    return 'here';
  }
  const found = await deps.windows.find(id).catch(() => null);
  if (found) {
    const current = (await deps.current?.().catch(() => null)) ?? null;
    if (found.tabId !== current) await deps.windows.focus(found).catch(() => undefined);
    return 'forward';
  }
  await deps.window(hash).catch(() => undefined);
  return 'window';
};

/** Chrome's, as our main page has it; null — no `chrome.windows` or no `chrome.runtime.getContexts`. */
export const chromeProjectWindows = (): ProjectWindows | null => {
  if (
    typeof chrome === 'undefined' ||
    typeof chrome.windows?.get !== 'function' ||
    typeof chrome.runtime?.getContexts !== 'function'
  )
    return null;
  const page = chrome.runtime.getURL(APP_PAGE);
  return {
    async find(project) {
      const contexts = await chrome.runtime.getContexts({ contextTypes: ['TAB' as chrome.runtime.ContextType] });
      let best: { place: ProjectWindowPlace; used: number } | null = null;
      for (const context of contexts) {
        if (context.tabId < 0 || context.incognito) continue;
        const [path, hash = ''] = (context.documentUrl ?? '').split('#');
        if (path!.split('?')[0] !== page || projectOfHash(`#${hash}`) !== project) continue;
        const window = await chrome.windows.get(context.windowId).catch(() => null);
        if (!window || window.type !== 'normal' || window.incognito) continue;
        const tab = await chrome.tabs.get(context.tabId).catch(() => null);
        const used = tab?.lastAccessed ?? 0;
        if (!best || used > best.used) best = { place: { tabId: context.tabId, windowId: context.windowId }, used };
      }
      return best?.place ?? null;
    },
    async focus(place) {
      // The tab first: a window brought forward closes the toolbar menu this may run in (popup-open-project), and
      // nothing after it would be asked.
      await chrome.tabs.update(place.tabId, { active: true });
      await chrome.windows.update(place.windowId, { focused: true });
    },
  };
};
