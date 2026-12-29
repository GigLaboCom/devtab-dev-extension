/**
 * Messages between the main page's Terminal section (app/sections/TerminalPage.tsx) and the terminal page in its iframe
 * (src/terminal/; same origin: the extension's). Each side takes a message only from the other — the frame's window, or
 * the parent — of its own origin, and only in the shapes below; anything else is dropped.
 *
 * The section tells the page where the address points (`terminal/route`: a tab of the workspace, or none), runs the
 * terminal's commands of the palette and the main page's keys on it (`terminal/command`), says which of the main page's
 * keys the page hands up instead of keeping (`terminal/keys`, the shell's `FrameKeys`), gives it the keyboard when
 * the section opens (`terminal/focus`) and says whether the section is shown or kept hidden (`terminal/shown`). The
 * page hands those keys up (`terminal/shortcut`), says the workspace's tab
 * changed (`terminal/route`: the section shows it in the address without a new entry), that something happened while
 * the Chrome tab is in the background, and how many of its panes need attention (`terminal/attention`), asks the
 * section to go to another place — Projects, a tab of Settings or the section itself, nothing else
 * (`terminal/navigate`) —, names the commands it offers now (`terminal/offers`), asks for an onboarding of the main
 * page — the terminal's introduction again, or the companion's for the terminal (`terminal/onboarding`) — and says
 * what it last learned of the companion (`terminal/seen`; it also keeps that in chrome.storage.local,
 * `terminalLastSeen`, for the sidebar of every page). The terminal's introduction's «Open the terminal» gives it the
 * keyboard with a shell to type in (`terminal/focus` with `open`). A project's terminal panel asks its Projects page to show a
 * path of its folder in the tree (`terminal/reveal`, D102: «Show in Projects» without a new tab); elsewhere «Show in
 * Projects» opens a new tab on `projectRevealHash`.
 *
 * The address only shows (F6, D38): a tab number in it selects a tab, never opens a shell or names a folder. The
 * sessions' place (step 23, `#/terminal/sessions`) goes both ways in `terminal/route` too (`place`): the address opens
 * it on the page, and the page opening or leaving it moves the address.
 */
import { isRevealPath } from './projectReveal';
import type { TerminalOffer, TerminalPosition } from '../terminal/backend/types';
import type { KeyChord } from './keys';

export type { KeyChord };

/** The terminal page: the Terminal section's iframe. */
export const TERMINAL_PAGE = 'src/terminal/index.html';

/** A folder's id as the companion gives it (`p_` and base32; the demo's are alike). */
const PROJECT_ID = /^p_[a-z0-9]{1,32}$/;
/** A project's id of the registry (src/projects/projectId.ts): `p_` or `e_` and base32. */
const HOME_ID = /^[pe]_[a-z0-9]{1,32}$/;

/** The key of a folder's view memory (src/projects/projectId.ts `FOLDER_MEMORY_KEY_PATTERN`): shared, or a project's own. */
const MEMORY_KEY = /^(?:([pe]_[a-z0-9]{1,32})~)?(p_[a-z0-9]{1,32})$/;

/**
 * The terminal page as a project's terminal panel (the Projects section): its address names the folder
 * (`?project=<folder's id>`) — its shells start in it, and its workspace and layouts are its own, shared by every
 * project that shows the folder (project-parts §4.11) — and the project on whose page the panel is (`&home=<id>`,
 * project-parts): a notification's «Go to terminal» leads back to that project and the folder. `&memory=<key>`
 * (project-settings §4.11): the key of the folder's memory the layouts are kept under — the project's own copy
 * (`<project>~<folder>`); absent, the folder's id (shared).
 */
export const projectTerminalPage = (folder: string, name?: string, home?: string, memory?: string): string =>
  `${TERMINAL_PAGE}?project=${encodeURIComponent(folder)}${name ? `&name=${encodeURIComponent(name)}` : ''}${
    home ? `&home=${encodeURIComponent(home)}` : ''
  }${memory && memory !== folder ? `&memory=${encodeURIComponent(memory)}` : ''}`;

/**
 * The key a project's terminal page keeps its layouts under (`&memory=`, project-settings §4.11): the key, when it is a
 * folder's memory key of this very folder; otherwise — none said, of another folder, of another form — the folder's id.
 */
export const memoryOfTerminalPage = (search: string, folder: string): string => {
  const memory = new URLSearchParams(search).get('memory');
  const parts = memory === null ? null : MEMORY_KEY.exec(memory);
  return parts && parts[2] === folder ? memory! : folder;
};

/** The project a project's terminal page is shown on (`&home=`), or null: none said (an older page's address). */
export const homeOfTerminalPage = (search: string): string | null => {
  const home = new URLSearchParams(search).get('home');
  return home !== null && HOME_ID.test(home) ? home : null;
};

/**
 * Where a project's terminal page leads back to (a notification's «Go to terminal»): the project it is shown on and the
 * folder — `#/projects/<home>~<folder>` (the page drops the `~` for a project with one folder) —, or, with no project
 * said, the folder's id (the page opens the project the folder's rule gives, project-parts §4.10).
 */
export const projectTerminalHome = (folder: string, home: string | null): string =>
  home ? `#/projects/${home}~${folder}` : `#/projects/${folder}`;

/** The project's name a project's terminal page was given (`&name=`; the other views say where a session is shown). */
export const projectNameOfTerminalPage = (search: string): string | null => {
  const name = new URLSearchParams(search).get('name');
  return name ? name.slice(0, 200) : null;
};

/** The project a terminal page's address names (`?project=`), or null: the Terminal section's page. */
export const projectOfTerminalPage = (search: string): string | null => {
  const project = new URLSearchParams(search).get('project');
  return project !== null && PROJECT_ID.test(project) ? project : null;
};

/** The section's places besides its workspace: the sessions' place (step 23). */
export type TerminalPagePlace = 'sessions';

/** The onboardings the terminal page may ask the main page for: its own introduction, the companion's. */
export type TerminalOnboarding = 'terminal' | 'companion';

/** Main page → terminal page. */
export type ToTerminal =
  /** The address changed: the workspace's tab it names (1-based), or none; or the sessions' place. */
  | { type: 'terminal/route'; tab: number | null; place?: TerminalPagePlace }
  /** A terminal command of the palette, or of a key pressed in the main page. */
  | { type: 'terminal/command'; id: string }
  /** The main page's keys the terminal page hands up instead of keeping. */
  | { type: 'terminal/keys'; keys: KeyChord[] }
  /**
   * The section was opened: the page takes the keyboard. `open` (the terminal's introduction, «Open the terminal»): an
   * empty workspace gets a new terminal first, while the terminal is allowed.
   */
  | { type: 'terminal/focus'; open?: true }
  /** Step 25: the section is shown in its Chrome tab, or kept hidden behind another section (`TerminalKeepAlive`). */
  | { type: 'terminal/shown'; shown: boolean };

/** Terminal page → main page. */
export type FromTerminal =
  /** A key of the main page pressed in the terminal page. */
  | { type: 'terminal/shortcut'; chord: KeyChord }
  /**
   * The workspace's tab changed (1-based), or there is none: the section shows it in the address; or the sessions'
   * place opened (`place`) or was left (a route without it): the address goes there as a new entry.
   */
  | { type: 'terminal/route'; tab: number | null; place?: TerminalPagePlace }
  /**
   * New output or a bell while the Chrome tab is in the background, or no more; step 25: `count`, the panes that need
   * attention (the title shows `({count}) ` while it is above 0).
   */
  | { type: 'terminal/attention'; on: boolean; count?: number }
  /** Go to another place: one of `TERMINAL_NAVIGABLE` only. */
  | { type: 'terminal/navigate'; hash: string }
  /** D102: a project's panel — show this path of the panel's folder in the tree (`""`: the folder itself). */
  | { type: 'terminal/reveal'; path: string }
  /** The terminal commands (`terminal:…`) the page offers now. */
  | { type: 'terminal/offers'; ids: string[] }
  /**
   * An onboarding of the main page: the terminal's introduction again (the help's «Show the introduction again»), or
   * the companion's, for the terminal («Set up the companion» where the terminal needs it).
   */
  | { type: 'terminal/onboarding'; open: TerminalOnboarding }
  /** What the page last learned of the companion's terminal (also kept as `terminalLastSeen`). */
  | ({ type: 'terminal/seen' } & TerminalLastSeen);

/** The places the terminal page may send the section to; the section drops `terminal/navigate` to any other. */
export const TERMINAL_NAVIGABLE: readonly string[] = [
  '#/projects',
  '#/settings/terminal',
  '#/settings/projects',
  // The time limit of sessions without a view (step 23: the sessions' place's «Change it»).
  '#/settings/terminal/terminal-lost-after',
  // Step 25: a notification's «Go to terminal» brings the section back from another one (`TerminalKeepAlive`).
  '#/terminal',
  // The terminal's help: «All shortcuts».
  '#/settings/shortcuts',
  // A Pro notice's «Pro» link (pro-entry): the Pro page, the plans asked for on arrival (src/plans/wanted.ts).
  '#/pro/plans',
];

/**
 * Whether the terminal page may send the section there: one of `TERMINAL_NAVIGABLE`, or a project's place — a project's
 * terminal panel (the Projects section) brings its project back with a notification's «Go to terminal»: a project's id,
 * with one of its folders after `~` (project-parts), or a folder's id.
 */
export const isTerminalNavigable = (hash: string): boolean => {
  if (TERMINAL_NAVIGABLE.includes(hash)) return true;
  if (!hash.startsWith('#/projects/')) return false;
  const [project, folder, more] = hash.slice('#/projects/'.length).split('~');
  return folder === undefined
    ? HOME_ID.test(project!)
    : more === undefined && HOME_ID.test(project!) && PROJECT_ID.test(folder);
};

/** The key of chrome.storage.local the terminal page keeps what it last learned in. */
export const TERMINAL_LAST_SEEN_KEY = 'terminalLastSeen';

/** The terminal's position as the page last saw it (null: none known — no companion, or one without the terminal). */
export interface TerminalLastSeen {
  position: TerminalPosition | null;
  offer: TerminalOffer;
}

const POSITIONS: readonly unknown[] = ['off', 'watch', 'allow'];
const OFFERS: readonly unknown[] = ['none', 'old-companion', 'full'];

const isObject = (data: unknown): data is Record<string, unknown> => typeof data === 'object' && data !== null;
const isTab = (value: unknown): value is number | null =>
  value === null || (Number.isInteger(value) && (value as number) >= 1);
const isPlace = (value: unknown): value is TerminalPagePlace | undefined => value === undefined || value === 'sessions';
const isCommand = (value: unknown): value is string => typeof value === 'string' && value.startsWith('terminal:');
const isChord = (value: unknown): value is KeyChord =>
  isObject(value) &&
  typeof value.key === 'string' &&
  typeof value.mod === 'boolean' &&
  typeof value.shift === 'boolean' &&
  (value.code === undefined || typeof value.code === 'string') &&
  (value.means === undefined || typeof value.means === 'string') &&
  (value.alt === undefined || typeof value.alt === 'boolean') &&
  (value.other === undefined || typeof value.other === 'boolean');

export const isTerminalLastSeen = (data: unknown): data is TerminalLastSeen =>
  isObject(data) && (data.position === null || POSITIONS.includes(data.position)) && OFFERS.includes(data.offer);

export const isToTerminal = (data: unknown): data is ToTerminal => {
  if (!isObject(data)) return false;
  switch (data.type) {
    case 'terminal/route':
      return isTab(data.tab) && isPlace(data.place);
    case 'terminal/command':
      return isCommand(data.id);
    case 'terminal/keys':
      return Array.isArray(data.keys) && data.keys.every(isChord);
    case 'terminal/focus':
      return data.open === undefined || data.open === true;
    case 'terminal/shown':
      return typeof data.shown === 'boolean';
    default:
      return false;
  }
};

export const isFromTerminal = (data: unknown): data is FromTerminal => {
  if (!isObject(data)) return false;
  switch (data.type) {
    case 'terminal/shortcut':
      return isChord(data.chord);
    case 'terminal/route':
      return isTab(data.tab) && isPlace(data.place);
    case 'terminal/attention':
      return (
        typeof data.on === 'boolean' &&
        (data.count === undefined || (Number.isSafeInteger(data.count) && (data.count as number) >= 0))
      );
    case 'terminal/navigate':
      return typeof data.hash === 'string';
    case 'terminal/reveal':
      return isRevealPath(data.path);
    case 'terminal/offers':
      return Array.isArray(data.ids) && data.ids.every(isCommand);
    case 'terminal/onboarding':
      return data.open === 'terminal' || data.open === 'companion';
    case 'terminal/seen':
      return isTerminalLastSeen(data);
    default:
      return false;
  }
};
