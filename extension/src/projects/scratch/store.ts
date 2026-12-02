/**
 * Seam `ScratchStore` (D34; docs/replaceable-behaviors.md): where the Projects section keeps its scratch files — files
 * of no project, made, edited and downloaded on the page, with no companion (as IntelliJ's «Scratches and Consoles»).
 * A scratch is a name, a language of the editor (src/compare/languages.ts: the same list as «Compare code», so a
 * language the editor learns is offered here by itself) and a text.
 *
 * The page's one list of scratches is the copy in this browser (D59, ./storage.ts: `chrome.storage.local`, or the
 * page's memory where there is no extension storage — tests, a host without the extension's API): the Scratches group
 * shows it with the companion or without, and an edit is kept there first. From there the sync engine (./engine.ts)
 * carries each change to the providers the person turned on (./provider.ts: the disk through the companion — the
 * default —, Chrome sync, later the DevTab.Dev server) and brings theirs back. Every implementation of the copy passes
 * the same suite (./contract.ts).
 *
 * Limits: at most `SCRATCH_MAX_COUNT` scratches — as many as the companion keeps on disk (its `maxScratches`), so the
 * copy can hold all of them — of at most `SCRATCH_MAX_CHARS` UTF-16 units each (what the editor holds well). The
 * storage's own quota (10 MiB of `chrome.storage.local`) is the third bound: a write past it is refused (`full`). Each
 * refusal is an answer (`ScratchRefusal`), not an exception, and what was stored before stays as it was.
 */
import { LANGUAGES, extensionOf, languageOfFile } from '@src/compare/languages';

/** The most scratches kept: the companion's `maxScratches` on disk, so the copy holds every one of them. */
export const SCRATCH_MAX_COUNT = 200;
/** The longest text of one scratch kept, in UTF-16 units (what the editor and JavaScript count). */
export const SCRATCH_MAX_CHARS = 262_144;
/** The longest name, without the extension. */
export const SCRATCH_NAME_MAX = 100;
/** The name a new scratch starts from (IntelliJ's: `scratch.py`, then `scratch_1.py`, …). */
export const SCRATCH_DEFAULT_NAME = 'scratch';
/** The language offered for the first scratch; later the one the last scratch was made in. */
export const SCRATCH_DEFAULT_LANGUAGE = 'text';

export interface ScratchInfo {
  id: string;
  /** The name without its extension: the extension is always the language's (`fileName`). */
  name: string;
  /** A language id of the editor (`LANGUAGES`). */
  language: string;
  createdMs: number;
  updatedMs: number;
  /** The text's length in UTF-16 units. */
  chars: number;
  /**
   * The copy's revision of the scratch: it moves with every change of its text, name or language — here, in another
   * tab, or brought by the sync engine. A writer that read it gives it back (`write`'s `baseRev`).
   */
  rev?: number;
}

/** What a write kept; `copied` — the version it found changed meanwhile, kept as a copy with a new name (D59). */
export interface ScratchWritten extends ScratchInfo {
  copied?: ScratchInfo;
}

export interface ScratchList {
  /** By name, as a tree lists files. */
  scratches: ScratchInfo[];
  /** The language the last scratch was made in: what «New scratch» offers. */
  lastLanguage: string;
}

/** Why a change was not kept. What was stored before stays as it was. */
export type ScratchRefusal =
  | { kind: 'too-many'; max: number }
  | { kind: 'too-large'; max: number; chars: number }
  /** The browser's storage for the extension is full. */
  | { kind: 'full' }
  /** The scratch is not there any more (deleted in another tab). */
  | { kind: 'missing' }
  /** Chrome's sync keeps at most `maxBytes` for all scratches together, and this would not fit (./sync.ts). */
  | { kind: 'sync-full'; maxBytes: number }
  | { kind: 'failed'; message: string };

export type ScratchResult<T> = { ok: true; value: T } | { ok: false; refused: ScratchRefusal };

/**
 * The providers of sync (D59): the disk through the companion (the default), Chrome sync, the DevTab.Dev server (a place
 * in the factory only, not built yet). The person turns them on in Settings; the copy in this browser is always there.
 */
export type ScratchProviderId = 'disk' | 'sync' | 'server';

/** The providers in the order Settings and the Scratches group list them. */
export const SCRATCH_PROVIDERS: readonly ScratchProviderId[] = ['disk', 'sync', 'server'];

/** What a scratch is made from: a name (as `parseName` takes it, made free among the others) and a text. */
export interface ScratchSeed {
  name: string;
  text: string;
}

/** How full a store with a small quota is (Chrome's sync), in bytes as the quota counts them. */
export interface ScratchRoom {
  usedBytes: number;
  maxBytes: number;
}

export interface ScratchStore {
  /** For reports and tests. */
  readonly id: string;
  /** Whether the scratches outlive the page (a reload, the browser's restart). */
  readonly keeps: boolean;
  list(): Promise<ScratchList>;
  /** The text, or null when there is no such scratch. */
  read(id: string): Promise<string | null>;
  /**
   * A new scratch in a language: empty and named after the ones there are (`newName`), or made from `seed` — its name,
   * or the first free one after it (`freeName`: a copy never takes a name that is there), and its text, within the
   * limits.
   */
  create(language: string, seed?: ScratchSeed): Promise<ScratchResult<ScratchInfo>>;
  /**
   * Keeps the text; one longer than `SCRATCH_MAX_CHARS` is refused and the stored one stays. With `baseRev` (the
   * revision the writer read) a scratch changed meanwhile — in another tab, or by the sync engine — is not covered:
   * that version is kept as a copy with a new name (`copied`), then this text is written (D59: nothing is lost).
   */
  write(id: string, text: string, baseRev?: number): Promise<ScratchResult<ScratchWritten>>;
  /** A new name as the person typed it (`parseName`): an extension of a known language changes the language too. */
  rename(id: string, typed: string): Promise<ScratchResult<ScratchInfo>>;
  setLanguage(id: string, language: string): Promise<ScratchResult<ScratchInfo>>;
  remove(id: string): Promise<ScratchResult<null>>;
  /** Each change of the scratches — from this page, another tab or the sync engine; the undo. */
  subscribe?(listener: () => void): () => void;
}

/** A language the editor knows, or plain text. */
export const knownLanguage = (language: unknown): string =>
  typeof language === 'string' && LANGUAGES.some(l => l.id === language) ? language : SCRATCH_DEFAULT_LANGUAGE;

/** The file name a scratch is shown and downloaded under: its name and its language's first extension. */
export const fileName = (scratch: Pick<ScratchInfo, 'name' | 'language'>): string =>
  `${scratch.name}.${extensionOf(scratch.language)}`;

/** The first of `name`, `name_1`, `name_2`, … whose file name in the language is not taken. */
export const freeName = (
  taken: readonly Pick<ScratchInfo, 'name' | 'language'>[],
  name: string,
  language: string,
): string => {
  const names = new Set(taken.map(fileName));
  for (let n = 0; ; n++) {
    const suffix = n === 0 ? '' : `_${n}`;
    const candidate = `${limitName(name, SCRATCH_NAME_MAX - suffix.length)}${suffix}`;
    if (!names.has(fileName({ name: candidate, language }))) return candidate;
  }
};

/** The first of `scratch`, `scratch_1`, `scratch_2`, … whose file name in the language is not taken. */
export const newName = (taken: readonly Pick<ScratchInfo, 'name' | 'language'>[], language: string): string =>
  freeName(taken, SCRATCH_DEFAULT_NAME, language);

/**
 * The name a seed gives: cleaned as a typed one, but an extension in it stays part of the name (the seed names its
 * language apart: a scratch `query.sql` in plain text is copied as that); the default name when nothing is left.
 */
export const seedName = (seed: ScratchSeed | undefined): string =>
  (seed && limitName(cleanName(seed.name))) || SCRATCH_DEFAULT_NAME;

/**
 * A name as the person typed it, made one every place keeps (`nameProblem`: the companion's rules of a scratch's name,
 * so a name the page sends is never refused there): what a file name may not hold (path separators, `:*?"<>|`,
 * control characters, the line and paragraph separators) becomes `_`, the invisible and direction-changing characters
 * go, leading and trailing spaces and dots go, at most `SCRATCH_NAME_MAX` characters. An extension of a language the
 * editor knows is taken as that language (IntelliJ renames a scratch's extension to change its language); any other
 * dot stays part of the name. Null when nothing is left.
 */
export const parseName = (typed: string, language: string): { name: string; language: string } | null => {
  const clean = cleanName(typed);
  if (!clean) return null;
  const typedLanguage = languageOfFile(clean);
  const dot = clean.lastIndexOf('.');
  const name = limitName(typedLanguage && dot > 0 ? clean.slice(0, dot) : clean);
  if (!name) return null;
  return { name, language: typedLanguage && dot > 0 ? typedLanguage : language };
};

/**
 * What a file name may not hold: the companion's `/ \ : * ? " < > |`, control characters (Unicode's Cc) and the line
 * and paragraph separators — each turned into `_`.
 */
// eslint-disable-next-line no-control-regex
const NOT_IN_A_NAME = /[\\/:*?"<>|\u0000-\u001f\u007f-\u009f\u2028\u2029]/gu;

/**
 * The characters some file systems ignore in names and that would hide what a name says: zero-width and format
 * characters, the bidirectional marks and overrides (U+202E shows `exe.txt` as `txt.exe`), variation selectors, the byte
 * order mark — the companion's `ignorable` list (devtab-companion-api, `open.rs`). They are dropped.
 */
const INVISIBLE =
  // The variation selectors and the grapheme joiner combine with what precedes them: here each is one to drop.
  // eslint-disable-next-line no-misleading-character-class
  /[\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180f\u200b-\u200f\u202a-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0\u{1bca0}-\u{1bca3}\u{1d173}-\u{1d17a}\u{e0000}-\u{e0fff}]/gu;

/** Spaces (Unicode's White_Space) and dots at either end of a name. */
const ENDS = /^[\s\u0085.]+|[\s\u0085.]+$/gu;

/** What a file name may not hold becomes `_`, the invisible characters go, spaces and dots at the ends go. */
const cleanName = (typed: string): string => typed.replace(INVISIBLE, '').replace(NOT_IN_A_NAME, '_').replace(ENDS, '');

/**
 * At most `max` characters as the companion counts them (code points: a surrogate pair is never cut), and no space or
 * dot left at the end by the cut. Empty when nothing is left.
 */
export const limitName = (name: string, max = SCRATCH_NAME_MAX): string =>
  [...name].slice(0, Math.max(0, max)).join('').replace(ENDS, '');

/**
 * Why a name is one the companion refuses (devtab-companion-api `check_name`), or null when it keeps it: 1 to `max`
 * characters; no control, invisible or bidirectional character, none of `/ \ : * ? " < > |`; no space or dot at either
 * end. Every name the page makes passes (`parseName`, `seedName`, `freeName`); the disk store checks again before it
 * sends one.
 */
export const nameProblem = (name: string, max = SCRATCH_NAME_MAX): 'empty' | 'long' | 'character' | 'ends' | null => {
  const count = [...name].length;
  if (count === 0) return 'empty';
  if (count > max) return 'long';
  if (name.replace(NOT_IN_A_NAME, '') !== name || name.replace(INVISIBLE, '') !== name) return 'character';
  if (/^[\s\u0085.]|[\s\u0085.]$/u.test(name)) return 'ends';
  return null;
};

/** The shape of a scratch's id — the copy's and the companion's alike: `s_` and ten base32 characters. */
export const SCRATCH_ID_SHAPE = /^s_[a-z2-7]{10}$/;

/** A new scratch's id: `s_` and ten random base32 characters (a project's id is `p_` and ten). */
export const scratchId = (random: (bytes: Uint8Array) => Uint8Array = b => crypto.getRandomValues(b)): string => {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz234567';
  return `s_${[...random(new Uint8Array(10))].map(b => alphabet[b % 32]).join('')}`;
};

/** As a file tree sorts: by file name, numbers by their value (`scratch_2` before `scratch_10`). */
export const compareNames = (a: string, b: string): number => a.localeCompare(b, 'en', { numeric: true });

export const byName = (a: ScratchInfo, b: ScratchInfo): number =>
  compareNames(fileName(a), fileName(b)) || a.createdMs - b.createdMs;
