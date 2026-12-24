/**
 * What a refusal of the companion says on the page: the page's own words (./text.ts), chosen by the error's code and its
 * data — never the companion's `message`, which is English for its log and not written for the person. What the
 * companion sends that is shown — a path, a hook's output, a command for the terminal — is shown as text through
 * `printable` / `terminalText` (S17): a hostile repository's strings do not become markup or act as a terminal's
 * escape sequences.
 *
 * `Said` is the sentence, and where the person can act: a command to run in Terminal (shown verbatim, copyable), more
 * commands, the output of git or a hook (monospaced).
 */
import { TEXT, formatSize, formatTime, nameList, printable, terminalText } from './text';
import { isCompanionError } from '@src/projects/types';

export interface Said {
  text: string;
  /** A command for Terminal, shown verbatim and copyable. */
  command?: string;
  /** More commands, each its own line. */
  commands?: string[];
  /** The output of git or a hook, shown monospaced. */
  output?: string;
}

/** What the person was doing: some codes read differently by it. */
export type ErrorContext =
  | 'read'
  | 'save'
  | 'write'
  | 'add'
  | 'class'
  | 'remove'
  | 'commit'
  | 'rollback'
  | 'undo'
  | 'capture'
  | 'restore'
  | 'purge'
  | 'label'
  | 'claim'
  | 'push'
  | 'fetch'
  | 'pull'
  | 'branch';

/** The reasons a branch is not changed that the page has words for (`branch-unavailable`); any other is `other`. */
const BRANCH_REASONS: readonly string[] = [
  'not-found',
  'exists',
  'clash',
  'remote-name',
  'current',
  'worktree',
  'not-merged',
  'operation',
  'local-changes',
  'filter',
  'too-many-files',
];

/** How long a fetch may run before the companion stops it, when its refusal does not say (`limits.fetchTimeoutMs`). */
const FETCH_TIMEOUT_MS = 120_000;

const str = (value: unknown): string | null => (typeof value === 'string' && value.length > 0 ? value : null);
const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);

const seconds = (ms: number | null): number => Math.max(1, Math.ceil((ms ?? 1000) / 1000));

const duration = (ms: number | null): string => {
  if (ms === null) return TEXT.durationMinutes(5);
  const minutes = Math.round(ms / 60_000);
  if (minutes >= 1) return TEXT.durationMinutes(minutes);
  return TEXT.durationSeconds(seconds(ms));
};

/** Where a fetch or a pull goes, and the branch: named by the sentences that say what came of one. */
export interface RemoteWords {
  host: string;
  branch: string;
}

/** The page's words for an error of a call. Anything not from the companion is the page's own failure. */
export const errorText = (error: unknown, context: ErrorContext, project?: string, remote?: RemoteWords): Said => {
  if (!isCompanionError(error)) return { text: TEXT.failed(error instanceof Error ? error.message : String(error)) };
  const data = error.data ?? {};
  const E = TEXT.errors;
  const P = TEXT.push;
  const F = TEXT.fetch;
  const host = remote?.host ?? E.theRemote;
  const branch = remote?.branch ?? E.theBranch;
  const command = str(data.command);
  const output = str(data.output);
  /** The output of git or a hook that goes with what is said, shown as text. */
  const withOutput = output ? { output: terminalText(output) } : {};
  /** The command the companion named for the terminal, shown as it came — never one the page makes up. */
  const withCommand = command ? { command: printable(command) } : {};
  switch (error.code) {
    case 'invalid-params':
      return { text: E.invalidParams };
    case 'unknown-method':
      return { text: TEXT.notOffered };
    case 'invalid-path':
      return { text: E.invalidPath };
    case 'not-found':
      return {
        text:
          context === 'add'
            ? E.addNotFound
            : context === 'restore'
              ? TEXT.history.pointGone
              : context === 'label'
                ? TEXT.history.labelGone
                : context === 'claim'
                  ? TEXT.openFiles.expired
                  : E.notFound,
      };
    case 'outside-project':
      return { text: E.outsideProject };
    case 'protected-path':
      switch (str(data.rule)) {
        case 'git-dir':
        case '.git':
          return { text: E.protectedGitDir };
        case 'symlink':
          return { text: E.protectedSymlink };
        case 'read-only-file':
          return { text: E.protectedReadOnlyFile };
        case 'git-filter':
          return { text: E.protectedGitFilter };
        case 'submodule':
          return { text: E.protectedSubmodule };
        default:
          return { text: E.protectedOther };
      }
    case 'secret-file':
      return { text: E.secretFile };
    case 'not-mine':
      return { text: E.notMine };
    case 'paused':
      return { text: E.paused, command: TEXT.pausedCommand };
    case 'profile-not-chosen':
      return { text: E.profileNotChosen };
    case 'profile-chosen':
      return { text: E.profileChosen };
    case 'binary':
      return { text: E.binary };
    case 'too-large': {
      const limit = num(data.limit);
      return { text: E.tooLarge(limit === null ? E.textLimitDefault : formatSize(limit)) };
    }
    case 'too-many-files':
      return { text: E.tooManyFiles(num(data.size) ?? 0, num(data.limit) ?? 2000) };
    case 'too-many-marks':
      // A new label where the project keeps the companion's most already (`limits.maxMarks`).
      return { text: E.tooManyMarks(num(data.limit) ?? 1000) };
    case 'too-many-scratches':
      // The scratches' own sentence, as the group says the refusal `too-many` of any place.
      return { text: TEXT.tooManyScratches(num(data.limit) ?? 200) };
    case 'stale-snapshot':
      // The Git log's graph opens its snapshot again itself; said only where it could not.
      return { text: TEXT.log.graphStale };
    case 'conflict':
      return { text: context === 'restore' ? TEXT.history.restoreConflict : TEXT.conflictNotice };
    case 'exists':
      return { text: E.exists };
    case 'stale-selection': {
      if (context === 'push') return { text: P.stale };
      if (context === 'pull') return { text: E.staleHead };
      const paths = Array.isArray(data.paths) ? data.paths.filter((p): p is string => typeof p === 'string') : [];
      return { text: paths.length ? TEXT.staleSelection : E.staleHead };
    }
    case 'hunks-unsupported': {
      const reason = str(data.reason) ?? '';
      return {
        text: E.hunksUnsupported(printable(str(data.path) ?? E.thisFile), E.hunkReasons[reason] ?? printable(reason)),
      };
    }
    case 'nothing-selected':
      return { text: E.nothingSelected };
    case 'identity-missing':
      return { text: TEXT.noIdentity, command: TEXT.noIdentityCommand };
    case 'hook-failed': {
      if (context === 'push')
        return { text: P.hookFailed(printable(str(data.hook) ?? TEXT.prePushHook)), ...withOutput };
      return {
        text: `${TEXT.hookFailed(printable(str(data.hook) ?? E.aHook))} ${E.hookFailedNext}`,
        ...(output && { output: terminalText(output) }),
      };
    }
    case 'hook-tool-missing': {
      const captured = num(data.pathCapturedAt);
      const id = project ?? TEXT.projectPlaceholder;
      const missing = context === 'push' ? P.hookToolMissing : TEXT.hookToolMissing;
      return {
        text: `${missing(printable(str(data.hook) ?? E.aHook), printable(str(data.tool) ?? E.aProgram))} ${E.hookToolPath(
          captured === null ? null : formatTime(captured),
        )}`,
        commands: [TEXT.pathAddCommand(id), TEXT.doctorCommitCommand(id)],
        ...(output && { output: terminalText(output) }),
      };
    }
    case 'hook-timeout':
      return { text: E.hookTimeout(duration(num(data.afterMs))) };
    case 'index-locked':
      return { text: E.indexLocked };
    case 'signing-failed': {
      return { text: E.signingFailed, ...(output && { output: terminalText(output) }) };
    }
    case 'undo-unavailable':
      return { text: E.undoUnavailable[str(data.reason) ?? ''] ?? E.undoUnavailableOther };
    case 'operation-in-progress':
      return { text: E.operationInProgress(printable(str(data.operation) ?? TEXT.mergeOperation)) };
    case 'confirmation-declined':
      return { text: context === 'push' ? P.declined : E.confirmationDeclined };
    case 'confirmation-unavailable': {
      const reason = str(data.reason);
      return {
        text:
          reason === 'requests-off'
            ? E.requestsOff
            : reason === 'not-shown'
              ? P.notShown
              : context === 'purge'
                ? TEXT.history.purgeNoWindow
                : context === 'push'
                  ? P.noWindow
                  : E.noWindow,
        ...withCommand,
      };
    }
    case 'confirmation-busy':
      return { text: E.confirmationBusy };
    case 'rate-limited': {
      const wait = seconds(num(data.retryAfterMs));
      return {
        text:
          context === 'push'
            ? P.wait(wait)
            : context === 'fetch'
              ? F.wait(wait)
              : context === 'commit' || context === 'rollback' || context === 'undo' || context === 'pull'
                ? E.gitBusy(wait)
                : E.rateLimited(wait),
      };
    }
    case 'server-restarting':
      return { text: E.serverRestarting };
    case 'cancelled':
      return {
        text:
          context === 'commit'
            ? TEXT.commitCancelled
            : context === 'push'
              ? P.cancelled
              : context === 'fetch'
                ? F.cancelled
                : context === 'pull'
                  ? TEXT.pull.cancelled
                  : E.cancelled,
      };
    case 'trash-unavailable':
      return { text: E.trashUnavailable };
    case 'disk-low':
      return { text: E.diskLow(formatSize(num(data.freeBytes) ?? 0), formatSize(num(data.floorBytes) ?? 0)) };
    case 'not-encodable': {
      const encoding = printable(str(data.encoding) ?? E.itsEncoding);
      return { text: context === 'restore' ? TEXT.history.restoreNotEncodable(encoding) : E.notEncodable(encoding) };
    }
    case 'not-running':
      // Cut off on its way (the companion stopped): what it asked may or may not be done, and is not repeated.
      if (data.interrupted === true && context === 'push') return { text: P.interrupted };
      if (data.interrupted === true && context === 'commit') return { text: TEXT.commitInterrupted };
      if (data.interrupted === true && context === 'pull') return { text: TEXT.pull.interrupted };
      return { text: E.notRunning };
    case 'unsupported-version':
      return { text: E.unsupportedVersion };
    case 'peer-not-allowed':
      return { text: E.peerNotAllowed };
    case 'too-many-connections':
      return { text: E.tooManyConnections };
    case 'internal':
      return { text: E.internal };
    case 'confirmation-required':
      return { text: E.confirmationRequired };
    case 'not-editable':
      return { text: TEXT.openFiles.readOnly[str(data.reason) ?? ''] ?? TEXT.openFiles.notEditable };
    case 'push-rejected':
      return { text: P.rejected };
    case 'push-remote-rejected':
      return { text: P.remoteRejected, ...withOutput };
    case 'push-auth-failed':
      return { text: P.authFailed, ...withOutput };
    case 'push-needs-input':
      return { text: P.needsInput, ...withCommand, ...withOutput };
    case 'push-remote-ambiguous': {
      const remotes = Array.isArray(data.remotes)
        ? data.remotes.filter((r): r is string => typeof r === 'string').map(printable)
        : [];
      return { text: remotes.length ? P.ambiguous(nameList(remotes)) : P.noRemote, ...withCommand };
    }
    case 'push-detached':
      return { text: P.detached };
    case 'push-timeout':
      return { text: P.timeout(duration(num(data.afterMs))) };
    case 'push-network':
      return { text: P.network, ...withOutput };
    // A fetch (D65 p. 7): nothing ran — no remote to choose, not one pushes are allowed to, another host —, or git ran
    // and could not; the command for the terminal the companion named, git's output where there is one.
    case 'fetch-unavailable': {
      const reason = str(data.reason);
      return {
        text: reason === 'not-allowed' ? F.notAllowed : reason === 'address' ? F.address : F.noRemote,
        ...withCommand,
      };
    }
    case 'fetch-failed':
      switch (str(data.reason)) {
        case 'network':
          return { text: F.network(host), ...withOutput };
        case 'auth':
          return { text: F.authFailed(host), ...withOutput };
        case 'needs-input':
          return { text: F.needsInput, ...withCommand, ...withOutput };
        case 'timeout':
          return { text: F.timeout(duration(num(data.afterMs) ?? FETCH_TIMEOUT_MS)) };
        default:
          return { text: F.other(host), ...withCommand, ...withOutput };
      }
    // A pull is a fast-forward or nothing (D65 p. 8): why not, with the command for the terminal the companion named.
    case 'pull-unavailable': {
      const paths = Array.isArray(data.paths) ? data.paths.filter((p): p is string => typeof p === 'string') : [];
      const G = TEXT.pull;
      switch (str(data.reason)) {
        case 'diverged':
          return { text: G.diverged(branch, host), ...withCommand };
        case 'local-changes':
          return {
            text: G.wouldOverwrite(paths.length ? nameList(paths.map(printable)) : E.someFiles),
            ...withCommand,
          };
        case 'detached':
          return { text: G.detached };
        case 'no-upstream':
          return { text: G.noUpstream(branch), ...withCommand };
        case 'operation':
          return { text: G.operation, ...withCommand };
        case 'filter':
          return { text: G.filter, ...withCommand };
        case 'too-many-files':
          return { text: G.tooManyFiles, ...withCommand };
        default:
          return { text: G.other, ...withCommand };
      }
    }
    // A branch not switched to, made, renamed or deleted (D73): why, with the same for the terminal the companion named.
    case 'branch-unavailable': {
      const paths = Array.isArray(data.paths) ? data.paths.filter((p): p is string => typeof p === 'string') : [];
      const outside = num(data.outside) ?? 0;
      const reason = str(data.reason) ?? 'other';
      const named = [...paths.map(printable), ...(outside > 0 ? [TEXT.branches.outside(outside)] : [])];
      const text = TEXT.branches.refused(
        BRANCH_REASONS.includes(reason) ? reason : 'other',
        named.length ? nameList(named) : E.someFiles,
      );
      // Nothing to do in a terminal about a name taken by a remote's branch, or the current branch's delete.
      return { text, ...(reason === 'remote-name' || reason === 'current' ? {} : withCommand) };
    }
    default:
      // A code this page has no words for yet: a fetch's or a pull's still names the command for the terminal.
      return {
        text: E.other(printable(String(error.code))),
        ...(context === 'fetch' || context === 'pull' || context === 'branch' ? withCommand : {}),
      };
  }
};

/** How it is said: a refusal that only says where to do it instead (the companion has no window) is no error. */
export const toneOf = (error: unknown): 'info' | 'error' =>
  isCompanionError(error, 'confirmation-unavailable') ? 'info' : 'error';

/** The sentence alone, where one line is all there is room for (a tooltip, the save state). */
export const errorLine = (error: unknown, context: ErrorContext, project?: string): string => {
  const said = errorText(error, context, project);
  return said.command ? `${said.text} ${said.command}` : said.text;
};
