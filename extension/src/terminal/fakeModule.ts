/**
 * For the tests: the terminal module as the page sees it (./section.tsx `SectionModule`), in memory — a workspace of
 * tabs and panes as the module keeps it (one tab with pane 1 at the start), every call recorded, and the module's
 * events sent as the module sends them: a microtask after the call that caused them, to `onEvent`. A pane's output is
 * kept as bytes (a reset forgets them); `feedCost` moves the test's clock for each piece fed (the pump's slices), `syncOpen` is what
 * `pane_feed` answers, `replies` what a pane's core owes its program next. A layout loaded keeps its trees until a tab
 * changes (a changed tab dumps its panes as splits to the right, half and half); like the module's, a layout loaded
 * sends no `pane-opened` (the page binds its panes), closes the panes it does not have and measures the shown tab's
 * panes (`pane-resize`). Step 21: `set_links`, `link_modifier` and `pane_link_resolved` are recorded; step 25:
 * `pane_replay` and `pane_marks`. Not part of the app.
 */
import type { SectionModule } from './section';
import type {
  LinkOptions,
  ModuleAction,
  ModuleEvent,
  ModuleLayout,
  ModuleNode,
  OptionsUpdate,
  PaneBinding,
  PaneEnded,
  PaneMarks,
  PathAnswer,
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
  /** Every `layout_load`, in order. */
  readonly loads: ModuleLayout[];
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
  /** Step 21: every `set_links`, `link_modifier` and `pane_link_resolved`, in order. */
  readonly linkOptions: LinkOptions[];
  readonly linkModifiers: Array<{ held: boolean; alternate: boolean; third: boolean; fourth: boolean }>;
  readonly linkAnswers: Array<{ pane: number; request: number; answer: PathAnswer | null }>;
  /** Step 25: every `pane_replay` and every `pane_marks`, in order; each pane's marks now. */
  readonly replays: Array<{ pane: number; replay: boolean }>;
  readonly markings: Array<{ pane: number; marks: PaneMarks | null }>;
  readonly marks: Map<number, PaneMarks>;
}

interface Tab {
  tab: number;
  panes: number[];
  manualTitle: string | null;
  /** The tree a layout gave, until the tab changes. */
  root: ModuleNode | null;
  /** The tab's focused pane (the focus of the workspace while it is shown). */
  focused: number | null;
}

const leaves = (node: ModuleNode): number[] =>
  'pane' in node ? [node.pane] : [...leaves(node.first), ...leaves(node.second)];
/** A changed tab's tree: its panes split to the right, half and half. */
const chain = (panes: readonly number[]): ModuleNode =>
  panes.length === 1
    ? { pane: panes[0]! }
    : { split: 'right', ratio: 0.5, first: { pane: panes[0]! }, second: chain(panes.slice(1)) };

/** `empty`: the workspace starts with no tab (the section's states before the first pane). */
export const fakeModule = ({ empty = false }: { empty?: boolean } = {}): FakeModule => {
  const tabs: Tab[] = empty ? [] : [{ tab: 1, panes: [1], manualTitle: null, root: null, focused: 1 }];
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
    tab.root = null;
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
    loads: [],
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
          tabs.push({ tab, panes: [pane], manualTitle: null, root: null, focused: pane });
          activeTab = tabs.length - 1;
          focusedPane = pane;
          emit({ name: 'layout-changed', detail: {} });
          module.measure(pane);
          return { tab, pane };
        }
        case 'split': {
          const pane = nextPane++;
          const from = focusedPane;
          const shown = tabs[activeTab];
          if (shown) {
            shown.panes.push(pane);
            shown.root = null;
            shown.focused = pane;
          }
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
        case 'focusPane': {
          focusedPane = action.pane;
          const holder = tabs.find(t => t.panes.includes(action.pane));
          if (holder) holder.focused = action.pane;
          return {};
        }
        case 'renameTab': {
          const shown = tabs[activeTab];
          if (shown) shown.manualTitle = action.title;
          emit({ name: 'layout-changed', detail: {} });
          return {};
        }
        default:
          return {};
      }
    },
    state: (): WorkspaceState => ({
      tabs: tabs.map(t => ({
        tab: t.tab,
        title: t.manualTitle ?? 'shell',
        manualTitle: t.manualTitle,
        panes: [...t.panes],
        activity: false,
        bell: false,
        zoomed: null,
      })),
      activeTab,
      focusedPane,
      menuOpen: false,
    }),
    layoutLoad(layout) {
      module.loads.push(layout);
      const loaded = layout.tabs.map(t => leaves(t.root));
      const all = loaded.flat();
      if (new Set(all).size !== all.length) throw new Error('layout_load: a pane twice');
      const before = new Set(tabs.flatMap(t => t.panes));
      for (const pane of before) if (!all.includes(pane)) closePane(pane);
      tabs.splice(
        0,
        tabs.length,
        ...layout.tabs.map((t, index) => ({
          tab: nextTab++,
          panes: loaded[index]!,
          manualTitle: t.manualTitle,
          root: t.root,
          focused: t.focusedPane,
        })),
      );
      activeTab = Math.min(layout.activeTab, Math.max(0, tabs.length - 1));
      focusedPane = layout.tabs[activeTab]?.focusedPane ?? null;
      nextPane = Math.max(nextPane, ...all.map(pane => pane + 1));
      for (const pane of tabs[activeTab]?.panes ?? [])
        emit({ name: 'pane-resize', detail: { pane, columns: 80, lines: 24 } });
      return { panes: all };
    },
    layoutDump: () => ({
      activeTab,
      tabs: tabs.map(t => ({
        manualTitle: t.manualTitle,
        root: t.root ?? chain(t.panes),
        focusedPane: t.focused !== null && t.panes.includes(t.focused) ? t.focused : t.panes[0]!,
        zoomedPane: null,
      })),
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
      // The core starts afresh: what it was fed before is gone from its screen.
      module.resets.push(pane);
      module.fed.delete(pane);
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
    linkOptions: [],
    linkModifiers: [],
    linkAnswers: [],
    setLinks(options) {
      module.linkOptions.push(options);
    },
    linkModifier(held, alternate, third, fourth) {
      module.linkModifiers.push({ held, alternate, third, fourth });
    },
    paneLinkResolved(pane, request, answer) {
      module.linkAnswers.push({ pane, request, answer });
    },
    replays: [],
    markings: [],
    marks: new Map(),
    paneReplay(pane, replay) {
      module.replays.push({ pane, replay });
    },
    paneMarks(pane, marks) {
      module.markings.push({ pane, marks });
      if (marks) module.marks.set(pane, marks);
      else module.marks.delete(pane);
    },
  };
  return module;
};
