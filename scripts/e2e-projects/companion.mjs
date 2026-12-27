// A scripted companion speaking the companion's contract (extension/src/projects/api/companion-api-v1/): what the
// e2e's fake Native Messaging host (./fake-host.mjs) answers with, and what the extension's unit tests run the client
// and the seam's contract suite against. No socket, no server, no git: one repository in memory, seeded from the
// contract's vectors — a read that is one of the vectors' is answered with that vector's response, word for word, while
// the repository is as the vectors saw it; anything else — and every method whose answer depends on what happened
// before (classes, writes, commits) — is answered from the same repository by the contract's rules (paths, secrets,
// symlinks, limits, the write policy, `expect` of a commit).
//
//   createCompanion({ vectors, mode, hostile, big, wait, methods, replay, contentFlag, limits })
//     → { handle(frame, send), emit(…), … }
//
// `vectors` is the vectors folder as { 'tree.list.json': [...], … } (the caller reads it: Node from disk, the tests
// with Vite's glob). `mode`: 'normal' | 'empty' (no project added) | 'fresh' (`devtab init` never ran: no project, no
// trusted folder, no environment) | 'version' (no API version in common) | 'not-running' (the relay cannot reach the
// supervisor). `methods: 'stage3'` is a companion of stage 3: it reads and offers nothing else; `'stage6'` one of stage
// 6: everything but restoring from the history and clearing it (stage 7's `HISTORY_METHODS`) and pushing; `'stage7'`
// one of stage 7: everything but pushing and the pause (stage 6a's `PUSH_METHODS`). `hostile` adds a second
// project whose names, branch, history labels and lines carry HTML and terminal escape sequences; `big` adds to it a
// folder of 5001 long names (5000 listed) and a 2 MiB file, both answered in chunks. `replay` answers every vector's
// request word for word, a request asked again with the vector's next answer (the vectors' own sequence).
// `contentFlag: false` is a companion older than the points' `content` and the full `welcome.limits`: its points carry
// no `content`, its welcome only `maxRequestBytes` and `maxTextBytes`. `limits` replaces announced limits (a smaller
// `maxHistoryPage`, say). `disk` — `[{ project, path, text }]` — is on disk as the companion starts (what an earlier
// process wrote before it stopped). `send(frame)` gets each frame out, chunked as the supervisor chunks (`maxFrameBytes`).
//
// Steering what needs a person or the outside world: `confirm` — what the companion's window would answer to a request
// outside a trusted folder ('unavailable': no window, the command instead; 'yes'; 'no'; 'busy'; 'requests-off';
// 'rate-limited'); `failNext(method, error, stream)` — the next call of a method fails as given, after its streamed
// output (a hook that fails, a lock, a signing failure, too little disk, …); `identity` — git's name and e-mail, or none;
// `changeOnDisk(project, path, text)` — someone else's edit; `gap(project, from, to, paths, cause)` — the companion was
// not running for a while, or with `cause: 'lost-events'` it ran and the system did not report some changes (a stretch
// in the history, the event `history.gap`). `now` is the clock of new history points.
//
// Push (stage 6a): the repository's branch goes to `origin` (no upstream yet: the push sets it), with the commits the
// vectors list as waiting and the ones the page made; the remote is a folder, never a network. The first push asks
// the person as `confirm` says — with 'unavailable' the command `devtab push-allow` instead, with 'not-shown' the
// window cannot show the remote's address and the same command allows it in the terminal — and `allowPush()` is the person running
// `devtab push-allow`. `failNext('git.push', code, data, { stream, hang })` fails the next push after its output; one
// push per project in `limits.minPushIntervalMs`.
//
// Fetch and pull (the commit flow's step 3, D65 p. 7–8) and the fields of its step 2 (`project.state.lastFetchMs`,
// `git.status.head`, `StatusFile.secret`, `git.outgoing.commits[].mine`): `fetches: false` is a companion before them —
// it offers neither method and sends none of the fields. Otherwise `git.fetch` brings what `pushElsewhere(id, commits)`
// put on the remote's branch (someone else's push; `[{ message, author, files: { path: text | null } }]`), only where
// pushes are allowed (`fetch-unavailable` with `devtab push-allow` otherwise; no window), one a project in
// `limits.minFetchIntervalMs`; and `git.pull` moves the branch over what the fetch brought, a fast-forward only, no
// network: refused (`pull-unavailable`, with the command for the terminal) without an upstream (`no-upstream`), with
// commits of its own (`diverged`), with changed files a fetched commit changes (`local-changes`); a secret comes in as
// any file; what it writes is HEAD's, kept by git: no copy (D77). `failNext('git.fetch', 'fetch-failed', { reason })` and `failNext('git.pull', …)` fail the
// next one.
//
// The git history (D71): `git.refs`, `git.log`, `git.show`, `git.changes`, `git.diff`, `git.fileAt`, `git.blame` and
// `git.blockHistory` answer from the same repository (./gitHistoryMethods.mjs): the vectors' commits from HEAD down and
// the page's own; `gitHistory: false` is a companion before them (it lists none). By default only with `methods: 'all'`.
// `merge: true` puts a merge of two parents under the newest of the vectors' commits.
//
// The commit graph (`git.graph.*` as the welcome vector names them, ./graphMethods.mjs): `graph` — offered by default
// only with `methods: 'all'` and `gitHistory`; `graph: false` is a companion before it. Its answers depend on the
// snapshots opened before, so a vector answers them only under `replay`. Its history is G-REAL (`true`), `'empty'`,
// `'not-repository'`, `'big'` (a chain of 200 000 commits) or commits by name; `graphBlame: true` gives a file's blame to
// G-REAL's commits. A snapshot goes stale after a commit the page makes.
//
// Branches (D73): `git.checkout`, `git.createBranch`, `git.renameBranch` and `git.deleteBranch` (./branchMethods.mjs)
// switch, make, rename and delete the repository's branches by the companion's rules, and `git.refs` lists them with
// their upstream, how far each is from it and the branches switched to lately; the remote has two branches of a
// colleague — `origin/side-topic` adds `src/side.txt`, `origin/readme-fix` changes `docs/readme.md` (changed on disk:
// switching to it is refused). `branches: false` is a companion before the four writes (it lists none; `git.refs` still
// lists the branches). By default only with `methods: 'all'`. A switch takes a mode (D78, Smart and Force Checkout)
// unless `checkoutModes: false` — a companion before them, which refuses the parameter.
//
// `openFiles: true` is a companion of step O2 of files opened from the system (D42): it also offers `openFile.*` and
// `page.activity` (./openFileMethods.mjs), and with `bringsForward: true` `page.bringForward`, as on Windows;
// `offerFile(spec)` opens a file as `devtab open` would and gives its token,
// `requestOpen(token, send)` sends `open.requested` (only after the page told `page.activity`), `changeOpenedOnDisk(file,
// text)` is someone else's edit, `replaceOpened(file)` replaces it (read only from then on), `openedPoint(file, spec)`
// adds a copy to its history (`content: false`: noted without its text), `expireTokens()` lets the waiting tokens run
// out. `opened` — `[spec]` as `offerFile` takes it — is the companion's list of open files as it starts: the companion
// keeps it across its restarts, so a process started after another one stopped knows the same files (with the text
// on disk now, the mode and the reason the rules give them now).
//
// `installs` is what each `hello` said in `install` (step O3), oldest first: the number as the companion would keep it,
// or null — none sent, or not in the contract's shape (the companion ignores such a one). `languagesSaid` is what each
// `hello` said in `languages` (D62), or null; `helloLanguages: 'refuse'` is a companion before that field: it answers a
// `hello` with it `invalid-params` and announces none of the field's limits. A companion whose welcome names the event
// `scratch.changed` (the contract's welcome vector does) sends it on each change of a scratch (D63);
// `scratchEvents: false` is one before the event: its welcome names no events.
//
// The window for choosing a folder (./folderWindow.mjs): `folderWindow` — a companion that has one, `{ available: false }`
// with no menu bar to show it yet (the default with `methods: 'all'`; else none); the test is the person in it
// (`companion.folderWindow.choose`).
//
// The browser profiles (./profileMethods.mjs): `profiles` — by default with `methods: 'all'` — gives each page the lists
// of its profile, found by `install`; `{ others: [{ name, projects, scratches }] }` are profiles of other browsers, so
// that a new page is asked which one it is, `{ unavailable: true }` a record that cannot be read, `{ browsers: false }` a
// companion that does not know which browser a profile is in (0.3.0); `false` is a companion
// before them: it refuses a `hello` with `profile` (`invalid-params`) and lists everything. `profilesSaid` is what each
// `hello` said in `profile`, or null.
//
// `log: '<level>'` is a companion that accepts records from the browser (`[browser] accept = true`, `devtab log browser
// on`) up to that level: it offers `log.write` (the companion's stage Л2), says the level in `companion.state.log`, and
// keeps the records it wrote in `logs`, one entry a batch, in order; `setLogLevel(level)` changes what it takes and
// what its answers name (`off` included); `logRate` is its rate for the whole companion, records a minute (600).
//
// Completion (D66, level 2): `completion.names` answers from an index seeded with the names the contract's vectors list
// (`completion.names.json`: the server's index as the vectors saw it, with the files they are declared in) — one item a
// name, longer than the prefix and starting with it without case, the edited file's own left out; `completion.paths`
// from the repository's files by the contract's rules (the folder of `from`, and the root unless the path starts with
// `.`; folders first; never `.git`, a secret or a link out of the project; a dot name only when asked for). Both offered
// as the welcome vector lists them; `completions: false` is a companion before them (it lists neither).
//
// Navigation by name (D64): `symbols.find` answers from an index seeded with the declarations the contract's vectors
// list (`symbols.find.json`), or with `symbolIndex` (`[{ name, kind, container?, path, range }]`; `setSymbols(list)`
// replaces it while it runs) — every declaration whose name equals the name (`exact`, the default) or has it in it
// without case, secrets and `.git` left out; `symbols.outline` reads the file as `file.read` does (its refusals) and
// gives the vectors' outline of that path, else the index's declarations in it, flat; `symbols.status` its state.
// `indexing: true` is a server still building its index: `symbols.find` finds nothing and says so; `setIndexing(false)`
// ends it and sends `symbols.changed`. Offered as the welcome vector lists them; `symbols: false` is a companion before
// them (it lists none).
//
// `scratches: true` is a companion that keeps scratches on disk (D58): it offers `scratch.*` as the contract has them
// (./scratchMethods.mjs), within its welcome's `maxScratches`, `maxScratchBytes` and `maxScratchNameChars` (`limits`
// replaces them); `scratchesAtStart` are in its folder as it starts (`[{ name, language, text }]`: what its shortcut
// made before the page opened); `addScratch(spec)` puts one in its folder as its shortcut does (the id back),
// `changeScratchOnDisk(id, text)` is another program's edit, and `scratchFiles` is the folder (id → `{ id, name,
// language, text, created, modified, version }`).
//
// The marks of a project's history (labels to the person, ./markMethods.mjs): a companion of `methods: 'all'` puts,
// renames and deletes them, announces `maxMarks` and `maxMarkNameChars`, and serves `marks` in the feeds where they are
// asked for; `marks: false` is a companion before them — none of the three methods, neither limit, and a feed asked for
// `marks` is `invalid-params`, as its strict parameters answer. `mark(project, { name, timeMs })` is a label from the
// terminal (`devtab history label`), told to the subscribed pages as `history.changed`.
//
// A file's history across the renames the page made (./renames.mjs): `file.rename` keeps a copy «Before rename» of the
// file (of each text file of a folder) at the old path, then moves it, then keeps the link; `history.file` and
// `history.project` asked with `renames: true` follow the links (`oldPath`, `renames`, `renamedAway`, `renamedTo`, and
// `deleted` without the files renamed away), and every `history.file` names the newest rename that brought the file to
// its path (`renamedFrom`); `diff.sides` and `history.restore` take a point of an earlier name for the file as it is
// named now. A companion of `methods: 'all'` announces `maxRenameHops`; `renames: false` is one before it — no limit,
// and a feed asked with `renames` is `invalid-params`, as its strict parameters answer.
//
// The groups of the companion's copies (D77, ./groups.mjs): the copies one action of several files takes — a rollback
// («Before discarding changes»), Smart or Force Checkout («Before switching …»), and with `trash: true` a deleted folder
// («Before deleting the folder …») — share a name and one time; `history.project` asked with `groups: true` folds a
// group of two served points or more into `groups`, and `history.group` lists one by path, page by page. A companion of
// `methods: 'all'` offers `history.group`; `groups: false` is one before it — no method, and a feed asked with `groups`
// is `invalid-params`. `trash: true` is a companion with a Trash: it offers `file.delete` (`deletePolicy: 'trash'`) and
// keeps a copy «Before delete» of each file it deletes. Where it serves marks, the page's commit, undo, push, a pull that
// brought commits and a switch leave a mark of kind `system`, told as `history.changed` after the answer.

import { BRANCH_METHODS, branchMethods } from './branchMethods.mjs';
import { GIT_HISTORY_METHODS, gitHistoryMethods } from './gitHistoryMethods.mjs';
import { graphMethods } from './graphMethods.mjs';
import { foldedKeys, groupPage, groupTime, inFolded, systemMarkName, windowGroups } from './groups.mjs';
import { MARK_METHODS, markMethods } from './markMethods.mjs';
import { BRING_FORWARD_METHOD, OPEN_FILE_METHODS, openFileMethods } from './openFileMethods.mjs';
import { FOLDER_WINDOW_EVENTS, FOLDER_WINDOW_METHOD, folderWindow as folderWindowOf } from './folderWindow.mjs';
import { PROFILE_EVENT, PROFILE_LIMIT, PROFILE_METHODS, profileMethods, profileMethodsOf } from './profileMethods.mjs';
import { belongs, chain, holds, renamedAway, renamedTo } from './renames.mjs';
import { SCRATCH_METHODS, scratchMethods } from './scratchMethods.mjs';
import { TERMINAL_EVENTS, TERMINAL_LIMITS, TERMINAL_METHODS, terminalMethods } from './terminalMethods.mjs';
import { UPDATE_EVENTS, UPDATE_METHODS, updateMethods } from './updateMethods.mjs';

export { BRANCH_METHODS, GIT_HISTORY_METHODS, MARK_METHODS, OPEN_FILE_METHODS, SCRATCH_METHODS, TERMINAL_METHODS };

const PROJECT = 'p_abcdefgh23';
const HOSTILE = 'p_hostile001';
export const MAX_FRAME_BYTES = 921_600;
export const MAX_TEXT_BYTES = 5_242_880;
/** The methods of a companion of stage 3: reads only. */
export const METHODS = [
  'companion.state',
  'projects.list',
  'project.state',
  'events.subscribe',
  'events.unsubscribe',
  'tree.list',
  'file.read',
  'files.find',
  'search.start',
  'git.status',
  'git.identity',
  'diff.sides',
  'git.hunks',
  'history.file',
  'history.project',
  'history.content',
];

/** What stages 4–6 added (a companion without a Trash does not offer `file.delete`). */
export const WRITE_METHODS = [
  'locations.list',
  'project.requestAdd',
  'project.requestMine',
  'project.setView',
  'project.remove',
  'env.requestCapture',
  'file.save',
  'file.create',
  'folder.create',
  'file.rename',
  'git.commit',
  'git.rollback',
  'git.undoCommit',
  'git.messages',
];

/** What stage 7 added: restoring a point of the history, and asking the person to clear it. */
export const HISTORY_METHODS = ['history.restore', 'history.requestPurge'];

/** What stage 6a added (push) and the pause of writes that came with it. */
export const PUSH_METHODS = ['git.outgoing', 'git.push', 'companion.pause'];

/** What the commit flow's step 3 added: fetching, on the page's click only, and pulling, a fast-forward only. */
export const FETCH_METHODS = ['git.fetch', 'git.pull'];

/** Records from the browser (the companion's stage Л2): offered only while the person turned them on. */
export const LOG_METHODS = ['log.write'];

/** The commit graph's methods (the welcome vector names them): each answers from a snapshot opened before. */
const isGraphMethod = method => method.startsWith('git.graph.');

/** Methods whose answer depends on what happened before (and the graph's): never replayed outside `replay`. */
const STATEFUL = new Set([
  ...LOG_METHODS,
  ...SCRATCH_METHODS,
  ...WRITE_METHODS,
  ...HISTORY_METHODS,
  ...MARK_METHODS,
  ...OPEN_FILE_METHODS,
  ...PUSH_METHODS,
  ...FETCH_METHODS,
  ...GIT_HISTORY_METHODS,
  ...BRANCH_METHODS,
  ...TERMINAL_METHODS,
  ...UPDATE_METHODS,
  ...PROFILE_METHODS,
  FOLDER_WINDOW_METHOD,
  BRING_FORWARD_METHOD,
  'git.identity',
  'file.delete',
  'history.group',
]);

/** Completion's level 2 (D66): a project's names and the paths in strings. */
export const COMPLETION_METHODS = ['completion.names', 'completion.paths'];

/** The methods of navigation by name (D64). */
export const SYMBOL_METHODS = ['symbols.find', 'symbols.outline', 'symbols.status'];

/** The trusted folder of the scripted repository, as an absolute path typed on the page would be inside it. */
export const TRUSTED_ROOT = '/srv/fixtures/fx';

/** Strings a hostile repository may hold (S17): HTML, and a terminal's colour and link sequences. */
export const HOSTILE_STRINGS = {
  name: '<img src=x onerror="window.__pwned=1">',
  branch: 'feat/<script>window.__pwned=2</script>',
  file: '"><svg onload="window.__pwned=3">.txt',
  label: '\u001b]8;;https://evil.invalid/\u0007click me\u001b]8;;\u0007 \u001b[31mred\u001b[0m',
  line: 'echo \u001b[2J\u001b[31mhostile\u001b[0m <b>bold</b>',
};

const encoder = new TextEncoder();
const bytes = text => encoder.encode(text).length;
/** A path as the companion's points carry it: its UTF-8 bytes in hex. */
const hexOf = path => [...encoder.encode(path)].map(b => b.toString(16).padStart(2, '0')).join('');
const copy = value => JSON.parse(JSON.stringify(value));
const canonical = value =>
  Array.isArray(value)
    ? `[${value.map(canonical).join(',')}]`
    : value && typeof value === 'object'
      ? `{${Object.keys(value)
          .sort()
          .map(k => `${JSON.stringify(k)}:${canonical(value[k])}`)
          .join(',')}}`
      : JSON.stringify(value);

/** An opaque stand-in for a text's SHA-256 (the page never computes one): 64 hex digits from FNV-1a. */
const fnv = text => {
  let out = '';
  for (let round = 0; round < 8; round++) {
    let h = 0x811c9dc5 ^ round;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
    out += h.toString(16).padStart(8, '0');
  }
  return out;
};

const error = (code, message, data) => Object.assign(new Error(message), { code, data });

/** Points newest first; of two at one time, by the point (as the companion orders them). */
const newestFirst = points => [...points].sort((a, b) => b.timeMs - a.timeMs || (a.point < b.point ? -1 : 1));

/** The hunks of a text from `a` to `b`, by lines (a longest common subsequence): 0-based starts, as `git.hunks` has. */
export const lineHunks = (a, b) => {
  const x = a === null || a === '' ? [] : a.replace(/\n$/, '').split('\n');
  const y = b === null || b === '' ? [] : b.replace(/\n$/, '').split('\n');
  const n = x.length;
  const m = y.length;
  const lcs = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      lcs[i][j] = x[i] === y[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const hunks = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && x[i] === y[j]) {
      i++;
      j++;
      continue;
    }
    const oldStart = i;
    const start = j;
    while ((i < n || j < m) && !(i < n && j < m && x[i] === y[j])) {
      if (j < m && (i >= n || lcs[i][j + 1] >= lcs[i + 1][j])) j++;
      else i++;
    }
    hunks.push({ index: hunks.length, oldStart, oldLines: i - oldStart, start, lines: j - start });
  }
  return hunks;
};

/** `head` with the chosen hunks of `head → disk` applied. */
export const applyHunks = (head, disk, chosen) => {
  const x = head === null || head === '' ? [] : head.replace(/\n$/, '').split('\n');
  const y = disk === null || disk === '' ? [] : disk.replace(/\n$/, '').split('\n');
  const out = [];
  let i = 0;
  for (const hunk of lineHunks(head, disk)) {
    while (i < hunk.oldStart) out.push(x[i++]);
    if (chosen.includes(hunk.index)) out.push(...y.slice(hunk.start, hunk.start + hunk.lines));
    else out.push(...x.slice(hunk.oldStart, hunk.oldStart + hunk.oldLines));
    i = hunk.oldStart + hunk.oldLines;
  }
  while (i < x.length) out.push(x[i++]);
  return out.length ? `${out.join('\n')}\n` : '';
};

/** A path as one word of a shell command. */
const shellWord = path => (/^[\w~@%+=:,./-]+$/.test(path) ? path : `'${path.replace(/'/g, `'\\''`)}'`);

/** The files that run code (the companion's `protected.toml`, in short): written, and marked with the rule. */
const protectedRule = path =>
  /^(\.husky|\.githooks)\//.test(path)
    ? 'hooks'
    : /(^|\/)(package\.json|pyproject\.toml)$/.test(path)
      ? 'commit-time'
      : /^\.(envrc|tool-versions|nvmrc)$/.test(path)
        ? 'shell-environment'
        : null;
const SECRET = /(^|\/)(\.env(\..+)?|id_rsa[^/]*|[^/]+\.(pem|key)|\.npmrc|\.netrc|credentials\.json)$/;

/** The supervisor's chunking (§4.3): the message as one JSON string, cut so every frame is at most `max` bytes. */
export const chunked = (frame, max = MAX_FRAME_BYTES) => {
  const message = JSON.stringify(frame);
  if (bytes(message) <= max) return [frame];
  const id = typeof frame.id === 'number' ? frame.id : null;
  const pieces = [];
  let at = 0;
  let size = Math.max(16, Math.floor(max / 8));
  while (at < message.length) {
    let end = Math.min(message.length, at + size);
    for (;;) {
      // Never between the two halves of a surrogate pair.
      if (end < message.length && /[\ud800-\udbff]/.test(message[end - 1])) end--;
      const piece = {
        type: 'chunk',
        id,
        seq: pieces.length,
        last: end >= message.length,
        data: message.slice(at, end),
      };
      if (bytes(JSON.stringify(piece)) <= max || end - at <= 2) {
        pieces.push(piece);
        break;
      }
      end = at + Math.floor((end - at) / 2);
    }
    at = pieces.at(-1).data.length + at;
  }
  return pieces;
};

const entry = (path, kind, extra = {}) => ({
  hidden: path.split('/').at(-1).startsWith('.'),
  ignored: false,
  kind,
  link: null,
  mtimeMs: 0,
  name: path.split('/').at(-1),
  path,
  protected: false,
  secret: false,
  size: 0,
  ...extra,
});

export const createCompanion = ({
  vectors = {},
  mode = 'normal',
  hostile = false,
  big = false,
  wait = ms => new Promise(resolve => setTimeout(resolve, ms)),
  maxFrameBytes = MAX_FRAME_BYTES,
  methods: offered = 'all',
  replay = false,
  confirm: confirmed = 'unavailable',
  identity: who = { name: 'Fixture Person', email: 'person@example.invalid' },
  now = Date.now,
  contentFlag = true,
  limits: announced = {},
  openFiles = false,
  bringsForward = false,
  disk = [],
  opened: openedAtStart = [],
  log = false,
  logRate = 600,
  scratches = false,
  scratchesAtStart = [],
  helloLanguages = 'take',
  // Projects and scratches by browser profile (./profileMethods.mjs); false: a companion before them.
  profiles = offered === 'all' ? {} : false,
  folderWindow = offered === 'all' ? { available: false } : false,
  scratchEvents = true,
  fetches = offered === 'all',
  completions = true,
  symbols = true,
  symbolIndex = null,
  indexing: indexingAtStart = false,
  gitHistory = offered === 'all',
  merge = false,
  graph = offered === 'all' && gitHistory,
  graphBlame = false,
  branches = offered === 'all',
  marks = offered === 'all',
  renames = offered === 'all',
  groups = offered === 'all',
  trash = false,
  checkoutModes = true,
  terminal = offered === 'all' ? 'allow' : false,
  terminalLimits = {},
  terminalPeerKnown = true,
  terminalShell = 'echo',
  // The sessions a scripted companion before this one left (its terminal's `keep()`).
  terminalKept = null,
  // Step 21: the paths of the output that are there, and whether the system opens files and addresses.
  terminalPaths = {},
  terminalSystemOpen = true,
  terminalSystemBrowser = true,
  // Step 22: the images among the paths, and how a sample's file is read (the fake host's disk).
  terminalImages = {},
  terminalReadFile = undefined,
  // Sessions without a view (step 23): the time limit at the start (`{ afterMs }`, null: never; 24 hours by default).
  terminalLost = null,
  // Step 25: what `terminal.notify` says of the menu bar program (`{ menuBar: false }`: it is not running).
  terminalNotify = { menuBar: true },
  // The companion's update (./updateMethods.mjs): its state at the start; false: a companion before it. By default a
  // companion with nothing newer, with `methods: 'all'`.
  update = offered === 'all' ? {} : false,
  note = () => undefined,
} = {}) => {
  // ---- the vectors: requests answered word for word ----------------------------------------------------------------
  const replies = new Map();
  for (const [file, list] of Object.entries(vectors)) {
    if (!Array.isArray(list) || file === 'hello.json' || file === 'unknown-method.json') continue;
    for (const v of list)
      if (v.request?.type === 'call') {
        const key = `${v.request.method} ${canonical(v.request.params ?? {})}`;
        if (!replies.has(key)) replies.set(key, []);
        replies.get(key).push({ method: v.request.method, response: v.response, stream: v.stream });
      }
  }
  const vector = (file, at = 0) => vectors[file]?.[at]?.response;
  const helloed = vectors['hello.json']?.[0]?.response ?? {
    type: 'welcome',
    companion: '0.1.0',
    api: 1,
    server: '0.1.44',
    platform: 'macos',
    methods: [...METHODS, ...WRITE_METHODS],
    limits: { maxRequestBytes: 8_388_608, maxTextBytes: MAX_TEXT_BYTES },
  };
  const staged =
    offered === 'stage3'
      ? { ...copy(helloed), methods: helloed.methods.filter(m => METHODS.includes(m)) }
      : offered === 'stage6'
        ? {
            ...copy(helloed),
            methods: helloed.methods.filter(m => !HISTORY_METHODS.includes(m) && !PUSH_METHODS.includes(m)),
          }
        : offered === 'stage7'
          ? { ...copy(helloed), methods: helloed.methods.filter(m => !PUSH_METHODS.includes(m)) }
          : helloed;
  const graphNames = helloed.methods.filter(isGraphMethod);
  // Open files only where `openFiles` says (the contract's own welcome vector lists them).
  const offeredWelcome = {
    ...copy(staged),
    methods: [
      ...staged.methods.filter(
        m =>
          !OPEN_FILE_METHODS.includes(m) &&
          !LOG_METHODS.includes(m) &&
          !SCRATCH_METHODS.includes(m) &&
          !FETCH_METHODS.includes(m) &&
          !GIT_HISTORY_METHODS.includes(m) &&
          !isGraphMethod(m) &&
          !BRANCH_METHODS.includes(m) &&
          !MARK_METHODS.includes(m) &&
          !TERMINAL_METHODS.includes(m) &&
          !UPDATE_METHODS.includes(m) &&
          !PROFILE_METHODS.includes(m) &&
          m !== FOLDER_WINDOW_METHOD &&
          (groups || m !== 'history.group') &&
          (completions || !COMPLETION_METHODS.includes(m)) &&
          (symbols || !SYMBOL_METHODS.includes(m)),
      ),
      ...(fetches ? FETCH_METHODS : []),
      ...(gitHistory ? GIT_HISTORY_METHODS : []),
      ...(graph ? graphNames : []),
      ...(branches ? BRANCH_METHODS : []),
      ...(marks ? MARK_METHODS : []),
      ...(openFiles ? OPEN_FILE_METHODS : []),
      ...(bringsForward ? [BRING_FORWARD_METHOD] : []),
      ...(log ? LOG_METHODS : []),
      ...(scratches ? SCRATCH_METHODS : []),
      ...(terminal ? TERMINAL_METHODS : []),
      ...(update ? UPDATE_METHODS : []),
      ...(profiles ? profileMethodsOf(profiles) : []),
      ...(folderWindow ? [FOLDER_WINDOW_METHOD] : []),
      ...(trash ? ['file.delete'] : []),
    ],
  };
  const { maxRequestBytes, maxTextBytes } = offeredWelcome.limits;
  const welcome = {
    ...offeredWelcome,
    limits: contentFlag ? { ...offeredWelcome.limits, ...announced } : { maxRequestBytes, maxTextBytes, ...announced },
  };
  // A companion before `scratch.changed` names no events in its welcome (the field came with it).
  if (!scratchEvents) delete welcome.events;
  // A companion before the update names neither of its events.
  if (!update && welcome.events) welcome.events = welcome.events.filter(e => !UPDATE_EVENTS.includes(e));
  // A companion before the terminal names none of its methods, limits and event; `terminalLimits` replaces its limits.
  if (terminal) Object.assign(welcome.limits, terminalLimits);
  else {
    for (const key of Object.keys(TERMINAL_LIMITS)) delete welcome.limits[key];
    if (welcome.events) welcome.events = welcome.events.filter(e => !TERMINAL_EVENTS.includes(e));
  }
  // A companion before `hello.languages` announces none of its limits.
  if (helloLanguages === 'refuse')
    for (const key of ['maxScratchLanguages', 'maxScratchLanguageLabelChars', 'maxScratchLanguageExtensions'])
      delete welcome.limits[key];
  // A companion before the profiles announces neither their event nor the limit of a profile's name.
  if (!profiles) {
    delete welcome.limits[PROFILE_LIMIT];
    if (welcome.events) welcome.events = welcome.events.filter(e => e !== PROFILE_EVENT);
  }
  // A companion before the window for choosing a folder names neither of its events.
  if (!folderWindow && welcome.events) welcome.events = welcome.events.filter(e => !FOLDER_WINDOW_EVENTS.includes(e));
  // A companion before the marks announces neither of their limits.
  if (!marks) for (const key of ['maxMarks', 'maxMarkNameChars']) delete welcome.limits[key];
  // A companion before the history across renames does not announce how far it follows them.
  if (!renames) delete welcome.limits.maxRenameHops;
  const historyPage = welcome.limits.maxHistoryPage ?? 500;
  /** The window for choosing a folder (./folderWindow.mjs); null in a companion without one. */
  let chooser = null;
  const withoutFolderWindow = result =>
    Object.fromEntries(Object.entries(result).filter(([k]) => k !== 'folderWindow'));
  /**
   * An answer as this companion gives it: without the points' `content` when it is older than the field;
   * `companion.state.log` as `log` announces it (outside `replay`, where the vectors' own sequence is played).
   */
  const asSent = (method, result) =>
    method === 'companion.state' && !replay && result
      ? {
          ...withoutFolderWindow(result),
          log: { browser: log ? logLevel : 'off' },
          ...(trash && { deletePolicy: 'trash' }),
          ...(chooser && { folderWindow: chooser.state() }),
        }
      : contentFlag || !['history.file', 'history.project'].includes(method) || !Array.isArray(result?.points)
        ? result
        : {
            ...result,
            points: result.points.map(pt => Object.fromEntries(Object.entries(pt).filter(([k]) => k !== 'content'))),
          };
  const offers = method => welcome.methods.includes(method);

  // The versions of texts the vectors name: a text the vectors saw keeps its real hash, any other gets a stand-in.
  const knownHashes = new Map();
  for (const v of vectors['file.read.json'] ?? []) {
    const r = v.response?.result;
    if (r?.text !== undefined && r.hash) knownHashes.set(r.text, r.hash);
  }
  const hashOf = text => knownHashes.get(text) ?? fnv(text);
  /** The server's index of names as the vectors saw it (`completion.names.json`), in their order, one item a name. */
  const nameIndex = [];
  for (const v of vectors['completion.names.json'] ?? [])
    for (const item of v.response?.result?.items ?? [])
      if (!nameIndex.some(known => known.name === item.name)) nameIndex.push(copy(item));

  /** The server's index of declarations (D64): the vectors' (`symbols.find.json`), or the caller's. */
  let symbolList = symbolIndex ? copy(symbolIndex) : [];
  if (!symbolIndex)
    for (const v of vectors['symbols.find.json'] ?? [])
      for (const item of v.response?.result?.items ?? [])
        if (!symbolList.some(k => k.name === item.name && k.path === item.path)) symbolList.push(copy(item));
  /** The vectors' outlines, by path. */
  const outlines = new Map();
  for (const v of vectors['symbols.outline.json'] ?? [])
    if (v.response?.result && v.request?.params?.path) outlines.set(v.request.params.path, v.response.result);
  let indexing = indexingAtStart;

  let changedAtStart = false;
  /** The commits the vectors' `git.outgoing` lists from the repository's HEAD down, newest first. */
  function waitingInVectors(head) {
    const listed = vector('git.outgoing.json')?.result?.commits ?? [];
    const at = listed.findIndex(c => c.sha === head);
    return at < 0 ? [] : copy(listed.slice(at));
  }

  // ---- the repository ---------------------------------------------------------------------------------------------
  const appText = vector('file.read.json', 0)?.result?.text ?? 'line 01 of the app\n';
  const headApp = vector('diff.sides.json', 0)?.result?.old?.text ?? appText;
  const projects = new Map();
  // Fetch and pull (step 3): nothing on the remote's branch beyond the project's, never fetched — unless the seed says.
  // `links`: the renames the page made, in the order they were kept (./renames.mjs).
  const project = (id, seed) =>
    projects.set(id, { id, incoming: [], fetched: [], lastFetch: null, links: [], ...seed });

  const repoFiles = new Map([
    ['.env', { text: 'API_TOKEN=dummy-value-for-tests\n', secret: true, ignored: true }],
    ['.gitignore', { text: 'build/\n.env\n' }],
    ['big.txt', { size: 6_291_456, tooLarge: true }],
    ['bom.txt', { text: 'a file that starts with a BOM\n'.slice(0, 26) }],
    ['crlf.txt', { text: 'first\nsecond\nthird\n', lineEnding: 'crlf' }],
    ['image.bin', { size: 15, binary: true }],
    ['latin1.txt', { text: 'café au lait', encoding: 'windows-1252' }],
    ['docs/readme.md', { text: '# Readme\n\nchanged on disk\n' }],
    ['keys/id_rsa', { text: '-----BEGIN DUMMY KEY-----\nnot a key\n-----END DUMMY KEY-----\n', secret: true }],
    ['src/app.txt', { text: appText }],
    ['src/new.txt', { text: 'a new file\n' }],
    ['build/out.txt', { text: 'built\n', ignored: true }],
    ['link-in', { link: 'inside', target: 'src/app.txt' }],
    ['link-out', { link: 'outside' }],
    ['link-git', { link: 'outside' }],
  ]);
  // The vectors' status names the changed files; every other file is as HEAD has it.
  const changedInVectors = new Set([
    'big.txt',
    'src/new.txt',
    'link-in',
    'link-out',
    'link-git',
    '.env',
    'build/out.txt',
  ]);
  const bigFiles = new Map();
  if (big) {
    for (let i = 0; i < 5001; i++)
      bigFiles.set(
        `many/${String(i).padStart(4, '0')}-${'a-rather-long-file-name-for-the-chunked-answer-'.repeat(3)}.txt`,
        {
          text: `${i}\n`,
        },
      );
    const line = 'a long file read in pieces: é 中文 😀 "quoted" \\ backslash\n';
    bigFiles.set('large.txt', { text: line.repeat(Math.ceil((2 * 1024 * 1024) / bytes(line))) });
  }
  project(PROJECT, {
    summary: vector('projects.list.json')?.result?.[0] ?? {
      branch: 'main',
      class: 'view',
      displayPath: '~/fx/repo',
      id: PROJECT,
      location: null,
      locationName: null,
      name: 'repo',
      state: 'open',
      via: 'terminal',
    },
    state: vector('project.state.json')?.result,
    files: repoFiles,
    head: new Map([
      ...[...repoFiles]
        .filter(([path, file]) => !changedInVectors.has(path) && !file.link)
        .map(([path, file]) => [path, file.text ?? { bytes: path, size: file.size }]),
      ['src/app.txt', headApp],
      ['docs/readme.md', '# Readme\n'],
      ['gone.txt', 'This file will be deleted.\n'],
    ]),
    hooks: vector('project.state.json')?.result?.hooks ?? ['pre-commit'],
    headSha: vector('git.status.json')?.result?.headSha ?? 'a5c8a8f38f555426b8634a56dac2a7423e9f3902',
    commits: [],
    // Push: the remote, the upstream (none yet), whether the person allowed pushes to it, the commits waiting.
    remote: 'origin',
    upstream: null,
    allowed: false,
    waiting: waitingInVectors(vector('git.status.json')?.result?.headSha ?? 'a5c8a8f38f555426b8634a56dac2a7423e9f3902'),
    messages: [],
    status: vector('git.status.json')?.result,
    points: [
      // The vectors' points of docs/readme.md; the server's, whose time the vectors leave out (0), as the newest.
      ...(vector('history.file.json')?.result?.points ?? []).map(p => ({
        ...p,
        path: 'docs/readme.md',
        timeMs: p.timeMs || 1767484800000,
      })),
      // A file that is gone: the server's last «Saved» of it, and the companion's note that it went while away.
      {
        content: false,
        label: 'Deleted while away',
        path: 'gone.txt',
        point: `c:none@1767398400000:${hexOf('gone.txt')}`,
        size: 0,
        source: 'companion',
        timeMs: 1767398400000,
      },
      {
        content: true,
        label: 'Saved',
        path: 'gone.txt',
        point: `s:${fnv('gone.txt').slice(0, 12)}@1767312000000:${hexOf('gone.txt')}`,
        size: 27,
        source: 'server',
        timeMs: 1767312000000,
      },
      // A file a commit deleted: that commit keeps no version of it, nor did the copy before a rollback of it while it
      // was binary; the commit that added it does.
      {
        content: false,
        label: 'Remove retired.txt',
        path: 'retired.txt',
        point: `g:${fnv('remove retired.txt').slice(0, 40)}@1767441600000:${hexOf('retired.txt')}`,
        size: 0,
        source: 'commit',
        timeMs: 1767441600000,
      },
      {
        content: false,
        label: 'Before rollback',
        path: 'retired.txt',
        point: `c:none@1767355200000:${hexOf('retired.txt')}`,
        size: 0,
        source: 'companion',
        timeMs: 1767355200000,
      },
      {
        content: true,
        label: 'Add retired.txt',
        path: 'retired.txt',
        point: `g:${fnv('add retired.txt').slice(0, 40)}@1767139200000:${hexOf('retired.txt')}`,
        size: 0,
        source: 'commit',
        timeMs: 1767139200000,
      },
    ],
    contents: new Map([
      [vector('history.file.json')?.result?.points?.[0]?.point, '# Readme\n\nchanged on disk\n'],
      ...(vector('history.file.json')?.result?.points ?? [])
        .filter(p => p.source === 'commit')
        .map(p => [p.point, '# Readme\n']),
      [`s:${fnv('gone.txt').slice(0, 12)}@1767312000000:${hexOf('gone.txt')}`, 'This file will be deleted.\n'],
      [`g:${fnv('add retired.txt').slice(0, 40)}@1767139200000:${hexOf('retired.txt')}`, 'A file a commit deleted.\n'],
    ]),
    gaps: [],
  });
  for (const f of vector('git.status.json')?.result?.files ?? []) {
    const text = repoFiles.get(f.path)?.text;
    if (text !== undefined && f.diskHash) knownHashes.set(text, f.diskHash);
  }
  if (hostile || big) {
    const files = new Map([
      [HOSTILE_STRINGS.file, { text: `${HOSTILE_STRINGS.line}\n` }],
      ['notes.txt', { text: `plain\n${HOSTILE_STRINGS.line}\n` }],
      ...bigFiles,
    ]);
    project(HOSTILE, {
      summary: {
        branch: HOSTILE_STRINGS.branch,
        class: 'view',
        displayPath: `~/fx/${HOSTILE_STRINGS.name}`,
        id: HOSTILE,
        location: null,
        locationName: null,
        name: HOSTILE_STRINGS.name,
        state: 'open',
        via: 'terminal',
      },
      files,
      head: new Map([['notes.txt', 'plain\n']]),
      hooks: [],
      headSha: '0'.repeat(39) + '1',
      commits: [],
      messages: [],
      points: [
        {
          label: HOSTILE_STRINGS.label,
          path: 'notes.txt',
          point: 'g:0000000000000000000000000000000000000001@1767225600000:6e6f7465732e747874',
          content: true,
          size: 0,
          source: 'commit',
          timeMs: 1767225600000,
        },
      ],
      contents: new Map([['g:0000000000000000000000000000000000000001@1767225600000:6e6f7465732e747874', 'plain\n']]),
      gaps: [],
    });
  }

  // What is on disk already as this process starts (what an earlier process of the companion wrote).
  for (const { project: id, path, text } of disk) {
    const p = projects.get(id);
    if (!p) continue;
    p.files.set(path, { ...(p.files.get(path) ?? {}), text });
    changedAtStart = true;
  }

  const projectOf = id => {
    const p = projects.get(id);
    if (!p || mode === 'empty' || mode === 'fresh') throw error('not-found', 'no such project');
    return p;
  };
  const checkPath = path => {
    if (typeof path !== 'string')
      throw error('invalid-params', 'the parameters do not match the method’s schema', { field: 'path' });
    if (path.startsWith('/')) throw error('invalid-path', 'the path must be relative to the project root');
    if (path === '') return;
    // eslint-disable-next-line no-control-regex
    if (/\\|[\u0000-\u001f]/.test(path)) throw error('invalid-path', 'the path has a backslash or a control character');
    if (path.split('/').some(s => s === '' || s === '.' || s === '..'))
      throw error('invalid-path', 'the path has an empty, . or .. segment');
    if (path.split('/').some(s => s.toLowerCase() === '.git'))
      throw error('protected-path', 'the .git folder is never read or listed', { rule: 'git-dir' });
  };
  const lead = (p, path) => {
    const head = path.split('/')[0];
    const file = p.files.get(head);
    if (file?.link === 'outside') throw error('outside-project', 'the path leads out of the project');
    return file?.link === 'inside' ? p.files.get(file.target) : p.files.get(path);
  };
  const textOf = (p, path) => {
    checkPath(path);
    const file = lead(p, path);
    if (!file) throw error('not-found', 'no such file or folder in the project');
    if (file.binary) throw error('binary', 'the file is binary', { size: file.size });
    if (file.tooLarge)
      throw error('too-large', 'the file is larger than the companion shows', {
        limit: MAX_TEXT_BYTES,
        size: file.size,
      });
    return file;
  };
  const listing = (p, path) => {
    checkPath(path);
    if (path) lead(p, path);
    const prefix = path ? `${path}/` : '';
    const children = new Map();
    let found = false;
    for (const [full, file] of p.files) {
      if (!full.startsWith(prefix)) continue;
      found = true;
      const rest = full.slice(prefix.length);
      const name = rest.split('/')[0];
      // An empty folder is kept as `<folder>/`: it has no entry of its own inside.
      if (!name) continue;
      const dir = rest.includes('/');
      const at = prefix + name;
      if (children.has(at)) continue;
      if (dir) children.set(at, entry(at, 'dir', { ignored: !!file.ignored && at === 'build' }));
      else if (file.link)
        children.set(at, entry(at, 'symlink', { link: file.link, size: file.link === 'inside' ? 611 : 33 }));
      else
        children.set(
          at,
          entry(at, 'file', {
            ignored: !!file.ignored,
            secret: !!file.secret,
            protected: protectedRule(at) !== null,
            size: file.size ?? bytes(file.text),
          }),
        );
    }
    if (path && !found) throw error('not-found', 'no such file or folder in the project');
    const entries = [...children.values()].sort(
      (a, b) => Number(b.kind === 'dir') - Number(a.kind === 'dir') || (a.name < b.name ? -1 : 1),
    );
    return { entries: entries.slice(0, 5000), skippedNames: 0, truncated: entries.length > 5000 };
  };

  let changed = changedAtStart;
  let paused = false;
  const pushedAt = new Map();
  const fetchedAt = new Map();
  const running = new Map();
  const subscribed = new Set();
  let confirm = confirmed;
  let identity = who;
  const failures = [];
  let commits = 0;
  // Emitting needs a way out: the last `send` the companion was handed (the port of the call or command).
  let lastSend = null;
  /** `hello.install` of each handshake (null: none, or malformed). */
  const installs = [];
  /** `hello.languages` of each handshake (null: none sent). */
  const languagesSaid = [];
  /** `hello.profile` of each handshake (null: none sent). */
  const profilesSaid = [];
  /** The batches of records `log.write` took, in order; the level its answers name. */
  const logs = [];
  let logLevel = log || 'off';
  const tell = (name, project, data) => {
    if (!lastSend) return;
    if (project !== null && !subscribed.has(project)) return;
    out(lastSend, { type: 'event', name, project, data });
  };
  /** A companion before the marks reads a feed's parameters strictly: `marks` is a field it does not know. */
  const strictMarks = asked => {
    if (!marks && asked !== undefined)
      throw error('invalid-params', 'the parameters do not match the method’s schema', { field: 'marks' });
  };
  /** The same for `renames`, in a companion before the history across renames. */
  const strictRenames = asked => {
    if (!renames && asked !== undefined)
      throw error('invalid-params', 'the parameters do not match the method’s schema', { field: 'renames' });
  };
  /** The same for `groups`, in a companion before the groups of copies were folded. */
  const strictGroups = asked => {
    if (!groups && asked !== undefined)
      throw error('invalid-params', 'the parameters do not match the method’s schema', { field: 'groups' });
  };
  /**
   * The companion's mark of its own git operation the page asked for, after it succeeded (where it serves marks): not
   * kept at the limit of marks — the operation goes on —, told as `history.changed` after the answer.
   */
  const markOperation = (p, spec, after) => {
    if (marks) marking.system(p.id, { kind: 'system', name: systemMarkName(spec), ...spec }, after);
  };

  const locations = () =>
    mode === 'fresh'
      ? []
      : (
          vector('locations.list.json')?.result ?? [
            { createdVia: 'terminal', displayPath: '~/fx', mode: 'write', name: 'fx', projects: 1 },
          ]
        ).map(l => ({
          ...l,
          projects: [...projects.values()].filter(p => p.summary.location === l.displayPath).length,
        }));

  const textFile = file => file !== undefined && file.text !== undefined && !file.binary && !file.tooLarge;
  /** The status the companion computes: HEAD against the disk, by the text's hash (the bytes' for a binary). */
  const statusOf = p => {
    const out = [];
    const paths = [...new Set([...p.head.keys(), ...p.files.keys()])].filter(path => !path.endsWith('/')).sort();
    for (const path of paths) {
      const disk = p.files.get(path);
      const head = p.head.get(path);
      if (disk?.ignored) continue;
      const diskHash = textFile(disk) ? hashOf(disk.text) : null;
      const diskBytesHash = disk && !disk.link && !textFile(disk) ? fnv(`bytes:${path}:${disk.size}`) : null;
      const base = {
        diskBytesHash,
        diskHash,
        path,
        renamedFrom: null,
        stagedOutside: false,
        ...(fetches && { secret: SECRET.test(path) || !!disk?.secret }),
      };
      if (head === undefined && disk !== undefined) out.push({ ...base, change: 'untracked', group: 'unversioned' });
      else if (head !== undefined && disk === undefined) out.push({ ...base, change: 'deleted', group: 'changes' });
      else if (typeof head === 'string' && textFile(disk) && head !== disk.text)
        out.push({ ...base, change: 'modified', group: 'changes' });
    }
    return out;
  };

  /** Where a push goes: the branch to its remote; no remote is the refusal `push-remote-ambiguous`. */
  const pushTarget = p => {
    if (!p.remote)
      throw error('push-remote-ambiguous', 'the branch has no upstream and no remote is chosen', {
        remotes: [],
        command: `cd ${shellWord(p.summary.displayPath)} && git remote add origin URL`,
      });
    return { remote: p.remote, branch: p.summary.branch };
  };
  /** The commits a push would send, newest first: the page's not pushed yet, then the ones the vectors list. */
  const outgoingOf = p =>
    [
      ...p.commits
        .filter(c => !c.pushed)
        .reverse()
        .map(c => ({
          author: c.author ?? 'Fixture Person',
          sha: c.sha,
          short: c.sha.slice(0, 7),
          summary: c.message.split('\n')[0],
          timeMs: c.timeMs ?? now(),
        })),
      ...(p.waiting ?? []),
    ].map(c => (fetches ? { ...c, mine: c.mine ?? c.author === identity?.name } : c));
  /** HEAD as `git.status.head` names it: a commit the page made or pulled, one the vectors list, or the vectors' HEAD. */
  const headOf = p => {
    const made = p.commits.find(c => c.sha === p.headSha);
    const listed = (p.waiting ?? []).find(c => c.sha === p.headSha);
    const author = made?.author ?? listed?.author ?? 'Fixture Person';
    return {
      author,
      mine: author === identity?.name,
      sha: p.headSha,
      short: p.headSha.slice(0, 7),
      summary: made ? made.message.split('\n')[0] : (listed?.summary ?? 'Fixture commit'),
      timeMs: made?.timeMs ?? listed?.timeMs ?? 1767484800000,
    };
  };
  const isMine = p => (p.cls ?? p.summary.class) === 'mine';
  const summaryOf = p => ({ ...copy(p.summary), class: p.cls ?? p.summary.class, via: p.via ?? p.summary.via });
  const failing = method => {
    const at = failures.findIndex(f => f.method === method);
    return at < 0 ? null : failures.splice(at, 1)[0];
  };
  /** Waits as the companion's window would, then answers as `confirm` says; `cancel` closes it. */
  const askPerson = async (command, cancelled) => {
    if (confirm === 'unavailable')
      throw error(
        'confirmation-unavailable',
        'the companion cannot show its window; run the command in a terminal instead',
        {
          command,
          reason: 'no-window',
        },
      );
    if (confirm === 'requests-off')
      throw error('confirmation-unavailable', 'the page’s requests are off', {
        command: 'devtab resume-requests',
        reason: 'requests-off',
      });
    if (confirm === 'busy') throw error('confirmation-busy', 'another confirmation is waiting');
    if (confirm === 'rate-limited') throw error('rate-limited', 'too soon after a decline', { retryAfterMs: 30_000 });
    for (let i = 0; i < 40; i++) {
      await wait(125);
      if (cancelled()) throw error('cancelled', 'the request was cancelled');
    }
    if (confirm === 'no') throw error('confirmation-declined', 'declined in the companion’s window');
  };
  /** The write policy (§5.4), for every write: the class, `.git`, secrets, links, a file read only on disk. */
  const writable = (p, path, field = 'path') => {
    if (!isMine(p)) throw error('not-mine', 'the project is read-only (view); this needs a writable one');
    if (typeof path !== 'string' || path === '')
      throw error('invalid-params', 'the parameters do not match the method’s schema', { field });
    checkPath(path);
    if (SECRET.test(path) || p.files.get(path)?.secret)
      throw error('secret-file', 'secret files are shown read-only and never written from the browser');
    const top = p.files.get(path.split('/')[0]);
    if (top?.link === 'outside' && path.includes('/'))
      throw error('outside-project', 'the path leads out of the project');
    if (p.files.get(path)?.link)
      throw error('protected-path', 'the companion never writes through a symlink or to one', { rule: 'symlink' });
    if (p.files.get(path)?.readOnly)
      throw error('protected-path', 'the file is read-only on disk', { rule: 'read-only-file' });
    if (/[\s.]$/.test(path)) throw error('invalid-path', 'a name may not end with a space or a dot');
  };
  const exists = (p, path) => [...p.files.keys()].some(k => k === path || k.startsWith(`${path}/`));
  const wrote = (p, paths) => {
    changed = true;
    tell('files.changed', p.id, { more: false, paths });
  };
  const sha = () => fnv(`commit ${++commits}`).slice(0, 40);
  /** The time of a new point: the clock's, never before the newest point of the project. */
  const timeOf = p => Math.max(now(), ...p.points.map(pt => pt.timeMs + 1));
  /** The server's «Saved» point of each write, as its history keeps it. */
  const saved = (p, path, text) => {
    const timeMs = timeOf(p);
    const point = `s:${fnv(`${path}:${p.points.length}`).slice(0, 12)}@${timeMs}:${hexOf(path)}`;
    p.points.unshift({ content: true, label: 'Saved', path, point, size: bytes(text), source: 'server', timeMs });
    p.contents.set(point, text);
    return point;
  };
  /** A copy of the companion's own (`Before …`): the text it keeps, or none (`c:none`). */
  /** A copy in the local history; `group` (D77) — the points of one action, at one time; `at` — a time of its own. */
  const kept = (p, path, label, text, group = null, at = null) => {
    const timeMs = group?.timeMs ?? at ?? timeOf(p);
    const id = text === null ? 'none' : fnv(`${path}:${label}:${p.points.length}:${text}`);
    const point = `c:${id}@${timeMs}:${hexOf(path)}`;
    const size = text === null ? 0 : bytes(text);
    p.points.unshift({
      content: text !== null,
      label,
      path,
      point,
      size,
      source: 'companion',
      timeMs,
      ...(group && { group: group.name }),
    });
    if (text !== null) p.contents.set(point, text);
    return point;
  };

  const methods = {
    'companion.state': () =>
      (mode !== 'fresh' && vector('companion.state.json')?.result) || {
        companion: '0.1.0',
        deletePolicy: 'unavailable',
        env: { capturedAt: null, path: [] },
        paused: false,
        problems: [],
        server: { state: 'running', version: '0.1.44' },
        log: { browser: 'off' },
      },
    'projects.list': () => (mode === 'empty' || mode === 'fresh' ? [] : [...projects.values()].map(summaryOf)),
    'project.state': ({ project: id }) => {
      const p = projectOf(id);
      const state = (p.state && { ...copy(p.state), class: p.cls ?? p.state.class, via: p.via ?? p.state.via }) ?? null;
      const fetchState = fetches && { behind: p.fetched.length, lastFetchMs: p.lastFetch };
      // After a switch or a rename (D73): the branch checked out now, and what it tracks.
      const branchState = p.switched && { branch: p.summary.branch, upstream: p.upstream ?? null };
      return (
        (state && { ...state, ...fetchState, ...branchState }) ?? {
          ...fetchState,
          ahead: 0,
          behind: 0,
          branch: p.summary.branch,
          class: 'view',
          detached: false,
          historyGaps: p.gaps.map(g => ({ ...g })),
          hooks: [],
          hooksPath: false,
          location: null,
          upstream: null,
          via: 'terminal',
        }
      );
    },
    'events.subscribe': ({ project: id }) => (projectOf(id), subscribed.add(id), {}),
    'events.unsubscribe': ({ project: id }) => (subscribed.delete(id), {}),
    'tree.list': ({ project: id, path }) => listing(projectOf(id), path),
    'file.read': ({ project: id, path }) => {
      const file = textOf(projectOf(id), path);
      return {
        bom: path === 'bom.txt',
        encoding: file.encoding ?? 'utf-8',
        hash: hashOf(file.text),
        large: false,
        lineEnding: file.lineEnding ?? 'lf',
        mtimeMs: 0,
        protected: protectedRule(path) !== null,
        secret: !!file.secret,
        size: bytes(file.text),
        text: file.text,
      };
    },
    'files.find': ({ project: id, query, limit }) => {
      const p = projectOf(id);
      const q = String(query ?? '').toLowerCase();
      const found = [];
      for (const [path, file] of p.files) {
        if (file.link) continue;
        const indices = [];
        let at = 0;
        for (const c of q) {
          const i = path.toLowerCase().indexOf(c, at);
          if (i < 0) break;
          indices.push(i);
          at = i + 1;
        }
        if (indices.length === q.length)
          found.push({ ignored: !!file.ignored, indices, path, score: 1000 - path.length });
      }
      return found.sort((a, b) => b.score - a.score).slice(0, Math.min(limit ?? 100, 100));
    },
    // Completion (D66, level 2; the contract's methods/completion.*.schema.json).
    'completion.names': ({ project: id, prefix, path, limit }) => {
      projectOf(id);
      if (typeof prefix !== 'string' || !/^[.#]?[\p{L}\p{N}_$-]{1,64}$/u.test(prefix))
        throw error(
          'invalid-params',
          'the prefix must be 1 to 64 letters, digits, _, $ or -, after at most one leading . or #',
          { field: 'prefix' },
        );
      if (path != null) checkPath(path);
      const most = Math.min(Math.max(1, limit ?? 50), welcome.limits.maxCompletionItems ?? 100);
      const wanted = prefix.toLowerCase();
      const seen = new Set();
      const items = [];
      for (const item of nameIndex) {
        if (item.path === path || seen.has(item.name)) continue;
        if (item.name.length <= prefix.length || !item.name.toLowerCase().startsWith(wanted)) continue;
        seen.add(item.name);
        items.push(copy(item));
      }
      return { items: items.slice(0, most), complete: items.length <= most };
    },
    'completion.paths': ({ project: id, from, prefix, limit }) => {
      const p = projectOf(id);
      if (typeof from !== 'string' || from === '')
        throw error('invalid-params', 'from must name a file of the project', { field: 'from' });
      checkPath(from);
      // eslint-disable-next-line no-control-regex
      if (typeof prefix !== 'string' || prefix.includes('\\') || /[\u0000-\u001f]/.test(prefix))
        throw error('invalid-params', 'the prefix must be a path with / between its names', { field: 'prefix' });
      const visible = [...p.files].filter(([path, file]) => file.link !== 'outside' && !path.startsWith('.git/'));
      const fromDir = from.includes('/') ? from.slice(0, from.lastIndexOf('/')) : '';
      if (fromDir && !visible.some(([path]) => path.startsWith(`${fromDir}/`)))
        throw error('not-found', 'the folder of `from` does not exist');
      const slash = prefix.lastIndexOf('/');
      const typed = slash < 0 ? '' : prefix.slice(0, slash);
      const rest = prefix.slice(slash + 1).toLowerCase();
      const bases = prefix.startsWith('/') ? [''] : prefix.startsWith('.') ? [fromDir] : [fromDir, ''];
      const found = new Map();
      for (const base of bases) {
        const parts = base ? base.split('/') : [];
        let above = false;
        for (const segment of typed.split('/')) {
          if (segment === '' || segment === '.') continue;
          if (segment === '..') {
            if (!parts.length) above = true;
            parts.pop();
          } else parts.push(segment);
        }
        if (above) continue;
        const under = parts.length ? `${parts.join('/')}/` : '';
        for (const [path, file] of visible) {
          if (!path.startsWith(under)) continue;
          const tail = path.slice(under.length);
          const name = tail.split('/')[0];
          const kind = tail.includes('/') ? 'dir' : 'file';
          if (
            found.has(name) ||
            name.toLowerCase() === '.git' ||
            (kind === 'file' && (file.secret || SECRET.test(path)))
          )
            continue;
          if (name.startsWith('.') && !rest.startsWith('.')) continue;
          if (name.toLowerCase().startsWith(rest)) found.set(name, kind);
        }
      }
      const items = [...found]
        .map(([name, kind]) => ({ kind, name }))
        .sort(
          (a, b) =>
            Number(b.kind === 'dir') - Number(a.kind === 'dir') ||
            a.name.toLowerCase().localeCompare(b.name.toLowerCase()),
        );
      const most = Math.min(Math.max(1, limit ?? 50), welcome.limits.maxCompletionItems ?? 100);
      return { items: items.slice(0, most), complete: items.length <= most };
    },
    // Navigation by name (D64; the contract's methods/symbols.*.schema.json).
    'symbols.find': ({ project: id, name, exact, kinds, limit }) => {
      const p = projectOf(id);
      if (typeof name !== 'string' || !/^[.#]?[\p{L}\p{N}_$-]{1,256}$/u.test(name))
        throw error(
          'invalid-params',
          'the name must be 1 to 256 letters, digits, _, $ or -, after at most one leading . or #',
          { field: 'name' },
        );
      if (indexing) return { items: [], indexing: true, complete: false };
      const most = Math.min(Math.max(1, limit ?? 50), welcome.limits.maxSymbolItems ?? 200);
      const wanted = name.toLowerCase();
      const items = symbolList.filter(
        item =>
          (exact === false ? item.name.toLowerCase().includes(wanted) : item.name === name) &&
          (!kinds?.length || kinds.includes(item.kind)) &&
          !item.path.startsWith('.git/') &&
          !p.files.get(item.path)?.secret,
      );
      return { items: copy(items.slice(0, most)), indexing: false, complete: items.length <= most };
    },
    'symbols.outline': ({ project: id, path }) => {
      const file = textOf(projectOf(id), path);
      if (file.secret) return { items: [], complete: true };
      const known = outlines.get(path);
      if (known) return copy(known);
      const items = symbolList
        .filter(item => item.path === path)
        .map(item => ({
          name: item.name,
          kind: item.kind,
          range: item.range,
          selectionRange: item.range,
          children: [],
        }));
      return { items: copy(items), complete: true };
    },
    'symbols.status': ({ project: id }) => {
      const p = projectOf(id);
      const files = [...p.files.values()].filter(f => f.text !== undefined && !f.secret).length;
      return { indexing, files, symbols: indexing ? 0 : symbolList.length };
    },
    'search.start': async (params, { id, send, cancelled }) => {
      const p = projectOf(params.project);
      if (typeof params.pattern !== 'string' || params.pattern === '')
        throw error('invalid-params', 'the parameters do not match the method’s schema', { field: 'pattern' });
      const slow = params.pattern === 'slow-search';
      const max = Math.min(params.maxMatches ?? 5000, 5000);
      const flags = params.caseSensitive ? 'g' : 'gi';
      const source = params.isRegex ? params.pattern : params.pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      let pattern;
      try {
        pattern = new RegExp(params.wholeWord ? `\\b${source}\\b` : source, flags);
      } catch {
        throw error('invalid-params', 'the pattern is not a regular expression', { field: 'pattern' });
      }
      let files = 0;
      let matches = 0;
      let truncated = false;
      let seq = 0;
      const all = slow
        ? Array.from({ length: 40 }, (_, i) => [`slow/${i}.txt`, { text: 'slow-search\n' }])
        : [...p.files].filter(([, f]) => f.text !== undefined && (params.includeIgnored || !f.ignored));
      for (const [path, file] of all) {
        if (cancelled()) throw error('cancelled', 'the search was cancelled');
        if (slow) await wait(250);
        if (cancelled()) throw error('cancelled', 'the search was cancelled');
        const found = [];
        file.text.split('\n').forEach((text, line) => {
          const ranges = [...text.matchAll(pattern)].map(m => [m.index, m.index + m[0].length]);
          if (ranges.length && matches < max) {
            found.push({ line, ranges, text });
            matches++;
          } else if (ranges.length) truncated = true;
        });
        if (found.length) {
          files++;
          send({ type: 'stream', id, seq: seq++, data: { matches: found, path } });
        }
      }
      return { files, matches, truncated };
    },
    'git.status': ({ project: id }) => {
      const p = projectOf(id);
      // The fields of the commit flow's step 2 where the vectors' answer has none of them.
      if (p.status && !changed)
        return fetches
          ? {
              head: headOf(p),
              ...copy(p.status),
              files: copy(p.status.files).map(f => ({ secret: SECRET.test(f.path), ...f })),
            }
          : copy(p.status);
      // Whether HEAD can be undone, by the rule `git.undoCommit` follows here (a commit of this page, still HEAD).
      const undoable = isMine(p) && p.commits.at(-1)?.sha === p.headSha && !p.commits.at(-1)?.pushed;
      return {
        branch: p.summary.branch,
        files: statusOf(p),
        headSha: p.headSha,
        headUndoReason: undoable ? null : isMine(p) ? 'pushed' : 'not-mine',
        headUndoable: undoable,
        ...(fetches && { head: headOf(p) }),
      };
    },
    'git.identity': () => ({
      email: identity?.email ?? null,
      name: identity?.name ?? null,
      signing: { enabled: false, format: null },
    }),
    'diff.sides': ({ project: id, path, base }) => {
      const p = projectOf(id);
      checkPath(path);
      let old = null;
      if (base && typeof base === 'object' && 'point' in base) {
        if (!p.contents.has(base.point)) throw error('not-found', 'no such history point');
        // The file's own point, also one of an earlier name inside its stretch (a rename the page made).
        const pt = p.points.find(x => x.point === base.point);
        if (pt && !belongs(p.links, path, pt.path, pt.timeMs))
          throw error('invalid-params', 'the point belongs to another file', { field: 'base' });
        old = p.contents.get(base.point);
      } else old = p.head.get(path) ?? null;
      const file = lead(p, path);
      const now = file?.text ?? null;
      const hunks = lineHunks(old, now).map(({ oldStart, oldLines, start, lines }) => ({
        oldStart,
        oldLines,
        start,
        lines,
      }));
      return {
        flags: { binary: false, conflicted: false, crlf: false, renamedFrom: null, utf8: true },
        hunks,
        new: { exists: now !== null, text: now },
        old: { exists: old !== null, text: old },
      };
    },
    'git.hunks': ({ project: id, path }) => {
      const p = projectOf(id);
      checkPath(path);
      const file = lead(p, path);
      const head = p.head.get(path);
      const headHash = typeof head === 'string' ? hashOf(head) : null;
      if (file?.binary || file?.tooLarge)
        return { chunkable: false, diskHash: null, headHash, hunks: [], reason: 'binary' };
      if (!file) return { chunkable: false, diskHash: null, headHash, hunks: [], reason: 'deleted' };
      if (head === undefined)
        return { chunkable: false, diskHash: hashOf(file.text), headHash, hunks: [], reason: 'new-file' };
      if (file.encoding && file.encoding !== 'utf-8')
        return { chunkable: false, diskHash: hashOf(file.text), headHash, hunks: [], reason: 'not-utf8' };
      return {
        chunkable: true,
        diskHash: hashOf(file.text),
        headHash,
        hunks: lineHunks(typeof head === 'string' ? head : null, file.text),
        reason: null,
      };
    },
    // A file's points: of a regular file, or of one that is gone (its points stay); never of a link (S6). With
    // `renames: true` the stretches of its earlier names follow (./renames.mjs), each point of one with `oldPath`; an
    // earlier name that is a link now serves nothing. Whatever was asked, the newest rename that brought it here.
    'history.file': ({ project: id, path, marks: marksAsked, renames: renamesAsked }) => {
      const p = projectOf(id);
      strictMarks(marksAsked);
      strictRenames(renamesAsked);
      checkPath(path);
      const file = p.files.get(path);
      const points = p.points.filter(pt => pt.path === path);
      if (file?.link || (!file && !points.length)) throw error('not-found', 'no such file or folder in the project');
      const follow = renamesAsked === true;
      const walk = chain(p.links, path);
      const served = [];
      const seen = new Set();
      for (const [i, stretch] of (follow ? walk.segments : [null]).entries()) {
        if (i > 0 && p.files.get(stretch.path)?.link) continue;
        const of = stretch?.path ?? path;
        for (const pt of newestFirst(p.points.filter(x => x.path === of && (!stretch || holds(stretch, x.timeMs))))) {
          if (seen.has(pt.point)) continue;
          seen.add(pt.point);
          const { path: at, ...rest } = pt;
          served.push(at === path ? rest : { ...rest, oldPath: at });
        }
      }
      return {
        gaps: p.gaps.map(g => ({ ...g })),
        ...(marksAsked && { marks: marking.file(p, served, textFile(file) || !!file?.binary) }),
        points: served,
        ...(follow && { renames: walk.junctions.map(copy) }),
        ...(follow && walk.away && { renamedAway: { ...walk.away } }),
        ...(walk.junctions.length > 0 && { renamedFrom: copy(walk.junctions[0]) }),
      };
    },
    // Newest first, page by page: the cursor is the place after the last point given (stable as new points arrive).
    // With `renames: true`, a copy «Before rename» names where the file went, and a file renamed away is not deleted.
    // With `groups: true`, a group of copies with two served points or more is one entry of `groups` (in the page's
    // window, as the marks), and none of its points is among `points`.
    'history.project': ({
      project: id,
      limit,
      cursor,
      since,
      marks: marksAsked,
      renames: renamesAsked,
      groups: groupsAsked,
    }) => {
      const p = projectOf(id);
      strictMarks(marksAsked);
      strictRenames(renamesAsked);
      strictGroups(groupsAsked);
      const follow = renamesAsked === true;
      const size = Math.min(Math.max(1, limit ?? historyPage), historyPage);
      const served = newestFirst(p.points).filter(pt => since == null || pt.timeMs >= since);
      const folded = groupsAsked === true ? foldedKeys(served) : new Set();
      let all = served.filter(pt => !inFolded(folded, pt));
      if (cursor) {
        const [time, point] = [Number(cursor.slice(0, cursor.indexOf(':'))), cursor.slice(cursor.indexOf(':') + 1)];
        all = all.filter(pt => pt.timeMs < time || (pt.timeMs === time && pt.point > point));
      }
      const page = all.slice(0, size);
      const deleted = [...new Set(p.points.map(pt => pt.path))]
        .filter(path => !p.files.has(path) && !(follow && renamedAway(p.links, path)))
        .sort();
      const next = all.length > size ? `${page.at(-1).timeMs}:${page.at(-1).point}` : null;
      const timeOfCursor = c => (c ? Number(c.slice(0, c.indexOf(':'))) : null);
      return {
        deleted,
        ...(groupsAsked === true && {
          groups: windowGroups(served, folded, { hi: timeOfCursor(cursor), lo: timeOfCursor(next) ?? 0, since }),
        }),
        ...(marksAsked && { marks: marking.window(p, { cursor, next, since }) }),
        next,
        points: page.map(pt => {
          const to =
            follow && pt.source === 'companion' && pt.label === 'Before rename'
              ? renamedTo(p.links, pt.path, pt.timeMs)
              : null;
          return to === null ? copy(pt) : { ...copy(pt), renamedTo: to };
        }),
      };
    },
    // One group's points by path, page by page (`next`: the last point of the page).
    'history.group': ({ project: id, group, groupTimeMs, cursor, limit }) => {
      const p = projectOf(id);
      if (typeof group !== 'string' || bytes(group) > 8192)
        throw error('invalid-params', "a group's name is at most 8192 bytes", { field: 'group' });
      if (limit != null && (limit < 1 || limit > historyPage))
        throw error('invalid-params', `limit must be between 1 and ${historyPage}`, { field: 'limit' });
      const page = groupPage(p.points, group, groupTimeMs, cursor, limit ?? historyPage);
      if (page === 'not-found') throw error('not-found', "no such group of copies in the project's history");
      if (page === 'cursor') throw error('invalid-params', 'not a cursor of this group', { field: 'cursor' });
      return { ...page, points: page.points.map(copy) };
    },
    'history.content': ({ project: id, point }) => {
      const p = projectOf(id);
      if (!p.contents.has(point)) throw error('not-found', 'no such history point');
      return { secret: false, text: p.contents.get(point) };
    },
  };

  /** A folder the companion had not, added: writable inside the trusted folder, else to look at. */
  const addedFolder = (path, name, inside) => {
    const id = `p_${fnv(path).slice(0, 10)}`;
    const location = inside ? '~/fx' : null;
    project(id, {
      summary: {
        branch: 'main',
        class: inside ? 'mine' : 'view',
        displayPath: inside ? `~/fx/${name}` : `~/elsewhere/${name}`,
        id,
        location,
        locationName: inside ? 'fx' : null,
        name,
        state: 'open',
        via: inside ? 'location' : 'dialog',
      },
      files: new Map([['README.md', { text: `# ${name}\n` }]]),
      head: new Map([['README.md', `# ${name}\n`]]),
      hooks: [],
      headSha: fnv(`head ${id}`).slice(0, 40),
      commits: [],
      messages: [],
      points: [],
      contents: new Map(),
      gaps: [],
    });
    changed = true;
    tell('projects.changed', null, {});
    return { class: inside ? 'mine' : 'view', id, via: inside ? 'location' : 'dialog' };
  };

  Object.assign(methods, {
    'locations.list': () => locations(),
    'project.requestAdd': async ({ path }, { cancelled }) => {
      if (typeof path !== 'string' || !path.startsWith('/') || path.split('/').some(s => s === '..'))
        throw error('not-found', 'not found');
      const inside = path.startsWith(`${TRUSTED_ROOT}/`) && !path.slice(TRUSTED_ROOT.length + 1).includes('/');
      const name = path.slice(path.lastIndexOf('/') + 1);
      if (inside && name === 'repo') return { class: 'mine', id: PROJECT, via: 'location' };
      if (inside && (name === 'outside' || name === 'no-such-folder')) throw error('not-found', 'not found');
      if (!inside) await askPerson(`cd ${shellWord(path)} && devtab add`, cancelled);
      return addedFolder(path, name, inside);
    },
    'project.requestMine': async ({ project: id }, { cancelled }) => {
      const p = projectOf(id);
      if (isMine(p)) return { class: 'mine' };
      const folder = locations().find(l => l.displayPath === p.summary.location && l.mode === 'write');
      if (!folder || p.via === 'person')
        await askPerson(`cd ${p.summary.displayPath} && devtab add --write`, cancelled);
      p.cls = 'mine';
      p.via = folder && p.via !== 'person' ? 'location' : 'dialog';
      changed = true;
      tell('project.changed', id, { class: 'mine', via: p.via });
      tell('projects.changed', null, {});
      return { class: 'mine' };
    },
    'project.setView': ({ project: id }) => {
      const p = projectOf(id);
      if (!isMine(p)) throw error('not-mine', 'the project is read-only (view); this needs a writable one');
      p.cls = 'view';
      p.via = 'person';
      changed = true;
      tell('project.changed', id, { class: 'view', via: 'person' });
      tell('projects.changed', null, {});
      return { class: 'view' };
    },
    'project.remove': ({ project: id }) => {
      projectOf(id);
      projects.delete(id);
      changed = true;
      tell('projects.changed', null, {});
      return {};
    },
    'env.requestCapture': () => {
      throw error(
        'confirmation-unavailable',
        'the companion cannot show its window; run the command in a terminal instead',
        {
          command: 'devtab env capture',
          reason: 'no-window',
        },
      );
    },
    'file.save': ({ project: id, path, baseHash, text }) => {
      const p = projectOf(id);
      writable(p, path);
      const file = p.files.get(path);
      if (!file) throw error('not-found', 'no such file or folder in the project');
      if (file.binary) throw error('binary', 'the file is binary', { size: file.size });
      if (typeof text !== 'string')
        throw error('invalid-params', 'the parameters do not match the method’s schema', { field: 'text' });
      if (bytes(text) > MAX_TEXT_BYTES)
        throw error('too-large', 'the text is too large', { limit: MAX_TEXT_BYTES, size: bytes(text) });
      const current = hashOf(file.text);
      if (baseHash !== current)
        throw error('conflict', 'the file changed on disk since it was read; nothing was written', {
          currentHash: current,
        });
      // eslint-disable-next-line no-control-regex
      if (file.encoding === 'windows-1252' && /[^\u0000-\u00ff]/.test(text))
        throw error('not-encodable', 'the text has characters its encoding cannot hold; nothing was written', {
          encoding: 'windows-1252',
        });
      // The companion keeps what is there before the first write of an editing session.
      if (!p.sessions?.has(path)) {
        kept(p, path, 'Before edit', file.text);
        (p.sessions ??= new Set()).add(path);
      }
      p.files.set(path, { ...file, text: text.replace(/\r\n?/g, '\n') });
      saved(p, path, text);
      wrote(p, [path]);
      return { hash: hashOf(text), mtimeMs: 0, protected: protectedRule(path) };
    },
    'file.create': ({ project: id, path, text = '' }) => {
      const p = projectOf(id);
      writable(p, path);
      if (exists(p, path)) throw error('exists', 'a file or folder with that name exists already');
      for (const key of [...p.files.keys()]) if (path.startsWith(key) && key.endsWith('/')) p.files.delete(key);
      kept(p, path, 'Before create', null);
      p.files.set(path, { text });
      saved(p, path, text);
      wrote(p, [path]);
      return { hash: hashOf(text), protected: protectedRule(path) };
    },
    'folder.create': ({ project: id, path }) => {
      const p = projectOf(id);
      writable(p, path);
      if (exists(p, path)) throw error('exists', 'a file or folder with that name exists already');
      p.files.set(`${path}/`, { dir: true });
      wrote(p, [path]);
      return { protected: protectedRule(`${path}/`) };
    },
    'file.rename': ({ project: id, from, to }) => {
      const p = projectOf(id);
      writable(p, from, 'from');
      writable(p, to, 'to');
      if (!exists(p, from)) throw error('not-found', 'no such file or folder in the project');
      if (exists(p, to)) throw error('exists', 'a file or folder with that name exists already');
      // Before it moves: a copy «Before rename» of the file, of each text file of a folder, all at one time — the time
      // of the link kept after (where the companion follows renames).
      const folder = !p.files.has(from);
      const at = timeOf(p);
      const moved = [];
      for (const [key, file] of [...p.files])
        if (key === from || key.startsWith(`${from}/`)) {
          if (!file.dir && !file.link) {
            if (!folder || textFile(file)) kept(p, key, 'Before rename', textFile(file) ? file.text : null, null, at);
            if (folder) moved.push(key.slice(from.length + 1));
          }
          p.files.delete(key);
          p.files.set(to + key.slice(from.length), file);
        }
      if (renames)
        p.links.push({ timeMs: at, from, to, kind: folder ? 'folder' : 'file', ...(folder && { files: moved }) });
      wrote(p, [from, to]);
      return { protected: protectedRule(to) };
    },
    // With a Trash: a copy «Before delete» of each regular file first — a folder's as one group (D77) —, then the files
    // go; a folder with a secret in it is refused before anything.
    'file.delete': ({ project: id, path }) => {
      const p = projectOf(id);
      writable(p, path);
      if (!trash)
        throw error(
          'trash-unavailable',
          'the companion cannot move files to the Trash here, so it deleted nothing; delete the file in Finder',
        );
      if (!exists(p, path)) throw error('not-found', 'no such file or folder in the project');
      const going = [...p.files.keys()].filter(key => key === path || key.startsWith(`${path}/`));
      const regular = going.filter(key => !p.files.get(key).dir && !p.files.get(key).link);
      if (regular.some(key => SECRET.test(key) || p.files.get(key).secret))
        throw error('secret-file', 'secret files are shown read-only and never written from the browser');
      const folder = !p.files.has(path) || !!p.files.get(path).dir;
      const group = folder
        ? { name: `Before deleting the folder ${path}`, timeMs: groupTime(p.points, timeOf(p)) }
        : null;
      for (const key of regular) {
        const file = p.files.get(key);
        kept(p, key, 'Before delete', textFile(file) ? file.text : null, group);
      }
      for (const key of going) p.files.delete(key);
      wrote(p, going);
      tell('git.changed', id, {});
      return { files: regular.length, trashed: true, ...(group && { group: group.name, groupTimeMs: group.timeMs }) };
    },
    'git.messages': ({ project: id }) => ({ messages: [...projectOf(id).messages] }),
    'git.commit': async (params, { id: call, send, cancelled, after }) => {
      const p = projectOf(params.project);
      if (!isMine(p)) throw error('not-mine', 'the project is read-only (view); this needs a writable one');
      const { message, selection, runHooks, expect } = params;
      if (typeof message !== 'string' || !message.trim())
        throw error('invalid-params', 'the parameters do not match the method’s schema', { field: 'message' });
      if (!Array.isArray(selection) || selection.length === 0)
        throw error('nothing-selected', 'nothing is checked; nothing was committed');
      const shown = new Map((expect?.files ?? []).map(f => [f.path, f]));
      for (const { path, chunks } of selection) {
        if (!shown.has(path))
          throw error('invalid-params', 'every checked path needs its entry in expect', { field: 'expect' });
        if (Array.isArray(chunks) && chunks.length === 0)
          throw error('invalid-params', 'the parameters do not match the method’s schema', { field: 'chunks' });
      }
      if ((expect?.headSha ?? null) !== p.headSha)
        throw error('stale-selection', 'the repository or a file changed since the page showed it; nothing was done', {
          paths: [],
        });
      const status = statusOf(p);
      // Against what `git.status` answered: the vectors' status until something changes (their binary file's bytes
      // hash is the real one, which this companion does not compute).
      const served = p.status && !changed ? p.status.files : status;
      const stale = selection
        .map(({ path }) => {
          const now = served.find(f => f.path === path);
          const was = shown.get(path);
          return (now?.diskHash ?? null) === (was.diskHash ?? null) &&
            (now?.diskHash != null || (now?.diskBytesHash ?? null) === (was.diskBytesHash ?? null))
            ? null
            : path;
        })
        .filter(Boolean);
      if (stale.length)
        throw error('stale-selection', 'the repository or a file changed since the page showed it; nothing was done', {
          paths: stale,
        });
      for (const { path, chunks } of selection) {
        if (!chunks) continue;
        const entry = status.find(f => f.path === path);
        const file = p.files.get(path);
        const reason =
          entry?.change === 'untracked'
            ? 'new-file'
            : entry?.change === 'deleted'
              ? 'deleted'
              : !textFile(file)
                ? 'binary'
                : file.encoding && file.encoding !== 'utf-8'
                  ? 'not-utf8'
                  : null;
        if (reason)
          throw error('hunks-unsupported', 'hunks were chosen of a file committed whole; nothing was committed', {
            path,
            reason,
          });
      }
      if (!identity?.email) throw error('identity-missing', 'git has no user.name or user.email for the repository');
      const streamed = text => send({ type: 'stream', id: call, seq: streamSeq++, data: { text } });
      let streamSeq = 0;
      const failure = failing('git.commit');
      const hooks = runHooks ? p.hooks.filter(h => h === 'pre-commit' || h === 'commit-msg') : [];
      if (failure) {
        for (const text of failure.stream ?? []) {
          await wait(failure.pauseMs ?? 150);
          if (cancelled()) throw error('cancelled', 'the commit was cancelled');
          streamed(text);
        }
        if (failure.code === 'hook-timeout' || failure.hang) {
          for (let i = 0; i < 40 && !cancelled(); i++) await wait(100);
          if (cancelled()) throw error('cancelled', 'the commit was cancelled');
        }
        throw error(failure.code, failure.message ?? 'the commit failed; nothing was committed', failure.data);
      }
      for (const hook of hooks) {
        await wait(150);
        if (cancelled()) throw error('cancelled', 'the commit was cancelled');
        streamed(`${hook}: checking ${selection.length} ${selection.length === 1 ? 'file' : 'files'}\n`);
        await wait(150);
        if (cancelled()) throw error('cancelled', 'the commit was cancelled');
        streamed(`${hook}: passed\n`);
      }
      const before = new Map();
      for (const { path, chunks } of selection) {
        before.set(path, p.head.has(path) ? p.head.get(path) : null);
        const file = p.files.get(path);
        if (file === undefined) p.head.delete(path);
        else if (chunks) p.head.set(path, applyHunks(p.head.get(path) ?? null, file.text, chunks));
        else p.head.set(path, file.text ?? { bytes: path, size: file.size });
      }
      const made = {
        sha: sha(),
        parent: p.headSha,
        message: message.trim(),
        before,
        author: identity.name,
        timeMs: now(),
      };
      p.commits.push(made);
      p.headSha = made.sha;
      p.messages = [made.message, ...p.messages.filter(m => m !== made.message)].slice(0, 20);
      changed = true;
      tell('git.changed', p.id, {});
      markOperation(p, { operation: 'commit', sha: made.sha, branch: p.summary.branch }, after);
      return {
        changedAfter: [],
        hookChangedCommit: [],
        hooksSkipped: runHooks ? [] : p.hooks.filter(h => h === 'pre-commit' || h === 'commit-msg'),
        indexKept: [],
        sha: made.sha,
      };
    },
    'git.rollback': ({ project: id, paths, deleteAdded, expect }) => {
      const p = projectOf(id);
      for (const path of paths ?? []) writable(p, path);
      const status = statusOf(p);
      const shown = new Map((expect?.files ?? []).map(f => [f.path, f]));
      const stale = (paths ?? []).filter(path => {
        const now = status.find(f => f.path === path);
        return (now?.diskHash ?? null) !== (shown.get(path)?.diskHash ?? null);
      });
      if (stale.length)
        throw error('stale-selection', 'the repository or a file changed since the page showed it; nothing was done', {
          paths: stale,
        });
      if (deleteAdded && paths.some(path => !p.head.has(path)))
        throw error(
          'trash-unavailable',
          'the companion cannot move files to the Trash here, so it deleted nothing; delete the file in Finder',
        );
      const rolledBack = [];
      // A copy of each text file first, one group of the local history at one time (D77).
      const group = { name: 'Before discarding changes', timeMs: groupTime(p.points, timeOf(p)) };
      let copies = 0;
      for (const path of paths) {
        if (!p.head.has(path)) continue;
        const head = p.head.get(path);
        if (textFile(p.files.get(path))) {
          kept(p, path, 'Before rollback', p.files.get(path).text, group);
          copies++;
        }
        p.files.set(
          path,
          typeof head === 'string' ? { ...(p.files.get(path) ?? {}), text: head } : { binary: true, size: head.size },
        );
        rolledBack.push(path);
      }
      wrote(p, rolledBack);
      tell('git.changed', id, {});
      return {
        rolledBack,
        trashed: [],
        ...(copies > 0 && { group: group.name, groupTimeMs: group.timeMs }),
      };
    },
    // Stage 7: a point's version written over the file (or the file created again), after a copy «Before restore». The
    // point is the file's own, or one of an earlier name inside its stretch: written into `path`, the name stays.
    'history.restore': ({ project: id, path, point, currentHash = null }) => {
      const p = projectOf(id);
      writable(p, path);
      const own = p.points.find(pt => pt.point === point && belongs(p.links, path, pt.path, pt.timeMs));
      if (!own || !p.contents.has(point)) throw error('not-found', "the point is not one of this file's");
      const file = p.files.get(path);
      if (file?.binary) throw error('binary', 'the file is binary', { size: file.size });
      const now = textFile(file) ? hashOf(file.text) : null;
      if ((currentHash ?? null) !== now)
        throw error('conflict', 'the file changed on disk since it was read; nothing was written', {
          currentHash: now,
        });
      const before = file ? kept(p, path, 'Before restore', file.text) : null;
      const text = p.contents.get(point);
      p.files.set(path, { ...(file ?? {}), text });
      saved(p, path, text);
      wrote(p, [path]);
      return { before, hash: hashOf(text), protected: protectedRule(path), restored: point };
    },
    // Asks the person (the companion's window, or the command for the terminal); «yes» deletes the project's history,
    // its marks with it.
    'history.requestPurge': async ({ project: id }, { cancelled }) => {
      const p = projectOf(id);
      await askPerson(`devtab history purge ${shellWord(p.summary.displayPath)}`, cancelled);
      p.points = [];
      p.contents = new Map();
      p.marks = [];
      changed = true;
      return {};
    },
    // ---- push (stage 6a) ----------------------------------------------------------------------------------------
    'companion.pause': () => {
      paused = true;
      tell('companion.paused', null, {});
      return {};
    },
    'git.outgoing': ({ project: id }) => {
      const p = projectOf(id);
      if (!isMine(p)) throw error('not-mine', 'the project is read-only (view); this needs a writable one');
      const t = pushTarget(p);
      const commits = outgoingOf(p);
      return {
        allowed: !!p.allowed,
        behindAtLastFetch: p.upstream ? p.fetched.length : null,
        branch: t.branch,
        commits: commits.slice(0, 100),
        headSha: p.headSha,
        host: null,
        more: commits.length > 100,
        remote: t.remote,
        setUpstream: !p.upstream,
        target: t.branch,
        upstream: p.upstream ?? null,
      };
    },
    'git.push': async ({ project: id, expect }, { id: call, send, cancelled, after }) => {
      const head = expect?.headSha;
      if (typeof head !== 'string' || !/^([0-9a-f]{40}|[0-9a-f]{64})$/.test(head))
        throw error('invalid-params', 'a commit id is 40 or 64 lowercase hexadecimal characters', { field: 'expect' });
      if (paused) throw error('paused', 'writing is paused; nothing was pushed');
      const p = projectOf(id);
      if (!isMine(p)) throw error('not-mine', 'the project is read-only (view); this needs a writable one');
      const interval = welcome.limits.minPushIntervalMs ?? 10_000;
      const since = now() - (pushedAt.get(p.id) ?? -Infinity);
      if (since < interval)
        throw error('rate-limited', 'this project pushed a moment ago; push again later', {
          retryAfterMs: Math.ceil(interval - since),
        });
      const t = pushTarget(p);
      if (expect.headSha !== p.headSha || expect.remote !== t.remote || expect.branch !== t.branch)
        throw error(
          'stale-selection',
          'HEAD, the branch or the remote changed since the page showed the push; nothing was pushed. Read it again',
          { paths: [] },
        );
      const going = outgoingOf(p);
      const folder = shellWord(p.summary.displayPath);
      if (!p.allowed) {
        const allow = `cd ${folder} && devtab push-allow ${t.remote}`;
        if (confirm === 'not-shown')
          throw error(
            'confirmation-unavailable',
            "the remote's address has characters the window cannot show; allow the push in a terminal, where devtab push-allow writes them out",
            { reason: 'not-shown', command: allow },
          );
        await askPerson(allow, cancelled);
        p.allowed = true;
      }
      if (cancelled()) throw error('cancelled', 'the push was cancelled before it started; nothing was pushed');
      pushedAt.set(p.id, now());
      let seq = 0;
      const streamed = text => send({ type: 'stream', id: call, seq: seq++, data: { text } });
      const failure = failing('git.push');
      const lines = failure?.stream ?? [
        `To file://~/fx/remote.git\n`,
        p.upstream
          ? ` \t${p.headSha.slice(0, 7)}..\trefs/heads/${t.branch}:refs/heads/${t.branch}\n`
          : `*\trefs/heads/${t.branch}:refs/heads/${t.branch}\t[new branch]\n`,
        ...(p.upstream ? [] : [`branch '${t.branch}' set up to track '${t.remote}/${t.branch}'.\n`]),
        'Done\n',
      ];
      for (const text of lines) {
        await wait(failure?.pauseMs ?? 150);
        if (cancelled()) throw error('cancelled', 'the push was cancelled; nothing was pushed');
        streamed(text);
      }
      if (failure) {
        if (failure.code === 'push-timeout' || failure.hang) {
          for (let i = 0; i < 40 && !cancelled(); i++) await wait(100);
          if (cancelled()) throw error('cancelled', 'the push was cancelled; nothing was pushed');
        }
        throw error(failure.code, failure.message ?? 'the push failed; nothing was pushed', failure.data);
      }
      const setUpstream = !p.upstream;
      p.upstream = `${t.remote}/${t.branch}`;
      p.waiting = [];
      for (const c of p.commits) c.pushed = true;
      changed = true;
      tell('git.changed', p.id, {});
      markOperation(
        p,
        {
          operation: 'push',
          sha: p.headSha,
          branch: t.branch,
          from: p.summary.branch,
          remote: t.remote,
          commits: going.length,
        },
        after,
      );
      return { branch: t.branch, pushed: going.length, remote: t.remote, setUpstream };
    },
    'git.undoCommit': ({ project: id, headSha }, { after } = {}) => {
      const p = projectOf(id);
      if (!isMine(p)) throw error('not-mine', 'the project is read-only (view); this needs a writable one');
      if (headSha !== p.headSha)
        throw error('undo-unavailable', 'HEAD is not the commit the page showed', { reason: 'moved' });
      const last = p.commits.at(-1);
      if (!last || last.sha !== p.headSha || last.pushed)
        throw error('undo-unavailable', 'a remote branch has the commit', { reason: 'pushed' });
      for (const [path, was] of last.before) {
        if (was === null) p.head.delete(path);
        else p.head.set(path, was);
      }
      p.commits.pop();
      p.headSha = last.parent;
      changed = true;
      tell('git.changed', id, {});
      markOperation(p, { operation: 'undo-commit', sha: last.sha, branch: p.summary.branch }, after);
      return { message: last.message, paths: [...last.before.keys()] };
    },
    // ---- fetch and pull (the commit flow's step 3) -------------------------------------------------------------
    // Fetch: only a remote pushes of the project are allowed to (no window: the command instead), no output, one start
    // a project in `limits.minFetchIntervalMs` (a fetch that failed counts too).
    'git.fetch': async ({ project: id }, { cancelled }) => {
      if (paused) throw error('paused', 'writing is paused; nothing was fetched');
      const p = projectOf(id);
      if (!isMine(p)) throw error('not-mine', 'the project is read-only (view); this needs a writable one');
      const folder = shellWord(p.summary.displayPath);
      if (!p.remote)
        throw error('fetch-unavailable', 'no remote to fetch from', {
          reason: 'no-remote',
          remote: null,
          command: `cd ${folder} && git remote -v`,
        });
      if (!p.allowed)
        throw error('fetch-unavailable', 'pushes to this remote are not allowed; nothing was fetched', {
          reason: 'not-allowed',
          remote: p.remote,
          command: `cd ${folder} && devtab push-allow ${p.remote}`,
        });
      const interval = welcome.limits.minFetchIntervalMs ?? 10_000;
      const since = now() - (fetchedAt.get(p.id) ?? -Infinity);
      if (since < interval)
        throw error('rate-limited', 'this project fetched a moment ago; fetch again later', {
          retryAfterMs: Math.ceil(interval - since),
        });
      fetchedAt.set(p.id, now());
      const failure = failing('git.fetch');
      await wait(failure?.pauseMs ?? 150);
      if (cancelled()) throw error('cancelled', 'the fetch was cancelled');
      if (failure)
        throw error(failure.code, failure.message ?? 'the fetch failed', {
          command: `cd ${folder} && git fetch ${p.remote}`,
          ...failure.data,
        });
      const before = p.fetched.length;
      if (p.upstream) {
        p.fetched.push(...p.incoming);
        p.incoming = [];
      }
      p.lastFetch = now();
      changed = true;
      tell('project.changed', p.id, {});
      return {
        ahead: outgoingOf(p).length,
        behind: p.fetched.length,
        lastFetchMs: p.lastFetch,
        received: p.fetched.length - before,
        remote: p.remote,
        upstream: p.upstream ?? null,
      };
    },
    // Pull: a fast-forward to what the last fetch brought, no network, no output; no copy (what it writes is HEAD's).
    'git.pull': ({ project: id }, { after } = {}) => {
      if (paused) throw error('paused', 'writing is paused; nothing was pulled');
      const p = projectOf(id);
      if (!isMine(p)) throw error('not-mine', 'the project is read-only (view); this needs a writable one');
      const folder = shellWord(p.summary.displayPath);
      const refuse = (reason, data = {}) =>
        error('pull-unavailable', `no fast-forward (${reason}); nothing was changed`, {
          reason,
          command: `cd ${folder} && git pull${reason === 'diverged' ? '' : ' --ff-only'}`,
          ...data,
        });
      if (!p.upstream) throw refuse('no-upstream');
      if (outgoingOf(p).length && p.fetched.length) throw refuse('diverged');
      const touched = [...new Set(p.fetched.flatMap(c => Object.keys(c.files)))];
      // A secret comes in as any file: git writes what was committed (the page never edits one itself).
      const dirty = new Set(statusOf(p).map(f => f.path));
      const overwritten = touched.filter(path => dirty.has(path));
      if (overwritten.length) throw refuse('local-changes', { paths: overwritten.slice(0, 100) });
      const failure = failing('git.pull');
      if (failure) throw error(failure.code, failure.message ?? 'the pull failed', failure.data);
      const going = p.fetched;
      // What a pull writes is HEAD's then, kept by git: no copy (D77).
      for (const c of going) {
        for (const [path, text] of Object.entries(c.files)) {
          if (text === null) {
            p.head.delete(path);
            p.files.delete(path);
          } else {
            p.head.set(path, text);
            p.files.set(path, { ...(p.files.get(path) ?? {}), text });
          }
        }
        p.commits.push({ ...c, parent: p.headSha, before: new Map(), pushed: true });
        p.headSha = c.sha;
      }
      p.fetched = [];
      changed = true;
      if (going.length) {
        if (touched.length) wrote(p, touched);
        tell('git.changed', p.id, {});
        tell('project.changed', p.id, {});
        markOperation(
          p,
          {
            operation: 'pull',
            sha: p.headSha,
            branch: p.summary.branch,
            from: p.upstream,
            commits: going.length,
          },
          after,
        );
      }
      return {
        branch: p.summary.branch,
        files: touched.length,
        headSha: p.headSha,
        pulled: going.length,
        upstream: p.upstream,
      };
    },
  });

  // Records from the browser (`log.write`, the contract's methods/log.write.schema.json): only where `log` announces it,
  // in the companion's order — the batch's own shape (`invalid-params`, nothing taken), then each record on its own: one
  // not of the schema's shape is dropped and counted, one below the level too, and what is over the rate of the whole
  // companion (`logRate` a minute, a bucket that holds a minute) — none of the batch fits: `rate-limited`; part of it:
  // the rest dropped and `retryAfterMs` in the answer. A text above 200 characters is cut and the record marked `cut`;
  // `fatal: false` is not written.
  // Free space below the floor is `failNext('log.write', 'disk-low', …)`.
  const LOG_LEVELS = ['debug', 'info', 'warn', 'error'];
  const LOG_RECORD_KEYS = new Set(['t', 'level', 'cat', 'msg', 'ctx', 'call', 'fields', 'fatal']);
  const nonNegative = v => Number.isSafeInteger(v) && v >= 0;
  const logRecordFits = r =>
    r !== null &&
    typeof r === 'object' &&
    !Array.isArray(r) &&
    Object.keys(r).every(k => LOG_RECORD_KEYS.has(k)) &&
    nonNegative(r.t) &&
    LOG_LEVELS.includes(r.level) &&
    typeof r.cat === 'string' &&
    /^[a-z][a-z0-9_]{0,23}(\.[a-z][a-z0-9_]{0,23}){0,3}$/.test(r.cat) &&
    typeof r.msg === 'string' &&
    ['page', 'worker', 'popup', 'viewer'].includes(r.ctx) &&
    (r.call === undefined || r.call === null || nonNegative(r.call)) &&
    (r.fatal === undefined || r.fatal === null || typeof r.fatal === 'boolean') &&
    (r.fields === undefined ||
      r.fields === null ||
      (typeof r.fields === 'object' &&
        !Array.isArray(r.fields) &&
        Object.keys(r.fields).length <= 12 &&
        Object.entries(r.fields).every(
          ([k, v]) =>
            /^[a-z][a-zA-Z0-9]{0,31}$/.test(k) && (v === null || ['number', 'boolean', 'string'].includes(typeof v)),
        )));
  const cutLogRecord = r => {
    let cut = false;
    const short = text => (text.length > 200 ? ((cut = true), text.slice(0, 200)) : text);
    const msg = short(r.msg);
    const fields =
      r.fields &&
      Object.fromEntries(Object.entries(r.fields).map(([k, v]) => [k, typeof v === 'string' ? short(v) : v]));
    // `fatal` is written only when true, as the companion does.
    const { fatal, ...rest } = copy(r);
    return { ...rest, msg, ...(fields && { fields }), ...(fatal === true && { fatal }), ...(cut && { cut: true }) };
  };
  const bucket = { tokens: logRate, at: null };
  const fill = () => {
    const at = now();
    bucket.tokens =
      bucket.at === null ? logRate : Math.min(logRate, bucket.tokens + ((at - bucket.at) * logRate) / 60_000);
    bucket.at = at;
  };
  const waitFor = want => {
    const ms = Math.ceil(((Math.max(1, Math.min(want, logRate)) - bucket.tokens) * 60_000) / logRate);
    return Math.max(1, Math.ceil(Math.max(0, ms) / 1000)) * 1000;
  };
  methods['log.write'] = params => {
    const unknown = Object.keys(params ?? {}).find(k => k !== 'visit' && k !== 'records');
    if (unknown !== undefined)
      throw error('invalid-params', "the parameters do not match the method's schema", { field: unknown });
    const records = params?.records;
    if (typeof params?.visit !== 'string' || !Array.isArray(records))
      throw error('invalid-params', "the parameters do not match the method's schema", {
        field: typeof params?.visit !== 'string' ? 'visit' : 'records',
      });
    if (!/^[A-Za-z0-9_-]{8,16}$/.test(params.visit))
      throw error('invalid-params', '`visit` is 8 to 16 characters A–Z a–z 0–9 - _', { field: 'visit' });
    if (records.length < 1 || records.length > 50)
      throw error('invalid-params', 'a batch holds 1 to 50 records', { field: 'records' });
    if (bytes(JSON.stringify(params)) > 32 * 1024)
      throw error('invalid-params', 'a batch holds at most 32 KiB of JSON', { field: 'records' });
    const fine = records.filter(logRecordFits);
    fill();
    if (bucket.tokens < 1)
      throw error('rate-limited', 'too many records from the browser; retry later', {
        retryAfterMs: waitFor(fine.length),
      });
    const min = LOG_LEVELS.indexOf(logLevel);
    const taken = fine.filter(r => min >= 0 && LOG_LEVELS.indexOf(r.level) >= min);
    const room = Math.floor(bucket.tokens);
    const over = Math.max(0, taken.length - room);
    const written = taken.slice(0, taken.length - over);
    bucket.tokens -= written.length;
    if (written.length) logs.push({ visit: params.visit, records: written.map(cutLogRecord) });
    return {
      accepted: written.length,
      dropped: records.length - written.length,
      level: logLevel,
      retryAfterMs: over ? waitFor(over) : null,
    };
  };

  // Branches (D73): answered only where `branches` announces them; the remote's branches of a colleague.
  const branching = branchMethods({
    projectOf,
    error,
    isMine,
    paused: () => paused,
    secret: path => SECRET.test(path),
    textFile,
    kept,
    timeOf,
    wrote,
    tell,
    touched: () => {
      changed = true;
    },
    sha: name => fnv(`branch ${name}`).slice(0, 40),
    modes: checkoutModes,
    groupTime: p => groupTime(p.points, timeOf(p)),
    marked: markOperation,
  });
  Object.assign(methods, branching.methods);
  // The remote's branches are the repository's: there for a companion before the branches' writes too.
  if (projects.has(PROJECT))
    branching.seed(projects.get(PROJECT), [
      { name: 'origin/side-topic', message: 'Start a side topic', files: { 'src/side.txt': 'a side topic\n' } },
      {
        name: 'origin/readme-fix',
        message: 'Fix the readme upstream',
        files: { 'docs/readme.md': '# Readme\n\nFixed upstream.\n' },
      },
    ]);

  // The git history (D71): answered only where `gitHistory` announces it, from the repository above.
  Object.assign(
    methods,
    gitHistoryMethods({
      branches: branching,
      projectOf,
      error,
      checkPath,
      secret: path => SECRET.test(path),
      mine: author => author === identity?.name,
      lineHunks,
      hashOf,
      readDisk: (p, path) => textOf(p, path).text,
      wait,
      merge,
    }),
  );
  // The commit graph: answered only where `graph` announces it; its commits are the right side's while it is G-REAL.
  if (graph) {
    const graphed = graphMethods({
      projectOf,
      error,
      mine: author => author === identity?.name,
      stampOf: p => `${p.commits.length}:${p.headSha}`,
      ownCommits: p => p.commits,
      history: graph,
      blameToGraph: graphBlame,
    });
    for (const name of graphNames) {
      if (!graphed.methods[name]) throw new Error(`the scripted companion does not answer ${name} yet`);
      methods[name] = graphed.methods[name];
    }
    graphed.wrap(methods);
  }

  // Files opened from the system (step O2): answered only where `openFiles` announces them.
  const opened = openFileMethods({ error, hashOf, now });
  Object.assign(methods, opened.methods);
  for (const spec of openedAtStart) opened.offer({ ...spec, claimed: true });

  // Scratches on disk (D58): answered only where `scratches` announces them.
  // Each change of a scratch goes to the page as the event `scratch.changed` (D63), after the answer that made it —
  // where the welcome names the event (`scratchEvents`).
  const scratchFolder = scratchMethods({
    error,
    now,
    limits: welcome.limits,
    changed: data => {
      if (welcome.events?.includes('scratch.changed')) queueMicrotask(() => tell('scratch.changed', null, data));
    },
  });
  Object.assign(methods, scratchFolder.methods);

  // The browser profiles (./profileMethods.mjs): each page's lists are its profile's, what it adds is its profile's,
  // and what it removes leaves its profile — for good once no other holds it.
  let byProfile = null;
  if (profiles) {
    for (const spec of scratchesAtStart) scratchFolder.add(spec);
    byProfile = profileMethods({
      error,
      now,
      limits: welcome.limits,
      // Never set up by `devtab init`, yet another profile may have a folder added with `devtab add`.
      projects: mode === 'empty' || (mode === 'fresh' && !profiles.others) ? new Map() : projects,
      summaryOf: p => summaryOf(p),
      scratches: scratchFolder.scratches,
      send: (conn, frame) => out(conn, frame),
      start: profiles === true ? {} : profiles,
    });
    Object.assign(methods, byProfile.methods);
    const { sees, adopt, leave } = byProfile;
    const wrap = (name, make) => {
      methods[name] = make(methods[name]);
    };
    wrap('projects.list', list => (params, ctx) => list(params, ctx).filter(p => sees(ctx.conn, 'projects', p.id)));
    wrap('project.requestAdd', add => async (params, ctx) => {
      const added = await add(params, ctx);
      adopt(ctx.conn, 'projects', added.id);
      return added;
    });
    wrap('project.remove', remove => (params, ctx) => {
      if (!projects.has(params.project) || leave(ctx.conn, 'projects', params.project)) return remove(params, ctx);
      changed = true;
      tell('projects.changed', null, {});
      return {};
    });
    wrap('scratch.list', list => (params, ctx) => list(params).filter(s => sees(ctx.conn, 'scratches', s.id)));
    for (const name of ['scratch.read', 'scratch.write', 'scratch.rename', 'scratch.delete'])
      wrap(name, run => (params, ctx) => {
        if (
          params?.id !== undefined &&
          scratchFolder.scratches.has(params.id) &&
          !sees(ctx.conn, 'scratches', params.id)
        )
          throw error('not-found', 'no such scratch');
        if (name === 'scratch.delete' && scratchFolder.scratches.has(params?.id)) {
          if (leave(ctx.conn, 'scratches', params.id)) return run(params);
          // Another profile holds it: it leaves this one's list only, and its pages hear it as gone.
          queueMicrotask(() =>
            tell('scratch.changed', null, { id: params.id, deleted: true, version: null, name: null, language: null }),
          );
          return {};
        }
        const answer = run(params);
        if (name === 'scratch.write' && params?.id === undefined) adopt(ctx.conn, 'scratches', answer.id);
        return answer;
      });
  }

  // The window for choosing a folder (./folderWindow.mjs), where the companion has one.
  if (folderWindow) {
    chooser = folderWindowOf({
      error,
      now,
      start: folderWindow,
      add: (ctx, name) => {
        // One this profile has already: nothing changes, so `projects.changed` is not told.
        const had = [...projects.values()].map(summaryOf).find(p => p.name === name);
        if (had && (byProfile?.sees(ctx.conn, 'projects', had.id) ?? true))
          return { id: had.id, class: had.class, via: had.via };
        const added = addedFolder(`/elsewhere/${name}`, name, false);
        byProfile?.adopt(ctx.conn, 'projects', added.id);
        return added;
      },
      send: (conn, frame) => out(conn, frame),
      tellAll: (name, data) => tell(name, null, data),
    });
    Object.assign(methods, chooser.methods);
  }

  // The marks of the history (./markMethods.mjs): answered only where `marks` announces them.
  const marking = markMethods({
    projectOf,
    error,
    isMine,
    paused: () => paused,
    now,
    limits: welcome.limits,
    tell,
    touched: () => {
      changed = true;
    },
  });
  Object.assign(methods, marking.methods);
  if (!profiles) for (const spec of scratchesAtStart) scratchFolder.add(spec);

  const out = (send, frame) => {
    for (const piece of chunked(frame, maxFrameBytes)) send(piece);
  };

  // The terminal (./terminalMethods.mjs): answered only where `terminal` names its position. `terminal.changed` goes
  // to every connection that was welcomed — never the same state twice in a row to one of them.
  const welcomed = new Map();
  // `again`: a session's views went to none or from none, or the time limit changed — told even with the same state.
  const terminalChanged = again => {
    if (!terminal) return;
    const data = terminalModel.told();
    const said = JSON.stringify(data);
    for (const [send, last] of welcomed) {
      if (last === said && again !== true) continue;
      welcomed.set(send, said);
      out(send, { type: 'event', name: 'terminal.changed', project: null, data });
    }
  };
  const terminalModel = terminalMethods({
    error,
    now,
    position: terminal || 'off',
    peerKnown: terminalPeerKnown,
    limits: welcome.limits,
    shell: terminalShell,
    projectOf,
    checkPath,
    isFolder: (id, path) => [...projectOf(id).files.keys()].some(f => f.startsWith(`${path}/`)),
    changed: terminalChanged,
    note,
    kept: terminalKept,
    paths: terminalPaths,
    systemOpen: terminalSystemOpen,
    systemBrowser: terminalSystemBrowser,
    offerFile: spec => opened.offer(spec),
    images: terminalImages,
    ...(terminalReadFile && { readFile: terminalReadFile }),
    ...(terminalLost && 'afterMs' in terminalLost && { lostAfterMs: terminalLost.afterMs }),
    notify: terminalNotify,
    // Step 25: a click on a notification — `terminal.reveal` to the connections (the fake host has one).
    revealed: data => {
      for (const send of welcomed.keys()) out(send, { type: 'event', name: 'terminal.reveal', project: null, data });
    },
  });
  Object.assign(methods, terminalModel.methods);

  // The update (./updateMethods.mjs): `update.changed` and `companion.restarting` go to every connection that was
  // welcomed, as the companion tells every page.
  const updateModel = updateMethods({
    error,
    now,
    running: String(welcome.companion ?? '0.1.1'),
    start: update || {},
    changed: data => {
      for (const send of welcomed.keys()) out(send, { type: 'event', name: 'update.changed', project: null, data });
    },
    restarting: to => {
      for (const send of welcomed.keys())
        out(send, { type: 'event', name: 'companion.restarting', project: null, data: { reason: 'update', to } });
    },
  });
  if (update) Object.assign(methods, updateModel.methods);

  return {
    /** The update's state (./updateMethods.mjs), to change in a test. */
    update: updateModel,
    welcome,
    projects,
    subscribed,
    installs,
    languagesSaid,
    profilesSaid,
    /** The browser profiles (./profileMethods.mjs); null in a companion before them. */
    byProfile,
    /** The window for choosing a folder (./folderWindow.mjs); null in a companion without one. */
    folderWindow: chooser,
    logs,
    /** What the answers of `log.write` name from now on. */
    setLogLevel(level) {
      logLevel = level;
    },
    /** Answers one frame of the extension; frames go out through `send`. */
    async handle(frame, send) {
      lastSend = send;
      if (frame?.type === 'hello') {
        installs.push(
          typeof frame.install === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(frame.install) ? frame.install : null,
        );
        languagesSaid.push(frame.languages === undefined ? null : copy(frame.languages));
        profilesSaid.push(frame.profile === undefined ? null : copy(frame.profile));
        // One before the profiles says no more than that the frame is not a message.
        if (!profiles && frame.profile !== undefined)
          return send({
            type: 'error',
            id: null,
            error: { code: 'invalid-params', message: 'the frame is not a valid message' },
          });
        // A companion before the field reads `hello` strictly: an unknown field is `invalid-params`, and it hangs up.
        if (helloLanguages === 'refuse' && frame.languages !== undefined)
          return send({
            type: 'error',
            id: null,
            error: { code: 'invalid-params', message: 'unknown field `languages` in hello' },
          });
        if (mode === 'not-running')
          return send({
            type: 'error',
            id: null,
            error: { code: 'not-running', message: 'the companion is not running; run `devtab doctor`' },
          });
        if (mode === 'version' || !Array.isArray(frame.api) || !frame.api.includes(1))
          return send({
            type: 'error',
            id: null,
            error: { code: 'unsupported-version', message: 'no API version in common', data: { supported: [2] } },
          });
        welcomed.set(send, null);
        const profile = byProfile?.hello(send, frame);
        return send({ ...copy(welcome), ...(profile && { profile }) });
      }
      if (frame?.type === 'cancel') {
        running.get(frame.id)?.cancel();
        return;
      }
      if (frame?.type !== 'call') return;
      const { id, method, params = {} } = frame;
      const handler = methods[method];
      if (!handler || (!offers(method) && !replay))
        return send({
          type: 'error',
          id,
          error: { code: 'unknown-method', data: { method }, message: 'this companion does not offer that method' },
        });
      try {
        if (!replay) byProfile?.gate(send, method);
      } catch (e) {
        return out(send, {
          type: 'error',
          id,
          error: { code: e.code, message: e.message, ...(e.data && { data: e.data }) },
        });
      }
      // A feed asked with its marks answers as the vectors' feed without them, with the marks this companion keeps —
      // never the vectors' (outside `replay`); one before the marks refuses the field (its handler says so).
      const withMarks = !replay && params.marks !== undefined;
      // The same for a feed asked to fold the groups of copies: the vectors' feed, its groups folded as this companion
      // keeps them; one before the field refuses it.
      const withGroups = !replay && params.groups !== undefined;
      const without = keys => Object.fromEntries(Object.entries(params).filter(([k]) => !keys.includes(k)));
      // A feed asked with `renames: true`: the vectors' own answer with the flag, where they have one; else theirs
      // without it, where it names no rename (with `renames: []`, as the flag answers). One before the field refuses it.
      const withRenames = !replay && params.renames !== undefined;
      const flagged =
        withRenames && params.renames === true
          ? replies.get(`${method} ${canonical(without(['marks', ...(withGroups ? ['groups'] : [])]))}`)
          : undefined;
      const unflagged = withRenames && params.renames === true && !flagged;
      const asked = without([
        ...(withMarks ? ['marks'] : []),
        ...(withRenames ? ['renames'] : []),
        ...(withGroups ? ['groups'] : []),
      ]);
      const queue = flagged ?? replies.get(`${method} ${canonical(asked)}`);
      if (method === 'events.subscribe' && projects.has(params.project)) subscribed.add(params.project);
      // A vector answers only for the repository as the vectors saw it: not once a file was added, and never a method
      // whose answer depends on what happened before — unless the vectors' own sequence is played (`replay`).
      const known = replay ? (queue?.length > 1 ? queue.shift() : queue?.[0]) : queue?.[0];
      if (
        known &&
        (!withMarks || marks) &&
        (!withRenames || renames) &&
        (!withGroups || groups) &&
        !(unflagged && known.response.result?.renamedFrom) &&
        (replay ||
          (mode === 'normal' &&
            !changed &&
            !STATEFUL.has(method) &&
            !isGraphMethod(method) &&
            !(
              method === 'projects.list' &&
              (projects.size > 1 || !(byProfile?.sees(send, 'projects', PROJECT) ?? true))
            )))
      ) {
        for (const part of known.stream ?? []) send({ ...copy(part), id });
        const response = copy(known.response);
        if (unflagged && method === 'history.file' && response.result) response.result.renames = [];
        if (withMarks && params.marks === true && response.result) {
          const p = projects.get(params.project);
          const file = p?.files.get(params.path);
          if (p && method === 'history.file')
            response.result.marks = marking.file(p, response.result.points ?? [], textFile(file) || !!file?.binary);
          if (p && method === 'history.project')
            response.result.marks = marking.window(p, {
              cursor: params.cursor,
              next: response.result.next,
              since: params.since,
            });
        }
        if (withGroups && params.groups === true && method === 'history.project' && response.result) {
          const folded = foldedKeys(response.result.points ?? []);
          const timeOfCursor = c => (c ? Number(c.slice(0, c.indexOf(':'))) : null);
          response.result.groups = windowGroups(response.result.points ?? [], folded, {
            hi: timeOfCursor(params.cursor),
            lo: timeOfCursor(response.result.next) ?? 0,
            since: params.since,
          });
          response.result.points = (response.result.points ?? []).filter(pt => !inFolded(folded, pt));
        }
        return out(send, { ...response, ...(response.result && { result: asSent(method, response.result) }), id });
      }
      // A failure scripted for this method (git.commit and git.push stream their own before they fail).
      const scripted = method === 'git.commit' || method === 'git.push' ? null : failing(method);
      if (scripted?.hang) {
        // Never answered, as a call in flight when the companion stops: `apply` does what it asks first (a save that
        // reached the disk), the answer never leaves.
        if (scripted.apply && handler)
          await Promise.resolve(
            handler(params, {
              id,
              send: () => undefined,
              cancelled: () => false,
              onCancel: () => undefined,
              after: () => undefined,
            }),
          ).catch(() => undefined);
        return new Promise(() => undefined);
      }
      // An answer scripted for this method, as it is (`answerNext`).
      if (scripted && 'result' in scripted) return out(send, { type: 'result', id, result: copy(scripted.result) });
      if (scripted)
        return out(send, {
          type: 'error',
          id,
          error: {
            code: scripted.code,
            message: scripted.message ?? 'refused',
            ...(scripted.data && { data: scripted.data }),
          },
        });
      let stop = false;
      // `onCancel`: what a stream does when it is cancelled; `after`: what follows the answer (an event).
      const cancels = [];
      const afters = [];
      running.set(id, {
        cancel: () => {
          stop = true;
          for (const run of cancels.splice(0)) run();
        },
      });
      try {
        const result = await handler(params, {
          id,
          send: f => out(send, f),
          cancelled: () => stop,
          onCancel: run => cancels.push(run),
          after: run => afters.push(run),
          // The connection the call came on: one `send` per connection (`terminal.lease` names its attachments).
          conn: send,
        });
        out(send, { type: 'result', id, result: asSent(method, result) });
        for (const run of afters) run();
      } catch (e) {
        if (!e.code) throw e;
        out(send, { type: 'error', id, error: { code: e.code, message: e.message, ...(e.data && { data: e.data }) } });
      } finally {
        running.delete(id);
      }
    },
    /** An event, sent if the extension subscribed to its project (or about the companion: `project` null). */
    emit(name, project, data, send) {
      if (project !== null && !subscribed.has(project)) return false;
      out(send, { type: 'event', name, project, data });
      return true;
    },
    /** The server's index of declarations from now on (D64): `[{ name, kind, container?, path, range }]`. */
    setSymbols(list) {
      symbolList = copy(list);
    },
    /** The server starts (true) or ends (false) building its index: `symbols.changed` to the subscribed pages. */
    setIndexing(on, id = PROJECT) {
      indexing = on;
      const p = projects.get(id);
      const files = p ? [...p.files.values()].filter(f => f.text !== undefined && !f.secret).length : 0;
      tell('symbols.changed', id, { indexing, files, symbols: indexing ? 0 : symbolList.length });
    },
    /** A file appears on disk (for the e2e's `files.changed`). */
    addFile(id, path, text) {
      changed = true;
      projects.get(id)?.files.set(path, { text });
    },
    /** Someone else's edit of a file on disk (null: deleted): a save from the older text then meets `conflict`. */
    changeOnDisk(id, path, text) {
      changed = true;
      const p = projects.get(id);
      if (!p) return;
      if (text === null) p.files.delete(path);
      else p.files.set(path, { ...(p.files.get(path) ?? {}), text });
      tell('files.changed', id, { more: false, paths: [path] });
    },
    /**
     * The companion was not running from `from` to `to` and found `paths` files changed meanwhile — or, with `cause`
     * (`lost-events`), it ran and the system did not report some changes, and it checked the project then: a stretch in
     * the project's history (`history.file.gaps`, `project.state.historyGaps`) and the event `history.gap`. Without a
     * cause, as every companion before the field.
     */
    gap(id, from, to, paths = 0, cause) {
      const p = projects.get(id);
      if (!p) return;
      changed = true;
      p.gaps.push({ from, to, ...(cause && { cause }) });
      if (p.state) p.state = { ...p.state, historyGaps: p.gaps.map(g => ({ ...g })) };
      tell('history.gap', id, { ...(cause && { cause }), from, paths, to });
    },
    /**
     * A mark put from the terminal (`devtab history label`: any class, any pause) — or, with `kind: 'system'`, the
     * companion's own after a git operation; the subscribed pages hear `history.changed`. The mark back.
     */
    mark: (id = PROJECT, spec = {}) => marking.put(id, spec),
    /**
     * A method asked as another page of the companion would ask it — a write this page offers nowhere, such as a
     * folder's deletion; what follows its answer (an event) runs at once. Its result back, or its refusal thrown.
     */
    call: async (method, params) =>
      methods[method](params, {
        id: null,
        send: () => undefined,
        cancelled: () => false,
        onCancel: () => undefined,
        after: run => run(),
      }),
    /** The next call of `method` fails with `code` and `data`, after the streamed parts `stream` (texts). */
    failNext(method, code, data, options = {}) {
      failures.push({ method, code, data, ...options });
    },
    /** The next call of `method` is answered with `result` as it is, whatever the companion would do. */
    answerNext(method, result) {
      failures.push({ method, result });
    },
    /** What the companion's window answers from now on. */
    setConfirm(answer) {
      confirm = answer;
    },
    /**
     * The person ran `devtab add --write` (or `devtab add`, `write` false) in the project's folder: its class is set in
     * the terminal, told as the companion tells any change of class (`project.changed`, then `projects.changed`).
     */
    addInTerminal(id = PROJECT, write = true) {
      const p = projects.get(id);
      if (!p) return;
      p.cls = write ? 'mine' : 'view';
      p.via = 'terminal';
      changed = true;
      tell('project.changed', id, { class: p.cls, via: 'terminal' });
      tell('projects.changed', null, {});
    },
    /** The person ran `devtab push-allow` in the project's folder: its pushes go without asking. */
    allowPush(id = PROJECT) {
      const p = projects.get(id);
      if (p) p.allowed = true;
    },
    /**
     * Someone else pushed to the remote's branch: commits (`{ message, author, files }`, oldest first) a fetch brings.
     * The branch must be on the remote (a push of the page published it).
     */
    pushElsewhere(id = PROJECT, list = []) {
      const p = projects.get(id);
      if (!p) return;
      for (const c of list)
        p.incoming.push({
          sha: sha(),
          message: c.message,
          author: c.author ?? 'Someone Else',
          timeMs: c.timeMs ?? now(),
          files: { ...(c.files ?? {}) },
        });
    },
    /** git's name and e-mail (null: none, `identity-missing`). */
    setIdentity(next) {
      identity = next;
    },
    /** A file opened from the system (step O2), and its one-time token: `{ token, file }`. */
    offerFile: spec => opened.offer(spec),
    /** A scratch the companion opened (D63: New Scratch, `devtab scratch new`): its token, claimed as `kind: "scratch"`. */
    offerScratch: id =>
      opened.offer({
        scratch: scratchFolder.summaryOf(id) ?? {
          id,
          name: 'scratch',
          language: 'text',
          size: 0,
          created: now(),
          modified: now(),
          version: '0000000000000000',
        },
      }).token,
    changeOpenedOnDisk: (file, text) => opened.changeOnDisk(file, text),
    replaceOpened: file => opened.replace(file),
    /** A copy in an opened file's history (`content: false`: noted without its text); the point back. */
    openedPoint: (file, spec) => opened.point(file, spec),
    /** `open.requested` for a token — only to a connection that told `page.activity`, as the companion does. */
    requestOpen(token, send) {
      if (!opened.told()) return false;
      out(send, { type: 'event', name: 'open.requested', project: null, data: { token } });
      return true;
    },
    expireTokens: () => opened.expire(),
    opened,
    /** A scratch in the folder as the companion's shortcut would make it (D58); its id. */
    addScratch: spec => scratchFolder.add(spec),
    changeScratchOnDisk: (id, text) => scratchFolder.changeOnDisk(id, text),
    scratchFiles: scratchFolder.scratches,
    /** The person moves the terminal's position (`devtab terminal`, the menu bar): `terminal.changed` and what it ends. */
    terminalPosition: position => terminalModel.setPosition(position),
    /** The companion started again: its sessions are gone; the caller closes the connection. */
    terminalRestart: () => terminalModel.restart(),
    /** A session of the person (`devtab run`) with this output so far; its id. */
    personSession: spec => terminalModel.personSession(spec),
    /** A session's program writes this. */
    terminalOutput: (session, text) => terminalModel.output(session, text),
    /** A session's program exits with this code. */
    terminalExit: (session, code) => terminalModel.exit(session, code),
    /** The terminal's clock moves on by `ms` (`terminalClock`): the companion looks at its sessions without a view. */
    terminalClock: ms => terminalModel.advance(ms),
    /** The person sets the time limit of sessions without a view (`devtab terminal lost-after <word>`). */
    terminalLostAfter: word => terminalModel.setLostAfter(word),
    /** Step 25: the person clicked the notification `notice` (the menu bar program): `terminal.reveal`. */
    terminalReveal: notice => terminalModel.reveal(notice),
    /** `terminal.changed` to every welcomed connection again, the same state (`terminalTell`): a barrier for the e2e. */
    terminalTell: () => terminalChanged(true),
    terminal: terminalModel,
  };
};
