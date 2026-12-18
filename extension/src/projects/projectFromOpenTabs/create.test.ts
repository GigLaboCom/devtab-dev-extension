/**
 * «Create» with what is open (./create.ts, project-from-open-tabs §4.8): the project, its colour, the recent list before
 * the queue, the ticked tabs as links, the links' tabs remembered, the group adopted, the tabs grouped, moved or closed,
 * and the log. The stores are the ones in memory; Chrome's hands and the worker's queue are a fake that writes down
 * every call in order.
 */
import { PROJECT_FROM_OPEN_TABS_RETRY_MS, createProjectFromOpenTabs } from './create';
import { PROJECT_FROM_OPEN_TABS_PHRASES } from './tabs';
import { memoryProjectEntities } from '../projectEntities';
import { memoryProjectLinks } from '../projectLinks/storage';
import { PROJECT_LINKS_MAX } from '../projectLinks/store';
import { memoryProjectLinkTabs } from '../projectLinks/tabs';
import { PROJECT_MARK_COLOURS, projectMarkOf } from '../projectMark';
import { memoryProjectMarks } from '../projectMarks';
import { memoryRecentProjects } from '../recentProjects';
import { describe, expect, it } from 'vitest';
import type { ProjectTabGroupAdoptDid } from '../projectTabGroup/wire';
import type { ProjectFromOpenTabsChoice, ProjectFromOpenTabsHands } from './create';
import type { ProjectFromOpenTabsPhrase } from './tabs';

// This page's tab: past every tab the tests make links of (up to PROJECT_LINKS_MAX + 2), as this page is never a link.
const SELF = PROJECT_LINKS_MAX + 100;
const OWN = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop/';
const url = (n: number) => `https://site${n}.example.com/`;
const link = (n: number) => ({ tabId: n, url: url(n), name: `Site ${n} · Docs` });

const setup = (options: { adopt?: ProjectTabGroupAdoptDid; refuse?: number; linksStart?: number } = {}) => {
  const calls: string[] = [];
  const entities = memoryProjectEntities([], { random: bytes => bytes.fill(3) });
  const marks = memoryProjectMarks();
  const recent = memoryRecentProjects();
  const visit = recent.visit.bind(recent);
  recent.visit = async project => {
    calls.push(`visit ${project.name}`);
    await visit(project);
  };
  const links = memoryProjectLinks({}, () => OWN);
  const linkTabs = memoryProjectLinkTabs();
  let refuse = options.refuse ?? 0;
  const hands: ProjectFromOpenTabsHands = {
    async adopt(groupId, project, take) {
      calls.push(`adopt ${groupId} ${project} ${take}`);
      return options.adopt ?? 'adopted';
    },
    async place(tabId, project, page) {
      calls.push(`place ${tabId} ${project} ${page}`);
    },
    async newWindow(tabId) {
      calls.push(`window ${tabId}`);
      if (refuse > 0) {
        refuse -= 1;
        throw new Error('Tabs cannot be edited right now (user may be dragging a tab).');
      }
      return 5;
    },
    async moveTabs(tabIds, windowId) {
      calls.push(`move ${tabIds.join(',')} ${windowId}`);
    },
    async moveGroup(groupId, windowId) {
      calls.push(`move group ${groupId} ${windowId}`);
    },
    async close(tabIds) {
      calls.push(`close ${tabIds.join(',')}`);
    },
  };
  const said: ProjectFromOpenTabsPhrase[] = [];
  const pauses: number[] = [];
  const deps = {
    entities,
    marks,
    recent,
    links,
    linkTabs,
    hands,
    self: SELF,
    warn: (what: ProjectFromOpenTabsPhrase) => void said.push(what),
    sleep: async (ms: number) => void pauses.push(ms),
  };
  return { deps, calls, entities, marks, recent, links, linkTabs, said, pauses };
};

const choice = (over: Partial<ProjectFromOpenTabsChoice> = {}): ProjectFromOpenTabsChoice => ({
  name: 'Research',
  source: 'window',
  links: [link(1), link(2)],
  tabs: 'leave',
  ...over,
});

describe('«Create» with what is open', () => {
  it('Create makes the project, sets a chosen colour, visits the recent list before asking the queue, adds the ticked links', async () => {
    // The ids are the same in every setup (a fixed random): a colour other than the one the id gives.
    const probe = await createProjectFromOpenTabs(setup().deps, choice({ links: [] }));
    if (!probe.ok) throw new Error('not made');
    const chosen = PROJECT_MARK_COLOURS.find(colour => colour !== projectMarkOf(probe.entity).colour)!;
    const { deps, calls, marks, recent, links } = setup();
    const done = await createProjectFromOpenTabs(
      deps,
      choice({ colour: chosen, source: 'group', group: { id: 7, adopt: true, take: false } }),
    );
    if (!done.ok) throw new Error('not made');
    const id = done.entity.id;
    expect(id).toMatch(/^e_[a-z2-7]{10}$/);
    expect(done).toMatchObject({ notSaved: 0, groupTaken: false });
    expect(done.entity).toMatchObject({ name: 'Research', made: 'page', named: true, folders: [] });
    expect(id).toBe(probe.entity.id);
    expect(marks.kept.get(id)).toEqual({ colour: chosen });
    expect(await recent.list()).toEqual([{ id, name: 'Research' }]);
    // The recent list before the queue: the queue names the group after the project's name there.
    expect(calls).toEqual(['visit Research', `adopt 7 ${id} false`]);
    expect((await links.list(id)).map(l => [l.name, l.url])).toEqual([
      ['Site 1 · Docs', url(1)],
      ['Site 2 · Docs', url(2)],
    ]);
    // A colour equal to the one the id gives is not kept as a choice; none chosen — none kept.
    const same = setup();
    const plain = await createProjectFromOpenTabs(same.deps, choice({ name: 'Plain', links: [] }));
    if (!plain.ok) throw new Error('not made');
    const own = projectMarkOf(plain.entity).colour;
    expect(same.marks.kept.size).toBe(0);
    const again = setup();
    const owned = await createProjectFromOpenTabs(again.deps, choice({ name: 'Plain', links: [], colour: own }));
    expect(owned.ok && again.marks.kept.size).toBe(0);
    // Refused by the registry: nothing else is done.
    const refused = setup();
    refused.deps.entities = { create: async () => ({ ok: false as const, why: 'storage' as const }) } as never;
    expect(await createProjectFromOpenTabs(refused.deps, choice())).toEqual({ ok: false, why: 'storage' });
    expect(refused.calls).toEqual([]);
  });

  it('saved links whose tabs stay open are remembered as their links’ tabs; closed ones are not', async () => {
    const { deps, links, linkTabs } = setup();
    const done = await createProjectFromOpenTabs(deps, choice({ tabs: 'group' }));
    if (!done.ok) throw new Error('not made');
    const saved = await links.list(done.entity.id);
    expect(await linkTabs.of(done.entity.id)).toEqual(
      new Map([
        [saved[0]!.id, 1],
        [saved[1]!.id, 2],
      ]),
    );
    const closing = setup();
    const closed = await createProjectFromOpenTabs(closing.deps, choice({ tabs: 'close' }));
    if (!closed.ok) throw new Error('not made');
    expect((await closing.linkTabs.of(closed.entity.id)).size).toBe(0);
  });

  it('the group is adopted; put in group places each tab with this page; a new window moves this page and the tabs', async () => {
    // The group taken from another project, moved to a new window with this page.
    const one = setup();
    const moved = await createProjectFromOpenTabs(
      one.deps,
      choice({ source: 'group', group: { id: 7, adopt: true, take: true }, tabs: 'window' }),
    );
    if (!moved.ok) throw new Error('not made');
    expect(one.calls).toEqual([
      'visit Research',
      `adopt 7 ${moved.entity.id} true`,
      `window ${SELF}`,
      'move group 7 5',
    ]);
    // Another project's group left with it: no adopt, links only.
    const two = setup();
    const left = await createProjectFromOpenTabs(
      two.deps,
      choice({ source: 'group', group: { id: 7, adopt: false, take: false } }),
    );
    expect(left.ok && two.calls).toEqual(['visit Research']);
    // Taken meanwhile by another project: made without it, said on its page.
    const three = setup({ adopt: 'taken' });
    expect(
      await createProjectFromOpenTabs(
        three.deps,
        choice({ source: 'group', group: { id: 7, adopt: true, take: false } }),
      ),
    ).toMatchObject({ ok: true, groupTaken: true });
    // Each tab into the project's group, this page named as the page; without `tabs` — the window's ids.
    const four = setup();
    const grouped = await createProjectFromOpenTabs(four.deps, choice({ tabs: 'group' }));
    if (!grouped.ok) throw new Error('not made');
    const p = grouped.entity.id;
    expect(four.calls).toEqual(['visit Research', `place 1 ${p} ${SELF}`, `place 2 ${p} ${SELF}`]);
    const five = setup();
    const byIds = await createProjectFromOpenTabs(
      five.deps,
      choice({ links: [], tabs: 'group', tabIds: [11, SELF, 12] }),
    );
    if (!byIds.ok) throw new Error('not made');
    expect(five.calls).toEqual([
      'visit Research',
      `place 11 ${byIds.entity.id} ${SELF}`,
      `place 12 ${byIds.entity.id} ${SELF}`,
    ]);
    // A new window: this page first, then the tabs; Chrome refusing once (a tab dragged) — tried again after a moment.
    const six = setup({ refuse: 1 });
    expect((await createProjectFromOpenTabs(six.deps, choice({ tabs: 'window' }))).ok).toBe(true);
    expect(six.calls).toEqual(['visit Research', `window ${SELF}`, `window ${SELF}`, 'move 1,2 5']);
    expect(six.pauses).toEqual([PROJECT_FROM_OPEN_TABS_RETRY_MS]);
    expect(six.said).toEqual([]);
    const seven = setup({ refuse: 2 });
    expect((await createProjectFromOpenTabs(seven.deps, choice({ tabs: 'window' }))).ok).toBe(true);
    expect(seven.said).toEqual(['move the tabs']);
  });

  it('close removes only the tabs whose links were saved', async () => {
    // Tab 3's address is refused (another scheme): its tab stays.
    const { deps, calls } = setup();
    const done = await createProjectFromOpenTabs(
      deps,
      choice({ tabs: 'close', links: [link(1), { tabId: 3, url: 'javascript:alert(1)' }, link(2)] }),
    );
    expect(done).toMatchObject({ ok: true, notSaved: 1 });
    expect(calls.at(-1)).toBe('close 1,2');
  });

  it('a refused add keeps the project, says how many were not saved, closes none of them', async () => {
    const { deps, calls, links, said } = setup();
    // The list is full past the limit: the rest are refused.
    const many = Array.from({ length: PROJECT_LINKS_MAX + 2 }, (_, i) => link(i + 1));
    const done = await createProjectFromOpenTabs(deps, choice({ links: many, tabs: 'close' }));
    if (!done.ok) throw new Error('not made');
    expect(done.notSaved).toBe(2);
    expect(await links.list(done.entity.id)).toHaveLength(PROJECT_LINKS_MAX);
    const closed = calls.at(-1)!.replace('close ', '').split(',').map(Number);
    expect(closed).toHaveLength(PROJECT_LINKS_MAX);
    expect(closed).not.toContain(PROJECT_LINKS_MAX + 1);
    expect(closed).not.toContain(PROJECT_LINKS_MAX + 2);
    expect(said).toEqual(['save the tabs as links']);
    // No links' store: nothing saved, nothing closed, the project made.
    const bare = setup();
    const noStore = await createProjectFromOpenTabs(
      { ...bare.deps, links: undefined as never },
      choice({ tabs: 'close' }),
    );
    expect(noStore).toMatchObject({ ok: true, notSaved: 2 });
    expect(bare.calls).toEqual(['visit Research']);
  });

  it('the log hears only fixed phrases: no address, no title, no name, no error', async () => {
    const said: ProjectFromOpenTabsPhrase[] = [];
    // A fresh registry for each project (the ids come from a fixed random); Chrome refusing everything.
    const failing = () => {
      const made = setup({ refuse: 5, adopt: 'failed' });
      made.deps.warn = what => void said.push(what);
      made.deps.hands.place = async () => {
        throw new Error(`No tab with id ${url(1)}`);
      };
      made.deps.hands.close = async () => {
        throw new Error('Site 1 · Docs');
      };
      return made.deps;
    };
    const full = Array.from({ length: PROJECT_LINKS_MAX + 1 }, (_, i) => link(i + 1));
    await createProjectFromOpenTabs(
      failing(),
      choice({ links: full, source: 'group', group: { id: 7, adopt: true, take: false }, tabs: 'window' }),
    );
    await createProjectFromOpenTabs(failing(), choice({ name: 'Secret name', tabs: 'group' }));
    await createProjectFromOpenTabs(failing(), choice({ tabs: 'close' }));
    expect([...new Set(said)].sort()).toEqual([
      'adopt the group',
      'close the tabs',
      'move the tabs',
      'save the tabs as links',
    ]);
    for (const phrase of said) expect(PROJECT_FROM_OPEN_TABS_PHRASES).toContain(phrase);
    expect(JSON.stringify(said)).not.toMatch(/example|Site|Secret|Research|tab with id/);
  });
});
