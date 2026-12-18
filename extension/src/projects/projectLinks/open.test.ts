/**
 * The one opener of a project's links (./open.ts), over a fake browser and the page's memory of tabs: what opens where,
 * what comes forward, what the placement is told, what the log hears.
 */
import { PROJECT_LINK_OPENER_PHRASES, createProjectLinkOpener } from './open';
import { memoryProjectLinkTabs } from './tabs';
import { describe, expect, it } from 'vitest';
import type { ProjectLinkBrowser } from './open';
import type { ProjectLinkOwner, ProjectLinkPageTab, ProjectLinkPlacement, ProjectLinkTab } from './placement';
import type { ProjectLink } from './store';

const OWN = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop/';
const PROJECT: ProjectLinkOwner = { id: 'p_abcdefgh23', name: 'repo' };
const link = (id: string, url: string, name = id): ProjectLink => ({ id, name, url });
const TRACKER = link('l_aaaaaaaaaa', 'https://tracker.example.com/browse/API-142', 'Tracker');
const CI = link('l_bbbbbbbbbb', 'http://ci.example.com/pipelines/main', 'CI');
const DOCS = link('l_cccccccccc', 'https://docs.example.com/deploy', 'Docs');

interface FakeTab {
  id: number;
  windowId: number;
  index: number;
  active: boolean;
  url: string;
  openerTabId?: number;
}

/** Chrome's tabs as the opener sees them: the page's own tab 1 at index 4 of window 7. */
const fakeBrowser = (options: { page?: ProjectLinkPageTab | null; refuse?: (url: string) => boolean } = {}) => {
  const page = options.page === undefined ? { id: 1, windowId: 7, index: 4 } : options.page;
  const tabs = new Map<number, FakeTab>();
  let next = 100;
  const focused: number[] = [];
  const created: Parameters<ProjectLinkBrowser['create']>[0][] = [];
  const listeners = new Set<(tab: number) => void>();
  const browser: ProjectLinkBrowser = {
    current: () => Promise.resolve(page),
    create(tab) {
      created.push(tab);
      if (options.refuse?.(tab.url)) return Promise.reject(new Error(`Cannot open ${tab.url}`));
      const made: FakeTab = { id: next++, windowId: tab.windowId ?? 9, index: tab.index ?? 0, ...tab };
      tabs.set(made.id, made);
      return Promise.resolve({ id: made.id, windowId: made.windowId });
    },
    find: id => Promise.resolve(tabs.has(id) ? { id, windowId: tabs.get(id)!.windowId } : null),
    focus(tab) {
      focused.push(tab.id);
      return Promise.resolve();
    },
    onRemoved(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  const close = (id: number): void => {
    tabs.delete(id);
    for (const listener of listeners) listener(id);
  };
  const move = (id: number, windowId: number): void => void (tabs.get(id)!.windowId = windowId);
  return { browser, tabs, created, focused, close, move, listeners };
};

const setUp = (
  options: Parameters<typeof fakeBrowser>[0] & {
    placement?: ProjectLinkPlacement;
    placeOf?: (project: string) => Promise<'beside' | 'end'>;
  } = {},
) => {
  const fake = fakeBrowser(options);
  const memory = memoryProjectLinkTabs();
  const placed: {
    tab: ProjectLinkTab;
    project: ProjectLinkOwner;
    page: ProjectLinkPageTab | null;
    known: number | null;
  }[] = [];
  const said: string[] = [];
  const placement: ProjectLinkPlacement = options.placement ?? {
    async place(tab, project, page) {
      placed.push({ tab, project, page, known: await memory.get(project.id, TRACKER.id) });
    },
  };
  const opener = createProjectLinkOpener({
    browser: fake.browser,
    tabs: memory,
    placement,
    own: () => OWN,
    ...(options.placeOf && { placeOf: options.placeOf }),
    warn: what => said.push(what),
  });
  return { ...fake, memory, placed, said, opener };
};

describe('the opener of a project’s links', () => {
  it('the address is read again before anything opens: a refused one never reaches the browser', async () => {
    const { opener, created } = setUp();
    for (const url of ['javascript:alert(1)', 'data:text/html,x', 'file:///etc/hosts', `${OWN}src/app/index.html`])
      for (const way of ['front', 'background', 'fresh'] as const)
        expect((await opener.open(PROJECT, link('l_dddddddddd', url), way)).did).toBe('refused');
    expect(await opener.open(PROJECT, link('l_dddddddddd', `${OWN}x.html`), 'front')).toEqual({
      did: 'refused',
      reason: 'own-page',
    });
    expect(await opener.openAll(PROJECT, [link('l_dddddddddd', 'javascript:alert(1)')])).toEqual({
      opened: 0,
      already: 0,
      failed: 1,
    });
    expect(created).toEqual([]);
  });

  it('front: the remembered tab comes forward with its window; with none, a new active tab right of the project’s tab, its opener the project’s tab', async () => {
    const { opener, created, focused, tabs, memory } = setUp();
    const first = await opener.open(PROJECT, TRACKER, 'front');
    expect(first).toEqual({ did: 'opened', tab: 100 });
    expect(created).toEqual([{ url: TRACKER.url, active: true, windowId: 7, index: 5, openerTabId: 1 }]);
    expect(await memory.get(PROJECT.id, TRACKER.id)).toBe(100);
    expect(tabs.get(100)!.active).toBe(true);
    expect(await opener.open(PROJECT, TRACKER, 'front')).toEqual({ did: 'focused', tab: 100 });
    expect(focused).toEqual([100]);
    expect(created).toHaveLength(1);
  });

  it('background: an open link is said to be open; a closed one opens without leaving the page', async () => {
    const { opener, created, focused } = setUp();
    expect(await opener.open(PROJECT, CI, 'background')).toEqual({ did: 'opened', tab: 100 });
    expect(created[0]).toEqual({ url: CI.url, active: false, windowId: 7, index: 5, openerTabId: 1 });
    expect(await opener.open(PROJECT, CI, 'background')).toEqual({ did: 'already', tab: 100 });
    expect(focused).toEqual([]);
    expect(created).toHaveLength(1);
  });

  it('fresh: always a new tab, and it becomes the link’s tab', async () => {
    const { opener, created, memory, tabs } = setUp();
    await opener.open(PROJECT, DOCS, 'front');
    expect(await opener.open(PROJECT, DOCS, 'fresh')).toEqual({ did: 'opened', tab: 101 });
    expect(created.map(c => c.active)).toEqual([true, true]);
    expect(await memory.get(PROJECT.id, DOCS.id)).toBe(101);
    expect(tabs.has(100)).toBe(true);
    expect(await opener.open(PROJECT, DOCS, 'front')).toEqual({ did: 'focused', tab: 101 });
  });

  it('a remembered tab that is gone is forgotten and a new one opens', async () => {
    const { opener, close, memory, move, focused } = setUp();
    await opener.open(PROJECT, TRACKER, 'front');
    // Moved to another window: the same tab, its window now.
    move(100, 8);
    expect(await opener.open(PROJECT, TRACKER, 'front')).toEqual({ did: 'focused', tab: 100 });
    expect(focused).toEqual([100]);
    close(100);
    expect(await opener.closed(PROJECT, [TRACKER])).toEqual([TRACKER]);
    expect(await memory.get(PROJECT.id, TRACKER.id)).toBeNull();
    expect(await opener.open(PROJECT, TRACKER, 'background')).toEqual({ did: 'opened', tab: 101 });
  });

  it('every new tab goes through the placement once, with the project and the page’s tab, before it is remembered; a failing placement opens anyway', async () => {
    const { opener, placed } = setUp();
    await opener.open(PROJECT, TRACKER, 'front');
    await opener.open(PROJECT, TRACKER, 'front');
    await opener.open(PROJECT, TRACKER, 'fresh');
    expect(placed).toEqual([
      { tab: { id: 100, windowId: 7 }, project: PROJECT, page: { id: 1, windowId: 7, index: 4 }, known: null },
      { tab: { id: 101, windowId: 7 }, project: PROJECT, page: { id: 1, windowId: 7, index: 4 }, known: 100 },
    ]);
    const failing = setUp({ placement: { place: () => Promise.reject(new Error('no group')) } });
    expect(await failing.opener.open(PROJECT, CI, 'front')).toEqual({ did: 'opened', tab: 100 });
    expect(await failing.memory.get(PROJECT.id, CI.id)).toBe(100);
    expect(failing.said).toEqual(['place a project link’s tab']);
  });

  it('outside a tab of its own the tab is made without a window, an index or an opener; the placement gets no page', async () => {
    const { opener, created, placed } = setUp({ page: null });
    await opener.open(PROJECT, TRACKER, 'front');
    expect(created).toEqual([{ url: TRACKER.url, active: true }]);
    expect(placed[0]!.page).toBeNull();
  });

  it('open all: only the closed ones, in order, one beside another; a refusal counts and the rest still open', async () => {
    const { opener, created } = setUp({ refuse: url => url.includes('ci.example.com') });
    await opener.open(PROJECT, DOCS, 'background');
    const more = link('l_eeeeeeeeee', 'https://more.example.com/');
    expect((await opener.closed(PROJECT, [TRACKER, CI, DOCS, more])).map(l => l.id)).toEqual([
      TRACKER.id,
      CI.id,
      more.id,
    ]);
    expect(await opener.openAll(PROJECT, [TRACKER, CI, DOCS, more])).toEqual({ opened: 2, already: 1, failed: 1 });
    expect(created.slice(1).map(c => [c.url, c.active, c.index])).toEqual([
      [TRACKER.url, false, 5],
      [CI.url, false, 6],
      [more.url, false, 6],
    ]);
    expect(await opener.closed(PROJECT, [TRACKER, CI, DOCS, more])).toEqual([CI]);
  });

  it('the browser’s refusal is an answer, and the log hears only the opener’s fixed phrases', async () => {
    const { opener, said } = setUp({ refuse: () => true });
    expect(await opener.open(PROJECT, TRACKER, 'front')).toEqual({ did: 'failed' });
    expect(await opener.open(PROJECT, CI, 'fresh')).toEqual({ did: 'failed' });
    const refusing = fakeBrowser();
    const memory = memoryProjectLinkTabs();
    const heard: string[] = [];
    const unfocused = createProjectLinkOpener({
      browser: { ...refusing.browser, focus: () => Promise.reject(new Error(`no focus for ${TRACKER.url}`)) },
      tabs: memory,
      placement: { place: () => Promise.reject(new Error(TRACKER.name)) },
      own: () => OWN,
      warn: what => heard.push(what),
    });
    await unfocused.open(PROJECT, TRACKER, 'front');
    expect(await unfocused.open(PROJECT, TRACKER, 'front')).toEqual({ did: 'focused', tab: 100 });
    for (const what of [...said, ...heard]) expect(PROJECT_LINK_OPENER_PHRASES).toContain(what);
    expect(said).toEqual(['open a project link', 'open a project link']);
    expect(heard).toEqual(['place a project link’s tab', 'focus a project link’s tab']);
    expect([...said, ...heard].join(' ')).not.toMatch(/example|Tracker|Cannot|Error/);
  });

  it('a closed tab is heard while someone listens, and not after the undo', async () => {
    const { opener, close, listeners } = setUp();
    await opener.open(PROJECT, TRACKER, 'front');
    let heard = 0;
    const undo = opener.onTabClosed(() => (heard += 1));
    close(100);
    expect(heard).toBe(1);
    undo();
    expect(listeners.size).toBe(0);
    close(5);
    expect(heard).toBe(1);
  });

  // project-settings §12.2, 32
  it('at the end of the tab strip: no index, the opener kept, the placement as before', async () => {
    const asked: string[] = [];
    const { opener, created, placed } = setUp({
      placeOf: async project => {
        asked.push(project);
        return 'end';
      },
    });
    await opener.open(PROJECT, TRACKER, 'front');
    await opener.openAll(PROJECT, [CI, DOCS]);
    expect(created).toEqual([
      { url: TRACKER.url, active: true, windowId: 7, openerTabId: 1 },
      { url: CI.url, active: false, windowId: 7, openerTabId: 1 },
      { url: DOCS.url, active: false, windowId: 7, openerTabId: 1 },
    ]);
    expect(placed.map(p => p.tab.id)).toEqual([100, 101, 102]);
    expect(asked).toEqual([PROJECT.id, PROJECT.id]);
    // Unreadable: right of the page, as before.
    const beside = setUp({ placeOf: () => Promise.reject(new Error('no storage')) });
    await beside.opener.open(PROJECT, TRACKER, 'front');
    expect(beside.created[0]).toMatchObject({ index: 5 });
  });
});
