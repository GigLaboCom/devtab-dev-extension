/**
 * Seam `ProjectBackend` (D13; the companion's specification §8.1) — where the Projects section's projects come from:
 * the companion on the developer's machine, or the demo that works without it. Asynchronous from the first day: every
 * method answers with a promise, a long one takes an `AbortSignal` and streams its parts. A part of the page imports
 * this interface, never an implementation; the composition root (./behaviors.ts) names one.
 *
 * Two implementations behind the same contract suite (./contract.ts): the companion's client (./companion/) and the
 * demo (./demo/). The root hands the page one backend that follows the connection: the demo while there is no
 * permission or no companion, the companion once it answers. A build without the demo (seam `StandIn`, ./standIn.ts)
 * has the companion's alone, which lists nothing before it is connected.
 */
import type { CompanionEvent, GraphLimits, Method, Params, ProjectId, Result, StreamOf } from './types';

/**
 * How the section stands with the companion (§8.5). The demo alone is `ready` at once. `not-initialised`: connected,
 * but `devtab init` was never run — no environment captured, no trusted folder, no project. `paused` is typed but not
 * reached: no companion version pauses its writes yet. Waiting for the companion's window (`awaiting-confirmation` of
 * §8.5) is a state of the one request that waits, not of the connection: the rest of the page keeps working.
 */
export type ConnectionState =
  | 'no-permission'
  | 'not-installed'
  | 'not-running'
  | 'version-mismatch'
  | 'not-initialised'
  | 'ready-empty'
  | 'ready'
  | 'reconnecting'
  | 'paused';

/** The states in which the companion stands behind the page (connected, or winning its port back). */
const COMPANION_STATES: ReadonlySet<ConnectionState> = new Set([
  'ready',
  'ready-empty',
  'reconnecting',
  'not-initialised',
  'paused',
]);

/**
 * Whether the page shows the companion's projects: in these states, and while it holds on to a companion that stopped
 * (`held`); otherwise the stand-in's, or none.
 */
export const companionShown = (status: Pick<ConnectionStatus, 'state' | 'held'>): boolean =>
  COMPANION_STATES.has(status.state) || status.held === true;

export interface Connection {
  state: ConnectionState;
  /** The companion's version (absent for the demo). */
  companion?: string;
}

/** What the connection part shows (§8.5): the state, and what goes with it. */
export interface ConnectionStatus extends Connection {
  /** A handshake is under way. */
  connecting: boolean;
  /** What Chrome, the relay or the companion said (English, never with a path outside a project). */
  detail?: string;
  /** For `version-mismatch`: which side is older. */
  update?: 'companion' | 'extension';
  /** For `not-running`: when the next try starts (ms since the epoch). */
  retryAt?: number;
  /**
   * The page was connected and the companion stopped (its server failed, D51) — the page keeps what it showed of the
   * companion (the projects, the open file and its unsaved edits) instead of the stand-in's, until a companion answers
   * again; calls fail at once meanwhile. Set on `not-running` while it tries again, and on what follows while it holds:
   * `not-installed` (the companion removed), `no-permission` (the permission taken back), `version-mismatch`.
   */
  held?: boolean;
  /**
   * For `no-permission` while Chrome holds the permission: the service worker started before it was granted, and Chrome
   * gives `connectNative` only to a context started after the grant (src/background/companion/restart.ts). `extension`:
   * the extension starts again to get it and opens the pages of ours again (connecting); `browser`: it did so a moment
   * ago and still has none — the next step is to restart Chrome.
   */
  restart?: 'extension' | 'browser';
}

export interface Capabilities {
  /** The methods this backend answers (the companion's `welcome`; the demo answers all of them, writes in memory). */
  methods: readonly Method[];
  /** Most points on one page of `history.project` (`welcome.limits.maxHistoryPage`); absent when not announced. */
  historyPage?: number;
  /** The commit graph's limits (`welcome.limits.maxGraphWindow`, `graphLongEdgeRows`); absent when not announced. */
  graphLimits?: GraphLimits;
  /**
   * The companion's limits of its scratches on disk (`welcome.limits`: `maxScratches`, `maxScratchBytes`,
   * `maxScratchNameChars`); each absent when not announced.
   */
  scratchLimits?: { most?: number; bytes?: number; nameChars?: number };
  /**
   * The marks of a project's history (`welcome.limits.maxMarks`, `maxMarkNameChars`): announced by a companion that
   * serves `marks` in the history's feeds — absent, the page asks for none. `most`: marks of one project, of both
   * kinds; `nameChars`: the longest name of a label (100 where only `maxMarks` is announced).
   */
  historyMarks?: { most: number; nameChars: number };
  /**
   * A file's history across the renames and moves the page made (`welcome.limits.maxRenameHops`): announced by a
   * companion that serves `renames` in the history's feeds — absent, the page never sends the field (an older one
   * answers `invalid-params`). `hops`: the most renames a file's history is followed back across.
   */
  historyRenames?: { hops: number };
  /** The events it sends, as the companion's `welcome.events` names them (D63); absent: not said (an older one). */
  events?: readonly string[];
  /** Whether what it shows is the demo's invented data. */
  demo: boolean;
}

export interface CallOptions<M extends Method> {
  /** Cancels a streaming call (search, commit, push); the call then rejects with `cancelled`. */
  signal?: AbortSignal;
  /** Each part of a streaming call, before its result. */
  onStream?: (part: StreamOf<M>) => void;
}

export interface ProjectBackend {
  readonly name: 'companion' | 'demo';
  connect(): Promise<Connection>;
  capabilities(): Capabilities;
  /** One method of the API; rejects with a `CompanionError` (./types.ts) in the API's form. */
  call<M extends Method>(method: M, params: Params<M>, options?: CallOptions<M>): Promise<Result<M>>;
  /**
   * The events of one project and the companion's own, which name no project (`projects.changed`, `server.restarted`);
   * with `null`, the companion's own alone — what the list of projects follows. Returns the undo.
   */
  subscribe(project: ProjectId | null, onEvent: (event: CompanionEvent) => void): () => void;
  /** Each change of the connection; returns the undo. */
  onState(listener: (state: ConnectionState) => void): () => void;
  /** The connection as the page shows it. */
  status(): ConnectionStatus;
  /** Asks Chrome for the permission — only from a click handler; true when granted. */
  requestPermission(): Promise<boolean>;
  /** Tries the companion again now («Check again»). */
  retry(): void;
  /** Lets go of the connection (the page leaves the section). */
  dispose(): void;
}

/** Makes a backend for one page: each call gives a new one with its own state. */
export type ProjectBackendFactory = (() => ProjectBackend) & { readonly id: string };
