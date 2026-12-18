/**
 * Seam `ProjectLinks` (project-links) — a project's list of links: other sites' pages that belong to the project's
 * work (an issue in a tracker, a build, a design), each kept as an address with a name, in the order the person gave.
 * The person gives every address (typed, pasted, dropped); nothing is looked for, nothing is asked of the site.
 *
 * Here: the link's type, the limits, the seam and the pure operations on a list, which every implementation runs
 * (./storage.ts: chrome.storage.local `projects.links.<id>` — one record a project, each change under a Web Lock of
 * its project — and the page's memory). Nothing here opens a tab: that is ./open.ts, and only it. A refusal is an
 * answer, never a rejected promise.
 *
 * Pure: no DOM, no `chrome`, no React — the toolbar's menu and the worker may use it as the pages do.
 */
import {
  PROJECT_LINKS_MAX,
  PROJECT_LINK_ADDRESS_MAX,
  PROJECT_LINK_NAME_MAX,
  PROJECT_LINKS_TEXT_MAX,
  cleanLinkName,
  defaultLinkName,
  readLinkAddress,
} from './address';
import { isProjectId } from '../projectId';
import type { LinkAddressRefusal } from './address';

export { PROJECT_LINKS_MAX, PROJECT_LINK_ADDRESS_MAX, PROJECT_LINK_NAME_MAX, PROJECT_LINKS_TEXT_MAX };

/** chrome.storage.local: a project's links are kept under this and the project's id. */
export const PROJECT_LINKS_PREFIX = 'projects.links.';
/** The record's version. A record of another one is not read and never written over. */
export const PROJECT_LINKS_VERSION = 1;
/**
 * «Open all» asks first from this many tabs to open: the built-in of the section's «Ask before opening this many tabs
 * at once» (project-settings, ../projectSettings/settings.ts `PROJECT_ASK_AT_BUILT_IN`), which the list follows.
 */
export const PROJECT_LINKS_OPEN_ALL_ASK = 15;
/** A link's id: `l_` and ten base32 characters. */
export const PROJECT_LINK_ID = /^l_[a-z2-7]{10}$/;

/** A project's link: something that belongs to the project but is not the extension's — an address with a name. */
export interface ProjectLink {
  readonly id: string;
  readonly name: string;
  /** An http(s) address, as `readLinkAddress` normalised it. */
  readonly url: string;
}

/** What the person (or another part of the extension) gives to make a link. */
export interface NewProjectLink {
  /** As given: `readLinkAddress` decides. */
  readonly url: string;
  /** As given: cleaned and cut; absent or empty — the name made from the address. */
  readonly name?: string;
}

export type ProjectLinkRefusal =
  | LinkAddressRefusal
  // the list
  | 'duplicate'
  | 'full'
  // the place it is kept
  | 'storage'
  | 'failed';

export interface AddProjectLinksAnswer {
  /** The links made, in the order given. */
  readonly added: readonly ProjectLink[];
  /** What was not made, by its index in the request; `existing` — the link already there (`duplicate`). */
  readonly refused: ReadonlyArray<{ index: number; reason: ProjectLinkRefusal; existing?: ProjectLink }>;
}

export type ChangeProjectLinkAnswer =
  { ok: true; link: ProjectLink } | { ok: false; reason: ProjectLinkRefusal | 'missing' };

export interface ProjectLinks {
  /** Whether what is kept outlives the page (false: the page's memory — tests). */
  readonly keeps: boolean;
  /** The project's links in their order; empty when none, or when the record cannot be read. Never rejects. */
  list(project: string): Promise<ProjectLink[]>;
  /** Adds links at the end, each checked; nothing is opened. One write for all of them. Never rejects. */
  add(project: string, links: readonly NewProjectLink[]): Promise<AddProjectLinksAnswer>;
  /** Changes a link's name, address or both. Never rejects. */
  change(project: string, id: string, patch: { name?: string; url?: string }): Promise<ChangeProjectLinkAnswer>;
  /** Removes a link; what it was and where it stood (for «Undo»), or null when it is not there. Never rejects. */
  remove(project: string, id: string): Promise<{ link: ProjectLink; index: number } | null>;
  /** Puts a removed link back at its place (the same id); false when it cannot be (full, the address there again). */
  restore(project: string, link: ProjectLink, index: number): Promise<boolean>;
  /** Moves a link to the index (clamped). Never rejects. */
  move(project: string, id: string, to: number): Promise<void>;
  /**
   * Takes another project's links in at the end, each with its id (project-parts §4.8: a merge — the tabs remembered
   * for them follow), checked as `add` checks: an address there already is refused (`duplicate`), past the limit
   * `full`; an id there already gets a new one. One write for all of them. Never rejects.
   */
  adopt(project: string, links: readonly ProjectLink[]): Promise<AddProjectLinksAnswer>;
  /** Calls `listener` with the project's list whenever it changes, on any page (the writer's too); returns the undo. */
  watch(project: string, listener: (links: ProjectLink[]) => void): () => void;
}

/** A new link's id: `l_` and ten random base32 characters. */
export const projectLinkId = (random: (bytes: Uint8Array) => Uint8Array = b => crypto.getRandomValues(b)): string => {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz234567';
  return `l_${[...random(new Uint8Array(10))].map(b => alphabet[b % 32]).join('')}`;
};

/** The record's key for a project; null for an id of another shape (no key is built from it). */
export const projectLinksKey = (project: string): string | null =>
  isProjectId(project) ? PROJECT_LINKS_PREFIX + project : null;

/** The name a link gets: the one given, cleaned, or the one made from its address. */
const nameOf = (given: string | undefined, url: string): string =>
  (given === undefined ? '' : cleanLinkName(given)) || defaultLinkName(url);

/**
 * A stored record as this version reads it: its links — each checked again (a record is not trusted), a broken one
 * dropped, the others kept, repeated ids and addresses dropped, at most PROJECT_LINKS_MAX. No record (`undefined`):
 * no links. Null: a record of another version or shape — read as none, and never written over.
 */
export const projectLinksOf = (raw: unknown): ProjectLink[] | null => {
  if (raw === undefined) return [];
  if (typeof raw !== 'object' || raw === null) return null;
  const { version, links } = raw as { version?: unknown; links?: unknown };
  if (version !== PROJECT_LINKS_VERSION) return null;
  if (!Array.isArray(links)) return [];
  const ids = new Set<string>();
  const urls = new Set<string>();
  const out: ProjectLink[] = [];
  for (const entry of links) {
    if (typeof entry !== 'object' || entry === null) continue;
    const { id, name, url } = entry as { id?: unknown; name?: unknown; url?: unknown };
    if (typeof id !== 'string' || !PROJECT_LINK_ID.test(id) || typeof name !== 'string' || typeof url !== 'string')
      continue;
    const read = readLinkAddress(url, null);
    if (!read.ok || ids.has(id) || urls.has(read.url)) continue;
    ids.add(id);
    urls.add(read.url);
    out.push({ id, name: nameOf(name, read.url), url: read.url });
    if (out.length >= PROJECT_LINKS_MAX) break;
  }
  return out;
};

/** The record that keeps these links: nothing but the three fields of each. */
export const projectLinksRecord = (links: readonly ProjectLink[]) => ({
  version: PROJECT_LINKS_VERSION,
  links: links.map(({ id, name, url }) => ({ id, name, url })),
});

/** What an operation makes of a list: the list after it, and its answer. */
export interface ProjectLinksStep<T> {
  readonly list: ProjectLink[];
  readonly answer: T;
}

/** Adds at the end: each address read, a repeated one refused with the link there, the rest past the limit refused. */
export const addProjectLinks = (
  list: readonly ProjectLink[],
  links: readonly NewProjectLink[],
  own: string | null,
  newId: () => string = projectLinkId,
): ProjectLinksStep<AddProjectLinksAnswer> => {
  const next = [...list];
  const added: ProjectLink[] = [];
  const refused: { index: number; reason: ProjectLinkRefusal; existing?: ProjectLink }[] = [];
  links.forEach((given, index) => {
    const read = readLinkAddress(given.url, own);
    if (!read.ok) return void refused.push({ index, reason: read.reason });
    const existing = next.find(l => l.url === read.url);
    if (existing) return void refused.push({ index, reason: 'duplicate', existing });
    if (next.length >= PROJECT_LINKS_MAX) return void refused.push({ index, reason: 'full' });
    let id = newId();
    while (next.some(l => l.id === id)) id = newId();
    const link = { id, name: nameOf(given.name, read.url), url: read.url };
    next.push(link);
    added.push(link);
  });
  return { list: next, answer: { added, refused } };
};

/**
 * Takes links in at the end with their ids (project-parts §4.8): each address read as `add` reads it, a repeated one
 * refused with the link there, the rest past the limit refused; an id the list has already is given a new one.
 */
export const adoptProjectLinks = (
  list: readonly ProjectLink[],
  links: readonly ProjectLink[],
  own: string | null,
  newId: () => string = projectLinkId,
): ProjectLinksStep<AddProjectLinksAnswer> => {
  const next = [...list];
  const added: ProjectLink[] = [];
  const refused: { index: number; reason: ProjectLinkRefusal; existing?: ProjectLink }[] = [];
  links.forEach((given, index) => {
    const read = readLinkAddress(given.url, own);
    if (!read.ok) return void refused.push({ index, reason: read.reason });
    const existing = next.find(l => l.url === read.url);
    if (existing) return void refused.push({ index, reason: 'duplicate', existing });
    if (next.length >= PROJECT_LINKS_MAX) return void refused.push({ index, reason: 'full' });
    let id = PROJECT_LINK_ID.test(given.id) ? given.id : newId();
    while (next.some(l => l.id === id)) id = newId();
    const link = { id, name: nameOf(given.name, read.url), url: read.url };
    next.push(link);
    added.push(link);
  });
  return { list: next, answer: { added, refused } };
};

/**
 * Changes a link: its address read (a repeat of another link's refused, not of its own), its name cleaned — an empty
 * one is the name made from the (new) address; a part not given stays.
 */
export const changeProjectLink = (
  list: readonly ProjectLink[],
  id: string,
  patch: { name?: string; url?: string },
  own: string | null,
): ProjectLinksStep<ChangeProjectLinkAnswer> => {
  const at = list.findIndex(l => l.id === id);
  const was = list[at];
  if (!was) return { list: [...list], answer: { ok: false, reason: 'missing' } };
  let url = was.url;
  if (patch.url !== undefined) {
    const read = readLinkAddress(patch.url, own);
    if (!read.ok) return { list: [...list], answer: { ok: false, reason: read.reason } };
    if (list.some(l => l.id !== id && l.url === read.url))
      return { list: [...list], answer: { ok: false, reason: 'duplicate' } };
    url = read.url;
  }
  const name = patch.name !== undefined ? nameOf(patch.name, url) : was.name;
  const link = { id, name, url };
  return { list: list.map((l, i) => (i === at ? link : l)), answer: { ok: true, link } };
};

/** Removes a link: what it was and where it stood, or null. */
export const removeProjectLink = (
  list: readonly ProjectLink[],
  id: string,
): ProjectLinksStep<{ link: ProjectLink; index: number } | null> => {
  const index = list.findIndex(l => l.id === id);
  const link = list[index];
  if (!link) return { list: [...list], answer: null };
  return { list: list.filter(l => l.id !== id), answer: { link, index } };
};

/** Puts a removed link back where it stood (clamped); not when the list is full, or its id or address is there again. */
export const restoreProjectLink = (
  list: readonly ProjectLink[],
  link: ProjectLink,
  index: number,
): ProjectLinksStep<boolean> => {
  const read = readLinkAddress(link.url, null);
  if (
    !read.ok ||
    !PROJECT_LINK_ID.test(link.id) ||
    list.length >= PROJECT_LINKS_MAX ||
    list.some(l => l.id === link.id || l.url === read.url)
  )
    return { list: [...list], answer: false };
  const next = [...list];
  next.splice(Math.max(0, Math.min(index, next.length)), 0, {
    id: link.id,
    name: nameOf(link.name, read.url),
    url: read.url,
  });
  return { list: next, answer: true };
};

/** Moves a link to the index, clamped at the ends; a link not there changes nothing. */
export const moveProjectLink = (list: readonly ProjectLink[], id: string, to: number): ProjectLinksStep<void> => {
  const from = list.findIndex(l => l.id === id);
  if (from < 0) return { list: [...list], answer: undefined };
  const next = [...list];
  const [link] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(to, next.length)), 0, link!);
  return { list: next, answer: undefined };
};

/** Whether two lists are the same links in the same order. */
export const sameProjectLinks = (a: readonly ProjectLink[], b: readonly ProjectLink[]): boolean =>
  a.length === b.length && a.every((l, i) => l.id === b[i]!.id && l.name === b[i]!.name && l.url === b[i]!.url);
