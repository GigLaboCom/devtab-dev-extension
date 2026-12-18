/**
 * The toolbar menu's saving of the tab it was opened on (./projectOpenTab.ts, project-add-open-tab §4.4, §4.6, §4.7,
 * popup-open-project §4.3) over a fake Chrome — the permission, the tab as Chrome gives it — and task 2's store in
 * memory: what is read and when, what the list of every project gets, what a save writes, what is said. No row per
 * project: choosing a project opens it (D103); only «This tab’s address cannot be saved» stays a row.
 */
import page from './index.html?raw';
import { mountMenu } from './menu';
import { projectOpenTabMenu } from './projectOpenTab';
import { memoryProjectLinks } from '../projects/projectLinks/storage';
import { PROJECT_LINKS_MAX } from '../projects/projectLinks/store';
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
  links?: Record<string, readonly ProjectLink[]>;
}

const setUp = ({ held = true, tab = chromeTab(), links = {} }: SetUp = {}) => {
  const said: string[] = [];
  const store = memoryProjectLinks(links, () => OWN);
  const contains = vi.fn(async () => held);
  const query = vi.fn(async () => (tab ? [tab] : []));
  const deps: ProjectOpenTabMenuDeps = {
    permissions: { contains } as unknown as ProjectOpenTabMenuDeps['permissions'],
    tabs: { query } as unknown as ProjectOpenTabMenuDeps['tabs'],
    runtime: { getURL: (path: string) => OWN + path } as unknown as ProjectOpenTabMenuDeps['runtime'],
    links: store,
    warn: (what: ProjectOpenTabPhrase) => void said.push(what),
  };
  return { deps, said, store, contains, query };
};

const mount = (items: readonly MenuItem[]) => {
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

describe('the menu’s saving of its tab to a project', () => {
  it('without activeTab the tab is not read and nothing is offered', async () => {
    const { deps, contains, query } = setUp({ held: false });
    expect(await projectOpenTabMenu(deps)).toEqual({ items: [] });
    expect(contains).toHaveBeenCalledWith({ permissions: ['activeTab'] });
    expect(query).not.toHaveBeenCalled();
  });

  it('the tab is asked for once, and only its id, address, title and incognito are kept; no rows, saving for the list', async () => {
    const read = new Set<PropertyKey>();
    const tab = new Proxy(chromeTab(), {
      get(target, key, receiver) {
        read.add(key);
        return Reflect.get(target, key, receiver);
      },
    });
    const { deps, query } = setUp({ tab });
    const menu = await projectOpenTabMenu(deps);
    expect(menu.items).toEqual([]);
    expect(menu.saving).toBeDefined();
    expect(query).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith({ active: true, currentWindow: true });
    expect([...read].filter(k => typeof k === 'string').sort()).toEqual(['id', 'incognito', 'title', 'url']);
  });

  it('the list’s save writes the address and the title through task 2’s add and resolves after the write', async () => {
    const { deps, store } = setUp();
    let release: () => void = () => undefined;
    const gate = new Promise<void>(done => (release = done));
    const add = vi.fn(async (project: string, links: Parameters<ProjectLinks['add']>[1]) => {
      await gate;
      return store.add(project, links);
    });
    const menu = await projectOpenTabMenu({ ...deps, links: { list: store.list, add } });
    let done = false;
    const saving = menu.saving!.save(P.id).then(() => void (done = true));
    await settle(() => expect(add).toHaveBeenCalledWith(P.id, [{ url: TRACKER, name: TITLE }]));
    expect(done).toBe(false);
    release();
    await saving;
    expect(store.kept.get(P.id)).toEqual([expect.objectContaining({ url: TRACKER, name: TITLE })]);
    // A page without a title of its own: no name is given, task 2 makes it from the address.
    const untitled = setUp({ tab: chromeTab({ title: 'tracker.example.com/browse/API-142' }) });
    await (await projectOpenTabMenu(untitled.deps)).saving!.save(P.id);
    expect(untitled.store.kept.get(P.id)).toEqual([
      expect.objectContaining({ url: TRACKER, name: 'tracker.example.com/browse/API-142' }),
    ]);
  });

  it('the list’s states: any project’s state for the address — saved, full, room — read when asked', async () => {
    const OTHER = 'e_other00001';
    // A full list: PROJECT_LINKS_MAX links (project-parts §4.13: a thousand, no longer fifty).
    const full = Array.from({ length: PROJECT_LINKS_MAX }, (_, n) => link(`https://other.example.com/${n}`, n));
    const { deps, store } = setUp({ links: { [P.id]: [link(TRACKER, 1)], [Q.id]: full } });
    const menu = await projectOpenTabMenu(deps);
    const states = await menu.saving!.states([P.id, Q.id, R.id, OTHER]);
    expect([...states]).toEqual([
      [P.id, 'saved'],
      [Q.id, 'full'],
      [R.id, 'save'],
      [OTHER, 'save'],
    ]);
    await menu.saving!.save(OTHER);
    expect(await store.list(OTHER)).toMatchObject([{ url: TRACKER, name: TITLE }]);
    // Saved meanwhile: read again, the state follows.
    expect((await menu.saving!.states([OTHER])).get(OTHER)).toBe('saved');
    // A list that cannot be read counts as one with room.
    const failing = await projectOpenTabMenu({
      ...deps,
      links: { ...store, list: () => Promise.reject(new Error('storage')) },
    });
    expect([...(await failing.saving!.states([P.id]))]).toEqual([[P.id, 'save']]);
  });

  it('an http(s) address task 2 refuses: one disabled row, without a mark, never chosen; nothing for the list', async () => {
    for (const url of ['https://user:pass@tracker.example.com/x', `https://tracker.example.com/${'a'.repeat(3000)}`]) {
      const menu = await projectOpenTabMenu(setUp({ tab: chromeTab({ url }) }).deps);
      expect(menu.items.map(i => [i.id, i.title, i.disabled, i.icon, i.opens])).toEqual([
        ['project-open-tab-cannot', 'This tab’s address cannot be saved', true, undefined, undefined],
      ]);
      expect(menu.saving).toBeUndefined();
      const watched = menu.items.map(i => ({ ...i, title: i.title, open: vi.fn(i.open) }));
      const { host, buttons } = mount(watched);
      buttons[0]!.click();
      await settle(() => expect(buttons[0]!.getAttribute('aria-disabled')).toBe('true'));
      expect(watched[0]!.open).not.toHaveBeenCalled();
      expect(host.close).not.toHaveBeenCalled();
    }
    // Our own pages, Chrome's, incognito, no tab: nothing at all.
    for (const tab of [
      chromeTab({ url: `${OWN}src/app/index.html#/tools` }),
      chromeTab({ url: 'chrome://settings/' }),
      chromeTab({ incognito: true }),
    ])
      expect(await projectOpenTabMenu(setUp({ tab }).deps)).toEqual({ items: [] });
    expect(await projectOpenTabMenu(setUp({ tab: null }).deps)).toEqual({ items: [] });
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
      await expect(menu.saving!.save(P.id)).resolves.toBeUndefined();
      expect([reason, said]).toEqual([reason, phrases]);
    }
    const { deps, said } = setUp();
    const menu = await projectOpenTabMenu({
      ...deps,
      links: { list: async () => [], add: () => Promise.reject(new Error(`quota for ${TRACKER}`)) },
    });
    await expect(menu.saving!.save(P.id)).resolves.toBeUndefined();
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
    await menu.saving!.save(Q.id);
    expect(said).toEqual(['read the tab for a project', 'save the tab to a project']);
    for (const phrase of said) {
      expect(PHRASES).toContain(phrase);
      expect(phrase).not.toMatch(/tracker|API-142|repo|img/);
    }
  });

  it('any failure while reading — nothing offered, the fixed phrase said', async () => {
    const failures: ((deps: ProjectOpenTabMenuDeps) => ProjectOpenTabMenuDeps)[] = [
      deps => ({ ...deps, tabs: { query: () => Promise.reject(new Error('no window')) } }),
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
      const { deps, said } = setUp();
      expect(await projectOpenTabMenu(fail(deps))).toEqual({ items: [] });
      expect(said).toEqual(['read the tab for a project']);
    }
  });
});
