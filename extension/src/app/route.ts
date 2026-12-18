/**
 * The main page's address: one hash per section and per tool (roadmap 1B: `#/tools/json`), so a section can be
 * bookmarked, reloaded and opened from elsewhere. The page is also the browser's New Tab page: a new tab opens it with
 * no hash, which is the start page (public/route-boot.js may first turn it into the last opened tool). On a new tab
 * the address bar stays empty however the hash changes (a same-document navigation keeps Chrome's New Tab address).
 *
 * The Projects section has three depths (the companion's specification §8.4): `#/projects` — the projects;
 * `#/projects/<id>` — one project; `#/projects/<id>/<path, URL-encoded>` — a file open in it. A project's id is `p_` and
 * base32 — a companion's folder the project became — or `e_` and ten base32 characters — a project made here
 * (src/projects/projectId.ts), so `scratches`, `files`, `open`, `images` and `new` are never one. A project with several
 * folders shows one at a time (project-parts §4.3): `#/projects/<id>~<folder's id>[/<path>]` names the folder (`~` is
 * no character of an id); a project with one folder never has it written. `#/projects/new` is the page that makes a
 * project (project-entity); `#/projects/new?tab=<n>&window=<n>&group=<n>` names what was open where it was asked for
 * (project-from-open-tabs §4.1) — Chrome's ids of a tab, a window and a group for this session, never an address or a
 * title (the page's address is in the browser's history); anything else after the `?` is not read. A scratch file
 * (D34) is
 * `#/projects/scratches/<id>`. A file
 * opened from the system (D42) is `#/projects/files/<the companion's id>`; `#/projects/open/<token>` is how the companion
 * sends a new tab to a file that waits — the page takes the token, removes it from the address at once and redeems it
 * once (`routeHash` never writes a token back). An image opened from a path in the terminal (step 22) is
 * `#/projects/images/<id>` — the companion's id of it, `i_` and ten base32 characters; unlike a token it stays in the
 * address, so a reload reads the image again while the companion remembers it. `#/projects/<id>?reveal=<path>[&home=
 * <project>]` (D102, «Show in Projects» from the terminal) asks the page to show a path of the folder `<id>` in the tree
 * — once: the page takes it off the address at once (`routeHash` never writes it back), and picks the project that
 * shows it (`home` when it holds the folder). The address only shows: nothing is
 * written, committed or asked for from an address — a token only says «ask the companion». `#/review` (the section's
 * former stub) opens Projects.
 *
 * The Terminal section is `#/terminal`; `#/terminal/<n>` names the workspace's tab `n` (1 to `MAX_TERMINAL_TABS`),
 * which the terminal page selects — and the section writes the tab back when the person picks another one.
 * `#/terminal/sessions` is the sessions' place (step 23: every session the companion has, those without a view among
 * them), never a tab. Anything else after it is the section alone. The address opens no shell and names no folder.
 *
 * Settings has two depths: `#/settings/<area>` — one of its tabs (app/settings/catalog.ts); `#/settings/<area>/<id>` —
 * a setting in it, which the page scrolls to and marks for a moment, then takes off the address. `#/settings` opens the
 * tab chosen last, or the first.
 *
 * Pro is a page of its own at the level of Settings (pro-page): `#/pro` — the plans, what Pro includes, the licence;
 * `#/pro/plans` — the same page asked for by a «Pro» entry, which loads the plans at once and takes `plans` off the
 * address (src/plans/wanted.ts). The former addresses under Settings lead there: `#/settings/plan/plans` to
 * `#/pro/plans`, `#/settings/plan` and anything else under it to `#/pro` (the app writes the new address back).
 */
import { isFolderId, isProjectId } from '@src/projects/projectId';
import { BARE_FLAG, OPTIONS_FLAG, hasFlag } from '@src/shared/pages';
import { isRevealPath } from '@src/shared/projectReveal';
import { useSyncExternalStore } from 'react';

export type SectionId = 'start' | 'settings' | 'compare' | 'tools' | 'projects' | 'terminal' | 'history' | 'pro';

export interface Route {
  section: SectionId;
  /** The tool's id in the tools section. */
  tool?: string;
  /** The project's id in the Projects section. */
  project?: string;
  /** The project's folder shown (`#/projects/<id>~<folder>`, project-parts): one of a project with several folders. */
  folder?: string;
  /** The Projects section: the page that makes a project (`#/projects/new`). */
  newProject?: true;
  /** That page: the ids of what was open where it was asked for (`?tab=…&window=…&group=…`); absent — none. */
  newProjectFrom?: NewProjectFrom;
  /** The file open in that project: a path inside it. */
  path?: string;
  /** The scratch file open in the Projects section (D34): its id. */
  scratch?: string;
  /** A file opened from the system, open in the Projects section (D42): the companion's id of it. */
  file?: string;
  /** A one-time token of a file that waits to be opened (D42): taken from the address and redeemed once. */
  open?: string;
  /** An image opened from a path in the terminal (step 22): the companion's id of it, kept in the address. */
  image?: string;
  /** Settings: the tab (`general`, `editor`, …). */
  area?: string;
  /** Settings: a setting in that tab, to scroll to and mark. */
  setting?: string;
  /** The Terminal section: the workspace's tab the address names (1-based). */
  tab?: number;
  /** The Terminal section: its place of the sessions (`#/terminal/sessions`) in place of the workspace. */
  place?: TerminalPlace;
  /** Pro: a «Pro» entry asked for the plans (`#/pro/plans`); the page loads them and takes this off the address. */
  plans?: true;
  /**
   * The Projects section (D102): a path of the folder `project` to show in the tree, once — and the project whose
   * terminal panel asked (`home`). Taken off the address at once; never written back.
   */
  reveal?: { path: string; home?: string };
}

/** Chrome's ids of what was open where «New project» was asked for: a tab, its window, its group (§4.1). */
export interface NewProjectFrom {
  tab?: number;
  window?: number;
  group?: number;
}

/** The parameters of `#/projects/new` read, in the order they are written. */
const NEW_PROJECT_FROM = ['tab', 'window', 'group'] as const;
/** An id of Chrome's in the address: a whole number without a leading zero. */
const CHROME_ID = /^(0|[1-9][0-9]{0,15})$/;

/** The ids after `#/projects/new?`; a bad value is as none, anything else is not read. */
const newProjectFromOf = (query: string): NewProjectFrom | undefined => {
  const params = new URLSearchParams(query);
  const from: NewProjectFrom = {};
  for (const name of NEW_PROJECT_FROM) {
    const value = params.get(name);
    if (value !== null && CHROME_ID.test(value) && Number.isSafeInteger(Number(value))) from[name] = Number(value);
  }
  return Object.keys(from).length > 0 ? from : undefined;
};

/** The second part of the Pro page's address when a «Pro» entry asks for the plans. */
const PLANS = 'plans';
/** Settings' former tab of the licence and the plans: its addresses lead to the Pro page. */
const FORMER_PRO_AREA = 'plan';

/** The Terminal section's places besides its workspace. */
export type TerminalPlace = 'sessions';
/** The word of the sessions' place in the address. */
const SESSIONS_PLACE = 'sessions';

/** The second part of a scratch's address: `#/projects/scratches/<id>`. */
const SCRATCHES = 'scratches';
/** The second part of an opened file's address and of a waiting file's token. */
const FILES = 'files';
const OPEN = 'open';
/** What a token looks like (the companion's contract): 32 lowercase hexadecimal characters; anything else is not taken. */
const TOKEN = /^[0-9a-f]{32}$/;
/** The second part of an image's address (step 22). */
const IMAGES = 'images';
/** The second part of the new project's address: `#/projects/new`, a query after it the page's own. */
const NEW = 'new';
/** What an image's id looks like (the companion's contract): `i_` and ten base32 characters; anything else is not taken. */
const IMAGE_ID = /^i_[a-z2-7]{10}$/;
/** What a settings tab's id or a setting's id looks like (app/settings/catalog.ts); anything else is not taken. */
const SETTINGS_WORD = /^[a-z][a-z0-9-]*$/;
/** The most tabs the terminal's workspace holds (the module's MAX_TABS). */
export const MAX_TERMINAL_TABS = 32;
/** A tab's number in the address: a whole number without a leading zero. */
const TAB = /^[1-9][0-9]?$/;

export const DEFAULT_ROUTE: Route = { section: 'start' };

const SECTIONS: readonly SectionId[] = [
  'start',
  'settings',
  'compare',
  'tools',
  'projects',
  'terminal',
  'history',
  'pro',
];

const decoded = (part: string): string | undefined => {
  try {
    return decodeURIComponent(part) || undefined;
  } catch {
    return undefined;
  }
};

/** `reveal=<path>&home=<project>` of a project's address (D102); a bad path is none, a bad `home` is left out. */
const revealOf = (query: string): Route['reveal'] => {
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(query);
  } catch {
    return undefined;
  }
  const path = params.get('reveal');
  if (path === null || !isRevealPath(path)) return undefined;
  const home = params.get('home');
  return { path, ...(home !== null && isProjectId(home) && { home }) };
};

export const parseRoute = (hash: string): Route => {
  const [section, tool, ...rest] = hash.replace(/^#\/?/, '').split('/');
  if (section === 'tools') return tool ? { section, tool } : { section };
  if (section === 'review') return { section: 'projects' };
  if (section === 'pro') return tool === PLANS && rest.length === 0 ? { section, plans: true } : { section };
  if (section === 'settings' && tool === FORMER_PRO_AREA)
    return rest.length === 1 && rest[0] === PLANS ? { section: 'pro', plans: true } : { section: 'pro' };
  if (section === 'settings') {
    const area = tool && SETTINGS_WORD.test(tool) ? tool : undefined;
    const setting = area && rest.length === 1 && SETTINGS_WORD.test(rest[0]!) ? rest[0] : undefined;
    return { section, ...(area && { area }), ...(setting && { setting }) };
  }
  if (section === 'projects') {
    if (tool === SCRATCHES || tool === FILES) {
      const id = rest[0] ? decoded(rest[0]) : undefined;
      return id ? { section, [tool === FILES ? 'file' : 'scratch']: id } : { section };
    }
    if (tool === OPEN) return rest.length === 1 && TOKEN.test(rest[0]!) ? { section, open: rest[0] } : { section };
    if (tool === IMAGES)
      return rest.length === 1 && IMAGE_ID.test(rest[0]!) ? { section, image: rest[0] } : { section };
    if (tool !== undefined && tool.split('?')[0] === NEW) {
      const from = tool.includes('?') ? newProjectFromOf(tool.slice(tool.indexOf('?') + 1)) : undefined;
      return { section, newProject: true, ...(from && { newProjectFrom: from }) };
    }
    // `?reveal=…&home=…` after a folder's id, with no path (D102): read, never written.
    const asked = tool?.indexOf('?') ?? -1;
    const reveal = asked >= 0 && rest.length === 0 ? revealOf(tool!.slice(asked + 1)) : undefined;
    const place = tool ? decoded(asked >= 0 ? tool.slice(0, asked) : tool) : undefined;
    const path = place && rest.length ? decoded(rest.join('/')) : undefined;
    // `<project>~<folder>`: one folder of the project; a `~` before anything else is part of an id no project has.
    const [id, folder, more] = place?.split('~') ?? [];
    const named = !!id && folder !== undefined && more === undefined && isFolderId(folder);
    const project = named ? id : place;
    return {
      section,
      ...(project && { project }),
      ...(named && { folder }),
      ...(path && { path }),
      ...(project && reveal && { reveal }),
    };
  }
  if (section === 'terminal') {
    if (tool === SESSIONS_PLACE && rest.length === 0) return { section, place: 'sessions' };
    const tab = tool !== undefined && rest.length === 0 && TAB.test(tool) ? Number(tool) : 0;
    return tab >= 1 && tab <= MAX_TERMINAL_TABS ? { section, tab } : { section };
  }
  if (SECTIONS.includes(section as SectionId)) return { section: section as SectionId };
  return DEFAULT_ROUTE;
};

export const routeHash = (route: Route): string => {
  if (route.section === 'tools' && route.tool) return `#/tools/${route.tool}`;
  if (route.section === 'settings' && route.area)
    return `#/settings/${route.area}${route.setting ? `/${route.setting}` : ''}`;
  if (route.section === 'projects' && route.scratch)
    return `#/projects/${SCRATCHES}/${encodeURIComponent(route.scratch)}`;
  if (route.section === 'projects' && route.file) return `#/projects/${FILES}/${encodeURIComponent(route.file)}`;
  if (route.section === 'projects' && route.image) return `#/projects/${IMAGES}/${route.image}`;
  if (route.section === 'projects' && route.newProject) {
    const from = route.newProjectFrom;
    const query = NEW_PROJECT_FROM.flatMap(name =>
      from?.[name] !== undefined && Number.isSafeInteger(from[name]) && from[name]! >= 0
        ? [`${name}=${from[name]}`]
        : [],
    );
    return `#/projects/${NEW}${query.length > 0 ? `?${query.join('&')}` : ''}`;
  }
  if (route.section === 'projects' && route.project) {
    const folder = route.folder ? `~${encodeURIComponent(route.folder)}` : '';
    const project = `#/projects/${encodeURIComponent(route.project)}${folder}`;
    return route.path ? `${project}/${encodeURIComponent(route.path)}` : project;
  }
  if (route.section === 'pro' && route.plans) return `#/pro/${PLANS}`;
  if (route.section === 'terminal' && route.place) return `#/terminal/${SESSIONS_PLACE}`;
  if (route.section === 'terminal' && route.tab) return `#/terminal/${route.tab}`;
  return `#/${route.section}`;
};

const subscribe = (onChange: () => void): (() => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};

export const useRoute = (): Route => {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return parseRoute(hash);
};

/** Goes to a route in this tab (a hash change: same document, no reload). */
export const go = (hash: string): void => {
  window.location.hash = hash;
};

/** Shows another route in place of this one: no new entry in the tab's history (a tab of Settings, say). */
export const replaceRoute = (hash: string): void => {
  if (window.location.hash === hash) return;
  window.history.replaceState(window.history.state, '', hash);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
};

/**
 * Is this the address a new tab opens — the main page with no route and no query? (Where the build is the New Tab
 * page; elsewhere nothing opens it so.) A page opened by its address on a route is never treated as a new tab.
 */
export const isNewTabLoad = (at: Pick<Location, 'hash' | 'search'>): boolean =>
  ['', '#', '#/'].includes(at.hash) && at.search === '';

/** Does the address ask for the route without the app's frame (the options page in Chrome's dialog, src/options)? */
export const isBare = (search: string): boolean => hasFlag(search, BARE_FLAG);

/**
 * The address without the options flag, when the options page has gone to another route — or null when it stays as
 * it is. Chrome finds an open options page by its address without the hash, and would bring that tab forward on the
 * other route instead of opening the settings (probe, docs/research/new-tab-probe.md §11).
 */
export const addressLeavingOptions = (
  at: Pick<Location, 'pathname' | 'search' | 'hash'>,
  route: Route,
): string | null => {
  if (route.section === 'settings' || !hasFlag(at.search, OPTIONS_FLAG)) return null;
  const query = new URLSearchParams(at.search);
  query.delete(OPTIONS_FLAG);
  const rest = query.toString();
  return `${at.pathname}${rest ? `?${rest}` : ''}${at.hash}`;
};
