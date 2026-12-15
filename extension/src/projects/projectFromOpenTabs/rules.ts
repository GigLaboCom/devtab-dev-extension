/**
 * A new project from what is open (project-from-open-tabs, D99): the rules of the page «New project» — where the person
 * may start from, which of it is offered and why not, the name and the colour it brings, the rows of tabs read after a
 * click and their ticks, what may become of the tabs, and when the `tabs` permission goes back to Chrome. Every
 * decision is here, over what the page read — no `chrome`, no DOM, no React: the tests run it as tables (§4.3, §4.5,
 * §4.7).
 *
 *   sources   «Nothing» always; «The tab you were on» — the tab the toolbar button was pressed on, alive, not ours, not
 *             incognito: on with `activeTab` held and an address Chrome gives that a link may keep, else off and why;
 *             «Its tab group» — the group the address names, alive: on with tab groups on (its title and colour can be
 *             read), else off and why; «This window's tabs» and «Tabs I choose» always. The edition without the field:
 *             «Nothing» only.
 *   default   the group when it is on and nobody's project's; else the tab you were on when on; else nothing.
 *   look      the group (nobody's, or taken): its title and colour; any other source: the next default name and the
 *             project's own colour (null: made from its id, not known before it is made).
 *   rows      the tabs read (`tabs` held, after a click): incognito ones and this page left out; ours and every address a
 *             link cannot keep counted in one line; a repeated address off; ticked — all of a window or a group up to
 *             PROJECT_LINKS_MAX, none of «Tabs I choose»; past the limit, the rest off.
 *   actions   what becomes of the tabs, by source (§4.7); the default — into the project's tab group with groups on, else
 *             left as they are (the group's: left in it); task 4's section default (`defaults.tabs`) where it is offered.
 *   release   `tabs` goes back when this page asked for it or found it left over, «Recently closed» is off and no other
 *             «New project» page holds a list.
 *
 * Only relative imports of plain modules: task 1's names, project-links' address rule and limit.
 */
import { PROJECT_NAME_MAX, cleanProjectName } from '../projectEntities';
import { readLinkAddress } from '../projectLinks/address';
import { PROJECT_LINKS_MAX } from '../projectLinks/store';
import { PROJECT_MARK_COLOURS } from '../projectMark';
import { projectOpenTabName } from '../projectOpenTab/offer';
import type { ProjectMarkColour } from '../projectMark';

/** Where a new project starts from (§4.3), in the order the page lists them. */
export const PROJECT_FROM_OPEN_TABS_SOURCES = ['nothing', 'tab', 'group', 'window', 'choose'] as const;
export type ProjectFromOpenTabsSource = (typeof PROJECT_FROM_OPEN_TABS_SOURCES)[number];

/** What becomes of the tabs (§4.7): left, put into the project's group, moved to a new window, closed once saved. */
export const PROJECT_FROM_OPEN_TABS_TABS = ['leave', 'group', 'window', 'close'] as const;
export type ProjectFromOpenTabsTabs = (typeof PROJECT_FROM_OPEN_TABS_TABS)[number];

/** «New project» pages that hold a list at once, at most (`projects.fromOpenTabs.reading`). */
export const PROJECT_FROM_OPEN_TABS_READING_MAX = 20;

/** Chrome's «no group». */
const NO_GROUP = -1;

/** The ids the page's address names (`#/projects/new?tab&window&group`): numbers only, never an address. */
export interface ProjectFromOpenTabsIds {
  readonly tab?: number;
  readonly window?: number;
  readonly group?: number;
}

/** A tab as this task reads it — these fields only, whatever Chrome gave. */
export interface ProjectFromOpenTabsTab {
  readonly id: number;
  readonly windowId: number;
  readonly index: number;
  readonly groupId: number;
  readonly pinned: boolean;
  readonly incognito: boolean;
  /** Given with `tabs` held, or for the one tab `activeTab` was granted on. */
  readonly url?: string;
  readonly title?: string;
}

/** The group the address names, as the page found it. */
export interface ProjectFromOpenTabsGroup {
  readonly id: number;
  /** Tabs in it now (`tabs.query`, no permission); 0 — closed. */
  readonly count: number;
  /** Seen alive when the page opened and gone since: said, not hidden. */
  readonly closed: boolean;
  /** Its title and colour, readable with tab groups on (`chrome.tabGroups`); null — not readable. */
  readonly title: string | null;
  readonly colour: string | null;
  /** The project whose group the worker's memory says it is; null — nobody's. */
  readonly owner: { readonly id: string; readonly name: string } | null;
}

/** The tabs read after a click: which source asked, and the tabs as Chrome gave them. */
export interface ProjectFromOpenTabsRead {
  readonly source: 'group' | 'window' | 'choose';
  readonly tabs: readonly ProjectFromOpenTabsTab[];
}

/** Task 4's section defaults (project-settings §18.3): what becomes of a new project's tabs. */
export interface ProjectFromOpenTabsDefaults {
  readonly tabs?: 'leave' | 'group' | 'window';
}

export interface ProjectFromOpenTabsInput {
  /** The edition offers more than «Nothing» (`Edition.projectFromOpenTabs`). */
  readonly offered: boolean;
  /** This page's own tab; null — not known. */
  readonly self: number | null;
  /** The window the page is about: the address's, else the page's own. */
  readonly window: { readonly id: number; readonly count: number } | null;
  /** Where our own pages' addresses start (`chrome.runtime.getURL('')`), or null. */
  readonly own: string | null;
  /** The tab the toolbar button was pressed on, as Chrome gives it now; null — no id, or gone. */
  readonly tab: ProjectFromOpenTabsTab | null;
  /** `activeTab` held: the menu's «Save the tab you are on…» is on. */
  readonly activeTab: boolean;
  /** The group the address names; null — no id, or no such group. */
  readonly group: ProjectFromOpenTabsGroup | null;
  /** Tab groups on: kept, `tabGroups` held, chrome.tabGroups here. */
  readonly groupsOn: boolean;
  /** `tabs` held now. */
  readonly tabsHeld: boolean;
  /** The person's source, if one was chosen; absent or not on — the default. */
  readonly chosen?: ProjectFromOpenTabsSource;
  /** A group of another project: taken from it (true), or left with it (false, the default). */
  readonly take?: boolean;
  /** The tabs read, if any. */
  readonly read?: ProjectFromOpenTabsRead | null;
  /** The person's ticks (tab ids); absent — the source's default ticks. */
  readonly ticked?: ReadonlySet<number> | null;
  /** The groups' titles (with `tabGroups`), for the rows' marks. */
  readonly groupTitles?: ReadonlyMap<number, string>;
  /** The person's choice of what becomes of the tabs; absent or not on — the default. */
  readonly tabs?: ProjectFromOpenTabsTabs;
  readonly defaults?: ProjectFromOpenTabsDefaults;
}

/** Why a source is shown but cannot be chosen. */
export type ProjectFromOpenTabsWhy = 'tab-off' | 'tab-gone' | 'group-off' | 'group-closed';

export interface ProjectFromOpenTabsSourceRow {
  readonly id: ProjectFromOpenTabsSource;
  readonly on: boolean;
  readonly why?: ProjectFromOpenTabsWhy;
  /** The tab's title (the tab you were on), the group's (null: untitled). */
  readonly title?: string | null;
  /** Tabs in the group or the window. */
  readonly count?: number;
}

/** A row of the list: a tab that may be a link, ticked or not, off and why. */
export interface ProjectFromOpenTabsRow {
  readonly tabId: number;
  /** 1 — the page's window, then 2, 3… in the order the windows came: never Chrome's ids. */
  readonly window: number;
  readonly url: string;
  readonly title: string;
  /** The name the link gets (`projectOpenTabName`): the title, or none when it is the address. */
  readonly name?: string;
  readonly pinned: boolean;
  /** The group it stands in: its title (null — none readable), or absent when in no group. */
  readonly group?: string | null;
  readonly ticked: boolean;
  readonly on: boolean;
  /** `same` — the address of a row above; `max` — the limit is ticked. */
  readonly why?: 'same' | 'max';
}

export interface ProjectFromOpenTabsAction {
  readonly id: ProjectFromOpenTabsTabs;
  readonly on: boolean;
  /** Said for the group itself: «Leave them in the group…», «Move the group…». */
  readonly ofGroup?: boolean;
  /** `groups-off` — needs tab groups turned on. */
  readonly why?: 'groups-off';
}

export interface ProjectFromOpenTabsOffer {
  readonly sources: readonly ProjectFromOpenTabsSourceRow[];
  readonly chosen: ProjectFromOpenTabsSource;
  /** The group of another project, as chosen now: offered «Leave it with …» / «Take the group from …». */
  readonly owner: { readonly id: string; readonly name: string } | null;
  /** The group becomes the new project's (nobody's, or taken). */
  readonly adopt: boolean;
  /** The default name; null — the next free «New project N». */
  readonly name: string | null;
  /** The default colour; null — the project's own, made from its id. */
  readonly colour: ProjectMarkColour | null;
  /** The list for the chosen source (the tab you were on: its one row). */
  readonly rows: readonly ProjectFromOpenTabsRow[];
  /** Tabs read that cannot be links: Chrome's pages, files, ours. */
  readonly cannot: number;
  /** The rows ticked have reached PROJECT_LINKS_MAX. */
  readonly full: boolean;
  /** Whether the chosen source lists tabs only after a click (`tabs`): its button «Show …». */
  readonly shows: 'window' | 'group' | 'choose' | null;
  readonly actions: readonly ProjectFromOpenTabsAction[];
  /** The action chosen now; null — none is on. */
  readonly tabs: ProjectFromOpenTabsTabs | null;
}

const COLOURS: readonly string[] = PROJECT_MARK_COLOURS;
const isColour = (value: unknown): value is ProjectMarkColour => typeof value === 'string' && COLOURS.includes(value);

/** The tab you were on, as a link: its address a link may keep, read by `activeTab`; null — not readable now. */
const tabLink = (input: ProjectFromOpenTabsInput): { url: string; title: string } | null => {
  const { tab } = input;
  if (!tab || !input.activeTab || typeof tab.url !== 'string') return null;
  const read = readLinkAddress(tab.url, input.own);
  return read.ok ? { url: read.url, title: tab.title ?? '' } : null;
};

/** Whether the tab you were on is a tab the source may speak of: there, not ours, not incognito, not this page. */
const tabShown = (input: ProjectFromOpenTabsInput): boolean => {
  const { tab } = input;
  if (!tab || tab.incognito || tab.id === input.self) return false;
  return !(typeof tab.url === 'string' && input.own !== null && tab.url.startsWith(input.own));
};

/** The sources as the page lists them (§4.3): each on, off and why, or absent. */
export const projectFromOpenTabsSources = (input: ProjectFromOpenTabsInput): ProjectFromOpenTabsSourceRow[] => {
  const rows: ProjectFromOpenTabsSourceRow[] = [{ id: 'nothing', on: true }];
  if (!input.offered) return rows;
  if (tabShown(input)) {
    const link = tabLink(input);
    rows.push(
      link
        ? { id: 'tab', on: true, title: link.title || link.url }
        : { id: 'tab', on: false, why: input.activeTab ? 'tab-gone' : 'tab-off' },
    );
  }
  const { group } = input;
  if (group && (group.count > 0 || group.closed)) {
    if (group.closed || group.count === 0) rows.push({ id: 'group', on: false, why: 'group-closed', count: 0 });
    else if (!input.groupsOn || group.title === null)
      rows.push({ id: 'group', on: false, why: 'group-off', count: group.count });
    else rows.push({ id: 'group', on: true, title: group.title || null, count: group.count });
  }
  rows.push({ id: 'window', on: true, count: input.window?.count ?? 0 });
  rows.push({ id: 'choose', on: true });
  return rows;
};

/** The source chosen by default: the group nobody owns, else the tab you were on, else nothing. */
export const projectFromOpenTabsDefaultSource = (
  sources: readonly ProjectFromOpenTabsSourceRow[],
  group: ProjectFromOpenTabsGroup | null,
): ProjectFromOpenTabsSource => {
  const on = (id: ProjectFromOpenTabsSource) => sources.some(s => s.id === id && s.on);
  if (on('group') && group?.owner === null) return 'group';
  if (on('tab')) return 'tab';
  return 'nothing';
};

/** The name and colour a source brings: the group's (when it becomes the project's), else none of its own. */
export const projectFromOpenTabsLook = (
  source: ProjectFromOpenTabsSource,
  group: ProjectFromOpenTabsGroup | null,
  adopt: boolean,
): { name: string | null; colour: ProjectMarkColour | null } => {
  if (source !== 'group' || !group || !adopt) return { name: null, colour: null };
  const name = cleanProjectName(group.title ?? '', PROJECT_NAME_MAX);
  return { name: name || null, colour: isColour(group.colour) ? group.colour : null };
};

/** The rows of the tabs read (§4.6) for the source, ticked by the person or by the source's default. */
export const projectFromOpenTabsRows = (
  input: ProjectFromOpenTabsInput,
  source: ProjectFromOpenTabsSource,
): { rows: ProjectFromOpenTabsRow[]; cannot: number; full: boolean } => {
  if (source === 'tab') {
    const link = tabLink(input);
    if (!link || !input.tab) return { rows: [], cannot: 0, full: false };
    const name = projectOpenTabName(link.title, link.url);
    return {
      rows: [
        {
          tabId: input.tab.id,
          window: 1,
          url: link.url,
          title: link.title,
          ...(name !== undefined && { name }),
          pinned: input.tab.pinned,
          ...(input.tab.groupId !== NO_GROUP && { group: input.groupTitles?.get(input.tab.groupId) ?? null }),
          ticked: true,
          on: false,
        },
      ],
      cannot: 0,
      full: false,
    };
  }
  const read = input.read;
  if (!read || read.source !== source || !input.tabsHeld) return { rows: [], cannot: 0, full: false };
  // The windows in the order they came, the page's first: numbered 1, 2… — Chrome's ids are never shown.
  const order: number[] = [];
  if (input.window) order.push(input.window.id);
  for (const tab of read.tabs) if (!order.includes(tab.windowId)) order.push(tab.windowId);
  const sorted = [...read.tabs].sort(
    (a, b) => order.indexOf(a.windowId) - order.indexOf(b.windowId) || a.index - b.index,
  );
  let cannot = 0;
  const seen = new Set<string>();
  const candidates: Omit<ProjectFromOpenTabsRow, 'ticked' | 'on' | 'why'>[] = [];
  const repeats = new Set<number>();
  for (const tab of sorted) {
    if (tab.incognito || tab.id === input.self) continue;
    const address = typeof tab.url === 'string' ? readLinkAddress(tab.url, input.own) : null;
    if (!address?.ok) {
      cannot += 1;
      continue;
    }
    if (seen.has(address.url)) repeats.add(tab.id);
    seen.add(address.url);
    const title = tab.title ?? '';
    const name = projectOpenTabName(title, address.url);
    candidates.push({
      tabId: tab.id,
      window: order.indexOf(tab.windowId) + 1,
      url: address.url,
      title,
      ...(name !== undefined && { name }),
      pinned: tab.pinned,
      ...(tab.groupId !== NO_GROUP && source !== 'group' && { group: input.groupTitles?.get(tab.groupId) ?? null }),
    });
  }
  const tickable = candidates.filter(c => !repeats.has(c.tabId));
  const wanted =
    input.ticked ?? new Set(source === 'choose' ? [] : tickable.slice(0, PROJECT_LINKS_MAX).map(c => c.tabId));
  const ticks = new Set(
    tickable
      .filter(c => wanted.has(c.tabId))
      .slice(0, PROJECT_LINKS_MAX)
      .map(c => c.tabId),
  );
  const full = ticks.size >= PROJECT_LINKS_MAX;
  const rows = candidates.map((c): ProjectFromOpenTabsRow => {
    if (repeats.has(c.tabId)) return { ...c, ticked: false, on: false, why: 'same' };
    const ticked = ticks.has(c.tabId);
    return !ticked && full ? { ...c, ticked, on: false, why: 'max' } : { ...c, ticked, on: true };
  });
  return { rows, cannot, full };
};

/** What may become of the tabs for the source (§4.7), each on or off, and the one chosen. */
export const projectFromOpenTabsActions = (
  source: ProjectFromOpenTabsSource,
  state: {
    readonly tabsHeld: boolean;
    readonly groupsOn: boolean;
    /** The group source: it becomes the project's (true), or stays with its project (false). */
    readonly adopt: boolean;
    readonly chosen?: ProjectFromOpenTabsTabs;
    readonly defaults?: ProjectFromOpenTabsDefaults;
  },
): { actions: ProjectFromOpenTabsAction[]; tabs: ProjectFromOpenTabsTabs | null } => {
  const grouping: ProjectFromOpenTabsAction = state.groupsOn
    ? { id: 'group', on: true }
    : { id: 'group', on: false, why: 'groups-off' };
  const all: ProjectFromOpenTabsAction[] = [
    { id: 'leave', on: true },
    grouping,
    { id: 'window', on: true },
    { id: 'close', on: true },
  ];
  let actions: ProjectFromOpenTabsAction[];
  if (source === 'nothing') actions = [];
  else if (source === 'tab') actions = all;
  else if (source === 'group')
    actions = state.adopt
      ? [
          { id: 'leave', on: true, ofGroup: true },
          { id: 'window', on: true, ofGroup: true },
          ...(state.tabsHeld ? [{ id: 'close', on: true } as const] : []),
        ]
      : [{ id: 'leave', on: true }, ...(state.tabsHeld ? [{ id: 'close', on: true } as const] : [])];
  else if (source === 'window') actions = state.tabsHeld ? all : [grouping];
  else actions = state.tabsHeld ? all : [];
  const on = (id: ProjectFromOpenTabsTabs | undefined): id is ProjectFromOpenTabsTabs =>
    id !== undefined && actions.some(a => a.id === id && a.on);
  const fallback: ProjectFromOpenTabsTabs | undefined =
    source === 'group' ? 'leave' : on('group') ? 'group' : on('leave') ? 'leave' : undefined;
  const tabs = on(state.chosen)
    ? state.chosen
    : source !== 'group' && on(state.defaults?.tabs)
      ? state.defaults!.tabs!
      : on(fallback)
        ? fallback
        : null;
  return { actions, tabs };
};

/** Everything the page shows for what it read and what the person chose. */
export const projectFromOpenTabsOffer = (input: ProjectFromOpenTabsInput): ProjectFromOpenTabsOffer => {
  const sources = projectFromOpenTabsSources(input);
  const chosen =
    input.chosen && sources.some(s => s.id === input.chosen && s.on)
      ? input.chosen
      : projectFromOpenTabsDefaultSource(sources, input.group);
  const owner = chosen === 'group' ? (input.group?.owner ?? null) : null;
  const adopt = chosen === 'group' && (owner === null || input.take === true);
  const look = projectFromOpenTabsLook(chosen, input.group, adopt);
  const { rows, cannot, full } = projectFromOpenTabsRows(input, chosen);
  const { actions, tabs } = projectFromOpenTabsActions(chosen, {
    tabsHeld: input.tabsHeld,
    groupsOn: input.groupsOn,
    adopt,
    ...(input.tabs !== undefined && { chosen: input.tabs }),
    ...(input.defaults !== undefined && { defaults: input.defaults }),
  });
  const shows = chosen === 'group' || chosen === 'window' || chosen === 'choose' ? chosen : null;
  return { sources, chosen, owner, adopt, ...look, rows, cannot, full, shows, actions, tabs };
};

/** Whether `tabs` goes back now (§4.5): asked here or left over, «Recently closed» off, no other page reading. */
export const projectFromOpenTabsRelease = (state: {
  /** This page asked for it: `request` said yes, `contains` said no before the click. */
  readonly askedHere: boolean;
  /** Held when the page opened while «Recently closed» was off — left over from before. */
  readonly heldAtOpen: boolean;
  readonly recentlyClosedOn: boolean;
  /** Another «New project» page holds a list now. */
  readonly othersReading: boolean;
}): boolean => (state.askedHere || state.heldAtOpen) && !state.recentlyClosedOn && !state.othersReading;
