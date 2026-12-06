/**
 * The terminal's attention (step 25, Pro: the edition's `terminalAttention`): what the module read in the panes' output
 * (`pane-signal`, before the core: crates/terminal-core/src/signals.rs) becomes the panes' marks and, when the policy
 * says so (seam `AttentionPolicy`, ./policy.ts), a message in each channel that is on (seam `AttentionChannel`,
 * ./channels/).
 *
 *   marks     each pane's (the module's `pane_marks`, drawn on its tab and over the pane): the mark of attention (an
 *             event told while the pane was not in view — seam `AttentionView`, ./view.ts — until it is), the program's
 *             state (working, waiting: until it changes; the shell's prompt ends it), its progress (until removed or
 *             the prompt), the line over the pane (the event's words, until the person types in the pane or a command
 *             starts) and whether the terminal is muted. The setting «Mark terminals…» off sends only the last. Every
 *             pane of the workspace gets its marks, empty ones too: the module offers «Mute notifications» in the menu
 *             of a pane it has marks for (and so not in the free edition, where it gets none).
 *   count     the panes with a mark of attention, a muted one not counted: to the Chrome tab's title and the toolbar
 *             button (their channels).
 *   muted     «Mute notifications» (the pane's menu, the action `terminal:mute`): only the marks; no message, no
 *             system notification, no sound, no count. Kept in the layout (`LayoutNode.muted`).
 *
 * In the free edition nothing of it runs: the module's marks of step 11 stay (the dot, the bell), `pane_marks` is never
 * called, no channel is told, muting says in one quiet line that it is Pro's. The words never reach the log.
 */
import { pageWords, paneLine, systemWords } from './words';
import type { AttentionChannels, AttentionNotice, ChannelName } from './channels/types';
import type { AttentionEvent, AttentionKind, AttentionPolicy } from './policy';
import type { TerminalAttentionSettings } from './settings';
import type { AttentionSurroundings, AttentionView } from './view';
import type { ModuleAction, ModuleEvent, PaneMarks, PaneSignal, WorkspaceState } from '@extension/terminal-wasm';

/** What the attention needs of the module. */
export interface AttentionModule {
  paneMarks(pane: number, marks: PaneMarks | null): void;
  state(): WorkspaceState;
  act(action: ModuleAction): unknown;
}

export interface AttentionDeps {
  module: AttentionModule;
  /** Whether the edition in force has it (read at each use). */
  pro(): boolean;
  settings(): TerminalAttentionSettings;
  view: AttentionView;
  policy: AttentionPolicy;
  channels: AttentionChannels;
  around(): AttentionSurroundings;
  /** The pane's session (null: none bound) and the name the words say: the tab's manual name, else the session's. */
  paneInfo(pane: number): { session: string | null; program: string };
  /** The Chrome tab of the terminal comes to the front and the main page shows the section. */
  front(): void;
  /** A line over the workspace: muted, unmuted (a sentence), or the Pro notice (free). */
  notice(text: string): void;
  proNotice(): void;
  /** Words of the lines (the catalogue's). */
  mutedWords: { muted: () => string; unmuted: () => string };
  /** A pane's muting changed (the layout keeps it). */
  mutedChanged?(): void;
  /** The wall clock: since when a mark waits. */
  clock(): number;
  warn?: (what: string, error: unknown) => void;
}

export interface Attention {
  onModuleEvent(event: ModuleEvent): void;
  /** The section shown or hidden, the page seen or not, the window's focus: the marks of panes now in view go. */
  surroundingsChanged(): void;
  /** The settings or the edition changed: the marks and the counts follow. */
  refresh(): void;
  /** Mutes or unmutes the pane (the focused one when absent). */
  toggleMute(pane?: number): void;
  muted(pane: number): boolean;
  /** Panes of a layout brought back that were muted. */
  restoreMuted(panes: readonly number[]): void;
  /** Selects the pane and brings the terminal to the front (a «Go to terminal», a click on a system notification). */
  reveal(pane: number): void;
  /** The person typed or clicked in the terminal: the sound wakes. */
  gesture(): void;
  dispose(): void;
}

interface PaneState {
  attention: PaneMarks['attention'];
  /** When its mark of attention came (the wall clock); null without one. */
  since: number | null;
  status: PaneMarks['status'];
  /** The last state a `status` signal said (null: none, or it ended). */
  lastStatus: Extract<PaneSignal, { kind: 'status' }>['state'] | null;
  progress: PaneMarks['progress'];
  line: string | null;
  muted: boolean;
}

const MARK: Readonly<Record<AttentionKind, NonNullable<PaneMarks['attention']>>> = {
  waiting: 'waiting',
  finished: 'finished',
  failed: 'failed',
  message: 'message',
};

/** Which setting turns each channel on. */
const ON: Readonly<Record<ChannelName, (settings: TerminalAttentionSettings) => boolean>> = {
  title: s => s.title,
  badge: s => s.badge,
  toast: s => s.toast,
  chrome: s => s.chrome,
  companion: s => s.companion,
  sound: s => s.sound !== 'off',
};
const NAMES = Object.keys(ON) as ChannelName[];

export const startAttention = (deps: AttentionDeps): Attention => {
  const warn = deps.warn ?? (() => undefined);
  const panes = new Map<number, PaneState>();
  /** What each pane's marks were last sent as (a key), so the same is not sent again. */
  const sent = new Map<number, string>();
  /** The count each counting channel was told last (-1: not yet). */
  const told: Partial<Record<ChannelName, number>> = {};
  let disposed = false;

  const stateOf = (pane: number): PaneState => {
    let found = panes.get(pane);
    if (!found) {
      found = {
        attention: null,
        since: null,
        status: null,
        lastStatus: null,
        progress: null,
        line: null,
        muted: false,
      };
      panes.set(pane, found);
    }
    return found;
  };

  const workspace = (): WorkspaceState | null => {
    try {
      return deps.module.state();
    } catch (error) {
      warn('read the workspace', error);
      return null;
    }
  };

  const channel = (name: ChannelName) => (ON[name](deps.settings()) ? deps.channels[name] : undefined);

  const marksOf = (state: PaneState | undefined): PaneMarks => {
    const all = deps.settings().marks;
    return {
      attention: all && state ? state.attention : null,
      status: all && state ? state.status : null,
      progress: all && state ? state.progress : null,
      line: all && state ? state.line : null,
      muted: state?.muted ?? false,
    };
  };

  const push = (pane: number): void => {
    if (!deps.pro()) return;
    const marks = marksOf(panes.get(pane));
    const key = JSON.stringify(marks);
    if (sent.get(pane) === key) return;
    try {
      deps.module.paneMarks(pane, marks);
      sent.set(pane, key);
    } catch (error) {
      warn('mark the pane', error);
    }
  };

  /** Every pane of the workspace has its marks (a layout brought back opens its panes without an event). */
  const markAll = (ws: WorkspaceState | null): void => {
    if (!ws) return;
    for (const tab of ws.tabs) for (const pane of tab.panes) if (!sent.has(pane)) push(pane);
  };

  const recount = (): void => {
    let count = 0;
    let since: number | null = null;
    if (deps.pro())
      for (const state of panes.values())
        if (state.attention && !state.muted) {
          count++;
          if (state.since !== null && (since === null || state.since < since)) since = state.since;
        }
    for (const name of ['title', 'badge'] as const) {
      const target = channel(name);
      const wanted = target ? count : 0;
      if (told[name] === wanted) continue;
      // A channel turned off is told 0 once, then nothing.
      const to = deps.channels[name];
      if (!to?.count) continue;
      told[name] = wanted;
      try {
        to.count(wanted, wanted > 0 ? since : null);
      } catch (error) {
        warn(`tell the count (${name})`, error);
      }
    }
  };

  const each = (run: (name: ChannelName) => void): void => {
    for (const name of NAMES)
      try {
        run(name);
      } catch (error) {
        warn(`tell the channel ${name}`, error);
      }
  };

  const inView = (pane: number, ws: WorkspaceState | null = workspace()): boolean =>
    !!ws && deps.view.inView(pane, deps.around(), ws);

  const seen = (pane: number): void => each(name => deps.channels[name]?.seen?.(pane));

  const tell = (pane: number, event: AttentionEvent): void => {
    const state = stateOf(pane);
    const { session, program } = deps.paneInfo(pane);
    state.line = paneLine(event, program);
    if (!inView(pane)) {
      state.attention = MARK[event.kind];
      state.since ??= deps.clock();
    }
    if (state.muted) return;
    const settings = deps.settings();
    const notice: AttentionNotice = {
      pane,
      session,
      event,
      program,
      page: pageWords(event, program),
      system: systemWords(event, program, settings.text),
    };
    each(name => channel(name)?.tell?.(notice));
  };

  const onSignal = (pane: number, signal: PaneSignal): void => {
    const state = stateOf(pane);
    const ws = workspace();
    const decided = deps.policy.decide(signal, {
      inView: inView(pane, ws),
      focused: deps.around().focused,
      settings: deps.settings(),
      lastStatus: state.lastStatus,
    });
    switch (signal.kind) {
      case 'prompt':
        state.status = null;
        state.lastStatus = null;
        state.progress = null;
        break;
      case 'running':
        state.line = null;
        break;
      case 'status':
        state.lastStatus = signal.state === 'clear' || signal.state === 'idle' ? null : signal.state;
        state.status = signal.state === 'working' ? 'working' : signal.state === 'blocked' ? 'waiting' : null;
        if (signal.progress !== null) state.progress = { state: 'set', percent: signal.progress };
        else if (signal.state === 'clear') state.progress = null;
        if (signal.state !== 'blocked' && state.attention === 'waiting' && state.line !== null) state.line = null;
        break;
      case 'progress':
        state.progress = signal.state === 'remove' ? null : { state: signal.state, percent: signal.percent };
        break;
      default:
        break;
    }
    if (decided) tell(pane, decided);
    push(pane);
    recount();
  };

  const surroundingsChanged = (): void => {
    if (!deps.pro()) return;
    const ws = workspace();
    markAll(ws);
    for (const [pane, state] of panes) {
      if (!state.attention || !inView(pane, ws)) continue;
      state.attention = null;
      state.since = null;
      seen(pane);
      push(pane);
    }
    recount();
  };

  const act = (action: ModuleAction): void => {
    try {
      deps.module.act(action);
    } catch (error) {
      warn(`act ${action.action}`, error);
    }
  };

  const toggleMute = (target?: number): void => {
    if (!deps.pro()) {
      deps.proNotice();
      return;
    }
    const pane = target ?? workspace()?.focusedPane ?? null;
    if (pane === null) return;
    const state = stateOf(pane);
    state.muted = !state.muted;
    if (state.muted) seen(pane);
    push(pane);
    recount();
    deps.notice(state.muted ? deps.mutedWords.muted() : deps.mutedWords.unmuted());
    deps.mutedChanged?.();
  };

  if (deps.pro()) markAll(workspace());

  return {
    onModuleEvent(event) {
      if (disposed) return;
      switch (event.name) {
        case 'pane-signal':
          if (deps.pro()) onSignal(event.detail.pane, event.detail.signal);
          return;
        case 'bell':
          if (deps.pro() && !panes.get(event.detail.pane)?.muted) channel('sound')?.bell?.(event.detail.pane);
          return;
        case 'pane-input': {
          const state = panes.get(event.detail.pane);
          if (state?.line) {
            state.line = null;
            push(event.detail.pane);
          }
          return;
        }
        case 'pane-mute-request':
          toggleMute(event.detail.pane);
          return;
        case 'pane-opened':
          push(event.detail.pane);
          return;
        case 'pane-closed': {
          const { pane } = event.detail;
          sent.delete(pane);
          if (!panes.has(pane)) return;
          seen(pane);
          panes.delete(pane);
          recount();
          return;
        }
        case 'focus-changed':
        case 'layout-changed':
          surroundingsChanged();
          return;
        default:
          return;
      }
    },
    surroundingsChanged,
    refresh() {
      if (!deps.pro()) {
        // The edition left it: every mark goes, the counts go to 0.
        for (const pane of [...sent.keys()])
          try {
            deps.module.paneMarks(pane, null);
          } catch (error) {
            warn('take the marks away', error);
          }
        sent.clear();
        for (const pane of panes.keys()) seen(pane);
      } else {
        for (const pane of panes.keys()) push(pane);
        markAll(workspace());
      }
      recount();
    },
    toggleMute,
    muted: pane => panes.get(pane)?.muted ?? false,
    restoreMuted(list) {
      for (const pane of list) stateOf(pane).muted = true;
      for (const pane of list) push(pane);
    },
    reveal(pane) {
      const ws = workspace();
      const index = ws?.tabs.findIndex(tab => tab.panes.includes(pane)) ?? -1;
      if (!ws || index < 0) return;
      if (index !== ws.activeTab) act({ action: 'selectTab', index });
      act({ action: 'focusPane', pane });
      deps.front();
      surroundingsChanged();
    },
    gesture() {
      if (deps.pro()) (deps.channels.sound as { wake?: () => void } | undefined)?.wake?.();
    },
    dispose() {
      disposed = true;
      for (const name of NAMES) deps.channels[name]?.dispose?.();
    },
  };
};
