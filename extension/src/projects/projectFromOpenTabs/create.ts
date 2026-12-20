/**
 * «Create» on the page «New project» with what is open (project-from-open-tabs §4.8), in its order:
 *
 *   1. the project (task 1's registry); refused — said by the page, nothing else is done;
 *   2. the colour chosen, when it is not the one the project's id gives (project-mark);
 *   3. the recent list — at once: the tab groups' queue needs the project's name there;
 *   4. the ticked tabs as the project's links (project-links); what was not saved is counted for the project's page;
 *   5. each saved link whose tab stays open is remembered as that link's tab (`ProjectLinkTabs` — this page is its
 *      second writer, besides the links' opener), so a click on the link or «Reopen» brings that tab forward;
 *   6. the project's own settings, when the person chose otherwise than the section gives (project-settings §18.3: the
 *      tab group) — before the queue is asked; then the tabs: the group taken by the queue (`projectTabGroup/adopt`)
 *      and, asked, moved to a new window with this page; put into the project's tab group one by one
 *      (`projectTabGroup/place`, this page named); moved to a new window with this page; or closed — only those whose
 *      link is saved.
 *
 * Steps 4–6 never reject: a step that fails says its fixed phrase to the log (never an address, a title, a name or an
 * error) and the next one goes on. Moving and closing are tried again once after a moment: Chrome refuses while the
 * person drags a tab. The page gives `tabs` back and goes to the project's address itself (./tabs.ts, §4.5).
 *
 * No DOM, no React: `chrome` comes through `ProjectFromOpenTabsHands` (the tests give a fake).
 */
import { projectMarkOf } from '../projectMark';
import { isProjectTabGroupAdoptAnswer } from '../projectTabGroup/wire';
import type { ProjectEntities, ProjectEntity, ProjectEntityRefusal } from '../projectEntities';
import type { ProjectLinks } from '../projectLinks/store';
import type { ProjectLinkTabs } from '../projectLinks/tabs';
import type { ProjectMarkColour } from '../projectMark';
import type { ProjectMarks } from '../projectMarks';
import type { ProjectSettingsChange } from '../projectSettings/settings';
import type { ProjectSettingsStore } from '../projectSettings/store';
import type { ProjectTabGroupAdoptDid, ProjectTabGroupRequest } from '../projectTabGroup/wire';
import type { RecentProjects } from '../recentProjects';
import type { ProjectFromOpenTabsSource, ProjectFromOpenTabsTabs } from './rules';
import type { ProjectFromOpenTabsPhrase } from './tabs';

/** What the page hands «Create» (§18.1): the name and colour, where it starts from, the links, what becomes of the tabs. */
export interface ProjectFromOpenTabsChoice {
  readonly name: string;
  /** The colour chosen; absent — the project's own, from its id. */
  readonly colour?: ProjectMarkColour;
  readonly source: ProjectFromOpenTabsSource;
  /** The tabs ticked, in the list's order: each its tab and what its link is made of. */
  readonly links: readonly { readonly tabId: number; readonly url: string; readonly name?: string }[];
  /** What becomes of the tabs; null — nothing. */
  readonly tabs: ProjectFromOpenTabsTabs | null;
  /** The group source: the group, whether it becomes the project's, and whether it is taken from another project. */
  readonly group?: { readonly id: number; readonly adopt: boolean; readonly take: boolean };
  /** The project's own settings from its first moment (project-settings §18.3); absent — «Default» in everything. */
  readonly settings?: ProjectSettingsChange;
  /** The tabs «Put them in the project's tab group» names without `tabs` (a window's, by id); absent — the links'. */
  readonly tabIds?: readonly number[];
}

export type ProjectFromOpenTabsCreated =
  | {
      readonly ok: true;
      readonly entity: ProjectEntity;
      /** Ticked tabs not saved as links (the list full, the storage refusing). */
      readonly notSaved: number;
      /** The group was another project's by the time «Create» asked: the project was made without it. */
      readonly groupTaken: boolean;
    }
  | { readonly ok: false; readonly why: ProjectEntityRefusal };

/** What «Create» does to tabs, windows and groups: Chrome's, through the worker's queue where groups are concerned. */
export interface ProjectFromOpenTabsHands {
  adopt(groupId: number, project: string, take: boolean): Promise<ProjectTabGroupAdoptDid>;
  /** Into the project's group of the tab's window (found or made by the queue); `page` — this page's tab. */
  place(tabId: number, project: string, page: number | null): Promise<void>;
  /** A new normal window with this tab in it, focused; its id. */
  newWindow(tabId: number): Promise<number>;
  moveTabs(tabIds: readonly number[], windowId: number): Promise<void>;
  moveGroup(groupId: number, windowId: number): Promise<void>;
  close(tabIds: readonly number[]): Promise<void>;
}

export interface ProjectFromOpenTabsCreateDeps {
  entities: Pick<ProjectEntities, 'create'>;
  marks?: Pick<ProjectMarks, 'set'>;
  recent?: Pick<RecentProjects, 'visit'>;
  links?: Pick<ProjectLinks, 'add'>;
  linkTabs?: Pick<ProjectLinkTabs, 'set'>;
  /** Where the project's own settings are written (project-settings); absent — none is. */
  projectSettings?: Pick<ProjectSettingsStore, 'set'>;
  hands: ProjectFromOpenTabsHands;
  /** This page's tab; null — not known (nothing moves with it then). */
  self: number | null;
  warn(what: ProjectFromOpenTabsPhrase): void;
  /** The pause before a move or a close is tried again; absent — 300 ms of the page's clock. */
  sleep?(ms: number): Promise<void>;
}

/** The pause before Chrome is asked again to move or close tabs (§4.11: the person may be dragging one). */
export const PROJECT_FROM_OPEN_TABS_RETRY_MS = 300;

export const createProjectFromOpenTabs = async (
  deps: ProjectFromOpenTabsCreateDeps,
  choice: ProjectFromOpenTabsChoice,
): Promise<ProjectFromOpenTabsCreated> => {
  const say = (what: ProjectFromOpenTabsPhrase): void => {
    try {
      deps.warn(what);
    } catch {
      // the log is not this task's to keep
    }
  };
  const sleep = deps.sleep ?? (ms => new Promise<void>(done => setTimeout(done, ms)));
  /** A change of Chrome's, tried once more after a moment; false — refused twice. */
  const twice = async (work: () => Promise<unknown>): Promise<boolean> => {
    try {
      await work();
      return true;
    } catch {
      await sleep(PROJECT_FROM_OPEN_TABS_RETRY_MS);
      try {
        await work();
        return true;
      } catch {
        return false;
      }
    }
  };

  // 1. The project.
  const made = await deps.entities.create(choice.name);
  if (!made.ok) return made;
  const { entity } = made;
  const project = entity.id;
  // 2. The colour, when the person's (or the group's) is not the one the id gives.
  if (choice.colour && choice.colour !== projectMarkOf(entity).colour)
    await deps.marks?.set(project, { colour: choice.colour }).catch(() => undefined);
  // 3. The recent list: the queue names the group after it.
  await deps.recent?.visit({ id: project, name: entity.name }).catch(() => undefined);

  // 4. The links.
  const saved = new Map<number, string>();
  let notSaved = 0;
  if (choice.links.length > 0) {
    if (!deps.links) {
      notSaved = choice.links.length;
    } else {
      try {
        const done = await deps.links.add(
          project,
          choice.links.map(l => ({ url: l.url, ...(l.name !== undefined && { name: l.name }) })),
        );
        const added = new Map(done.added.map(l => [l.url, l.id]));
        choice.links.forEach((l, index) => {
          const refusal = done.refused.find(r => r.index === index);
          const id = refusal?.existing?.id ?? (refusal ? undefined : added.get(l.url));
          if (id) saved.set(l.tabId, id);
        });
        notSaved = done.refused.filter(r => !r.existing).length;
      } catch {
        notSaved = choice.links.length;
      }
      if (notSaved > 0) say('save the tabs as links');
    }
  }

  // 5. The links whose tabs stay open: remembered as their tabs.
  if (choice.tabs !== 'close' && deps.linkTabs)
    for (const [tabId, link] of saved) await deps.linkTabs.set(project, link, tabId).catch(() => undefined);

  // The project's own settings, before the queue is asked anything about its tabs (project-settings §18.3).
  if (choice.settings && deps.projectSettings)
    await deps.projectSettings.set(project, choice.settings).catch(() => undefined);

  // 6. The tabs.
  let groupTaken = false;
  const { group } = choice;
  const self = deps.self;
  const moving = (choice.tabIds ?? choice.links.map(l => l.tabId)).filter(id => id !== self);
  if (group?.adopt) {
    const did = await deps.hands.adopt(group.id, project, group.take).catch((): ProjectTabGroupAdoptDid => 'failed');
    if (did === 'taken') groupTaken = true;
    else if (did !== 'adopted' && did !== 'off') say('adopt the group');
    if (did === 'adopted' && choice.tabs === 'window' && self !== null) {
      const moved = await twice(async () => {
        const windowId = await deps.hands.newWindow(self);
        await deps.hands.moveGroup(group.id, windowId);
      });
      if (!moved) say('move the tabs');
    }
  }
  if (choice.tabs === 'group') {
    for (const tabId of moving) await deps.hands.place(tabId, project, self).catch(() => say('move the tabs'));
  } else if (choice.tabs === 'window' && !group?.adopt && self !== null) {
    let windowId: number | null = null;
    const opened = await twice(async () => {
      windowId = await deps.hands.newWindow(self);
    });
    const moved = opened && windowId !== null && (await twice(() => deps.hands.moveTabs(moving, windowId!)));
    if (!moved) say('move the tabs');
  } else if (choice.tabs === 'close') {
    const closing = moving.filter(id => saved.has(id));
    if (closing.length > 0 && !(await twice(() => deps.hands.close(closing)))) say('close the tabs');
  }
  return { ok: true, entity, notSaved, groupTaken };
};

/** Chrome's: tabs and windows need no permission; the groups go through the worker's queue (the main page only). */
export const chromeProjectFromOpenTabsHands = (): ProjectFromOpenTabsHands => ({
  async adopt(groupId, project, take) {
    const request: ProjectTabGroupRequest = {
      type: 'projectTabGroup/adopt',
      v: 1,
      groupId,
      project,
      ...(take && { take: true as const }),
    };
    const answer: unknown = await chrome.runtime.sendMessage(request);
    return isProjectTabGroupAdoptAnswer(answer) && answer.did !== 'refused' ? answer.did : 'failed';
  },
  async place(tabId, project, page) {
    const request: ProjectTabGroupRequest = { type: 'projectTabGroup/place', v: 1, tabId, project, page };
    await chrome.runtime.sendMessage(request);
  },
  async newWindow(tabId) {
    const window = await chrome.windows.create({ tabId, focused: true });
    if (window?.id === undefined) throw new Error('no window');
    return window.id;
  },
  async moveTabs(tabIds, windowId) {
    if (tabIds.length > 0) await chrome.tabs.move([...tabIds], { windowId, index: -1 });
  },
  async moveGroup(groupId, windowId) {
    await chrome.tabGroups.move(groupId, { windowId, index: -1 });
  },
  async close(tabIds) {
    if (tabIds.length > 0) await chrome.tabs.remove([...tabIds]);
  },
});
