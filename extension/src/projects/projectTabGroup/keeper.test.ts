/**
 * The keeper of the projects' tab groups (./keeper.ts, project-tab-group §4) on a browser in memory (./testBrowser.ts):
 * the register of our tabs is a plain map, the memory the page's, the pauses counted instead of waited for.
 */
import {
  createProjectTabGroupKeeper,
  PROJECT_TAB_GROUP_PHRASES,
  PROJECT_TAB_GROUP_TRY_MS,
  projectTabGroupTitle,
} from './keeper';
import { memoryProjectTabGroupMemory, projectTabGroupMemoryOf } from './memory';
import { testProjectTabGroupBrowser } from './testBrowser';
import { projectMarkIconPath, projectMarkOf } from '../projectMark';
import { memoryProjectMarks } from '../projectMarks';
import { describe, expect, it } from 'vitest';
import type { ProjectTabGroupMemory } from './memory';

const P = 'p_abcdefgh23';
const Q = 'p_hostile001';
const HOSTILE = '<img src=x onerror="window.__pwned=1">';
const W1 = 1;
const W2 = 2;

const setup = (
  start: { memory?: ProjectTabGroupMemory; fake?: ReturnType<typeof testProjectTabGroupBrowser> } = {},
) => {
  const fake = start.fake ?? testProjectTabGroupBrowser();
  const kept = memoryProjectTabGroupMemory();
  const memory = start.memory ?? kept;
  const names = new Map<string, string>([
    [P, 'repo'],
    [Q, HOSTILE],
  ]);
  const marks = memoryProjectMarks();
  const register = new Map<number, { hash: string; projectTabGroup: string | null }>();
  const settings = { keep: true, fold: false };
  /** Each project's own word (project-settings): «Tab group», «Fold the others»; absent — the section's. */
  const own = new Map<string, { group?: boolean; fold?: boolean }>();
  const warned: unknown[][] = [];
  const pauses: number[] = [];
  const keeper = createProjectTabGroupKeeper({
    browser: fake.browser,
    held: () => fake.browser.groupsHere(),
    wants: project => own.get(project)?.group ?? settings.keep,
    anyWants: () => settings.keep || [...own.values()].some(o => o.group === true),
    fold: project => own.get(project)?.fold ?? settings.fold,
    name: async id => names.get(id) ?? null,
    colour: async project => projectMarkOf(project, await marks.get(project.id)).colour,
    icon: async project => projectMarkIconPath(projectMarkOf(project, await marks.get(project.id))),
    memory,
    own: id => register.get(id) ?? null,
    ownTabs: () => [...register.keys()],
    tell: (id, project) => {
      const known = register.get(id);
      if (known) known.projectTabGroup = project;
    },
    sleep: async ms => void pauses.push(ms),
    warn: (...args: unknown[]) => void warned.push(args),
  });
  /** A page of ours at `hash` in a new tab of the window. */
  const page = (windowId: number, hash: string, options: { active?: boolean; pinned?: boolean } = {}) => {
    const id = fake.open(windowId, options);
    register.set(id, { hash, projectTabGroup: null });
    return id;
  };
  const record = async (groupId: number) => (await memory.read()).groups[String(groupId)];
  return { fake, memory, kept, names, marks, register, settings, own, warned, pauses, keeper, page, record };
};

const colourOf = (id: string, name: string) => projectMarkOf({ id, name }).colour;

describe('a project’s tab group', () => {
  it('a page of a project goes into its project’s group, made in its window, named after the project and coloured by its mark', async () => {
    const { fake, keeper, page, register, record } = setup();
    const tab = page(W1, `#/projects/${P}/src/app.ts`);
    await keeper.ownTab(tab);
    const { groupId } = fake.tab(tab)!;
    expect(fake.groups()).toEqual([
      { id: groupId, windowId: W1, title: 'repo', colour: colourOf(P, 'repo'), collapsed: false },
    ]);
    expect(colourOf(P, 'repo')).toBe('blue');
    expect(await record(groupId)).toEqual({ project: P, how: 'made', title: 'repo', colour: 'blue' });
    expect(register.get(tab)!.projectTabGroup).toBe(P);
  });

  it('two pages of a project told at once make one group', async () => {
    const { fake, keeper, page } = setup();
    const a = page(W1, `#/projects/${P}`);
    const b = page(W1, `#/projects/${P}/README.md`);
    await Promise.all([keeper.ownTab(a), keeper.ownTab(b)]);
    expect(fake.groups()).toHaveLength(1);
    expect(fake.tab(a)!.groupId).toBe(fake.tab(b)!.groupId);
  });

  it('a tab that was given its group for the project is never put back: taken out, it stays out — after a restart too', async () => {
    const first = setup();
    const tab = first.page(W1, `#/projects/${P}`);
    const other = first.page(W1, `#/projects/${P}`);
    await first.keeper.ownTab(tab);
    await first.keeper.ownTab(other);
    first.fake.hand.ungroup(tab);
    // The page attached again (the worker slept), and another file opened in it: nothing.
    first.register.get(tab)!.hash = `#/projects/${P}/other.txt`;
    await first.keeper.ownTab(tab);
    expect(first.fake.tab(tab)!.groupId).toBe(-1);
    // A restart: new ids, an empty memory; the tabs keep their records (their sessionStorage).
    const ids = first.fake.restart();
    const after = setup({ fake: first.fake });
    for (const [old, known] of first.register) after.register.set(ids.tabs.get(old)!, { ...known });
    await after.keeper.everything();
    expect(first.fake.tab(ids.tabs.get(tab)!)!.groupId).toBe(-1);
    expect(first.fake.tab(ids.tabs.get(other)!)!.groupId).not.toBe(-1);
    expect(first.fake.groups()).toHaveLength(1);
  });

  it('a tab whose project changes moves to the new project’s group; the old group keeps the rest', async () => {
    const { fake, keeper, page, register, record } = setup();
    const tab = page(W1, `#/projects/${P}`);
    await keeper.ownTab(tab);
    const old = fake.tab(tab)!.groupId;
    const link = fake.open(W1);
    expect(await keeper.place(link, P, tab)).toBe('grouped');
    register.get(tab)!.hash = `#/projects/${Q}`;
    await keeper.ownTab(tab);
    const moved = fake.tab(tab)!.groupId;
    expect(moved).not.toBe(old);
    expect(fake.group(moved)).toMatchObject({ title: HOSTILE, colour: 'red' });
    expect(await record(moved)).toMatchObject({ project: Q, how: 'made' });
    expect(fake.tab(link)!.groupId).toBe(old);
    expect(register.get(tab)!.projectTabGroup).toBe(Q);
  });

  it('a fresh page inside a group nobody owns stays there and the group is not taken — unless it bears exactly the project’s name and colour', async () => {
    const { fake, keeper, page, record } = setup();
    const foreign = fake.open(W1);
    const mine = fake.hand.group(foreign, { windowId: W1 });
    fake.hand.rename(mine, 'Mine');
    const tab = page(W1, `#/projects/${P}`);
    fake.hand.group(tab, { groupId: mine });
    await keeper.ownTab(tab);
    expect(fake.tab(tab)!.groupId).toBe(mine);
    expect(await record(mine)).toBeUndefined();
    expect(fake.group(mine)!.title).toBe('Mine');
    // A group of exactly the project's name and colour (a saved group opened again): taken.
    const saved = fake.hand.group(fake.open(W2), { windowId: W2 });
    fake.hand.rename(saved, 'repo');
    fake.hand.recolour(saved, 'blue');
    const again = page(W2, `#/projects/${P}`);
    fake.hand.group(again, { groupId: saved });
    await keeper.ownTab(again);
    expect(fake.tab(again)!.groupId).toBe(saved);
    expect(await record(saved)).toEqual({ project: P, how: 'guess', title: 'repo', colour: 'blue' });
  });

  it('after a restart a tab that was given its group takes the group it stands in: a title equal to the project’s name is ours, any other is the person’s; the same for the colour', async () => {
    const first = setup();
    const repo = first.page(W1, `#/projects/${P}`);
    const hostile = first.page(W1, `#/projects/${Q}`);
    await first.keeper.ownTab(repo);
    await first.keeper.ownTab(hostile);
    first.fake.hand.rename(first.fake.tab(hostile)!.groupId, 'Mine');
    const groupsBefore = first.fake.groups().length;
    const ids = first.fake.restart();
    const after = setup({ fake: first.fake });
    for (const [old, known] of first.register) after.register.set(ids.tabs.get(old)!, { ...known });
    await after.keeper.everything();
    expect(first.fake.groups()).toHaveLength(groupsBefore);
    const repoGroup = first.fake.tab(ids.tabs.get(repo)!)!.groupId;
    const hostileGroup = first.fake.tab(ids.tabs.get(hostile)!)!.groupId;
    expect(await after.record(repoGroup)).toEqual({ project: P, how: 'anchor', title: 'repo', colour: 'blue' });
    expect(await after.record(hostileGroup)).toEqual({ project: Q, how: 'anchor', title: null, colour: 'red' });
    // The person's title stays; the colour, still the mark's, follows the mark.
    await after.marks.set(Q, { colour: 'cyan' });
    await after.keeper.follow(Q);
    expect(first.fake.group(hostileGroup)).toMatchObject({ title: 'Mine', colour: 'cyan' });
  });

  it('a mark change recolours the project’s groups in every window, never a colour the person gave; a rename renames, never a title the person gave', async () => {
    const { fake, keeper, page, marks, names } = setup();
    const one = page(W1, `#/projects/${P}`);
    const two = page(W2, `#/projects/${P}`);
    await keeper.ownTab(one);
    await keeper.ownTab(two);
    const [g1, g2] = [fake.tab(one)!.groupId, fake.tab(two)!.groupId];
    expect(g1).not.toBe(g2);
    await marks.set(P, { colour: 'green' });
    await keeper.follow(P);
    expect([fake.group(g1)!.colour, fake.group(g2)!.colour]).toEqual(['green', 'green']);
    fake.hand.recolour(g2, 'pink');
    await marks.set(P, { colour: 'orange' });
    await keeper.follow(P);
    expect([fake.group(g1)!.colour, fake.group(g2)!.colour]).toEqual(['orange', 'pink']);
    names.set(P, 'repo-two');
    await keeper.follow(P);
    expect([fake.group(g1)!.title, fake.group(g2)!.title]).toEqual(['repo-two', 'repo-two']);
    fake.hand.rename(g1, 'Mine');
    names.set(P, 'repo-three');
    await keeper.follow(P);
    expect([fake.group(g1)!.title, fake.group(g2)!.title]).toEqual(['Mine', 'repo-three']);
  });

  it('the keeper writes only what it wrote before: a title or colour changed by hand becomes the person’s for the session', async () => {
    const { fake, keeper, page, record, marks, names } = setup();
    const tab = page(W1, `#/projects/${P}`);
    await keeper.ownTab(tab);
    const group = fake.tab(tab)!.groupId;
    fake.hand.rename(group, 'Mine');
    fake.hand.recolour(group, 'pink');
    await keeper.follow(P);
    expect(await record(group)).toEqual({ project: P, how: 'made', title: null, colour: null });
    fake.calls.length = 0;
    names.set(P, 'renamed');
    await marks.set(P, { colour: 'green' });
    await keeper.follow(P);
    expect(fake.calls).not.toContain('tabGroups.update');
    expect(fake.group(group)).toMatchObject({ title: 'Mine', colour: 'pink' });
    // Given back exactly the project's: ours again, and it follows the project from then on.
    fake.hand.rename(group, 'renamed');
    await keeper.follow(P);
    names.set(P, 'renamed-again');
    await keeper.follow(P);
    expect(fake.group(group)!.title).toBe('renamed-again');
  });

  it('a closed group is forgotten when it is next asked for; a group moved to another window keeps its id and its project', async () => {
    const { fake, keeper, page, record } = setup();
    const tab = page(W1, `#/projects/${P}`);
    await keeper.ownTab(tab);
    const group = fake.tab(tab)!.groupId;
    fake.hand.close(tab);
    expect(await record(group)).toBeDefined();
    await keeper.follow(P);
    expect(await record(group)).toBeUndefined();
    // A group moved to window 2: the same group, and a new page of the project there joins it.
    const again = page(W1, `#/projects/${P}`);
    await keeper.ownTab(again);
    const moving = fake.tab(again)!.groupId;
    fake.hand.moveGroup(moving, W2);
    const there = page(W2, `#/projects/${P}`);
    await keeper.ownTab(there);
    expect(fake.tab(there)!.groupId).toBe(moving);
    expect(fake.groups()).toHaveLength(1);
    expect(await record(moving)).toMatchObject({ project: P });
  });

  it('a pinned page is never grouped', async () => {
    const { fake, keeper, page, register } = setup();
    const tab = page(W1, `#/projects/${P}`, { pinned: true });
    await keeper.ownTab(tab);
    expect(fake.calls).not.toContain('tabs.group');
    expect(fake.tab(tab)).toMatchObject({ groupId: -1, pinned: true });
    expect(register.get(tab)!.projectTabGroup).toBeNull();
  });

  it('a link’s tab goes into the group of the page that opened it, else the project’s group of its window, else a new one', async () => {
    const { fake, keeper, page } = setup();
    const tab = page(W1, `#/projects/${P}`);
    await keeper.ownTab(tab);
    const group = fake.tab(tab)!.groupId;
    const first = fake.open(W1);
    expect(await keeper.place(first, P, tab)).toBe('grouped');
    expect(fake.tab(first)!.groupId).toBe(group);
    // The page taken out of its group (or pinned): the project's group of the window.
    fake.hand.pin(tab);
    const second = fake.open(W1);
    expect(await keeper.place(second, P, tab)).toBe('grouped');
    expect(fake.tab(second)!.groupId).toBe(group);
    // Another window, no page: a new group of the project there.
    const third = fake.open(W2);
    expect(await keeper.place(third, P, null)).toBe('grouped');
    expect(fake.tab(third)!.groupId).not.toBe(group);
    expect(fake.group(fake.tab(third)!.groupId)).toMatchObject({ windowId: W2, title: 'repo', colour: 'blue' });
    // The link's tabs stand in the group in the order they were placed.
    const fourth = fake.open(W1);
    await keeper.place(fourth, P, tab);
    const strip = fake.groupsInStrip(W1);
    expect(strip).toEqual([group]);
    const order = [first, second, fourth].map(id => fake.tab(id)!.index);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('«Add this tab» groups a tab by its id into the project’s group of its window, making one if it is gone; «Remove» takes it out', async () => {
    const { fake, keeper, page } = setup();
    const tab = page(W1, `#/projects/${P}`);
    await keeper.ownTab(tab);
    const group = fake.tab(tab)!.groupId;
    const foreign = fake.open(W1, { pinned: true });
    expect(await keeper.add(foreign, P)).toBe('grouped');
    expect(fake.tab(foreign)).toMatchObject({ groupId: group, pinned: false });
    expect(await keeper.remove(foreign)).toBe('ungrouped');
    expect(fake.tab(foreign)!.groupId).toBe(-1);
    // The group closed meanwhile: a new one is made.
    fake.hand.close(tab);
    expect(await keeper.add(foreign, P)).toBe('grouped');
    expect(fake.tab(foreign)!.groupId).not.toBe(group);
    expect(fake.group(fake.tab(foreign)!.groupId)).toMatchObject({ title: 'repo' });
    expect(await keeper.add(999, P)).toBe('gone');
    expect(await keeper.remove(999)).toBe('gone');
  });

  it('the menu names the projects whose groups are in the tab’s window, in the strip’s order, and the project of the tab’s own group apart; a project’s own page and an off setting get no items', async () => {
    const { fake, keeper, page, settings } = setup();
    const hostile = page(W1, `#/projects/${Q}`);
    const repo = page(W1, `#/projects/${P}`);
    await keeper.ownTab(hostile);
    await keeper.ownTab(repo);
    const foreign = fake.open(W1);
    const icon = (id: string, name: string) => projectMarkIconPath(projectMarkOf({ id, name }));
    expect(await keeper.menu(foreign)).toEqual({
      v: 1,
      on: true,
      ownProject: false,
      current: null,
      projects: [
        { id: Q, name: HOSTILE, icon: icon(Q, HOSTILE) },
        { id: P, name: 'repo', icon: icon(P, 'repo') },
      ],
    });
    await keeper.add(foreign, P);
    expect(await keeper.menu(foreign)).toMatchObject({
      current: { id: P, name: 'repo', icon: icon(P, 'repo') },
      projects: [{ id: Q }],
    });
    // A tab of another window: no project's group there.
    expect(await keeper.menu(fake.open(W2))).toMatchObject({ on: true, current: null, projects: [] });
    expect(await keeper.menu(repo)).toEqual({ v: 1, on: true, ownProject: true, current: null, projects: [] });
    settings.keep = false;
    expect(await keeper.menu(foreign)).toEqual({ v: 1, on: false });
  });

  it('a project coming forward opens its group and, with folding on, folds the other projects’ groups of the window — never its own, never the active tab’s, never a group the person made', async () => {
    const { fake, keeper, page, settings } = setup();
    settings.fold = true;
    const repo = page(W1, `#/projects/${P}`);
    const hostile = page(W1, `#/projects/${Q}`);
    await keeper.ownTab(repo);
    await keeper.ownTab(hostile);
    const person = fake.hand.group(fake.open(W1), { windowId: W1 });
    fake.hand.rename(person, 'Person');
    const [g, h] = [fake.tab(repo)!.groupId, fake.tab(hostile)!.groupId];
    fake.hand.collapse(g, true);
    fake.hand.activate(repo);
    await keeper.forward(repo, W1);
    expect([fake.group(g)!.collapsed, fake.group(h)!.collapsed, fake.group(person)!.collapsed]).toEqual([
      false,
      true,
      false,
    ]);
    fake.hand.activate(hostile);
    await keeper.forward(hostile, W1);
    expect([fake.group(g)!.collapsed, fake.group(h)!.collapsed]).toEqual([true, false]);
    // A page of repo the person put into the group of the other project: that group is not folded (repo's own stays
    // as it was: only the active tab's group is opened).
    const moved = page(W1, `#/projects/${P}`);
    await keeper.ownTab(moved);
    fake.hand.group(moved, { groupId: h });
    fake.hand.activate(moved);
    await keeper.forward(moved, W1);
    expect([fake.group(g)!.collapsed, fake.group(h)!.collapsed, fake.group(person)!.collapsed]).toEqual([
      true,
      false,
      false,
    ]);
  });

  it('folding happens when the window’s project changes, not on every tab of the same project', async () => {
    const { fake, keeper, page, settings } = setup();
    settings.fold = true;
    const repo = page(W1, `#/projects/${P}`);
    const repoToo = page(W1, `#/projects/${P}/README.md`);
    const hostile = page(W1, `#/projects/${Q}`);
    for (const tab of [repo, repoToo, hostile]) await keeper.ownTab(tab);
    const h = fake.tab(hostile)!.groupId;
    await keeper.forward(repo, W1);
    expect(fake.group(h)!.collapsed).toBe(true);
    fake.hand.collapse(h, false);
    await keeper.forward(repoToo, W1);
    expect(fake.group(h)!.collapsed).toBe(false);
    // A tab of no project changes nothing either.
    await keeper.forward(fake.open(W1), W1);
    await keeper.forward(repo, W1);
    expect(fake.group(h)!.collapsed).toBe(false);
    await keeper.forward(hostile, W1);
    expect(fake.group(fake.tab(repo)!.groupId)!.collapsed).toBe(true);
  });

  it('while Chrome refuses edits the change is tried again, eight times at most, with the pauses of PROJECT_TAB_GROUP_TRY_MS, then given up with a fixed phrase', async () => {
    const { fake, keeper, page, pauses, warned } = setup();
    fake.refuseEdits(3);
    const tab = page(W1, `#/projects/${P}`);
    await keeper.ownTab(tab);
    expect(fake.tab(tab)!.groupId).not.toBe(-1);
    expect(pauses).toEqual([2, 3, 4].map(n => n * PROJECT_TAB_GROUP_TRY_MS));
    pauses.length = 0;
    fake.refuseEdits(8);
    const other = page(W2, `#/projects/${P}`);
    await keeper.ownTab(other);
    expect(fake.tab(other)!.groupId).toBe(-1);
    expect(fake.calls.filter(c => c === 'tabs.group')).toHaveLength(1 + 3 + 8);
    expect(pauses).toEqual([2, 3, 4, 5, 6, 7, 8].map(n => n * PROJECT_TAB_GROUP_TRY_MS));
    expect(warned).toEqual([['group a project tab']]);
    // Another refusal is not tried again.
    pauses.length = 0;
    fake.calls.length = 0;
    fake.refuseEdits(1, 'Something else went wrong.');
    expect(await keeper.add(other, P)).toBe('failed');
    expect(fake.calls.filter(c => c === 'tabs.group')).toHaveLength(1);
    expect(pauses).toEqual([]);
  });

  it('with the setting off, without the permission or without chrome.tabGroups nothing is called — not even tabs.group', async () => {
    for (const lose of ['keep', 'granted', 'supported'] as const) {
      const { fake, keeper, page, settings } = setup();
      const tab = page(W1, `#/projects/${P}`);
      if (lose === 'keep') settings.keep = false;
      else fake.state[lose] = false;
      const foreign = fake.open(W1);
      await keeper.ownTab(tab);
      await keeper.everything();
      expect(await keeper.place(foreign, P, tab)).toBe('off');
      expect(await keeper.add(foreign, P)).toBe('off');
      expect(await keeper.remove(foreign)).toBe('off');
      expect(await keeper.menu(foreign)).toEqual({ v: 1, on: false });
      await keeper.forward(tab, W1);
      await keeper.follow(P);
      expect(fake.calls).toEqual([]);
    }
  });

  it('the permission taken back: the groups stay as they are and nothing more is called; given again, the open pages are placed', async () => {
    const { fake, keeper, page } = setup();
    const tab = page(W1, `#/projects/${P}`);
    await keeper.ownTab(tab);
    const before = fake.groups();
    fake.state.granted = false;
    fake.calls.length = 0;
    const later = page(W1, `#/projects/${P}/README.md`);
    await keeper.ownTab(later);
    await keeper.follow(P);
    expect(fake.calls).toEqual([]);
    expect(fake.groups()).toEqual(before);
    expect(fake.tab(later)!.groupId).toBe(-1);
    fake.state.granted = true;
    await keeper.everything();
    expect(fake.tab(later)!.groupId).toBe(fake.tab(tab)!.groupId);
  });

  it('a project with no known name is not grouped until its name is known', async () => {
    const { fake, keeper, page, names } = setup();
    names.delete(P);
    const tab = page(W1, `#/projects/${P}`);
    await keeper.ownTab(tab);
    expect(fake.calls).not.toContain('tabs.group');
    expect(fake.tab(tab)!.groupId).toBe(-1);
    names.set(P, 'repo');
    await keeper.everything(P);
    expect(fake.group(fake.tab(tab)!.groupId)).toMatchObject({ title: 'repo' });
  });

  it('the log hears only the keeper’s fixed phrases: no title, no name, no tab id, no error', async () => {
    const failing: ProjectTabGroupMemory = {
      read: () => Promise.reject(new Error(`read ${HOSTILE}`)),
      write: () => Promise.reject(new Error(`write ${HOSTILE}`)),
      watch: () => () => undefined,
    };
    const { fake, keeper, page, warned } = setup({ memory: failing });
    const tab = page(W1, `#/projects/${Q}`);
    await keeper.ownTab(tab);
    fake.refuseEdits(8);
    await keeper.ownTab(page(W2, `#/projects/${P}`));
    expect(warned.length).toBeGreaterThan(0);
    for (const args of warned) {
      expect(args).toHaveLength(1);
      expect(PROJECT_TAB_GROUP_PHRASES).toContain(args[0]);
    }
    expect(new Set(warned.map(([what]) => what))).toEqual(
      new Set(['read project tab groups', 'keep project tab groups', 'group a project tab']),
    );
  });

  it('the memory keeps group ids, project ids and what the keeper wrote — never a tab id, an address or another group’s title', async () => {
    const { fake, keeper, page, kept: memory } = setup();
    const person = fake.hand.group(fake.open(W1), { windowId: W1 });
    fake.hand.rename(person, 'Person');
    const tabs = [page(W1, `#/projects/${P}/secret/path.txt`), page(W1, `#/projects/${Q}`)];
    for (const tab of tabs) await keeper.ownTab(tab);
    fake.hand.rename(fake.tab(tabs[1]!)!.groupId, 'Mine');
    await keeper.follow(Q);
    await keeper.add(fake.open(W1), P);
    await keeper.forward(tabs[0]!, W1);
    const kept = JSON.stringify(memory.kept);
    expect(kept).not.toMatch(/secret|#\/projects|Person|Mine/);
    const state = projectTabGroupMemoryOf(memory.kept);
    const groupIds = fake.groups().map(g => String(g.id));
    expect(Object.keys(state.groups).every(id => groupIds.includes(id))).toBe(true);
    for (const value of Object.values(state.groups)) {
      expect(Object.keys(value).sort()).toEqual(['colour', 'how', 'project', 'title']);
      expect([null, 'repo', HOSTILE]).toContain(value.title);
    }
    expect(state.forward).toEqual({ [W1]: P });
  });

  it('adopt takes a group nobody owns as the project’s, adopted, following the project’s name and colour', async () => {
    const { fake, keeper, names, marks, page, record } = setup();
    const N = 'e_k3m9qa2x7d';
    const research = fake.hand.group(fake.open(W1), { windowId: W1 });
    fake.hand.group(fake.open(W1), { groupId: research });
    fake.hand.rename(research, 'Research');
    fake.hand.recolour(research, 'green');
    // The page «New project» named the project as the group and chose its colour.
    names.set(N, 'Research');
    await marks.set(N, { colour: 'green' });
    expect(await keeper.adopt(research, N, false)).toBe('adopted');
    expect(await record(research)).toEqual({ project: N, how: 'adopted', title: 'Research', colour: 'green' });
    expect(fake.group(research)).toMatchObject({ title: 'Research', colour: 'green' });
    // The project's page of this window goes into it, never into a group of its own.
    const own = page(W1, `#/projects/${N}`);
    await keeper.ownTab(own);
    expect(fake.tab(own)!.groupId).toBe(research);
    expect(fake.groups()).toHaveLength(1);
    // Renamed and recoloured with the project: the group follows.
    names.set(N, 'Research 2');
    await marks.set(N, { colour: 'purple' });
    await keeper.follow(N);
    expect(fake.group(research)).toMatchObject({ title: 'Research 2', colour: 'purple' });
    // Named otherwise on the page: the group takes the project's name and colour at once.
    const M = 'e_m3m9qa2x7d';
    const other = fake.hand.group(fake.open(W2), { windowId: W2 });
    fake.hand.rename(other, 'Reading');
    fake.hand.recolour(other, 'yellow');
    names.set(M, 'Books');
    expect(await keeper.adopt(other, M, false)).toBe('adopted');
    expect(fake.group(other)).toMatchObject({ title: 'Books', colour: colourOf(M, 'Books') });
    expect(await record(other)).toMatchObject({ project: M, how: 'adopted', title: 'Books' });
  });

  it('adopt answers gone, taken and off; with take a group of another project becomes this one’s', async () => {
    const { fake, keeper, names, page, record, settings } = setup();
    const N = 'e_k3m9qa2x7d';
    names.set(N, 'Research');
    // A group that is not there (closed, or an id of another session): gone.
    expect(await keeper.adopt(4242, N, false)).toBe('gone');
    // repo's group, with repo's own page in it: taken — unless taking it is asked for.
    const repoPage = page(W1, `#/projects/${P}`);
    await keeper.ownTab(repoPage);
    const repoGroup = fake.tab(repoPage)!.groupId;
    const site = fake.open(W1);
    expect(await keeper.place(site, P, repoPage)).toBe('grouped');
    expect(await keeper.adopt(repoGroup, N, false)).toBe('taken');
    expect(await record(repoGroup)).toMatchObject({ project: P });
    expect(await keeper.adopt(repoGroup, N, true)).toBe('adopted');
    expect(await record(repoGroup)).toEqual({
      project: N,
      how: 'adopted',
      title: 'Research',
      colour: colourOf(N, 'Research'),
    });
    expect(fake.tab(site)!.groupId).toBe(repoGroup);
    // repo's own page left for a new group of repo in the window.
    const moved = fake.tab(repoPage)!.groupId;
    expect(moved).not.toBe(repoGroup);
    expect(moved).not.toBe(-1);
    expect(await record(moved)).toMatchObject({ project: P, how: 'made' });
    expect(fake.group(moved)).toMatchObject({ title: 'repo' });
    // A project whose name is not known yet, groups off: off, and nothing is written.
    const free = fake.hand.group(fake.open(W2), { windowId: W2 });
    expect(await keeper.adopt(free, 'e_unknown001', false)).toBe('off');
    settings.keep = false;
    expect(await keeper.adopt(free, N, false)).toBe('off');
    expect(await record(free)).toBeUndefined();
  });

  it('the group’s title shows control characters as symbols, tab and newline too', () => {
    expect(projectTabGroupTitle('a\tb\nc\u0007d\u007fe\u0085f')).toBe('a␉b␊c␇d␡e�f');
    expect(projectTabGroupTitle(HOSTILE)).toBe(HOSTILE);
    expect(projectTabGroupTitle('x'.repeat(200))).toHaveLength(200);
  });
});

describe('two projects merged (project-parts §4.12)', () => {
  // project-parts §12.1, 29
  it('merge moves the tabs of the other project’s group into this project’s group in the same window', async () => {
    const { fake, keeper, page, record } = setup();
    const mine = page(W1, `#/projects/${P}`);
    const theirs = page(W1, `#/projects/${Q}`);
    await keeper.ownTab(mine);
    await keeper.ownTab(theirs);
    const into = fake.tab(mine)!.groupId;
    const from = fake.tab(theirs)!.groupId;
    const link = fake.open(W1);
    fake.hand.group(link, { groupId: from });
    expect(await keeper.merge(Q, P)).toBe('merged');
    expect(fake.tab(theirs)!.groupId).toBe(into);
    expect(fake.tab(link)!.groupId).toBe(into);
    // Emptied, the other group closes; its record is forgotten.
    expect(fake.group(from)).toBeNull();
    expect(await record(from)).toBeUndefined();
    expect(await record(into)).toMatchObject({ project: P });
  });

  // project-parts §12.1, 30
  it('with no group of this project in the window the other’s group becomes this one’s, its title and colour following when ours', async () => {
    const { fake, keeper, page, record } = setup();
    const theirs = page(W2, `#/projects/${Q}`);
    await keeper.ownTab(theirs);
    const group = fake.tab(theirs)!.groupId;
    expect(fake.group(group)!.title).toBe(HOSTILE);
    expect(await keeper.merge(Q, P)).toBe('merged');
    expect(fake.tab(theirs)!.groupId).toBe(group);
    expect(await record(group)).toMatchObject({ project: P, title: 'repo', colour: colourOf(P, 'repo') });
    expect(fake.group(group)).toMatchObject({ title: 'repo', colour: colourOf(P, 'repo') });
    // A title the person gave stays theirs.
    const other = page(W1, `#/projects/${Q}`);
    await keeper.ownTab(other);
    const named = fake.tab(other)!.groupId;
    fake.hand.rename(named, 'my work');
    await keeper.merge(Q, P);
    expect(fake.group(named)!.title).toBe('my work');
    expect(await record(named)).toMatchObject({ project: P, title: null });
  });

  // project-parts §12.1, 31 (the keeper's part; the worker's is background/projectTabGroup.test.ts)
  it('merge with groups off answers off and does nothing', async () => {
    const { fake, keeper, page, settings } = setup();
    const theirs = page(W1, `#/projects/${Q}`);
    await keeper.ownTab(theirs);
    const group = fake.tab(theirs)!.groupId;
    settings.keep = false;
    expect(await keeper.merge(Q, P)).toBe('off');
    fake.state.granted = false;
    settings.keep = true;
    expect(await keeper.merge(Q, P)).toBe('off');
    fake.state.granted = true;
    expect(fake.group(group)!.title).toBe(HOSTILE);
  });
});

describe('a project’s own «Tab group» and «Fold the others» (project-settings §4.5)', () => {
  // project-settings §12.2, 25
  it('a project grouped when it wants groups and tabGroups is held — the section off and the project on', async () => {
    const { fake, keeper, page, settings, own } = setup();
    settings.keep = false;
    own.set(Q, { group: true });
    const repo = page(W1, `#/projects/${P}`);
    const hostile = page(W1, `#/projects/${Q}`);
    await keeper.ownTab(repo);
    await keeper.ownTab(hostile);
    expect(fake.tab(repo)!.groupId).toBe(-1);
    expect(fake.tab(hostile)!.groupId).not.toBe(-1);
    const link = fake.open(W1);
    expect(await keeper.place(link, Q, hostile)).toBe('grouped');
    expect(await keeper.place(fake.open(W1), P, repo)).toBe('off');
    // Without the permission none is grouped, whatever the project says.
    fake.state.granted = false;
    expect(await keeper.add(fake.open(W1), Q)).toBe('off');
  });

  // project-settings §12.2, 26
  it('a project off is not grouped with the section on, and its group already made is left as it is', async () => {
    const { fake, keeper, page, own } = setup();
    const repo = page(W1, `#/projects/${P}`);
    await keeper.ownTab(repo);
    const group = fake.tab(repo)!.groupId;
    expect(group).not.toBe(-1);
    own.set(P, { group: false });
    const second = page(W1, `#/projects/${P}/README.md`);
    await keeper.ownTab(second);
    expect(fake.tab(second)!.groupId).toBe(-1);
    expect(await keeper.add(fake.open(W1), P)).toBe('off');
    // Its group stays as it stands: never taken apart.
    expect(fake.tab(repo)!.groupId).toBe(group);
    expect(fake.group(group)).toMatchObject({ title: 'repo' });
  });

  // project-settings §12.2, 27
  it('fold follows the project that comes forward', async () => {
    const { fake, keeper, page, settings, own } = setup();
    settings.fold = false;
    own.set(P, { fold: true });
    const repo = page(W1, `#/projects/${P}`);
    const hostile = page(W1, `#/projects/${Q}`);
    await keeper.ownTab(repo);
    await keeper.ownTab(hostile);
    const [g, h] = [fake.tab(repo)!.groupId, fake.tab(hostile)!.groupId];
    await keeper.forward(repo, W1);
    expect(fake.group(h)!.collapsed).toBe(true);
    fake.hand.collapse(h, false);
    // The other project comes forward: it says nothing of its own, the section does not fold.
    await keeper.forward(hostile, W1);
    expect(fake.group(g)!.collapsed).toBe(false);
  });

  // project-settings §12.2, 28
  it('the menu is on when any project wants groups, and offers only the projects that want them', async () => {
    const { fake, keeper, page, settings, own } = setup();
    const repo = page(W1, `#/projects/${P}`);
    const hostile = page(W1, `#/projects/${Q}`);
    await keeper.ownTab(repo);
    await keeper.ownTab(hostile);
    own.set(P, { group: false });
    const foreign = fake.open(W1);
    expect(await keeper.menu(foreign)).toMatchObject({ on: true, projects: [{ id: Q, name: HOSTILE }] });
    settings.keep = false;
    own.set(Q, { group: true });
    expect(await keeper.menu(foreign)).toMatchObject({ on: true, projects: [{ id: Q }] });
    own.set(Q, { group: false });
    expect(await keeper.menu(foreign)).toEqual({ v: 1, on: false });
  });
});
