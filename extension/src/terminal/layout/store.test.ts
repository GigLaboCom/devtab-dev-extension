/**
 * The terminal's stored layouts (seam `TerminalLayoutStore`, ./store.ts, over a fake chrome.storage.local) and which
 * workspaces the open pages hold (seam `WorkspaceHolders`, ./holders.ts, over fake Web Locks): a layout comes back
 * equal; a layout no page holds is detached, newest first, eight kept; a record of another version is dropped whole, a
 * layout of a bad shape alone; taking a detached layout over moves it; a page's hold is exact and goes with the page;
 * a duplicated tab's id held already is refused; the record's changes go one at a time; a Chrome tab still open holds
 * its workspace when its page is gone (`whileTabOpen`, over fake tabs and a fake chrome.storage.session).
 */
import { fakeChannels, fakeLocks } from './fakeLocks';
import {
  isWorkspace,
  newWorkspace,
  renewWorkspace,
  tabWorkspace,
  webLocks,
  whileTabOpen,
  WORKSPACE_KEY,
  WORKSPACE_TABS_KEY,
} from './holders';
import { isLayout, layoutStore, MAX_DETACHED_LAYOUTS, storedOf, TERMINAL_LAYOUTS_KEY } from './store';
import { fakeStorage } from '../../test/fakes';
import { settle } from '../../test/settle';
import { describe, expect, it } from 'vitest';
import type { ChromeTabs } from './holders';
import type { TerminalLayout } from './store';

const ws = (n: number): string => `w_${'a'.repeat(9)}${'abcdefghijklmnopqrstuvwxyz234567'[n]}`;

const layoutOf = (workspace: string, savedMs = 1, session: string | null = 't_aaaaaaaaaa'): TerminalLayout => ({
  version: 1,
  workspace,
  savedMs,
  activeTab: 0,
  tabs: [{ manualTitle: null, root: { pane: 1, session, title: 'sh' }, focusedPane: 1, zoomedPane: null }],
});

const setup = () => {
  const storage = fakeStorage();
  const locks = fakeLocks();
  const channels = fakeChannels();
  /** One page's holders (its own channel). */
  const page = () => {
    const channel = channels.open();
    return {
      holders: webLocks(
        () => locks.locks,
        () => channel,
      ),
      channel,
    };
  };
  const { holders } = page();
  const store = layoutStore({ area: storage.area, holders });
  const stored = () =>
    storage.rows.get(TERMINAL_LAYOUTS_KEY) as { layouts: Record<string, unknown>; detached: string[] };
  return { storage, locks, channels, page, holders, store, stored };
};

describe('the workspace of a Chrome tab', () => {
  it('a new id is `w_` and ten base32 characters, kept in the tab’s sessionStorage and read back on a reload', () => {
    const id = newWorkspace(bytes => bytes.fill(33));
    expect(id).toBe('w_bbbbbbbbbb');
    const rows = new Map<string, string>();
    const storage = {
      getItem: (k: string) => rows.get(k) ?? null,
      setItem: (k: string, v: string) => void rows.set(k, v),
    };
    const first = tabWorkspace(storage);
    expect(isWorkspace(first)).toBe(true);
    expect(rows.get(WORKSPACE_KEY)).toBe(first);
    expect(tabWorkspace(storage)).toBe(first);
    const next = renewWorkspace(storage);
    expect(next).not.toBe(first);
    expect(tabWorkspace(storage)).toBe(next);
  });

  it('a stored id of another shape is replaced; a storage that throws gives a workspace of this visit', () => {
    const rows = new Map([[WORKSPACE_KEY, 'w_BAD']]);
    const id = tabWorkspace({ getItem: k => rows.get(k) ?? null, setItem: (k, v) => void rows.set(k, v) });
    expect(id).not.toBe('w_BAD');
    expect(isWorkspace(id)).toBe(true);
    const broken = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    };
    expect(isWorkspace(tabWorkspace(broken))).toBe(true);
  });
});

describe('seam WorkspaceHolders: webLocks', () => {
  it('a hold is seen at once by every page and goes with its release', async () => {
    const { holders } = setup();
    const release = await holders.hold(ws(0));
    expect(release).not.toBeNull();
    expect([...(await holders.held())]).toEqual([ws(0)]);
    release!();
    await settle(async () => expect([...(await holders.held())]).toEqual([]));
  });

  it('a workspace an open page keeps (a duplicated tab) is refused on the holder’s word', async () => {
    const { page, locks } = setup();
    const original = page();
    const duplicate = page();
    await original.holders.hold(ws(0));
    expect(await duplicate.holders.hold(ws(0))).toBeNull();
    expect(await duplicate.holders.hold(ws(1))).not.toBeNull();
    // The refused wait is given up: no request for it is left.
    expect((await locks.locks.query()).pending).toEqual([]);
  });

  it('a reload: the old page’s lock goes a moment after the new page asks — the new page gets it', async () => {
    const { page } = setup();
    const old = page();
    const releaseOld = await old.holders.hold(ws(0));
    // The old document is gone: it answers nobody; the browser lets its lock go a little later.
    old.channel.close();
    const fresh = page();
    let got: (() => void) | null | undefined;
    void fresh.holders.hold(ws(0)).then(value => (got = value));
    await settle(() => expect(got).toBeUndefined(), 3);
    releaseOld!();
    await settle(() => expect(got).toEqual(expect.any(Function)));
  });

  it('two pages ask for one workspace at once: the one that gets it tells the other', async () => {
    const { page } = setup();
    const results = await Promise.all([page().holders.hold(ws(0)), page().holders.hold(ws(0))]);
    expect(results.filter(r => r === null)).toHaveLength(1);
  });

  it('the record’s changes go one at a time, in order', async () => {
    const { holders } = setup();
    const order: string[] = [];
    let open: () => void = () => undefined;
    const first = holders.serially(async () => {
      order.push('first in');
      await new Promise<void>(done => (open = done));
      order.push('first out');
      return 1;
    });
    const second = holders.serially(async () => {
      order.push('second');
      return 2;
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(order).toEqual(['first in']);
    open();
    expect(await Promise.all([first, second])).toEqual([1, 2]);
    expect(order).toEqual(['first in', 'first out', 'second']);
  });
});

describe('seam WorkspaceHolders: whileTabOpen', () => {
  /** Pages in Chrome tabs: which tabs are open, and the tab each page is in (null: outside a tab). */
  const tabbed = () => {
    const base = setup();
    const session = fakeStorage();
    const open = new Set<number>();
    const inTab = (tab: number | null) => {
      if (tab !== null) open.add(tab);
      const tabs: ChromeTabs = { current: () => Promise.resolve(tab), isOpen: id => Promise.resolve(open.has(id)) };
      return whileTabOpen(
        base.page().holders,
        () => tabs,
        () => session.area,
      );
    };
    const noLock = () => settle(async () => expect((await base.locks.locks.query()).held).toEqual([]));
    return { ...base, session, open, inTab, noLock };
  };

  it('a tab still open holds its workspace once its page is gone (another section, Memory Saver); closed, it does not', async () => {
    const { inTab, open, noLock } = tabbed();
    const release = await inTab(7).hold(ws(0));
    release!();
    await noLock();
    const other = inTab(8);
    expect([...(await other.held())]).toEqual([ws(0)]);
    open.delete(7);
    expect([...(await other.held())]).toEqual([]);
  });

  it('a hold records its tab and drops the records of closed tabs; a page outside a tab is held by its lock alone', async () => {
    const { inTab, open, session, noLock } = tabbed();
    (await inTab(7).hold(ws(0)))!();
    open.delete(7);
    const release = await inTab(9).hold(ws(1));
    expect(session.rows.get(WORKSPACE_TABS_KEY)).toEqual({ [ws(1)]: 9 });
    const outside = inTab(null);
    const releaseOutside = await outside.hold(ws(2));
    expect(session.rows.get(WORKSPACE_TABS_KEY)).toEqual({ [ws(1)]: 9 });
    expect([...(await outside.held())].sort()).toEqual([ws(1), ws(2)]);
    release!();
    releaseOutside!();
    await noLock();
    expect([...(await outside.held())]).toEqual([ws(1)]);
  });

  it('a record of another shape, or a storage that fails: the locks alone', async () => {
    const { inTab, session, page, noLock } = tabbed();
    session.rows.set(WORKSPACE_TABS_KEY, { [ws(0)]: 'seven', nonsense: 3 });
    const holders = inTab(7);
    expect([...(await holders.held())]).toEqual([]);
    const failing = whileTabOpen(
      page().holders,
      () => ({ current: () => Promise.resolve(7), isOpen: () => Promise.resolve(true) }),
      () => ({ get: () => Promise.reject(new Error('no area')), set: () => Promise.reject(new Error('no area')) }),
    );
    const release = await failing.hold(ws(1));
    expect(release).not.toBeNull();
    expect([...(await failing.held())]).toEqual([ws(1)]);
    release!();
    await noLock();
    expect([...(await failing.held())]).toEqual([]);
  });
});

describe('seam TerminalLayoutStore: chrome.storage.local', () => {
  it('round_trip: 2 tabs, 3 panes with sessions, a manual name — `load` gives back an equal layout', async () => {
    const { store } = setup();
    const layout: TerminalLayout = {
      version: 1,
      workspace: ws(0),
      savedMs: 1_700_000_000_000,
      activeTab: 1,
      tabs: [
        {
          manualTitle: 'api',
          root: { pane: 1, session: 't_aaaaaaaaaa', title: 'vim' },
          focusedPane: 1,
          zoomedPane: null,
        },
        {
          manualTitle: null,
          root: {
            split: 'down',
            ratio: 0.3,
            first: { pane: 2, session: 't_aaaaaaaaab', title: 'npm' },
            second: { pane: 3, session: 't_aaaaaaaaac', title: null },
          },
          focusedPane: 3,
          zoomedPane: 3,
        },
      ],
    };
    await store.save(layout);
    expect(await store.load(ws(0))).toEqual(layout);
    expect(await store.load(ws(1))).toBeNull();
  });

  it('a layout no page holds is detached, newest first; a held one is not', async () => {
    const { store, holders, stored } = setup();
    await store.save(layoutOf(ws(0), 10));
    await store.save(layoutOf(ws(1), 30));
    await store.save(layoutOf(ws(2), 20));
    await holders.hold(ws(1));
    expect((await store.detached()).map(l => l.workspace)).toEqual([ws(2), ws(0)]);
    expect(stored().detached).toEqual([ws(2), ws(0)]);
  });

  it('detached_capped: 10 detached — 8 kept, the 2 oldest removed', async () => {
    const { store, stored } = setup();
    for (let n = 0; n < 10; n++) await store.save(layoutOf(ws(n), 100 + n));
    const kept = await store.detached();
    expect(kept).toHaveLength(MAX_DETACHED_LAYOUTS);
    expect(kept.map(l => l.workspace)).toEqual([9, 8, 7, 6, 5, 4, 3, 2].map(ws));
    expect(Object.keys(stored().layouts).sort()).toEqual([2, 3, 4, 5, 6, 7, 8, 9].map(ws).sort());
  });

  it('adopt moves a detached layout under the new workspace; a missing one gives null', async () => {
    const { store, stored } = setup();
    await store.save(layoutOf(ws(0), 5));
    const adopted = await store.adopt(ws(0), ws(1));
    expect(adopted).toEqual({ ...layoutOf(ws(0), 5), workspace: ws(1) });
    expect(Object.keys(stored().layouts)).toEqual([ws(1)]);
    expect(await store.load(ws(1))).toEqual(adopted);
    expect(await store.adopt(ws(0), ws(2))).toBeNull();
  });

  it('remove takes the layout and its place among the detached away', async () => {
    const { store, stored } = setup();
    await store.save(layoutOf(ws(0)));
    await store.detached();
    await store.remove(ws(0));
    expect(stored()).toEqual({ version: 1, layouts: {}, detached: [] });
  });

  it('bad_record_dropped: a record of `version: 7` — dropped from the storage, nothing loads', async () => {
    const { store, storage } = setup();
    storage.rows.set(TERMINAL_LAYOUTS_KEY, { version: 7, layouts: { [ws(0)]: layoutOf(ws(0)) }, detached: [] });
    expect(await store.load(ws(0))).toBeNull();
    expect(storage.rows.has(TERMINAL_LAYOUTS_KEY)).toBe(false);
  });

  it('a layout of a bad shape goes alone; the others stay', () => {
    const good = layoutOf(ws(0));
    const twice = {
      ...layoutOf(ws(1)),
      tabs: [
        {
          manualTitle: null,
          root: {
            split: 'right',
            ratio: 0.5,
            first: { pane: 1, session: null, title: null },
            second: { pane: 1, session: null, title: null },
          },
          focusedPane: 1,
          zoomedPane: null,
        },
      ],
    };
    const ratio = {
      ...layoutOf(ws(2)),
      tabs: [
        {
          ...layoutOf(ws(2)).tabs[0]!,
          root: {
            split: 'down',
            ratio: 1.5,
            first: { pane: 1, session: null, title: null },
            second: { pane: 2, session: null, title: null },
          },
        },
      ],
    };
    const misplaced = layoutOf(ws(3));
    const read = storedOf({
      version: 1,
      layouts: { [ws(0)]: good, [ws(1)]: twice, [ws(2)]: ratio, [ws(4)]: misplaced, [ws(5)]: 'text' },
      detached: [ws(0), ws(1), 42],
    });
    expect(read).toEqual({ version: 1, layouts: { [ws(0)]: good }, detached: [ws(0)] });
    expect(isLayout(twice)).toBe(false);
    expect(isLayout({ ...good, workspace: 'w_short' })).toBe(false);
    expect(isLayout({ ...good, savedMs: Number.NaN })).toBe(false);
    expect(storedOf(undefined)).toEqual({ version: 1, layouts: {}, detached: [] });
    expect(storedOf({ version: 1, layouts: [], detached: [] })).toBeNull();
  });

  it('the same layout again is not written', async () => {
    const { store, storage } = setup();
    let writes = 0;
    const set = storage.area.set.bind(storage.area);
    storage.area.set = (items => (writes++, set(items))) as typeof storage.area.set;
    await store.save(layoutOf(ws(0)));
    await store.save(layoutOf(ws(0)));
    await store.load(ws(0));
    expect(writes).toBe(1);
  });
});
