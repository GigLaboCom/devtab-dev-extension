/**
 * «Reopen project» (./projectReopen.ts, project-tab-group §4.16) with task 2's links in the page's memory, its real
 * opener over a fake browser, the service worker's memory in memory, and the tabs of a window and of ours as the test
 * says them.
 */
import { createProjectLinkOpener } from './projectLinks/open';
import { memoryProjectLinks } from './projectLinks/storage';
import { memoryProjectLinkTabs } from './projectLinks/tabs';
import { createProjectReopen } from './projectReopen';
import {
  PROJECT_REOPEN_ASK_MS,
  PROJECT_REOPEN_KEY,
  projectReopenAskVerdict,
  storedProjectReopenAsk,
} from './projectReopenAsk';
import { memoryProjectTabGroupMemory } from './projectTabGroup/memory';
import { describe, expect, it, vi } from 'vitest';
import type { ProjectLinkBrowser } from './projectLinks/open';
import type { ProjectReopenDeps } from './projectReopen';
import type { ProjectTabGroupHow } from './projectTabGroup/memory';

const P = { id: 'p_abcdefgh23', name: 'repo' };
const Q = 'p_hostile001';
const PAGE = 'chrome-extension://ext/src/app/index.html';
const HERE = { id: 10, windowId: 1, index: 2 };

type Area = Pick<chrome.storage.StorageArea, 'get' | 'set' | 'remove'>;
type Listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => void;

const sessionArea = () => {
  const kept: Record<string, unknown> = {};
  const listeners = new Set<Listener>();
  const area = {
    get: async (key: string) => (key in kept ? { [key]: kept[key] } : {}),
    set: async (items: Record<string, unknown>) => {
      Object.assign(kept, items);
      for (const l of listeners)
        l(Object.fromEntries(Object.entries(items).map(([k, v]) => [k, { newValue: v }])), 'session');
    },
    remove: async (key: string) => void delete kept[key],
  } as unknown as Area;
  const events = {
    addListener: (l: Listener) => void listeners.add(l),
    removeListener: (l: Listener) => void listeners.delete(l),
  } as unknown as Pick<chrome.storage.StorageChangedEvent, 'addListener' | 'removeListener'>;
  return {
    kept,
    ask: storedProjectReopenAsk(
      () => area,
      () => events,
    ),
  };
};

const setup = async (
  options: {
    how?: ProjectTabGroupHow | null;
    groupsOn?: boolean;
    links?: boolean;
    window?: { id: number; index: number; groupId: number }[];
    /** The project's settings Reopen follows (project-settings); absent — none said. */
    settings?: { reopen: 'all' | 'page'; askAt: number };
  } = {},
) => {
  const store = memoryProjectLinks({}, () => null);
  await store.add(P.id, [
    { url: 'tracker.example.com/browse/1', name: 'Tracker' },
    { url: 'ci.example.com/main', name: 'CI' },
    { url: 'docs.example.com/deploy', name: 'Docs' },
  ]);
  const list = await store.list(P.id);
  const linkTabs = memoryProjectLinkTabs();
  // The browser of the opener: the tabs it made or found are «open».
  const open = new Set<number>();
  let next = 100;
  const created: chrome.tabs.CreateProperties[] = [];
  const browser: ProjectLinkBrowser = {
    current: async () => HERE,
    create: async tab => {
      created.push(tab);
      const id = next++;
      open.add(id);
      return { id, windowId: tab.windowId ?? HERE.windowId };
    },
    find: async id => (open.has(id) ? { id, windowId: HERE.windowId } : null),
    focus: async () => undefined,
    onRemoved: () => () => undefined,
  };
  const placed: number[] = [];
  const opener = createProjectLinkOpener({
    browser,
    tabs: linkTabs,
    placement: { place: async tab => void placed.push(tab.id) },
    own: () => null,
  });
  const group = 500;
  const how = options.how === undefined ? 'anchor' : options.how;
  const memory = memoryProjectTabGroupMemory({
    version: 1,
    groups: how === null ? {} : { [group]: { project: P.id, how, title: 'repo', colour: 'blue' } },
    forward: {},
  });
  const session = sessionArea();
  const opened: { url: string; at: { windowId: number; index: number } }[] = [];
  const focused: number[] = [];
  const own: { tabId: number; windowId: number; url: string }[] = [
    { tabId: HERE.id, windowId: 1, url: `${PAGE}#/projects/${P.id}` },
  ];
  const windowTabs = options.window ?? [
    { id: HERE.id, index: 2, groupId: group },
    { id: 11, index: 3, groupId: group },
    { id: 12, index: 4, groupId: group },
    { id: 13, index: 5, groupId: -1 },
  ];
  const clock = { now: 1_000_000 };
  const deps: ProjectReopenDeps = {
    current: async () => HERE,
    ownTabs: async () => own,
    tabsIn: async () => windowTabs,
    memory,
    groupsOn: async () => options.groupsOn ?? true,
    ...(options.settings && { settings: async () => options.settings! }),
    ...(options.links !== false && { links: { store, opener, tabs: linkTabs } }),
    open: async (url, at) => {
      opened.push({ url, at });
      return { id: 77 };
    },
    focus: async id => void focused.push(id),
    ask: session.ask,
    pageAt: hash => PAGE + hash,
    now: () => clock.now,
  };
  return {
    reopen: createProjectReopen(deps),
    list,
    linkTabs,
    open,
    created,
    placed,
    opened,
    focused,
    own,
    session,
    clock,
    windowTabs,
  };
};

describe('«Reopen project»', () => {
  it('on the project’s page: the links with no tab known open are planned, in the list’s order; the open ones are not', async () => {
    const { reopen, list, linkTabs, open } = await setup({ how: 'made' });
    open.add(22);
    await linkTabs.set(P.id, list[1]!.id, 22);
    const plan = await reopen.plan(P);
    expect(plan.links.map(l => l.name)).toEqual(['Tracker', 'Docs']);
    expect(plan.unknownInGroup).toBe(0);
  });

  it('in a group made in this session nothing unknown is counted; in a group taken from before, the tabs of other sites the memory does not know are', async () => {
    expect((await (await setup({ how: 'made' })).reopen.plan(P)).unknownInGroup).toBe(0);
    // `adopted` (a group of the person's made a new project's): from before as well.
    for (const how of ['anchor', 'guess', 'adopted'] as const) {
      const { reopen, list, linkTabs, own, open } = await setup({ how });
      // Tabs 11 and 12 are of other sites in the group: neither ours nor a known link's tab.
      expect((await reopen.plan(P)).unknownInGroup).toBe(2);
      // One of them is a link's tab the memory knows (opened this session): not counted.
      open.add(11);
      await linkTabs.set(P.id, list[0]!.id, 11);
      expect((await reopen.plan(P)).unknownInGroup).toBe(1);
      // The other is a page of ours: not counted either.
      own.push({ tabId: 12, windowId: 1, url: `${PAGE}#/tools` });
      expect((await reopen.plan(P)).unknownInGroup).toBe(0);
    }
  });

  it('without a group the links are planned as «Open all» would open them', async () => {
    for (const options of [{ groupsOn: false }, { how: null }] as const) {
      const plan = await (await setup(options)).reopen.plan(P);
      expect(plan.links.map(l => l.name)).toEqual(['Tracker', 'CI', 'Docs']);
      expect(plan.unknownInGroup).toBe(0);
    }
  });

  it('the links open only through the opener of task 2, in the background, each through the placement', async () => {
    const { reopen, created, placed } = await setup();
    const plan = await reopen.plan(P);
    expect(await reopen.open(P, plan.links)).toEqual({ opened: 3, already: 0, failed: 0 });
    expect(created).toEqual([
      expect.objectContaining({
        url: 'https://tracker.example.com/browse/1',
        active: false,
        windowId: 1,
        index: 3,
        openerTabId: 10,
      }),
      expect.objectContaining({ url: 'https://ci.example.com/main', active: false, index: 4 }),
      expect.objectContaining({ url: 'https://docs.example.com/deploy', active: false, index: 5 }),
    ]);
    expect(placed).toEqual([100, 101, 102]);
    // Twice: nothing opens a second time.
    expect((await reopen.plan(P)).links).toEqual([]);
    expect(await reopen.open(P, [])).toEqual({ opened: 0, already: 0, failed: 0 });
  });

  it('from another page: the project’s page of this window comes forward, the leftmost of two; with none, a new one right of this tab; then the ask', async () => {
    const { reopen, own, opened, focused, session, clock, windowTabs } = await setup();
    // On a page of another project; two pages of repo in this window (the left one at index 1), one in another window.
    own.length = 0;
    own.push(
      { tabId: HERE.id, windowId: 1, url: `${PAGE}#/projects/${Q}` },
      { tabId: 31, windowId: 1, url: `${PAGE}#/projects/${P.id}/README.md` },
      { tabId: 32, windowId: 1, url: `${PAGE}?options#/projects/${P.id}` },
      { tabId: 33, windowId: 2, url: `${PAGE}#/projects/${P.id}` },
    );
    windowTabs.push({ id: 31, index: 6, groupId: -1 }, { id: 32, index: 1, groupId: -1 });
    expect(await reopen.hand!(P.id)).toBe('asked');
    expect(focused).toEqual([32]);
    expect(opened).toEqual([]);
    expect(session.kept[PROJECT_REOPEN_KEY]).toEqual({ version: 1, project: P.id, tab: 32, at: clock.now });
    // None in this window: a new page right of this tab, then the ask for it.
    own.splice(1, 2);
    expect(await reopen.hand!(P.id)).toBe('asked');
    expect(opened).toEqual([{ url: `${PAGE}#/projects/${P.id}`, at: { windowId: 1, index: HERE.index + 1 } }]);
    expect(session.kept[PROJECT_REOPEN_KEY]).toMatchObject({ project: P.id, tab: 77 });
  });

  it('the ask is taken only by its tab, for its project, within 30 seconds; an old ask is wiped', async () => {
    const { session } = await setup();
    const { ask, kept } = session;
    await ask.write({ version: 1, project: P.id, tab: 5, at: 1_000 });
    expect(await ask.take(6, P.id, 2_000)).toBe(false);
    expect(await ask.take(5, Q, 2_000)).toBe(false);
    expect(kept[PROJECT_REOPEN_KEY]).toBeDefined();
    expect(await ask.take(5, P.id, 1_000 + PROJECT_REOPEN_ASK_MS + 1)).toBe(false);
    expect(kept[PROJECT_REOPEN_KEY]).toBeUndefined();
    await ask.write({ version: 1, project: P.id, tab: 5, at: 1_000 });
    expect(await ask.take(5, P.id, 1_000 + PROJECT_REOPEN_ASK_MS)).toBe(true);
    expect(kept[PROJECT_REOPEN_KEY]).toBeUndefined();
    expect(await ask.take(5, P.id, 2_000)).toBe(false);
    // The page's own: its tab and its project.
    const { reopen, session: other } = await setup();
    const heard = vi.fn();
    reopen.onAsk(heard);
    await other.ask.write({ version: 1, project: P.id, tab: HERE.id, at: Date.now() });
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('the edition without links: only the page', async () => {
    const { reopen, opened, own } = await setup({ links: false });
    expect(await reopen.plan(P)).toEqual({ links: [], unknownInGroup: 0, askAt: 15 });
    expect(await reopen.open(P, [])).toEqual({ opened: 0, already: 0, failed: 0 });
    own.length = 0;
    expect(await reopen.hand!(P.id)).toBe('asked');
    expect(opened).toHaveLength(1);
  });

  it('an e_ id is a project’s id here too', () => {
    // An ask for a project made in the extension (project-entity) is taken by its page, as any project's.
    const now = Date.now();
    const ask = { version: 1, project: 'e_k3m9qa2x7d', tab: 4, at: now };
    expect(projectReopenAskVerdict(ask, 4, 'e_k3m9qa2x7d', now)).toBe('take');
    expect(projectReopenAskVerdict(ask, 4, 'p_abcdefgh23', now)).toBe('leave');
    expect(projectReopenAskVerdict({ ...ask, project: 'x_k3m9qa2x7d' }, 4, 'x_k3m9qa2x7d', now)).toBe('wipe');
  });

  // project-settings §12.2, 30
  it('The project only opens no links and asks nothing after a restart', async () => {
    const { reopen } = await setup({ settings: { reopen: 'page', askAt: 15 } });
    // The group was taken before this session (anchor) and holds unknown tabs: still nothing to ask.
    expect(await reopen.plan(P)).toEqual({ links: [], unknownInGroup: 0, askAt: 15 });
    const all = await setup({ settings: { reopen: 'all', askAt: 15 } });
    expect((await all.reopen.plan(P)).links.map(l => l.name)).toEqual(['Tracker', 'CI', 'Docs']);
  });

  // project-settings §12.2, 31
  it('the ask threshold is the section’s', async () => {
    const { reopen } = await setup({ settings: { reopen: 'all', askAt: 5 } });
    expect((await reopen.plan(P)).askAt).toBe(5);
    const never = await setup({ settings: { reopen: 'all', askAt: 0 } });
    expect((await never.reopen.plan(P)).askAt).toBe(0);
    expect((await (await setup()).reopen.plan(P)).askAt).toBe(15);
  });
});
