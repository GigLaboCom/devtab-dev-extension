/**
 * The demo's git history (D71): seven of the eight read methods — the log, a commit, the files two revisions differ in,
 * one file's two sides, a file at a revision, blame and a block's history (the refs, with the branches, are the
 * backend's) — answered from what the demo already keeps
 * of a project: its commits (oldest first, each with what its files held before it), HEAD's files and the disk's. Any
 * commit's files are HEAD's with the `before` of every later commit put back. No merges on the line: the merge base of
 * two of its commits is the older one. A merge on that line names its other parents — commits of branches the log does
 * not list, each the merge's files with its own differences — which the files two revisions differ in (`git.changes`,
 * `git.diff`) take as their old side, and which `git.show` names (the commit graph lists them, ./graph.ts). The other
 * branches (D73) are lines of their own that share the commits they started from: a comparison may start at a commit of
 * one of them (`others`), and its merge base with the branch is the newest commit both have. The rules of the
 * companion's answers (revisions, paths, secrets, `mine`) are the same; the demo's data, not a second git of the
 * product.
 */
import { lineHunks, textHash } from './diff';
import type {
  BlameCommit,
  BlockHistory,
  ChangedFile,
  CommitInfo,
  CommitShown,
  ErrorCode,
  FileAt,
  GitBlame,
  GitChanges,
  GitDiff,
  GitLog,
  LogParams,
} from '../types';
import type { DemoFile } from './data';

export interface HistoryCommit {
  sha: string;
  summary: string;
  message: string;
  author: string;
  timeMs: number;
  pushed: boolean;
  /** What its files held before it; null: the file did not exist. */
  before: ReadonlyMap<string, DemoFile | null>;
  /** A merge's parents after the first (the commit before it). */
  merged?: readonly HistoryParent[];
}

/** A merge's other parent: a commit the log does not list; its files are the merge's with these differences. */
export interface HistoryParent {
  sha: string;
  summary: string;
  author: string;
  timeMs: number;
  /** What its files held where they differ from the merge's; null: the file did not exist. */
  differs: ReadonlyMap<string, DemoFile | null>;
}

/** A line of commits, oldest first, and the files of its newest. */
export interface HistoryLine {
  commits: readonly HistoryCommit[];
  head: ReadonlyMap<string, DemoFile>;
}

export interface HistorySource {
  /** Oldest first; the last is HEAD. */
  commits: readonly HistoryCommit[];
  head: ReadonlyMap<string, DemoFile>;
  disk: ReadonlyMap<string, DemoFile>;
  branch: string;
  /** The other branches' commits, local and remote (`main`, `origin/main`): each labels its commit in the log. */
  tips: readonly { name: string; sha: string }[];
  /** The other branches' lines (D73), each oldest first with its newest commit's files: where a comparison may start. */
  others?: readonly HistoryLine[];
  /** Ignored files are never on a commit's list of files. */
  ignored(path: string): boolean;
}

export interface HistoryRules {
  fail(code: ErrorCode, message: string, data?: Record<string, unknown>): never;
  checkPath(path: string, field?: string): void;
  secret(path: string): boolean;
  mine(author: string): boolean;
}

type Tree = Map<string, DemoFile>;

const DEFAULT_PAGE = 50;
export const LOG_PAGE_MAX = 200;
const REV = /^[0-9a-f]{7,64}$/i;

const linesOf = (text: string): string[] => text.split('\n');

/** The files of a line's commit at `index` (-1: none): its newest commit's with the `before` of every later one put back. */
export const lineTree = (line: HistoryLine, index: number): Map<string, DemoFile> => {
  const tree = new Map(line.head);
  for (let i = line.commits.length - 1; i > index && i >= 0; i--)
    for (const [path, file] of line.commits[i]!.before) {
      if (file === null) tree.delete(path);
      else tree.set(path, file);
    }
  if (index < 0) tree.clear();
  return tree;
};

export const gitHistory = (rules: HistoryRules) => {
  const { fail } = rules;

  /** A revision's commit index; -1: before the first commit. */
  const indexOf = (src: HistorySource, rev: unknown, field: string): number => {
    if (rev === 'HEAD') return src.commits.length - 1;
    if (typeof rev !== 'string' || !REV.test(rev))
      return fail('invalid-params', `${field} is not a revision`, { field });
    const wanted = rev.toLowerCase();
    const found = src.commits.findIndex(c => c.sha.startsWith(wanted));
    return found < 0 ? fail('not-found', `no commit ${rev}`) : found;
  };

  /** The files of the commit at `index` (-1: none). */
  const treeAt = (src: HistoryLine, index: number): Tree => lineTree(src, index);

  /** The files on disk git follows: tracked ones (in HEAD), as they are now. */
  const diskTree = (src: HistorySource): Tree => {
    const tree: Tree = new Map();
    for (const path of src.head.keys()) {
      const file = src.disk.get(path);
      if (file !== undefined) tree.set(path, file);
    }
    return tree;
  };

  const refsAt = (src: HistorySource, index: number): CommitInfo['refs'] => {
    const refs: CommitInfo['refs'] = [];
    if (index === src.commits.length - 1)
      refs.push({ name: 'HEAD', kind: 'head' }, { name: src.branch, kind: 'branch' });
    const sha = src.commits[index]!.sha;
    for (const tip of src.tips) if (tip.sha === sha) refs.push({ name: tip.name, kind: 'branch' });
    return refs;
  };

  const infoOf = (src: HistorySource, index: number): CommitInfo => {
    const c = src.commits[index]!;
    return {
      sha: c.sha,
      short: c.sha.slice(0, 7),
      summary: c.summary,
      author: c.author,
      mine: rules.mine(c.author),
      timeMs: c.timeMs,
      parents: index > 0 ? [src.commits[index - 1]!.sha, ...(c.merged ?? []).map(m => m.sha)] : [],
      refs: refsAt(src, index),
    };
  };

  const blameCommitOf = (src: HistorySource, index: number): BlameCommit => {
    const { sha, short, summary, author, mine, timeMs } = infoOf(src, index);
    return { sha, short, summary, author, mine, timeMs };
  };

  const counts = (a: DemoFile | undefined, b: DemoFile | undefined): { added: number; removed: number } => {
    if ((a !== undefined && typeof a !== 'string') || (b !== undefined && typeof b !== 'string'))
      return { added: 0, removed: 0 };
    const oldText = a ?? '';
    const newText = b ?? '';
    const hunks = lineHunks(oldText, newText);
    // A file that is added or deleted counts its lines, not the empty line of the empty text.
    const lines = (text: string) => (text === '' ? 0 : linesOf(text.endsWith('\n') ? text.slice(0, -1) : text).length);
    if (a === undefined) return { added: lines(newText), removed: 0 };
    if (b === undefined) return { added: 0, removed: lines(oldText) };
    return {
      added: hunks.reduce((n, h) => n + h.lines, 0),
      removed: hunks.reduce((n, h) => n + h.oldLines, 0),
    };
  };

  /** The files two trees differ in, by path. */
  const changedFiles = (src: HistorySource, from: Tree, to: Tree, numbers: boolean): ChangedFile[] => {
    const paths = [...new Set([...from.keys(), ...to.keys()])].filter(p => !src.ignored(p)).sort();
    const files: ChangedFile[] = [];
    for (const path of paths) {
      const a = from.get(path);
      const b = to.get(path);
      if (a !== undefined && b !== undefined && JSON.stringify(a) === JSON.stringify(b)) continue;
      const n = numbers ? counts(a, b) : null;
      files.push({
        path,
        change: a === undefined ? 'added' : b === undefined ? 'deleted' : 'modified',
        renamedFrom: null,
        added: n ? n.added : null,
        removed: n ? n.removed : null,
        secret: rules.secret(path),
      });
    }
    return files;
  };

  /** Whether the commit at `index` changed `path` (a file, or anything in a folder). */
  const touches = (src: HistorySource, index: number, path: string): boolean => {
    const inside = (p: string) => p === path || p.startsWith(`${path}/`);
    const before = treeAt(src, index - 1);
    const after = treeAt(src, index);
    return changedFiles(src, before, after, false).some(f => inside(f.path));
  };

  const shaAt = (src: HistorySource, index: number): string | null => (index < 0 ? null : src.commits[index]!.sha);

  /** A merge's other parent named by `rev` (a prefix of its sha): its files, or undefined when no merge names it. */
  const parentTree = (src: HistorySource, rev: unknown): { sha: string; tree: Tree } | undefined => {
    if (typeof rev !== 'string' || !REV.test(rev)) return undefined;
    const wanted = rev.toLowerCase();
    for (let i = 0; i < src.commits.length; i++)
      for (const parent of src.commits[i]!.merged ?? [])
        if (parent.sha.startsWith(wanted)) {
          const tree = treeAt(src, i);
          for (const [path, file] of parent.differs) {
            if (file === null) tree.delete(path);
            else tree.set(path, file);
          }
          return { sha: parent.sha, tree };
        }
    return undefined;
  };

  /**
   * A merge's other parent as `git.show` names it (the graph lists it): it left the line at the merge's first parent,
   * so its files are that commit's with its own differences.
   */
  const sideOf = (src: HistorySource, rev: unknown): CommitShown | undefined => {
    const found = parentTree(src, rev);
    if (!found) return undefined;
    const at = src.commits.findIndex(c => c.merged?.some(m => m.sha === found.sha));
    const parent = src.commits[at]!.merged!.find(m => m.sha === found.sha)!;
    return {
      sha: parent.sha,
      short: parent.sha.slice(0, 7),
      summary: parent.summary,
      author: parent.author,
      mine: rules.mine(parent.author),
      timeMs: parent.timeMs,
      parents: at > 0 ? [src.commits[at - 1]!.sha] : [],
      refs: [],
      message: parent.summary,
      files: changedFiles(src, treeAt(src, at - 1), found.tree, true),
      outside: 0,
      truncated: false,
    };
  };

  /** Two sides of a comparison: the old revision's sha (null: nothing) and tree, the new one's index and tree. */
  /**
   * Where a comparison starts: a commit of the branch (its index), or of another branch's line (its files, and the
   * newest commit of the branch it shares — its merge base with the branch).
   */
  const startOf = (src: HistorySource, rev: string): { index: number } | { sha: string; tree: Tree; base: number } => {
    const wanted = typeof rev === 'string' && REV.test(rev) ? rev.toLowerCase() : null;
    const found = wanted === null ? -1 : src.commits.findIndex(c => c.sha.startsWith(wanted));
    if (found >= 0 || wanted === null) return { index: indexOf(src, rev, 'from') };
    for (const line of src.others ?? []) {
      const at = line.commits.findIndex(c => c.sha.startsWith(wanted));
      if (at < 0) continue;
      const ours = new Set(src.commits.map(c => c.sha));
      let base = at;
      while (base >= 0 && !ours.has(line.commits[base]!.sha)) base--;
      const shared = base < 0 ? -1 : src.commits.findIndex(c => c.sha === line.commits[base]!.sha);
      return { sha: line.commits[at]!.sha, tree: treeAt(line, at), base: shared };
    }
    return { index: indexOf(src, rev, 'from') };
  };

  const sidesOf = (
    src: HistorySource,
    from: string | undefined,
    to: string,
    mergeBase: boolean | undefined,
  ): { fromSha: string | null; toIndex: number | 'now'; old: Tree; new: Tree } => {
    if (mergeBase && from === undefined) fail('invalid-params', 'mergeBase needs from', { field: 'from' });
    const toIndex = to === 'now' ? 'now' : indexOf(src, to, 'to');
    const newTree = toIndex === 'now' ? diskTree(src) : treeAt(src, toIndex);
    const parent = mergeBase ? undefined : parentTree(src, from);
    if (parent) return { fromSha: parent.sha, toIndex, old: parent.tree, new: newTree };
    const newest = toIndex === 'now' ? src.commits.length - 1 : toIndex;
    const start = from === undefined ? { index: newest - (toIndex === 'now' ? 0 : 1) } : startOf(src, from);
    // One line of commits: the merge base of two is the older one; with another line's, the newest commit both have.
    const fromIndex =
      'index' in start
        ? mergeBase
          ? Math.min(start.index, newest)
          : start.index
        : mergeBase
          ? Math.min(start.base, newest)
          : null;
    const old = fromIndex === null ? (start as { tree: Tree }).tree : treeAt(src, fromIndex);
    return {
      fromSha: fromIndex === null ? (start as { sha: string }).sha : shaAt(src, fromIndex),
      toIndex,
      old,
      new: newTree,
    };
  };

  const fileText = (file: DemoFile | undefined): { exists: boolean; text: string | null; binary: boolean } =>
    file === undefined
      ? { exists: false, text: null, binary: false }
      : typeof file === 'string'
        ? { exists: true, text: file, binary: false }
        : { exists: true, text: null, binary: true };

  /** For each line of `newText`, the line of `oldText` it is unchanged from, or null. */
  const lineMap = (oldText: string, newText: string): (number | null)[] => {
    const map: (number | null)[] = [];
    let oldAt = 0;
    let newAt = 0;
    const count = linesOf(newText).length;
    for (const h of lineHunks(oldText, newText)) {
      while (newAt < h.start) map[newAt++] = oldAt++;
      for (let i = 0; i < h.lines; i++) map[newAt++] = null;
      oldAt += h.oldLines;
    }
    while (newAt < count) map[newAt++] = oldAt++;
    return map;
  };

  return {
    log: (src: HistorySource, asked: LogParams): GitLog => {
      // A field sent as null is a field left out.
      const params = Object.fromEntries(Object.entries(asked).filter(([, v]) => v !== null)) as {
        [K in keyof LogParams]?: Exclude<LogParams[K], null>;
      };
      if (params.path !== undefined) rules.checkPath(params.path);
      const limit = params.limit ?? DEFAULT_PAGE;
      if (!Number.isInteger(limit) || limit < 1 || limit > LOG_PAGE_MAX)
        fail('invalid-params', `limit is 1 to ${LOG_PAGE_MAX}`, { field: 'limit' });
      const top = params.ref === undefined ? src.commits.length - 1 : indexOf(src, params.ref, 'ref');
      const text = params.text?.toLowerCase();
      const author = params.author?.toLowerCase();
      const all: CommitInfo[] = [];
      for (let i = top; i >= 0; i--) {
        const c = src.commits[i]!;
        if (text && !c.message.toLowerCase().includes(text)) continue;
        if (author && !c.author.toLowerCase().includes(author)) continue;
        if (params.path && !touches(src, i, params.path)) continue;
        all.push(infoOf(src, i));
      }
      const start = params.cursor === undefined ? 0 : Number(params.cursor);
      if (!Number.isInteger(start) || start < 0)
        fail('invalid-params', 'not a cursor of this log', { field: 'cursor' });
      const commits = all.slice(start, start + limit);
      return { commits, next: start + limit < all.length ? String(start + limit) : null };
    },

    show: (src: HistorySource, sha: string): CommitShown => {
      // A merge's other parent (a row of the graph): its own commit, its parent the merge's first.
      const side = sideOf(src, sha);
      if (side) return side;
      const index = indexOf(src, sha, 'sha');
      const c = src.commits[index]!;
      return {
        ...infoOf(src, index),
        message: c.message,
        files: changedFiles(src, treeAt(src, index - 1), treeAt(src, index), index > 0).map(f =>
          index > 0 ? f : { ...f, added: null, removed: null },
        ),
        outside: 0,
        truncated: false,
      };
    },

    changes: (src: HistorySource, params: { from?: string | null; to: string; mergeBase?: boolean }): GitChanges => {
      const sides = sidesOf(src, params.from ?? undefined, params.to, params.mergeBase);
      return {
        from: sides.fromSha,
        to: sides.toIndex === 'now' ? 'now' : src.commits[sides.toIndex]!.sha,
        files: changedFiles(src, sides.old, sides.new, sides.toIndex !== 'now'),
        outside: 0,
        truncated: false,
      };
    },

    diff: (
      src: HistorySource,
      params: { from?: string | null; to: string; path: string; oldPath?: string | null; mergeBase?: boolean },
    ): GitDiff => {
      rules.checkPath(params.path);
      if (params.oldPath != null) rules.checkPath(params.oldPath, 'oldPath');
      const sides = sidesOf(src, params.from ?? undefined, params.to, params.mergeBase);
      const a = fileText(sides.old.get(params.oldPath ?? params.path));
      const b = fileText(sides.new.get(params.path));
      if (!a.exists && !b.exists) fail('not-found', `no file ${params.path} on either side`);
      const binary = a.binary || b.binary;
      return {
        from: sides.fromSha,
        to: sides.toIndex === 'now' ? 'now' : src.commits[sides.toIndex]!.sha,
        old: { exists: a.exists, text: binary ? null : a.text },
        new: { exists: b.exists, text: binary ? null : b.text },
        hunks: binary
          ? []
          : lineHunks(a.text ?? '', b.text ?? '').map(({ oldStart, oldLines, start, lines }) => ({
              oldStart,
              oldLines,
              start,
              lines,
            })),
        flags: { binary, crlf: false, utf8: true },
        secret: rules.secret(params.path),
      };
    },

    fileAt: (src: HistorySource, rev: string, path: string): FileAt => {
      rules.checkPath(path);
      const index = indexOf(src, rev, 'rev');
      const file = fileText(treeAt(src, index).get(path));
      return {
        sha: shaAt(src, index) ?? '',
        exists: file.exists,
        text: file.text,
        binary: file.binary,
        hash: file.text === null ? null : textHash(file.text),
        secret: rules.secret(path),
      };
    },

    blame: (src: HistorySource, asked: { path: string; rev?: string | null; text?: string | null }): GitBlame => {
      const params = { path: asked.path, rev: asked.rev ?? undefined, text: asked.text ?? undefined };
      rules.checkPath(params.path);
      if (params.rev !== undefined && params.text !== undefined)
        fail('invalid-params', 'text is for the file on disk, not a revision', { field: 'text' });
      const top = params.rev === undefined ? src.commits.length - 1 : indexOf(src, params.rev, 'rev');
      // Each line's commit index from the oldest version that has the file up to `top`.
      let owners: (number | null)[] = [];
      let text: string | null = null;
      for (let i = 0; i <= top; i++) {
        const file = treeAt(src, i).get(params.path);
        if (file === undefined) {
          owners = [];
          text = null;
          continue;
        }
        if (typeof file !== 'string') return fail('binary', `${params.path} is a binary file`);
        if (text === file) continue;
        const map = text === null ? linesOf(file).map(() => null) : lineMap(text, file);
        owners = map.map(old => (old === null ? i : (owners[old] ?? i)));
        text = file;
      }
      let current: (number | null)[] = owners;
      if (params.rev === undefined) {
        const onDisk = params.text ?? src.disk.get(params.path);
        if (onDisk === undefined) return fail('not-found', `no file ${params.path}`);
        if (typeof onDisk !== 'string') return fail('binary', `${params.path} is a binary file`);
        const committed: string | null = text;
        current =
          committed === null
            ? linesOf(onDisk).map(() => null)
            : lineMap(committed, onDisk).map(old => (old === null ? null : (owners[old] ?? null)));
      } else if (text === null) fail('not-found', `no file ${params.path} in ${params.rev}`);
      const used = [...new Set(current.filter((i): i is number => i !== null))].sort((a, b) => b - a);
      const at = new Map(used.map((index, n) => [index, n]));
      return {
        commits: used.map(index => blameCommitOf(src, index)),
        lines: current.map(index => (index === null ? null : at.get(index)!)),
      };
    },

    blockHistory: (
      src: HistorySource,
      params: { path: string; start: number; end: number; text?: string | null },
    ): BlockHistory => {
      rules.checkPath(params.path);
      const onDisk = params.text ?? src.disk.get(params.path);
      if (onDisk === undefined) fail('not-found', `no file ${params.path}`);
      if (typeof onDisk !== 'string') fail('binary', `${params.path} is a binary file`);
      const count = linesOf(onDisk as string).length;
      if (!Number.isInteger(params.start) || params.start < 0 || params.start >= count)
        fail('invalid-params', 'start is not a line of the file', { field: 'start' });
      if (!Number.isInteger(params.end) || params.end < params.start || params.end >= count)
        fail('invalid-params', 'end is not a line of the file at or after start', { field: 'end' });
      /** The lines of `range` in `newText`, as they were in `oldText` (null: none of them was there). */
      const back = (oldText: string, newText: string, range: [number, number]): [number, number] | null => {
        const map = lineMap(oldText, newText);
        const kept = map.slice(range[0], range[1] + 1).filter((l): l is number => l !== null);
        return kept.length ? [Math.min(...kept), Math.max(...kept)] : null;
      };
      const slice = (text: string, range: [number, number]) =>
        linesOf(text)
          .slice(range[0], range[1] + 1)
          .join('\n');
      const last = src.commits.length - 1;
      const headText = treeAt(src, last).get(params.path);
      let range: [number, number] | null =
        typeof headText === 'string' ? back(headText, onDisk as string, [params.start, params.end]) : null;
      const headLines = range;
      const revisions: BlockHistory['revisions'] = [];
      for (let i = last; i >= 0 && range; i--) {
        const after = treeAt(src, i).get(params.path);
        const before = treeAt(src, i - 1).get(params.path);
        if (typeof after !== 'string') break;
        if (before === after) continue;
        const oldText = typeof before === 'string' ? before : '';
        const earlier = typeof before === 'string' ? back(oldText, after, range) : null;
        const afterSlice = slice(after, range);
        const beforeSlice = earlier ? slice(oldText, earlier) : '';
        if (beforeSlice !== afterSlice)
          revisions.push({
            ...blameCommitOf(src, i),
            path: params.path,
            before: beforeSlice,
            after: afterSlice,
            beforeLine: earlier ? earlier[0] : 0,
            afterLine: range[0],
          });
        range = earlier;
      }
      return { headLines, revisions, truncated: false };
    },
  };
};
