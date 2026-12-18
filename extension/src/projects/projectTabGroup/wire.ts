/**
 * What our pages and the toolbar menu say to the service worker about a project's tab group (project-tab-group), over
 * `chrome.runtime.sendMessage`, and what it answers. Every change of the groups happens in the worker's one queue
 * (./keeper.ts): the menu's «Add this tab to {project}» and «Remove from {project}», a link's new tab (./placement.ts),
 * what the menu may offer on the tab it was opened on, a group of Chrome taken as a new project's
 * (`projectTabGroup/adopt`, project-from-open-tabs §8.4: the main page only), and two projects merged on the main page
 * (`projectTabGroup/merge`, project-parts §4.12, ./merge.ts). A tab and a group are named by their ids alone: nothing
 * of an address or a title crosses.
 *
 * Types, checks and the rule a project's name is shown by: the worker, the menu and the main page import it, and it
 * imports nothing that runs but the project's id's pattern (../projectId.ts).
 */
import { isProjectId } from '../projectId';

/** What became of a change asked for; `merged` — one project's groups became another's (project-parts §4.12). */
export type ProjectTabGroupDid = 'grouped' | 'ungrouped' | 'merged' | 'off' | 'gone' | 'failed';

/**
 * What became of a group asked to be taken as a project's (project-from-open-tabs §4.4): `adopted` — it is the
 * project's now; `off` — groups are off, or the project's name is not known yet; `gone` — no such group; `taken` — it is
 * another project's and taking it was not asked for.
 */
export type ProjectTabGroupAdoptDid = 'adopted' | 'off' | 'gone' | 'taken' | 'failed';

export type ProjectTabGroupRequest =
  | { type: 'projectTabGroup/menu'; v: 1; tabId: number }
  | { type: 'projectTabGroup/add'; v: 1; tabId: number; project: string }
  | { type: 'projectTabGroup/remove'; v: 1; tabId: number }
  | { type: 'projectTabGroup/place'; v: 1; tabId: number; project: string; page: number | null }
  | { type: 'projectTabGroup/adopt'; v: 1; groupId: number; project: string; take?: true }
  /** Two projects merged (project-parts §4.12): `from`'s groups become `into`'s. From the main page only. */
  | { type: 'projectTabGroup/merge'; v: 1; from: string; into: string };

/** A project as the menu shows it: its name, and the address of its mark's icon in the package. */
export interface ProjectTabGroupMenuEntry {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
}

export type ProjectTabGroupMenuAnswer =
  | { v: 1; on: false }
  | {
      v: 1;
      on: true;
      /** The tab is a project's own page: its group follows its address, the menu offers nothing. */
      ownProject: boolean;
      /** The project of the group the tab stands in, or null. */
      current: ProjectTabGroupMenuEntry | null;
      /** The projects whose groups are in the tab's window, the tab's own project aside, in the strip's order. */
      projects: ProjectTabGroupMenuEntry[];
    };

export type ProjectTabGroupAnswer = { v: 1; did: ProjectTabGroupDid | 'refused' };

export type ProjectTabGroupAdoptAnswer = { v: 1; did: ProjectTabGroupAdoptDid | 'refused' };

/** The messages' types, each one of the worker's. */
export const PROJECT_TAB_GROUP_MESSAGES = [
  'projectTabGroup/menu',
  'projectTabGroup/add',
  'projectTabGroup/remove',
  'projectTabGroup/place',
  'projectTabGroup/adopt',
  'projectTabGroup/merge',
] as const;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isTabId = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;

/** One of the worker's messages by its type — whatever else it holds: such a message is answered, refused or not. */
export const isProjectTabGroupMessage = (raw: unknown): raw is { type: (typeof PROJECT_TAB_GROUP_MESSAGES)[number] } =>
  isObject(raw) && (PROJECT_TAB_GROUP_MESSAGES as readonly unknown[]).includes(raw.type);

/**
 * A request the worker carries out: its type, its version, a tab's id (a group's for `adopt`, and `take` only as
 * `true`), and a project's id where it takes one — or, for a merge, the two projects' ids (no tab).
 */
export const isProjectTabGroupRequest = (raw: unknown): raw is ProjectTabGroupRequest => {
  if (!isProjectTabGroupMessage(raw)) return false;
  const message = raw as Record<string, unknown>;
  if (message.v !== 1) return false;
  if (message.type === 'projectTabGroup/adopt')
    return (
      isTabId(message.groupId) && isProjectId(message.project) && (message.take === undefined || message.take === true)
    );
  if (message.type === 'projectTabGroup/merge')
    return isProjectId(message.from) && isProjectId(message.into) && message.from !== message.into;
  if (!isTabId(message.tabId)) return false;
  switch (message.type) {
    case 'projectTabGroup/menu':
    case 'projectTabGroup/remove':
      return true;
    case 'projectTabGroup/add':
      return isProjectId(message.project);
    case 'projectTabGroup/place':
      return isProjectId(message.project) && (message.page === null || isTabId(message.page));
    default:
      return false;
  }
};

const isEntry = (value: unknown): value is ProjectTabGroupMenuEntry =>
  isObject(value) && isProjectId(value.id) && typeof value.name === 'string' && typeof value.icon === 'string';

/** The worker's answer to `projectTabGroup/menu`, as the menu reads it: anything else is no answer. */
export const isProjectTabGroupMenuAnswer = (raw: unknown): raw is ProjectTabGroupMenuAnswer =>
  isObject(raw) &&
  raw.v === 1 &&
  (raw.on === false ||
    (raw.on === true &&
      typeof raw.ownProject === 'boolean' &&
      (raw.current === null || isEntry(raw.current)) &&
      Array.isArray(raw.projects) &&
      raw.projects.every(isEntry)));

const DID: readonly unknown[] = ['grouped', 'ungrouped', 'merged', 'off', 'gone', 'failed', 'refused'];

/** The worker's answer to a change, as a page reads it. */
export const isProjectTabGroupAnswer = (raw: unknown): raw is ProjectTabGroupAnswer =>
  isObject(raw) && raw.v === 1 && DID.includes(raw.did);

const ADOPT_DID: readonly unknown[] = ['adopted', 'off', 'gone', 'taken', 'failed', 'refused'];

/** The worker's answer to `projectTabGroup/adopt`, as the page reads it. */
export const isProjectTabGroupAdoptAnswer = (raw: unknown): raw is ProjectTabGroupAdoptAnswer =>
  isObject(raw) && raw.v === 1 && ADOPT_DID.includes(raw.did);

/** Our main page's address in the package. */
const MAIN_PAGE = 'src/app/index.html';

/**
 * Our main page or our toolbar menu (`popup`: the chosen toolbar button's page, src/toolbar — none when the button has
 * no menu): the same extension, and the page's address without its query and fragment. The editor page, the terminal
 * page, a website, another extension: no. `adopt` is heard from the main page only (the worker passes no `popup`).
 */
export const projectTabGroupSender = (
  sender: chrome.runtime.MessageSender,
  runtime: Pick<typeof chrome.runtime, 'id' | 'getURL'>,
  popup?: string,
): boolean => {
  if (!sender || sender.id !== runtime.id || typeof sender.url !== 'string') return false;
  const page = sender.url.split(/[?#]/, 1)[0];
  return page === runtime.getURL(MAIN_PAGE) || (popup !== undefined && page === runtime.getURL(popup));
};

/**
 * The group's title, and a project's name in the toolbar menu: the project's name as it is, control characters shown
 * as symbols — U+0000–U+001F as U+2400 and on (the tab and the new line too: a group's title has no room for them),
 * U+007F as ␡, U+0080–U+009F as �. No letter, no emoji, no product's name; not cut — Chrome cuts a long one.
 */
export const projectTabGroupTitle = (name: string): string =>
  // eslint-disable-next-line no-control-regex
  name.replace(/[\u0000-\u001f\u007f-\u009f]/g, c => {
    const code = c.charCodeAt(0);
    return code < 0x20 ? String.fromCharCode(0x2400 + code) : code === 0x7f ? '␡' : '�';
  });
