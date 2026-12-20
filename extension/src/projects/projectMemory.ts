/**
 * Seam `ProjectMemory` (AGENTS.md, "Replaceable Behavior"; docs: specs/project-switching.md §3) — what an open
 * project's parts leave behind when the person goes to another project, and take back when they return: the open file
 * and how it is shown, the caret in the files opened last, the folders open in the tree, the Commit view's choice and
 * message, Find in files' query, the Git log's filters and commit, the places «Back» returns to. Each part hands its
 * piece over as it changes and reads it back when the project opens again; none of them knows where it is kept.
 *
 * Two levels:
 *
 *   the page    a Map by the project's id for the page's life — every piece, switching projects in the same tab;
 *   the disk    chrome.storage.local `projects.state.<id>` — only the pieces marked `disk` below (the open file and its
 *               view, the recent files with their carets, the open folders): a reload, a new tab, Chrome started
 *               again. Written DISK_DELAY_MS after the last change and at once on `flush` (the page goes, the project
 *               is left).
 *
 * Never on the disk and never in `chrome.storage.sync`: a file's text, what a search found, a terminal's output, edits
 * not written, the commit message and the search query — they may hold a secret. What the disk holds is paths, line
 * and column numbers and switches. The record has a version; a record of another version or shape is dropped whole
 * (as the tiles' is), and every list has its limit; a record past DISK_LIMIT_BYTES loses its lists' tails.
 *
 * The demo's projects keep theirs as any project does (demo-projects, D100): their files are the same on every page.
 */

/** chrome.storage.local key of a project's record: this prefix and the project's id. */
export const STATE_PREFIX = 'projects.state.';
/** The record's version. */
export const STATE_VERSION = 1;
/** A change reaches the disk this long after the last one. */
export const DISK_DELAY_MS = 500;
/** A record on the disk is at most this large (JSON, in UTF-16 units — a little over the bytes for ASCII paths). */
export const DISK_LIMIT_BYTES = 32 * 1024;

/** The limits of the pieces. */
export const LIMITS = {
  /** A path's length, in characters. */
  path: 4096,
  /** Files remembered with their caret, newest first. */
  recent: 20,
  /** Folders open in the tree. */
  expanded: 200,
  /** Paths whose file or diff the person chose. */
  chosen: 200,
  /** Paths checked or seen in the Commit view. */
  commitPaths: 500,
  /** The commit message, in characters (the page's memory only). */
  message: 64 * 1024,
  /** Find in files' query, in characters (the page's memory only). */
  query: 1000,
  /** The Git log's filters, in characters each. */
  filter: 1000,
  /** Places «Back» returns to. */
  back: 50,
} as const;

/** A file opened in the project, where its caret stood: the 0-based line and UTF-16 column. */
export interface RecentFile {
  path: string;
  line: number;
  column: number;
}

/** What the Commit view keeps: the file chosen, what is checked (whole files, or chunks by index), its switches. */
export interface CommitKept {
  selected: string | null;
  /** Path → `all`, or the indices of the chunks checked. */
  checks: Array<[string, 'all' | number[]]>;
  /** The files the view saw: one the person unchecked is not checked again. */
  seen: string[];
  byFolder: boolean;
  collapsed: string[];
  /** The page's memory only. */
  message: string;
}

/** What Find in files keeps: the query and its switches, and whether it was run (it runs again on return). */
export interface SearchKept {
  pattern: string;
  regex: boolean;
  matchCase: boolean;
  word: boolean;
  includeIgnored: boolean;
  ran: boolean;
}

/** What the Git log keeps: the scope, the filters and the commit chosen (found again when it returns). */
export interface LogKept {
  scope: { kind: 'project' } | { kind: 'file' } | { kind: 'path'; path: string };
  text: string;
  author: string;
  selected: string | null;
}

/** A place «Back» returns to. */
export interface BackKept {
  path: string;
  line: number;
  column: number;
}

/** Everything kept of a project; every piece may be missing. */
export interface ProjectRecord {
  /** Disk: the open file and how it is shown. */
  file?: { path: string; view: 'file' | 'diff' } | null;
  /** Disk: the files opened last with their carets, newest first. */
  recent?: RecentFile[];
  /** Disk: the folders open in the tree (`''` the root). */
  expanded?: string[];
  /** The page: file or diff, as the person last chose for each path. */
  chosen?: Array<[string, 'file' | 'diff']>;
  /** The page: the Commit view. */
  commit?: CommitKept;
  /** The page: Find in files. */
  search?: SearchKept;
  /** The page: the Git log. */
  log?: LogKept;
  /** The page: «Back to where I was». */
  back?: BackKept[];
}

/** The pieces kept on the disk. */
export const DISK_PIECES = ['file', 'recent', 'expanded'] as const satisfies ReadonlyArray<keyof ProjectRecord>;

export interface ProjectMemory {
  /** What is kept of the project now — the page's memory, with what `load` read from the disk. At once. */
  get(project: string): ProjectRecord;
  /**
   * Reads the disk's record into the page's memory, once a page; what the page holds already wins. Resolves with the
   * record; never rejects (an unreadable disk keeps nothing).
   */
  load(project: string): Promise<ProjectRecord>;
  /** Changes pieces: the page's memory at once, the disk's pieces after DISK_DELAY_MS. A failure loses only them. */
  put(project: string, pieces: Partial<ProjectRecord>): void;
  /** What waits for the disk is written now (the page goes, the project is left). */
  flush(): void;
  /** Everything of a project goes — the page's memory and the disk's record (the project was removed). */
  forget(project: string): Promise<void>;
}

// ---- the shape -----------------------------------------------------------------------------------------------------

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isPath = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= LIMITS.path;
const isIndex = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;
const isView = (value: unknown): value is 'file' | 'diff' => value === 'file' || value === 'diff';

/** A list's members of the right shape, the first `limit`, each once (by `key`). */
const listOf = <T>(value: unknown, ok: (v: unknown) => v is T, limit: number, key: (v: T) => string): T[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: T[] = [];
  for (const v of value) {
    if (out.length >= limit) break;
    if (!ok(v)) continue;
    const k = key(v);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(v);
  }
  return out;
};

const isRecent = (v: unknown): v is RecentFile =>
  isObject(v) && isPath(v['path']) && isIndex(v['line']) && isIndex(v['column']);

/** The disk's pieces of a record as this version reads them: only the shape it knows, within the limits. */
export const diskPiecesOf = (raw: unknown): Pick<ProjectRecord, 'file' | 'recent' | 'expanded'> | null => {
  if (!isObject(raw) || raw['version'] !== STATE_VERSION) return null;
  const out: Pick<ProjectRecord, 'file' | 'recent' | 'expanded'> = {};
  const file = raw['file'];
  if (isObject(file) && isPath(file['path']) && isView(file['view']))
    out.file = { path: file['path'], view: file['view'] };
  else if (file !== undefined && file !== null) return null;
  if (raw['recent'] !== undefined) {
    if (!Array.isArray(raw['recent'])) return null;
    out.recent = listOf(raw['recent'], isRecent, LIMITS.recent, v => v.path).map(({ path, line, column }) => ({
      path,
      line,
      column,
    }));
  }
  if (raw['expanded'] !== undefined) {
    if (!Array.isArray(raw['expanded'])) return null;
    out.expanded = listOf(
      raw['expanded'],
      (v): v is string => typeof v === 'string' && v.length <= LIMITS.path,
      LIMITS.expanded,
      v => v,
    );
  }
  return out;
};

/**
 * What goes to the disk of a record: only the disk's pieces, each list within its limit, and the whole within
 * DISK_LIMIT_BYTES — past it the lists lose their tails (the oldest files, the last folders), the file stays.
 */
export const diskRecordOf = (record: ProjectRecord): Record<string, unknown> => {
  const file = record.file && isPath(record.file.path) ? { path: record.file.path, view: record.file.view } : null;
  let recent = (record.recent ?? [])
    .filter(isRecent)
    .slice(0, LIMITS.recent)
    .map(({ path, line, column }) => ({ path, line, column }));
  let expanded = (record.expanded ?? []).filter(p => typeof p === 'string' && p.length <= LIMITS.path);
  expanded = expanded.slice(0, LIMITS.expanded);
  const shape = (): Record<string, unknown> => ({ version: STATE_VERSION, file, recent, expanded });
  while (JSON.stringify(shape()).length > DISK_LIMIT_BYTES && (recent.length > 0 || expanded.length > 0)) {
    if (expanded.length >= recent.length) expanded = expanded.slice(0, Math.floor(expanded.length / 2));
    else recent = recent.slice(0, Math.floor(recent.length / 2));
  }
  return shape();
};

/** A piece of the page's memory within its limits (the caller's lists may grow without bound). */
const bounded = (pieces: Partial<ProjectRecord>): Partial<ProjectRecord> => {
  const out: Partial<ProjectRecord> = { ...pieces };
  if (out.recent) out.recent = out.recent.slice(0, LIMITS.recent);
  if (out.expanded) out.expanded = out.expanded.slice(0, LIMITS.expanded);
  if (out.chosen) out.chosen = out.chosen.slice(-LIMITS.chosen);
  if (out.back) out.back = out.back.slice(-LIMITS.back);
  if (out.commit)
    out.commit = {
      ...out.commit,
      checks: out.commit.checks.slice(0, LIMITS.commitPaths),
      seen: out.commit.seen.slice(0, LIMITS.commitPaths),
      collapsed: out.commit.collapsed.slice(0, LIMITS.commitPaths),
      message: out.commit.message.slice(0, LIMITS.message),
    };
  if (out.search) out.search = { ...out.search, pattern: out.search.pattern.slice(0, LIMITS.query) };
  if (out.log)
    out.log = {
      ...out.log,
      text: out.log.text.slice(0, LIMITS.filter),
      author: out.log.author.slice(0, LIMITS.filter),
    };
  return out;
};

const touchesDisk = (pieces: Partial<ProjectRecord>): boolean => DISK_PIECES.some(piece => piece in pieces);

// ---- the implementations -------------------------------------------------------------------------------------------

export interface ProjectMemoryDeps {
  /** chrome.storage.local, or null: the page's memory only. */
  area: () => Pick<chrome.storage.StorageArea, 'get' | 'set' | 'remove'> | null;
  timers?: { setTimeout(run: () => void, ms: number): unknown; clearTimeout(handle: unknown): void };
}

/** The two levels over `deps.area`; without one (null), the page's memory alone. */
export const storedProjectMemory = (deps: ProjectMemoryDeps): ProjectMemory => {
  const page = new Map<string, ProjectRecord>();
  const read = new Map<string, Promise<ProjectRecord>>();
  const waiting = new Set<string>();
  const timers = deps.timers ?? {
    setTimeout: (run: () => void, ms: number) => setTimeout(run, ms),
    clearTimeout: (handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  };
  let timer: unknown = null;

  const write = (): void => {
    timer = null;
    const area = deps.area();
    const projects = [...waiting];
    waiting.clear();
    if (!area) return;
    for (const project of projects) {
      try {
        area.set({ [STATE_PREFIX + project]: diskRecordOf(page.get(project) ?? {}) }).catch(() => undefined);
      } catch {
        // the memory only
      }
    }
  };

  return {
    get: project => page.get(project) ?? {},
    load(project) {
      const known = read.get(project);
      if (known) return known;
      const loading = (async (): Promise<ProjectRecord> => {
        let disk: ProjectRecord | null = null;
        try {
          const area = deps.area();
          if (area) {
            const key = STATE_PREFIX + project;
            const raw: unknown = (await area.get(key))[key];
            disk = raw === undefined ? null : diskPiecesOf(raw);
            // Another version or shape: dropped whole.
            if (raw !== undefined && disk === null) await area.remove(key);
          }
        } catch {
          disk = null;
        }
        // What the page changed meanwhile wins over the disk.
        const merged = { ...(disk ?? {}), ...(page.get(project) ?? {}) };
        page.set(project, merged);
        return merged;
      })();
      read.set(project, loading);
      return loading;
    },
    put(project, pieces) {
      page.set(project, { ...(page.get(project) ?? {}), ...bounded(pieces) });
      if (!touchesDisk(pieces) || !deps.area()) return;
      waiting.add(project);
      if (timer !== null) timers.clearTimeout(timer);
      timer = timers.setTimeout(write, DISK_DELAY_MS);
    },
    flush() {
      if (timer === null) return;
      timers.clearTimeout(timer);
      write();
    },
    async forget(project) {
      page.delete(project);
      read.delete(project);
      waiting.delete(project);
      try {
        await deps.area()?.remove(STATE_PREFIX + project);
      } catch {
        // nothing more to lose
      }
    },
  };
};

/** The page's memory alone: switching in the same tab; nothing outlives the page (a host without storage, tests). */
export const pageProjectMemory = (): ProjectMemory => storedProjectMemory({ area: () => null });

let chromeMemory: ProjectMemory | null = null;
/**
 * The default: the page's memory and chrome.storage.local, one for the page's life (it outlives the section, so a
 * project left for another section is found as it was).
 */
export const chromeProjectMemory = (): ProjectMemory =>
  (chromeMemory ??= storedProjectMemory({
    area: () => (typeof chrome !== 'undefined' && chrome.storage?.local ? chrome.storage.local : null),
  }));
