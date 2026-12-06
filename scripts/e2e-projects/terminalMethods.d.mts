// The types of ./terminalMethods.mjs, for the extension's unit tests that run against it (src/terminal/backend/fake.ts).
export type TerminalPosition = 'off' | 'watch' | 'allow';

export declare const TERMINAL_METHODS: string[];
export declare const TERMINAL_EVENTS: string[];
export declare const TERMINAL_LIMITS: Record<string, number>;
export declare const LOST_AFTER_CHOICES: Record<'15m' | '1h' | '8h' | '24h' | '1w' | 'never', number | null>;
export declare const LOST_AFTER_DEFAULT_MS: number;
export declare const LOST_MIN_AWAKE_MS: number;
export declare const LEASE_INTERVAL_MS: number;
export declare const LEASE_GRACE_MS: number;
/** Step 25: what `signal <name>` writes. */
export declare const SIGNALS: Record<string, string>;

/** Step 22: an image's sample — its file (read by `readFile`) or its bytes — and where it is. */
export interface TerminalImageSample {
  file?: string;
  bytes?: Uint8Array | readonly number[];
  place?: { project: string; path: string } | null;
}

/** Step 22: an image the page shows by its first bytes, HEIC or TIFF named, or another file. */
export declare const sniffSample: (bytes: Uint8Array) => {
  kind: 'png' | 'jpeg' | 'gif' | 'webp' | 'avif' | 'bmp' | 'ico' | null;
  unsupported?: 'heic' | 'tiff';
};

/** What a method's handler is given: how it sends a stream's frames, and what it does on a cancel and after its answer. */
export interface HandlerContext {
  id: number;
  /** The connection the call came on (`terminal.lease` names its attachments); absent: one connection for all. */
  conn?: unknown;
  send(frame: Record<string, unknown>): void;
  onCancel(run: () => void): void;
  after(run: () => void): void;
}

export type TerminalHandler = (params: unknown, context: HandlerContext) => unknown;

export interface ScriptedTerminal {
  methods: Record<string, TerminalHandler>;
  /** What `terminal.changed` says now. */
  told(): { position: TerminalPosition; sessions: number };
  position(): TerminalPosition;
  sessions: Map<string, { id: string; origin: 'page' | 'person'; state: 'running' | 'exited'; busy: boolean }>;
  setPosition(position: TerminalPosition): { changed: boolean; ended: number };
  restart(): void;
  /** The sessions as data, for a scripted companion started next (`kept`). */
  keep(): { made: number; sessions: unknown[]; lostAfterMs?: number | null; movedMs?: number };
  personSession(spec?: { title?: string; text?: string; columns?: number; rows?: number }): string;
  output(session: string, text: string): void;
  exit(session: string, code?: number): void;
  /** Step 22: the image a path of `images` names, opened as `terminal.openPath` opens it (a page's test). */
  openImage(text: string): { opened: 'image'; image: string } | null;
  /** The sessions' clock moves on by `ms`: the companion looks (leases, sessions without a view whose time ran out). */
  advance(ms: number): void;
  /** The time limit of sessions without a view (null: never). */
  lostAfterMs(): number | null;
  /** The person sets the time limit (`devtab terminal lost-after`). */
  setLostAfter(word: string): void;
  /** Step 25: the person clicked the notification `notice`; false when there is none such. */
  reveal(notice: string): boolean;
}

export declare const terminalMethods: (options: {
  error: (code: string, message: string, data?: Record<string, unknown>) => Error;
  now?: () => number;
  position?: TerminalPosition;
  peerKnown?: boolean;
  limits?: Record<string, number>;
  projectOf?: (id: string) => unknown;
  checkPath?: (path: string) => void;
  isFolder?: (project: string, path: string) => boolean;
  /** `again`: told even when the position and the count stay (views went to none or from none, the time limit). */
  changed?: (again?: boolean) => void;
  kept?: { made: number; sessions: unknown[]; lostAfterMs?: number | null; movedMs?: number } | null;
  note?: (record: Record<string, unknown>) => void;
  // Step 21: the paths that are there, the system's programs, the open files' tokens.
  paths?: Record<
    string,
    { kind: 'file' | 'folder'; place?: { project: string; path: string } | null; image?: boolean }
  >;
  systemOpen?: boolean;
  systemBrowser?: boolean;
  offerFile?: ((spec: Record<string, unknown>) => { token: string }) | null;
  // Step 22: the images among the paths, and how a sample's file is read.
  images?: Record<string, TerminalImageSample>;
  readFile?: (file: string) => Uint8Array;
  /** The time limit of sessions without a view at the start (null: never); 24 hours by default. */
  lostAfterMs?: number | null;
  /** The lease's clock (the real one by default). */
  leaseNow?: () => number;
  /** Step 25: what `terminal.notify` says of the menu bar program. */
  notify?: { menuBar: boolean };
  /** Step 25: the event `terminal.reveal` to send. */
  revealed?: (reveal: { session: string; notice: string }) => void;
}) => ScriptedTerminal;
