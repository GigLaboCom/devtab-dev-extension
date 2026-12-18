// @vitest-environment node
/**
 * The toolbar menu's «New project…» (./projectFromOpenTabs.ts, project-from-open-tabs §4.2): the page next to the tab
 * the menu was opened on, told the tab's, the window's and the group's ids — never an address; from an incognito window,
 * no ids in a regular one; its place among the rows; and a module the menu may load.
 */
import { menuItems } from './items';
import { PROJECT_FROM_OPEN_TABS_ITEM, menuRowsOf, projectFromOpenTabsItem } from './projectFromOpenTabs';
import { parseRoute } from '@src/app/route';
import { APP_PAGE } from '@src/shared/pages';
import { fakeTabs } from '@src/test/fakes';
import { reuseTab } from '@src/toolbar/reuseTab';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { MenuItem } from './items';

const PAGE = `chrome-extension://test/${APP_PAGE}`;
const deps = (...args: Parameters<typeof fakeTabs>) => ({ ...fakeTabs(...args), opener: reuseTab });

describe('the toolbar menu’s «New project…»', () => {
  it('the item opens the new project page next to the tab with its tab, window and group ids, never an address', async () => {
    const item = projectFromOpenTabsItem();
    expect(item.id).toBe(PROJECT_FROM_OPEN_TABS_ITEM);
    expect(item.title).toBe('New project…');
    // Chrome may give the address and title (`tabs` held for Recently closed): neither goes into the page's address.
    const api = deps([], {
      id: 31,
      windowId: 2,
      index: 4,
      groupId: 7,
      incognito: false,
      url: 'https://tracker.example.com/browse/API-142',
      title: 'API-142 · Tracker',
    });
    await item.open(api);
    expect(api.tabs.query).toHaveBeenCalledWith({ active: true, currentWindow: true });
    expect(api.tabs.create).toHaveBeenCalledWith({
      url: `${PAGE}#/projects/new?tab=31&window=2&group=7`,
      windowId: 2,
      index: 5,
      openerTabId: 31,
      active: true,
    });
    const url = (api.tabs.create.mock.calls[0]![0] as chrome.tabs.CreateProperties).url!;
    expect(url).not.toMatch(/tracker|API-142/);
    // The page reads the same ids back.
    expect(parseRoute(url.slice(url.indexOf('#'))).newProjectFrom).toEqual({ tab: 31, window: 2, group: 7 });
    // In no group: no group id; nothing is brought forward instead — a new page each time.
    const ungrouped = deps([{ tabId: 4, windowId: 1, documentUrl: `${PAGE}#/projects/new` }], {
      id: 10,
      windowId: 1,
      index: 2,
      groupId: -1,
      incognito: false,
    });
    await item.open(ungrouped);
    expect(ungrouped.tabs.create).toHaveBeenCalledWith({
      url: `${PAGE}#/projects/new?tab=10&window=1`,
      windowId: 1,
      index: 3,
      openerTabId: 10,
      active: true,
    });
    expect(ungrouped.tabs.update).not.toHaveBeenCalled();
  });

  it('an incognito tab opens the page without ids in a normal window', async () => {
    const api = deps([], { id: 20, windowId: 9, index: 0, groupId: 3, incognito: true }, 2);
    await projectFromOpenTabsItem().open(api);
    expect(api.tabs.create).toHaveBeenCalledWith({ url: `${PAGE}#/projects/new` });
    expect(api.windows.update).toHaveBeenCalledWith(2, { focused: true });
  });

  it('the module reaches neither the Native Messaging permission nor React', () => {
    const source = readFileSync(fileURLToPath(new URL('./projectFromOpenTabs.ts', import.meta.url)), 'utf8');
    const imports = [...source.matchAll(/^import .* from '([^']+)';$/gm)].map(m => m[1]);
    expect([...new Set(imports)].sort()).toEqual(['../shared/pages', '../toolbar/target', './items', './text']);
    // The code, without its comments (which name what it keeps away from).
    const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    expect(code).not.toMatch(/nativeMessaging|projects\/permission|react/i);
  });

  it('New project… comes after Settings, then the projects to open and «All projects…», then the tab’s items', () => {
    const row = (id: string): MenuItem => ({ id, title: id, open: () => Promise.resolve() });
    const rows = menuRowsOf({
      first: row('terminals-waiting'),
      items: menuItems,
      projects: [row('open-project-p_abc'), row('open-project-e_def')],
      all: row('all-projects'),
      tab: row('tab-to-project'),
      saving: [row('project-open-tab-cannot')],
      groups: [row('project-tab-group-remove')],
    });
    const ids = rows.map(r => r.id);
    expect(ids[0]).toBe('terminals-waiting');
    expect(ids.slice(ids.indexOf('settings'))).toEqual([
      'settings',
      PROJECT_FROM_OPEN_TABS_ITEM,
      'open-project-p_abc',
      'open-project-e_def',
      'all-projects',
      'tab-to-project',
      'project-open-tab-cannot',
      'project-tab-group-remove',
    ]);
    // Without the attention row, the projects and the tab's items: right after Settings, last.
    expect(
      menuRowsOf({ first: null, items: menuItems, groups: [], saving: [] })
        .map(r => r.id)
        .slice(-2),
    ).toEqual(['settings', PROJECT_FROM_OPEN_TABS_ITEM]);
  });
});
