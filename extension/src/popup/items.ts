/**
 * The toolbar menu's items: the one list of what the menu offers, in its order. The popup page renders this list and
 * names no item. Adding an item is one entry here: an id, the title the menu shows, and what choosing it opens (a
 * `Target`, src/toolbar/target.ts — data, so the tests and the e2e check read what each item opens).
 *
 *   start     the start page as the build reaches it (src/newTab): "New tab" when the build is the New Tab page,
 *             "Start page" by its address when it is not
 *   Projects, Terminal, Tools, Compare code, History
 *             the main page at that route by its address — always ours, also where our page is not the New Tab page
 *             (incognito, another extension's New Tab, a build without the override); an open tab of ours at that
 *             route, or inside it (a project or a file for Projects, a workspace's tab for Terminal, a tool for Tools),
 *             comes to the front (seam PageOpener, src/toolbar/index.ts). Terminal is the main page's section
 *             (#/terminal, its terminal page an iframe there), not the terminal page itself; it is listed even while
 *             the sidebar hides it (app/terminal/shown.ts), as its address opens it either way
 *   Pro       the Pro page, asking for the plans (#/pro/plans): the press asks for the list (src/plans/wanted.ts);
 *             only in a build that follows a licence (DEVTAB_EDITION_SOURCE `licensed`, vite.config.ts). The word is
 *             the plan's, not translated; the menu reads no licence, so it does not say «Get Pro» (pro-entry)
 *   Settings  the extension's options page (runtime.openOptionsPage)
 *
 * The order is the start page, then Projects and Terminal, then the rest. The titles are the sections' own
 * (src/shared/destinations.ts; items.test.ts holds them together) — that module is not imported: it brings the tools'
 * registry with React, and the menu stays light.
 *
 * Only relative imports of plain modules: scripts/e2e-toolbar.mjs reads the list outside the app.
 */
import { POPUP_TEXT } from './text';
import { newTab } from '../newTab';
import { openTarget } from '../toolbar/target';
import type { FromTab } from '../shared/pages';
import type { OpenDeps, Target } from '../toolbar/target';

/** What an item may use: the APIs of the popup page (none of them needs a permission) and the page opener. */
export interface MenuApi extends OpenDeps {
  tabs: OpenDeps['tabs'] & Pick<typeof chrome.tabs, 'query'>;
}

export interface MenuItem {
  /** Stable, for tests and the page's `data-item`. */
  id: string;
  /** What the menu shows. */
  title: string;
  /**
   * What choosing it opens; absent — the item acts on the tab it was opened on and opens nothing (a project's tab group,
   * ./projectTabGroup.ts).
   */
  opens?: Target;
  /** The address of a picture of the package drawn before the title (a project's mark); absent: none. */
  icon?: string;
  /**
   * Shown, focusable, chosen never: a row that says why nothing can be done here (saving an open tab,
   * ./projectOpenTab.ts). Its `open` is not called, and choosing it does not close the menu.
   */
  disabled?: boolean;
  /**
   * Chosen, it shows another view of the popup instead of closing it («All projects…», ./allProjects.ts): the menu calls
   * its `open` and stays, ready for another choice.
   */
  keepsOpen?: boolean;
  /** Opens it, from the current tab. The popup closes once it has resolved (unless it `keepsOpen`). */
  open(api: MenuApi): Promise<void>;
}

/** An item; its title is read at each use, in the page's language. */
const item = (id: string, title: () => string, opens: Target): MenuItem => ({
  id,
  get title() {
    return title();
  },
  opens,
  open: async api => {
    // The current tab: where a new tab goes next to, and whether it is incognito (both come without `tabs`).
    const [current] = await api.tabs.query({ active: true, currentWindow: true });
    await openTarget(opens, api, current as FromTab | undefined);
  },
});

/** The Pro page, asking for the plans (src/plans/wanted.ts PLANS_HASH; not imported: the menu stays light). */
const PLANS = '#/pro/plans';

/** Whether the build follows a licence (vite.config.ts `define`); outside a build (node, tests): no. */
const LICENSED = import.meta.env?.DEVTAB_EDITION_SOURCE === 'licensed';

/** The menu's items; `licensed` adds «Pro» above Settings. */
export const menuItemsOf = (licensed: boolean): readonly MenuItem[] => [
  item(newTab.start.id, () => newTab.start.title, newTab.start.opens),
  item('projects', () => POPUP_TEXT.projects, { route: '#/projects' }),
  item('terminal', () => POPUP_TEXT.terminal, { route: '#/terminal' }),
  item('tools', () => POPUP_TEXT.tools, { route: '#/tools' }),
  item('compare', () => POPUP_TEXT.compare, { route: '#/compare' }),
  item('history', () => POPUP_TEXT.history, { route: '#/history' }),
  ...(licensed ? [item('pro', () => 'Pro', { route: PLANS })] : []),
  item('settings', () => POPUP_TEXT.settings, { options: true }),
];

export const menuItems: readonly MenuItem[] = menuItemsOf(LICENSED);
