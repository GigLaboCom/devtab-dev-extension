/**
 * The terminal page as the Terminal section's iframe: it follows the companion's terminal (./sectionState.ts) and
 * shows the section's state (./standIn.tsx), loads the module only for the workspace — `watch` and `allow`; in the other
 * states the page is its DOM alone, and a module once loaded stays (`allow → off → allow` loads it once) — and speaks
 * with the section over shared/terminalProtocol.ts: it says what it learned (`terminal/seen`, also kept in
 * chrome.storage.local as `terminalLastSeen` for the sidebar of every page), hands up the main page's keys
 * (`terminal/shortcut`), asks to go to Projects (`terminal/navigate`) and for the main page's onboardings — the
 * companion's from «Set up the companion», the terminal's introduction again from the help (`terminal/onboarding`) —,
 * takes the keyboard when the section opens (`terminal/focus`; with `open`, the introduction's «Open the terminal», an
 * empty allowed workspace gets a new terminal first), selects the tab the address names (`terminal/route`; a tab chosen in the workspace goes back the
 * same way) and runs the terminal's commands the section sends (`terminal/command`).
 *
 * Once the module is there the workspace's panes get their sessions (./sessions.ts) and the keyboard is the
 * terminal's (./keyboard.ts): the terminal's actions, the prefix, the program's keys. Over the workspace the page draws
 * the strip and the list of sessions without a view and, while it only watches, the choice of a new pane's session
 * (./withoutView.tsx), the question before sessions end (./closing.ts), and a line of its own for what the module
 * cannot draw (a Pro notice). An empty workspace shows «New terminal». The settings (./settings.ts) reach the module as
 * they change. The clipboard (./clipboard.ts) copies with the keys and for the module, pastes from the browser's paste
 * event and from the menu; the browser's context menu never opens on the page. The links of the output (./links.ts,
 * step 21): the gesture's modifiers go to the module, its probes and opens to the companion and to Chrome's tabs.
 *
 * The layout between visits (./layout/): the page holds its Chrome tab's workspace from the start; when the workspace
 * is first shown its layout comes back before the module's first events reach the sessions (they wait), and from then
 * on it is kept as it changes; the layout's lines go over the workspace (./layout/lines.tsx).
 *
 * The sessions' place (step 23, ./sessionsPlace.tsx): in place of the workspace while the terminal watches or is
 * allowed — opened by the action `terminal:sessions`, «All sessions» under the list of sessions without a view, the
 * line about the limit, or the address (`terminal/route` with `place`; a page opened on it, `#sessions`, starts its
 * workspace only once the person leaves the place, so the sessions a closed tab left show as without a view, not taken
 * back by the layout). It reads the companion's state itself while it is open; the keyboard is not the terminal's then.
 *
 * A program that wants attention or has finished (step 25, Pro: the edition's `terminalAttention`): what the module
 * reads in the output becomes the panes' marks and a message in each channel that is on (./attention/attention.ts);
 * the main page says whether the section is shown (`terminal/shown`), the page sees whether it is seen and focused,
 * «Mute notifications» is the action `terminal:mute` and the pane's menu, and a notification's «Go to terminal» or a
 * click on a system notification selects the pane. Everything it touches comes in `SectionDeps`, so a test gives fakes.
 *
 * The terminal's help (./help/): the cheat sheet, the toolbar at the right of the tab strip with its actions menu, the
 * page's items of a pane's menu, the first line about the help's keys and a tab's new name. Its items run the
 * registry's actions here, as their keys do; the section runs `help` and `rename-tab` through it.
 */
import { startAttention } from './attention/attention';
import { badgeChannel } from './attention/channels/badge';
import { chromeChannel } from './attention/channels/chrome';
import { companionChannel } from './attention/channels/companion';
import { soundChannel } from './attention/channels/sound';
import { titleChannel } from './attention/channels/title';
import { toastChannel } from './attention/channels/toast';
import { cancelContextMenus, startTerminalClipboard } from './clipboard';
import { dialogQuestion, guardUnload } from './closing';
import { startHelp } from './help';
import { startKeyboard } from './keyboard';
import { runTerminalAction } from './keys/run';
import { renewWorkspace, tabWorkspace } from './layout/holders';
import { LayoutLines } from './layout/lines';
import { startLayoutMemory } from './layout/memory';
import { startLinkGesture, startPageLinks } from './links';
import { channelTask } from './pump';
import { closedStack } from './reopen';
import { followSection, lastSeenOf, WORKSPACE_KINDS } from './sectionState';
import { startPaneSessions } from './sessions';
import { SessionsPlace } from './sessionsPlace';
import { DEFAULT_TERMINAL_SETTINGS, FONT_SIZE_DEFAULT, FONT_SIZE_MAX, FONT_SIZE_MIN } from './settings';
import { SectionView } from './standIn';
import { TERMINAL_TEXT } from './text';
import { WithoutView } from './withoutView';
import { richText } from '../app/start/richText';
import { ProNotice, ProNoticeProvider, proNoticeEnvironment } from '../proNotice/ProNotice';
import { NoGraphicsError } from '../shared/graphics';
import { chordOf, sameChord } from '../shared/keys';
import { isToTerminal } from '../shared/terminalProtocol';
import { behindModal } from '../viewer/focusGuard';
import { useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import type { Edition } from '../edition/edition';
import type { ConnectionStatus } from '../projects/backend';
import type { Toasts } from '../shared/attentionToasts';
import type { ToastNotice } from '../shared/attentionWire';
import type { KeyChord } from '../shared/keys';
import type { FromTerminal, TerminalLastSeen } from '../shared/terminalProtocol';
import type { Attention } from './attention/attention';
import type { NotificationApi } from './attention/channels/chrome';
import type { AudioApi } from './attention/channels/sound';
import type { AttentionBroadcastChannel } from './attention/channels/toast';
import type { AttentionChannels } from './attention/channels/types';
import type { AttentionPolicy } from './attention/policy';
import type { TerminalNoticesSeen } from './attention/seen';
import type { AttentionSurroundings, AttentionView } from './attention/view';
import type {
  TerminalBackend,
  TerminalBackground,
  TerminalSession,
  TerminalStart,
  TerminalState,
} from './backend/types';
import type { CopyRecord, TerminalClipboard } from './clipboard';
import type { ClipboardPermission } from './clipboardPermission';
import type { ClipboardReader } from './clipboardReader';
import type { CloseQuestion } from './closing';
import type { ToldHelp } from './help/told';
import type { TerminalKeyboard } from './keyboard';
import type { WorkspaceHolders } from './layout/holders';
import type { LayoutLine } from './layout/lines';
import type { LayoutMemory, Restored } from './layout/memory';
import type { RestorePolicy } from './layout/restore';
import type { TerminalLayoutStore } from './layout/store';
import type { ToldLifetime } from './layout/told';
import type { LinksModule, PageLinks, SectionLinks } from './links';
import type { ClosePolicy, ShellExitPolicy } from './policies';
import type { Timers } from './pump';
import type { ClosedStack } from './reopen';
import type { SectionFollower, SectionState } from './sectionState';
import type { PaneSessions, SessionsModule, SessionsProFeature } from './sessions';
import type { TerminalSettings } from './settings';
import type { SectionActions, WorkspaceFailure } from './standIn';
import type { TerminalViews, ViewPlace, ViewsSeen } from './views';
import type { ModuleEvent, ModuleLayout, OptionsUpdate, PaneMarks } from '@extension/terminal-wasm';
import type { EditionSource } from '@src/edition/source';
import type { ReactElement, ReactNode } from 'react';

/** A line of the page over the workspace stays this long (as the module's NOTICE_MS). */
export const PAGE_NOTICE_MS = 6_000;
/** While the sessions' place is open, the companion's state is read again this often (its «ends in …» moves on). */
export const PLACE_REFRESH_MS = 60_000;
/** Where the sessions' place's «Change it» goes: the time limit's setting (step 23). */
export const LOST_AFTER_SETTING = '#/settings/terminal/terminal-lost-after';

/** The edition's `terminalSwitchInPage`, followed while the page is open. */
export interface SwitchInPage {
  current(): boolean;
  subscribe(listener: () => void): () => void;
}

/** What the page needs of the module once it is loaded. */
export interface SectionModule extends SessionsModule, LinksModule {
  paneModes(pane: number): number;
  setOptions(update: OptionsUpdate): void;
  layoutLoad(layout: ModuleLayout): { panes: number[] };
  layoutDump(): ModuleLayout;
  /** Step 25: the marks a pane shows (attention, the program's state, its progress, a line, muted). */
  paneMarks(pane: number, marks: PaneMarks | null): void;
}

/** The layout between visits: where it is kept, which workspaces open pages hold, what comes back (./layout/). */
export interface SectionLayout {
  store: TerminalLayoutStore;
  holders: WorkspaceHolders;
  policy: RestorePolicy;
  /** Without Pro, what of a closed tab's layout comes back with new shells (a project's panel); absent: nothing. */
  shape?: RestorePolicy;
  /** A project's panel: a first visit tells the sessions other tabs show for the project, with «Show them here». */
  others?: boolean;
}

/** What the terminal takes of the edition in force (read at each use). */
export type TerminalEdition = Pick<
  Edition,
  'terminalLayoutPresets' | 'terminalKeepOnClose' | 'terminalRestoreAfterClose' | 'terminalAttention'
>;

/**
 * What the terminal's attention takes of the page's browser (step 25): the seams `AttentionView` and `AttentionPolicy`
 * from the composition root, and each channel's API — a test gives fakes, and leaves out what it does not count.
 */
export interface AttentionEnvironment {
  view: AttentionView;
  policy: AttentionPolicy;
  /** Web Notifications (`Notification`). */
  notifications?: NotificationApi;
  /** Web Audio (`AudioContext`). */
  audio?: AudioApi;
  /** The BroadcastChannel `devtab-terminal-attention`. */
  broadcast?: () => AttentionBroadcastChannel;
  /** The port to the service worker (the toolbar button's count). */
  runtime?: Pick<typeof chrome.runtime, 'connect'>;
  /** This page's Chrome tab (`chrome.tabs.getCurrent()`; an iframe's is its tab's). */
  currentTab?: () => Promise<{ tabId: number; windowId: number } | null>;
  /** Brings a Chrome tab to the front (`tabs.update`, `windows.update`). */
  front?: (tabId: number, windowId: number) => Promise<void>;
  /** Keeps what the page learned of the companion's notifications and the shells' marks (`terminalNoticesSeen`). */
  keepSeen?: (change: Partial<TerminalNoticesSeen>) => void;
  /** The page's own notifications over it (made at the first); `go` is a notification's «Go to terminal». */
  toasts?: (go: (notice: ToastNotice) => void) => Toasts;
  /** This page's id among the terminal pages (its notifications' ids). */
  page?: string;
  /** The wall clock. */
  clock?: () => number;
}

/** The terminal settings, followed (./settings.ts). */
export interface SettingsSource {
  current(): TerminalSettings;
  subscribe(listener: () => void): () => void;
  save(change: Partial<Omit<TerminalSettings, 'version'>>): Promise<void>;
}

/** The terminal actions' keys in force (the shortcuts' registry): direct, and after the prefix. */
export interface KeysSource {
  current(): { direct: ReadonlyMap<string, KeyChord>; after: ReadonlyMap<string, KeyChord> };
  /** A change of the keys (the help's items of a pane's menu follow it); none followed when absent. */
  subscribe?(listener: () => void): () => void;
}

export interface SectionDeps {
  backend: TerminalBackend;
  /** The connection's start (the follower listens first). */
  start: () => Promise<ConnectionStatus>;
  switchInPage: SwitchInPage;
  edition: { current(): TerminalEdition };
  /** The edition source the page follows (src/edition): its Pro notices' «Pro» link leads to the plans only in a
   * `licensed` build (seam `Purchase`); absent — no link. */
  editionSource?: EditionSource['id'];
  /**
   * Loads and starts the module on the page; called once, the first time the workspace is shown. It rejects when the
   * module cannot start (`NoGraphicsError`: the browser gives it nothing to draw with); `stopped` hears a module that
   * stops after that, before its first frame.
   */
  startModule: (stopped: (error: unknown) => void) => Promise<SectionModule>;
  /** A message to the section (the parent's window, the extension's origin). */
  post: (message: FromTerminal) => void;
  /** Keeps what the page learned (chrome.storage.local, `terminalLastSeen`). */
  keep: (seen: TerminalLastSeen) => void;
  /** The page's clipboard writer: a click, the copy keys, the module's copies. */
  write: (text: string) => Promise<void>;
  /** Where the section's DOM goes. */
  root: HTMLElement;
  /** The page's window: the section's messages and the keys. */
  win: Window & typeof globalThis;
  /** The window the section's messages come from (the parent; null for a page opened by its address). */
  parent: Window | null;
  /** The placeholder goes: the state is known, and it is not the workspace's (whose module takes it away itself). */
  hidePlaceholder: () => void;
  mac: boolean;
  /** The terminal settings; the defaults, not saved, when absent. */
  settings?: SettingsSource;
  /** The terminal actions' keys; none when absent (only the program's keys). */
  keys?: KeysSource;
  /** The stack of closed terminals (the Chrome tab's sessionStorage). */
  closed?: ClosedStack;
  /** The question before sessions end (the page's `<dialog>`). */
  question?: CloseQuestion;
  /** The theme's mode, for a new shell's `COLORFGBG`. */
  background?: () => TerminalBackground;
  shellExit?: ShellExitPolicy;
  closePolicy?: ClosePolicy;
  /** The layout between visits; none kept when absent. */
  layout?: SectionLayout;
  /** The Chrome tab's sessionStorage: its workspace (`terminalWorkspace`); the window's when absent. */
  tabStorage?: Pick<Storage, 'getItem' | 'setItem'>;
  /** Whether the line about the sessions' lifetime was closed; the line is not shown when absent. */
  toldLifetime?: ToldLifetime;
  /** The terminal's help: whether its first line was closed; the line is not shown when absent. */
  toldHelp?: ToldHelp;
  /** The wall clock (a layout's `savedMs`). */
  clock?: () => number;
  /** The page's clock, its timers and its tasks (a test's fakes). */
  now?: () => number;
  timers?: Timers;
  schedule?: (task: () => void) => void;
  /** For reports: what could not be done (the module's refusal of an action of a later step, say). */
  warn?: (what: string, error: unknown) => void;
  /** Seam `ClipboardReader`: how the menu's Paste reads the clipboard; without one it reads nothing. */
  clipboardReader?: ClipboardReader;
  /** Seam `ClipboardPermission`: the state of the permission to read it. */
  clipboardPermission?: ClipboardPermission;
  /** The page's log (debug): a copy with the keys — whether it copied, the length, whether a drag ended. */
  logCopy?: (record: CopyRecord) => void;
  /** Step 21: the links of the output; none followed when absent. */
  links?: SectionLinks;
  /** The page was opened on the sessions' place (its address, `#sessions`): it starts there. */
  initialPlace?: 'sessions';
  /**
   * Where a new shell starts (not split from another pane): the home folder when absent; a project's terminal panel in
   * the Projects section gives the project's folder (`{kind: 'project'}`).
   */
  shellStart?: TerminalStart;
  /** Where «Go to terminal» of a notification leads (`TERMINAL_NAVIGABLE`): the Terminal section when absent. */
  homeHash?: string;
  /**
   * Where this page is, and what it tells the other views of the companion's sessions (specs/project-panels.md): the
   * Terminal section when absent; a project's terminal panel names its project. No `views`: the place says only
   * «another tab».
   */
  place?: ViewPlace;
  views?: TerminalViews;
  /** Step 25: what the terminal's attention takes of the browser; none — the page tells nothing (only step 11's marks). */
  attention?: AttentionEnvironment;
}

export interface TerminalSection {
  follower: SectionFollower;
  /** Each event of the module (main.ts passes them on): the panes' sessions, and a tab chosen goes to the address. */
  onModuleEvent(event: ModuleEvent): void;
  /** The panes' sessions, once the module is there (null before). */
  sessions(): PaneSessions | null;
  dispose(): void;
}

/** What the page draws over the workspace, besides the section's state. */
interface PageView {
  /** The module did not start, or stopped before its first frame: why the workspace is not drawn. */
  failure: WorkspaceFailure | null;
  /** The module is there and its workspace has no tab. */
  workspaceEmpty: boolean;
  withoutView: readonly TerminalSession[];
  listOpen: boolean;
  /** Panes of `watch` waiting for their session, the first one asked. */
  choosing: readonly number[];
  line: { content: ReactNode; id: number } | null;
  /** The layout's lines of this visit, until closed (the lifetime's line follows `toldLifetime`). */
  layoutLines: readonly LayoutLine[];
  /**
   * This visit's `reshaped` line (a project's panel without Pro) also says what the free lifetime line would — the closed
   * tab's sessions ended — so the lifetime line is not shown on this visit, beside it or after it is closed.
   */
  lifetimeSaid?: boolean;
  /** The companion's time limit for sessions without a view as last read (null: never; absent: not known). */
  lostAfterMs?: number | null;
  /** The sessions' place, open in place of the workspace (step 23). */
  place: 'sessions' | null;
  /** The companion's state as the place read it last, and the wall clock then. */
  placeState: TerminalState | null;
  placeNow: number;
  /** The sessions this workspace shows, each with its pane. */
  shownHere: ReadonlyMap<string, number>;
  /** Where the other views show each session and where the shells started, as the place read it last. */
  placeViews: ViewsSeen | null;
}

/** What the sessions' place does (./sessionsPlace.tsx). */
interface PlaceActions {
  back(): void;
  show(session: string): void;
  attach(session: TerminalSession): void;
  end(session: TerminalSession): void;
  endAll(sessions: readonly TerminalSession[]): void;
  change(): void;
  open(): void;
  /** «Go to …»: the place where another view shows a session. */
  go(place: ViewPlace): void;
}

const NEVER_TOLD: ToldLifetime = { current: () => true, subscribe: () => () => undefined, dismiss: () => undefined };

const PRO_LINES: Readonly<Record<SessionsProFeature | 'terminalAttention', ReactNode>> = {
  terminalKeepOnClose: <ProNotice feature="terminalKeepOnClose" place="terminal" />,
  terminalRestoreAfterClose: <ProNotice feature="terminalRestoreAfterClose" place="terminal" />,
  terminalAttention: <ProNotice feature="terminalAttention" place="terminal" />,
};

interface Store<T> {
  current(): T;
  subscribe(listener: () => void): () => void;
  set(change: Partial<T>): void;
}

const storeOf = <T,>(initial: T): Store<T> => {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    current: () => value,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    set(change) {
      value = { ...value, ...change };
      for (const listener of [...listeners]) listener();
    },
  };
};

const fixedSettings: SettingsSource = {
  current: () => DEFAULT_TERMINAL_SETTINGS,
  subscribe: () => () => undefined,
  save: () => Promise.resolve(),
};

const noKeys: KeysSource = { current: () => ({ direct: new Map(), after: new Map() }) };

const Root = ({
  follower,
  switchInPage,
  view,
  told,
  freeWords,
  actions,
  pageActions,
  placeActions,
  here,
  help,
}: {
  follower: SectionFollower;
  switchInPage: SwitchInPage;
  view: Store<PageView>;
  told: ToldLifetime;
  /** The edition leaves bringing a closed tab back out: the free edition's words of the lifetime. */
  freeWords: () => boolean;
  actions: SectionActions;
  placeActions: PlaceActions;
  /** Where this page is (the sessions' place says where else a session is shown). */
  here: ViewPlace;
  pageActions: {
    toggle(open: boolean): void;
    open(session: TerminalSession, pane?: number): void;
    end(session: string): void;
    refuse(pane: number): void;
    dismiss(kind: LayoutLine['kind']): void;
    showHere(sessions: readonly TerminalSession[]): void;
  };
  /** The terminal's help (./help/): its line, its toolbar at the canvas's top, its sheet and menus — last. */
  help: ReactNode;
}): ReactElement | null => {
  const state = useSyncExternalStore(follower.subscribe, follower.current);
  const pro = useSyncExternalStore(switchInPage.subscribe, switchInPage.current);
  const page = useSyncExternalStore(view.subscribe, view.current);
  const toldNow = useSyncExternalStore(told.subscribe, told.current);
  const workspace = state.kind === 'allow' || state.kind === 'watch';
  const lines: LayoutLine[] = [
    ...(toldNow === false && !page.lifetimeSaid
      ? [
          {
            kind: 'lifetime',
            free: freeWords(),
            ...(page.lostAfterMs !== undefined && { lostAfterMs: page.lostAfterMs }),
          } as const,
        ]
      : []),
    ...page.layoutLines,
  ];
  // The sessions' place, in place of the workspace (the canvas keeps its size under it).
  const placed = workspace && page.place === 'sessions';
  // What stands over the workspace, only where there is one.
  const over = workspace && !placed && page.failure === null;
  return (
    <>
      <SectionView
        state={state}
        switchInPage={pro}
        workspaceEmpty={page.workspaceEmpty}
        failure={page.failure}
        actions={actions}
      />
      {placed && (
        <SessionsPlace
          state={page.placeState}
          position={state.kind as 'allow' | 'watch'}
          shownHere={page.shownHere}
          views={page.placeViews}
          here={here}
          onGo={placeActions.go}
          now={page.placeNow}
          restoreAfterClose={!freeWords()}
          onBack={placeActions.back}
          onShow={placeActions.show}
          onAttach={placeActions.attach}
          onEnd={placeActions.end}
          onEndAll={placeActions.endAll}
          onChange={placeActions.change}
        />
      )}
      {over && <LayoutLines lines={lines} onDismiss={pageActions.dismiss} onShowHere={pageActions.showHere} />}
      {over && (
        <WithoutView
          sessions={page.withoutView}
          allow={state.kind === 'allow'}
          choosing={state.kind === 'watch' ? (page.choosing[0] ?? null) : null}
          open={page.listOpen}
          onToggle={pageActions.toggle}
          onOpen={pageActions.open}
          onEnd={pageActions.end}
          onRefuse={pageActions.refuse}
          onAll={placeActions.open}
        />
      )}
      {over && page.line && (
        <div key={page.line.id} className="terminal-notice" role="status" data-terminal-notice="">
          {page.line.content}
        </div>
      )}
      {over && help}
    </>
  );
};

export const startSection = (deps: SectionDeps): TerminalSection => {
  const follower = followSection(deps.backend, deps.start);
  const warn = deps.warn ?? (() => undefined);
  /** Where this page is (specs/project-panels.md): the Terminal section, or a project's terminal panel. */
  const ownPlace: ViewPlace = deps.place ?? { kind: 'terminal' };
  const settings = deps.settings ?? fixedSettings;
  const terminalKeys = deps.keys ?? noKeys;
  const timers: Timers = deps.timers ?? {
    setTimeout: (run, ms) => deps.win.setTimeout(run, ms),
    clearTimeout: timer => deps.win.clearTimeout(timer as number),
  };
  const view = storeOf<PageView>({
    failure: null,
    workspaceEmpty: false,
    withoutView: [],
    listOpen: false,
    choosing: [],
    line: null,
    layoutLines: [],
    place: null,
    placeState: null,
    placeNow: 0,
    shownHere: new Map(),
    placeViews: null,
  });
  // The terminal's help (./help/): the sheet, the toolbar, the page's items of a pane's menu, a tab's new name.
  const help = startHelp({
    win: deps.win,
    mac: deps.mac,
    keys: terminalKeys,
    edition: deps.edition,
    settings,
    ...(deps.toldHelp && { told: deps.toldHelp }),
    // Step 25: «Mute notifications» or «Unmute notifications» in the actions menu, for the focused pane.
    muted: () => {
      try {
        const pane = module?.state().focusedPane ?? null;
        return pane !== null && (attention?.muted(pane) ?? false);
      } catch {
        return false;
      }
    },
    run: id => runAction(id),
    focus: () => focus(),
    navigate: hash => deps.post({ type: 'terminal/navigate', hash }),
    offer: ids => deps.post({ type: 'terminal/offers', ids }),
    // The terminal's introduction is the Terminal section's (the main page's onboarding over it): not a project's panel's,
    // nor a page opened by its address.
    ...(deps.parent !== null &&
      ownPlace.kind === 'terminal' && {
        introduction: () => deps.post({ type: 'terminal/onboarding', open: 'terminal' }),
      }),
    warn,
  });
  let keys: readonly KeyChord[] = [];
  let module: SectionModule | null = null;
  let loading: Promise<SectionModule> | null = null;
  /** The module's events from before the workspace started (and while its layout comes back), in order. */
  const early: ModuleEvent[] = [];
  let sessions: PaneSessions | null = null;
  let memory: LayoutMemory | null = null;
  /** The layout is coming back: the module's events wait. */
  let restoring = false;
  let releaseWorkspace: (() => void) | null = null;
  let keyboard: TerminalKeyboard | null = null;
  let question: CloseQuestion | null = null;
  let clipboard: TerminalClipboard | null = null;
  let links: PageLinks | null = null;
  /** The tab the address names (1-based), selected once the module is there. */
  let wantedTab: number | null = null;
  /** The workspace's tab last told to the section or taken from it (1-based). */
  let toldTab: number | null = null;
  let lastSeen = '';
  let lineId = 0;
  let lineTimer: unknown = null;
  let noticeTimer: unknown = null;
  /** The sessions' place: its minute's timer and its undo of `terminal.changed` while it is open. */
  let placeTimer: unknown = null;
  let placeUndo: (() => void) | null = null;
  /** A session «Attach» chose in the place, opened once the workspace is there and its layout came back. */
  let pendingAttach: TerminalSession | null = null;
  const wallClock = deps.clock ?? (() => Date.now());
  let disposed = false;
  const undo: Array<() => void> = [];
  // ---- Step 25: the terminal's attention ----
  let attention: Attention | null = null;
  /** The section is shown in its Chrome tab (the main page's `terminal/shown`; a page opened by its address: always). */
  let sectionShown = true;
  /** This page's Chrome tab, once known. */
  let chromeTab: { tabId: number; windowId: number } | null = null;
  /** What the page last told of the companion's `terminal.notify` (`terminalNoticesSeen.offer`). */
  let noticesOffer: TerminalNoticesSeen['offer'] | null = null;
  deps.attention
    ?.currentTab?.()
    .then(tab => (chromeTab = tab))
    .catch(error => warn("read the page's Chrome tab", error));
  // The right button is the terminal's menu (D65): the browser's own never opens on the page but in a field.
  undo.push(cancelContextMenus(deps.win));

  const positionOf = (state: SectionState = follower.current()): 'allow' | 'watch' | null =>
    state.kind === 'allow' || state.kind === 'watch' ? state.kind : null;

  /** The Chrome tab's workspace, held while the page lives (a duplicated tab, whose id another page holds, takes a new one). */
  const workspace = ((layout: SectionLayout | undefined): Promise<string> | null => {
    if (!layout) return null;
    const storage = deps.tabStorage ?? deps.win.sessionStorage;
    const hold = async (id: string): Promise<boolean> => {
      const release = await layout.holders.hold(id);
      if (disposed) release?.();
      else releaseWorkspace = release;
      return release !== null;
    };
    const first = tabWorkspace(storage);
    return hold(first)
      .then(async held => {
        if (held || disposed) return first;
        const next = renewWorkspace(storage);
        await hold(next);
        return next;
      })
      .catch(error => {
        warn('hold the workspace', error);
        return first;
      });
  })(deps.layout);

  const selectTab = (): void => {
    if (!module || wantedTab === null) return;
    const index = wantedTab - 1;
    wantedTab = null;
    try {
      if (index !== module.state().activeTab && index < module.state().tabs.length) {
        toldTab = index + 1;
        module.act({ action: 'selectTab', index });
      }
    } catch (error) {
      warn('select the tab the address names', error);
    }
  };

  /** What the module's workspace and the sessions say now, for the page's own parts. */
  const follow = (): void => {
    if (!module) return;
    let empty = false;
    try {
      empty = module.state().tabs.length === 0;
    } catch (error) {
      warn('read the workspace', error);
    }
    const read = sessions?.lastRead();
    const shownHere = sessions?.shownHere() ?? new Map<string, number>();
    // The other views learn what this one shows (the sessions' place there says where).
    if (deps.views && workspace) {
      const sessionsShown = [...shownHere.keys()];
      void workspace.then(id => !disposed && deps.views?.publish(id, ownPlace, sessionsShown));
    }
    view.set({
      workspaceEmpty: empty,
      withoutView: sessions?.withoutView() ?? [],
      shownHere,
      ...(read && read.lostAfterMs !== undefined && { lostAfterMs: read.lostAfterMs }),
    });
    memory?.changed();
  };

  /** A line over the workspace: a sentence through the module, anything else (a Pro notice) in the page's DOM. */
  const notice = (content: ReactNode): void => {
    if (typeof content === 'string') {
      try {
        module?.notice(content);
      } catch (error) {
        warn('say a notice', error);
      }
      if (noticeTimer !== null) timers.clearTimeout(noticeTimer);
      noticeTimer = timers.setTimeout(() => {
        noticeTimer = null;
        try {
          module?.notice(null);
        } catch (error) {
          warn('take the notice away', error);
        }
      }, PAGE_NOTICE_MS);
      return;
    }
    const id = ++lineId;
    view.set({ line: { content, id } });
    if (lineTimer !== null) timers.clearTimeout(lineTimer);
    lineTimer = timers.setTimeout(() => {
      lineTimer = null;
      if (view.current().line?.id === id) view.set({ line: null });
    }, PAGE_NOTICE_MS);
  };

  const applySettings = (): void => {
    const now = settings.current();
    try {
      module?.setOptions({
        fontSize: now.fontSize,
        rightButton: now.rightButton,
        minimumContrast: now.minimumContrast,
        boldIsBright: now.boldIsBright,
      });
    } catch (error) {
      warn('apply the terminal settings', error);
    }
  };

  const typeFocused = (bytes: string): void => {
    const pane = module?.state().focusedPane ?? null;
    if (pane !== null) sessions?.type(pane, bytes);
  };

  const runAction = (id: string): void => {
    const loaded = module;
    const live = sessions;
    if (!loaded || !live || positionOf() === null) return;
    runTerminalAction(
      id,
      {
        act: json => JSON.stringify(loaded.act(JSON.parse(json)) ?? {}),
        state: () => JSON.stringify(loaded.state()),
        notice,
        operate: operation => {
          switch (operation.kind) {
            case 'close-pane':
              void live.closePane(null, 'close');
              return;
            case 'end-pane':
              void live.closePane(null, 'end');
              return;
            case 'close-tab':
              void live.closeTab(null);
              return;
            case 'detach-pane':
              live.detachPane(null);
              return;
            case 'reopen-closed':
              void live.reopenClosed();
              return;
            case 'sessions':
              // The sessions' place (step 23), in place of the old list.
              openPlace(true);
              return;
            case 'font': {
              const size =
                operation.step === 0
                  ? FONT_SIZE_DEFAULT
                  : Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, settings.current().fontSize + operation.step));
              try {
                loaded.setOptions({ fontSize: size });
              } catch (error) {
                warn('change the font size', error);
              }
              settings.save({ fontSize: size }).catch(error => warn('keep the font size', error));
              return;
            }
            case 'send-prefix':
              typeFocused('\x00');
              return;
            case 'copy':
              clipboard?.copy(operation.shape);
              return;
            case 'mute':
              if (!deps.edition.current().terminalAttention) notice(PRO_LINES.terminalAttention);
              else attention?.toggleMute();
              return;
            case 'help':
              help.open();
              return;
            case 'rename-tab':
              help.rename();
              return;
            // The palette comes with its step.
            default:
              warn(`the terminal action ${id}`, new Error(`${operation.kind}: not built yet`));
          }
        },
      },
      deps.edition.current(),
    );
  };

  // ---- Step 25: the terminal's attention ----------------------------------------------------------------------------
  /** Where the page is: the section shown, the page seen, the top window focused. */
  const surroundings = (): AttentionSurroundings => {
    const doc = deps.win.document;
    let focused: boolean;
    try {
      focused = (deps.win.top ?? deps.win).document.hasFocus();
    } catch {
      focused = doc.hasFocus();
    }
    return { shown: sectionShown, visible: doc.visibilityState === 'visible', focused };
  };

  /** What the page last told of the companion's `terminal.notify`, kept for Settings when it changes. */
  const tellNoticesOffer = (): void => {
    const keep = deps.attention?.keepSeen;
    if (!keep) return;
    const offer = deps.backend.offer();
    const next = offer === 'none' ? 'none' : deps.backend.notifyOffered() ? 'offered' : 'old-companion';
    if (next === noticesOffer) return;
    noticesOffer = next;
    keep({ offer: next });
  };

  const startPageAttention = (loaded: SectionModule, env: AttentionEnvironment): Attention => {
    const page = env.page ?? Math.random().toString(36).slice(2, 12);
    let reveal: (pane: number) => void = () => undefined;
    const companion = companionChannel({
      backend: { offered: () => deps.backend.notifyOffered(), notify: params => deps.backend.notify(params) },
      position: () => positionOf(),
      show: () => settings.current().attention.text,
      keep: change => env.keepSeen?.(change),
      warn,
    });
    const channels: AttentionChannels = {
      title: titleChannel(deps.post),
      ...(env.runtime && { badge: badgeChannel(env.runtime, warn) }),
      ...(env.broadcast &&
        env.toasts && {
          toast: toastChannel({
            here: () => {
              const around = surroundings();
              return around.shown && around.visible && around.focused;
            },
            toasts: env.toasts,
            channel: env.broadcast(),
            page,
            tab: () => chromeTab,
            reveal: pane => reveal(pane),
          }),
        }),
      chrome: chromeChannel(env.notifications, pane => reveal(pane), warn),
      companion,
      sound: soundChannel(env.audio, () => settings.current().attention.sound, warn),
    };
    const made = startAttention({
      module: loaded,
      pro: () => deps.edition.current().terminalAttention,
      settings: () => settings.current().attention,
      view: env.view,
      policy: env.policy,
      channels,
      around: surroundings,
      paneInfo: pane => {
        const binding = sessions?.binding(pane) ?? null;
        let manual: string | null = null;
        try {
          manual = loaded.state().tabs.find(tab => tab.panes.includes(pane))?.manualTitle ?? null;
        } catch (error) {
          warn('read the workspace', error);
        }
        // The tab's manual name, else the session's; never the program's own title (OSC 0/2).
        return { session: binding?.session ?? null, program: manual ?? binding?.title ?? '' };
      },
      front: () => {
        if (chromeTab && env.front)
          env.front(chromeTab.tabId, chromeTab.windowId).catch(error => warn('bring the terminal to the front', error));
        deps.post({ type: 'terminal/navigate', hash: deps.homeHash ?? '#/terminal' });
      },
      notice,
      proNotice: () => notice(PRO_LINES.terminalAttention),
      mutedWords: { muted: () => TERMINAL_TEXT.attention.muted, unmuted: () => TERMINAL_TEXT.attention.unmuted },
      mutedChanged: () => memory?.changed(),
      clock: env.clock ?? (() => Date.now()),
      warn,
    });
    reveal = pane => made.reveal(pane);
    undo.push(
      deps.backend.onReveal(({ notice: id }) => {
        const pane = companion.paneOf(id);
        if (pane !== null) made.reveal(pane);
      }),
    );
    // The settings and the edition (followed through its `terminalSwitchInPage` source) change the marks and counts.
    undo.push(settings.subscribe(() => made.refresh()));
    undo.push(deps.switchInPage.subscribe(() => made.refresh()));
    return made;
  };

  /** The page seen or hidden, the window's focus, and the person's first key or click (the sound wakes). */
  const watchSurroundings = (): void => {
    const changed = (): void => attention?.surroundingsChanged();
    const gesture = (): void => attention?.gesture();
    const doc = deps.win.document;
    let top: Window | null = null;
    try {
      top = deps.win.top && deps.win.top !== deps.win ? deps.win.top : null;
      top?.addEventListener('focus', changed);
      top?.addEventListener('blur', changed);
    } catch {
      top = null;
    }
    doc.addEventListener('visibilitychange', changed);
    deps.win.addEventListener('focus', changed);
    deps.win.addEventListener('blur', changed);
    deps.win.addEventListener('keydown', gesture, true);
    deps.win.addEventListener('pointerdown', gesture, true);
    undo.push(() => {
      try {
        top?.removeEventListener('focus', changed);
        top?.removeEventListener('blur', changed);
      } catch {
        // the top window went
      }
      doc.removeEventListener('visibilitychange', changed);
      deps.win.removeEventListener('focus', changed);
      deps.win.removeEventListener('blur', changed);
      deps.win.removeEventListener('keydown', gesture, true);
      deps.win.removeEventListener('pointerdown', gesture, true);
    });
  };

  const startWorkspace = (loaded: SectionModule): void => {
    question ??= deps.question ?? dialogQuestion(deps.win.document);
    /** Whether an event is aimed at the page's own controls (the section's DOM, the question): theirs, not the terminal's. */
    const ours = (target: EventTarget | null): boolean =>
      target instanceof deps.win.Node && (deps.root.contains(target) || !!(target as Element).closest?.('dialog'));
    sessions = startPaneSessions({
      module: loaded,
      backend: deps.backend,
      position: () => positionOf(),
      settings: () => settings.current(),
      edition: () => deps.edition.current(),
      background:
        deps.background ?? (() => (deps.win.document.documentElement.dataset['mode'] === 'dark' ? 'dark' : 'light')),
      question,
      ...(deps.shellStart && { home: deps.shellStart }),
      closed: deps.closed ?? closedStack(deps.win.sessionStorage),
      ...(deps.shellExit && { shellExit: deps.shellExit }),
      ...(deps.closePolicy && { closePolicy: deps.closePolicy }),
      notice,
      proNotice: feature => notice(PRO_LINES[feature]),
      tooManyWithoutView: (limit, count) =>
        notice(
          <span data-too-many-without-view={count}>
            {richText(TERMINAL_TEXT.sessions.tooManyWithoutView(limit, count), {
              sessions: (
                <button type="button" className="terminal-link" onClick={() => openPlace(true)}>
                  {TERMINAL_TEXT.sessionsPlace.title}
                </button>
              ),
            })}
          </span>,
        ),
      choose: pane => view.set({ choosing: [...view.current().choosing, pane] }),
      // Step 25: the companion marks the shells it starts when the person chose it (Pro).
      shellMarks: () =>
        deps.edition.current().terminalAttention && settings.current().attention.shellMarks === 'companion',
      marked: shell => deps.attention?.keepSeen?.({ shell }),
      hidden: () => deps.win.document.visibilityState === 'hidden',
      changed: follow,
      opened: session => deps.views?.started(session, ownPlace),
      now: deps.now ?? (() => deps.win.performance.now()),
      schedule: deps.schedule ?? channelTask(),
      timers,
      warn,
    });
    keyboard = startKeyboard({
      win: deps.win,
      mac: deps.mac,
      keys: () => terminalKeys.current(),
      pageKeys: () => keys,
      module: loaded,
      active: () => positionOf() !== null && !question?.open() && view.current().place === null,
      ours,
      optionAsMeta: () => settings.current().optionAsMeta,
      runAction,
      handUp: chord => deps.post({ type: 'terminal/shortcut', chord }),
      type: (pane, bytes) => sessions?.type(pane, bytes),
      endedKey: (pane, key) => sessions?.endedKey(pane, key) ?? false,
      warn,
    });
    if (deps.attention) watchSurroundings();
    attention = deps.attention ? startPageAttention(loaded, deps.attention) : null;
    if (deps.layout && workspace)
      memory = startLayoutMemory({
        module: loaded,
        sessions,
        backend: deps.backend,
        store: deps.layout.store,
        policy: deps.layout.policy,
        ...(deps.layout.shape && { shape: deps.layout.shape }),
        ...(deps.layout.others && { others: true }),
        workspace,
        position: () => positionOf(),
        edition: () => deps.edition.current(),
        clock: deps.clock ?? (() => Date.now()),
        timers,
        warn,
        ...(attention && {
          muted: {
            of: (pane: number) => attention?.muted(pane) ?? false,
            restore: (panes: readonly number[]) => attention?.restoreMuted(panes),
          },
        }),
      });
    // The page goes: a change still waiting for its pause is written now.
    const onPageHide = (): void => memory?.flush();
    deps.win.addEventListener('pagehide', onPageHide);
    undo.push(() => deps.win.removeEventListener('pagehide', onPageHide));
    clipboard = startTerminalClipboard({
      win: deps.win,
      mac: deps.mac,
      module: loaded,
      afterCopy: () => settings.current().afterCopy,
      canType: pane => {
        const live = sessions;
        if (!live || positionOf() !== 'allow') return false;
        const binding = live.binding(pane);
        // `endedKey` with no key only asks whether the pane's session is over.
        return !!binding && binding.input && binding.origin === 'page' && !live.endedKey(pane, '');
      },
      type: (pane, bytes) => sessions?.type(pane, bytes),
      write: text => deps.write(text),
      ...(deps.clipboardReader && { reader: deps.clipboardReader }),
      ...(deps.clipboardPermission && { permission: deps.clipboardPermission }),
      notice,
      ours,
      ...(deps.logCopy && { log: deps.logCopy }),
      warn,
    });
    // Step 21: links in the output.
    if (deps.links) {
      const seams = deps.links;
      links = startPageLinks({
        module: loaded,
        backend: deps.backend,
        position: () => positionOf(),
        session: pane => sessions?.binding(pane)?.session ?? null,
        settings: () => settings.current(),
        opener: seams.addressOpener({
          setting: () => settings.current().addressOpensIn,
          openTab: seams.openTab,
          backend: deps.backend,
          position: () => positionOf(),
          notice,
          now: deps.now ?? (() => deps.win.performance.now()),
        }),
        placement: seams.placement,
        imagePlacement: seams.imagePlacement,
        ...(seams.projectPlacement && { projectPlacement: seams.projectPlacement }),
        notice,
        fileManager: seams.fileManager,
        warn,
      });
      undo.push(
        startLinkGesture({
          win: deps.win,
          gesture: seams.gesture,
          module: loaded,
          active: () => module !== null && positionOf() !== null && !question?.open(),
          warn,
        }),
      );
      undo.push(settings.subscribe(() => links?.apply()));
      links.apply();
    }
    undo.push(guardUnload(deps.win, () => sessions?.guarded() ?? false));
    undo.push(settings.subscribe(applySettings));
    const onVisibility = (): void => void sessions?.refresh();
    deps.win.document.addEventListener('visibilitychange', onVisibility);
    undo.push(() => deps.win.document.removeEventListener('visibilitychange', onVisibility));
    // The help's items and its end of the strip, before the settings (the module's last options are the settings').
    help.started(loaded);
    applySettings();
    follow();
  };

  /** The workspace's tab, told to the section when it is not the one told last (with the place while it is open). */
  const tellTab = (): void => {
    if (!module) return;
    try {
      const tab = module.state().activeTab + 1;
      if (tab !== toldTab) {
        toldTab = tab;
        const { place } = view.current();
        deps.post({ type: 'terminal/route', tab, ...(place && { place }) });
      }
    } catch (error) {
      warn('read the workspace', error);
    }
  };

  /**
   * The layout came back (or none did): its lines, the tab the address names, then the module's events that waited —
   * a first pane's `pane-opened` the layout closed is dropped (no shell for a pane that is gone).
   */
  const restored = (outcome: Restored | null): void => {
    restoring = false;
    if (disposed || !module) return;
    const lines: LayoutLine[] = [];
    if (outcome?.from === 'detached') lines.push({ kind: 'restored' });
    // Without Pro, a project's terminals back with new shells: one line says that, that the closed tab's sessions
    // ended (so the free lifetime line stays away: lifetimeSaid) and what Pro brings instead.
    if (outcome?.from === 'shape') lines.push({ kind: 'reshaped' });
    else if (outcome?.closedTab) lines.push({ kind: 'closed-tab', ended: outcome.closedTab.ended });
    if (outcome?.otherTab) lines.push({ kind: 'other-tab', sessions: outcome.otherTab });
    if (lines.length > 0) view.set({ layoutLines: lines, ...(outcome?.from === 'shape' && { lifetimeSaid: true }) });
    const loaded = outcome?.panes ? new Set(outcome.panes) : null;
    const waited = early
      .splice(0)
      .filter(event => !(loaded && event.name === 'pane-opened' && !loaded.has(event.detail.pane)));
    selectTab();
    for (const event of waited) onModuleEvent(event);
    attachPending();
    tellTab();
    follow();
  };

  /** The pane of the workspace that shows `session` brought to the front: its tab selected, the pane focused. */
  const showPane = (session: string): boolean => {
    const pane = sessions?.shownHere().get(session);
    if (pane === undefined || !module) return false;
    try {
      const index = module.state().tabs.findIndex(tab => tab.panes.includes(pane));
      if (index >= 0 && index !== module.state().activeTab) module.act({ action: 'selectTab', index });
      module.act({ action: 'focusPane', pane });
    } catch (error) {
      warn('show the session’s pane', error);
    }
    return true;
  };

  /**
   * The session «Attach» chose in the place: a new tab of the workspace on it, once the workspace can take it. The
   * layout of the last visit, restored as the workspace starts (step 16), may show it already: then its pane is shown.
   */
  const attachPending = (): void => {
    const session = pendingAttach;
    if (!session || !module || !sessions || restoring) return;
    pendingAttach = null;
    if (!showPane(session.session)) sessions.openSession(session);
  };

  /** Ends what the workspace started with the module: the streams are let go, the layout stays as last written. */
  const closeWorkspace = (): void => {
    if (deps.views && workspace) void workspace.then(id => deps.views?.publish(id, ownPlace, []));
    keyboard?.dispose();
    memory?.dispose();
    clipboard?.dispose();
    attention?.dispose();
    sessions?.dispose();
  };

  /**
   * The module did not start, or stopped before its first frame: the workspace's place says why, and nothing of the
   * workspace goes on unseen. No shell was opened — a pane asks for one only once it is drawn; the sessions of a layout
   * that came back are let go: they run on without a view, under the companion's time limit, and come back with the
   * layout where the terminal can be drawn. The module is not tried again: the browser has to change first.
   */
  const stopped = (error: unknown): void => {
    if (disposed || view.current().failure !== null) return;
    warn('start the terminal module', error);
    closeWorkspace();
    module = null;
    keyboard = null;
    memory = null;
    clipboard = null;
    links = null;
    attention = null;
    sessions = null;
    early.length = 0;
    pendingAttach = null;
    view.set({ failure: error instanceof NoGraphicsError ? 'graphics' : 'start', choosing: [], line: null });
    deps.hidePlaceholder();
    shown(follower.current());
  };

  /** Loads and starts the module, once: the first time the workspace is shown (not while the place stands in it). */
  const startModule = (): void => {
    if (loading || disposed) return;
    loading = deps.startModule(stopped);
    loading.then(loaded => {
      // It may have stopped between its start and here.
      if (disposed || view.current().failure !== null) return;
      module = loaded;
      try {
        toldTab = loaded.state().activeTab + 1;
      } catch (error) {
        warn('read the workspace', error);
      }
      startWorkspace(loaded);
      if (!memory) {
        restored(null);
        return;
      }
      restoring = true;
      memory.restore().then(restored, error => {
        warn('bring the layout back', error);
        restored(null);
      });
    }, stopped);
  };

  const shown = (state: SectionState): void => {
    // The workspace is shown: the state is one of its own, and the module can draw it.
    const drawn = WORKSPACE_KINDS.has(state.kind) && view.current().failure === null;
    deps.win.document.body.toggleAttribute('data-workspace', drawn);
    deps.win.document.body.dataset['section'] = state.kind;
    if (state.kind !== 'waiting' && !WORKSPACE_KINDS.has(state.kind)) deps.hidePlaceholder();
    // A page opened on the sessions' place starts its workspace once the person leaves the place.
    if (WORKSPACE_KINDS.has(state.kind) && !(module === null && view.current().place !== null)) startModule();
    if (view.current().place !== null) readPlace();
    sessions?.positionChanged();
    links?.apply();
    help.shown(drawn);
    if (state.kind !== 'watch' && view.current().choosing.length > 0) {
      // Allowed now: the panes that waited for a session to watch get shells; elsewhere they wait no more.
      const waiting = view.current().choosing;
      view.set({ choosing: [] });
      if (state.kind === 'allow') for (const pane of waiting) sessions?.adopt(pane);
    }
    tellNoticesOffer();
    const seen = lastSeenOf(state, deps.backend.offer());
    const said = JSON.stringify(seen);
    if (seen && said !== lastSeen) {
      lastSeen = said;
      deps.keep(seen);
      deps.post({ type: 'terminal/seen', ...seen });
    }
  };
  /** The companion's state, read for the place while it is open. */
  const readPlace = (): void => {
    if (view.current().place === null) return;
    deps.backend.state().then(
      state => {
        if (disposed || view.current().place === null) return;
        view.set({
          placeState: state,
          placeNow: wallClock(),
          shownHere: sessions?.shownHere() ?? new Map(),
          ...(state.lostAfterMs !== undefined && { lostAfterMs: state.lostAfterMs }),
        });
      },
      error => warn('read the sessions for the place', error),
    );
    // Where the other views show the sessions: the rows say it once it is read (the list does not wait for it).
    if (deps.views && workspace)
      workspace
        .then(id => deps.views!.read(id))
        .then(
          placeViews => !disposed && view.current().place !== null && view.set({ placeViews }),
          error => warn('read the other views', error),
        );
  };

  /** Each minute while the place is open, its state again. */
  const placeMinute = (): void => {
    placeTimer = timers.setTimeout(() => {
      placeTimer = null;
      readPlace();
      if (view.current().place !== null) placeMinute();
    }, PLACE_REFRESH_MS);
  };

  /** The sessions' place opens; `tell`: the page opened it itself, and the address goes there. */
  const openPlace = (tell: boolean): void => {
    if (view.current().place === null) {
      view.set({ place: 'sessions', listOpen: false, placeState: null, shownHere: sessions?.shownHere() ?? new Map() });
      placeUndo = deps.backend.onChanged(() => readPlace());
      placeMinute();
    }
    readPlace();
    if (tell) deps.post({ type: 'terminal/route', tab: toldTab, place: 'sessions' });
  };

  /** Back to the workspace; `tell`: the page left the place itself, and the address follows. */
  const closePlace = (tell: boolean): void => {
    if (view.current().place === null) return;
    view.set({ place: null });
    placeUndo?.();
    placeUndo = null;
    if (placeTimer !== null) timers.clearTimeout(placeTimer);
    placeTimer = null;
    if (tell) deps.post({ type: 'terminal/route', tab: toldTab });
    // A page opened on the place has its workspace only now.
    if (WORKSPACE_KINDS.has(follower.current().kind)) startModule();
    attachPending();
    focus();
  };

  if (deps.initialPlace === 'sessions') openPlace(false);
  shown(follower.current());
  const undoState = follower.subscribe(shown);

  const actions: SectionActions = {
    openProjects: () => deps.post({ type: 'terminal/navigate', hash: '#/projects' }),
    setUpCompanion: () => deps.post({ type: 'terminal/onboarding', open: 'companion' }),
    setPosition: position => deps.backend.setPosition(position),
    pageSessions: async () => {
      const state = await follower.read();
      return state ? state.sessions.filter(s => s.origin === 'page' && s.state === 'running').length : 0;
    },
    copy: text => deps.write(text),
    newTerminal: () => {
      try {
        module?.act({ action: 'newTab' });
      } catch (error) {
        warn('open a new terminal', error);
      }
    },
    openSessions: () => openPlace(true),
  };

  /** Ends sessions as «End» in the place does: a question first when a program runs in one and the setting asks. */
  const endFromPlace = async (ending: readonly TerminalSession[]): Promise<void> => {
    if (positionOf() !== 'allow' || ending.length === 0) return;
    const busy = ending.filter(s => s.busy).length;
    if (busy > 0 && settings.current().confirmClose) {
      question ??= deps.question ?? dialogQuestion(deps.win.document);
      const sentence =
        ending.length === 1
          ? TERMINAL_TEXT.sessions.closePaneQuestion(ending[0]!.title)
          : TERMINAL_TEXT.sessionsPlace.endAllQuestion(ending.length, busy);
      if (!(await question.ask(sentence))) return;
    }
    for (const session of ending) {
      sessions?.willEnd(session.session);
      await deps.backend.end(session.session).catch(error => warn('end a session from the place', error));
    }
    readPlace();
    void sessions?.refresh();
  };

  const placeActions: PlaceActions = {
    back: () => closePlace(true),
    open: () => openPlace(true),
    show: session => {
      closePlace(true);
      showPane(session);
    },
    attach: session => {
      pendingAttach = session;
      closePlace(true);
    },
    end: session => void endFromPlace([session]),
    endAll: ending => void endFromPlace(ending),
    change: () => deps.post({ type: 'terminal/navigate', hash: LOST_AFTER_SETTING }),
    go: place =>
      deps.post({
        type: 'terminal/navigate',
        hash: place.kind === 'terminal' ? '#/terminal' : `#/projects/${place.project}`,
      }),
  };

  const pageActions = {
    toggle: (open: boolean) => {
      view.set({ listOpen: open });
      if (open) void sessions?.refresh();
    },
    open: (session: TerminalSession, pane?: number) => {
      if (pane !== undefined) view.set({ choosing: view.current().choosing.filter(p => p !== pane) });
      sessions?.openSession(session, pane);
    },
    end: (session: string) => void sessions?.end(session),
    refuse: (pane: number) => {
      view.set({ choosing: view.current().choosing.filter(p => p !== pane) });
      sessions?.refuse(pane);
    },
    dismiss: (kind: LayoutLine['kind']) => {
      if (kind === 'lifetime') deps.toldLifetime?.dismiss();
      else view.set({ layoutLines: view.current().layoutLines.filter(line => line.kind !== kind) });
    },
    // «Show them here»: the sessions another tab shows for this project, each in a tab of its own here (a view more).
    showHere: (shown: readonly TerminalSession[]) => {
      view.set({ layoutLines: view.current().layoutLines.filter(line => line.kind !== 'other-tab') });
      for (const session of shown) sessions?.openSession(session);
    },
  };

  const focus = (): void => {
    if (behindModal(deps.win)()) return;
    deps.win.focus();
    const page = view.current();
    const canvas = deps.win.document.querySelector<HTMLElement>('body > canvas');
    const workspace = positionOf() !== null && module !== null && !page.workspaceEmpty && page.choosing.length === 0;
    const target = workspace ? canvas : (deps.root.querySelector<HTMLElement>('button:not([disabled])') ?? canvas);
    target?.focus();
  };

  const onMessage = (event: MessageEvent): void => {
    if (deps.parent === null || event.source !== deps.parent || event.origin !== deps.win.location.origin) return;
    const data: unknown = event.data;
    if (!isToTerminal(data)) return;
    switch (data.type) {
      case 'terminal/route':
        // The address names the sessions' place, or the workspace (step 23).
        if (data.place === 'sessions') {
          openPlace(false);
          return;
        }
        closePlace(false);
        if (data.tab !== null && data.tab !== toldTab) {
          wantedTab = data.tab;
          selectTab();
        }
        return;
      case 'terminal/keys':
        keys = data.keys;
        return;
      case 'terminal/focus':
        // The introduction's «Open the terminal»: a shell to type in — a new one when the allowed workspace has none.
        if (data.open && positionOf() === 'allow' && module !== null && view.current().workspaceEmpty) {
          actions.newTerminal();
          follow();
        }
        focus();
        return;
      case 'terminal/command':
        runAction(data.id);
        return;
      case 'terminal/shown':
        sectionShown = data.shown;
        attention?.surroundingsChanged();
    }
  };
  // Before the module's own handlers: a key of the main page goes up, not into the terminal. While the workspace
  // takes the keyboard, its own listener decides (./keyboard.ts).
  const onKey = (event: KeyboardEvent): void => {
    if (keys.length === 0 || event.isComposing) return;
    if (keyboard && positionOf() !== null) return;
    const chord = chordOf(event, deps.mac);
    if (!keys.some(key => sameChord(key, chord))) return;
    event.preventDefault();
    event.stopPropagation();
    deps.post({ type: 'terminal/shortcut', chord });
  };
  deps.win.addEventListener('message', onMessage);
  deps.win.addEventListener('keydown', onKey, true);

  const react = createRoot(deps.root);
  // The Pro notices of the page: their «Pro» link asks the section to go to the plans (seam `Purchase`, pro-entry).
  const notices = proNoticeEnvironment({
    source: { id: deps.editionSource ?? 'fixedPro' },
    navigate: hash => deps.post({ type: 'terminal/navigate', hash }),
  });
  react.render(
    <ProNoticeProvider value={notices}>
      <Root
        follower={follower}
        switchInPage={deps.switchInPage}
        view={view}
        told={deps.toldLifetime ?? NEVER_TOLD}
        freeWords={() => !deps.edition.current().terminalRestoreAfterClose}
        actions={actions}
        pageActions={pageActions}
        placeActions={placeActions}
        here={ownPlace}
        help={help.element}
      />
    </ProNoticeProvider>,
  );

  const onModuleEvent = (event: ModuleEvent): void => {
    if (disposed || view.current().failure !== null) return;
    // What the module says before the workspace is started (its first pane measured early), and while its layout
    // comes back, waits for it.
    if (!module || !sessions || restoring) {
      early.push(event);
      return;
    }
    sessions.onModuleEvent(event);
    memory?.onModuleEvent(event);
    clipboard?.onModuleEvent(event);
    links?.onModuleEvent(event);
    attention?.onModuleEvent(event);
    help.onModuleEvent(event);
    if (event.name === 'pane-closed') {
      const { pane } = event.detail;
      if (view.current().choosing.includes(pane))
        view.set({ choosing: view.current().choosing.filter(p => p !== pane) });
    }
    if (event.name === 'layout-changed' || event.name === 'pane-closed' || event.name === 'pane-opened') follow();
    if (event.name === 'layout-changed' || event.name === 'ready') tellTab();
  };

  return {
    follower,
    onModuleEvent,
    sessions: () => sessions,
    dispose() {
      disposed = true;
      undoState();
      follower.dispose();
      for (const step of undo.splice(0)) step();
      closeWorkspace();
      releaseWorkspace?.();
      help.dispose();
      if (lineTimer !== null) timers.clearTimeout(lineTimer);
      if (noticeTimer !== null) timers.clearTimeout(noticeTimer);
      if (placeTimer !== null) timers.clearTimeout(placeTimer);
      placeUndo?.();
      deps.win.removeEventListener('message', onMessage);
      deps.win.removeEventListener('keydown', onKey, true);
      react.unmount();
    },
  };
};
