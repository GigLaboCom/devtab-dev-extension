/**
 * `demoBackend` — the seam `ProjectBackend` (../backend.ts) on the invented projects of ./data.ts, held in memory for the
 * life of the page: what a person (and the store's reviewer) sees without the companion. Every method of the API
 * answers as the companion would, by the same rules — the classes, the protected places, the secrets, the limits —, so
 * every action on the page visibly does something: an edit saves itself, a commit moves files out of the changes and
 * into the commits to push, an undo brings them back, a push empties the list, a restore changes the file. Nothing
 * leaves the page; a reload starts the demo again.
 *
 * Branches (D73) are lines of commits of their own that share the commits they started from: switching between them
 * changes HEAD's files and the files on disk that differ, by the companion's rules — refused when a file it would write
 * or delete is changed on disk (no copy: what is written is HEAD's); with Smart or Force Checkout (D78) the files in the
 * way get copies first, one group of the local history.
 *
 * A rename the page makes (`file.rename`) is kept as the companion keeps it (./renames.ts): a copy «Before rename» of
 * each text file at its old path, the server's «Deleted» after it, then the link; `history.file` and `history.project`
 * asked with `renames: true` follow the links, every `history.file` names the newest rename that brought the file to its
 * path, and `diff.sides` and `history.restore` take a point of an earlier name for the file as it is named now.
 *
 * The copies of one action of several files — deleting a folder, discarding changes, Smart or Force Checkout — are one
 * group of the local history, at a time no other group of the project has (./groups.ts); `history.project` asked with
 * `groups: true` folds them and `history.group` lists them. The page's commit, undo, push, a pull that brought commits
 * and a switch leave the companion's marks of kind `system`, each told as `history.changed`.
 *
 * Tests reach the states that need the outside world through `controls`: a file changed on disk while it is edited
 * (a save then meets `conflict`), a hook that fails with its output streamed, a hook's tool not found, a hook that runs
 * out of time, a rejected push, a fetch that does not reach the remote, a pause of the companion.
 */
import { bringBack } from './bringBack';
import { completeNames, completePaths } from './completions';
import { DEMO_IDENTITY, DEMO_LOCATIONS, DEMO_PROJECTS, DEMO_REMOTE_HOST } from './data';
import { applyHunks, lineHunks, textHash } from './diff';
import { gitHistory, lineTree } from './gitHistory';
import { graphMethods, keptOnly, nameSha } from './graph';
import { foldedKeys, groupPage, groupTime, inFolded, systemMarkName, windowGroups } from './groups';
import { fileMarks, newestMarks, windowMarks } from './marks';
import { MAX_HOPS, belongs, chain, holds, renamedAway, renamedTo } from './renames';
import { findSymbols, outlineSymbols, symbolStatus } from './symbols';
import { branchNameProblem } from '../branchName';
import { MARK_NAME_CHARS, markNameProblem, trimmedMarkName } from '../markName';
import { CompanionError } from '../types';
import type { CallOptions, ConnectionState, ProjectBackend } from '../backend';
import type {
  CheckedOut,
  CheckoutChanges,
  CheckoutMode,
  ChunkHunk,
  CompanionEvent,
  DiffSides,
  ErrorCode,
  FilePoint,
  FileText,
  FoundFile,
  GitBranch,
  GitRefs,
  GitStatus,
  GraphRef,
  Mark,
  Method,
  OutputLine,
  Params,
  ProjectClass,
  ProjectId,
  ProjectPoint,
  ProjectState,
  ProjectSummary,
  Result,
  SearchHit,
  StatusFile,
  TreeEntry,
  TrustedLocation,
  Via,
} from '../types';
import type { DemoFile, DemoProjectSeed } from './data';
import type { HistoryParent, HistorySource } from './gitHistory';
import type { GraphCommit, GraphSource } from './graph';
import type { PageRename } from './renames';

/** The limits of the API (§5.5). */
export const LIMITS = {
  textBytes: 5 * 1024 * 1024,
  treeEntries: 5000,
  matches: 5000,
  deleteFiles: 2000,
  historyPage: 500,
  /** Marks of one project's history, of both kinds (`maxMarks`), and the longest label's name (`maxMarkNameChars`). */
  marks: 1000,
  markNameChars: MARK_NAME_CHARS,
} as const;

/** The characters of an id's base32 part, as the companion writes them. */
const BASE32 = 'abcdefghijklmnopqrstuvwxyz234567';
/** A mark's id as the companion makes one. */
const MARK_ID = /^m_[a-z2-7]{10}$/;

/** A hook's failure the next commit meets. */
export type HookFailure =
  | { code: 'hook-failed'; hook?: string; output?: string[] }
  | { code: 'hook-tool-missing'; hook?: string; tool?: string }
  | { code: 'hook-timeout'; hook?: string };

export type PushFailure =
  'push-rejected' | 'push-remote-rejected' | 'push-auth-failed' | 'push-needs-input' | 'push-timeout' | 'push-network';

/** What the next fetch meets (`fetch-failed`, by its reason): the same git and credentials as a push. */
export type FetchFailure = 'network' | 'auth' | 'needs-input' | 'timeout';

export interface DemoControls {
  /** Someone else changed (or, with null, deleted) the file on disk: the next save from an older text conflicts. */
  changeOnDisk(project: ProjectId, path: string, text: string | null): void;
  failNextCommit(failure: HookFailure): void;
  failNextPush(code: PushFailure): void;
  failNextFetch(code: FetchFailure): void;
  /** No `user.name` / `user.email` in git's configuration (null), or this identity. */
  setIdentity(identity: { name: string; email: string } | null): void;
  /** The companion's pause of writes (`devtab pause`), or its end. */
  setPaused(paused: boolean): void;
}

export interface DemoOptions {
  now?: () => number;
  /** How the demo waits between the lines of a hook's or a push's output, and between the files of a search. */
  wait?: (ms: number) => Promise<void>;
  projects?: readonly DemoProjectSeed[];
  locations?: readonly TrustedLocation[];
  /** Methods the demo does not offer, as a companion older than them (`welcome.methods`). */
  without?: readonly Method[];
  /**
   * The commit graph of every project from these commits instead of its own (the seam's contract suite lays out a
   * graph of its own); newest first, each parent by name, the first parent first.
   */
  graphHistory?: readonly { name: string; parents: readonly string[] }[];
}

export type DemoBackend = ProjectBackend & { readonly controls: DemoControls };

interface Commit {
  sha: string;
  summary: string;
  message: string;
  author: string;
  timeMs: number;
  pushed: boolean;
  before: Map<string, DemoFile | null>;
  /** A merge's parents after the first: commits of a branch the log does not list. */
  merged?: HistoryParent[];
}

interface RemoteCommit {
  summary: string;
  author: string;
  timeMs: number;
  files: Map<string, string | null>;
}

interface Point {
  point: string;
  path: string;
  label: string;
  source: FilePoint['source'];
  timeMs: number;
  /** Null: a moment noted without its text (`Before create`, `Deleted while away`), as the companion's `c:none`. */
  text: string | null;
  session?: string;
  /** The local history's group the point belongs to (D77: `Before switching init → main`); all of it at one time. */
  group?: string;
}

/** A branch's line: its commits oldest first (shared with the lines it started from), its files, what it follows. */
interface Line {
  commits: Commit[];
  head: Map<string, DemoFile>;
  upstream: string | null;
  behind: number;
  remote: RemoteCommit[];
}

interface Project {
  seed: DemoProjectSeed;
  /** The branch checked out; its line is the project's own fields (`commits`, `head`, `upstream`, …). */
  branch: string;
  /** The other local branches, by name. */
  lines: Map<string, Line>;
  /** A remote's branches no local branch follows (`origin/feature/x`): the others come from their local's commits. */
  remotes: Map<string, { commits: Commit[]; head: Map<string, DemoFile> }>;
  /** The local branches switched to, newest first. */
  recent: string[];
  /** Deleted branches' lines: their commits stay, as git keeps them, for a branch made again on one. */
  dropped: Line[];
  class: ProjectClass;
  via: Via;
  present: boolean;
  head: Map<string, DemoFile>;
  disk: Map<string, DemoFile>;
  mtimes: Map<string, number>;
  renames: Map<string, string>;
  stagedOutside: Set<string>;
  conflicted: Set<string>;
  commits: Commit[];
  upstream: string | null;
  behind: number;
  /** The remote branch's commits the branch does not have, oldest first: the first `behind` are fetched. */
  remote: RemoteCommit[];
  /** When the last fetch was; null: never. */
  lastFetch: number | null;
  points: Point[];
  /** The marks of its history (labels a person put), oldest first. */
  marks: Mark[];
  /** The renames and moves the page made, in the order they were kept (./renames.ts). */
  pageRenames: PageRename[];
  /** The stretches the companion did not watch the project. */
  gaps: { from: number; to: number }[];
  messages: string[];
  /** Editing sessions seen, and the hash each last saved. */
  sessions: Map<string, string>;
}

const fail = (code: ErrorCode, message: string, data?: Record<string, unknown>): never => {
  throw new CompanionError(code, message, data);
};

const realWait = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

// ---- the rules of paths (§4.5, §5.3, §5.4) -----------------------------------------------------------------------

const SECRET = [
  /^\.env$/,
  /^\.env\..+/,
  /\.pem$/,
  /\.key$/,
  /\.p12$/,
  /\.pfx$/,
  /\.keystore$/,
  /\.jks$/,
  /^id_rsa/,
  /^id_ed25519/,
  /^id_ecdsa/,
  /^\.npmrc$/,
  /^\.pypirc$/,
  /^\.netrc$/,
  /^\.git-credentials$/,
  /^credentials\.json$/,
  /\.tfvars$/,
];

/** The places whose files run code by themselves or change what git runs: writable in «mine», marked (Р25). */
const PROTECTED: readonly [RegExp, string][] = [
  [/^(\.githooks|\.husky)\//, 'hooks'],
  [/^\.(gitattributes|gitmodules)$/, 'git attributes'],
  [/^(\.pre-commit-config\.yaml|\.?lefthook\.yml|lint-staged\.config\..+|\.lintstagedrc.*)$/, 'commit checks'],
  [/^(\.openidea|\.idea|\.devcontainer)\/|^\.vscode\/(tasks|settings)\.json$|^devcontainer\.json$/, 'tool settings'],
  [
    /^(\.envrc|\.tool-versions|\.?mise\.toml|\.nvmrc|\.node-version|\.python-version|\.ruby-version)$/,
    'shell environment',
  ],
  [/^\.cargo\/config(\.toml)?$|^rust-toolchain(\.toml)?$/, 'toolchain'],
];

const baseName = (path: string): string => path.slice(path.lastIndexOf('/') + 1);
export const isSecretPath = (path: string): boolean => SECRET.some(rule => rule.test(baseName(path)));
export const protectedRule = (path: string): string | undefined => PROTECTED.find(([rule]) => rule.test(path))?.[1];
const isGitPath = (path: string): boolean => path === '.git' || path.startsWith('.git/');
/** A path as one word of a shell command: as it is when it is plain, in single quotes otherwise. */
const shellWord = (path: string): string =>
  /^[\w~@%+=:,./-]+$/.test(path) ? path : `'${path.replace(/'/g, `'\\''`)}'`;

const checkPath = (path: string, field = 'path'): void => {
  if (typeof path !== 'string') fail('invalid-params', `${field} must be a string`, { field });
  if (path === '') return;
  const bad =
    path.startsWith('/') ||
    path.includes('\\') ||
    // eslint-disable-next-line no-control-regex
    /[\u0000-\u001f\u007f]/.test(path) ||
    path.length > 4096 ||
    path.split('/').some(segment => segment === '' || segment === '.' || segment === '..' || segment.length > 255);
  if (bad) fail('invalid-path', `not a path inside the project: ${JSON.stringify(path)}`);
};

const isText = (file: DemoFile | undefined): file is string => typeof file === 'string';
const sizeOf = (file: DemoFile): number =>
  typeof file === 'string'
    ? new TextEncoder().encode(file).length
    : 'binary' in file
      ? file.binary
      : 'large' in file
        ? file.large
        : 0;

/** The text of a file, or the error the API gives for one that is not text. */
const textOf = (file: DemoFile | undefined, path: string): string => {
  if (file === undefined) return fail('not-found', `no file ${path}`);
  if (typeof file === 'string') return file;
  if ('binary' in file) return fail('binary', `${path} is a binary file`, { size: file.binary });
  if ('large' in file)
    return fail('too-large', `${path} is larger than the limit`, { size: file.large, limit: LIMITS.textBytes });
  return fail('outside-project', `${path} is a link that leads out of the project`);
};

// ---- the backend --------------------------------------------------------------------------------------------------

export const demoBackend = (options: DemoOptions = {}): DemoBackend => {
  const now = options.now ?? Date.now;
  const wait = options.wait ?? realWait;
  const opened = now();
  const ago = (minutes: number): number => opened - minutes * 60_000;
  let counter = 0;
  const shaOf = (seed: string): string => {
    counter++;
    const part = (s: string) => textHash(`${s}:${counter}`).slice(5);
    return (part(seed) + part(seed + 'a') + part(seed + 'b')).slice(0, 40);
  };
  /** A mark's id as the companion makes one: `m_` and ten base32 characters, never the same twice. */
  const markId = (seed: string): string => {
    counter++;
    const hex = textHash(`${seed}:${counter}`).slice(5);
    return `m_${[...hex.slice(0, 10)].map(d => BASE32[(parseInt(d, 16) * 2 + counter) % 32]).join('')}`;
  };

  const projects = new Map<ProjectId, Project>();
  for (const seed of options.projects ?? DEMO_PROJECTS) {
    const commits: Commit[] = seed.commits.map(c => ({
      sha: shaOf(`${seed.id}:${c.summary}`),
      summary: c.summary,
      message: c.summary,
      author: c.author,
      timeMs: ago(c.ago),
      pushed: c.pushed,
      before: new Map(Object.entries(c.before ?? {})),
      ...(c.merged && {
        merged: c.merged.map(m => ({
          sha: shaOf(`${seed.id}:${m.summary}`),
          summary: m.summary,
          author: m.author,
          timeMs: ago(m.ago),
          differs: new Map(Object.entries(m.files)),
        })),
      }),
    }));
    const disk = new Map(Object.entries(seed.disk));
    const points: Point[] = seed.history.map((h, i) => ({
      point: `s:${seed.id}-${i}@${ago(h.ago)}`,
      path: h.path,
      label: h.label,
      source: h.source,
      timeMs: ago(h.ago),
      text: h.text,
      ...(h.group !== undefined && { group: h.group }),
    }));
    const head = new Map(Object.entries(seed.head));
    const lines = new Map<string, Line>();
    const remotes = new Map<string, { commits: Commit[]; head: Map<string, DemoFile> }>();
    for (const b of seed.branches ?? []) {
      // A branch on a remote has the commits it started from there too: copies marked pushed, the same ids.
      const onRemote = !!b.remote || !!b.upstream;
      const own = commits.slice(0, b.at + 1).map(c => (onRemote && !c.pushed ? { ...c, pushed: true } : c));
      const files = lineTree({ commits, head }, b.at);
      for (const c of b.commits ?? []) {
        const before = new Map<string, DemoFile | null>();
        for (const [path, text] of Object.entries(c.files)) {
          before.set(path, files.get(path) ?? null);
          if (text === null) files.delete(path);
          else files.set(path, text);
        }
        own.push({
          sha: shaOf(`${seed.id}:${b.name}:${c.summary}`),
          summary: c.summary,
          message: c.summary,
          author: c.author,
          timeMs: ago(c.ago),
          pushed: onRemote,
          before,
        });
      }
      if (b.remote) remotes.set(b.name, { commits: own, head: files });
      else lines.set(b.name, { commits: own, head: files, upstream: b.upstream ?? null, behind: 0, remote: [] });
    }
    projects.set(seed.id, {
      seed,
      branch: seed.branch,
      lines,
      remotes,
      recent: [...(seed.recent ?? [])],
      dropped: [],
      class: seed.class,
      via: seed.via,
      present: true,
      head,
      disk,
      mtimes: new Map([...disk.keys()].map((path, i) => [path, ago(DAY_MINUTES + i)])),
      renames: new Map(Object.entries(seed.renames ?? {})),
      stagedOutside: new Set(seed.stagedOutside),
      conflicted: new Set(seed.conflicted),
      commits,
      upstream: seed.upstream,
      behind: seed.behind,
      remote: (seed.remoteCommits ?? []).map(c => ({
        summary: c.summary,
        author: c.author,
        timeMs: ago(c.ago),
        files: new Map(Object.entries(c.files)),
      })),
      lastFetch: seed.fetchedAgo == null ? null : ago(seed.fetchedAgo),
      points,
      marks: newestMarks(
        (seed.marks ?? []).map((m, i): Mark => {
          if ('name' in m)
            return { id: markId(`${seed.id}:${m.name}:${i}`), timeMs: ago(m.ago), kind: 'user', name: m.name };
          // The companion's mark of the page's commit of that summary.
          const spec = { operation: 'commit' as const, sha: shaOf(`${seed.id}:${m.commit}`), branch: seed.branch };
          const name = systemMarkName(spec);
          return { id: markId(`${seed.id}:${name}:${i}`), timeMs: ago(m.ago), kind: 'system', name, ...spec };
        }),
      ).reverse(),
      pageRenames: (seed.pageRenames ?? []).map(r => ({
        timeMs: ago(r.ago),
        from: r.from,
        to: r.to,
        kind: 'file' as const,
      })),
      gaps: (seed.gaps ?? []).map(g => ({ from: ago(g.fromAgo), to: ago(g.toAgo) })),
      messages: [...seed.messages],
      sessions: new Map(),
    });
  }
  const locations = (options.locations ?? DEMO_LOCATIONS).map(l => ({ ...l }));

  let identity: { name: string; email: string } | null = { ...DEMO_IDENTITY };
  let paused = false;
  let nextCommitFailure: HookFailure | null = null;
  let nextPushFailure: PushFailure | null = null;
  let nextFetchFailure: FetchFailure | null = null;

  const listeners = new Map<ProjectId | null, Set<(event: CompanionEvent) => void>>();
  const stateListeners = new Set<(state: ConnectionState) => void>();
  let disposed = false;

  const emit = (event: CompanionEvent): void => {
    // An event about the companion (no project) reaches every listener.
    const heard =
      event.project === null
        ? [...listeners.values()].flatMap(set => [...set])
        : [...(listeners.get(event.project) ?? [])];
    queueMicrotask(() => {
      if (disposed) return;
      for (const listener of heard)
        try {
          listener(event);
        } catch {
          // One listener's failure spoils no other.
        }
    });
  };
  const changed = (project: ProjectId, paths: string[]): void => {
    emit({ name: 'files.changed', project, data: { paths, more: false } });
    emit({ name: 'history.appeared', project, data: { paths } });
  };

  /** A project's files on disk as completion reads them. */
  const completionFiles = (p: Project) => ({
    entries: () => [...p.disk].map(([path, file]) => [path, isText(file) ? file : null] as const),
    secret: isSecretPath,
  });
  const projectOf = (id: ProjectId): Project => {
    const project = projects.get(id);
    if (!project || !project.present) return fail('not-found', `no project ${String(id)}`);
    return project;
  };

  const headSha = (p: Project): string => p.commits.at(-1)?.sha ?? '0'.repeat(40);
  /** A commit as `git.outgoing` and `git.status.head` name it. */
  const commitOf = (c: Commit) => ({
    sha: c.sha,
    short: c.sha.slice(0, 7),
    summary: c.summary,
    author: c.author,
    timeMs: c.timeMs,
  });
  /** Whether the person made it: the demo's commits name their author only, so by the identity's name. */
  const mine = (author: string): boolean => author === identity?.name;
  // The git history (D71): read from the commits, HEAD and the disk the demo keeps, by the companion's rules.
  const history = gitHistory({ fail, checkPath, secret: isSecretPath, mine });
  // The commit graph (`git.graph.*`): the same commits, a merge's other parents among them.
  const graph = graphMethods({ fail });
  /** The commits of the graph: the log's line, and the commits a merge took from the branch it merged. */
  const graphCommitsOf = (p: Project): GraphCommit[] => {
    if (options.graphHistory) {
      const names = options.graphHistory;
      return names.map((c, i) => ({
        sha: nameSha(c.name),
        summary: c.name,
        author: DEMO_IDENTITY.name,
        mine: mine(DEMO_IDENTITY.name),
        timeMs: now() - i * 60_000,
        parents: c.parents.map(name => ({ sha: nameSha(name), dashed: false })),
        refs: i === 0 ? [{ name: 'HEAD', kind: 'head', current: false }] : [],
      }));
    }
    // Every branch's line (D73), each commit once: its parent the one before it on its line; the branches' labels at
    // their commits, HEAD at the branch checked out.
    const refs = refsOf(p);
    const labels = new Map<string, GraphRef[]>();
    const label = (sha: string, ref: GraphRef): void => void labels.set(sha, [...(labels.get(sha) ?? []), ref]);
    if (p.commits.length) label(headSha(p), { name: 'HEAD', kind: 'head', current: false });
    for (const b of refs.branches)
      label(b.sha, { name: b.name, kind: b.remote ? 'remote' : 'local', current: b.current });
    const seen = new Set<string>();
    const commits: GraphCommit[] = [];
    for (const line of [ownLine(p), ...p.lines.values(), ...remoteLines(p).values()])
      line.commits.forEach((c, i) => {
        if (seen.has(c.sha)) return;
        seen.add(c.sha);
        const parent = i > 0 ? line.commits[i - 1]!.sha : null;
        commits.push({
          sha: c.sha,
          summary: c.summary,
          author: c.author,
          mine: mine(c.author),
          timeMs: c.timeMs,
          parents: [
            ...(parent ? [{ sha: parent, dashed: false }] : []),
            ...(c.merged ?? []).map(m => ({ sha: m.sha, dashed: false })),
          ],
          refs: labels.get(c.sha) ?? [],
        });
        // A merge's other parent left the line at the merge's first parent.
        for (const m of c.merged ?? [])
          if (!seen.has(m.sha)) {
            seen.add(m.sha);
            commits.push({
              sha: m.sha,
              summary: m.summary,
              author: m.author,
              mine: mine(m.author),
              timeMs: m.timeMs,
              parents: parent ? [{ sha: parent, dashed: false }] : [],
              refs: [],
            });
          }
      });
    return commits;
  };
  const graphSourceOf = (p: Project): GraphSource => ({
    commits: query => {
      const all = graphCommitsOf(p);
      if (!query.text && !query.author && !query.path) return all;
      // What the log finds by the same question, page by page; the graph keeps those commits.
      const kept = new Set<string>();
      for (let cursor: string | undefined, guard = 0; guard < 1000; guard++) {
        const page = history.log(historyOf(p), {
          project: p.seed.id,
          limit: 200,
          ...(query.text && { text: query.text }),
          ...(query.author && { author: query.author }),
          ...(query.path && { path: query.path }),
          ...(cursor !== undefined && { cursor }),
        });
        for (const c of page.commits) kept.add(c.sha);
        if (!page.next) break;
        cursor = page.next;
      }
      return keptOnly(all, kept);
    },
    headSha: options.graphHistory ? (graphCommitsOf(p)[0]?.sha ?? null) : p.commits.length ? headSha(p) : null,
    current: p.branch,
    // A new, renamed or deleted branch changes the labels: the snapshot is stale then too.
    stamp: `${p.commits.length}:${headSha(p)}:${refsOf(p)
      .branches.map(b => `${b.name}@${b.sha}`)
      .join(',')}`,
  });
  const historyOf = (p: Project): HistorySource => ({
    commits: p.commits,
    head: p.head,
    disk: p.disk,
    branch: p.branch,
    tips: refsOf(p)
      .branches.filter(b => !b.current)
      .map(b => ({ name: b.name, sha: b.sha })),
    others: [...p.lines.values(), ...remoteLines(p).values()],
    ignored: path => isIgnored(p, path),
  });

  // ---- branches (D73) -------------------------------------------------------------------------------------------

  /** The branch checked out, as a line. */
  const ownLine = (p: Project): Line => ({
    commits: p.commits,
    head: p.head,
    upstream: p.upstream,
    behind: p.behind,
    remote: p.remote,
  });
  /** Every local branch, the one checked out first. */
  const localLines = (p: Project): [string, Line][] => [[p.branch, ownLine(p)], ...p.lines];
  /** The newest pushed commit of a line; -1: none. */
  const pushedAt = (line: { commits: readonly Commit[] }): number => {
    for (let i = line.commits.length - 1; i >= 0; i--) if (line.commits[i]!.pushed) return i;
    return -1;
  };
  type RemoteLine = { commits: Commit[]; head: Map<string, DemoFile> };
  /** A remote's branches: each local one's upstream at its newest pushed commit, and those no local branch follows. */
  const remoteLines = (p: Project): Map<string, RemoteLine> => {
    const found = new Map(p.remotes);
    for (const [, line] of localLines(p)) {
      const at = pushedAt(line);
      if (line.upstream && at >= 0)
        found.set(line.upstream, { commits: line.commits.slice(0, at + 1), head: lineTree(line, at) });
    }
    return found;
  };
  /** The branch the log compares a branch with, as the companion picks it: not the one checked out, nor its upstream. */
  const MAIN_NAMES = ['main', 'master', 'origin/main', 'origin/master'];
  const refsOf = (p: Project): GitRefs => {
    const branches: GitBranch[] = [];
    for (const [name, line] of localLines(p)) {
      const tip = line.commits.at(-1);
      if (!tip) continue;
      const counted = line.upstream !== null && pushedAt(line) >= 0;
      branches.push({
        name,
        remote: false,
        current: name === p.branch,
        sha: tip.sha,
        upstream: line.upstream,
        ahead: counted ? line.commits.filter(c => !c.pushed).length : null,
        behind: counted ? line.behind : null,
        timeMs: tip.timeMs,
      });
    }
    for (const [name, line] of remoteLines(p)) {
      const tip = line.commits.at(-1);
      if (tip) branches.push({ name, remote: true, current: false, sha: tip.sha, upstream: null, timeMs: tip.timeMs });
    }
    branches.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    const names = new Set(branches.map(b => b.name));
    return {
      repository: true,
      head: { branch: p.branch, sha: p.commits.at(-1)?.sha ?? null },
      branches: p.commits.length ? branches : [],
      tags: [],
      main: MAIN_NAMES.find(n => names.has(n) && n !== p.branch && n !== p.upstream) ?? null,
      recent: p.recent.filter(n => n === p.branch || p.lines.has(n)),
      truncated: false,
    };
  };
  /** A branch was not changed: why, with the same for a terminal in the project's folder. */
  const branchRefusal = (p: Project, reason: string, command: string, data: Record<string, unknown> = {}): never =>
    fail('branch-unavailable', `the branch was not changed: ${reason}`, {
      reason,
      command: `cd ${shellWord(p.seed.displayPath)} && ${command}`,
      ...data,
    });
  /** The checks of every write of git from the page. */
  const gitWritable = (p: Project): void => {
    if (p.class !== 'mine') fail('not-mine', 'the project is «view»: the page may not change its branches');
    if (paused) fail('paused', 'the companion has paused writes');
  };
  const checkName = (name: unknown, field: string): void => {
    const problem = typeof name === 'string' ? branchNameProblem(name) : 'empty';
    if (problem) fail('invalid-params', `${field} is not a branch name: ${problem}`, { field });
  };
  /** A name no local branch, folder of branches or remote branch has (`exists`, `clash`, `remote-name`). */
  const nameFree = (p: Project, name: string, command: string, except?: string): void => {
    const locals = [p.branch, ...p.lines.keys()].filter(n => n !== except);
    if (locals.includes(name)) branchRefusal(p, 'exists', command);
    if (locals.some(n => n.startsWith(`${name}/`) || name.startsWith(`${n}/`))) branchRefusal(p, 'clash', command);
    if (remoteLines(p).has(name)) branchRefusal(p, 'remote-name', command);
  };
  const sameFile = (a: DemoFile | undefined, b: DemoFile | undefined): boolean =>
    a === undefined || b === undefined ? a === b : hashOf(a) === hashOf(b);
  /**
   * Switches to a local branch's line (one kept or one just made), as the companion: refused while a merge is in
   * progress, or — without a mode — when a file it would write or delete is not HEAD's on disk (changed, new, ignored or
   * deleted); then everything it writes is HEAD's, kept by git, and no copy is made (D77). With a mode the person chose
   * (D78) the files in the way get copies first, one group of the local history («Before switching main → x»): `force`
   * writes over them, `smart` hides their changes and brings them back after (./bringBack.ts), with conflict marks
   * where they do not come back cleanly — those stay in the «stash». Answers how many files it changed, and what a mode
   * did with the files in the way.
   */
  const switchTo = (
    p: Project,
    name: string,
    target: Line,
    command: string,
    mode: CheckoutMode | null = null,
  ): { files: number; changes?: CheckoutChanges } => {
    if (p.conflicted.size) branchRefusal(p, 'operation', command);
    const paths = [...new Set([...p.head.keys(), ...target.head.keys()])]
      .filter(path => !sameFile(p.head.get(path), target.head.get(path)))
      .sort();
    const dirty = paths.filter(path => !sameFile(p.disk.get(path), p.head.get(path)));
    if (dirty.length && !mode) branchRefusal(p, 'local-changes', command, { paths: dirty.slice(0, 100), outside: 0 });
    // A secret is switched as any file: git writes what was committed. In the way, it gets no copy (the local history
    // never holds one), so force keeps the stash for it.
    // What smart hides: the person's text of each file in the way, and HEAD's it was made from.
    const hidden =
      mode === 'smart' ? dirty.map(path => ({ path, mine: p.disk.get(path), base: p.head.get(path) })) : [];
    const copied = dirty.filter(path => !isSecretPath(path));
    const group = copied.length ? `Before switching ${p.branch} → ${name}` : null;
    const groupTimeMs = groupTime(p.points, now());
    const from = p.branch;
    for (const path of copied) {
      const current = p.disk.get(path);
      point(p, path, 'Before checkout', isText(current) ? current : null, { group: group!, timeMs: groupTimeMs });
    }
    p.lines.set(p.branch, ownLine(p));
    p.lines.delete(name);
    p.branch = name;
    p.commits = target.commits;
    p.head = target.head;
    p.upstream = target.upstream;
    p.behind = target.behind;
    p.remote = target.remote;
    for (const path of paths) setDisk(p, path, target.head.get(path) ?? null);
    p.recent = [name, ...p.recent.filter(n => n !== name)].slice(0, 20);
    // Smart: the hidden changes come back onto the new branch's files; a conflict stays marked (and in the stash).
    const conflicts: string[] = [];
    for (const { path, mine, base } of hidden) {
      const theirs = target.head.get(path);
      const back =
        isText(mine) && (theirs === undefined || isText(theirs)) && (base === undefined || isText(base))
          ? bringBack(base ?? null, mine, theirs ?? '')
          : null;
      if (back && !back.conflict) {
        setDisk(p, path, back.text);
        continue;
      }
      conflicts.push(path);
      if (back) setDisk(p, path, back.text);
      p.conflicted.add(path);
    }
    if (paths.length) changed(p.seed.id, paths);
    emit({ name: 'git.changed', project: p.seed.id, data: {} });
    emit({ name: 'project.changed', project: p.seed.id, data: {} });
    // The switch done: the companion's mark of it, after its group of copies.
    systemMark(p, { operation: 'checkout', sha: headSha(p), branch: name, from });
    if (!mode || !dirty.length) return { files: paths.length };
    const restored = mode === 'smart' && conflicts.length === 0;
    return {
      files: paths.length,
      changes: {
        mode,
        paths: dirty.slice(0, 100),
        outside: 0,
        group,
        groupTimeMs: group ? groupTimeMs : null,
        restored,
        conflicts: conflicts.slice(0, 100),
        conflictsOutside: 0,
        ...(mode === 'smart' &&
          !restored && {
            stash: nameSha(`stash ${p.seed.id} ${groupTimeMs}`),
            command: `cd ${shellWord(p.seed.displayPath)} && git status`,
          }),
        ...(mode === 'force' &&
          copied.length < dirty.length && { stash: nameSha(`stash ${p.seed.id} ${groupTimeMs}`) }),
      },
    };
  };
  /** Where a new branch starts: HEAD, or a commit of any branch — a deleted one's too (to make it again). */
  const startOf = (p: Project, from: string, command: string): { line: RemoteLine; index: number } => {
    if (from === 'HEAD') return { line: ownLine(p), index: p.commits.length - 1 };
    if (!/^[0-9a-f]{7,64}$/i.test(from)) return fail('invalid-params', 'from is not a commit', { field: 'from' });
    const wanted = from.toLowerCase();
    for (const line of [ownLine(p), ...p.lines.values(), ...remoteLines(p).values(), ...p.dropped]) {
      const index = line.commits.findIndex(c => c.sha.startsWith(wanted));
      if (index >= 0) return { line, index };
    }
    return branchRefusal(p, 'not-found', command);
  };
  /** What a switch answers, from the branch checked out now; what a mode did with the files in the way (D78). */
  const checkedOut = (
    p: Project,
    created: boolean,
    { files, changes }: { files: number; changes?: CheckoutChanges },
  ): CheckedOut => ({
    branch: p.branch,
    created,
    upstream: p.upstream,
    ahead: p.upstream ? p.commits.filter(c => !c.pushed).length : 0,
    behind: p.behind,
    files,
    headSha: headSha(p),
    ...(changes && { changes }),
  });
  /** No remote to push to: what the companion answers, with the command that adds one in a terminal. */
  const noRemote = (p: Project): never =>
    fail('push-remote-ambiguous', 'the project has no remote', {
      remotes: [],
      command: `cd ${shellWord(p.seed.displayPath)} && git remote add origin URL`,
    });

  const isIgnored = (p: Project, path: string): boolean =>
    p.seed.ignore.some(rule =>
      rule.endsWith('/')
        ? path === rule.slice(0, -1) || path.startsWith(rule) || path.includes(`/${rule}`)
        : baseName(path) === rule,
    );

  const point = (p: Project, path: string, label: string, text: string | null, extra: Partial<Point> = {}): Point => {
    const timeMs = extra.timeMs ?? now();
    const made: Point = {
      point: `c:${textHash(`${p.seed.id}:${path}:${label}:${p.points.length}`).slice(5)}@${timeMs}`,
      path,
      label,
      source: label.startsWith('Before') ? 'companion' : 'server',
      timeMs,
      text,
      ...extra,
    };
    p.points.push(made);
    return made;
  };

  /**
   * The companion's mark of its own git operation that the page asked for (history-groups-git-marks §4.5), after it
   * succeeded: not kept at the limit of marks (the operation goes on), its time never before the copies it took.
   */
  const systemMark = (p: Project, spec: Parameters<typeof systemMarkName>[0]): void => {
    if (p.marks.length >= LIMITS.marks) return;
    const name = systemMarkName(spec);
    let id = markId(`${p.seed.id}:${name}`);
    while (p.marks.some(m => m.id === id)) id = markId(`${p.seed.id}:${name}`);
    const timeMs = Math.max(now(), ...p.points.map(pt => pt.timeMs));
    p.marks.push({ id, timeMs, kind: 'system', name, ...spec });
    emit({ name: 'history.changed', project: p.seed.id, data: {} });
  };

  /** The rules every write follows (§5.3, §5.4). */
  const writable = (p: Project, path: string, field = 'path'): void => {
    if (p.class !== 'mine') fail('not-mine', 'the project is «view»: the page may not write to it');
    if (paused) fail('paused', 'the companion has paused writes');
    checkPath(path, field);
    if (path === '' || isGitPath(path))
      fail('protected-path', `${path || 'the root'} may not be written`, { rule: 'git-dir' });
    if (isSecretPath(path)) fail('secret-file', `${path} holds secrets: read only from the page`);
    const file = p.disk.get(path);
    if (file !== undefined && typeof file !== 'string' && 'link' in file)
      fail(file.link === 'outside' ? 'outside-project' : 'protected-path', `${path} is a link`, { rule: 'symlink' });
  };

  const setDisk = (p: Project, path: string, file: DemoFile | null): void => {
    if (file === null) {
      p.disk.delete(path);
      p.mtimes.delete(path);
    } else {
      p.disk.set(path, file);
      p.mtimes.set(path, now());
    }
  };

  const filesUnder = (map: Map<string, DemoFile>, dir: string): string[] =>
    [...map.keys()].filter(path => path === dir || path.startsWith(`${dir}/`));

  // ---- git status ---------------------------------------------------------------------------------------------

  const statusFiles = (p: Project): StatusFile[] => {
    const files: StatusFile[] = [];
    const renamedFrom = new Map<string, string>();
    for (const [to, from] of p.renames)
      if (p.disk.has(to) && !p.head.has(to) && p.head.has(from) && !p.disk.has(from)) renamedFrom.set(to, from);
    const hidden = new Set(renamedFrom.values());
    const paths = [...new Set([...p.head.keys(), ...p.disk.keys()])].sort();
    for (const path of paths) {
      if (hidden.has(path)) continue;
      const inHead = p.head.get(path);
      const onDisk = p.disk.get(path);
      // The text's hash for a text; for a binary or too large file only its bytes' (`diskBytesHash`), as the companion.
      const diskHash = isText(onDisk) ? textHash(onDisk) : null;
      const diskBytesHash = onDisk !== undefined && !isText(onDisk) ? hashOf(onDisk) : null;
      const entry = (change: StatusFile['change'], from: string | null = null): StatusFile => ({
        path,
        group: change === 'untracked' ? 'unversioned' : 'changes',
        change,
        renamedFrom: from,
        stagedOutside: p.stagedOutside.has(path),
        diskHash,
        diskBytesHash,
        secret: isSecretPath(path),
      });
      if (p.conflicted.has(path) && onDisk !== undefined) files.push(entry('conflicted'));
      else if (renamedFrom.has(path)) files.push(entry('renamed', renamedFrom.get(path)!));
      else if (inHead === undefined && onDisk !== undefined) {
        if (!isIgnored(p, path)) files.push(entry('untracked'));
      } else if (inHead !== undefined && onDisk === undefined) files.push(entry('deleted'));
      else if (inHead !== undefined && onDisk !== undefined && hashOf(inHead) !== hashOf(onDisk))
        files.push(entry('modified'));
    }
    return files;
  };

  const hashOf = (file: DemoFile): string =>
    typeof file === 'string' ? textHash(file) : textHash(`${JSON.stringify(file)}`);

  /** Whether a file is still the version the page showed: the text's hash, else the bytes' (both null: deleted). */
  const sameVersion = (
    now: StatusFile | undefined,
    shown: { diskHash?: string | null; diskBytesHash?: string | null },
  ): boolean =>
    (now?.diskHash ?? null) === (shown.diskHash ?? null) &&
    (now?.diskHash != null || (now?.diskBytesHash ?? null) === (shown.diskBytesHash ?? null));

  /** What HEAD holds for a path of the working tree (its old name when renamed). */
  const headFor = (p: Project, path: string): DemoFile | undefined => {
    const from = statusFiles(p).find(f => f.path === path)?.renamedFrom;
    return p.head.get(from ?? path);
  };

  // ---- streams --------------------------------------------------------------------------------------------------

  const cancelled = (signal: AbortSignal | undefined): void => {
    if (signal?.aborted) fail('cancelled', 'cancelled');
  };
  /** Git's and the hooks' output, a line at a time, as the companion streams it (`{text}`, each line with its end). */
  const emitLines = async (
    lines: readonly string[],
    opts: CallOptions<'git.commit'> | CallOptions<'git.push'>,
  ): Promise<string[]> => {
    for (const text of lines) {
      cancelled(opts.signal);
      await wait(120);
      cancelled(opts.signal);
      opts.onStream?.({ text: `${text}\n` } satisfies OutputLine);
    }
    return [...lines];
  };

  // ---- the methods --------------------------------------------------------------------------------------------

  type OpenFileMethod = Extract<Method, `openFile.${string}` | `page.${string}`>;
  // The methods only a companion has: files opened from the system (D42), scratches on disk (`scratch.*`, D58: the
  // demo's page keeps its scratches in the browser), and the page's diagnostics (`log.write`, only while the person
  // turned it on), the terminal (`terminal.*`, a section of its own), the companion's own update (`update.*`), the
  // browser profiles it keeps projects by and its window for choosing a folder. The demo offers none of them.
  type CompanionOnly =
    | OpenFileMethod
    | Extract<Method, `scratch.${string}`>
    | Extract<Method, `terminal.${string}`>
    | Extract<Method, `update.${string}`>
    | Extract<Method, `profile.${string}`>
    | 'profiles.list'
    | 'project.chooseFolder'
    | 'log.write';
  type Handler<M extends Method> = (params: Params<M>, opts: CallOptions<M>) => Result<M> | Promise<Result<M>>;
  const summaryOf = (p: Project): ProjectSummary => ({
    id: p.seed.id,
    name: p.seed.name,
    displayPath: p.seed.displayPath,
    class: p.class,
    via: p.via,
    location: p.seed.location,
    locationName: locations.find(l => l.displayPath === p.seed.location)?.name ?? null,
    branch: p.branch,
    state: 'open',
  });

  const handlers: { [M in Exclude<Method, CompanionOnly>]: Handler<M> } = {
    'companion.state': () => ({
      companion: 'demo',
      server: { state: 'running', version: 'demo' },
      env: { capturedAt: opened, path: [] },
      paused,
      problems: [],
      deletePolicy: 'trash',
      openFiles: { executes: 'edit' },
      log: { browser: 'off' },
      history: { days: 5, maxBytes: 536_870_912, ownProjects: 0 },
      folderWindow: { available: false },
    }),
    'companion.pause': () => {
      controls.setPaused(true);
      return {};
    },
    'projects.list': () => [...projects.values()].filter(p => p.present).map(summaryOf),
    'project.state': ({ project }): ProjectState => {
      const p = projectOf(project);
      return {
        class: p.class,
        via: p.via,
        location: p.seed.location,
        locationName: locations.find(l => l.displayPath === p.seed.location)?.name ?? null,
        branch: p.branch,
        upstream: p.upstream,
        ahead: p.commits.filter(c => !c.pushed).length,
        behind: p.behind,
        detached: false,
        hooks: [...p.seed.hooks],
        hooksPath: p.seed.hooks.length > 0 && [...p.disk.keys()].some(path => path.startsWith('.husky/')),
        historyGaps: p.gaps.map(g => ({ ...g })),
        lastFetchMs: p.lastFetch,
      };
    },
    'locations.list': () =>
      locations.map(l => ({
        ...l,
        projects: [...projects.values()].filter(p => p.present && p.seed.location === l.displayPath).length,
      })),
    // The demo's folders are invented: no path typed on this computer is inside one, and it has no window to ask in —
    // it answers as a companion without its window does, with the command for Terminal.
    'project.requestAdd': ({ path }) => {
      if (typeof path !== 'string' || !path.startsWith('/'))
        fail('invalid-params', 'the path must be absolute', { field: 'path' });
      return fail('confirmation-unavailable', 'the companion has no window to ask in', {
        reason: 'no-window',
        command: `cd ${shellWord(path)} && devtab add`,
      });
    },
    'project.requestMine': ({ project }) => {
      const p = projectOf(project);
      const location = locations.find(l => l.displayPath === p.seed.location);
      if (!location || location.mode !== 'write')
        return fail('confirmation-unavailable', 'outside a trusted folder only the companion’s window can allow it', {
          reason: 'no-window',
          command: `cd ${shellWord(p.seed.displayPath)} && devtab add --write`,
        });
      p.class = 'mine';
      p.via = 'location';
      emit({ name: 'project.changed', project, data: { class: 'mine', via: 'location' } });
      emit({ name: 'projects.changed', project: null, data: {} });
      return { class: 'mine' };
    },
    'project.setView': ({ project }) => {
      const p = projectOf(project);
      if (p.class !== 'mine') fail('not-mine', 'the project is «view» already');
      p.class = 'view';
      // Made read only by the person: a trusted folder does not raise it again.
      p.via = 'person';
      emit({ name: 'project.changed', project, data: { class: 'view', via: 'person' } });
      emit({ name: 'projects.changed', project: null, data: {} });
      return { class: 'view' };
    },
    'project.remove': ({ project }) => {
      projectOf(project).present = false;
      emit({ name: 'projects.changed', project: null, data: {} });
      return {};
    },
    'env.requestCapture': () =>
      fail('confirmation-unavailable', 'the companion has no window to ask in', {
        reason: 'no-window',
        command: 'devtab env capture',
      }),
    'events.subscribe': ({ project }) => (projectOf(project), {}),
    'events.unsubscribe': () => ({}),

    // ---- reading --------------------------------------------------------------------------------------------
    'tree.list': ({ project, path }) => {
      const p = projectOf(project);
      checkPath(path);
      if (isGitPath(path)) fail('protected-path', '.git is not shown', { rule: 'git-dir' });
      const prefix = path === '' ? '' : `${path}/`;
      const children = new Map<string, 'file' | 'dir'>();
      for (const key of p.disk.keys()) {
        if (!key.startsWith(prefix)) continue;
        const rest = key.slice(prefix.length);
        const slash = rest.indexOf('/');
        children.set(slash < 0 ? rest : rest.slice(0, slash), slash < 0 ? 'file' : 'dir');
      }
      if (path !== '' && children.size === 0) fail('not-found', `no folder ${path}`);
      const entries: TreeEntry[] = [...children]
        .map(([name, kind]): TreeEntry => {
          const full = prefix + name;
          const file = p.disk.get(full);
          const link = file !== undefined && typeof file !== 'string' && 'link' in file ? file.link : null;
          const rule = kind === 'file' ? protectedRule(full) : undefined;
          return {
            name,
            path: full,
            kind: link ? 'symlink' : kind,
            size: kind === 'file' && file !== undefined ? sizeOf(file) : 0,
            mtimeMs: p.mtimes.get(full) ?? opened,
            ignored: isIgnored(p, kind === 'dir' ? `${full}/` : full),
            hidden: name.startsWith('.'),
            link,
            protected: rule !== undefined,
            secret: kind === 'file' && isSecretPath(full),
          };
        })
        .sort((a, b) => Number(b.kind === 'dir') - Number(a.kind === 'dir') || a.name.localeCompare(b.name));
      return {
        entries: entries.slice(0, LIMITS.treeEntries),
        truncated: entries.length > LIMITS.treeEntries,
        skippedNames: 0,
      };
    },
    'file.read': ({ project, path }): FileText => {
      const p = projectOf(project);
      checkPath(path);
      if (isGitPath(path)) fail('protected-path', '.git is not read', { rule: 'git-dir' });
      const text = textOf(p.disk.get(path), path);
      return {
        text,
        hash: textHash(text),
        size: sizeOf(text),
        mtimeMs: p.mtimes.get(path) ?? opened,
        encoding: 'utf-8',
        bom: false,
        lineEnding: 'lf',
        large: false,
        secret: isSecretPath(path),
        protected: protectedRule(path) !== undefined,
      };
    },
    // Completion's level 2 (D66): the demo's "index" is what a few patterns find in its text files (./completions.ts).
    'completion.names': params => {
      const p = projectOf(params.project);
      if (params.path != null) checkPath(params.path);
      return completeNames(completionFiles(p), params);
    },
    'completion.paths': params => {
      const p = projectOf(params.project);
      checkPath(params.from, 'from');
      return completePaths(completionFiles(p), params);
    },
    // Navigation by name (D64): the same "index" as completion's (./symbols.ts).
    'symbols.find': params => findSymbols(completionFiles(projectOf(params.project)), params),
    'symbols.outline': ({ project, path }) => {
      const p = projectOf(project);
      checkPath(path);
      return outlineSymbols(completionFiles(p), path);
    },
    'symbols.status': ({ project }) => symbolStatus(completionFiles(projectOf(project))),
    'files.find': ({ project, query, limit }) => {
      const p = projectOf(project);
      const wanted = query.toLowerCase().replace(/\s+/g, '');
      const found: FoundFile[] = [];
      for (const path of p.disk.keys()) {
        const match = fuzzy(path, wanted);
        if (match) found.push({ path, ...match, ignored: isIgnored(p, path) });
      }
      return found
        .sort((a, b) => b.score - a.score || a.path.localeCompare(b.path))
        .slice(0, Math.min(Math.max(1, limit ?? 100), 100));
    },
    'search.start': async (params, opts) => {
      const p = projectOf(params.project);
      let pattern: RegExp;
      try {
        const source = params.isRegex ? params.pattern : params.pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        pattern = new RegExp(params.wholeWord ? `\\b(?:${source})\\b` : source, params.caseSensitive ? 'g' : 'gi');
      } catch {
        return fail('invalid-params', 'the pattern is not a regular expression', { field: 'pattern' });
      }
      if (params.pattern === '') fail('invalid-params', 'the pattern is empty', { field: 'pattern' });
      const limit = Math.min(params.maxMatches ?? LIMITS.matches, LIMITS.matches);
      let files = 0;
      let matches = 0;
      let truncated = false;
      for (const [path, file] of [...p.disk].sort(([a], [b]) => a.localeCompare(b))) {
        if (!isText(file) || (!params.includeIgnored && isIgnored(p, path))) continue;
        cancelled(opts.signal);
        await wait(10);
        cancelled(opts.signal);
        const hit: SearchHit = { path, matches: [] };
        file.split('\n').forEach((line, index) => {
          if (truncated) return;
          const ranges: [number, number][] = [];
          for (const m of line.matchAll(pattern)) if (m[0].length > 0) ranges.push([m.index, m.index + m[0].length]);
          if (!ranges.length) return;
          if (matches >= limit) {
            truncated = true;
            return;
          }
          matches++;
          hit.matches.push({ line: index, text: line, ranges });
        });
        if (hit.matches.length) {
          files++;
          opts.onStream?.(hit);
        }
        if (truncated) break;
      }
      return { files, matches, truncated };
    },
    // Whether HEAD can be undone, by the check `git.undoCommit` makes (as the companion says it beforehand).
    'git.status': ({ project }): GitStatus => {
      const p = projectOf(project);
      const last = p.commits.at(-1);
      const reason =
        p.class !== 'mine'
          ? 'not-mine'
          : !last
            ? 'root'
            : last.pushed
              ? 'pushed'
              : p.commits.length === 1
                ? 'root'
                : null;
      return {
        headSha: headSha(p),
        branch: p.branch,
        files: statusFiles(p),
        headUndoable: reason === null,
        headUndoReason: reason,
        head: last ? { ...commitOf(last), mine: mine(last.author) } : null,
      };
    },
    'git.identity': ({ project }) => {
      projectOf(project);
      return {
        name: identity?.name ?? null,
        email: identity?.email ?? null,
        signing: { enabled: false, format: null },
      };
    },
    'diff.sides': ({ project, path, base }): DiffSides => {
      const p = projectOf(project);
      checkPath(path);
      const onDisk = p.disk.get(path);
      const status = statusFiles(p).find(f => f.path === path);
      let old: DemoFile | undefined;
      if (typeof base === 'object' && 'point' in base) {
        const found = p.points.find(pt => pt.point === base.point && belongs(p.pageRenames, path, pt.path, pt.timeMs));
        if (!found || found.text === null) fail('not-found', 'no such point of the history');
        old = found!.text!;
      } else old = headFor(p, path);
      const binary = [old, onDisk].some(f => f !== undefined && typeof f !== 'string');
      const oldText = old === undefined || binary ? '' : textOf(old, path);
      const newText = onDisk === undefined || binary ? '' : textOf(onDisk, path);
      return {
        old: { text: old === undefined || binary ? null : oldText, exists: old !== undefined },
        new: { text: onDisk === undefined || binary ? null : newText, exists: onDisk !== undefined },
        hunks: binary
          ? []
          : lineHunks(oldText, newText).map(({ oldStart, oldLines, start, lines }) => ({
              oldStart,
              oldLines,
              start,
              lines,
            })),
        flags: {
          crlf: false,
          binary,
          renamedFrom: status?.renamedFrom ?? null,
          conflicted: status?.change === 'conflicted',
          utf8: true,
        },
      };
    },
    'git.hunks': ({ project, path }) => {
      const p = projectOf(project);
      checkPath(path);
      const status = statusFiles(p).find(f => f.path === path);
      const inHead = headFor(p, path);
      const onDisk = p.disk.get(path);
      const headHash = inHead === undefined ? null : hashOf(inHead);
      const diskHash = onDisk === undefined ? null : hashOf(onDisk);
      const whole = (reason: 'binary' | 'conflicted' | 'renamed' | 'new-file') => ({
        hunks: [],
        headHash,
        diskHash,
        chunkable: false,
        reason,
      });
      if (status?.change === 'conflicted') return whole('conflicted');
      if (status?.change === 'renamed') return whole('renamed');
      if ([inHead, onDisk].some(f => f !== undefined && typeof f !== 'string')) return whole('binary');
      // Not in HEAD: committed whole, as the companion says it.
      if (inHead === undefined && onDisk !== undefined) return whole('new-file');
      const hunks: ChunkHunk[] = lineHunks(
        (inHead as string | undefined) ?? '',
        (onDisk as string | undefined) ?? '',
      ).map(({ start, lines, oldStart, oldLines }, index) => ({ index, start, lines, oldStart, oldLines }));
      return { hunks, headHash, diskHash, chunkable: true };
    },
    // ---- the git history (D71): reads, in a project «view» too -----------------------------------------------
    'git.refs': ({ project }) => refsOf(projectOf(project)),
    'git.log': params => history.log(historyOf(projectOf(params.project)), params),
    'git.show': ({ project, sha }) => history.show(historyOf(projectOf(project)), sha),
    'git.changes': ({ project, ...params }) => history.changes(historyOf(projectOf(project)), params),
    'git.diff': ({ project, ...params }) => history.diff(historyOf(projectOf(project)), params),
    'git.fileAt': ({ project, rev, path }) => history.fileAt(historyOf(projectOf(project)), rev, path),
    'git.blame': ({ project, ...params }) => history.blame(historyOf(projectOf(project)), params),
    'git.blockHistory': async ({ project, ...params }, opts) => {
      const p = projectOf(project);
      await wait(60);
      cancelled(opts.signal);
      return history.blockHistory(historyOf(p), params);
    },
    'git.graph.open': params => graph.open(params, graphSourceOf(projectOf(params.project))),
    'git.graph.rows': params => graph.rows(params, graphSourceOf(projectOf(params.project))),
    'git.graph.find': params => graph.find(params, graphSourceOf(projectOf(params.project))),
    'git.graph.containing': params => graph.containing(params, graphSourceOf(projectOf(params.project))),
    'git.graph.compare': params => graph.compare(params, graphSourceOf(projectOf(params.project))),
    'git.outgoing': ({ project }) => {
      const p = projectOf(project);
      const commits = p.commits
        .filter(c => !c.pushed)
        .reverse()
        .map(c => ({ ...commitOf(c), mine: mine(c.author) }));
      // As the companion: no rule chooses a remote — the same refusal as the push would give.
      const remote = p.seed.remote;
      if (!remote) return noRemote(p);
      return {
        branch: p.branch,
        remote,
        target: p.branch,
        upstream: p.upstream,
        setUpstream: p.upstream === null,
        commits: commits.slice(0, 100),
        more: commits.length > 100,
        behindAtLastFetch: p.upstream === null ? null : p.behind,
        headSha: headSha(p),
        host: DEMO_REMOTE_HOST,
        // The demo has no companion's window to ask in: every push of it is allowed.
        allowed: true,
      };
    },
    'git.messages': ({ project }) => ({ messages: [...projectOf(project).messages] }),

    // ---- writing files --------------------------------------------------------------------------------------
    'file.save': ({ project, path, baseHash, text, session: given }) => {
      const session = given ?? undefined;
      const p = projectOf(project);
      writable(p, path);
      const current = p.disk.get(path);
      const before = textOf(current, path);
      const currentHash = textHash(before);
      if (currentHash !== baseHash) fail('conflict', `${path} changed on disk`, { currentHash });
      if (sizeOf(text) > LIMITS.textBytes)
        fail('too-large', 'the text is larger than the limit', { size: sizeOf(text), limit: LIMITS.textBytes });
      if (session === undefined) point(p, path, 'Before save', before);
      else if (!p.sessions.has(session)) point(p, path, 'Before edit', before);
      else if (p.sessions.get(session) !== currentHash) point(p, path, 'Before save', before);
      setDisk(p, path, text);
      const hash = textHash(text);
      if (session !== undefined) p.sessions.set(session, hash);
      const last = p.points.at(-1);
      // The saves of one editing session are one point: its latest text and time.
      if (session !== undefined && last?.path === path && last.label === 'Saved' && last.session === session) {
        last.timeMs = now();
        last.text = text;
      } else point(p, path, 'Saved', text, session === undefined ? {} : { session });
      changed(project, [path]);
      return { hash, mtimeMs: p.mtimes.get(path)!, protected: protectedRule(path) ?? null };
    },
    'file.create': ({ project, path, text: given }) => {
      const text = given ?? '';
      const p = projectOf(project);
      writable(p, path);
      if (p.disk.has(path) || filesUnder(p.disk, path).length) fail('exists', `${path} exists`);
      // As the companion: the moment before, noted without a text (there was none), then the server's «Saved».
      point(p, path, 'Before create', null);
      setDisk(p, path, text);
      point(p, path, 'Saved', text);
      changed(project, [path]);
      return { hash: textHash(text), protected: protectedRule(path) ?? null };
    },
    'folder.create': ({ project, path }) => {
      const p = projectOf(project);
      writable(p, path);
      if (filesUnder(p.disk, path).length) fail('exists', `${path} exists`);
      // A folder with nothing in it is not kept by the demo's tree of files: it holds a placeholder.
      setDisk(p, `${path}/.gitkeep`, '');
      changed(project, [path]);
      return { protected: protectedRule(`${path}/`) ?? null };
    },
    'file.rename': ({ project, from, to }) => {
      const p = projectOf(project);
      writable(p, from, 'from');
      writable(p, to, 'to');
      const moving = filesUnder(p.disk, from);
      if (!moving.length) fail('not-found', `no ${from}`);
      if (filesUnder(p.disk, to).length) fail('exists', `${to} exists`);
      // As the companion: before the move, a copy «Before rename» of the file (of each text file of a folder), all at
      // one time; after it the server notes each old path «Deleted»; then the link, at the copies' time.
      const folder = !(moving.length === 1 && moving[0] === from);
      const timeMs = now();
      for (const path of moving) {
        const file = p.disk.get(path)!;
        if (isText(file) || !folder) point(p, path, 'Before rename', isText(file) ? file : null, { timeMs });
      }
      for (const path of moving) {
        const file = p.disk.get(path)!;
        if (isText(file)) point(p, path, 'Deleted', file, { timeMs: timeMs + 1 });
        setDisk(p, path, null);
        setDisk(p, to + path.slice(from.length), file);
      }
      const regular = moving.filter(path => {
        const file = p.disk.get(to + path.slice(from.length));
        return !(file !== undefined && typeof file !== 'string' && 'link' in file);
      });
      p.pageRenames.push({
        timeMs,
        from,
        to,
        kind: folder ? 'folder' : 'file',
        ...(folder && { files: regular.map(path => path.slice(from.length + 1)) }),
      });
      changed(project, [from, to]);
      return { protected: protectedRule(to) ?? null };
    },
    'file.delete': ({ project, path }) => {
      const p = projectOf(project);
      writable(p, path);
      const going = filesUnder(p.disk, path);
      if (!going.length) fail('not-found', `no ${path}`);
      if (going.length > LIMITS.deleteFiles)
        fail('too-many-files', `${path} holds more files than the limit`, {
          size: going.length,
          limit: LIMITS.deleteFiles,
        });
      for (const file of going) {
        if (isSecretPath(file)) fail('secret-file', `${file} holds secrets: read only from the page`);
      }
      // A folder's files: the companion's copies first, one group of the local history (D77) at one time.
      const folder = !p.disk.has(path);
      const group = folder ? `Before deleting the folder ${path}` : null;
      const groupTimeMs = groupTime(p.points, now());
      for (const file of going) {
        const was = p.disk.get(file)!;
        if (group) point(p, file, 'Before delete', isText(was) ? was : null, { group, timeMs: groupTimeMs });
        else if (isText(was)) point(p, file, 'Deleted', was);
        setDisk(p, file, null);
      }
      changed(project, going);
      return { trashed: true, files: going.length, ...(group && { group, groupTimeMs }) };
    },

    // ---- writing git ----------------------------------------------------------------------------------------
    'git.commit': async ({ project, message, selection, runHooks, expect }, opts) => {
      const p = projectOf(project);
      if (p.class !== 'mine') fail('not-mine', 'the project is «view»: the page may not commit');
      if (paused) fail('paused', 'the companion has paused writes');
      if (!selection.length) fail('nothing-selected', 'nothing is checked');
      if (!message.trim()) fail('invalid-params', 'the commit message is empty', { field: 'message' });
      if (!identity) fail('identity-missing', 'git has no user.name or user.email');
      const status = statusFiles(p);
      const stale = expect.files.filter(
        f =>
          !sameVersion(
            status.find(s => s.path === f.path),
            f,
          ),
      );
      if (expect.headSha !== headSha(p) || stale.length)
        fail('stale-selection', 'the files or HEAD changed since they were shown', { paths: stale.map(f => f.path) });
      for (const { path, chunks } of selection) {
        const entry = status.find(s => s.path === path);
        if (!entry) fail('stale-selection', `${path} has no changes`, { paths: [path] });
        if (entry!.change === 'conflicted')
          fail('hunks-unsupported', `${path} has a conflict`, { reason: 'conflicted', path });
        if (chunks) {
          const whole: Record<string, string> = { renamed: 'renamed', deleted: 'deleted', untracked: 'new-file' };
          const reason = whole[entry!.change] ?? (isText(p.disk.get(path)) ? null : 'binary');
          if (reason) fail('hunks-unsupported', `${path} is committed whole`, { reason, path });
        }
      }
      const hooks = runHooks ? p.seed.hooks.filter(h => h === 'pre-commit' || h === 'commit-msg') : [];
      const failure = nextCommitFailure;
      nextCommitFailure = null;
      if (hooks.includes('pre-commit') || (failure && runHooks)) {
        const hook = failure?.hook ?? 'pre-commit';
        if (failure?.code === 'hook-failed') {
          const output = await emitLines(
            failure.output ?? [`${hook}: checking ${selection.length} files…`, `${hook}: 1 problem found`],
            opts,
          );
          fail('hook-failed', `${hook} exited with 1`, { hook, exitCode: 1, output: output.join('\n') });
        }
        if (failure?.code === 'hook-tool-missing') {
          const tool = failure.tool ?? 'npx';
          const output = await emitLines([`${hook}: line 1: ${tool}: command not found`], opts);
          fail('hook-tool-missing', `${hook} did not find ${tool}`, {
            hook,
            tool,
            output: output.join('\n'),
            pathCapturedAt: opened,
          });
        }
        if (failure?.code === 'hook-timeout') {
          await emitLines([`${hook}: running…`], opts);
          fail('hook-timeout', `${hook} ran out of time`, { hook, afterMs: 300_000 });
        }
        await emitLines(
          [`pre-commit: checking ${selection.length} files…`, 'pre-commit: no secrets found', 'pre-commit: passed'],
          opts,
        );
      }
      if (hooks.includes('commit-msg')) await emitLines(['commit-msg: message format ok'], opts);
      cancelled(opts.signal);
      const before = new Map<string, DemoFile | null>();
      const keep = (path: string) => before.has(path) || before.set(path, p.head.get(path) ?? null);
      for (const { path, chunks } of selection) {
        const entry = status.find(s => s.path === path)!;
        if (entry.renamedFrom) {
          keep(entry.renamedFrom);
          p.head.delete(entry.renamedFrom);
        }
        keep(path);
        const onDisk = p.disk.get(path);
        if (onDisk === undefined) p.head.delete(path);
        else if (chunks && isText(onDisk))
          p.head.set(path, applyHunks((headFor(p, path) as string | undefined) ?? '', onDisk, chunks));
        else p.head.set(path, onDisk);
        p.stagedOutside.delete(path);
      }
      const summary = message.trim().split('\n')[0]!;
      const commit: Commit = {
        sha: shaOf(`${project}:${message}`),
        summary,
        message: message.trim(),
        author: identity!.name,
        timeMs: now(),
        pushed: false,
        before,
      };
      p.commits.push(commit);
      p.messages = [commit.message, ...p.messages.filter(m => m !== commit.message)].slice(0, 20);
      // The commit in each file's history, by its summary, as the companion lists commits.
      for (const { path } of selection) {
        const file = p.head.get(path);
        if (isText(file)) point(p, path, summary, file, { source: 'commit' });
      }
      emit({ name: 'git.changed', project, data: {} });
      systemMark(p, { operation: 'commit', sha: commit.sha, branch: p.branch });
      const skipped = runHooks ? [] : p.seed.hooks.filter(h => h === 'pre-commit' || h === 'commit-msg');
      return { sha: commit.sha, hookChangedCommit: [], changedAfter: [], indexKept: [], hooksSkipped: skipped };
    },
    'git.rollback': ({ project, paths, deleteAdded, expect }) => {
      const p = projectOf(project);
      for (const path of paths) writable(p, path);
      const status = statusFiles(p);
      const stale = expect.files.filter(
        f =>
          !sameVersion(
            status.find(s => s.path === f.path),
            f,
          ),
      );
      if (stale.length)
        fail('stale-selection', 'the files changed since they were shown', { paths: stale.map(f => f.path) });
      const rolledBack: string[] = [];
      const trashed: string[] = [];
      // A copy of each text file first, one group of the local history at one time (D77).
      const group = 'Before discarding changes';
      const groupTimeMs = groupTime(p.points, now());
      let copies = 0;
      for (const path of paths) {
        const entry = status.find(s => s.path === path);
        if (!entry) continue;
        const current = p.disk.get(path);
        if (isText(current)) {
          point(p, path, 'Before rollback', current, { group, timeMs: groupTimeMs });
          copies++;
        }
        if (entry.renamedFrom) {
          setDisk(p, path, null);
          setDisk(p, entry.renamedFrom, p.head.get(entry.renamedFrom)!);
          rolledBack.push(path);
        } else if (p.head.has(path)) {
          setDisk(p, path, p.head.get(path)!);
          rolledBack.push(path);
        } else if (deleteAdded) {
          setDisk(p, path, null);
          trashed.push(path);
        }
        p.stagedOutside.delete(path);
        p.conflicted.delete(path);
      }
      changed(project, [...rolledBack, ...trashed]);
      emit({ name: 'git.changed', project, data: {} });
      return { rolledBack, trashed, ...(copies > 0 && { group, groupTimeMs }) };
    },
    'git.undoCommit': ({ project, headSha: expected }) => {
      const p = projectOf(project);
      if (p.class !== 'mine') fail('not-mine', 'the project is «view»: the page may not undo a commit');
      const last = p.commits.at(-1);
      if (!last || last.sha !== expected) return fail('undo-unavailable', 'HEAD moved', { reason: 'moved' });
      if (last.pushed) fail('undo-unavailable', 'the commit is pushed', { reason: 'pushed' });
      if (p.commits.length === 1) fail('undo-unavailable', 'the first commit cannot be undone', { reason: 'root' });
      for (const [path, file] of last.before) {
        if (file === null) p.head.delete(path);
        else p.head.set(path, file);
      }
      p.commits.pop();
      emit({ name: 'git.changed', project, data: {} });
      systemMark(p, { operation: 'undo-commit', sha: last.sha, branch: p.branch });
      return { message: last.message, paths: [...last.before.keys()] };
    },
    'git.push': async ({ project, expect }, opts) => {
      const p = projectOf(project);
      if (p.class !== 'mine') fail('not-mine', 'the project is «view»: the page may not push');
      if (paused) fail('paused', 'the companion has paused writes');
      const remote = p.seed.remote;
      if (!remote) return noRemote(p);
      if (expect.headSha !== headSha(p) || expect.branch !== p.branch || expect.remote !== remote)
        fail('stale-selection', 'HEAD changed since the push was shown', { paths: [] });
      const going = p.commits.filter(c => !c.pushed);
      const failure = nextPushFailure;
      nextPushFailure = null;
      const target = `${DEMO_REMOTE_HOST}:demo/${p.seed.name}.git`;
      await emitLines([`Enumerating objects: ${going.length * 4 + 1}, done.`], opts);
      if (failure) {
        const messages: Record<PushFailure, [string, Record<string, unknown>]> = {
          'push-rejected': ['the remote branch has commits this one does not', { remote, branch: p.branch }],
          'push-remote-rejected': [
            'the remote refused the push',
            { output: `! [remote rejected] ${p.branch} (protected branch)` },
          ],
          'push-auth-failed': ['git found no credentials for the remote', { remote }],
          'push-needs-input': ['git wanted to ask in a terminal', { command: `git push ${remote} ${p.branch}` }],
          'push-timeout': ['the push ran out of time', { afterMs: 300_000 }],
          'push-network': ['the remote could not be reached', {}],
        };
        const [message, data] = messages[failure];
        fail(failure, message, data);
      }
      await emitLines([`Writing objects: 100% (${going.length * 3}/${going.length * 3}), done.`, `To ${target}`], opts);
      cancelled(opts.signal);
      const setUpstream = p.upstream === null;
      for (const commit of going) commit.pushed = true;
      if (setUpstream) p.upstream = `${remote}/${p.branch}`;
      emit({ name: 'git.changed', project, data: {} });
      systemMark(p, {
        operation: 'push',
        sha: headSha(p),
        branch: p.branch,
        from: p.branch,
        remote,
        commits: going.length,
      });
      return { pushed: going.length, remote, branch: p.branch, setUpstream };
    },

    // Fetch from the remote on the person's click (D65 p. 7), as the companion: no output, the remote's commits the last
    // fetch did not bring come; how far the branch is from its upstream after, and how many came.
    'git.fetch': async ({ project }, opts) => {
      const p = projectOf(project);
      if (p.class !== 'mine') fail('not-mine', 'the project is «view»: the page may not fetch');
      if (paused) fail('paused', 'the companion has paused writes');
      const remote = p.seed.remote;
      const folder = shellWord(p.seed.displayPath);
      if (!remote)
        return fail('fetch-unavailable', 'the project has no remote', {
          reason: 'no-remote',
          remote: null,
          command: `cd ${folder} && git remote -v`,
        });
      await wait(400);
      cancelled(opts.signal);
      const failure = nextFetchFailure;
      nextFetchFailure = null;
      if (failure)
        fail('fetch-failed', `the fetch failed: ${failure}`, {
          reason: failure,
          command: `cd ${folder} && git fetch ${remote}`,
          output: failure === 'network' ? `fatal: unable to access '${DEMO_REMOTE_HOST}': Could not resolve host` : '',
        });
      const before = p.behind;
      if (p.upstream !== null) p.behind = p.remote.length;
      p.lastFetch = now();
      emit({ name: 'project.changed', project, data: {} });
      return {
        remote,
        upstream: p.upstream,
        ahead: p.commits.filter(c => !c.pushed).length,
        behind: p.behind,
        received: Math.max(0, p.behind - before),
        lastFetchMs: p.lastFetch,
      };
    },
    // Pull, a fast-forward only to what the last fetch brought (D65 p. 8; no network): refused with commits of its own
    // or changed files a fetched commit changes, with the command for the terminal; what it writes is HEAD's (no copy).
    'git.pull': ({ project }) => {
      const p = projectOf(project);
      if (p.class !== 'mine') fail('not-mine', 'the project is «view»: the page may not pull');
      if (paused) fail('paused', 'the companion has paused writes');
      const folder = shellWord(p.seed.displayPath);
      const refuse = (reason: string, data: Record<string, unknown> = {}): never =>
        fail('pull-unavailable', `no fast-forward: ${reason}`, {
          reason,
          command: `cd ${folder} && git pull${reason === 'diverged' ? '' : ' --ff-only'}`,
          ...data,
        });
      if (p.upstream === null) refuse('no-upstream');
      const coming = p.remote.slice(0, p.behind);
      if (coming.length && p.commits.some(c => !c.pushed)) refuse('diverged');
      const touched = [...new Set(coming.flatMap(c => [...c.files.keys()]))];
      // A secret comes in as any file: git writes what was committed (the page never edits one itself).
      const dirty = new Set(statusFiles(p).map(f => f.path));
      const overwritten = touched.filter(path => dirty.has(path));
      // Everything it writes is HEAD's then, kept by git: no copy (D77, as the companion).
      if (overwritten.length) refuse('local-changes', { paths: overwritten });
      for (const c of coming) {
        for (const [path, text] of c.files) {
          if (text === null) {
            p.head.delete(path);
            setDisk(p, path, null);
          } else {
            p.head.set(path, text);
            setDisk(p, path, text);
          }
        }
        p.commits.push({
          sha: shaOf(`${project}:${c.summary}`),
          summary: c.summary,
          message: c.summary,
          author: c.author,
          timeMs: c.timeMs,
          pushed: true,
          before: new Map(),
        });
      }
      p.remote = p.remote.slice(coming.length);
      p.behind = 0;
      if (touched.length) changed(project, touched);
      if (coming.length) {
        emit({ name: 'git.changed', project, data: {} });
        emit({ name: 'project.changed', project, data: {} });
        systemMark(p, {
          operation: 'pull',
          sha: headSha(p),
          branch: p.branch,
          from: p.upstream!,
          commits: coming.length,
        });
      }
      return {
        branch: p.branch,
        upstream: p.upstream!,
        pulled: coming.length,
        files: touched.length,
        headSha: headSha(p),
      };
    },

    // ---- branches (D73): switch, make, rename, delete — the companion's rules, no hook, no stash ------------------
    'git.checkout': params => {
      const { project, branch, remote, name, mode = null } = params;
      const p = projectOf(project);
      gitWritable(p);
      checkName(branch, 'branch');
      if (mode !== null && mode !== 'smart' && mode !== 'force')
        fail('invalid-params', 'mode is smart or force', { field: 'mode' });
      if (remote !== true) {
        const command = `git switch ${shellWord(branch)}`;
        if (branch === p.branch) return checkedOut(p, false, { files: 0 });
        const line = p.lines.get(branch);
        if (!line) return branchRefusal(p, 'not-found', command);
        return checkedOut(p, false, switchTo(p, branch, line, command, mode));
      }
      if (name != null) checkName(name, 'name');
      const local = name ?? branch.slice(branch.indexOf('/') + 1);
      const command = `git switch --track -c ${shellWord(local)} ${shellWord(branch)}`;
      const from = remoteLines(p).get(branch);
      if (!from) return branchRefusal(p, 'not-found', command);
      const existing = local === p.branch ? ownLine(p) : p.lines.get(local);
      // A local branch of that name that follows it is switched to (not moved: that is a pull); any other is refused.
      if (existing) {
        if (existing.upstream !== branch) return branchRefusal(p, 'exists', command);
        if (local === p.branch) return checkedOut(p, false, { files: 0 });
        return checkedOut(p, false, switchTo(p, local, existing, `git switch ${shellWord(local)}`, mode));
      }
      nameFree(p, local, command);
      const line: Line = {
        commits: [...from.commits],
        head: new Map(from.head),
        upstream: branch,
        behind: 0,
        remote: [],
      };
      return checkedOut(p, true, switchTo(p, local, line, command, mode));
    },
    'git.createBranch': ({ project, name, from, checkout }) => {
      const p = projectOf(project);
      gitWritable(p);
      checkName(name, 'name');
      const start = from ?? 'HEAD';
      const command = `git ${checkout ? 'switch --no-track -c' : 'branch --no-track'} ${shellWord(name)} ${start}`;
      nameFree(p, name, command);
      const at = startOf(p, start, command);
      if (at.index < 0) return branchRefusal(p, 'not-found', command);
      const line: Line = {
        commits: at.line.commits.slice(0, at.index + 1),
        head: lineTree(at.line, at.index),
        upstream: null,
        behind: 0,
        remote: [],
      };
      const sha = line.commits.at(-1)!.sha;
      if (!checkout) {
        p.lines.set(name, line);
        emit({ name: 'git.changed', project, data: {} });
        emit({ name: 'project.changed', project, data: {} });
        return { branch: name, sha, checkedOut: false, files: 0, headSha: headSha(p) };
      }
      const { files } = switchTo(p, name, line, command);
      return { branch: name, sha, checkedOut: true, files, headSha: headSha(p) };
    },
    'git.renameBranch': ({ project, from, to }) => {
      const p = projectOf(project);
      gitWritable(p);
      checkName(from, 'from');
      checkName(to, 'to');
      const command = `git branch -m ${shellWord(from)} ${shellWord(to)}`;
      const current = from === p.branch;
      const line = current ? ownLine(p) : p.lines.get(from);
      if (!line) return branchRefusal(p, 'not-found', command);
      if (from === to) return { branch: to, upstream: line.upstream, current };
      if (p.conflicted.size) branchRefusal(p, 'operation', command);
      nameFree(p, to, command, from);
      if (current) p.branch = to;
      else {
        p.lines.delete(from);
        p.lines.set(to, line);
      }
      p.recent = p.recent.map(n => (n === from ? to : n));
      emit({ name: 'git.changed', project, data: {} });
      emit({ name: 'project.changed', project, data: {} });
      return { branch: to, upstream: line.upstream, current };
    },
    'git.deleteBranch': ({ project, name, unmerged }) => {
      const p = projectOf(project);
      gitWritable(p);
      checkName(name, 'name');
      const command = `git branch -D ${shellWord(name)}`;
      if (name === p.branch) return branchRefusal(p, 'current', command);
      const line = p.lines.get(name);
      if (!line) return branchRefusal(p, 'not-found', command);
      if (p.conflicted.size) branchRefusal(p, 'operation', command);
      // Merged: every commit of it is in the branch checked out.
      const ours = new Set(p.commits.map(c => c.sha));
      const count = line.commits.filter(c => !ours.has(c.sha)).length;
      if (count && unmerged !== true) branchRefusal(p, 'not-merged', command, { commits: count });
      // The remote's branch it followed stays where it was.
      const at = pushedAt(line);
      if (line.upstream && at >= 0 && !localLines(p).some(([n, l]) => n !== name && l.upstream === line.upstream))
        p.remotes.set(line.upstream, { commits: line.commits.slice(0, at + 1), head: lineTree(line, at) });
      p.lines.delete(name);
      p.dropped.push(line);
      p.recent = p.recent.filter(n => n !== name);
      emit({ name: 'git.changed', project, data: {} });
      emit({ name: 'project.changed', project, data: {} });
      return { branch: name, sha: line.commits.at(-1)!.sha, upstream: line.upstream, unmerged: count };
    },

    // ---- history ----------------------------------------------------------------------------------------------
    // With `renames: true` the stretches of the file's earlier names follow its own, each point of one with `oldPath`.
    'history.file': ({ project, path, marks, renames }) => {
      const p = projectOf(project);
      checkPath(path);
      const follow = renames === true;
      const walk = chain(p.pageRenames, path);
      const seen = new Set<string>();
      const points: (FilePoint & { content: boolean })[] = [];
      for (const stretch of follow ? walk.stretches : [{ path, until: null }])
        for (const pt of newestFirst(p.points.filter(x => x.path === stretch.path && holds(stretch, x.timeMs)))) {
          if (seen.has(pt.point)) continue;
          seen.add(pt.point);
          points.push({ ...toFilePoint(pt), ...(pt.path !== path && { oldPath: pt.path }) });
        }
      const file = p.disk.get(path);
      const fileNow = file !== undefined && !(typeof file !== 'string' && 'link' in file);
      return {
        points,
        gaps: p.gaps.map(g => ({ ...g })),
        ...(marks && { marks: fileMarks(p.marks, points, fileNow) }),
        ...(follow && { renames: walk.junctions.map(j => ({ ...j })) }),
        ...(follow && walk.away && { renamedAway: { ...walk.away } }),
        ...(walk.junctions[0] && { renamedFrom: { ...walk.junctions[0] } }),
      };
    },
    // With `renames: true`, a copy «Before rename» names where the file went, and a file renamed away is not deleted.
    // With `groups: true`, a group of the companion's copies with two served points or more is one entry of `groups`, in
    // its page's window, and none of its points is among `points`.
    'history.project': ({ project, since, cursor, limit, marks, renames, groups }) => {
      const p = projectOf(project);
      const follow = renames === true;
      const served: (ProjectPoint & { content: boolean })[] = newestFirst(
        p.points.filter(pt => since == null || pt.timeMs >= since),
      ).map(pt => {
        const to =
          follow && pt.label === 'Before rename' && pt.source === 'companion'
            ? renamedTo(p.pageRenames, pt.path, pt.timeMs)
            : null;
        return { ...toFilePoint(pt), path: pt.path, ...(to !== null && { renamedTo: to }) };
      });
      const folded = groups === true ? foldedKeys(served) : new Set<string>();
      const all = served.filter(pt => !inFolded(folded, pt));
      const from = cursor ? Number(cursor) : 0;
      const size = Math.min(Math.max(1, limit ?? LIMITS.historyPage), LIMITS.historyPage);
      const deleted = [...new Set(p.points.map(pt => pt.path))]
        .filter(path => !p.disk.has(path) && !(follow && renamedAway(p.pageRenames, path)))
        .sort();
      const page = all.slice(from, from + size);
      const more = from + size < all.length;
      // The marks and the groups of this page: from its last point's time (all older ones on the last page) up to the
      // cursor's.
      const window = {
        hi: from > 0 ? (all[from - 1]?.timeMs ?? null) : null,
        lo: more ? page.at(-1)!.timeMs : 0,
        since,
      };
      return {
        points: page,
        next: more ? String(from + size) : null,
        deleted,
        ...(marks && { marks: windowMarks(p.marks, window) }),
        ...(groups === true && { groups: windowGroups(served, folded, window) }),
      };
    },
    // One group's points by path, page by page (`next`: the last point of the page).
    'history.group': ({ project, group, groupTimeMs, cursor, limit }) => {
      const p = projectOf(project);
      if (new TextEncoder().encode(group).length > 8192)
        fail('invalid-params', "a group's name is at most 8192 bytes", { field: 'group' });
      if (limit != null && (limit < 1 || limit > LIMITS.historyPage))
        fail('invalid-params', `limit must be between 1 and ${LIMITS.historyPage}`, { field: 'limit' });
      const points = p.points.map(pt => ({ ...toFilePoint(pt), path: pt.path }));
      const page = groupPage(points, group, groupTimeMs, cursor, limit ?? LIMITS.historyPage);
      if (page === 'not-found') return fail('not-found', "no such group of copies in the project's history");
      if (page === 'cursor') return fail('invalid-params', 'not a cursor of this group', { field: 'cursor' });
      return page;
    },
    // A person's labels (history-labels §4.1, §4.6): in a writable project, not while writes are paused.
    'history.putMark': ({ project, name }) => {
      const p = labelled(project, name);
      if (p.marks.length >= LIMITS.marks)
        fail('too-many-marks', `this project keeps ${LIMITS.marks} marks already; nothing was put`, {
          limit: LIMITS.marks,
        });
      let id = markId(`${project}:${name}`);
      while (p.marks.some(m => m.id === id)) id = markId(`${project}:${name}`);
      const mark: Mark = { id, timeMs: now(), kind: 'user', name: trimmedMarkName(name) };
      p.marks.push(mark);
      emit({ name: 'history.changed', project, data: {} });
      return { ...mark };
    },
    'history.renameMark': ({ project, mark: id, name }) => {
      const p = labelled(project, name);
      const mark = markOf(p, id);
      if (mark.kind !== 'user') fail('invalid-params', 'only a label a person put can be renamed', { field: 'mark' });
      mark.name = trimmedMarkName(name);
      emit({ name: 'history.changed', project, data: {} });
      return { ...mark };
    },
    'history.deleteMark': ({ project, mark: id }) => {
      const p = labelled(project, null);
      const mark = markOf(p, id);
      p.marks = p.marks.filter(m => m !== mark);
      emit({ name: 'history.changed', project, data: {} });
      return {};
    },
    'history.content': ({ project, point: wanted }) => {
      const p = projectOf(project);
      const found = p.points.find(pt => pt.point === wanted);
      if (!found || found.text === null) return fail('not-found', 'no such point of the history');
      return { text: found.text, secret: isSecretPath(found.path) };
    },
    'history.restore': ({ project, path, point: wanted, currentHash }) => {
      const p = projectOf(project);
      writable(p, path);
      // The file's own point, or one of an earlier name inside its stretch: written into `path`, the name stays.
      const found = p.points.find(pt => pt.point === wanted && belongs(p.pageRenames, path, pt.path, pt.timeMs));
      if (!found || found.text === null) return fail('not-found', 'no such point of the history');
      const current = p.disk.get(path);
      const hash = current === undefined ? null : hashOf(current);
      if (hash !== (currentHash ?? null)) fail('conflict', `${path} changed on disk`, { currentHash: hash });
      const before = isText(current) ? point(p, path, 'Before restore', current) : null;
      setDisk(p, path, found.text);
      point(p, path, 'Saved', found.text);
      changed(project, [path]);
      return {
        restored: found.point,
        before: before?.point ?? null,
        hash: textHash(found.text),
        protected: protectedRule(path) ?? null,
      };
    },
    // The demo has no window to ask in: it answers as a companion without its window does, with the command.
    'history.requestPurge': ({ project }) =>
      fail('confirmation-unavailable', 'the companion cannot show its window; run the command in a terminal instead', {
        reason: 'no-window',
        command: `devtab history purge ${shellWord(projectOf(project).seed.displayPath)}`,
      }),
  };

  /** A project a label is written in (a writable one, writes not paused), with the name checked when one is given. */
  const labelled = (project: ProjectId, name: string | null): Project => {
    const p = projectOf(project);
    if (p.class !== 'mine') fail('not-mine', 'the project is «view»: the page may not write to it');
    if (paused) fail('paused', 'the companion has paused writes');
    if (name !== null && markNameProblem(name, LIMITS.markNameChars))
      fail(
        'invalid-params',
        `a label's name is 1 to ${LIMITS.markNameChars} characters, with no control or invisible character`,
        { field: 'name' },
      );
    return p;
  };
  /** A mark of the project by its id. */
  const markOf = (p: Project, id: string): Mark => {
    if (!MARK_ID.test(id)) fail('invalid-params', "a label's id is m_ and 10 base32 characters", { field: 'mark' });
    return p.marks.find(m => m.id === id) ?? fail('not-found', 'no such label');
  };

  const toFilePoint = (pt: Point): FilePoint & { content: boolean } => ({
    content: pt.text !== null,
    point: pt.point,
    label: pt.label,
    source: pt.source,
    size: pt.text === null ? 0 : sizeOf(pt.text),
    timeMs: pt.timeMs,
    ...(pt.group !== undefined && { group: pt.group }),
  });

  const controls: DemoControls = {
    changeOnDisk(project, path, text) {
      const p = projectOf(project);
      setDisk(p, path, text);
      if (text !== null) point(p, path, 'External change', text);
      changed(project, [path]);
    },
    failNextCommit(failure) {
      nextCommitFailure = failure;
    },
    failNextPush(code) {
      nextPushFailure = code;
    },
    failNextFetch(code) {
      nextFetchFailure = code;
    },
    setIdentity(next) {
      identity = next ? { ...next } : null;
    },
    setPaused(next) {
      paused = next;
      for (const id of projects.keys())
        emit({ name: next ? 'companion.paused' : 'companion.resumed', project: id, data: {} });
      for (const listener of stateListeners) listener(next ? 'paused' : 'ready');
    },
  };

  return {
    name: 'demo',
    controls,
    connect: () => Promise.resolve({ state: paused ? 'paused' : 'ready' }),
    status: () => ({ state: paused ? 'paused' : 'ready', connecting: false }),
    // The demo needs no permission and has no companion to try again.
    requestPermission: () => Promise.resolve(false),
    retry: () => undefined,
    capabilities: () => ({
      methods: (Object.keys(handlers) as Method[]).filter(m => !options.without?.includes(m)),
      historyPage: LIMITS.historyPage,
      historyMarks: { most: LIMITS.marks, nameChars: LIMITS.markNameChars },
      historyRenames: { hops: MAX_HOPS },
      demo: true,
    }),
    async call<M extends Method>(method: M, params: Params<M>, opts: CallOptions<M> = {}): Promise<Result<M>> {
      const handler = options.without?.includes(method)
        ? undefined
        : (handlers as unknown as Record<string, Handler<M> | undefined>)[method];
      if (!handler) return fail('unknown-method', `unknown method ${String(method)}`, { method: String(method) });
      if (typeof params !== 'object' || params === null) fail('invalid-params', 'params must be an object');
      // The page and the demo share no objects: what comes back is a copy, as a message over a port would be.
      const result = await handler(structuredClone(params), opts);
      return structuredClone(result);
    },
    subscribe(project, onEvent) {
      const set = listeners.get(project) ?? new Set();
      set.add(onEvent);
      listeners.set(project, set);
      return () => set.delete(onEvent);
    },
    onState(listener) {
      stateListeners.add(listener);
      return () => stateListeners.delete(listener);
    },
    dispose() {
      disposed = true;
      listeners.clear();
      stateListeners.clear();
    },
  };
};

const DAY_MINUTES = 24 * 60;

/** Points newest first; of two at the same time, the one written later. */
const newestFirst = <T extends { timeMs: number }>(points: readonly T[]): T[] =>
  points
    .map((point, index) => ({ point, index }))
    .sort((a, b) => b.point.timeMs - a.point.timeMs || b.index - a.index)
    .map(({ point }) => point);

/** A subsequence match of the query in the path: its score (a match in the file's name and in a row is better). */
const fuzzy = (path: string, query: string): { score: number; indices: number[] } | null => {
  if (!query) return { score: 0, indices: [] };
  const lower = path.toLowerCase();
  const nameStart = path.lastIndexOf('/') + 1;
  const indices: number[] = [];
  let at = 0;
  for (const char of query) {
    const found = lower.indexOf(char, at);
    if (found < 0) return null;
    indices.push(found);
    at = found + 1;
  }
  let score = 0;
  indices.forEach((index, i) => {
    if (index >= nameStart) score += 2;
    if (i > 0 && indices[i - 1] === index - 1) score += 3;
    if (index === nameStart || path[index - 1] === '/' || path[index - 1] === '-' || path[index - 1] === '_')
      score += 4;
  });
  return { score: score - path.length / 100, indices };
};
