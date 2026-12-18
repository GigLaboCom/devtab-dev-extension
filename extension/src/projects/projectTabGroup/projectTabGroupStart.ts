/**
 * The start page inside a project's tab group (project-tab-group §4.10): Chrome's «New tab in group», «New tab to the
 * right» on a tab of the group, a link of another page of ours inside it. Which project — by the service worker's
 * memory (./memory.ts, read only): the group this tab stands in is a project's. A chunk of its own, loaded after the
 * first paint only in a tab that stands in a group (src/app/main.tsx); it puts the project — its name from the recent
 * list, its mark — in the page's store `tabGroupProject` (../tabProject.ts), which src/app/App.tsx reads on the start
 * route alone: «{project} — New Tab», the mark as the icon.
 *
 * It follows, while the page is open: the setting — the project's own «Tab group» over the section's (project-settings
 * §4.5; off — no project) —, the memory (a group taken later: after a restart
 * that is how it goes), the names and the marks, and its own tab's group (`tabs.onUpdated` on the page, for its own id
 * and its `groupId` only — no wake of the worker): taken out — no project; moved into another project's group — that
 * one. A group nobody owns names nothing. No DOM: the title and the icon are App.tsx's.
 */
import { chromeProjectTabGroupMemory, projectTabGroupOwner } from './memory';
import { chromeProjectTabGroupSettings } from './settings';
import { projectMarkIconPath, projectMarkOf } from '../projectMark';
import { chromeProjectMarks } from '../projectMarks';
import { projectSettingsOf } from '../projectSettings/settings';
import { chromeProjectSettings } from '../projectSettings/store';
import { chromeRecentProjects } from '../recentProjects';
import { tabGroupProject } from '../tabProject';
import type { ProjectMarks } from '../projectMarks';
import type { ProjectSettingsStore } from '../projectSettings/store';
import type { RecentProjects } from '../recentProjects';
import type { TabProject } from '../tabProject';
import type { ProjectTabGroupMemory } from './memory';
import type { ProjectTabGroupSettingsStore } from './settings';

type TabUpdated = (tabId: number, change: { groupId?: number }) => void;

export interface TabGroupProjectDeps {
  /** This page's tab as `chrome.tabs.getCurrent` gave it: its id and group. */
  tab: { id?: number; groupId?: number };
  /** The page's `chrome`: its own tab's changes, and whether `chrome.tabGroups` is here (held, and the browser has it). */
  chrome: {
    tabs: { onUpdated: { addListener(l: TabUpdated): void; removeListener(l: TabUpdated): void } };
    tabGroups?: { update?: unknown };
  };
  settings?: Pick<ProjectTabGroupSettingsStore, 'get' | 'subscribe'>;
  /** Each project's own settings (project-settings): its «Tab group» over the section's; absent: chrome.storage.local. */
  projectSettings?: Pick<ProjectSettingsStore, 'get' | 'watch'>;
  memory?: Pick<ProjectTabGroupMemory, 'read' | 'watch'>;
  recent?: Pick<RecentProjects, 'list' | 'watch'>;
  marks?: Pick<ProjectMarks, 'get' | 'watch'>;
  /** Where the project goes; absent: the page's `tabGroupProject`. */
  store?: { set(next: TabProject | null): void };
}

/** Follows the project of this tab's group until the undo (the page never calls it: the chunk lives with the page). */
export const followTabGroupProject = (deps: TabGroupProjectDeps): (() => void) => {
  const settings = deps.settings ?? chromeProjectTabGroupSettings();
  const projectSettings = deps.projectSettings ?? chromeProjectSettings();
  const memory = deps.memory ?? chromeProjectTabGroupMemory();
  const recent = deps.recent ?? chromeRecentProjects();
  const marks = deps.marks ?? chromeProjectMarks();
  const store = deps.store ?? tabGroupProject;
  let groupId = deps.tab.groupId ?? -1;
  let turn = 0;
  let stopped = false;

  const look = async (): Promise<TabProject | null> => {
    if (groupId < 0 || typeof deps.chrome.tabGroups?.update !== 'function') return null;
    const owner = projectTabGroupOwner(
      (await memory.read().catch(() => null)) ?? { version: 1, groups: {}, forward: {} },
      groupId,
    );
    if (!owner) return null;
    // The project's own word over the section's: a project whose tabs are not kept in a group names no page.
    const [section, own] = await Promise.all([settings.get(), projectSettings.get(owner).catch(() => null)]);
    if (!projectSettingsOf(own, { group: section.keep, fold: section.fold }).group) return null;
    const name = (await recent.list()).find(p => p.id === owner)?.name;
    if (!name) return null;
    const mark = projectMarkOf({ id: owner, name }, await marks.get(owner));
    return { id: owner, name, mark, icon: projectMarkIconPath(mark) };
  };
  const again = (): void => {
    const mine = ++turn;
    void look().then(
      next => !stopped && mine === turn && store.set(next),
      () => !stopped && mine === turn && store.set(null),
    );
  };

  const onUpdated: TabUpdated = (tabId, change) => {
    if (tabId !== deps.tab.id || typeof change?.groupId !== 'number') return;
    groupId = change.groupId;
    again();
  };
  deps.chrome.tabs.onUpdated.addListener(onUpdated);
  const undo = [
    settings.subscribe(again),
    projectSettings.watch(again),
    memory.watch(again),
    recent.watch(again),
    marks.watch(again),
    () => deps.chrome.tabs.onUpdated.removeListener(onUpdated),
  ];
  again();
  return () => {
    stopped = true;
    for (const one of undo) one();
  };
};
