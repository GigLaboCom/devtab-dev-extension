/**
 * The rules of a new project from what is open (./rules.ts, project-from-open-tabs §4.3, §4.5, §4.6, §4.7): tables over
 * what the page read — the ids of the address, the tab you were on and `activeTab`, the group and its owner, tab
 * groups, `tabs`, the tabs read after a click.
 */
import {
  PROJECT_FROM_OPEN_TABS_READING_MAX,
  projectFromOpenTabsActions,
  projectFromOpenTabsOffer,
  projectFromOpenTabsRelease,
  projectFromOpenTabsSources,
} from './rules';
import { PROJECT_LINKS_MAX } from '../projectLinks/store';
import { describe, expect, it } from 'vitest';
import type { ProjectFromOpenTabsInput, ProjectFromOpenTabsTab } from './rules';

const OWN = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop/';
const SELF = 900;
const W1 = 1;
const W2 = 2;
const TRACKER = 'https://tracker.example.com/browse/API-142';

const tab = (
  id: number,
  url: string | undefined,
  over: Partial<ProjectFromOpenTabsTab> = {},
): ProjectFromOpenTabsTab => ({
  id,
  windowId: W1,
  index: id,
  groupId: -1,
  pinned: false,
  incognito: false,
  ...(url !== undefined && { url, title: `title ${id}` }),
  ...over,
});

const base = (over: Partial<ProjectFromOpenTabsInput> = {}): ProjectFromOpenTabsInput => ({
  offered: true,
  self: SELF,
  window: { id: W1, count: 9 },
  own: OWN,
  tab: tab(31, TRACKER, { title: 'API-142 · Tracker' }),
  activeTab: true,
  group: null,
  groupsOn: true,
  tabsHeld: false,
  ...over,
});
const group = (over: Partial<NonNullable<ProjectFromOpenTabsInput['group']>> = {}) => ({
  id: 7,
  count: 4,
  closed: false,
  title: 'Research',
  colour: 'green',
  owner: null,
  ...over,
});
const shape = (input: ProjectFromOpenTabsInput) =>
  projectFromOpenTabsSources(input).map(s => [s.id, s.on ? 'on' : `off:${s.why}`].join(' '));

describe('a new project from what is open: the sources', () => {
  it('sources: each is offered, offered off with its reason, or absent, as the table says', () => {
    // Everything offered: the tab by activeTab, the group with groups on.
    expect(shape(base({ group: group() }))).toEqual(['nothing on', 'tab on', 'group on', 'window on', 'choose on']);
    // The tab: activeTab not held — off, and why; held but no address a link keeps — off, «cannot be read now».
    expect(shape(base({ activeTab: false, tab: tab(31, undefined) }))).toContain('tab off:tab-off');
    expect(shape(base({ tab: tab(31, 'chrome://settings/') }))).toContain('tab off:tab-gone');
    expect(shape(base({ tab: tab(31, undefined) }))).toContain('tab off:tab-gone');
    // Absent: no tab id (or the tab gone), an incognito tab, a page of ours, this page itself.
    for (const missing of [
      null,
      tab(31, TRACKER, { incognito: true }),
      tab(31, `${OWN}src/app/index.html#/projects`),
      tab(SELF, TRACKER),
    ])
      expect(shape(base({ tab: missing })).some(s => s.startsWith('tab'))).toBe(false);
    // The group: groups off — off, and why (its title and colour cannot be read); closed meanwhile — off; none — absent.
    expect(shape(base({ group: group({ title: null, colour: null }), groupsOn: false }))).toContain(
      'group off:group-off',
    );
    expect(shape(base({ group: group(), groupsOn: false }))).toContain('group off:group-off');
    expect(shape(base({ group: group({ count: 0, closed: true }) }))).toContain('group off:group-closed');
    expect(shape(base({ group: group({ count: 0 }) })).some(s => s.startsWith('group'))).toBe(false);
    // The window's tabs and «Tabs I choose» always; the edition without the field — «Nothing» only.
    expect(shape(base({ tab: null, window: null }))).toEqual(['nothing on', 'window on', 'choose on']);
    expect(shape(base({ offered: false, group: group() }))).toEqual(['nothing on']);
    // What each row carries: the tab's title, the group's title and count, the window's count.
    const rows = projectFromOpenTabsSources(base({ group: group() }));
    expect(rows.find(r => r.id === 'tab')).toMatchObject({ title: 'API-142 · Tracker' });
    expect(rows.find(r => r.id === 'group')).toMatchObject({ title: 'Research', count: 4 });
    expect(rows.find(r => r.id === 'window')).toMatchObject({ count: 9 });
  });

  it('the default source: the group, else the tab you were on, else nothing; a source change resets the name and colour only if untouched', () => {
    expect(projectFromOpenTabsOffer(base({ group: group() })).chosen).toBe('group');
    // A group of another project is not the default: the tab you were on is.
    const owned = group({ owner: { id: 'e_abcdefghij', name: 'Docs' } });
    expect(projectFromOpenTabsOffer(base({ group: owned })).chosen).toBe('tab');
    expect(projectFromOpenTabsOffer(base({ group: group(), groupsOn: false })).chosen).toBe('tab');
    expect(projectFromOpenTabsOffer(base({ activeTab: false })).chosen).toBe('nothing');
    // A source the person chose wins when it is on; one off falls back to the default.
    expect(projectFromOpenTabsOffer(base({ group: group(), chosen: 'window' })).chosen).toBe('window');
    expect(projectFromOpenTabsOffer(base({ activeTab: false, chosen: 'tab' })).chosen).toBe('nothing');
    // The look follows the source: the page keeps what the person typed or chose (it holds «touched»), and takes the
    // offer's name and colour otherwise — here the offer's change from one source to the next.
    expect(projectFromOpenTabsOffer(base({ group: group(), chosen: 'group' }))).toMatchObject({
      name: 'Research',
      colour: 'green',
    });
    expect(projectFromOpenTabsOffer(base({ group: group(), chosen: 'window' }))).toMatchObject({
      name: null,
      colour: null,
    });
  });

  it('the group’s title and colour are the default name and colour; an untitled group gives the next default name', () => {
    expect(projectFromOpenTabsOffer(base({ group: group({ title: '  Re\tsearch 🔬 ' }) }))).toMatchObject({
      name: 'Re search 🔬',
      colour: 'green',
      adopt: true,
    });
    expect(projectFromOpenTabsOffer(base({ group: group({ title: '' }) }))).toMatchObject({
      name: null,
      colour: 'green',
    });
    // A colour that is not a mark's is no colour of the project's.
    expect(projectFromOpenTabsOffer(base({ group: group({ colour: 'mauve' }) })).colour).toBeNull();
    // Another project's group: left with it by default — no name or colour of its; taken — the group's.
    const owned = group({ owner: { id: 'e_abcdefghij', name: 'Docs' } });
    expect(projectFromOpenTabsOffer(base({ group: owned, chosen: 'group' }))).toMatchObject({
      owner: { id: 'e_abcdefghij', name: 'Docs' },
      adopt: false,
      name: null,
      colour: null,
    });
    expect(projectFromOpenTabsOffer(base({ group: owned, chosen: 'group', take: true }))).toMatchObject({
      adopt: true,
      name: 'Research',
      colour: 'green',
    });
  });

  it('the tab you were on needs activeTab and an address Chrome gives; tabs alone does not make it available', () => {
    // `tabs` held gives every tab's address: without activeTab the source is still off.
    const offer = projectFromOpenTabsOffer(base({ activeTab: false, tabsHeld: true, chosen: 'tab' }));
    expect(offer.sources.find(s => s.id === 'tab')).toMatchObject({ on: false, why: 'tab-off' });
    expect(offer.rows).toEqual([]);
    // With activeTab: one row, its title and address, ticked for good.
    const on = projectFromOpenTabsOffer(base());
    expect(on.chosen).toBe('tab');
    expect(on.rows).toEqual([
      {
        tabId: 31,
        window: 1,
        url: TRACKER,
        title: 'API-142 · Tracker',
        name: 'API-142 · Tracker',
        pinned: false,
        ticked: true,
        on: false,
      },
    ]);
    // An address a link cannot keep (a user name in it): off, «cannot be read now».
    expect(shape(base({ tab: tab(31, 'https://me:secret@tracker.example.com/') }))).toContain('tab off:tab-gone');
  });
});

describe('a new project from what is open: the rows', () => {
  const read = (source: 'window' | 'group' | 'choose', tabs: ProjectFromOpenTabsTab[]) => ({ source, tabs });

  it('rows: our pages, incognito and the page itself are left out; non-links are counted; a repeated address is off', () => {
    const tabs = [
      tab(1, 'https://a.example.com/'),
      tab(SELF, `${OWN}src/app/index.html#/projects/new`),
      tab(2, `${OWN}src/app/index.html#/projects`),
      tab(3, 'chrome://settings/'),
      tab(4, 'file:///etc/hosts'),
      tab(5, 'about:blank'),
      tab(6, 'https://private.example.com/', { incognito: true }),
      tab(7, 'https://A.example.com'),
      tab(8, 'https://b.example.com/x', { pinned: true, groupId: 7 }),
      tab(9, undefined),
    ];
    const offer = projectFromOpenTabsOffer(
      base({ tabsHeld: true, chosen: 'window', read: read('window', tabs), groupTitles: new Map([[7, 'Research']]) }),
    );
    expect(offer.cannot).toBe(5);
    expect(offer.rows.map(r => [r.tabId, r.ticked, r.on, r.why ?? ''])).toEqual([
      [1, true, true, ''],
      [7, false, false, 'same'],
      [8, true, true, ''],
    ]);
    expect(offer.rows[2]).toMatchObject({ pinned: true, group: 'Research', name: 'title 8' });
    // Without tabGroups the group's title is not known: «in a group».
    const blind = projectFromOpenTabsOffer(base({ tabsHeld: true, chosen: 'window', read: read('window', tabs) }));
    expect(blind.rows[2]!.group).toBeNull();
    // Without `tabs` held nothing read is shown (taken back meanwhile).
    expect(projectFromOpenTabsOffer(base({ chosen: 'window', read: read('window', tabs) })).rows).toEqual([]);
    // «Tabs I choose»: by windows, the page's first — 1, then 2 — whatever Chrome's ids.
    const chosen = projectFromOpenTabsOffer(
      base({
        tabsHeld: true,
        chosen: 'choose',
        read: read('choose', [
          tab(20, 'https://c.example.com/', { windowId: W2, index: 0 }),
          tab(1, 'https://a.example.com/'),
        ]),
      }),
    );
    expect(chosen.rows.map(r => [r.tabId, r.window])).toEqual([
      [1, 1],
      [20, 2],
    ]);
  });

  it('ticks: all for the window and the group, none for chosen tabs; never more than the links’ limit', () => {
    const many = Array.from({ length: PROJECT_LINKS_MAX + 5 }, (_, i) => tab(i + 1, `https://site${i}.example.com/`));
    const windowOffer = projectFromOpenTabsOffer(
      base({ tabsHeld: true, chosen: 'window', read: { source: 'window', tabs: many } }),
    );
    expect(windowOffer.rows.filter(r => r.ticked)).toHaveLength(PROJECT_LINKS_MAX);
    expect(windowOffer.rows.slice(0, PROJECT_LINKS_MAX).every(r => r.ticked)).toBe(true);
    expect(windowOffer.full).toBe(true);
    expect(windowOffer.rows.slice(PROJECT_LINKS_MAX).every(r => !r.on && r.why === 'max')).toBe(true);
    const groupOffer = projectFromOpenTabsOffer(
      base({ group: group(), tabsHeld: true, read: { source: 'group', tabs: many.slice(0, 3) } }),
    );
    expect(groupOffer.chosen).toBe('group');
    expect(groupOffer.rows.map(r => r.ticked)).toEqual([true, true, true]);
    const chooseOffer = projectFromOpenTabsOffer(
      base({ tabsHeld: true, chosen: 'choose', read: { source: 'choose', tabs: many.slice(0, 3) } }),
    );
    expect(chooseOffer.rows.map(r => r.ticked)).toEqual([false, false, false]);
    // The person's ticks: kept, a repeated row never, at most the limit.
    const mine = projectFromOpenTabsOffer(
      base({
        tabsHeld: true,
        chosen: 'choose',
        read: { source: 'choose', tabs: many.slice(0, 3) },
        ticked: new Set([2]),
      }),
    );
    expect(mine.rows.map(r => r.ticked)).toEqual([false, true, false]);
    const all = projectFromOpenTabsOffer(
      base({
        tabsHeld: true,
        chosen: 'choose',
        read: { source: 'choose', tabs: many },
        ticked: new Set(many.map(t => t.id)),
      }),
    );
    expect(all.rows.filter(r => r.ticked)).toHaveLength(PROJECT_LINKS_MAX);
    // The rows of another source's reading are not this source's.
    expect(
      projectFromOpenTabsOffer(base({ tabsHeld: true, chosen: 'choose', read: { source: 'window', tabs: many } })).rows,
    ).toEqual([]);
  });
});

describe('a new project from what is open: the tabs and the permission', () => {
  const ids = (
    source: Parameters<typeof projectFromOpenTabsActions>[0],
    state: Parameters<typeof projectFromOpenTabsActions>[1],
  ) => {
    const { actions, tabs } = projectFromOpenTabsActions(source, state);
    return { actions: actions.map(a => `${a.id}${a.ofGroup ? '(group)' : ''}${a.on ? '' : `:off`}`), tabs };
  };

  it('the tabs’ choices per source; without tabs the window offers only grouping; close only for tabs whose link is saved', () => {
    const on = { tabsHeld: true, groupsOn: true, adopt: false };
    expect(ids('nothing', on)).toEqual({ actions: [], tabs: null });
    expect(ids('tab', on)).toEqual({ actions: ['leave', 'group', 'window', 'close'], tabs: 'group' });
    expect(ids('tab', { ...on, tabsHeld: false, groupsOn: false })).toEqual({
      actions: ['leave', 'group:off', 'window', 'close'],
      tabs: 'leave',
    });
    // The group becoming the project's: left in it (the default), moved as a group; close — only with links read.
    expect(ids('group', { ...on, adopt: true })).toEqual({
      actions: ['leave(group)', 'window(group)', 'close'],
      tabs: 'leave',
    });
    expect(ids('group', { ...on, adopt: true, tabsHeld: false })).toEqual({
      actions: ['leave(group)', 'window(group)'],
      tabs: 'leave',
    });
    // Left with its project: only links of its tabs; nothing moves the group.
    expect(ids('group', on)).toEqual({ actions: ['leave', 'close'], tabs: 'leave' });
    expect(ids('group', { ...on, tabsHeld: false })).toEqual({ actions: ['leave'], tabs: 'leave' });
    // The window: without `tabs` only grouping (the ids alone), with groups off — none.
    expect(ids('window', { ...on, tabsHeld: false })).toEqual({ actions: ['group'], tabs: 'group' });
    expect(ids('window', { ...on, tabsHeld: false, groupsOn: false })).toEqual({ actions: ['group:off'], tabs: null });
    expect(ids('window', { ...on, groupsOn: false })).toEqual({
      actions: ['leave', 'group:off', 'window', 'close'],
      tabs: 'leave',
    });
    // Tabs I choose: nothing without `tabs`.
    expect(ids('choose', { ...on, tabsHeld: false })).toEqual({ actions: [], tabs: null });
    expect(ids('choose', on).tabs).toBe('group');
    // The person's choice, then task 4's default, where they are on.
    expect(ids('choose', { ...on, chosen: 'close' }).tabs).toBe('close');
    expect(ids('choose', { ...on, defaults: { tabs: 'window' } }).tabs).toBe('window');
    expect(ids('choose', { ...on, groupsOn: false, chosen: 'group', defaults: { tabs: 'group' } }).tabs).toBe('leave');
  });

  it('release: given back only when asked here or left over, Recently closed off and no other page reading', () => {
    const rows: [boolean, boolean, boolean, boolean, boolean][] = [
      // askedHere, heldAtOpen, recentlyClosedOn, othersReading → give back
      [true, false, false, false, true],
      [false, true, false, false, true],
      [false, false, false, false, false],
      [true, false, true, false, false],
      [false, true, true, false, false],
      [true, false, false, true, false],
      [true, true, false, true, false],
    ];
    for (const [askedHere, heldAtOpen, recentlyClosedOn, othersReading, given] of rows)
      expect(projectFromOpenTabsRelease({ askedHere, heldAtOpen, recentlyClosedOn, othersReading })).toBe(given);
    expect(PROJECT_FROM_OPEN_TABS_READING_MAX).toBe(20);
  });
});
