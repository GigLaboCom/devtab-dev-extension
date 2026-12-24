/**
 * `PaneSessions` — the panes of the module's workspace and the companion's sessions behind them (seam
 * `TerminalBackend`). A pane opened while the terminal is allowed gets a shell of its own (`terminal.open`: the home
 * folder, or where the pane it was split from is), then its stream (`terminal.attach`); while it only watches, the
 * person chooses the session to watch (./withoutView.tsx). The stream's start binds the pane (`pane_bind`: the
 * session, whose it is, whether it takes input, whether it is the lead); its output goes through the pump with its
 * credit (./pump.ts); what the person types goes through the input queue (./input.ts), only into a session of the page
 * the pane may type into, and never while the terminal only watches; the pane's size reaches the pseudo-terminal from
 * the lead alone (./resize.ts).
 *
 * How a stream ends decides the pane — seam `ShellExitPolicy` (the default: code 0 closes the pane and the session's
 * record goes; another code, or a program that exited while the terminal was closed, leaves the pane with its line).
 * What closing a pane or a tab does to its sessions is seam `ClosePolicy` over the setting `whenClosed` and the
 * edition's `terminalKeepOnClose` (keep — Pro: the session lives on without a view and can be reopened; end — with the
 * question when a program runs and `confirmClose` is on, ./closing.ts). The Chrome tab closing never ends a session.
 * A stream cut by a lost connection is attached again from where the pane was fed once the connection is back; a
 * session the companion no longer has is the pane's «no longer running» line. A layout brought back (./layout/) gives
 * its panes their sessions here (`restore`): attached from the oldest byte kept, never opened.
 *
 * Everything it touches comes in `SessionsDeps` (the module, the backend, the clock, the timers, the task), so a test
 * gives fakes and counts.
 */
import { fromBase64 } from './backend/base64';
import { questionOf } from './closing';
import { createInput } from './input';
import { closeOnCleanExit, settingWithPro } from './policies';
import { createPump } from './pump';
import { reopenable } from './reopen';
import { createResizer } from './resize';
import { TERMINAL_TEXT } from './text';
import { companionServes } from '../projects/backend';
import { isCompanionError } from '../projects/types';
import type {
  AttachEnd,
  AttachHandle,
  AttachPart,
  SessionOrigin,
  TerminalBackend,
  TerminalBackground,
  TerminalSession,
  TerminalStart,
  TerminalState,
} from './backend/types';
import type { CloseQuestion } from './closing';
import type { PaneRestore } from './layout/restore';
import type { ClosePolicy, ShellExitPolicy } from './policies';
import type { PumpModule, Timers } from './pump';
import type { ClosedStack } from './reopen';
import type { TerminalSettings } from './settings';
import type { ModuleAction, ModuleEvent, PaneBinding, PaneEnded, WorkspaceState } from '@extension/terminal-wasm';

/** After typing with Enter or Ctrl+C, the sessions' state is read again this long after (whether a program runs). */
export const BUSY_REFRESH_DELAY_MS = 300;

/** What the sessions need of the module. */
export interface SessionsModule extends PumpModule {
  act(action: ModuleAction): unknown;
  state(): WorkspaceState;
  paneBind(pane: number, binding: PaneBinding | null): void;
  paneEnded(pane: number, ended: PaneEnded | null): void;
  notice(text: string | null): void;
}

/** The features whose place in the terminal says that they are Pro's. */
export type SessionsProFeature = 'terminalKeepOnClose' | 'terminalRestoreAfterClose';

export interface SessionsDeps {
  module: SessionsModule;
  backend: TerminalBackend;
  /** The terminal's position as the section shows it (null: neither `allow` nor `watch`). */
  position(): 'allow' | 'watch' | null;
  settings(): TerminalSettings;
  edition(): { terminalKeepOnClose: boolean; terminalRestoreAfterClose: boolean };
  /** The theme's mode, for the shell's `COLORFGBG`. */
  background(): TerminalBackground;
  /**
   * Where a shell starts that is not started where another pane's program is: the home folder by default; a project's
   * terminal panel (the Projects section) gives the project's folder.
   */
  home?: TerminalStart;
  question: CloseQuestion;
  closed: ClosedStack;
  shellExit?: ShellExitPolicy;
  closePolicy?: ClosePolicy;
  /** A line over the workspace (the module's). */
  notice(text: string): void;
  /** The place's Pro line over the workspace. */
  proNotice(feature: SessionsProFeature): void;
  /**
   * As many sessions run as the companion allows and some have no view (step 23): the line with the way to the
   * sessions' place; absent, the plain line about the limit.
   */
  tooManyWithoutView?(limit: number, withoutView: number): void;
  /** In `watch`, a new pane waits for the person to choose its session. */
  choose(pane: number): void;
  /** Step 25: the page is hidden — the pump's credit goes back without a timer. */
  hidden?(): boolean;
  /** Step 25: whether a new shell asks the companion for its marks (Pro and the setting); none: never. */
  shellMarks?(): boolean;
  /** Step 25: what the companion said of a shell opened with its marks (whether it takes them). */
  marked?(shell: { title: string; marks: 'on' | 'off' | 'unsupported' }): void;
  /** What the sessions or the panes' bindings changed (the strip of sessions without a view follows). */
  changed(): void;
  /** A shell this page opened (`terminal.open`): where it started is told to the other views (./views.ts). */
  opened?(session: string): void;
  now(): number;
  schedule(task: () => void): void;
  timers: Timers;
  warn?: (what: string, error: unknown) => void;
}

interface Binding {
  pane: number;
  session: string;
  origin: SessionOrigin;
  title: string;
  attachment: string | null;
  handle: AttachHandle | null;
  input: boolean;
  lead: boolean;
  /** Where the stream goes on from when it is attached again (null: from the oldest byte kept). */
  from: number | null;
  /** Why its session is over: the pane's line (null: it runs). */
  ended: PaneEnded | null;
  /** The session had exited when it was attached (it exited while the terminal was closed). */
  exitedWhileClosed: boolean;
  /** The stream was cut with the connection: attached again once it is back. */
  lost: boolean;
  /** Each attach's number: what an older one says is dropped. */
  attempt: number;
}

/** What a closing the page started does once the module says the pane is closed. */
type Closing = 'end' | 'detach' | 'done';

export interface PaneSessions {
  onModuleEvent(event: ModuleEvent): void;
  /** Bytes for the pane's program (keys, IME text): typed only where the pane may type. */
  type(pane: number, bytes: Uint8Array | string): void;
  /** Enter or Esc on a pane whose session is over; true when the pane is such (the key is the line's). */
  endedKey(pane: number, key: string): boolean;
  closePane(pane: number | null, reason: 'close' | 'end'): Promise<void>;
  closeTab(tab: number | null): Promise<void>;
  detachPane(pane: number | null): void;
  reopenClosed(): Promise<void>;
  /** A session without a view, opened in a new tab of the workspace (or the waiting pane of `watch`). */
  openSession(session: TerminalSession, pane?: number): void;
  /** The person did not choose a session for the waiting pane of `watch`. */
  refuse(pane: number): void;
  /** A pane without a session gets a shell (it waited for a session to watch, and the terminal is allowed now). */
  adopt(pane: number): void;
  /**
   * The panes of a layout brought back (the module has them, without `pane-opened`): a session the companion has is
   * attached from the oldest byte it keeps, a gone one is the pane's «no longer running» line, a pane without one gets
   * what a new pane gets once the module has measured it.
   */
  restore(panes: readonly PaneRestore[]): void;
  end(session: string): Promise<void>;
  /** The page itself is about to end the session (the place's End): its panes close without the line about another view. */
  willEnd(session: string): void;
  /** The sessions the companion has that no pane of this workspace shows (worth showing: running or exited with a code). */
  withoutView(): TerminalSession[];
  /** The sessions' state read again now. */
  refresh(): Promise<TerminalState | null>;
  /** The section's position changed. */
  positionChanged(): void;
  /** Whether closing the Chrome tab should be asked about (`beforeunload`). */
  guarded(): boolean;
  /** The pane's binding as the module has it (null: no session). */
  binding(pane: number): PaneBinding | null;
  /** The sessions this workspace's panes show, each with its pane (the sessions' place says «Shown here»). */
  shownHere(): ReadonlyMap<string, number>;
  /** The sessions' state as last read (null: none read yet). */
  lastRead(): TerminalState | null;
  dispose(): void;
}

const SESSION_GONE_LINE: PaneEnded = { kind: 'restart' };

export const startPaneSessions = (deps: SessionsDeps): PaneSessions => {
  const { module, backend } = deps;
  /** Where a shell starts that is not started like another pane's. */
  const home: TerminalStart = deps.home ?? { kind: 'home' };
  const warn = deps.warn ?? (() => undefined);
  const shellExit = deps.shellExit ?? closeOnCleanExit;
  const closePolicy = deps.closePolicy ?? settingWithPro;
  const bindings = new Map<number, Binding>();
  /** Panes the module has (opened and not closed yet). */
  const panes = new Set<number>();
  /** Each pane's grid as the module said it. */
  const grids = new Map<number, { columns: number; lines: number }>();
  /** Panes whose shell is being opened. */
  const opening = new Set<number>();
  /** Panes of a layout brought back without a session: what a new pane gets, once their grid is known. */
  const waiting = new Set<number>();
  /** What the page's own closings do once the pane is closed. */
  const closings = new Map<number, Closing>();
  let attempts = 0;
  let lastState: TerminalState | null = null;
  let reading: Promise<TerminalState | null> | null = null;
  let busyTimer: unknown = null;
  let disposed = false;

  const act = (action: ModuleAction): unknown => {
    try {
      return module.act(action);
    } catch (error) {
      warn(`act ${action.action}`, error);
      return null;
    }
  };

  const refresh = (): Promise<TerminalState | null> => {
    const read = backend.state().then(
      state => {
        if (reading === read) {
          lastState = state;
          deps.changed();
        }
        return state;
      },
      (error: unknown) => {
        warn('read the sessions', error);
        return null;
      },
    );
    reading = read;
    return read;
  };

  const sessionOf = (id: string): TerminalSession | undefined => lastState?.sessions.find(s => s.session === id);
  const busy = (binding: Binding): boolean => !binding.ended && sessionOf(binding.session)?.busy === true;
  const titleOf = (binding: Binding): string => sessionOf(binding.session)?.title || binding.title;

  const pump = createPump({
    module,
    ack: (attachment, bytes) => backend.ack(attachment, bytes),
    // The terminal's answers to the program go only from the view that types into the session and leads it.
    replies: (pane, bytes) => {
      const binding = bindings.get(pane);
      if (binding?.attachment && binding.input && binding.lead && !binding.ended)
        input.send(binding.attachment, bytes, false);
    },
    now: deps.now,
    schedule: deps.schedule,
    timers: deps.timers,
    warn,
    ...(deps.hidden && { hidden: deps.hidden }),
  });

  const byAttachment = (attachment: string): Binding | undefined =>
    [...bindings.values()].find(b => b.attachment === attachment);

  const input = createInput({
    input: (attachment, data) => backend.input(attachment, data),
    maxBytes: () => backend.limits().maxInputBytes,
    timers: deps.timers,
    onStart: attachment => {
      const binding = byAttachment(attachment);
      if (binding) act({ action: 'scrollToBottom', pane: binding.pane });
    },
    onGone: attachment => {
      const binding = byAttachment(attachment);
      if (binding) showEnded(binding, { kind: 'ended' });
    },
    warn,
  });

  const resizer = createResizer({
    send: (pane, columns, lines) => {
      const binding = bindings.get(pane);
      if (!binding?.attachment || !binding.lead || binding.origin !== 'page' || binding.ended) return;
      if (deps.position() !== 'allow') return;
      // `applied: false` (another view leads now): nothing to do.
      backend.resize(binding.attachment, columns, lines).catch(error => warn('resize the session', error));
    },
    now: deps.now,
    timers: deps.timers,
  });

  const bind = (binding: Binding): void => {
    try {
      module.paneBind(binding.pane, {
        session: binding.session,
        origin: binding.origin,
        input: binding.input,
        lead: binding.lead,
        title: binding.title,
      });
    } catch (error) {
      warn('bind the pane', error);
    }
  };

  const showEnded = (binding: Binding, ended: PaneEnded): void => {
    binding.ended = ended;
    try {
      module.paneEnded(binding.pane, ended);
    } catch (error) {
      warn('show the end of the session', error);
    }
    deps.changed();
  };

  /** The stream let go: the pane keeps where it was fed. */
  const release = (binding: Binding): void => {
    const { attachment } = binding;
    if (attachment !== null) {
      binding.from = pump.fed(attachment) ?? binding.from;
      pump.unbind(attachment);
      input.drop(attachment);
    }
    binding.attachment = null;
    binding.handle = null;
  };

  const leadSize = (binding: Binding, size: { columns: number; rows: number } | null): void => {
    const grid = grids.get(binding.pane);
    if (!grid || !binding.lead || binding.origin !== 'page') return;
    if (size && size.columns === grid.columns && size.rows === grid.lines) return;
    resizer.change(binding.pane, grid.columns, grid.lines);
  };

  const onPart = (binding: Binding, attempt: number, part: AttachPart): void => {
    if (binding.attempt !== attempt || bindings.get(binding.pane) !== binding || disposed) return;
    switch (part.kind) {
      case 'start': {
        if (binding.attachment !== null) pump.unbind(binding.attachment);
        // Step 25: attached from the oldest byte kept (a session shown anew, not one the pane was following), what
        // the session wrote before — from `from` to `end` — is a replay: its signals are not told.
        const replayTo = binding.from === null ? part.end : undefined;
        binding.attachment = part.attachment;
        binding.input = part.input;
        binding.lead = part.lead;
        binding.from = part.from;
        binding.lost = false;
        // Bytes between where the pane was fed and the oldest the companion keeps are lost: the pane starts afresh.
        if (part.truncated) module.paneReset(binding.pane);
        pump.bind(binding.pane, part.attachment, part.from, replayTo);
        bind(binding);
        leadSize(binding, part);
        deps.changed();
        return;
      }
      case 'output':
        if (binding.attachment !== null) pump.output(binding.attachment, fromBase64(part.data));
        return;
      case 'skip':
        if (binding.attachment !== null) pump.skip(binding.attachment, part.to);
        return;
      case 'input':
        binding.input = part.input;
        bind(binding);
        return;
      case 'lead':
        binding.lead = part.lead;
        bind(binding);
        leadSize(binding, null);
        return;
      // The module draws the pane's own grid; the program writes for the lead's size.
      case 'resize':
      case 'lagging':
        return;
    }
  };

  const afterEnd = (binding: Binding, end: AttachEnd): void => {
    if (bindings.get(binding.pane) !== binding || disposed) return;
    release(binding);
    switch (end.reason) {
      case 'exited': {
        const code = end.code ?? null;
        if (shellExit({ code, whileClosed: binding.exitedWhileClosed }) === 'close') {
          closings.set(binding.pane, 'done');
          binding.ended = { kind: 'exit', code };
          act({ action: 'closePane', pane: binding.pane });
          // The record of a session that exited goes (the companion keeps exited ones for their last screen).
          if (binding.origin === 'page' && deps.position() === 'allow')
            backend.end(binding.session).catch(error => warn('remove the record of the session', error));
          return;
        }
        showEnded(binding, { kind: 'exit', code });
        if (binding.exitedWhileClosed)
          deps.notice(TERMINAL_TEXT.sessions.exitedWhileClosed(titleOf(binding), code ?? 0));
        return;
      }
      case 'position':
        showEnded(binding, { kind: 'off' });
        return;
      case 'ended':
        endedElsewhere(binding);
        return;
      case 'dropped':
        showEnded(binding, { kind: 'ended' });
    }
  };

  /** Sessions this page ends itself (the place's End): their panes close without the line about another view. */
  const endingHere = new Set<string>();

  /**
   * The stream says the session was ended. On purpose (End in another view, `devtab terminal end`, the menu bar) its
   * panes close here too, as after a clean exit, with a line saying so when the end came from elsewhere — one session,
   * many views (specs/project-panels.md in the docs). The companion stopping ends its streams the same way: the state
   * read now fails then, and the pane keeps its line.
   */
  const endedElsewhere = (binding: Binding): void => {
    const here = endingHere.delete(binding.session);
    backend.state().then(
      state => {
        if (bindings.get(binding.pane) !== binding || disposed || binding.ended) return;
        const still = state.sessions.some(s => s.session === binding.session && s.state === 'running');
        if (still || shellExit({ code: null, whileClosed: false, ended: true }) !== 'close') {
          showEnded(binding, { kind: 'ended' });
          return;
        }
        closings.set(binding.pane, 'done');
        binding.ended = { kind: 'ended' };
        act({ action: 'closePane', pane: binding.pane });
        if (!here) deps.notice(TERMINAL_TEXT.sessions.endedElsewhere(titleOf(binding)));
      },
      () => {
        if (bindings.get(binding.pane) === binding && !disposed && !binding.ended)
          showEnded(binding, { kind: 'ended' });
      },
    );
  };

  const onError = (binding: Binding, attempt: number, error: unknown): void => {
    if (binding.attempt !== attempt || bindings.get(binding.pane) !== binding || disposed) return;
    // A cancel the page did not make (its own comes with a new attempt): the worker's lease was dropped by the
    // companion (step 23, src/background/companion/lease.ts) — the stream is attached again from where it was fed, as
    // after a cut connection.
    if (isCompanionError(error, 'cancelled')) {
      release(binding);
      attach(binding);
      return;
    }
    release(binding);
    // Only a lost connection is tried again: a session gone is not asked for at the next status.
    binding.lost = false;
    if (isCompanionError(error, 'session-gone')) showEnded(binding, SESSION_GONE_LINE);
    else if (isCompanionError(error, 'terminal-not-allowed')) showEnded(binding, { kind: 'off' });
    else if (isCompanionError(error, 'not-running')) {
      // The connection went: the stream is attached again once it is back (at once while it reconnects).
      binding.lost = true;
      if (error.data?.['interrupted'] === true) attach(binding);
    } else {
      warn('follow the session', error);
      showEnded(binding, { kind: 'ended' });
    }
  };

  const attach = (binding: Binding): void => {
    const attempt = ++attempts;
    binding.attempt = attempt;
    const handle = backend.attach(binding.session, binding.from, part => onPart(binding, attempt, part));
    binding.handle = handle;
    handle.done.then(
      end => {
        if (binding.attempt !== attempt) return;
        // What was sent before the end is fed first: the last screen, then the line.
        const { attachment } = binding;
        if (attachment === null) afterEnd(binding, end);
        else pump.drain(attachment, () => afterEnd(binding, end));
      },
      (error: unknown) => onError(binding, attempt, error),
    );
  };

  const bindPane = (
    pane: number,
    session: string,
    meta: { origin: SessionOrigin; title: string; exitedWhileClosed: boolean },
  ): void => {
    const binding: Binding = {
      pane,
      session,
      origin: meta.origin,
      title: meta.title,
      attachment: null,
      handle: null,
      input: false,
      lead: false,
      from: null,
      ended: null,
      exitedWhileClosed: meta.exitedWhileClosed,
      lost: false,
      attempt: 0,
    };
    bindings.set(pane, binding);
    attach(binding);
    deps.changed();
  };

  /** Lets the pane's stream go (the session goes on). */
  const letGo = (binding: Binding): void => {
    binding.attempt = ++attempts;
    binding.handle?.detach();
    release(binding);
  };

  const failedToOpen = (pane: number, error: unknown, start: TerminalStart): void => {
    if (isCompanionError(error, 'session-gone') && start.kind === 'like') {
      // The pane it was split from has no session any more: the home folder.
      openShell(pane, home);
      return;
    }
    if (start.kind === 'project' && isCompanionError(error, 'not-found')) {
      // The project's folder is gone (the project removed, its folder moved): the home folder, said once.
      deps.notice(TERMINAL_TEXT.sessions.projectGone);
      openShell(pane, { kind: 'home' });
      return;
    }
    if (isCompanionError(error, 'too-many-sessions')) {
      const said = error.data?.['limit'];
      const limit = typeof said === 'number' ? said : backend.limits().maxSessions;
      const withoutView = error.data?.['withoutView'];
      // Some of them have no view (step 23): the line says so and leads to the sessions' place.
      if (typeof withoutView === 'number' && withoutView > 0 && deps.tooManyWithoutView)
        deps.tooManyWithoutView(limit, withoutView);
      else deps.notice(TERMINAL_TEXT.sessions.tooMany(limit));
    } else if (isCompanionError(error, 'pty-failed')) deps.notice(TERMINAL_TEXT.sessions.ptyFailed);
    // `terminal-not-allowed`: the section changes its state on the event; the pane goes either way.
    else if (!isCompanionError(error, 'terminal-not-allowed')) warn('open a shell', error);
    if (panes.has(pane) && !bindings.has(pane)) {
      closings.set(pane, 'done');
      act({ action: 'closePane', pane });
    }
  };

  const openShell = (pane: number, start: TerminalStart, then?: () => void): void => {
    const grid = grids.get(pane);
    if (!grid || opening.has(pane)) return;
    opening.add(pane);
    const shellMarks = deps.shellMarks?.() === true;
    backend.open(grid.columns, grid.lines, start, deps.background(), shellMarks ? { shellMarks } : undefined).then(
      ({ session, title, marks }) => {
        opening.delete(pane);
        if (shellMarks && marks) deps.marked?.({ title, marks });
        if (disposed || !panes.has(pane) || (bindings.has(pane) && !bindings.get(pane)!.ended)) {
          // The pane went (or found a session) while the shell started: nobody saw it, it ends.
          backend.end(session).catch(error => warn('end a shell nobody sees', error));
          return;
        }
        const old = bindings.get(pane);
        if (old) letGo(old);
        bindPane(pane, session, { origin: 'page', title, exitedWhileClosed: false });
        deps.opened?.(session);
        then?.();
      },
      (error: unknown) => {
        opening.delete(pane);
        failedToOpen(pane, error, start);
      },
    );
  };

  const startOf = (start: { kind: 'home' } | { kind: 'like'; pane: number }): TerminalStart => {
    if (start.kind === 'home') return home;
    const like = bindings.get(start.pane);
    return like && !like.ended ? { kind: 'like', session: like.session } : home;
  };

  /** A new shell in a pane whose session is over (its line's Enter, or a click on it). */
  const restart = (pane: number): void => {
    const old = bindings.get(pane);
    if (!old?.ended || old.ended.kind === 'off' || deps.position() !== 'allow') return;
    const { session, origin, ended } = old;
    openShell(pane, home, () => {
      try {
        module.paneEnded(pane, null);
      } catch (error) {
        warn('take the line away', error);
      }
      // The exited session's record goes with its pane's new shell.
      if (origin === 'page' && ended.kind === 'exit')
        backend.end(session).catch(error => warn('remove the record of the session', error));
    });
  };

  /** A new pane's due: a shell while the terminal is allowed, the choice of a session while it only watches. */
  const fresh = (pane: number, start: TerminalStart): void => {
    const position = deps.position();
    if (position === 'allow') openShell(pane, start);
    else if (position === 'watch') deps.choose(pane);
  };

  const paneClosed = (pane: number): void => {
    panes.delete(pane);
    grids.delete(pane);
    waiting.delete(pane);
    resizer.forget(pane);
    const closing = closings.get(pane);
    closings.delete(pane);
    const binding = bindings.get(pane);
    if (!binding) return;
    bindings.delete(pane);
    letGo(binding);
    deps.changed();
    if (closing === 'done') return;
    const page = binding.origin === 'page' && deps.position() === 'allow';
    if (binding.ended) {
      // A session that exited: its record goes with its pane.
      if (page && binding.ended.kind === 'exit')
        backend.end(binding.session).catch(error => warn('remove the record of the session', error));
      return;
    }
    if (closing === 'end') {
      if (page) backend.end(binding.session).catch(error => warn('end the session', error));
      return;
    }
    // Closed by the page's `detach`, or by the module with no word from the page: the session stays.
    if (closing === undefined && policy() === 'keep')
      deps.closed.push({ sessions: [binding.session], kind: 'pane', title: titleOf(binding) });
  };

  const policy = (): TerminalSettings['whenClosed'] =>
    closePolicy({ whenClosed: deps.settings().whenClosed, keepOnClose: deps.edition().terminalKeepOnClose });

  const workspace = (): WorkspaceState | null => {
    try {
      return module.state();
    } catch (error) {
      warn('read the workspace', error);
      return null;
    }
  };

  /**
   * Closes panes (a pane, or a tab's): while the terminal only watches, or `keep` is in force for a closing, the
   * sessions stay (kept in the stack of closed terminals with Pro); else the page's sessions end — after the question
   * when a program runs in one of them and `confirmClose` is on.
   */
  const close = async (
    closed: number[],
    kind: 'pane' | 'tab',
    reason: 'close' | 'end',
    closeThem: () => void,
  ): Promise<void> => {
    const live = closed.flatMap(pane => {
      const binding = bindings.get(pane);
      return binding && !binding.ended ? [binding] : [];
    });
    const keep = reason === 'close' && policy() === 'keep';
    if (deps.position() !== 'allow' || keep) {
      for (const pane of closed) closings.set(pane, 'detach');
      if (keep && live.length > 0)
        deps.closed.push({
          sessions: live.map(b => b.session),
          kind,
          title:
            live.length === 1
              ? titleOf(live[0]!)
              : (workspace()?.tabs.find(t => t.panes.includes(closed[0]!))?.title ?? ''),
        });
      closeThem();
      return;
    }
    const running = live.filter(b => b.origin === 'page' && busy(b));
    if (running.length > 0 && deps.settings().confirmClose) {
      const yes = await deps.question.ask(questionOf(running.map(b => ({ title: titleOf(b) }))));
      if (!yes || disposed) return;
    }
    const still = closed.filter(pane => panes.has(pane));
    if (still.length === 0) return;
    for (const pane of still) closings.set(pane, 'end');
    closeThem();
  };

  const focused = (pane: number | null): number | null => pane ?? workspace()?.focusedPane ?? null;

  const typeInto = (pane: number, data: Uint8Array | string, typed: boolean): void => {
    const binding = bindings.get(pane);
    if (!binding?.attachment || binding.ended || !binding.input || binding.origin !== 'page') return;
    if (deps.position() !== 'allow') return;
    const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
    input.send(binding.attachment, bytes, typed);
    if (typed && (bytes.includes(13) || bytes.includes(3))) busySoon();
  };

  const busySoon = (): void => {
    if (busyTimer !== null) return;
    busyTimer = deps.timers.setTimeout(() => {
      busyTimer = null;
      void refresh();
    }, BUSY_REFRESH_DELAY_MS);
  };

  const closePane = async (pane: number | null, reason: 'close' | 'end'): Promise<void> => {
    const target = focused(pane);
    if (target === null || !panes.has(target)) return;
    await close([target], 'pane', reason, () => act({ action: 'closePane', pane: target }));
  };

  const closeTab = async (tab: number | null): Promise<void> => {
    const state = workspace();
    if (!state) return;
    const found = tab === null ? state.tabs[state.activeTab] : state.tabs.find(t => t.tab === tab);
    if (!found) return;
    await close([...found.panes], 'tab', 'close', () => act({ action: 'closeTab', tab: found.tab }));
  };

  const undoChanged = backend.onChanged(() => void refresh());
  const undoConnection = backend.onConnection(status => {
    if (!companionServes(status.state) || status.connecting) return;
    for (const binding of bindings.values()) if (binding.lost && binding.handle === null) attach(binding);
  });
  void refresh();

  return {
    onModuleEvent(event) {
      if (disposed) return;
      switch (event.name) {
        case 'pane-opened': {
          const { pane, columns, lines, start } = event.detail;
          panes.add(pane);
          grids.set(pane, { columns, lines });
          waiting.delete(pane);
          const bound = bindings.get(pane);
          if (bound) {
            // A pane the page gave a session itself (reopened, opened from the list): its size, if it leads.
            leadSize(bound, sessionOf(bound.session) ?? null);
            return;
          }
          fresh(pane, startOf(start));
          return;
        }
        case 'pane-resize': {
          const { pane, columns, lines } = event.detail;
          grids.set(pane, { columns, lines });
          if (bindings.has(pane)) resizer.change(pane, columns, lines);
          else if (waiting.delete(pane)) fresh(pane, home);
          return;
        }
        case 'pane-closed':
          paneClosed(event.detail.pane);
          return;
        case 'pane-close-request':
          void closePane(event.detail.pane, 'close');
          return;
        case 'tab-close-request':
          void closeTab(event.detail.tab);
          return;
        case 'pane-restart':
          restart(event.detail.pane);
          return;
        case 'pane-input':
          // The mouse's reports for the program.
          typeInto(event.detail.pane, fromBase64(event.detail.bytes), false);
          return;
        case 'pane-title': {
          const binding = bindings.get(event.detail.pane);
          if (binding) binding.title = event.detail.title || binding.title;
          return;
        }
        default:
          return;
      }
    },
    type: (pane, bytes) => typeInto(pane, bytes, true),
    endedKey(pane, key) {
      const binding = bindings.get(pane);
      if (!binding?.ended) return false;
      if (key === 'Enter') restart(pane);
      else if (key === 'Escape') act({ action: 'closePane', pane });
      return true;
    },
    closePane,
    closeTab,
    detachPane(pane) {
      if (!deps.edition().terminalKeepOnClose) {
        deps.proNotice('terminalKeepOnClose');
        return;
      }
      const target = focused(pane);
      if (target === null || !panes.has(target)) return;
      const binding = bindings.get(target);
      closings.set(target, 'detach');
      if (binding && !binding.ended)
        deps.closed.push({ sessions: [binding.session], kind: 'pane', title: titleOf(binding) });
      act({ action: 'closePane', pane: target });
    },
    async reopenClosed() {
      if (!deps.edition().terminalKeepOnClose) {
        deps.proNotice('terminalKeepOnClose');
        return;
      }
      const state = await refresh();
      if (!state || disposed) return;
      for (let entry = deps.closed.pop(); entry; entry = deps.closed.pop()) {
        const sessions = reopenable(entry, state).filter(
          s => ![...bindings.values()].some(b => b.session === s.session),
        );
        if (sessions.length === 0) continue;
        sessions.forEach((session, index) => {
          const answer = act(index === 0 ? { action: 'newTab' } : { action: 'split', direction: 'right' }) as {
            pane?: number | null;
          } | null;
          const pane = answer?.pane;
          if (typeof pane !== 'number') return;
          panes.add(pane);
          bindPane(pane, session.session, {
            origin: session.origin,
            title: session.title,
            exitedWhileClosed: session.state === 'exited',
          });
        });
        return;
      }
      deps.notice(TERMINAL_TEXT.sessions.nothingToReopen);
    },
    openSession(session, pane) {
      if (bindings.has(pane ?? -1) || [...bindings.values()].some(b => b.session === session.session)) return;
      // Free: a session of the page that no tab shows is not brought back (that is Pro's restoring).
      if (!deps.edition().terminalRestoreAfterClose && session.origin === 'page' && session.viewers === 0) {
        deps.proNotice('terminalRestoreAfterClose');
        return;
      }
      let target = pane;
      if (target === undefined) {
        const answer = act({ action: 'newTab' }) as { pane?: number | null } | null;
        if (typeof answer?.pane !== 'number') return;
        target = answer.pane;
      }
      panes.add(target);
      bindPane(target, session.session, {
        origin: session.origin,
        title: session.title,
        exitedWhileClosed: session.state === 'exited',
      });
    },
    refuse(pane) {
      if (bindings.has(pane) || !panes.has(pane)) return;
      closings.set(pane, 'done');
      act({ action: 'closePane', pane });
    },
    adopt(pane) {
      if (bindings.has(pane) || !panes.has(pane) || deps.position() !== 'allow') return;
      openShell(pane, home);
    },
    restore(restored) {
      for (const item of restored) {
        if (bindings.has(item.pane)) continue;
        panes.add(item.pane);
        switch (item.kind) {
          case 'attach':
            bindPane(item.pane, item.session.session, {
              origin: item.session.origin,
              title: item.title || item.session.title,
              exitedWhileClosed: item.session.state === 'exited',
            });
            break;
          case 'gone': {
            // No stream: the pane keeps the layout's title and the line; Enter there opens a new shell.
            const binding: Binding = {
              pane: item.pane,
              session: item.session,
              origin: 'page',
              title: item.title ?? '',
              attachment: null,
              handle: null,
              input: true,
              lead: false,
              from: null,
              ended: null,
              exitedWhileClosed: false,
              lost: false,
              attempt: ++attempts,
            };
            bindings.set(item.pane, binding);
            bind(binding);
            showEnded(binding, SESSION_GONE_LINE);
            break;
          }
          case 'fresh':
            if (grids.has(item.pane)) fresh(item.pane, home);
            else waiting.add(item.pane);
        }
      }
    },
    willEnd(session) {
      endingHere.add(session);
    },
    async end(session) {
      if (deps.position() !== 'allow') return;
      endingHere.add(session);
      try {
        await backend.end(session);
      } catch (error) {
        warn('end the session', error);
      }
      await refresh();
    },
    withoutView() {
      const shown = new Set([...bindings.values()].map(b => b.session));
      return (lastState?.sessions ?? []).filter(
        s => !shown.has(s.session) && (s.state === 'running' || typeof s.code === 'number'),
      );
    },
    refresh,
    positionChanged() {
      void refresh();
      for (const binding of bindings.values()) if (binding.lost && binding.handle === null) attach(binding);
    },
    guarded() {
      if (deps.position() !== 'allow' || policy() !== 'end' || !deps.settings().confirmClose) return false;
      return [...bindings.values()].some(b => b.origin === 'page' && busy(b));
    },
    binding(pane) {
      const binding = bindings.get(pane);
      return binding
        ? {
            session: binding.session,
            origin: binding.origin,
            input: binding.input,
            lead: binding.lead,
            title: binding.title,
          }
        : null;
    },
    shownHere: () => new Map([...bindings.values()].map(b => [b.session, b.pane])),
    lastRead: () => lastState,
    dispose() {
      disposed = true;
      undoChanged();
      undoConnection();
      for (const binding of bindings.values()) letGo(binding);
      bindings.clear();
      pump.dispose();
      input.dispose();
      resizer.dispose();
      if (busyTimer !== null) deps.timers.clearTimeout(busyTimer);
    },
  };
};
