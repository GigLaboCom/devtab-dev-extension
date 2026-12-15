/**
 * A project's id (project-entity, D99): `p_` and base32 — the id the companion gave a folder, kept as the id of the
 * project the folder became; `e_` and ten base32 characters — a project made in the extension. The companion gives only
 * `p_…`, so the two never meet. One pattern for every module that reads a project's id from storage, a message or an
 * address; a folder's id (`FOLDER_ID_PATTERN`) is what the companion may give, and only the companion is ever called
 * with one. A folder's view memory is kept under a key of its own form (`folderMemoryKey`): the folder's id, shared by
 * every project that has the folder, or `<project>~<folder>`, a project's own copy.
 *
 * No imports: the build (through ./projectMark.ts), the toolbar's menu and the service worker load it.
 */

/** A project's id: `p_` or `e_` and up to 32 of a–z, 0–9. */
export const PROJECT_ID_PATTERN = /^[pe]_[a-z0-9]{1,32}$/;
/** A folder's id, as the companion gives it: `p_` and up to 32 of a–z, 0–9. */
export const FOLDER_ID_PATTERN = /^p_[a-z0-9]{1,32}$/;
/** The pattern without its anchors, for a pattern that holds a project's id inside a longer text (an address). */
export const PROJECT_ID_SOURCE = PROJECT_ID_PATTERN.source.slice(1, -1);
/** The same for a folder's id: `#/projects/<project>~<folder>` (project-parts). */
export const FOLDER_ID_SOURCE = FOLDER_ID_PATTERN.source.slice(1, -1);

export const isProjectId = (value: unknown): value is string =>
  typeof value === 'string' && PROJECT_ID_PATTERN.test(value);

export const isFolderId = (value: unknown): value is string =>
  typeof value === 'string' && FOLDER_ID_PATTERN.test(value);

/** The alphabet of a new id: base32's, as the companion's ids and the links' ids are written. */
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';

/** How many ids are drawn before a new one gives up (a random source that keeps repeating itself). */
const TRIES = 32;

/**
 * A new id of a project made in the extension: `e_` and ten random base32 characters, never one `taken` says is in use.
 * Throws only when the random source gave a taken one every time.
 */
export const newProjectId = (
  random: (bytes: Uint8Array) => Uint8Array = bytes => crypto.getRandomValues(bytes),
  taken: (id: string) => boolean = () => false,
): string => {
  for (let i = 0; i < TRIES; i++) {
    const id = `e_${[...random(new Uint8Array(10))].map(b => ALPHABET[b % 32]).join('')}`;
    if (!taken(id)) return id;
  }
  throw new Error('no free project id');
};

/**
 * The key of a folder's view memory (D99, folder memory: shared by default, a project's own on request) after its
 * record's prefix (`projects.state.`, `projects.tiles.`, `projects.lastSeen.`, `terminalLayouts.`): the folder's id —
 * shared by every project that has the folder, the key it always had; `<project>~<folder>` — that project's own. `~` is
 * no character of an id, so a key reads one way only. This task writes the shared key alone; project-settings writes
 * the own one.
 */
export const FOLDER_MEMORY_KEY_PATTERN = /^(?:([pe]_[a-z0-9]{1,32})~)?(p_[a-z0-9]{1,32})$/;

export const folderMemoryKey = (folder: string, ownOf?: string): string => (ownOf ? `${ownOf}~${folder}` : folder);

/** The folder a memory key is of, and the project when it is that project's own; null — not a folder memory key. */
export const folderMemoryKeyParts = (key: string): { folder: string; project?: string } | null => {
  const match = FOLDER_MEMORY_KEY_PATTERN.exec(key);
  if (!match) return null;
  const [, project, folder] = match;
  return project ? { folder: folder!, project } : { folder: folder! };
};
