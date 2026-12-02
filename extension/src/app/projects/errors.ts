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
  | 'claim'
  | 'push';

const str = (value: unknown): string | null => (typeof value === 'string' && value.length > 0 ? value : null);
const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);

const seconds = (ms: number | null): number => Math.max(1, Math.ceil((ms ?? 1000) / 1000));

const duration = (ms: number | null): string => {
  if (ms === null) return TEXT.durationMinutes(5);
  const minutes = Math.round(ms / 60_000);
  if (minutes >= 1) return TEXT.durationMinutes(minutes);
  return TEXT.durationSeconds(seconds(ms));
};

/** The page's words for an error of a call. Anything not from the companion is the page's own failure. */
export const errorText = (error: unknown, context: ErrorContext, project?: string): Said => {
  if (!isCompanionError(error)) return { text: TEXT.failed(error instanceof Error ? error.message : String(error)) };
  const data = error.data ?? {};
  const E = TEXT.errors;
  const P = TEXT.push;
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
    case 'binary':
      return { text: E.binary };
    case 'too-large': {
      const limit = num(data.limit);
      return { text: E.tooLarge(limit === null ? E.textLimitDefault : formatSize(limit)) };
    }
    case 'too-many-files':
      return { text: E.tooManyFiles(num(data.size) ?? 0, num(data.limit) ?? 2000) };
    case 'too-many-scratches':
      // The scratches' own sentence, as the group says the refusal `too-many` of any place.
      return { text: TEXT.tooManyScratches(num(data.limit) ?? 200) };
    case 'conflict':
      return { text: context === 'restore' ? TEXT.history.restoreConflict : TEXT.conflictNotice };
    case 'exists':
      return { text: E.exists };
    case 'stale-selection': {
      if (context === 'push') return { text: P.stale };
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
            : context === 'commit' || context === 'rollback' || context === 'undo'
              ? E.gitBusy(wait)
              : E.rateLimited(wait),
      };
    }
    case 'server-restarting':
      return { text: E.serverRestarting };
    case 'cancelled':
      return { text: context === 'commit' ? TEXT.commitCancelled : context === 'push' ? P.cancelled : E.cancelled };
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
    default:
      return { text: E.other(printable(String(error.code))) };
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
