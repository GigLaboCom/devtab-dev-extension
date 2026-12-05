/**
 * For the tests: the terminal module as the page sees it (./section.tsx `SectionModule`), in memory — a workspace of
 * tabs and panes as the module keeps it (one tab with pane 1 at the start), every call recorded, and the module's
 * events sent as the module sends them: a microtask after the call that caused them, to `onEvent`. A pane's output is
 * kept as bytes; `feedCost` moves the test's clock for each piece fed (the pump's slices), `syncOpen` is what
 * `pane_feed` answers, `replies` what a pane's core owes its program next. Not part of the app.
 */
import type { SectionModule } from './section';
import type {
  ModuleAction,
  ModuleEvent,
  OptionsUpdate,
  PaneBinding,
  PaneEnded,
  WorkspaceState,
} from '@extension/terminal-wasm';

export interface FakeModule extends SectionModule {
  readonly acts: ModuleAction[];
  readonly bound: Map<number, PaneBinding | null>;
  /** Every `pane_bind`, in order. */
  readonly binds: Array<{ pane: number; binding: PaneBinding | null }>;
  readonly ended: Map<number, PaneEnded | null>;
  /** Every `pane_ended`, in order. */
  readonly endings: Array<{ pane: number; ended: PaneEnded | null }>;
  /** Each pane's output fed, in order. */
  readonly fed: Map<number, Uint8Array[]>;
  /** Every `pane_feed`, in order. */
  readonly feeds: Array<{ pane: number; bytes: number }>;
  readonly resets: number[];
  readonly notices: Array<string | null>;
  readonly options: OptionsUpdate[];
  readonly replies: Map<number, Uint8Array>;
  /** The module's events go here (the page's `onModuleEvent`). */
  onEvent: (event: ModuleEvent) => void;
  /** The clock `pane_feed` moves: `feedCost` ms for each piece. */
  feedCost: number;
  clock: { now: number };
  syncOpen: boolean;
  modes: Map<number, number>;
  /** A pane measured: its `pane-opened` (the module sends it once the view measured a new pane). */
  measure(
    pane: number,
    start?: { kind: 'home' } | { kind: 'like'; pane: number },
    columns?: number,
    lines?: number,
  ): void;
  emit(event: ModuleEvent): void;
  /** The text a pane was fed. */
  text(pane: number): string;
}

interface Tab {
  tab: number;
  panes: number[];
}

/** `empty`: the workspace starts with no tab (the section's states before the first pane). */
export const fakeModule = ({ empty = false }: { empty?: boolean } = {}): FakeModule => {
  const tabs: Tab[] = empty ? [] : [{ tab: 1, panes: [1] }];
  let activeTab = 0;
  let focusedPane: number | null = empty ? null : 1;
  let nextPane = 2;
  let nextTab = 2;
  const decoder = new TextDecoder();

  const emit = (event: ModuleEvent): void => {
    queueMicrotask(() => module.onEvent(event));
  };
  const closePane = (pane: number): void => {
    const index = tabs.findIndex(t => t.panes.includes(pane));
    if (index < 0) throw new Error(`no pane ${pane}`);
    const tab = tabs[index]!;
    tab.panes = tab.panes.filter(p => p !== pane);
    if (tab.panes.length === 0) {
      tabs.splice(index, 1);
      activeTab = Math.max(0, Math.min(activeTab, tabs.length - 1));
    }
    if (focusedPane === pane) focusedPane = tabs[activeTab]?.panes[0] ?? null;
    const binding = module.bound.get(pane);
    module.bound.delete(pane);
    emit({ name: 'pane-closed', detail: { pane, session: binding?.session ?? null } });
  };

  const module: FakeModule = {
    acts: [],
    bound: new Map(),
    binds: [],
    ended: new Map(),
    endings: [],
    fed: new Map(),
    feeds: [],
    resets: [],
    notices: [],
    options: [],
    replies: new Map(),
    onEvent: () => undefined,
    feedCost: 0,
    clock: { now: 0 },
    syncOpen: false,
    modes: new Map(),
    act(action) {
      module.acts.push(action);
      switch (action.action) {
        case 'newTab': {
          const pane = nextPane++;
          const tab = nextTab++;
          tabs.push({ tab, panes: [pane] });
          activeTab = tabs.length - 1;
          focusedPane = pane;
          emit({ name: 'layout-changed', detail: {} });
          module.measure(pane);
          return { tab, pane };
        }
        case 'split': {
          const pane = nextPane++;
          const from = focusedPane;
          tabs[activeTab]?.panes.push(pane);
          focusedPane = pane;
          emit({ name: 'layout-changed', detail: {} });
          if (from !== null) module.measure(pane, { kind: 'like', pane: from });
          return { pane };
        }
        case 'closePane':
          closePane(action.pane ?? focusedPane ?? -1);
          emit({ name: 'layout-changed', detail: {} });
          return {};
        case 'closeTab': {
          const tab = tabs.find(t => t.tab === (action.tab ?? tabs[activeTab]?.tab));
          if (tab) for (const pane of [...tab.panes]) closePane(pane);
          emit({ name: 'layout-changed', detail: {} });
          return {};
        }
        case 'focusPane':
          focusedPane = action.pane;
          return {};
        default:
          return {};
      }
    },
    state: (): WorkspaceState => ({
      tabs: tabs.map(t => ({
        tab: t.tab,
        title: 'shell',
        manualTitle: null,
        panes: [...t.panes],
        activity: false,
        bell: false,
        zoomed: null,
      })),
      activeTab,
      focusedPane,
      menuOpen: false,
    }),
    paneBind(pane, binding) {
      module.bound.set(pane, binding);
      module.binds.push({ pane, binding });
    },
    paneFeed(pane, bytes) {
      module.fed.set(pane, [...(module.fed.get(pane) ?? []), bytes.slice()]);
      module.feeds.push({ pane, bytes: bytes.length });
      module.clock.now += module.feedCost;
      return module.syncOpen;
    },
    paneReset(pane) {
      module.resets.push(pane);
    },
    paneTakeReplies(pane) {
      const owed = module.replies.get(pane) ?? new Uint8Array();
      module.replies.delete(pane);
      return owed;
    },
    paneModes: pane => module.modes.get(pane) ?? 0,
    paneEnded(pane, ended) {
      module.ended.set(pane, ended);
      module.endings.push({ pane, ended });
    },
    tick: () => module.syncOpen,
    notice(text) {
      module.notices.push(text);
    },
    setOptions(update) {
      module.options.push(update);
    },
    measure(pane, start = { kind: 'home' }, columns = 80, lines = 24) {
      const tab = tabs.find(t => t.panes.includes(pane))?.tab ?? 0;
      emit({ name: 'pane-opened', detail: { pane, tab, columns, lines, start } });
    },
    emit,
    text: pane => (module.fed.get(pane) ?? []).map(bytes => decoder.decode(bytes)).join(''),
  };
  return module;
};
