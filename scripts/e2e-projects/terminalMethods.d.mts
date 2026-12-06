// The types of ./terminalMethods.mjs, for the extension's unit tests that run against it (src/terminal/backend/fake.ts).
export type TerminalPosition = 'off' | 'watch' | 'allow';

export declare const TERMINAL_METHODS: string[];
export declare const TERMINAL_EVENTS: string[];
export declare const TERMINAL_LIMITS: Record<string, number>;
/** Step 25: what `signal <name>` writes. */
export declare const SIGNALS: Record<string, string>;

/** What a method's handler is given: how it sends a stream's frames, and what it does on a cancel and after its answer. */
export interface HandlerContext {
  id: number;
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
  keep(): { made: number; sessions: unknown[] };
  personSession(spec?: { title?: string; text?: string; columns?: number; rows?: number }): string;
  output(session: string, text: string): void;
  exit(session: string, code?: number): void;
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
  changed?: () => void;
  kept?: { made: number; sessions: unknown[] } | null;
  note?: (record: Record<string, unknown>) => void;
  /** Step 25: what `terminal.notify` says of the menu bar program. */
  notify?: { menuBar: boolean };
  /** Step 25: the event `terminal.reveal` to send. */
  revealed?: (reveal: { session: string; notice: string }) => void;
}) => ScriptedTerminal;
