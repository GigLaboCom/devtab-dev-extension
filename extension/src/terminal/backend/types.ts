/**
 * Seam `TerminalBackend` (AGENTS.md, "Replaceable Behavior") — where the terminal page takes its sessions from: the
 * companion's `terminal.*` methods over the extension's one connection (./companion.ts, the default), or a fake for the
 * unit tests (./fake.ts). One shared suite (./contract.ts) runs on both. The page imports this interface, never an
 * implementation; the section's composition root (../behaviors.ts) names one.
 *
 * The words are the contract's (the companion's `contract/companion-api-v1/`, copied with scripts/contract-sync.mjs):
 * a session (`t_…`) is a pseudo-terminal and the program in it; an attachment (`a_…`) is one stream of a session's
 * output to this page; an offset counts a session's output bytes from its start; the lead is the attachment whose
 * input came last (its size and its replies count); the credit is how far the companion sends ahead of what the page
 * acknowledged (`terminal.ack`). Output and input are base64 on the wire; `input` here takes bytes.
 */
import type * as Contract from '../../projects/api/types.gen';
import type { ConnectionStatus } from '../../projects/backend';

export type TerminalPosition = Contract.TerminalPosition;
export type SessionOrigin = Contract.SessionOrigin;
export type TerminalSession = Contract.TerminalSession;
export type TerminalStart = Contract.TerminalStart;
export type TerminalState = Contract.TerminalState;
export type TerminalBackground = Contract.TerminalBackground;
/** One part of `terminal.attach`'s stream; an `output` part's `data` is base64 (./base64.ts). */
export type AttachPart = Contract.ContractMethods['terminal.attach']['stream'];
/** How `terminal.attach`'s stream ended (its result). */
export type AttachEnd = Contract.TerminalAttachEnd;
/** The event `terminal.changed`: the position now and how many sessions run that this connection may see. */
export type TerminalChange = Contract.TerminalChanged;
export type TerminalPositionSet = Contract.TerminalPositionSet;
/** Step 21: what `terminal.resolvePath` says of a path read in the output, and what `terminal.openPath` does with it. */
export type TerminalPathAnswer = Contract.TerminalPathFound | Contract.TerminalPathMissing;
export type TerminalOpenAction = Contract.TerminalOpenAction;
/** Paths with blanks: `terminal.findPath`'s question (without the session) and answer. */
export type TerminalFindPathQuestion = Omit<Contract.TerminalFindPathParams, 'session'>;
export type TerminalFindPathAnswer = Contract.TerminalPathSpan | Contract.TerminalFindPathMissing;
export type TerminalPathOpened = Contract.ContractMethods['terminal.openPath']['result'];
/** Step 22: an image `terminal.openPath` opened (`{opened: 'image', image}`), as `terminal.readImage` reads it. */
export type TerminalImage = Contract.TerminalImage;
/** The time limit of sessions without a view, in the contract's words (`15m` … `1w`, `never`). */
export type LostAfter = Contract.LostAfter;
export type TerminalLostAfterSet = Contract.TerminalLostAfterSet;
/** Step 25: `terminal.notify`, its answer, the event `terminal.reveal`, and whether a shell takes the companion's marks. */
export type TerminalNotifyParams = Contract.TerminalNotifyParams;
export type TerminalNotified = Contract.TerminalNotified;
export type TerminalReveal = Contract.TerminalReveal;
export type ShellMarksState = Contract.ShellMarksState;

/** What the terminal can do here: no companion; a companion without `terminal.*`; all of it. */
export type TerminalOffer = 'none' | 'old-companion' | 'full';

/** The companion's terminal limits (`welcome.limits`); a field it does not announce has the contract's value. */
export interface TerminalLimits {
  maxSessions: number;
  ringBytes: number;
  frameBytes: number;
  creditBytes: number;
  maxInputBytes: number;
  maxColumns: number;
  maxRows: number;
  maxViewers: number;
  callsPerSecond: number;
}

/** The contract's values (the overview's §6.6): what a limit is when the companion does not announce it. */
export const DEFAULT_TERMINAL_LIMITS: Readonly<TerminalLimits> = {
  maxSessions: 20,
  ringBytes: 4_194_304,
  frameBytes: 65_536,
  creditBytes: 262_144,
  maxInputBytes: 65_536,
  maxColumns: 500,
  maxRows: 300,
  maxViewers: 8,
  callsPerSecond: 2_000,
};

export interface AttachHandle {
  /**
   * Ends with the stream's result; rejects with a `CompanionError` (`session-gone`, `terminal-not-allowed`, …), or with
   * `cancelled` after `detach()`.
   */
  readonly done: Promise<AttachEnd>;
  /** Stops the stream (the call is cancelled); the session goes on. */
  detach(): void;
}

export interface TerminalBackend {
  offer(): TerminalOffer;
  limits(): TerminalLimits;
  state(): Promise<TerminalState>;
  /**
   * Opens the person's shell in a new session; `background` is the page's theme, for the shell's `COLORFGBG`; with
   * `shellMarks` (step 25) the companion marks its prompts and commands, and `marks` says whether the shell takes them.
   */
  open(
    columns: number,
    rows: number,
    start: TerminalStart,
    background?: TerminalBackground,
    options?: { shellMarks?: boolean },
  ): Promise<{ session: string; title: string; marks?: ShellMarksState }>;
  /** Streams a session's output from `from` (null: from the oldest byte the companion keeps). */
  attach(session: string, from: number | null, onPart: (part: AttachPart) => void): AttachHandle;
  ack(attachment: string, bytes: number): Promise<void>;
  /** Types bytes; more than `limits().maxInputBytes` at once is a `RangeError` (the page cuts a paste in pieces). */
  input(attachment: string, data: Uint8Array): Promise<void>;
  resize(attachment: string, columns: number, rows: number): Promise<{ applied: boolean }>;
  end(session: string): Promise<{ ended: boolean }>;
  setPosition(position: TerminalPosition): Promise<TerminalPositionSet>;
  /** Whether the companion offers `terminal.setLostAfter` (one before sessions without a view does not). */
  canSetLostAfter(): boolean;
  /** Sets the time limit of sessions without a view (`terminal.setLostAfter`, any position). */
  setLostAfter(after: LostAfter): Promise<TerminalLostAfterSet>;
  /** Each `terminal.changed`; returns the undo. */
  onChanged(listener: (change: TerminalChange) => void): () => void;
  /** Each change of the connection to the companion; returns the undo. */
  onConnection(listener: (status: ConnectionStatus) => void): () => void;
  // Step 21: links in the output.
  /** Whether a path the page read in a session's output is there (never an absolute path back). */
  resolvePath(session: string, text: string): Promise<TerminalPathAnswer>;
  /**
   * Paths with blanks: the path in the rows under the pointer the companion finds walking its folders from the starts
   * (`terminal.findPath`). A companion without it — not in its `welcome.methods`, or no `maxTerminalPathStarts` in
   * its `welcome.limits` — is the `CompanionError` `unknown-method` (the page asks `resolvePath` then).
   */
  findPath(session: string, question: TerminalFindPathQuestion): Promise<TerminalFindPathAnswer>;
  /**
   * Opens it: a file's token for the editor, the file manager, or the system's program for its type. `base`: the folder
   * a relative text is taken from (the base `findPath` found it in).
   */
  openPath(
    session: string,
    text: string,
    action: TerminalOpenAction,
    base?: string | null,
  ): Promise<TerminalPathOpened>;
  /** Hands an `http` / `https` address to the system's default browser. */
  openAddress(url: string): Promise<{ opened: true }>;
  // Step 22: images from a path.
  /** The bytes of an image `openPath` opened (`i_…`), read again from the disk; the viewer reads it over Projects. */
  readImage(image: string): Promise<TerminalImage>;
  // ---- Step 25: system notifications through the companion's menu bar program ----
  /** Whether the companion offers `terminal.notify` (its `welcome.methods`). */
  notifyOffered(): boolean;
  /** A system notification about a session (`terminal.notify`); its id comes back with a click as `terminal.reveal`. */
  notify(params: TerminalNotifyParams): Promise<TerminalNotified>;
  /** Each `terminal.reveal` (a click on a notification this connection asked for); returns the undo. */
  onReveal(listener: (reveal: TerminalReveal) => void): () => void;
}
