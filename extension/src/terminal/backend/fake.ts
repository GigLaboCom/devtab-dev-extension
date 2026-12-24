/**
 * For the tests: `fakeTerminal` — seam `TerminalBackend` (./types.ts) in memory, with no connection. It is the scripted
 * companion's terminal (scripts/e2e-projects/terminalMethods.mjs: the shell's stand-in, the position's rules, the
 * credit, the lead, the errors) called in place, so a page's test and the e2e meet the same terminal; every call the
 * page made is recorded, and what needs the person or a program — the position moved, a session of `devtab run`, a
 * program's output and exit, a restart of the companion, the connection, its cut — is the test's to do. Parts, events
 * and the connection's states arrive a microtask later, never inside the call that caused them. Not part of the app.
 */
import { toBase64 } from './base64';
import { DEFAULT_TERMINAL_LIMITS } from './types';
import { terminalMethods } from '../../../../scripts/e2e-projects/terminalMethods.mjs';
import { companionServes } from '../../projects/backend';
import { CompanionError } from '../../projects/types';
import type { HandlerContext, TerminalImageSample } from '../../../../scripts/e2e-projects/terminalMethods.mjs';
import type { ErrorCode } from '../../projects/api/types.gen';
import type { ConnectionStatus } from '../../projects/backend';
import type {
  AttachEnd,
  AttachPart,
  TerminalBackend,
  TerminalChange,
  TerminalImage,
  TerminalLimits,
  TerminalOffer,
  TerminalLostAfterSet,
  TerminalPathAnswer,
  TerminalFindPathAnswer,
  TerminalPathOpened,
  TerminalPosition,
  TerminalNotified,
  TerminalPositionSet,
  TerminalReveal,
  TerminalState,
} from './types';

export interface FakeTerminalOptions {
  /** The position as the fake starts; `allow` by default. */
  position?: TerminalPosition;
  /** False: the companion cannot tell that the page is not sandboxed. */
  peerKnown?: boolean;
  /** Limits other than the contract's (a smaller `creditBytes`, say). */
  limits?: Partial<TerminalLimits>;
  /** What the terminal can do; `full` by default. `none` refuses every call `not-running`, `old-companion` `unknown-method`. */
  offer?: TerminalOffer;
  /** Step 25: what `terminal.notify` says of the menu bar program (running by default); false: no such method. */
  notify?: { menuBar: boolean } | false;
  now?: () => number;
  /** Step 21: the paths of the output that are there (the scripted companion's `paths`); none by default. */
  paths?: Record<
    string,
    { kind: 'file' | 'folder'; place?: { project: string; path: string } | null; image?: boolean }
  >;
  /** `no-association`: no program of the system opens a file (`open-unavailable`). */
  systemOpen?: 'opens' | 'no-association';
  /** `no-opener`: no browser of the system to hand an address to (`browser-unavailable`). */
  systemBrowser?: 'opens' | 'no-opener';
  /** Step 22: the images among the paths, by their bytes (the scripted companion's `images`); none by default. */
  images?: Record<string, TerminalImageSample>;
  /** The time limit of sessions without a view at the start (null: never); 24 hours by default. */
  lostAfterMs?: number | null;
  /** False: a companion before sessions without a view (no `terminal.setLostAfter`). */
  lostAfter?: boolean;
  /** False: a companion before paths with blanks (no `terminal.findPath`: `unknown-method`). */
  findPath?: boolean;
  /** The projects a shell may start in (`{kind: 'project'}`); another is `not-found`. None by default. */
  projects?: readonly string[];
}

export interface FakeTerminal extends TerminalBackend {
  /** Every call the page made, in order, with its parameters as the companion would get them (input in base64). */
  readonly calls: { method: string; params: unknown }[];
  /** The person moves the position (`devtab terminal`). */
  movePosition(position: TerminalPosition): void;
  /** A session of the person (`devtab run`) with this output so far; its id. */
  personSession(title: string, text?: string): string;
  /** A session's program writes this. */
  output(session: string, text: string): void;
  /** A session's program exits with this code. */
  exit(session: string, code?: number): void;
  /** The companion started again: every session is gone. */
  restart(): void;
  /** The terminal's clock moves on: sessions without a view whose time ran out end (`ended`). */
  advance(ms: number): void;
  /** The person sets the time limit of sessions without a view (`devtab terminal lost-after <word>`). */
  personLostAfter(word: string): void;
  /**
   * The companion let an attachment go as the worker's lease dropped it (step 23): its stream ends with `cancelled`,
   * though the page did not cancel it.
   */
  dropView(attachment: string): void;
  setOffer(offer: TerminalOffer): void;
  /**
   * The connection to the companion changes; a connected state ends a cut. Each listener hears it a microtask later.
   */
  setStatus(status: ConnectionStatus): void;
  /**
   * The connection is cut (the worker went, the companion's port closed): the streams fail `not-running`, interrupted,
   * and every call fails `not-running` until `setStatus` says the connection is back. The sessions go on running.
   */
  cut(): void;
  /** Step 25: the person clicks the notification `notice` (`terminal.reveal`); false when there is none such. */
  reveal(notice: string): boolean;
}

/** The contract's name of each limit (`welcome.limits`). */
const CONTRACT_NAMES: Record<keyof TerminalLimits, string> = {
  maxSessions: 'maxTerminalSessions',
  ringBytes: 'terminalRingBytes',
  frameBytes: 'terminalFrameBytes',
  creditBytes: 'terminalCreditBytes',
  maxInputBytes: 'maxTerminalInputBytes',
  maxColumns: 'maxTerminalColumns',
  maxRows: 'maxTerminalRows',
  maxViewers: 'maxTerminalViewers',
  callsPerSecond: 'terminalCallsPerSecond',
};

export const fakeTerminal = (options: FakeTerminalOptions = {}): FakeTerminal => {
  const limits: TerminalLimits = { ...DEFAULT_TERMINAL_LIMITS, ...options.limits };
  const calls: { method: string; params: unknown }[] = [];
  const changeListeners = new Set<(change: TerminalChange) => void>();
  const statusListeners = new Set<(status: ConnectionStatus) => void>();
  const revealListeners = new Set<(reveal: TerminalReveal) => void>();
  let offer: TerminalOffer = options.offer ?? 'full';
  let lastTold: string | null = null;
  let attachments = 0;
  let tokens = 0;
  let cut = false;
  /** The streams attached now: how each is cut off. */
  const live = new Set<() => void>();
  /** Each attachment's cancel at the companion, by its id (`dropView`). */
  const cancels = new Map<string, () => void>();

  const terminal = terminalMethods({
    error: (code, message, data) => new CompanionError(code as ErrorCode, message, data),
    ...(options.now && { now: options.now }),
    position: options.position ?? 'allow',
    peerKnown: options.peerKnown ?? true,
    limits: Object.fromEntries(
      (Object.keys(CONTRACT_NAMES) as (keyof TerminalLimits)[]).map(name => [CONTRACT_NAMES[name], limits[name]]),
    ),
    paths: options.paths ?? {},
    projectOf: (id: string) => {
      if (!options.projects?.includes(id)) throw new CompanionError('not-found', 'no such project');
      return { id };
    },
    systemOpen: options.systemOpen !== 'no-association',
    systemBrowser: options.systemBrowser !== 'no-opener',
    images: options.images ?? {},
    // A file to open in the editor: a token, as the companion's open files give one.
    offerFile: () => ({ token: (++tokens).toString(16).padStart(32, '0') }),
    ...(options.lostAfterMs !== undefined && { lostAfterMs: options.lostAfterMs }),
    ...(options.notify && { notify: options.notify }),
    revealed: (reveal: TerminalReveal) =>
      queueMicrotask(() => {
        for (const listener of [...revealListeners]) listener(reveal);
      }),
    // `terminal.changed` as one connection hears it: never the same state twice in a row, unless a session's views
    // went to none or from none, or the time limit changed (`again`).
    changed: again => {
      const change = terminal.told();
      const said = JSON.stringify(change);
      if (said === lastTold && again !== true) return;
      lastTold = said;
      queueMicrotask(() => {
        for (const listener of [...changeListeners]) listener(change);
      });
    },
  });

  const noContext = (): HandlerContext => ({
    id: 0,
    send: () => undefined,
    onCancel: () => undefined,
    after: run => queueMicrotask(run),
  });

  /** One method, as the companion would answer it; the handler runs within this call, before its first await. */
  const call = async <T>(method: string, params: unknown, context: HandlerContext = noContext()): Promise<T> => {
    calls.push({ method, params });
    if (offer === 'none') throw new CompanionError('not-running', 'the companion is not connected (no-permission)');
    if (offer === 'old-companion')
      throw new CompanionError('unknown-method', `this companion does not offer ${method}`, { method });
    if (cut) throw new CompanionError('not-running', 'the companion is not connected (reconnecting)');
    return (await terminal.methods[method]!(params, context)) as T;
  };

  return {
    calls,
    offer: () => offer,
    limits: () => ({ ...limits }),
    state: () => call<TerminalState>('terminal.state', {}),
    open: (columns, rows, start, background, open) =>
      call('terminal.open', {
        columns,
        rows,
        start,
        ...(background && { background }),
        ...(open?.shellMarks && { shellMarks: true }),
      }),
    attach(session, from, onPart) {
      let detached = false;
      let cancel: (() => void) | null = null;
      let attachment: string | null = null;
      let cutOff: (error: Error) => void = () => undefined;
      const severed = new Promise<never>((_, reject) => (cutOff = reject));
      const answered = call<AttachEnd>('terminal.attach', from === null ? { session } : { session, from }, {
        id: ++attachments,
        send: frame => {
          const part = frame['data'] as AttachPart;
          if (part.kind === 'start' && cancel) {
            attachment = part.attachment;
            cancels.set(attachment, cancel);
          }
          queueMicrotask(() => {
            if (!detached) onPart(part);
          });
        },
        onCancel: run => {
          cancel = run;
        },
        after: () => undefined,
      });
      const sever = (): void => {
        // The companion lets the viewer go; the page hears the cut.
        cancel?.();
        cutOff(new CompanionError('not-running', 'the connection to the companion closed', { interrupted: true }));
      };
      live.add(sever);
      const done = Promise.race([answered, severed]).finally(() => {
        live.delete(sever);
        if (attachment !== null) cancels.delete(attachment);
      });
      return {
        done,
        detach() {
          if (detached) return;
          detached = true;
          cancel?.();
        },
      };
    },
    async ack(attachment, bytes) {
      await call('terminal.ack', { attachment, bytes });
    },
    async input(attachment, data) {
      if (data.length > limits.maxInputBytes)
        throw new RangeError(`at most ${limits.maxInputBytes} bytes are typed at once, not ${data.length}`);
      await call('terminal.input', { attachment, data: toBase64(data) });
    },
    resize: (attachment, columns, rows) => call('terminal.resize', { attachment, columns, rows }),
    end: session => call('terminal.end', { session }),
    setPosition: position => call<TerminalPositionSet>('terminal.setPosition', { position }),
    resolvePath: (session, text) => call<TerminalPathAnswer>('terminal.resolvePath', { session, text }),
    findPath: (session, question) => {
      if (options.findPath === false)
        return Promise.reject(
          new CompanionError('unknown-method', 'this companion does not offer terminal.findPath', {
            method: 'terminal.findPath',
          }),
        );
      return call<TerminalFindPathAnswer>('terminal.findPath', { session, ...question });
    },
    openPath: (session, text, action, base) =>
      call<TerminalPathOpened>('terminal.openPath', { session, text, action, ...(base != null && { base }) }),
    openAddress: url => call<{ opened: true }>('terminal.openAddress', { url }),
    readImage: image => call<TerminalImage>('terminal.readImage', { image }),
    canSetLostAfter: () => offer === 'full' && options.lostAfter !== false,
    setLostAfter: after => {
      if (options.lostAfter === false)
        return Promise.reject(
          new CompanionError('unknown-method', 'this companion does not offer terminal.setLostAfter', {
            method: 'terminal.setLostAfter',
          }),
        );
      return call<TerminalLostAfterSet>('terminal.setLostAfter', { after });
    },
    onChanged(listener) {
      changeListeners.add(listener);
      return () => changeListeners.delete(listener);
    },
    onConnection(listener) {
      statusListeners.add(listener);
      return () => statusListeners.delete(listener);
    },
    movePosition: position => void terminal.setPosition(position),
    personSession: (title, text = '') => terminal.personSession({ title, text }),
    output: (session, text) => terminal.output(session, text),
    exit: (session, code) => terminal.exit(session, code),
    restart: () => terminal.restart(),
    advance: ms => terminal.advance(ms),
    dropView: attachment => cancels.get(attachment)?.(),
    personLostAfter: word => terminal.setLostAfter(word),
    setOffer(next) {
      offer = next;
    },
    setStatus(status) {
      if (companionServes(status.state) && !status.connecting) cut = false;
      queueMicrotask(() => {
        for (const listener of [...statusListeners]) listener(status);
      });
    },
    cut() {
      cut = true;
      for (const sever of [...live]) sever();
    },
    // Step 25.
    notifyOffered: () => offer === 'full' && options.notify !== false && !cut,
    notify: params => {
      if (options.notify === false)
        return Promise.reject(
          new CompanionError('unknown-method', 'this companion does not offer terminal.notify', {
            method: 'terminal.notify',
          }),
        );
      return call<TerminalNotified>('terminal.notify', params);
    },
    onReveal(listener) {
      revealListeners.add(listener);
      return () => revealListeners.delete(listener);
    },
    reveal: notice => terminal.reveal(notice),
  };
};
