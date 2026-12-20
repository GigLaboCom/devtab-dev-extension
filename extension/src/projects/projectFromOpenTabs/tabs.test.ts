/**
 * The page «New project» and the `tabs` permission (./tabs.ts, project-from-open-tabs §4.5): asked for as the click's
 * first call, the tabs read only then and only as named, taken back while the page is open, the reading record and when
 * `tabs` goes back. Chrome is a fake: the seam's (./testBrowser.ts) and, for its Chrome implementation, `chrome` in
 * memory.
 */
import {
  PROJECT_FROM_OPEN_TABS_PERMISSION,
  PROJECT_FROM_OPEN_TABS_READING_KEY,
  RECENTLY_CLOSED_PART,
  chromeProjectFromOpenTabsBrowser,
  memoryProjectFromOpenTabsReading,
  projectFromOpenTabsGiveBack,
  projectFromOpenTabsReadingOf,
  projectFromOpenTabsShow,
  projectFromOpenTabsTidy,
} from './tabs';
import { testProjectFromOpenTabsBrowser } from './testBrowser';
import { recentlyClosedPart } from '../../start/parts/recentlyClosed';
import { fakePermissions, fakeStorage } from '@src/test/fakes';
import { describe, expect, it, vi } from 'vitest';
import type { ProjectFromOpenTabsTab } from './rules';
import type { ProjectFromOpenTabsChromeApi, ProjectFromOpenTabsPhrase } from './tabs';

const SELF = 900;
const NEW = '#/projects/new?tab=31&window=1';
const tab = (id: number, over: Partial<ProjectFromOpenTabsTab> = {}): ProjectFromOpenTabsTab => ({
  id,
  windowId: 1,
  index: id,
  groupId: -1,
  pinned: false,
  incognito: false,
  url: `https://site${id}.example.com/`,
  title: `Site ${id}`,
  ...over,
});

/** `chrome` as the implementation reads it: tabs, groups, contexts, permissions, both storage areas. */
const fakeChromeApi = (options: { held?: string[]; answer?: boolean } = {}) => {
  const permissions = fakePermissions(new Set(options.held ?? []), options.answer ?? true);
  const local = fakeStorage();
  const session = fakeStorage();
  const raw = [
    {
      id: 3,
      windowId: 1,
      index: 0,
      groupId: 7,
      pinned: true,
      incognito: false,
      url: 'https://a.example.com/',
      title: 'A',
      favIconUrl: 'https://a.example.com/favicon.ico',
      pendingUrl: 'https://a.example.com/next',
      audible: true,
      active: true,
    },
  ] as unknown as chrome.tabs.Tab[];
  const query = vi.fn<(info: chrome.tabs.QueryInfo) => Promise<chrome.tabs.Tab[]>>(async () => raw);
  const api = {
    tabs: {
      getCurrent: vi.fn(async () => ({ id: SELF, windowId: 1, index: 4 })),
      get: vi.fn(async () => raw[0]),
      query,
    },
    tabGroups: { get: vi.fn(async (id: number) => ({ id, windowId: 1, title: 'Research', color: 'green' })) },
    runtime: {
      getContexts: vi.fn(async () => [
        { tabId: SELF, documentUrl: `chrome-extension://x/src/app/index.html${NEW}` },
        { tabId: -1, documentUrl: 'chrome-extension://x/src/popup/index.html' },
      ]),
    },
    permissions,
    storage: { local: local.area, session: session.area },
  };
  return { api: api as unknown as ProjectFromOpenTabsChromeApi, permissions, query, local, session };
};

const quiet = () => {
  const said: ProjectFromOpenTabsPhrase[] = [];
  return { said, warn: (what: ProjectFromOpenTabsPhrase) => void said.push(what) };
};

describe('a new project from what is open: the `tabs` permission', () => {
  it('the request is the first thing the click does, before any await', async () => {
    const fake = testProjectFromOpenTabsBrowser({ tabs: [tab(1), tab(2)] });
    const { warn } = quiet();
    const shown = projectFromOpenTabsShow({ browser: fake.browser, self: SELF, warn }, false, { windowId: 1 });
    // Synchronously, before any promise ran: Chrome was asked, and nothing else.
    expect(fake.calls).toEqual(['ask']);
    expect(await shown).toEqual({ granted: true, askedHere: true, tabs: [tab(1), tab(2)] });
    expect(fake.calls).toEqual(['ask', 'read {"windowId":1}']);
    expect(await fake.reading.list()).toEqual([SELF]);
    // The Chrome implementation calls chrome.permissions.request at once too, with `tabs` alone.
    const chromeFake = fakeChromeApi();
    const browser = chromeProjectFromOpenTabsBrowser(() => chromeFake.api);
    void browser.ask();
    expect(chromeFake.permissions.request).toHaveBeenCalledTimes(1);
    expect(chromeFake.permissions.request).toHaveBeenCalledWith({ permissions: ['tabs'] });
    // Held before the click: granted without asking here — this page did not ask for it.
    const held = testProjectFromOpenTabsBrowser({ held: true, tabs: [tab(1)] });
    expect(await projectFromOpenTabsShow({ browser: held.browser, self: SELF, warn }, true, 'normal')).toMatchObject({
      granted: true,
      askedHere: false,
    });
  });

  it('reads only the one window (or group, or normal windows) and only the named fields; never without the click', async () => {
    const chromeFake = fakeChromeApi({ held: ['tabs'] });
    const browser = chromeProjectFromOpenTabsBrowser(() => chromeFake.api);
    // Before any click: ids, places, groups — tabs.query is asked only for ids, never read for addresses here.
    await browser.self();
    await browser.idsIn({ windowId: 1 });
    await browser.group(7);
    await browser.held();
    expect(await browser.idsIn({ groupId: 7 })).toEqual([{ id: 3, windowId: 1, pinned: true }]);
    const expected = [
      {
        id: 3,
        windowId: 1,
        index: 0,
        groupId: 7,
        pinned: true,
        incognito: false,
        url: 'https://a.example.com/',
        title: 'A',
      },
    ];
    chromeFake.query.mockClear();
    expect(await browser.read({ windowId: 1 })).toEqual(expected);
    expect(await browser.read({ groupId: 7 })).toEqual(expected);
    expect(await browser.read('normal')).toEqual(expected);
    expect(chromeFake.query.mock.calls.map(c => c[0])).toEqual([
      { windowId: 1 },
      { groupId: 7 },
      { windowType: 'normal' },
    ]);
    // Neither the icon nor the address a tab is loading is in what was read.
    expect(JSON.stringify(await browser.read('normal'))).not.toMatch(/favicon|next|audible|active/);
    // Refused, failing, or a prompt never answered: nothing read.
    const { said, warn } = quiet();
    for (const answer of [false, 'throws', 'never'] as const) {
      const fake = testProjectFromOpenTabsBrowser({ answer, tabs: [tab(1)] });
      const shown = projectFromOpenTabsShow({ browser: fake.browser, self: SELF, warn }, false, { windowId: 1 });
      if (answer === 'never') {
        await Promise.resolve();
        expect(fake.calls).toEqual(['ask']);
        continue;
      }
      expect(await shown).toEqual({ granted: false });
      expect(fake.calls).toEqual(['ask']);
      expect(await fake.reading.list()).toEqual([]);
    }
    expect(said).toEqual(['ask for tabs', 'ask for tabs']);
  });

  it('taken back while open: the page hears it — whatever the event names, only when Chrome holds tabs no more', async () => {
    const chromeFake = fakeChromeApi({ held: ['tabs', 'activeTab'] });
    const browser = chromeProjectFromOpenTabsBrowser(() => chromeFake.api);
    const heard = vi.fn();
    const undo = browser.onTakenBack(heard);
    // Another permission taken: `tabs` still held — nothing.
    await chromeFake.permissions.remove({ permissions: ['activeTab'] });
    await new Promise(next => setTimeout(next, 0));
    expect(heard).not.toHaveBeenCalled();
    await chromeFake.permissions.remove({ permissions: ['tabs'] });
    await new Promise(next => setTimeout(next, 0));
    expect(heard).toHaveBeenCalledTimes(1);
    undo();
    // A reading after it: refused by Chrome, said, nothing shown.
    const fake = testProjectFromOpenTabsBrowser({ held: true, tabs: [tab(1)] });
    const { said, warn } = quiet();
    const pending = projectFromOpenTabsShow({ browser: fake.browser, self: SELF, warn }, true, { windowId: 1 });
    fake.takeBack();
    // The grant answered before it was taken: the reading itself fails and says so.
    expect(await pending).toEqual({ granted: true, askedHere: false, tabs: null });
    expect(said).toEqual(['read the tabs']);
  });

  it('the reading record: added when reading, removed when given back; a stale entry is cleaned on opening', async () => {
    const { said, warn } = quiet();
    // Asked here, Recently closed off, nobody else reading: given back, then the record left — last.
    const fake = testProjectFromOpenTabsBrowser({ own: [{ tabId: SELF, hash: NEW }] });
    await projectFromOpenTabsShow({ browser: fake.browser, self: SELF, warn }, false, { windowId: 1 });
    expect(await fake.reading.list()).toEqual([SELF]);
    fake.calls.length = 0;
    expect(
      await projectFromOpenTabsGiveBack(
        { browser: fake.browser, self: SELF, warn },
        { askedHere: true, heldAtOpen: false },
      ),
    ).toBe(true);
    expect(fake.calls.indexOf('give back')).toBeGreaterThan(-1);
    expect(await fake.reading.list()).toEqual([]);
    expect(fake.state.held).toBe(false);
    // Another page still reading: kept; Recently closed on: kept; held before and not left over: kept.
    const others = testProjectFromOpenTabsBrowser({
      held: true,
      reading: [SELF, 901],
      own: [
        { tabId: SELF, hash: NEW },
        { tabId: 901, hash: '#/projects/new' },
      ],
    });
    expect(
      await projectFromOpenTabsGiveBack(
        { browser: others.browser, self: SELF, warn },
        { askedHere: true, heldAtOpen: false },
      ),
    ).toBe(false);
    expect(others.state.held).toBe(true);
    expect(await others.reading.list()).toEqual([901]);
    const tiles = testProjectFromOpenTabsBrowser({ held: true, recentlyClosed: true, reading: [SELF] });
    expect(
      await projectFromOpenTabsGiveBack(
        { browser: tiles.browser, self: SELF, warn },
        { askedHere: true, heldAtOpen: false },
      ),
    ).toBe(false);
    expect(tiles.state.held).toBe(true);
    const before = testProjectFromOpenTabsBrowser({ held: true, reading: [SELF] });
    expect(
      await projectFromOpenTabsGiveBack(
        { browser: before.browser, self: SELF, warn },
        { askedHere: false, heldAtOpen: false },
      ),
    ).toBe(false);
    expect(before.state.held).toBe(true);
    expect(before.calls).not.toContain('give back');
    // Left over (held at opening with Recently closed off): given back by the page.
    const left = testProjectFromOpenTabsBrowser({ held: true });
    expect(
      await projectFromOpenTabsGiveBack(
        { browser: left.browser, self: SELF, warn },
        { askedHere: false, heldAtOpen: true },
      ),
    ).toBe(true);
    // Opening: a tab gone, a tab gone elsewhere — out; nobody left: given back. One still on the page: nothing.
    const stale = testProjectFromOpenTabsBrowser({
      held: true,
      reading: [5, 6],
      own: [{ tabId: 6, hash: '#/projects/e_abcdefghij' }],
    });
    expect(await projectFromOpenTabsTidy({ browser: stale.browser, warn })).toBe(true);
    expect(await stale.reading.list()).toEqual([]);
    expect(stale.state.held).toBe(false);
    const live = testProjectFromOpenTabsBrowser({ held: true, reading: [5, 6], own: [{ tabId: 6, hash: NEW }] });
    expect(await projectFromOpenTabsTidy({ browser: live.browser, warn })).toBe(false);
    expect(await live.reading.list()).toEqual([6]);
    expect(live.state.held).toBe(true);
    // Nothing stale (an empty record): not this tidy's to give back — the page that opens takes it as left over.
    const empty = testProjectFromOpenTabsBrowser({ held: true });
    expect(await projectFromOpenTabsTidy({ browser: empty.browser, warn })).toBe(false);
    expect(empty.state.held).toBe(true);
    expect(said).toEqual([]);
    // The record: tab ids only, at most twenty, of its own shape — anything else is nobody reading.
    const record = memoryProjectFromOpenTabsReading();
    for (let id = 1; id <= 25; id++) await record.add(id);
    expect(await record.list()).toEqual(Array.from({ length: 20 }, (_, i) => i + 6));
    expect(record.kept).toEqual({ version: 1, tabs: Array.from({ length: 20 }, (_, i) => i + 6) });
    expect(projectFromOpenTabsReadingOf({ version: 2, tabs: [1] })).toEqual([]);
    expect(projectFromOpenTabsReadingOf({ version: 1, tabs: [1, -1, 'x', 1.5, 2, 2] })).toEqual([1, 2]);
    // The Chrome implementation keeps it in chrome.storage.session under its key; «Recently closed» from the start
    // page's settings in chrome.storage.local (its default: off).
    const chromeFake = fakeChromeApi({ held: ['tabs'] });
    const browser = chromeProjectFromOpenTabsBrowser(() => chromeFake.api);
    await browser.reading.add(SELF);
    expect(await chromeFake.session.area.get(PROJECT_FROM_OPEN_TABS_READING_KEY)).toEqual({
      [PROJECT_FROM_OPEN_TABS_READING_KEY]: { version: 1, tabs: [SELF] },
    });
    expect(await browser.recentlyClosedOn()).toBe(false);
    await chromeFake.local.area.set({
      startSettings: { version: 2, newTab: 'start', parts: { recentlyClosed: true }, order: [] },
    });
    expect(await browser.recentlyClosedOn()).toBe(true);
    expect(await browser.ownTabs()).toEqual([{ tabId: SELF, hash: NEW }]);
    // The part named here is the start page's «Recently closed»: off by default, asking for `tabs` (optional).
    expect(RECENTLY_CLOSED_PART).toBe(recentlyClosedPart.id);
    expect(recentlyClosedPart.defaultOn).toBe(false);
    expect(recentlyClosedPart.permissions).toContainEqual(
      expect.objectContaining({ name: PROJECT_FROM_OPEN_TABS_PERMISSION, optional: true }),
    );
  });
});
