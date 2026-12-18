/**
 * The toolbar menu's «New project…» (project-from-open-tabs §4.2): the page «New project» in a new tab right of the one
 * the menu was opened on, told by its address what was open there — the tab's id, its window's and its group's, never
 * an address or a title (`#/projects/new?tab=…&window=…&group=…`, src/app/route.ts). From an incognito window the page
 * opens in a regular window with no ids (our pages never run in incognito), as the menu's other items. Always there,
 * after «Settings» and before the items about a project's tab group and saving the tab: the menu reads no edition, and
 * the page itself follows it. Nothing is asked of Chrome but the tab the menu was opened on (no permission).
 *
 * Only relative imports of plain modules: no React, nothing of the main page, not ../projects/permission (Check 12,
 * Check 16).
 */
import { POPUP_TEXT } from './text';
import { APP_PAGE } from '../shared/pages';
import { openTarget } from '../toolbar/target';
import type { FromTab } from '../shared/pages';
import type { MenuItem } from './items';

export const PROJECT_FROM_OPEN_TABS_ITEM = 'project-from-open-tabs-new';

/** The page's address without ids: where the item goes from an incognito window. */
const NEW_PROJECT = '#/projects/new';
/** Chrome's «no group». */
const NO_GROUP = -1;

/** The page's address for the tab the menu was opened on: its ids only, in src/app/route.ts's order. */
export const projectFromOpenTabsHash = (tab: Pick<chrome.tabs.Tab, 'id' | 'windowId' | 'groupId'>): string => {
  const ids = [
    ...(tab.id !== undefined ? [`tab=${tab.id}`] : []),
    `window=${tab.windowId}`,
    ...(typeof tab.groupId === 'number' && tab.groupId !== NO_GROUP ? [`group=${tab.groupId}`] : []),
  ];
  return `${NEW_PROJECT}?${ids.join('&')}`;
};

/** «New project…»: the page next to the tab, with what was open there. */
export const projectFromOpenTabsItem = (): MenuItem => ({
  id: PROJECT_FROM_OPEN_TABS_ITEM,
  get title() {
    return POPUP_TEXT.projectFromOpenTabsNew;
  },
  async open(api) {
    // The tab the menu was opened on: its id, window, place, group and whether it is incognito — no permission.
    const [current] = await api.tabs.query({ active: true, currentWindow: true });
    if (!current || current.incognito) {
      await openTarget({ route: NEW_PROJECT }, api, current as FromTab | undefined);
      return;
    }
    await api.tabs.create({
      url: api.runtime.getURL(APP_PAGE) + projectFromOpenTabsHash(current),
      windowId: current.windowId,
      index: current.index + 1,
      ...(current.id !== undefined && { openerTabId: current.id }),
      active: true,
    });
  },
});

/**
 * The menu's rows in their order: the attention first, the menu's own items, «New project…», then the tabs' items, and
 * «All projects…» (./allProjects.ts) last.
 */
export const menuRowsOf = (rows: {
  readonly first: MenuItem | null;
  readonly items: readonly MenuItem[];
  readonly groups: readonly MenuItem[];
  readonly saving: readonly MenuItem[];
  readonly all?: MenuItem | null;
}): MenuItem[] => [
  ...(rows.first ? [rows.first] : []),
  ...rows.items,
  projectFromOpenTabsItem(),
  ...rows.groups,
  ...rows.saving,
  ...(rows.all ? [rows.all] : []),
];
