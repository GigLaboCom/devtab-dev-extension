/**
 * The companion's API as the Projects section sees it: identifiers, the methods with their requests and answers, the
 * streams, the events and the error codes (the companion's specification, §4.5–§4.7 and §4.11).
 *
 * The methods, events and error codes come from the companion's contract — the copy in ./api/ and the types made from
 * its schemas (./api/types.gen.ts, scripts/contract-sync.mjs); the companion's contract is the source of truth for
 * them, and the demo answers in the same shapes.
 *
 * Paths are relative POSIX paths inside the project (`""` is the root); no answer carries an absolute path or the
 * home directory — a project's root is its `displayPath` (`~/…`).
 */
import type * as Contract from './api/types.gen';
import type { LineHunk } from '@extension/review-wasm';

export type { LineHunk };
export type { ContractEvents, ContractMethods, ErrorCode } from './api/types.gen';

/** `p_` and ten base32 characters, given by the companion when the project is added; stable. */
export type ProjectId = string;

/** «view» — read only; «mine» — files and git may be written from the page (§3.2). */
export type ProjectClass = Contract.ProjectClass;

/** How the project got its class: a command in the terminal, the companion's window, or a trusted folder. */
export type Via = Contract.Via;

/**
 * An opaque point of the local history: passed back as it came (`history.content`, `diff.sides`, `history.restore`),
 * never taken apart.
 */
export type HistoryPoint = string;

// ---- from the contract ------------------------------------------------------------------------------------------

export type CompanionState = Contract.CompanionState;
export type ProjectSummary = Contract.ProjectSummary;
export type ProjectState = Contract.ProjectStateResult;
export type TreeEntry = Contract.TreeEntry;
export type TreeListing = Contract.TreeList;
export type FileText = Contract.FileText;
export type FoundFile = Contract.FoundFile;
export type CompletionNames = Contract.CompletionNames;
export type CompletionPaths = Contract.CompletionPaths;
export type PathItem = Contract.PathItem;
export type SymbolKind = Contract.SymbolKind;
export type SymbolsFound = Contract.SymbolsFound;
export type SymbolItem = Contract.SymbolItem;
export type SymbolsOutline = Contract.SymbolsOutline;
export type OutlineItem = Contract.OutlineItem;
export type SymbolsStatus = Contract.SymbolsStatus;
/** A place in a text: 0-based line, UTF-16 column. */
export type TextPos = Contract.TextPos;
export type SearchParams = Contract.SearchParams;
/** One file's matches, streamed. `ranges` are UTF-16 columns of the line. */
export type SearchHit = Contract.SearchFile;
export type SearchDone = Contract.SearchDone;
export type ChangeGroup = Contract.StatusGroup;
export type Change = Contract.Change;
export type StatusFile = Contract.StatusFile;
export type GitStatus = Contract.GitStatus;
/** HEAD, as `git.status.head` names it: what a window asks about before the last commit is undone. */
export type Head = Contract.HeadCommit;
export type GitIdentity = Contract.GitIdentity;
export type DiffBase = Contract.DiffBase;
export type DiffSides = Contract.DiffSides;
/** A changed range of `diff.sides`: 0-based lines, `old*` on the old side. */
export type Hunk = Contract.Hunk;
export type ChunkHunk = Contract.IndexedHunk;
export type FileHunks = Contract.GitHunks;
export type PointSource = Contract.PointSource;
/** A point as the page takes it: `content` is absent from a companion older than the field. */
type MaybeContent<T extends { content: boolean }> = Omit<T, 'content'> & { content?: boolean };
export type FilePoint = MaybeContent<Contract.HistoryPoint>;
export type ProjectPoint = MaybeContent<Contract.ProjectPoint>;
/** A stretch of time in which the companion did not watch the project (`history.file.gaps`, `historyGaps`). */
export type HistoryGap = Contract.Gap;
export type Restored = Contract.Restored;
/**
 * A named moment of a project's history — a label to the person (`history.putMark`, `devtab history label`), or the
 * companion's own git operation (`kind: "system"`); it holds no file. In a file's feed it comes with the file's state at
 * its time (`FileMark.at`: a point of the feed, as it is now, absent, or not known).
 */
export type Mark = Contract.Mark;
export type FileMark = Contract.FileMark;
export type MarkState = Contract.MarkState;
/**
 * Where a file's history crosses a rename or move the page made (`history.file` `renames`, `renamedFrom`): the points
 * at or after `timeMs` are of `to`, those at or before it of `from` (their `oldPath`); `folder` when it moved with its
 * folder. `RenamedAway`: the path's earlier points went with the file renamed to `to`.
 */
export type RenameJunction = Contract.RenameJunction;
export type RenamedAway = Contract.RenamedAway;
/**
 * The companion's copies taken by one action of the page (D77: deleting a folder, discarding changes, Smart or Force
 * Checkout), as one entry of the project's feed asked with `groups: true`; its key is the pair (`group`, `timeMs`).
 * `HistoryGroup`: one page of its points (`history.group`), by path.
 */
export type GroupSummary = Contract.GroupSummary;
export type HistoryGroup = Contract.HistoryGroup;
/** The companion's own git operation a mark of kind `system` stands for. */
export type MarkOperation = Contract.MarkOperation;

export type TrustedLocation = Contract.LocationSummary;
export type CommitSelection = Contract.Selected;
export type ExpectedFile = Contract.ExpectedFile;
export type CommitParams = Contract.CommitParams;
export type CommitResult = Contract.CommitResult;
/** A part of a commit's (or a push's) output, streamed while it runs: git's and the hooks' text as it came. */
export type OutputLine = Contract.CommitOutput;
export type SaveParams = Contract.SaveParams;
export type Saved = Contract.Saved;
/** Files opened from the system (D42): what the page may do with one, why it is read only, how it came, its copies. */
export type FileMode = Contract.FileMode;
export type ReadReason = Contract.ReadReason;
export type OpenedVia = Contract.OpenedVia;
export type OpenFileSummary = Contract.OpenFileSummary;
export type FileSaved = Contract.FileSaved;
export type FileRestored = Contract.FileRestored;
export type HistoryContent = Contract.HistoryContent;
/** What a push of the current branch would send and where (`git.outgoing`), and one of its commits. */
export type Outgoing = Contract.Outgoing;
export type OutgoingCommit = Contract.OutgoingCommit;
export type PushParams = Contract.PushParams;
export type PushResult = Contract.Pushed;
/** What a fetch brought (`git.fetch`) and what a pull moved over (`git.pull`, fast-forward only). */
export type Fetched = Contract.Fetched;
export type Pulled = Contract.Pulled;

/** The git history (D71): refs, the log, a commit, revisions compared, a file at a revision, blame, a block's history. */
export type GitRefs = Contract.GitRefs;
export type CommitInfo = Contract.CommitInfo;
export type CommitRef = Contract.CommitRef;
export type GitLog = Contract.GitLog;
export type LogParams = Contract.GitLogParams;
export type ChangedFile = Contract.GitFileChange;
export type FileChangeKind = Contract.GitChange;
export type CommitShown = Contract.GitShow;
export type GitChanges = Contract.GitChanges;
export type ChangesParams = Contract.GitChangesParams;
export type GitDiff = Contract.GitDiff;
export type GitDiffParams = Contract.GitDiffParams;
export type FileAt = Contract.GitFileAt;
export type GitBlame = Contract.GitBlame;
export type BlameCommit = Contract.BlameCommit;
export type BlockHistory = Contract.GitBlockHistory;
export type BlockRevision = Contract.BlockRevision;

/** The commit graph (`git.graph.*`): a snapshot of the whole history, read in windows of rows with lanes and edges. */
export type GraphOrder = Contract.GraphOrder;
export type GraphRefKind = Contract.GraphRefKind;
export type GraphRef = Contract.GraphRef;
export type GraphRefAt = Contract.GraphRefAt;
export type GraphEdge = Contract.GraphEdge;
export type GraphRow = Contract.GraphRow;
export type GraphOpenParams = Contract.GitGraphOpenParams;
export type GraphOpen = Contract.GitGraphOpen;
export type GraphRowsParams = Contract.GitGraphRowsParams;
export type GraphRows = Contract.GitGraphRows;
export type GraphFindParams = Contract.GitGraphFindParams;
export type GraphFound = Contract.GitGraphFind;
export type GraphContainingParams = Contract.GitGraphContainingParams;
export type GraphContaining = Contract.GitGraphContaining;
export type GraphBranch = Contract.GraphBranch;
export type GraphCompareParams = Contract.GitGraphCompareParams;
export type GraphCompared = Contract.GitGraphCompare;
/** The graph's limits the companion announced (`welcome.limits`), each absent when it did not. */
export type GraphLimits = Partial<Pick<Contract.AnnouncedLimits, 'maxGraphWindow' | 'graphLongEdgeRows'>>;

/** Branches (D73): one branch of `git.refs`, and what a switch, a new branch, a rename and a delete answer. */
export type GitBranch = Contract.GitBranch;
export type CheckedOut = Contract.CheckedOut;
/** What Smart or Force Checkout did with the files in the way (D78). */
export type CheckoutChanges = Contract.CheckoutChanges;
export type CheckoutMode = Contract.CheckoutMode;
export type BranchCreated = Contract.BranchCreated;
export type BranchRenamed = Contract.BranchRenamed;
export type BranchDeleted = Contract.BranchDeleted;

// ---- the methods ------------------------------------------------------------------------------------------------

/** Every method of the first version: the contract's. */
export type Methods = Contract.ContractMethods;

export type Method = keyof Methods;
export type Params<M extends Method> = Methods[M]['params'];
export type Result<M extends Method> = Methods[M]['result'];
export type StreamOf<M extends Method> = Methods[M]['stream'];

/**
 * The methods that write: only in a project of class «mine». A backend offers each on its own (the companion lists in
 * its `welcome` what it can do: no `file.delete` without a Trash, no push before its stage 6a, no restore before its
 * stage 7).
 */
export const WRITE_METHODS: readonly Method[] = [
  'project.setView',
  'file.save',
  'file.create',
  'folder.create',
  'file.rename',
  'file.delete',
  'git.commit',
  'git.rollback',
  'git.undoCommit',
  'git.push',
  'git.fetch',
  'git.pull',
  'git.checkout',
  'git.createBranch',
  'git.renameBranch',
  'git.deleteBranch',
  'history.restore',
  'history.putMark',
  'history.renameMark',
  'history.deleteMark',
];

// ---- events -----------------------------------------------------------------------------------------------------

/** An event: about a project the page subscribed to, or about the companion (`project` null). */
type EventOf<N extends string, D> = { name: N; project: ProjectId | null; data: D };

export type CompanionEvent =
  | { [N in keyof Contract.ContractEvents]: EventOf<N, Contract.ContractEvents[N]> }[keyof Contract.ContractEvents]
  // Not in the contract: new points of the history (the demo's; the companion leaves it for later).
  | EventOf<'history.appeared', { paths: string[] }>;

export type EventName = CompanionEvent['name'];

// ---- errors -----------------------------------------------------------------------------------------------------

/** An error in the API's one form: a code, an English message without paths outside the project, data by code. */
export class CompanionError extends Error {
  readonly code: Contract.ErrorCode;
  readonly data: Readonly<Record<string, unknown>> | undefined;

  constructor(code: Contract.ErrorCode, message: string, data?: Record<string, unknown>) {
    super(message);
    this.name = 'CompanionError';
    this.code = code;
    this.data = data;
  }
}

export const isCompanionError = (error: unknown, code?: Contract.ErrorCode): error is CompanionError =>
  error instanceof CompanionError && (code === undefined || error.code === code);
