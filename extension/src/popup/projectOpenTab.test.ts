/**
 * The toolbar menu's items that save the tab it was opened on (./projectOpenTab.ts, project-add-open-tab §4.4, §4.6,
 * §4.7) over a fake Chrome — the permission, the tab as Chrome gives it, the service worker's answer for task 3 — and
 * the stores of tasks 1–3 in memory: what is read and when, what is offered, what a choice writes, what is said.
 */
import page from './index.html?raw';
import { mountMenu } from './menu';
import { projectOpenTabMenu } from './projectOpenTab';
import { projectTabGroupItems } from './projectTabGroup';
import { memoryProjectLinks } from '../projects/projectLinks/storage';
import { PROJECT_LINKS_MAX } from '../projects/projectLinks/store';
import { projectMarkIconPath, projectMarkOf } from '../projects/projectMark';
import { memoryProjectMarks } from '../projects/projectMarks';
import { memoryRecentProjects } from '../projects/recentProjects';
import { settle } from '@src/test/settle';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AddProjectLinksAnswer, ProjectLink, ProjectLinks } from '../projects/projectLinks/store';
import type { MenuApi, MenuItem } from './items';
import type { ProjectOpenTabMenuDeps, ProjectOpenTabPhrase } from './projectOpenTab';

const OWN = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop/';
const TRACKER = 'https://tracker.example.com/browse/API-142';
const TITLE = 'API-142 · Tracker';
const P = { id: 'p_abcdefgh23', name: 'repo' };
const Q = { id: 'p_hostile001', name: '<img src=x onerror=alert(1)>\u0007' };
const R = { id: 'p_third00001', name: 'docs-site' };
const P_ICON = '/project-marks/blue/0052.svg';
const Q_ICON = '/project-marks/red/0049.svg';
const PHRASES: readonly ProjectOpenTabPhrase[] = ['read the tab for a project', 'save the tab to a project'];

/** The tab as Chrome gives it with activeTab: more fields than the module may read. */
const chromeTab = (over: Partial<chrome.tabs.Tab> = {}): chrome.tabs.Tab =>
  ({
    id: 31,
    windowId: 2,
    index: 4,
    active: true,
    url: TRACKER,
    title: TITLE,
    favIconUrl: 'https://tracker.example.com/favicon.ico',
    incognito: false,
    ...over,
  }) as chrome.tabs.Tab;

const link = (url: string, n: number): ProjectLink => ({
  id: `l_${String(n).padStart(10, 'a')}`,
  name: `link ${n}`,
  url,
});

interface SetUp {
  held?: boolean;
  tab?: chrome.tabs.Tab | null;
  groups?: unknown;
  links?: Record<string, readonly ProjectLink[]>;
  recent?: { id: string; name: string }[];
}

const setUp = ({
  held = true,
  tab = chromeTab(),
  groups = { v: 1, on: false },
  links = {},
  recent = [P, Q, R],
}: SetUp = {}) => {
  const asked: unknown[] = [];
  const said: string[] = [];
  const store = memoryProjectLinks(links, () => OWN);
  const contains = vi.fn(async () => held);
  const query = vi.fn(async () => (tab ? [tab] : []));
  const sendMessage = vi.fn(async (message: { type: string }) => {
    asked.push(message);
    return message.type === 'projectTabGroup/menu' ? groups : { v: 1, did: 'grouped' };
  });
  const deps: ProjectOpenTabMenuDeps = {
    permissions: { contains } as unknown as ProjectOpenTabMenuDeps['permissions'],
    tabs: { query } as unknown as ProjectOpenTabMenuDeps['tabs'],
    runtime: { sendMessage, getURL: (path: string) => OWN + path } as unknown as ProjectOpenTabMenuDeps['runtime'],
    recent: memoryRecentProjects(recent),
    links: store,
    marks: memoryProjectMarks([[R.id, { colour: 'green' }]]),
    warn: (what: ProjectOpenTabPhrase) => void said.push(what),
  };
  return { deps, asked, said, store, contains, query, sendMessage };
};

/** The page's APIs a menu item gets: one that would open something says so. */
const menuApi = () => {
  const created = vi.fn();
  const api = {
    tabs: { create: created, update: vi.fn(), query: vi.fn(async () => []) },
    windows: { update: vi.fn() },
    runtime: { openOptionsPage: vi.fn() },
  } as unknown as MenuApi;
  return { api, created };
};

const mount = (items: readonly MenuItem[]) => {
  document.body.innerHTML = new DOMParser().parseFromString(page, 'text/html').body.innerHTML;
  const host = { api: menuApi().api, close: vi.fn(), onError: vi.fn() };
  const buttons = mountMenu(
    { list: document.getElementById('menu')!, row: document.getElementById('menu-row') as HTMLTemplateElement },
    items,
    host,
  );
  return { host, buttons };
};

const groupsOn = (projects: object[], current: object | null = null) => ({
  v: 1,
  on: true,
  ownProject: false,
  current,
  projects,
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('the menu’s items that save its tab to a project', () => {
  it('without activeTab the tab is not read and no alsoAdd is given', async () => {
    const { deps, asked, contains, query } = setUp({ held: false });
    const menu = await projectOpenTabMenu(deps);
    expect(menu).toEqual({ items: [] });
    expect(menu.alsoAdd).toBeUndefined();
    expect(contains).toHaveBeenCalledWith({ permissions: ['activeTab'] });
    expect(query).not.toHaveBeenCalled();
    expect(asked).toEqual([]);
  });

  it('the tab is asked for once, and only its id, address, title and incognito are kept', async () => {
    const read = new Set<PropertyKey>();
    const tab = new Proxy(chromeTab(), {
      get(target, key, receiver) {
        read.add(key);
        return Reflect.get(target, key, receiver);
      },
    });
    const { deps, query } = setUp({ tab });
    const menu = await projectOpenTabMenu(deps);
    expect(menu.items.map(i => i.id)).toEqual([
      `project-open-tab-save-${P.id}`,
      `project-open-tab-save-${Q.id}`,
      `project-open-tab-save-${R.id}`,
    ]);
    expect(query).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith({ active: true, currentWindow: true });
    expect([...read].filter(k => typeof k === 'string').sort()).toEqual(['id', 'incognito', 'title', 'url']);
  });

  it('«Save this tab to …» saves the address and the title through task 2’s add and opens nothing; the item resolves after the write', async () => {
    const { deps, store } = setUp();
    let release: () => void = () => undefined;
    const gate = new Promise<void>(done => (release = done));
    const add = vi.fn(async (project: string, links: Parameters<ProjectLinks['add']>[1]) => {
      await gate;
      return store.add(project, links);
    });
    const menu = await projectOpenTabMenu({ ...deps, links: { list: store.list, add } });
    const item = menu.items[0]!;
    expect([item.id, item.title, item.opens, item.disabled]).toEqual([
      `project-open-tab-save-${P.id}`,
      'Save this tab to repo',
      undefined,
      undefined,
    ]);
    const { api, created } = menuApi();
    let done = false;
    const opening = item.open(api).then(() => void (done = true));
    await settle(() => expect(add).toHaveBeenCalledWith(P.id, [{ url: TRACKER, name: TITLE }]));
    expect(done).toBe(false);
    release();
    await opening;
    expect(store.kept.get(P.id)).toEqual([expect.objectContaining({ url: TRACKER, name: TITLE })]);
    expect(created).not.toHaveBeenCalled();
    // A page without a title of its own: no name is given, task 2 makes it from the address.
    const untitled = setUp({ tab: chromeTab({ title: 'tracker.example.com/browse/API-142' }) });
    const plain = await projectOpenTabMenu(untitled.deps);
    await plain.items[0]!.open(menuApi().api);
    expect(untitled.store.kept.get(P.id)).toEqual([
      expect.objectContaining({ url: TRACKER, name: 'tracker.example.com/browse/API-142' }),
    ]);
  });

  it('alsoAdd applies to the tab it read, says «and save it» where saving will happen and task 3’s own words where it will not, and its run saves whatever task 3 answered', async () => {
    const groups = groupsOn([
      { ...P, icon: P_ICON },
      { ...Q, icon: Q_ICON },
    ]);
    const { deps, store, asked } = setUp({ groups, links: { [Q.id]: [link(TRACKER, 1)] } });
    const menu = await projectOpenTabMenu(deps);
    const alsoAdd = menu.alsoAdd!;
    expect(alsoAdd.applies(chromeTab())).toBe(true);
    expect(alsoAdd.applies(chromeTab({ id: 32 }))).toBe(false);
    expect(alsoAdd.title({ ...P, icon: P_ICON })).toBe('Add this tab to repo and save it');
    expect(alsoAdd.title({ ...Q, icon: Q_ICON })).toBe('Add this tab to <img src=x onerror=alert(1)>␇');
    // Task 3's items over the real seam: the words come from here, the grouping is task 3's message.
    const grouped = await projectTabGroupItems({ runtime: deps.runtime, tabs: deps.tabs, alsoAdd });
    expect(grouped.map(i => i.title)).toEqual([
      'Add this tab to repo and save it',
      'Add this tab to <img src=x onerror=alert(1)>␇',
    ]);
    await grouped[0]!.open(menuApi().api);
    expect(asked.at(-1)).toEqual({ type: 'projectTabGroup/add', v: 1, tabId: 31, project: P.id });
    expect(store.kept.get(P.id)).toEqual([expect.objectContaining({ url: TRACKER, name: TITLE })]);
    // Saved whatever task 3 answered; a project with the address already is not written again.
    for (const did of ['failed', 'off', 'gone', 'refused'] as const) {
      const again = setUp({ groups });
      const seam = (await projectOpenTabMenu(again.deps)).alsoAdd!;
      await seam.run(chromeTab(), { ...P, icon: P_ICON }, did);
      expect([did, again.store.kept.get(P.id)?.length]).toEqual([did, 1]);
    }
    const add = vi.spyOn(store, 'add');
    await alsoAdd.run(chromeTab(), { ...Q, icon: Q_ICON }, 'grouped');
    expect(add).not.toHaveBeenCalled();
    // Rows of this task: the recent ones task 3 does not name.
    expect(menu.items.map(i => i.id)).toEqual([`project-open-tab-save-${R.id}`]);
    // Groups off, or nothing of the tab to save: no seam.
    expect((await projectOpenTabMenu(setUp().deps)).alsoAdd).toBeUndefined();
    expect(
      (await projectOpenTabMenu(setUp({ groups, tab: chromeTab({ url: 'chrome://settings/' }) }).deps)).alsoAdd,
    ).toBeUndefined();
  });

  it('disabled rows for «saved», «full» and «cannot be saved»; they have no opens and their open is never called', async () => {
    // A full list: PROJECT_LINKS_MAX links (project-parts §4.13: a thousand, no longer fifty).
    const full = Array.from({ length: PROJECT_LINKS_MAX }, (_, n) => link(`https://other.example.com/${n}`, n));
    const { deps, store } = setUp({ links: { [P.id]: [link(TRACKER, 1)], [Q.id]: full } });
    const menu = await projectOpenTabMenu(deps);
    expect(menu.items.map(i => [i.id, i.title, i.disabled ?? false, i.opens])).toEqual([
      [`project-open-tab-saved-${P.id}`, 'Saved to repo already', true, undefined],
      [`project-open-tab-full-${Q.id}`, '<img src=x onerror=alert(1)>␇ keeps 1,000 links at most', true, undefined],
      [`project-open-tab-save-${R.id}`, 'Save this tab to docs-site', false, undefined],
    ]);
    const watched = menu.items.map(i => ({ ...i, title: i.title, open: vi.fn(i.open) }));
    const { host, buttons } = mount(watched);
    buttons[0]!.click();
    buttons[1]!.click();
    await settle(() => expect(buttons[1]!.getAttribute('aria-disabled')).toBe('true'));
    expect(watched[0]!.open).not.toHaveBeenCalled();
    expect(watched[1]!.open).not.toHaveBeenCalled();
    expect(host.close).not.toHaveBeenCalled();
    expect(store.kept.get(P.id)).toHaveLength(1);
    // An http(s) address task 2 refuses: one row, without a mark.
    for (const url of ['https://user:pass@tracker.example.com/x', `https://tracker.example.com/${'a'.repeat(3000)}`]) {
      const cannot = await projectOpenTabMenu(setUp({ tab: chromeTab({ url }) }).deps);
      expect(cannot.items.map(i => [i.id, i.title, i.disabled, i.icon, i.opens])).toEqual([
        ['project-open-tab-cannot', 'This tab’s address cannot be saved', true, undefined, undefined],
      ]);
      expect(cannot.alsoAdd).toBeUndefined();
    }
  });

  it('the rows carry the project’s mark: task 3’s icon for its projects, the computed one for the others', async () => {
    const { deps } = setUp({ groups: groupsOn([], { ...P, icon: P_ICON }) });
    const menu = await projectOpenTabMenu(deps);
    expect(menu.items.map(i => [i.id, i.icon])).toEqual([
      [`project-open-tab-save-${P.id}`, P_ICON],
      [`project-open-tab-save-${Q.id}`, projectMarkIconPath(projectMarkOf(Q))],
      [`project-open-tab-save-${R.id}`, projectMarkIconPath(projectMarkOf(R, { colour: 'green' }))],
    ]);
    expect(menu.items[2]!.icon).toMatch(/^\/project-marks\/green\//);
    const { buttons } = mount(menu.items);
    expect(buttons[1]!.querySelector('.kit-menu-item-text')!.textContent).toBe(
      'Save this tab to <img src=x onerror=alert(1)>␇',
    );
    expect(buttons[1]!.querySelectorAll('img')).toHaveLength(1);
  });

  it('a refused write (storage, failed) logs its fixed phrase; duplicate and full log nothing; nothing ever rejects', async () => {
    const refusing = (reason: string): Pick<ProjectLinks, 'list' | 'add'> => ({
      list: async () => [],
      add: async () => ({ added: [], refused: [{ index: 0, reason }] }) as unknown as AddProjectLinksAnswer,
    });
    for (const [reason, phrases] of [
      ['storage', ['save the tab to a project']],
      ['failed', ['save the tab to a project']],
      ['duplicate', []],
      ['full', []],
    ] as const) {
      const { deps, said } = setUp();
      const menu = await projectOpenTabMenu({ ...deps, links: refusing(reason) });
      await expect(menu.items[0]!.open(menuApi().api)).resolves.toBeUndefined();
      expect([reason, said]).toEqual([reason, phrases]);
    }
    const { deps, said } = setUp();
    const menu = await projectOpenTabMenu({
      ...deps,
      links: { list: async () => [], add: () => Promise.reject(new Error(`quota for ${TRACKER}`)) },
    });
    await expect(menu.items[0]!.open(menuApi().api)).resolves.toBeUndefined();
    expect(said).toEqual(['save the tab to a project']);
  });

  it('the log hears only this module’s fixed phrases: no address, no title, no name, no error', async () => {
    const said: string[] = [];
    const warn = (what: ProjectOpenTabPhrase) => void said.push(what);
    const failing = setUp();
    failing.query.mockRejectedValueOnce(new Error(`No tab with url ${TRACKER} and title ${TITLE}`));
    await projectOpenTabMenu({ ...failing.deps, warn });
    const refusing = setUp();
    const menu = await projectOpenTabMenu({
      ...refusing.deps,
      warn,
      links: { list: async () => [], add: () => Promise.reject(new Error(`${Q.name}: ${TRACKER}`)) },
    });
    await menu.items[0]!.open(menuApi().api);
    expect(said).toEqual(['read the tab for a project', 'save the tab to a project']);
    for (const phrase of said) {
      expect(PHRASES).toContain(phrase);
      expect(phrase).not.toMatch(/tracker|API-142|repo|img/);
    }
  });

  it('nothing of the tab goes to the service worker: the one message is task 3’s projectTabGroup/menu with the tab’s id', async () => {
    const { deps, asked } = setUp({ groups: groupsOn([]) });
    const menu = await projectOpenTabMenu(deps);
    await menu.items[0]!.open(menuApi().api);
    expect(asked).toEqual([{ type: 'projectTabGroup/menu', v: 1, tabId: 31 }]);
    expect(JSON.stringify(asked)).not.toMatch(/tracker|API-142/);
    // A page that cannot be saved: not even that is asked.
    const own = setUp({ tab: chromeTab({ url: `${OWN}src/app/index.html#/tools` }) });
    expect(await projectOpenTabMenu(own.deps)).toEqual({ items: [] });
    expect(own.asked).toEqual([]);
  });

  it('any failure while reading — no rows, no alsoAdd', async () => {
    const failures: ((deps: ProjectOpenTabMenuDeps) => ProjectOpenTabMenuDeps)[] = [
      deps => ({ ...deps, tabs: { query: () => Promise.reject(new Error('no window')) } }),
      deps => ({ ...deps, recent: { list: () => Promise.reject(new Error('storage')) } }),
      deps => ({ ...deps, links: { ...deps.links, list: () => Promise.reject(new Error('storage')) } }),
      deps => ({ ...deps, marks: { getMany: () => Promise.reject(new Error('storage')) } }),
      deps => ({
        ...deps,
        runtime: {
          ...deps.runtime,
          getURL: () => {
            throw new Error('the extension was reloaded');
          },
        },
      }),
    ];
    for (const fail of failures) {
      const { deps, said } = setUp({ groups: groupsOn([{ ...P, icon: P_ICON }]) });
      const menu = await projectOpenTabMenu(fail(deps));
      expect(menu).toEqual({ items: [] });
      expect(said).toEqual(['read the tab for a project']);
    }
    // No answer about the groups is groups off, not a failure.
    const quiet = setUp();
    quiet.sendMessage.mockRejectedValueOnce(new Error('Could not establish connection'));
    const menu = await projectOpenTabMenu(quiet.deps);
    expect(menu.items).toHaveLength(3);
    expect(menu.alsoAdd).toBeUndefined();
    expect(quiet.said).toEqual([]);
  });

  it('the list of every project saves the same way: any project’s state for the address, and the same add (popup-all-projects)', async () => {
    const OTHER = 'e_other00001';
    const full = Array.from({ length: PROJECT_LINKS_MAX }, (_, n) => link(`https://other.example.com/${n}`, n));
    const { deps, store } = setUp({ links: { [P.id]: [link(TRACKER, 1)], [Q.id]: full } });
    const menu = await projectOpenTabMenu(deps);
    expect(menu.projects).toEqual([P.id, Q.id, R.id]);
    const states = await menu.saving!.states([P.id, Q.id, R.id, OTHER]);
    expect([...states]).toEqual([
      [P.id, 'saved'],
      [Q.id, 'full'],
      [R.id, 'save'],
      [OTHER, 'save'],
    ]);
    await menu.saving!.save(OTHER);
    expect(await store.list(OTHER)).toMatchObject([{ url: TRACKER, name: TITLE }]);
    // Nothing of the tab can be saved: nothing for the list either.
    expect((await projectOpenTabMenu(setUp({ held: false }).deps)).saving).toBeUndefined();
    const refused = await projectOpenTabMenu(
      setUp({ tab: chromeTab({ url: 'https://user:secret@tracker.example.com/' }) }).deps,
    );
    expect(refused.items.map(i => i.id)).toEqual(['project-open-tab-cannot']);
    expect(refused.saving).toBeUndefined();
  });
});
