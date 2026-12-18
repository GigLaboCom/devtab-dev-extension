/**
 * The keeper of the projects' tab groups (project-tab-group §4): the rules the service worker follows, in one queue.
 *
 * - A project's own page (our main page at `#/projects/<id>…`) goes into its project's group of its window — found
 *   (by the worker's memory, else by its title and colour exactly the project's) or made, then named after the project
 *   and coloured by its mark. Once: the tab remembers it was given its group for the project (its sessionStorage, told
 *   by `tell`), so a tab the person took out stays out — after a restart of the browser too — and a tab restored inside
 *   a group nobody owns makes that group the project's (§4.3).
 * - A link's new tab (task 2's opener) goes into the group of the page that opened it, else the project's group of its
 *   window (§4.6); the toolbar menu puts any tab into a project's group by its id, or takes it out (§4.7).
 * - A project coming forward opens its group and, with folding on, folds the other projects' groups of its window —
 *   when the window's project changes, never its own, never the active tab's, never a group the person made (§4.8).
 * - Two projects merged on the main page (project-parts §4.12): the groups of the one that went become the other's —
 *   their tabs into its group of the same window, or the group itself its group, the title and colour following where
 *   they are ours. Not undone with the merge's «Undo».
 * - The hand of the person is noticed when the keeper is about to act, against the live state, never from events: a
 *   title or a colour that is not what the keeper wrote last becomes the person's (null in the memory) and is never
 *   written again; a closed group is forgotten when next asked for (§4.9).
 * - A group of the person's becomes a new project's when the page «New project» asks (`adopt`, project-from-open-tabs
 *   §4.4): its title and colour now are taken as the keeper's, so they follow the project from then on — renamed at
 *   once when the person named the project otherwise. A group of another project is taken only when asked to (`take`);
 *   that project's own pages standing in it go into a new group of their project in the window.
 *
 * Every change waits its turn in one queue (`serial`): two pages of a project told at once make one group. A work that
 * fails does not stop the queue: the log hears one of the keeper's fixed phrases — never a name, a title, a tab's id or
 * an error. While Chrome refuses edits because the person drags a tab, the call is tried again (§4.14). Nothing is
 * called — not even `tabs.group` — unless `tabGroups` is held and chrome.tabGroups here (`held`), and nothing is done
 * about a project that does not want groups (`wants`: its setting «Tab group», over the section's «Keep each project’s
 * tabs in a tab group», project-settings §4.5): a group it has already stays as it is, never taken apart. Folding
 * follows the project that comes forward (`fold(project)`).
 *
 * No DOM, no React, nothing of `chrome` but through its dependencies: the service worker runs it, the tests give a
 * fake browser (./testBrowser.ts).
 */
import { PROJECT_TAB_GROUP_NONE } from './browser';
import { emptyProjectTabGroupState, keptProjectTabGroupState, projectTabGroupOwner } from './memory';
import { projectTabGroupTitle } from './wire';
import { PROJECT_MARK_COLOURS, projectOfHash } from '../projectMark';
import type { ProjectMarkColour } from '../projectMark';
import type { ProjectTabGroupBrowser, ProjectTabGroupLive, ProjectTabGroupPatch, ProjectTabGroupTab } from './browser';
import type { ProjectTabGroupHow, ProjectTabGroupMemory, ProjectTabGroupRecord, ProjectTabGroupState } from './memory';
import type {
  ProjectTabGroupAdoptDid,
  ProjectTabGroupDid,
  ProjectTabGroupMenuAnswer,
  ProjectTabGroupMenuEntry,
} from './wire';

export type { ProjectTabGroupDid } from './wire';
export { projectTabGroupTitle } from './wire';

/** The only words the keeper, and Settings asking for the permission, say to the log (§11.5). */
export const PROJECT_TAB_GROUP_PHRASES = [
  'group a project tab',
  'name a project tab group',
  'fold project tab groups',
  'read project tab groups',
  'keep project tab groups',
  'ask for tabGroups',
] as const;

export type ProjectTabGroupPhrase = (typeof PROJECT_TAB_GROUP_PHRASES)[number];

/** Tries of a change Chrome refuses while the person drags a tab (§4.14). */
export const PROJECT_TAB_GROUP_TRIES = 8;
/** The pause before the n-th try is n times this. */
export const PROJECT_TAB_GROUP_TRY_MS = 150;

export interface ProjectTabGroupKeeperDeps {
  browser: ProjectTabGroupBrowser;
  /** `tabGroups` held and chrome.tabGroups here. Read at each step. */
  held(): boolean;
  /** Whether the project wants its tabs in a group (project-settings: its own word over the section's). Read at each step. */
  wants(project: string): boolean;
  /** Whether any project, or the section, wants groups: the toolbar menu offers them. Read at each step. */
  anyWants(): boolean;
  /** Whether the other projects' groups fold when this project comes forward (its own word over the section's). */
  fold(project: string): boolean;
  /** The project's name for its group's title (projects.recent), or null. */
  name(project: string): Promise<string | null>;
  /** The colour of the project's mark (task 1: projectMarkOf with ProjectMarks.get). */
  colour(project: { id: string; name: string }): Promise<ProjectMarkColour>;
  /** The icon of the project's mark, for the toolbar menu (task 1: projectMarkIconPath). */
  icon(project: { id: string; name: string }): Promise<string>;
  memory: ProjectTabGroupMemory;
  /** A tab of ours as the register knows it now, or null. */
  own(tabId: number): { hash: string; projectTabGroup: string | null } | null;
  ownTabs(): readonly number[];
  /** Tells the tab it was given its group for this project (it keeps that in its sessionStorage). */
  tell(tabId: number, project: string): void;
  sleep(ms: number): Promise<void>;
  /** A fixed phrase of the keeper's own list — never a name, a title or an error's message (§11.5). */
  warn(what: ProjectTabGroupPhrase): void;
}

export interface ProjectTabGroupKeeper {
  /** §4.3 for one tab of ours. */
  ownTab(tabId: number): Promise<void>;
  /** §4.3 for every tab of ours the register knows (the setting turned on, the permission given again, a name known). */
  everything(project?: string): Promise<void>;
  /** §4.6: a link's tab just made by the opener of task 2. */
  place(tabId: number, project: string, pageTabId: number | null): Promise<ProjectTabGroupDid>;
  /** §4.7 «Add this tab to {project}» — by the tab's id alone. */
  add(tabId: number, project: string): Promise<ProjectTabGroupDid>;
  /** §4.7 «Remove from {project}». */
  remove(tabId: number): Promise<ProjectTabGroupDid>;
  /** §4.7: what the toolbar menu offers on this tab. */
  menu(tabId: number): Promise<ProjectTabGroupMenuAnswer>;
  /** §4.8: a tab became the active one of its window. */
  forward(tabId: number, windowId: number): Promise<void>;
  /** §4.5: the project's mark or name changed. */
  follow(project: string): Promise<void>;
  /**
   * project-from-open-tabs §4.4: the group becomes the project's (`adopted`), unless it is another project's and `take`
   * was not asked for.
   */
  adopt(groupId: number, project: string, take: boolean): Promise<ProjectTabGroupAdoptDid>;
  /**
   * project-parts §4.12: `from` merged into `into` — in each window, `from`'s group's tabs go into `into`'s group there
   * and its record is forgotten; with no group of `into` in the window, `from`'s group becomes `into`'s, its title and
   * colour following where they are ours.
   */
  merge(from: string, into: string): Promise<ProjectTabGroupDid>;
}

/** «Tabs cannot be edited right now (user may be dragging a tab)»: Chrome asks to try again later. */
const isDragging = (error: unknown): boolean =>
  /cannot be edited right now/i.test(error instanceof Error ? error.message : String(error));

const COLOURS: readonly string[] = PROJECT_MARK_COLOURS;
const isColour = (value: unknown): value is ProjectMarkColour => typeof value === 'string' && COLOURS.includes(value);

/** What a project's group should look like: its title and its mark's colour. */
interface Look {
  readonly title: string;
  readonly colour: ProjectMarkColour;
}

const noop = (): void => undefined;

export const createProjectTabGroupKeeper = (deps: ProjectTabGroupKeeperDeps): ProjectTabGroupKeeper => {
  const { browser } = deps;
  let queue: Promise<unknown> = Promise.resolve();
  /** The memory, read once for the worker's life and written through. */
  let known: ProjectTabGroupState | null = null;

  const say = (what: ProjectTabGroupPhrase): void => {
    try {
      deps.warn(what);
    } catch {
      // the log is not the keeper's to keep
    }
  };
  const asked = (question: () => boolean): boolean => {
    try {
      return question();
    } catch {
      return false;
    }
  };
  /** `tabGroups` held and chrome.tabGroups here. */
  const held = (): boolean => asked(() => deps.held());
  /** Groups kept for this project: held, and the project wants them. */
  const on = (project: string): boolean => held() && asked(() => deps.wants(project));
  /** Groups kept for some project: held, and the section or any project wants them. */
  const any = (): boolean => held() && asked(() => deps.anyWants());
  /** One work at a time; a failed one says its phrase and answers `fallback` — no promise of the keeper rejects. */
  const serial = <T>(phrase: ProjectTabGroupPhrase, fallback: T, work: () => Promise<T>): Promise<T> => {
    const run = queue.then(work).catch(() => {
      say(phrase);
      return fallback;
    });
    queue = run.then(noop, noop);
    return run;
  };

  const memory = async (): Promise<ProjectTabGroupState> => {
    if (known) return known;
    try {
      known = await deps.memory.read();
    } catch {
      say('read project tab groups');
      known = emptyProjectTabGroupState();
    }
    return known;
  };
  const save = async (next: ProjectTabGroupState): Promise<void> => {
    known = keptProjectTabGroupState(next);
    try {
      await deps.memory.write(known);
    } catch {
      say('keep project tab groups');
    }
  };
  const setRecord = async (groupId: number, record: ProjectTabGroupRecord | null): Promise<void> => {
    const now = await memory();
    const groups = { ...now.groups };
    if (record) groups[String(groupId)] = record;
    else if (groups[String(groupId)]) delete groups[String(groupId)];
    else return;
    await save({ ...now, groups });
  };
  const ownerOf = async (groupId: number): Promise<string | null> =>
    groupId === PROJECT_TAB_GROUP_NONE ? null : projectTabGroupOwner(await memory(), groupId);

  /** A change of tabs or groups, tried again while Chrome refuses it because the person drags a tab. */
  const edit = async <T>(call: () => Promise<T>): Promise<T> => {
    for (let n = 1; ; n++) {
      try {
        return await call();
      } catch (error) {
        if (n >= PROJECT_TAB_GROUP_TRIES || !isDragging(error)) throw error;
        await deps.sleep(PROJECT_TAB_GROUP_TRY_MS * (n + 1));
      }
    }
  };

  /** The project's look, or null while its name is not known (not grouped then). */
  const lookOf = async (project: string): Promise<(Look & { name: string }) | null> => {
    const name = await deps.name(project).catch(() => null);
    if (!name) return null;
    return { name, title: projectTabGroupTitle(name), colour: await deps.colour({ id: project, name }) };
  };

  /** Of these groups in the window, the leftmost in the strip (the smallest place of its tabs). */
  const leftmost = async (windowId: number, ids: readonly number[]): Promise<number | null> => {
    if (ids.length <= 1) return ids[0] ?? null;
    const tabs = await browser.tabsIn(windowId);
    const placeOf = (id: number): number =>
      tabs.reduce((at, tab) => (tab.groupId === id ? Math.min(at, tab.index) : at), Number.POSITIVE_INFINITY);
    return [...ids].sort((a, b) => placeOf(a) - placeOf(b))[0]!;
  };

  /** A group nobody owns taken as the project's: a title or colour exactly the project's is ours, any other the person's. */
  const adopt = async (live: ProjectTabGroupLive, project: string, how: ProjectTabGroupHow, look: Look) =>
    setRecord(live.id, {
      project,
      how,
      title: live.title === look.title ? live.title : null,
      colour: live.colour === look.colour ? look.colour : null,
    });

  /** The project's live groups the memory knows, in this window; a gone one is forgotten. */
  const knownIn = async (project: string, windowId: number): Promise<number[]> => {
    const found: number[] = [];
    for (const [id, record] of Object.entries((await memory()).groups)) {
      if (record.project !== project) continue;
      const live = await browser.groupOf(Number(id));
      if (!live) await setRecord(Number(id), null);
      else if (live.windowId === windowId) found.push(live.id);
    }
    return found;
  };

  /** §4.4: the project's group in the window — by the memory, else by its title and colour exactly; null: none. */
  const find = async (project: string, windowId: number, look: Look): Promise<number | null> => {
    const mine = await knownIn(project, windowId);
    if (mine.length) return leftmost(windowId, mine);
    const now = await memory();
    // Compared here, not by tabGroups.query's `title`: that is a pattern, and a «*» in a name would match anything.
    const guessed = (await browser.groupsIn(windowId)).filter(
      g => projectTabGroupOwner(now, g.id) === null && g.title === look.title && g.colour === look.colour,
    );
    const chosen = await leftmost(
      windowId,
      guessed.map(g => g.id),
    );
    const live = guessed.find(g => g.id === chosen);
    if (!live) return null;
    await adopt(live, project, 'guess', look);
    return live.id;
  };

  /**
   * §4.9: writes only what is still ours — a part the person changed since the keeper wrote it becomes theirs (null)
   * and is never written again; a part given back exactly the project's is ours again.
   */
  const syncLook = async (groupId: number, project: string, look: Look): Promise<void> => {
    const record = (await memory()).groups[String(groupId)];
    if (!record || record.project !== project) return;
    const live = await browser.groupOf(groupId);
    if (!live) {
      await setRecord(groupId, null);
      return;
    }
    let title = record.title === null ? (live.title === look.title ? live.title : null) : record.title;
    let colour = record.colour === null ? (live.colour === look.colour ? look.colour : null) : record.colour;
    const patch: ProjectTabGroupPatch = {};
    if (title !== null) {
      if (live.title !== title) title = null;
      else if (live.title !== look.title) patch.title = look.title;
    }
    if (colour !== null) {
      if (live.colour !== colour) colour = null;
      else if (live.colour !== look.colour) patch.colour = look.colour;
    }
    if (patch.title !== undefined || patch.colour !== undefined) {
      try {
        await edit(() => browser.update(groupId, patch));
        title = patch.title ?? title;
        colour = patch.colour ?? colour;
      } catch {
        say('name a project tab group');
      }
    }
    if (title !== record.title || colour !== record.colour) await setRecord(groupId, { ...record, title, colour });
  };

  /** Puts the tab into the project's group of the window — found, or made — and names and colours it. */
  const placeInto = async (tab: ProjectTabGroupTab, project: string, look: Look): Promise<number> => {
    const found = await find(project, tab.windowId, look);
    if (found !== null) {
      if (tab.groupId !== found) await edit(() => browser.group(tab.id, { groupId: found }));
      await syncLook(found, project, look);
      return found;
    }
    const made = await edit(() => browser.group(tab.id, { windowId: tab.windowId }));
    const live = await browser.groupOf(made);
    // What Chrome gave the new group (an empty title, a colour of its round) is ours: the first look writes both.
    await setRecord(made, {
      project,
      how: 'made',
      title: live?.title ?? '',
      colour: isColour(live?.colour) ? live.colour : null,
    });
    await syncLook(made, project, look);
    return made;
  };

  /** §4.8, inside a work of the queue. */
  const comeForward = async (tabId: number): Promise<void> => {
    const tab = await browser.tab(tabId);
    if (!tab) return;
    const record = deps.own(tabId);
    const groupOwner = await ownerOf(tab.groupId);
    const project = (record && projectOfHash(record.hash)) ?? groupOwner;
    if (!project) return;
    const now = await memory();
    const windowKey = String(tab.windowId);
    // A project that does not want groups comes forward: only the window's project is remembered.
    if (!on(project)) {
      if (now.forward[windowKey] !== project) await save({ ...now, forward: { ...now.forward, [windowKey]: project } });
      return;
    }
    if (groupOwner !== null) {
      const live = await browser.groupOf(tab.groupId);
      if (live?.collapsed) await edit(() => browser.update(tab.groupId, { collapsed: false }));
    }
    if (now.forward[windowKey] === project) return;
    if (asked(() => deps.fold(project)))
      for (const group of await browser.groupsIn(tab.windowId)) {
        const owner = projectTabGroupOwner(now, group.id);
        if (owner === null || owner === project || group.id === tab.groupId || group.collapsed) continue;
        await edit(() => browser.update(group.id, { collapsed: true }));
      }
    const after = await memory();
    await save({ ...after, forward: { ...after.forward, [windowKey]: project } });
  };

  /** §4.3, inside a work of the queue. */
  const placeOwn = async (tabId: number): Promise<void> => {
    if (!held()) return;
    const known = deps.own(tabId);
    if (!known) return;
    const project = projectOfHash(known.hash);
    if (!project) return; // 1: not a project's address — the tab stays where it stands
    if (!on(project)) return; // the project does not want groups: the tab stays where it stands
    const look = await lookOf(project);
    if (!look) return; // 2: the project's name is not known
    const tab = await browser.tab(tabId);
    if (!tab || tab.pinned) return; // 3: grouping would unpin it
    const given = known.projectTabGroup;
    const owner = await ownerOf(tab.groupId);
    if (given === project) {
      if (tab.groupId === PROJECT_TAB_GROUP_NONE) return; // 7: the person took it out — never put back
      if (owner === project) return syncLook(tab.groupId, project, look); // 4
      if (owner !== null) return; // 6: the person moved it into another project's group
      // 5: restored inside a group nobody owns — taken at its anchor; unless the project has its group in the window
      // already this session: then the person put the tab here.
      if ((await knownIn(project, tab.windowId)).length) return;
      const live = await browser.groupOf(tab.groupId);
      if (!live) return;
      await adopt(live, project, 'anchor', look);
      return syncLook(tab.groupId, project, look);
    }
    let into = false;
    if (owner === project) {
      // 8: only the record
    } else if (tab.groupId === PROJECT_TAB_GROUP_NONE || owner !== null) {
      // 9: in no group; 10: in another project's group — its project changed in the tab, or Chrome put it there
      await placeInto(tab, project, look);
      into = true;
    } else {
      // 11: a group nobody owns, exactly the project's title and colour — taken; 12: any other — left as it is
      const live = await browser.groupOf(tab.groupId);
      if (live && live.title === look.title && live.colour === look.colour) {
        await adopt(live, project, 'guess', look);
        await syncLook(live.id, project, look);
        into = true;
      }
    }
    deps.tell(tabId, project);
    if (into && tab.active) await comeForward(tabId);
  };

  const keeper: ProjectTabGroupKeeper = {
    ownTab: tabId => serial('group a project tab', undefined, () => placeOwn(tabId)),
    async everything(project) {
      const tabs = deps.ownTabs().filter(id => {
        if (project === undefined) return true;
        const record = deps.own(id);
        return record !== null && projectOfHash(record.hash) === project;
      });
      await Promise.all(tabs.map(id => keeper.ownTab(id)));
    },
    place: (tabId, project, pageTabId) =>
      serial('group a project tab', 'failed', async (): Promise<ProjectTabGroupDid> => {
        if (!on(project)) return 'off';
        const tab = await browser.tab(tabId);
        if (!tab) return 'gone';
        const look = await lookOf(project);
        if (!look) return 'off';
        const page = pageTabId === null ? null : await browser.tab(pageTabId);
        if (
          page &&
          page.groupId !== PROJECT_TAB_GROUP_NONE &&
          page.windowId === tab.windowId &&
          (await ownerOf(page.groupId)) === project
        ) {
          if (tab.groupId !== page.groupId) await edit(() => browser.group(tab.id, { groupId: page.groupId }));
          await syncLook(page.groupId, project, look);
          return 'grouped';
        }
        await placeInto(tab, project, look);
        return 'grouped';
      }),
    add: (tabId, project) =>
      serial('group a project tab', 'failed', async (): Promise<ProjectTabGroupDid> => {
        if (!on(project)) return 'off';
        const tab = await browser.tab(tabId);
        if (!tab) return 'gone';
        const look = await lookOf(project);
        if (!look) return 'off';
        await placeInto(tab, project, look);
        return 'grouped';
      }),
    remove: tabId =>
      serial('group a project tab', 'failed', async (): Promise<ProjectTabGroupDid> => {
        if (!any()) return 'off';
        const tab = await browser.tab(tabId);
        if (!tab) return 'gone';
        if (tab.groupId !== PROJECT_TAB_GROUP_NONE) await edit(() => browser.ungroup(tab.id));
        return 'ungrouped';
      }),
    menu: tabId =>
      serial('read project tab groups', { v: 1, on: false }, async (): Promise<ProjectTabGroupMenuAnswer> => {
        if (!any()) return { v: 1, on: false };
        const none: ProjectTabGroupMenuAnswer = { v: 1, on: true, ownProject: false, current: null, projects: [] };
        const tab = await browser.tab(tabId);
        if (!tab) return none;
        const record = deps.own(tabId);
        if (record && projectOfHash(record.hash)) return { ...none, ownProject: true };
        const entryOf = async (project: string): Promise<ProjectTabGroupMenuEntry | null> => {
          const name = await deps.name(project).catch(() => null);
          return name ? { id: project, name, icon: await deps.icon({ id: project, name }) } : null;
        };
        const now = await memory();
        const currentProject = await ownerOf(tab.groupId);
        const groups = (await browser.groupsIn(tab.windowId)).filter(g => projectTabGroupOwner(now, g.id) !== null);
        const tabs = await browser.tabsIn(tab.windowId);
        const placeOf = (id: number): number =>
          tabs.reduce((at, t) => (t.groupId === id ? Math.min(at, t.index) : at), Number.POSITIVE_INFINITY);
        const projects: ProjectTabGroupMenuEntry[] = [];
        const seen = new Set<string>(currentProject ? [currentProject] : []);
        for (const group of groups.sort((a, b) => placeOf(a.id) - placeOf(b.id))) {
          const project = projectTabGroupOwner(now, group.id)!;
          if (seen.has(project)) continue;
          seen.add(project);
          // Only a project that wants groups is offered «Add this tab to {project}».
          if (!on(project)) continue;
          const entry = await entryOf(project);
          if (entry) projects.push(entry);
        }
        return { ...none, current: currentProject ? await entryOf(currentProject) : null, projects };
      }),
    forward: tabId =>
      serial('fold project tab groups', undefined, async () => {
        if (any()) await comeForward(tabId);
      }),
    follow: project =>
      serial('name a project tab group', undefined, async () => {
        if (!on(project)) return;
        const look = await lookOf(project);
        if (!look) return;
        const groups = Object.entries((await memory()).groups).filter(([, record]) => record.project === project);
        for (const [id] of groups) await syncLook(Number(id), project, look);
      }),
    adopt: (groupId, project, take) =>
      serial('group a project tab', 'failed', async (): Promise<ProjectTabGroupAdoptDid> => {
        if (!on(project)) return 'off';
        const look = await lookOf(project);
        if (!look) return 'off';
        const live = await browser.groupOf(groupId);
        if (!live) {
          await setRecord(groupId, null);
          return 'gone';
        }
        const before = await ownerOf(groupId);
        if (before !== null && before !== project && !take) return 'taken';
        // Its title and colour now are the keeper's: they follow the project, and are written now if it differs.
        await setRecord(groupId, {
          project,
          how: 'adopted',
          title: live.title,
          colour: isColour(live.colour) ? live.colour : null,
        });
        await syncLook(groupId, project, look);
        // A project that does not want groups gets no new one for its pages: they stay where they stand.
        if (before === null || before === project || !on(before)) return 'adopted';
        // Taken from another project: its own pages in the group go into a new group of their project in the window.
        const theirs = await lookOf(before);
        if (!theirs) return 'adopted';
        for (const id of deps.ownTabs()) {
          const known = deps.own(id);
          if (!known || projectOfHash(known.hash) !== before) continue;
          const tab = await browser.tab(id);
          if (tab && tab.groupId === groupId && !tab.pinned) await placeInto(tab, before, theirs);
        }
        return 'adopted';
      }),
    merge: (from, into) =>
      serial('group a project tab', 'failed', async (): Promise<ProjectTabGroupDid> => {
        // A project that does not want groups gets none of the other's tabs; the other's groups stay as they are.
        if (!on(into)) return 'off';
        // However each became the project's (made, anchor, guess): every group of `from` the memory knows.
        const groups = Object.entries((await memory()).groups).filter(([, record]) => record.project === from);
        for (const [key, record] of groups) {
          const id = Number(key);
          const live = await browser.groupOf(id);
          if (!live) {
            await setRecord(id, null);
            continue;
          }
          const target = await leftmost(live.windowId, await knownIn(into, live.windowId));
          if (target !== null) {
            for (const tab of (await browser.tabsIn(live.windowId)).filter(t => t.groupId === id))
              await edit(() => browser.group(tab.id, { groupId: target }));
            // Its tabs gone, Chrome closes the group itself.
            await setRecord(id, null);
            continue;
          }
          await setRecord(id, { ...record, project: into });
          const look = await lookOf(into);
          if (look) await syncLook(id, into, look);
        }
        return 'merged';
      }),
  };
  return keeper;
};
