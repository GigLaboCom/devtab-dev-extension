/**
 * A project's mark: one of the nine colours of Chrome's tab groups and a letter, so that a project is known at a glance
 * — the icon of its tabs, the square next to its name on the page, later the colour of its tab group. By default the
 * colour comes from the project's id (a renamed project keeps it, and an address alone tells it) and the letter from
 * its name; what the person chose (seam `ProjectMarks`, ./projectMarks.ts) wins part by part. A mark's icon is a file of
 * the package, made by the build for every colour and every letter of `PROJECT_MARK_LETTERS`
 * (build/projectMarkIcons.ts): a name that starts with no such letter gives a mark without one, on the page as in the
 * tab strip. `projectOfHash` says which project an address of the main page names.
 *
 * `mark` alone means a label of the local history and a chip of the section here (./types.ts `Mark`, ./markName.ts):
 * every name of this one says `projectMark` whole.
 *
 * Only relative imports of plain modules, nothing of `chrome`, `document`, `window` or React: the build reads this
 * module in Node (vite.config.ts through build/projectMarkIcons.ts), and the service worker may read it too.
 */
import { isFolderId, isProjectId } from './projectId';

/** Chrome's tab group colours (`chrome.tabGroups.Color`), in its order. */
export const PROJECT_MARK_COLOURS = [
  'grey',
  'blue',
  'red',
  'yellow',
  'green',
  'pink',
  'purple',
  'cyan',
  'orange',
] as const;

export type ProjectMarkColour = (typeof PROJECT_MARK_COLOURS)[number];

/** The letters a mark can carry, each with its icon: Latin, the digits and Russian (69). */
export const PROJECT_MARK_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';

/** The version of a kept choice (./projectMarks.ts): a record of another one is no choice. */
export const PROJECT_MARK_VERSION = 1;

export interface ProjectMark {
  readonly colour: ProjectMarkColour;
  /** One character of `PROJECT_MARK_LETTERS`, or '' — a mark without a letter. */
  readonly letter: string;
}

/** What the person chose; a part not chosen follows the project. */
export interface ChosenProjectMark {
  readonly colour?: ProjectMarkColour;
  readonly letter?: string;
}

const LETTERS: ReadonlySet<string> = new Set(PROJECT_MARK_LETTERS);
const COLOURS: ReadonlySet<string> = new Set(PROJECT_MARK_COLOURS);
const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;

const isColour = (value: unknown): value is ProjectMarkColour => typeof value === 'string' && COLOURS.has(value);
const isLetter = (value: unknown): value is string => typeof value === 'string' && LETTERS.has(value);

/** FNV-1a over the string's UTF-16 code units, as an unsigned 32-bit number. */
export const fnv1a32 = (text: string): number => {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

/** The first code point of `text` in capitals, when it is a letter of the marks; '' otherwise. */
const folded = (text: string): string => {
  const [first = ''] = text.toUpperCase();
  return LETTERS.has(first) ? first : '';
};

/**
 * The letter a name gives: its first letter or digit, folded to one of `PROJECT_MARK_LETTERS` — as it is first (so «ё»
 * stays «Ё»), then without the marks above it («é» → «E»); '' when the name has none or its first has no icon.
 */
export const projectMarkLetter = (text: string): string => {
  for (const c of text) {
    if (!LETTER_OR_DIGIT.test(c)) continue;
    const [bare = ''] = c.normalize('NFD');
    return folded(c) || folded(bare);
  }
  return '';
};

/** A project's mark: the colour of its id and the letter of its name, unless the person chose either. */
export const projectMarkOf = (
  project: { id: string; name: string },
  chosen?: ChosenProjectMark | null,
): ProjectMark => {
  const colour = chosen?.colour;
  const letter = chosen?.letter;
  return {
    colour: isColour(colour) ? colour : PROJECT_MARK_COLOURS[fnv1a32(project.id) % PROJECT_MARK_COLOURS.length]!,
    letter: isLetter(letter) ? letter : projectMarkLetter(project.name),
  };
};

/**
 * A kept choice as this version reads it: a part of an unknown colour or with a letter outside the marks' is dropped,
 * fields it does not know are not read; another version, or nothing left — no choice.
 */
export const chosenProjectMark = (raw: unknown): ChosenProjectMark | null => {
  if (typeof raw !== 'object' || raw === null) return null;
  const { version, colour, letter } = raw as { version?: unknown; colour?: unknown; letter?: unknown };
  if (version !== PROJECT_MARK_VERSION) return null;
  const chosen = { ...(isColour(colour) && { colour }), ...(isLetter(letter) && { letter }) };
  return chosen.colour === undefined && chosen.letter === undefined ? null : chosen;
};

/**
 * The address of a mark's icon in the package: `/project-marks/<colour>/<code point of the letter, four hex
 * digits>.svg`, or `none.svg` for a mark without a letter. Only the colour's name and the letter's code: nothing of the
 * project's name reaches it.
 */
export const projectMarkIconPath = (mark: ProjectMark): string => {
  const colour = isColour(mark.colour) ? mark.colour : PROJECT_MARK_COLOURS[0];
  const code = isLetter(mark.letter) ? mark.letter.codePointAt(0)!.toString(16).padStart(4, '0') : 'none';
  return `/project-marks/${colour}/${code}.svg`;
};

/**
 * The project an address of the main page names — `#/projects/<id>` and `#/projects/<id>/<path>` with an id of a
 * project's form, and `<id>~<folder>` for one folder of it (project-parts: the tab's title and its group know the
 * project, not the folder) —, or null: the list, a scratch, a file opened from the system, an image, a token, another
 * section. The same as the page's own reading (src/app/route.ts `parseRoute`) for every project's address, without its
 * imports.
 */
export const projectOfHash = (hash: string): string | null => {
  const [section, first] = hash.replace(/^#\/?/, '').split('/');
  if (section !== 'projects' || !first) return null;
  try {
    const place = decodeURIComponent(first);
    const [project, folder, more] = place.split('~');
    const id = folder !== undefined && more === undefined && isFolderId(folder) ? project : place;
    return isProjectId(id) ? id : null;
  } catch {
    return null;
  }
};
