/**
 * The toolbar menu's items of a project's tab group (./projectTabGroup.ts, project-tab-group §4.7, popup-open-project
 * §4.3): what the service worker answers for the tab the menu was opened on — «Remove from {project}» drawn after the
 * menu's own items, and what the list of every project needs to put the tab into a group; no row per project, which
 * would take the tab (D103). A choice asks the worker and closes the menu once done.
 */
import page from './index.html?raw';
import { menuItemsOf } from './items';
import { mountMenu } from './menu';
import { projectTabGroupItems, projectTabGroupMenu } from './projectTabGroup';
import { settle } from '@src/test/settle';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MenuApi } from './items';

const P = { id: 'p_abcdefgh23', name: 'repo', icon: '/project-marks/blue/0052.svg' };
const Q = { id: 'p_hostile001', name: '<img src=x onerror=alert(1)>\u0007', icon: '/project-marks/red/0049.svg' };
const TAB = { id: 31, windowId: 2, index: 4, active: true } as chrome.tabs.Tab;

const worker = (menu: unknown, did: unknown = { v: 1, did: 'grouped' }) => {
  const asked: unknown[] = [];
  return {
    asked,
    runtime: {
      sendMessage: vi.fn(async (message: { type: string }) => {
        asked.push(message);
        return message.type === 'projectTabGroup/menu' ? menu : did;
      }),
    } as unknown as Pick<typeof chrome.runtime, 'sendMessage'>,
    tabs: { query: vi.fn(async () => [TAB]) } as unknown as Pick<typeof chrome.tabs, 'query'>,
  };
};

const mount = (items: Parameters<typeof mountMenu>[1]) => {
  document.body.innerHTML = new DOMParser().parseFromString(page, 'text/html').body.innerHTML;
  const host = { api: {} as MenuApi, close: vi.fn(), onError: vi.fn() };
  const buttons = mountMenu(
    { list: document.getElementById('menu')!, row: document.getElementById('menu-row') as HTMLTemplateElement },
    items,
    host,
  );
  return { host, buttons };
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('the menu’s items of a project’s tab group', () => {
  it('«Remove from» for the tab’s own project, with its mark, after Settings; no row for the window’s other projects', async () => {
    const w = worker({ v: 1, on: true, ownProject: false, current: Q, projects: [P] });
    const items = await projectTabGroupItems(w);
    expect(w.asked).toEqual([{ type: 'projectTabGroup/menu', v: 1, tabId: 31 }]);
    expect(items.map(i => [i.id, i.title, i.icon, i.opens])).toEqual([
      ['project-tab-group-remove', 'Remove from <img src=x onerror=alert(1)>␇', Q.icon, undefined],
    ]);
    const { buttons } = mount([...menuItemsOf(false), ...items]);
    const ids = buttons.map(b => b.dataset.item);
    expect(ids.indexOf('settings')).toBe(ids.length - 2);
    // The project's name as text, with its mark's square.
    const removing = buttons.at(-1)!;
    expect(removing.querySelector('img')!.getAttribute('src')).toBe(Q.icon);
    expect(removing.querySelector('.kit-menu-item-text')!.textContent).toBe(
      'Remove from <img src=x onerror=alert(1)>␇',
    );
    expect(removing.querySelectorAll('img')).toHaveLength(1);
    // A tab in no group: nothing, whatever groups the window holds.
    const ungrouped = worker({ v: 1, on: true, ownProject: false, current: null, projects: [P, Q] });
    expect(await projectTabGroupItems(ungrouped)).toEqual([]);
  });

  it('no items when off, on a project’s own page, or when the worker does not answer', async () => {
    expect(await projectTabGroupItems(worker({ v: 1, on: false }))).toEqual([]);
    expect(
      await projectTabGroupItems(worker({ v: 1, on: true, ownProject: true, current: null, projects: [] })),
    ).toEqual([]);
    expect(await projectTabGroupItems(worker(undefined))).toEqual([]);
    expect(await projectTabGroupItems(worker({ v: 1, on: true, projects: 'nonsense' }))).toEqual([]);
    const noTab = worker({ v: 1, on: false });
    noTab.tabs.query = vi.fn(async () => []) as never;
    expect(await projectTabGroupItems(noTab)).toEqual([]);
    expect(noTab.asked).toEqual([]);
  });

  it('choosing «Remove from» sends the request and closes the menu once done', async () => {
    const w = worker({ v: 1, on: true, ownProject: false, current: P, projects: [Q] });
    const items = await projectTabGroupItems(w);
    const { host, buttons } = mount(items);
    buttons[0]!.click();
    await settle(() => expect(host.close).toHaveBeenCalledTimes(1));
    expect(w.asked.at(-1)).toEqual({ type: 'projectTabGroup/remove', v: 1, tabId: 31 });
  });

  it('the list of every project gets the tab’s group, the window’s, and the same request for any project (popup-all-projects)', async () => {
    const OTHER = 'e_other00001';
    const w = worker({ v: 1, on: true, ownProject: false, current: P, projects: [Q] });
    const { items, picking } = await projectTabGroupMenu(w);
    expect(items.map(i => i.id)).toEqual(['project-tab-group-remove']);
    expect(picking!.current).toBe(P.id);
    expect([...picking!.here]).toEqual([Q.id]);
    expect(await picking!.add(OTHER)).toBe('grouped');
    expect(w.asked.at(-1)).toEqual({ type: 'projectTabGroup/add', v: 1, tabId: 31, project: OTHER });
    // An answer of another shape, or none: failed, never a rejection.
    const odd = worker({ v: 1, on: true, ownProject: false, current: null, projects: [] }, { nope: true });
    expect(await (await projectTabGroupMenu(odd)).picking!.add(OTHER)).toBe('failed');
    // Groups off, a project's own page: nothing for the list.
    expect((await projectTabGroupMenu(worker({ v: 1, on: false }))).picking).toBeUndefined();
    expect(
      (await projectTabGroupMenu(worker({ v: 1, on: true, ownProject: true, current: null, projects: [] }))).picking,
    ).toBeUndefined();
  });
});
