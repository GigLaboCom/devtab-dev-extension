// The types of ./companion.mjs, for the extension's unit tests that run against it.
import type { ScriptedTerminal, TerminalImageSample, TerminalPosition } from './terminalMethods.mjs';

export type { ScriptedTerminal, TerminalPosition };
export declare const MAX_FRAME_BYTES: number;
export declare const MAX_TEXT_BYTES: number;
export declare const METHODS: string[];
export declare const WRITE_METHODS: string[];
export declare const HISTORY_METHODS: string[];
export declare const PUSH_METHODS: string[];
export declare const FETCH_METHODS: string[];
export declare const OPEN_FILE_METHODS: string[];
export declare const LOG_METHODS: string[];
export declare const SCRATCH_METHODS: string[];
export declare const GIT_HISTORY_METHODS: string[];
export declare const BRANCH_METHODS: string[];
export declare const MARK_METHODS: string[];
export declare const SYMBOL_METHODS: string[];
export declare const TERMINAL_METHODS: string[];
export declare const TRUSTED_ROOT: string;
export declare const HOSTILE_STRINGS: Record<'name' | 'branch' | 'file' | 'label' | 'line', string>;

export type Frame = Record<string, unknown>;

export declare const chunked: (frame: Frame, max?: number) => Frame[];

export type Confirm = 'unavailable' | 'not-shown' | 'yes' | 'no' | 'busy' | 'requests-off' | 'rate-limited';

/** The scripted update's state (./updateMethods.mjs). */
export interface ScriptedUpdate {
  state: Record<string, unknown>;
  status(): Record<string, unknown>;
}

export interface ScriptedCompanion {
  welcome: Frame;
  /** The update's state, to change in a test. */
  update: ScriptedUpdate;
  subscribed: Set<string>;
  /** What each `hello` said in `install`, oldest first; null: none, or not in the contract's shape. */
  installs: (string | null)[];
  /** What each `hello` said in `languages` (D62), oldest first; null: none sent. */
  languagesSaid: (unknown[] | null)[];
  /** What each `hello` said in `profile`, oldest first; null: none sent. */
  profilesSaid: ({ name?: string; namedMs?: number } | null)[];
  /** The browser profiles; null in a companion before them. */
  byProfile: ScriptedProfiles | null;
  /** The window for choosing a folder; null in a companion without one. */
  folderWindow: ScriptedFolderWindow | null;
  /** What `log.write` wrote (`log` set), one entry a batch that wrote any, in order: the records as written. */
  logs: { visit: string; records: Record<string, unknown>[] }[];
  setLogLevel(level: 'debug' | 'info' | 'warn' | 'error' | 'off'): void;
  handle(frame: unknown, send: (frame: Frame) => void): Promise<void>;
  emit(name: string, project: string | null, data: unknown, send: (frame: Frame) => void): boolean;
  addFile(project: string, path: string, text: string): void;
  changeOnDisk(project: string, path: string, text: string | null): void;
  failNext(
    method: string,
    code: string,
    data?: Record<string, unknown>,
    options?: { stream?: string[]; pauseMs?: number; hang?: boolean; apply?: boolean; message?: string },
  ): void;
  /** The next call of `method` is answered with `result` as it is. */
  answerNext(method: string, result: unknown): void;
  setConfirm(answer: Confirm): void;
  /** The person ran `devtab add --write` (`write` false: `devtab add`) in the project's folder. */
  addInTerminal(project?: string, write?: boolean): void;
  /** The person ran `devtab push-allow` in the project's folder. */
  allowPush(project?: string): void;
  /** Someone else pushed to the remote's branch: commits a fetch brings (oldest first), each file's text or null. */
  pushElsewhere(
    project?: string,
    commits?: { message: string; author?: string; timeMs?: number; files?: Record<string, string | null> }[],
  ): void;
  setIdentity(identity: { name: string; email: string } | null): void;
  /** A stretch of the history; `cause` only for one noted while the companion ran (`lost-events`). */
  gap(project: string, from: number, to: number, paths?: number, cause?: 'lost-events'): void;
  /** A method asked as another page would ask it (a write this page offers nowhere); its result, or its refusal. */
  call(method: string, params: Record<string, unknown>): Promise<unknown>;
  /**
   * A mark put from the terminal (`devtab history label`: any class, any pause), or with `kind: 'system'` the
   * companion's own; the subscribed pages hear `history.changed`. The mark back.
   */
  mark(
    project?: string,
    spec?: {
      name?: string;
      timeMs?: number;
      kind?: 'user' | 'system';
      operation?: string;
      sha?: string;
      branch?: string;
      from?: string;
      remote?: string;
      commits?: number;
    },
  ): { id: string; timeMs: number; kind: 'user' | 'system'; name: string };
  /** Step O2 (`openFiles: true`): a file opened as «Open With» would, and its one-time token. */
  offerFile(spec: OfferedFile): { token: string; file: string | null };
  /** A scratch the companion opened (D63: New Scratch, `devtab scratch new`): its token, claimed as `kind: "scratch"`. */
  offerScratch(id: string): string;
  changeOpenedOnDisk(file: string, text: string): void;
  replaceOpened(file: string): void;
  /** A copy in an opened file's history, as the companion kept it (`content: false`: noted without its text). */
  openedPoint(
    file: string,
    spec?: { label?: string; text?: string; content?: boolean; timeMs?: number },
  ): string | null;
  requestOpen(token: string, send: (frame: Frame) => void): boolean;
  expireTokens(): void;
  /** D64: the server's index of declarations from now on. */
  setSymbols(list: SymbolDeclaration[]): void;
  /** D64: the server starts (true) or ends (false) building its index; `symbols.changed` to the subscribed pages. */
  setIndexing(on: boolean, project?: string): void;
  /** D58 (`scratches: true`): a scratch in the companion's folder, as its shortcut makes one. */
  addScratch(spec?: { id?: string; name?: string; language?: string; text?: string }): string;
  /** Another program's edit of a scratch's file: a write from the older version meets `conflict`. */
  changeScratchOnDisk(id: string, text: string): void;
  scratchFiles: Map<
    string,
    { id: string; name: string; language: string; text: string; created: number; modified: number; version: string }
  >;
  opened: {
    activity: { visible: boolean; focusedAt: number | null }[];
    /** The openings the browser was brought forward for, and whether one claimed may still be. */
    forward: { claimed: boolean; times: number };
    files: Map<string, { text: string; saves: number }>;
  };
  /** The person moves the terminal's position (`devtab terminal`): `terminal.changed` and what the move ends. */
  terminalPosition(position: TerminalPosition): { changed: boolean; ended: number };
  /** The companion started again: every terminal session is gone (the caller closes the connection). */
  terminalRestart(): void;
  /** A session of the person (`devtab run`) with this output so far; its id. Refused in `off`. */
  personSession(spec?: { title?: string; text?: string; columns?: number; rows?: number }): string;
  /** A terminal session's program writes this. */
  terminalOutput(session: string, text: string): void;
  /** A terminal session's program exits with this code. */
  terminalExit(session: string, code?: number): void;
  /** The terminal's clock moves on by `ms`: the companion looks at its sessions without a view. */
  terminalClock(ms: number): void;
  /** The person sets the time limit of sessions without a view (`devtab terminal lost-after <word>`). */
  terminalLostAfter(word: string): void;
  terminal: ScriptedTerminal;
}

/** One browser profile of the scripted companion (./profileMethods.mjs). */
export interface ScriptedProfile {
  id: string;
  name: string;
  named: boolean;
  namedMs: number;
  seenMs: number;
  /** The browsers its pages said they run in (`profile.setBrowser`). */
  browsers: Set<string>;
  projects: Set<string>;
  scratches: Set<string>;
}

export interface ScriptedProfiles {
  profiles: Map<string, ScriptedProfile>;
  /** The person ran `devtab profile rename`. */
  rename(id: string, name: string, namedMs?: number): void;
}

/** «Choose a folder…» of the scripted companion (./folderWindow.mjs): what the person does with its window. */
export interface ScriptedFolderWindow {
  state(): { available: boolean };
  isOpen(): boolean;
  /** The menu bar that shows it started or closed. */
  setAvailable(available: boolean): void;
  /** Ends the open window: with a folder by its name, or with the event's data (without the request). False: none open. */
  choose(end: { folder: string } | { outcome: string; [field: string]: unknown }): boolean;
}

/** A declaration of the scripted server's index (D64), as `symbols.find` answers it. */
export interface SymbolDeclaration {
  name: string;
  kind: string;
  container?: string;
  path: string;
  range: { start: { line: number; col: number }; end: { line: number; col: number } };
}

export interface OfferedFile {
  token?: string;
  file?: string;
  name?: string;
  displayPath?: string;
  text?: string;
  mode?: 'edit' | 'read';
  executes?: boolean;
  /** Why it is read only (mode `read`; given alone, it makes the mode `read`). */
  reason?: 'secret' | 'executes' | 'remote' | 'not-utf8' | 'read-only-file' | 'requested' | 'replaced' | null;
  via?: 'open-with' | 'terminal' | 'link';
  line?: number;
  column?: number;
  /** A file of an added project instead. */
  project?: string;
  path?: string;
  class?: 'view' | 'mine';
  lifeMs?: number;
  /** Listed as if claimed before: no token waits (the answer's token is then empty). */
  claimed?: boolean;
}

export declare const createCompanion: (options?: {
  vectors?: Record<string, unknown>;
  mode?: 'normal' | 'empty' | 'fresh' | 'version' | 'not-running';
  hostile?: boolean;
  big?: boolean;
  wait?: (ms: number) => Promise<void>;
  maxFrameBytes?: number;
  methods?: 'all' | 'stage3' | 'stage6' | 'stage7';
  replay?: boolean;
  confirm?: Confirm;
  identity?: { name: string; email: string } | null;
  now?: () => number;
  /** False: a companion older than the points' `content` and the full `welcome.limits`. */
  contentFlag?: boolean;
  /** Announced limits that replace the vectors' (`maxHistoryPage`, say). */
  limits?: Record<string, number>;
  /** A companion of step O2: it also offers `openFile.*` and `page.activity`. */
  openFiles?: boolean;
  /** It brings the browser forward (`page.bringForward`), as on Windows. */
  bringsForward?: boolean;
  /** On disk as the companion starts: what an earlier process wrote before it stopped. */
  disk?: { project: string; path: string; text: string }[];
  /** Files opened from the system in the companion's list as it starts (it keeps the list across its restarts). */
  opened?: OfferedFile[];
  /** A companion that accepts records from the browser up to this level: it offers `log.write`. */
  log?: false | 'debug' | 'info' | 'warn' | 'error';
  /** Its rate for records from the browser, for the whole companion: records a minute (600). */
  logRate?: number;
  /**
   * A companion that keeps scratches on disk (D58): it offers `scratch.*` as the contract has them, within its welcome's
   * `maxScratches`, `maxScratchBytes` and `maxScratchNameChars` (200, 1 MiB, 100; `limits` replaces them).
   */
  scratches?: boolean;
  /** The scratches in its folder as it starts: what its shortcut made before the page opened. */
  scratchesAtStart?: { name?: string; language?: string; text?: string }[];
  /**
   * `refuse`: a companion before `hello.languages` (D62) — a `hello` with the field is answered `invalid-params`, and
   * its welcome announces none of the field's limits. `take` (the default): it takes the list.
   */
  helloLanguages?: 'take' | 'refuse';
  /**
   * Projects and scratches by browser profile: `others` — profiles of other browsers there are already, so that a new
   * page is asked which one it is (`projects`, `scratches`: ids; absent: all there are; `browsers`: which it is in);
   * `unavailable` — whose is whose cannot be read; `browsers: false` — a companion that does not keep which browser a
   * profile is in (0.3.0), without `profile.setBrowser`. `false`: a companion before them — a `hello` with `profile` is answered `invalid-params`. The
   * default: `methods: 'all'`.
   */
  profiles?:
    | boolean
    | {
        others?: {
          id?: string;
          name: string;
          named?: boolean;
          projects?: string[];
          scratches?: string[];
          browsers?: string[];
          seenMs?: number;
        }[];
        unavailable?: boolean;
        browsers?: false;
      };
  /**
   * The companion can show a window for choosing a folder (`project.chooseFolder`); `{ available: false }` — it has the
   * method and no menu bar to show the window yet: the default with `methods: 'all'`. Else a companion before it.
   * `closes`, `withinMs`: so many windows closed without a choice within that time, and no other is shown for a while.
   */
  folderWindow?: boolean | { available?: boolean; closes?: number; withinMs?: number };
  /**
   * `false`: a companion before the event `scratch.changed` (D63) — its welcome names no events. Otherwise (the default)
   * its welcome names the events of the contract's vector, and each change of a scratch is sent as `scratch.changed`.
   */
  scratchEvents?: boolean;
  /**
   * `false`: a companion before the commit flow's steps 2–3 (D65) — no `git.fetch`, no `git.pull`, none of the fields
   * `project.state.lastFetchMs`, `git.status.head`, `StatusFile.secret`, `git.outgoing.commits[].mine`. The default: a
   * companion of `methods: 'all'` has them, an older stage does not.
   */
  fetches?: boolean;
  /** `false`: a companion before navigation by name (D64) — it lists no `symbols.*`. */
  symbols?: boolean;
  /** The server's index of declarations as it starts; the default: the contract's vectors' (`symbols.find.json`). */
  symbolIndex?: SymbolDeclaration[] | null;
  /** The server is still building its index as it starts: `symbols.find` finds nothing and says so. */
  indexing?: boolean;
  /** `false`: a companion before the git history (D71) — it lists no `git.refs`, `git.log`, … The default: `methods: 'all'`. */
  gitHistory?: boolean;
  /** The history has a merge of two parents under its newest commit, with other files against each parent. */
  merge?: boolean;
  /**
   * The commit graph (`git.graph.*`): false, a companion before it; G-REAL (true), an empty repository, none, a chain
   * of 200 000 commits, or commits by name (newest first).
   */
  graph?:
    | boolean
    | 'empty'
    | 'not-repository'
    | 'big'
    | { name: string; parents: readonly string[]; refs?: { name: string; kind: string; current: boolean }[] }[];
  /** A file's blame given to G-REAL's commits. */
  graphBlame?: boolean;
  /** Branches (D73): a companion with `git.checkout`, `git.createBranch`, `git.renameBranch`, `git.deleteBranch`. */
  branches?: boolean;
  /**
   * The marks of a project's history (labels): `history.putMark`, `history.renameMark`, `history.deleteMark`, the
   * limits `maxMarks` and `maxMarkNameChars`, and `marks` in the feeds. False: a companion before them, whose feeds
   * refuse `marks` as an unknown field. The default: `methods: 'all'`.
   */
  marks?: boolean;
  /**
   * A file's history across the page's renames: the links `file.rename` keeps, the limit `maxRenameHops`, `renames` in
   * the feeds and `renamedFrom` in every `history.file`. False: a companion before it, whose feeds refuse `renames` as an
   * unknown field. The default: `methods: 'all'`.
   */
  renames?: boolean;
  /**
   * The groups of the companion's copies: `history.group`, and `groups` in the project's feed. False: a companion before
   * them, whose feed refuses `groups` as an unknown field. The default: `methods: 'all'`.
   */
  groups?: boolean;
  /**
   * A companion with a Trash: `file.delete` offered (`deletePolicy: 'trash'`), a copy «Before delete» of each file it
   * deletes — a folder's as one group. Default false: no Trash, as on macOS and Linux today.
   */
  trash?: boolean;
  /** A switch takes `mode: smart | force` (D78); false: a companion before it. Default true. */
  checkoutModes?: boolean;
  /** The terminal's position as it starts; false: a companion before the terminal. Default: 'allow' with `methods: 'all'`. */
  terminal?: TerminalPosition | false;
  /** Terminal limits that replace the contract's (`terminalCreditBytes`, say). */
  terminalLimits?: Record<string, number>;
  /** False: the companion cannot tell that the caller is not sandboxed. */
  terminalPeerKnown?: boolean;
  /** Step 21: the paths of the output that are there (./terminalMethods.mjs, `paths`). */
  terminalPaths?: Record<
    string,
    { kind: 'file' | 'folder'; place?: { project: string; path: string } | null; image?: boolean }
  >;
  /** False: no program of the system opens a file (`open-unavailable`). */
  terminalSystemOpen?: boolean;
  /** False: no browser of the system to hand an address to (`browser-unavailable`). */
  terminalSystemBrowser?: boolean;
  /** Step 22: the images among the paths (./terminalMethods.mjs, `images`) and how a sample's file is read. */
  terminalImages?: Record<string, TerminalImageSample>;
  terminalReadFile?: (file: string) => Uint8Array;
  /** Sessions without a view (step 23): the time limit at the start (null: never; 24 hours by default). */
  terminalLost?: { afterMs: number | null } | null;
  /**
   * The companion's update at the start (`mode`, `state`, `version`, `waitsFor`, `never`, `unavailable`, `takenBack`;
   * `offers`: the version a check finds); false: a companion before it. Default: nothing newer, with `methods: 'all'`.
   */
  update?: Record<string, unknown> | false;
  /** What the fake host writes to its log: acknowledgements, inputs by their length, changes of the position. */
  note?: (record: Record<string, unknown>) => void;
}) => ScriptedCompanion;
