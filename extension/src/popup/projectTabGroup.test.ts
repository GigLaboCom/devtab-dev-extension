/**
 * The toolbar menu's items of a project's tab group (./projectTabGroup.ts, project-tab-group §4.7): what the service
 * worker answers for the tab the menu was opened on, drawn after the menu's own items; a choice asks the worker and
 * closes the menu once done; task 4's seam called only when it applies.
 */
import page from './index.html?raw';
import { menuItemsOf } from './items';
import { mountMenu } from './menu';
import { projectTabGroupItems, projectTabGroupMenu } from './projectTabGroup';
import { settle } from '@src/test/settle';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MenuApi } from './items';
import type { ProjectTabGroupAlsoAdd } from './projectTabGroup';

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
  it('items for the projects of the window, in order, with their marks, after Settings; «Remove from» for the tab’s own project', async () => {
    const w = worker({ v: 1, on: true, ownProject: false, current: P, projects: [Q] });
    const items = await projectTabGroupItems(w);
    expect(w.asked).toEqual([{ type: 'projectTabGroup/menu', v: 1, tabId: 31 }]);
    expect(items.map(i => [i.id, i.title, i.icon, i.opens])).toEqual([
      ['project-tab-group-add-p_hostile001', 'Add this tab to <img src=x onerror=alert(1)>␇', Q.icon, undefined],
      ['project-tab-group-remove', 'Remove from repo', P.icon, undefined],
    ]);
    const { buttons } = mount([...menuItemsOf(false), ...items]);
    const ids = buttons.map(b => b.dataset.item);
    expect(ids.indexOf('settings')).toBe(ids.length - 3);
    // The project's name as text, with its mark's square.
    const added = buttons.at(-2)!;
    expect(added.querySelector('img')!.getAttribute('src')).toBe(Q.icon);
    expect(added.querySelector('.kit-menu-item-text')!.textContent).toBe(
      'Add this tab to <img src=x onerror=alert(1)>␇',
    );
    expect(added.querySelectorAll('img')).toHaveLength(1);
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

  it('choosing one sends the request and closes the menu; task 4’s alsoAdd is called when it applies, and not otherwise', async () => {
    const w = worker({ v: 1, on: true, ownProject: false, current: P, projects: [Q] });
    const items = await projectTabGroupItems(w);
    const { host, buttons } = mount(items);
    buttons[0]!.click();
    await settle(() => expect(host.close).toHaveBeenCalledTimes(1));
    expect(w.asked.at(-1)).toEqual({ type: 'projectTabGroup/add', v: 1, tabId: 31, project: Q.id });

    const removing = mount(items);
    removing.buttons[1]!.click();
    await settle(() => expect(removing.host.close).toHaveBeenCalledTimes(1));
    expect(w.asked.at(-1)).toEqual({ type: 'projectTabGroup/remove', v: 1, tabId: 31 });

    // Task 4's seam: its words and its run after the grouping — the menu closes only once it is done.
    let finish: () => void = () => undefined;
    const alsoAdd: ProjectTabGroupAlsoAdd = {
      applies: tab => tab.id === 31,
      title: project => `Add this tab to ${project.name} and save its address`,
      run: vi.fn(() => new Promise<void>(done => (finish = done))),
    };
    const withSeam = await projectTabGroupItems({
      ...worker({ v: 1, on: true, ownProject: false, current: null, projects: [P] }),
      alsoAdd,
    });
    expect(withSeam[0]!.title).toBe('Add this tab to repo and save its address');
    const seamed = mount(withSeam);
    seamed.buttons[0]!.click();
    await settle(() => expect(alsoAdd.run).toHaveBeenCalledWith(TAB, P, 'grouped'));
    expect(seamed.host.close).not.toHaveBeenCalled();
    finish();
    await settle(() => expect(seamed.host.close).toHaveBeenCalledTimes(1));

    const notApplying: ProjectTabGroupAlsoAdd = { ...alsoAdd, applies: () => false, run: vi.fn(async () => undefined) };
    const plain = await projectTabGroupItems({
      ...worker({ v: 1, on: true, ownProject: false, current: null, projects: [P] }),
      alsoAdd: notApplying,
    });
    expect(plain[0]!.title).toBe('Add this tab to repo');
    const unseamed = mount(plain);
    unseamed.buttons[0]!.click();
    await settle(() => expect(unseamed.host.close).toHaveBeenCalledTimes(1));
    expect(notApplying.run).not.toHaveBeenCalled();
  });

  it('the list of every project gets the tab’s group, the window’s, and the same request for any project (popup-all-projects)', async () => {
    const OTHER = 'e_other00001';
    const w = worker({ v: 1, on: true, ownProject: false, current: P, projects: [Q] });
    const { items, picking } = await projectTabGroupMenu(w);
    expect(items.map(i => i.id)).toEqual(['project-tab-group-add-p_hostile001', 'project-tab-group-remove']);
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
