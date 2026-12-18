/**
 * What the toolbar menu offers to save of the tab it was opened on (project-add-open-tab §4.5, §4.6): with `activeTab`
 * held, the menu knows that one tab's address and title, and offers to keep it as a link of a project (task 2's list).
 * Every decision is here, in one function over what the menu read when it opened — no `chrome`, no DOM, no React: the
 * popup loads it (Check 16) and the tests run it as a table.
 *
 *   which address   task 2's `readLinkAddress` decides: an http(s) page is kept as it normalises it; our own pages,
 *                   chrome:, file:, about:, data:, view-source:, another extension's page — nothing; an http(s) address
 *                   it refuses (a user name and a password in it, too long) — one disabled row says it cannot be saved
 *   which tab       only with `activeTab` held (an address Chrome gives for `tabs`, the start page's «Recently closed»,
 *                   is never used); never in an incognito window; never a tab still loading its first page (no `url`)
 *   which projects  groups off (or no answer from task 3): the newest recent projects; groups on: task 3's «Add this tab
 *                   to …» saves too (its projects get a state here), and this module's rows are the project of the
 *                   tab's group first, then the recent ones task 3 does not name — PROJECT_OPEN_TAB_SAVE_MAX at most
 *   each project    `save`; `saved` (the address is in its list already); `full` (its list holds PROJECT_LINKS_MAX)
 *
 * Only relative imports of plain modules: task 2's address rule and limits, task 3's answer's type.
 */
import { readLinkAddress } from '../projectLinks/address';
import { PROJECT_LINKS_MAX } from '../projectLinks/store';
import type { ProjectLink } from '../projectLinks/store';
import type { ProjectTabGroupMenuAnswer } from '../projectTabGroup/wire';

/** Save-only rows at most (project-add-open-tab §4.6): the menu is no project picker. */
export const PROJECT_OPEN_TAB_SAVE_MAX = 5;

/** The tab the menu was opened on, as the popup's tabs.query gave it: only these four fields are read. */
export interface ProjectOpenTabTab {
  readonly id: number;
  readonly url?: string;
  readonly title?: string;
  readonly incognito: boolean;
}

export interface ProjectOpenTabInput {
  /** `activeTab` held now. */
  readonly saving: boolean;
  readonly tab: ProjectOpenTabTab | null;
  /** The start of our own pages' addresses (chrome.runtime.getURL('')), or null. */
  readonly own: string | null;
  /** projects.recent, newest first. */
  readonly recent: readonly { readonly id: string; readonly name: string }[];
  /** Task 3's answer about this tab (projectTabGroup/menu), or null when nothing answered. */
  readonly groups: ProjectTabGroupMenuAnswer | null;
  /** The links of the projects the rows name; a project not here counts as having none. */
  readonly links: ReadonlyMap<string, readonly ProjectLink[]>;
}

/** save: the item saves; saved: the address is in the project's Links already; full: the list holds 50. */
export type ProjectOpenTabState = 'save' | 'saved' | 'full';

export interface ProjectOpenTabRow {
  readonly id: string;
  readonly name: string;
  /** The project's mark as task 3 answered it; absent — the popup makes it. */
  readonly icon?: string;
  readonly state: ProjectOpenTabState;
}

export interface ProjectOpenTabOffer {
  /** What the tab would be saved as; null — nothing of this tab can be saved (or saving is off). */
  readonly link: { readonly tabId: number; readonly url: string; readonly name?: string } | null;
  /** An http(s) address task 2 refuses (credentials, too-long): one disabled row says it cannot be saved. */
  readonly cannot: boolean;
  /** For each project of task 3's «Add this tab to …»: whether that item saves too. */
  readonly withGroup: ReadonlyMap<string, ProjectOpenTabState>;
  /** This task's rows, in order: the project of the tab's group first, then the recent ones; at most the max. */
  readonly rows: readonly ProjectOpenTabRow[];
  /** The projects whose lists and marks the popup needs (rows and task 3's projects), each once. */
  readonly named: readonly string[];
}

const NOTHING: ProjectOpenTabOffer = { link: null, cannot: false, withGroup: new Map(), rows: [], named: [] };

/** An address the person would expect to see refused rather than ignored: one of the web's. */
const WEB = /^https?:/i;
const SCHEME = /^https?:\/\//i;

/**
 * The name to give `ProjectLinks.add`: the page's title, unless it is empty or just the address — with or without its
 * scheme, as Chrome names a tab of a page without a `<title>` —, when task 2's name made from the address is shorter
 * and has no query. The title is passed as it is: `add` cleans and cuts it.
 */
export const projectOpenTabName = (title: string | undefined, url: string): string | undefined => {
  const said = title?.trim();
  if (!said) return undefined;
  const bare = url.replace(SCHEME, '');
  return said === url || said === bare || said === bare.replace(/\/$/, '') ? undefined : title;
};

/**
 * What saving the address would be for a project whose list is `list`: `saved` wins over `full` (the address is there,
 * whatever the count). The menu's rows and its list of every project (popup-all-projects) read it.
 */
export const projectOpenTabState = (list: readonly ProjectLink[], url: string): ProjectOpenTabState => {
  if (list.some(l => l.url === url)) return 'saved';
  return list.length >= PROJECT_LINKS_MAX ? 'full' : 'save';
};

export const projectOpenTabOffer = (input: ProjectOpenTabInput): ProjectOpenTabOffer => {
  const { tab } = input;
  if (!input.saving || !tab || tab.incognito || typeof tab.url !== 'string' || !tab.url) return NOTHING;
  const read = readLinkAddress(tab.url, input.own);
  if (!read.ok)
    return (read.reason === 'credentials' || read.reason === 'too-long') && WEB.test(tab.url)
      ? { ...NOTHING, cannot: true }
      : NOTHING;
  const name = projectOpenTabName(tab.title, read.url);
  const link = { tabId: tab.id, url: read.url, ...(name !== undefined && { name }) };
  const stateOf = (project: string): ProjectOpenTabState =>
    projectOpenTabState(input.links.get(project) ?? [], link.url);

  const { groups } = input;
  const grouped = groups?.on === true && !groups.ownProject ? groups : null;
  const withGroup = new Map((grouped?.projects ?? []).map(p => [p.id, stateOf(p.id)] as const));
  const rows: ProjectOpenTabRow[] = [];
  const taken = new Set(withGroup.keys());
  const put = (project: { id: string; name: string; icon?: string }): void => {
    if (taken.has(project.id) || rows.length >= PROJECT_OPEN_TAB_SAVE_MAX) return;
    taken.add(project.id);
    rows.push({
      id: project.id,
      name: project.name,
      ...(project.icon !== undefined && { icon: project.icon }),
      state: stateOf(project.id),
    });
  };
  if (grouped?.current) put(grouped.current);
  for (const project of input.recent) put({ id: project.id, name: project.name });
  return {
    link,
    cannot: false,
    withGroup,
    rows,
    named: [...new Set([...rows.map(r => r.id), ...withGroup.keys()])],
  };
};
