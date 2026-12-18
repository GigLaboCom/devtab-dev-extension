/**
 * What the toolbar menu offers to save of the tab it was opened on (./offer.ts, project-add-open-tab §4.5, §4.6): the
 * rules as a table over what the menu read — the permission, the tab, the recent projects, task 3's answer, the lists.
 */
import { PROJECT_OPEN_TAB_SAVE_MAX, projectOpenTabName, projectOpenTabOffer } from './offer';
import { PROJECT_LINK_ADDRESS_MAX, PROJECT_LINKS_MAX } from '../projectLinks/store';
import { describe, expect, it } from 'vitest';
import type { ProjectLink } from '../projectLinks/store';
import type { ProjectTabGroupMenuAnswer } from '../projectTabGroup/wire';
import type { ProjectOpenTabInput } from './offer';

const OWN = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop/';
const TRACKER = 'https://tracker.example.com/browse/API-142';
const RECENT = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(c => ({ id: `p_${c}${c}${c}`, name: `project ${c}` }));
const [A, B, C, D, E] = RECENT.map(p => p.id) as [string, string, string, string, string];
const icon = (id: string) => `/project-marks/blue/${id}.svg`;
const entry = (id: string) => ({ id, name: RECENT.find(p => p.id === id)?.name ?? id, icon: icon(id) });

const input = (over: Partial<ProjectOpenTabInput> = {}): ProjectOpenTabInput => ({
  saving: true,
  tab: { id: 31, url: TRACKER, title: 'API-142 · Tracker', incognito: false },
  own: OWN,
  recent: RECENT,
  groups: { v: 1, on: false },
  links: new Map(),
  ...over,
});
const tabAt = (url: string | undefined, title?: string) => ({
  tab: { id: 31, ...(url !== undefined && { url }), ...(title !== undefined && { title }), incognito: false },
});
const on = (over: Partial<Extract<ProjectTabGroupMenuAnswer, { on: true }>> = {}): ProjectTabGroupMenuAnswer => ({
  v: 1,
  on: true,
  ownProject: false,
  current: null,
  projects: [],
  ...over,
});
const link = (url: string, n: number): ProjectLink => ({
  id: `l_aaaaaaa${'abcdefghijklmnopqrstuvwxyz234567'[n % 32]}${n}`,
  name: `link ${n}`,
  url,
});
const nothing = { link: null, cannot: false, rows: [], named: [] };
const shape = (offer: ReturnType<typeof projectOpenTabOffer>) => ({
  link: offer.link,
  cannot: offer.cannot,
  rows: offer.rows,
  named: offer.named,
  withGroup: [...offer.withGroup],
});

describe('what the toolbar menu offers to save of its tab', () => {
  it('with activeTab not held nothing is offered, even when the tab’s address is there (tabs granted for Recently closed)', () => {
    // With `tabs` held Chrome gives the address of any tab: this module still offers nothing without activeTab.
    expect(shape(projectOpenTabOffer(input({ saving: false })))).toEqual({ ...nothing, withGroup: [] });
    expect(
      shape(projectOpenTabOffer(input({ saving: false, groups: on({ current: entry(A), projects: [entry(B)] }) }))),
    ).toEqual({ ...nothing, withGroup: [] });
  });

  it('an incognito tab, a tab with no address, a tab still loading its first page — nothing', () => {
    expect(
      projectOpenTabOffer(input({ tab: { id: 31, url: TRACKER, title: 'API-142', incognito: true } })).rows,
    ).toEqual([]);
    expect(projectOpenTabOffer(input({ tab: null })).link).toBeNull();
    // A tab still loading its first page: Chrome gives `pendingUrl`, which is not read, and no `url`.
    expect(shape(projectOpenTabOffer(input(tabAt(undefined, 'Loading'))))).toEqual({ ...nothing, withGroup: [] });
    expect(shape(projectOpenTabOffer(input(tabAt(''))))).toEqual({ ...nothing, withGroup: [] });
  });

  it('an http(s) page is offered with its normalised address; a page of this extension, chrome:, file:, about:, data:, view-source: and another extension’s page are not', () => {
    const offered = (url: string) => projectOpenTabOffer(input(tabAt(url, 'Page')));
    expect(offered('HTTPS://Tracker.Example.com/browse/API-142').link).toEqual({
      tabId: 31,
      url: TRACKER,
      name: 'Page',
    });
    expect(offered('http://localhost:8080/').link?.url).toBe('http://localhost:8080/');
    expect(offered('http://jira/browse/X').link?.url).toBe('http://jira/browse/X');
    expect(offered('https://docs.example.com/a.pdf').rows).toHaveLength(PROJECT_OPEN_TAB_SAVE_MAX);
    for (const url of [
      `${OWN}src/app/index.html#/tools`,
      `${OWN}src/app/index.html#/projects/p_aaa`,
      'chrome://newtab/',
      'chrome://settings/',
      'file:///etc/hosts',
      'about:blank',
      'data:text/html,<p>x</p>',
      'blob:https://tracker.example.com/0b2c',
      `view-source:${TRACKER}`,
      'chrome-extension://zyxwvutsrqponmlkjihgfedcbazyxwvu/page.html',
    ])
      expect([url, shape(offered(url))]).toEqual([url, { ...nothing, withGroup: [] }]);
  });

  it('an http(s) address with a user name and password, or longer than 2,048 characters, is one disabled «cannot be saved» row; a long data: address is nothing', () => {
    const offered = (url: string) => shape(projectOpenTabOffer(input(tabAt(url, 'Page'))));
    const cannot = { ...nothing, cannot: true, withGroup: [] };
    expect(offered('https://user:pass@tracker.example.com/x')).toEqual(cannot);
    expect(offered(`https://tracker.example.com/${'a'.repeat(PROJECT_LINK_ADDRESS_MAX)}`)).toEqual(cannot);
    // Longer than task 2 even parses: still a web address, still said.
    expect(offered(`http://tracker.example.com/${'a'.repeat(9000)}`)).toEqual(cannot);
    expect(offered(`data:text/plain,${'a'.repeat(9000)}`)).toEqual({ ...nothing, withGroup: [] });
    expect(offered(`ftp://user:pass@files.example.com/${'a'.repeat(3000)}`)).toEqual({ ...nothing, withGroup: [] });
  });

  it('with groups off: the five newest recent projects, newest first, each with its state', () => {
    const offer = projectOpenTabOffer(input({ links: new Map([[B, [link(TRACKER, 1)]]]) }));
    expect(offer.rows).toEqual([
      { id: A, name: 'project a', state: 'save' },
      { id: B, name: 'project b', state: 'saved' },
      { id: C, name: 'project c', state: 'save' },
      { id: D, name: 'project d', state: 'save' },
      { id: E, name: 'project e', state: 'save' },
    ]);
    expect([...offer.withGroup]).toEqual([]);
    expect(offer.link).toEqual({ tabId: 31, url: TRACKER, name: 'API-142 · Tracker' });
  });

  it('with groups on: task 3’s projects get the «and save it» state; the rows are the tab’s group’s project first, then the recent ones without task 3’s projects', () => {
    const offer = projectOpenTabOffer(
      input({
        groups: on({ current: entry(C), projects: [entry(A), entry('p_zzz')] }),
        links: new Map([[A, [link(TRACKER, 1)]]]),
      }),
    );
    expect([...offer.withGroup]).toEqual([
      [A, 'saved'],
      ['p_zzz', 'save'],
    ]);
    expect(offer.rows.map(r => [r.id, r.icon ?? null, r.state])).toEqual([
      [C, icon(C), 'save'],
      [B, null, 'save'],
      [D, null, 'save'],
      [E, null, 'save'],
      ['p_fff', null, 'save'],
    ]);
    // A tab in a group of the person's (no current): the recent ones, task 3's aside.
    expect(projectOpenTabOffer(input({ groups: on({ projects: [entry(B)] }) })).rows.map(r => r.id)).toEqual([
      A,
      C,
      D,
      E,
      'p_fff',
    ]);
  });

  it('on a project’s own page (ownProject) nothing is offered', () => {
    const own = input({
      ...tabAt(`${OWN}src/app/index.html#/projects/${A}`, 'repo'),
      groups: on({ ownProject: true }),
    });
    expect(shape(projectOpenTabOffer(own))).toEqual({ ...nothing, withGroup: [] });
    // Task 3 names nothing for an own page: its «and save it» states are none even should the address read.
    expect([
      ...projectOpenTabOffer(input({ groups: on({ ownProject: true, projects: [entry(A)] }) })).withGroup,
    ]).toEqual([]);
  });

  // Rewritten for project-parts §4.13: «full» is PROJECT_LINKS_MAX links (a thousand), no longer fifty.
  it('an address already in the project is «saved»; a project with PROJECT_LINKS_MAX links is «full»; an unreadable list counts as none', () => {
    const full = Array.from({ length: PROJECT_LINKS_MAX }, (_, n) => link(`https://other.example.com/${n}`, n));
    const offer = projectOpenTabOffer(
      input({
        recent: RECENT.slice(0, 3),
        links: new Map([
          [A, [link('https://other.example.com/', 1), link(TRACKER, 2)]],
          [B, full],
          // C: the list could not be read (another version): `list` answered empty, as no entry here.
        ]),
      }),
    );
    expect(offer.rows.map(r => [r.id, r.state])).toEqual([
      [A, 'saved'],
      [B, 'full'],
      [C, 'save'],
    ]);
    // Saved wins over full: the address is there, whatever the count.
    const both = projectOpenTabOffer(
      input({ recent: [RECENT[0]!], links: new Map([[A, [...full.slice(1), link(TRACKER, 99)]]]) }),
    );
    expect(both.rows[0]!.state).toBe('saved');
  });

  it('no row twice; never more than PROJECT_OPEN_TAB_SAVE_MAX', () => {
    const repeated = [...RECENT, ...RECENT, { id: A, name: 'renamed' }];
    const offer = projectOpenTabOffer(input({ recent: repeated, groups: on({ current: entry(A), projects: [] }) }));
    expect(offer.rows.map(r => r.id)).toEqual([A, B, C, D, E]);
    expect(PROJECT_OPEN_TAB_SAVE_MAX).toBe(5);
    expect(projectOpenTabOffer(input({ recent: [] })).rows).toEqual([]);
    expect(projectOpenTabOffer(input({ recent: RECENT.slice(0, 2) })).rows).toHaveLength(2);
  });

  it('no answer from task 3 is groups off', () => {
    const none = projectOpenTabOffer(input({ groups: null }));
    const off = projectOpenTabOffer(input({ groups: { v: 1, on: false } }));
    expect(shape(none)).toEqual(shape(off));
    expect(none.rows.map(r => r.id)).toEqual([A, B, C, D, E]);
  });

  it('the name is the page’s title; an empty title, or one that is just the address with or without its scheme, gives no name', () => {
    expect(projectOpenTabName('API-142 · Tracker', TRACKER)).toBe('API-142 · Tracker');
    // As it is: task 2's `add` cleans and cuts it; markup is text there.
    expect(projectOpenTabName('  <img src=x onerror=alert(1)>\t', TRACKER)).toBe('  <img src=x onerror=alert(1)>\t');
    expect(projectOpenTabName('مرحبا 👋', TRACKER)).toBe('مرحبا 👋');
    for (const empty of [undefined, '', '   ', '\n\t'])
      expect([empty, projectOpenTabName(empty, TRACKER)]).toEqual([empty, undefined]);
    expect(projectOpenTabName(TRACKER, TRACKER)).toBeUndefined();
    expect(projectOpenTabName('tracker.example.com/browse/API-142', TRACKER)).toBeUndefined();
    expect(projectOpenTabName('localhost:8080/untitled', 'http://localhost:8080/untitled')).toBeUndefined();
    expect(projectOpenTabName('example.com', 'https://example.com/')).toBeUndefined();
    expect(projectOpenTabName('example.com — home', 'https://example.com/')).toBe('example.com — home');
    expect(projectOpenTabOffer(input(tabAt(TRACKER, 'tracker.example.com/browse/API-142'))).link).toEqual({
      tabId: 31,
      url: TRACKER,
    });
  });

  it('named lists exactly the rows’ projects and task 3’s projects', () => {
    const offer = projectOpenTabOffer(
      input({ recent: RECENT.slice(0, 3), groups: on({ current: entry(D), projects: [entry(A), entry(E)] }) }),
    );
    expect(offer.rows.map(r => r.id)).toEqual([D, B, C]);
    expect(offer.named).toEqual([D, B, C, A, E]);
    expect(projectOpenTabOffer(input({ recent: RECENT.slice(0, 2) })).named).toEqual([A, B]);
    expect(projectOpenTabOffer(input({ saving: false })).named).toEqual([]);
  });
});
