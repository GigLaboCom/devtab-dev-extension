/**
 * The terminal's layout between visits: what comes back when the workspace opens and what is kept as it changes.
 *
 * Opening (once, when the workspace is first shown — `allow` or `watch`; while the terminal is `off` nothing is read or
 * written): the workspace's own layout comes back — a reload, a crash, a tab Chrome brought back itself: the same
 * sessionStorage, the same workspace, in both editions. Without one, with Pro (`terminalRestoreAfterClose`), the
 * newest detached layout that has a session worth bringing back is taken over (seam `TerminalLayoutStore`, `adopt`)
 * and comes back. Without Pro, the sessions of the page that layouts of closed tabs left are ended at once (they could
 * not be shown again: shells no one sees, running until the companion's limit) and those layouts go — in `watch` the
 * page cannot end a session, the layouts go all the same. A project's terminal panel without Pro (`shape`, specs/
 * project-switching.md §6.2) keeps the newest of them instead and takes it over as the workspace's own: its tabs,
 * tiles and names come back with new shells in the project's folder (`layoutWithNewShells`), never its sessions. What
 * comes back, pane by pane, is seam `RestorePolicy` (./restore.ts); the panes get their sessions through
 * `PaneSessions.restore`.
 *
 * Keeping: a change of the layout (`layout-changed`), of a pane's title (`pane-title`), of a pane's session or its end
 * is written LAYOUT_SAVE_DELAY_MS after the last one — the module's `layout_dump()` with each pane's session and title;
 * the same layout again is not written, an empty workspace removes the record. A pane muted (step 25) is kept muted.
 * When the page goes (`pagehide`) what waits is written at once.
 */
import { panesOf, worthBack } from './restore';
import type { TerminalBackend, TerminalSession, TerminalState } from '../backend/types';
import type { Timers } from '../pump';
import type { PaneRestore, RestorePolicy } from './restore';
import type { LayoutNode, TerminalLayout, TerminalLayoutStore } from './store';
import type { ModuleEvent, ModuleLayout, ModuleNode, PaneBinding } from '@extension/terminal-wasm';

/** A change is written this long after the last one. */
export const LAYOUT_SAVE_DELAY_MS = 500;

export interface MemoryModule {
  layoutLoad(layout: ModuleLayout): { panes: number[] };
  layoutDump(): ModuleLayout;
}

/** What the memory needs of the panes' sessions (../sessions.ts). */
export interface MemorySessions {
  restore(panes: readonly PaneRestore[]): void;
  binding(pane: number): PaneBinding | null;
  refresh(): Promise<TerminalState | null>;
}

export interface LayoutMemoryDeps {
  module: MemoryModule;
  sessions: MemorySessions;
  backend: Pick<TerminalBackend, 'end'>;
  store: TerminalLayoutStore;
  policy: RestorePolicy;
  /** This page's workspace, once it holds it. */
  workspace: Promise<string>;
  position(): 'allow' | 'watch' | null;
  edition(): { terminalRestoreAfterClose: boolean };
  /** The wall clock (`savedMs`). */
  clock(): number;
  timers: Timers;
  warn?: (what: string, error: unknown) => void;
  /** Step 25: which panes are muted (kept as `LayoutNode.muted`), and the muted panes of a layout brought back. */
  muted?: { of(pane: number): boolean; restore(panes: readonly number[]): void };
  /**
   * Without Pro, what of a closed tab's layout comes back once its sessions ended (a project's terminal panel:
   * `layoutWithNewShells`); absent: nothing — the layouts go.
   */
  shape?: RestorePolicy;
  /**
   * A project's terminal panel: a workspace that starts as on a first visit tells the running sessions other Chrome
   * tabs show for the same project (specs/project-switching.md §6.3); absent: not told.
   */
  others?: boolean;
}

/** What the opening brought. */
export interface Restored {
  /**
   * The workspace's own layout, a detached one taken over (Pro), a closed tab's layout brought back with new shells
   * (`shape`, without Pro), or none (as on a first visit).
   */
  from: 'own' | 'detached' | 'shape' | null;
  /** Free: closed tabs left running sessions of the page — how many the page ended (0 in `watch`); null: none. */
  closedTab: { ended: number } | null;
  /** The panes the layout put in the workspace (null without one). */
  panes: readonly number[] | null;
  /** Started as on a first visit: the running sessions other open tabs show for the same project (`others`). */
  otherTab?: readonly TerminalSession[];
}

export interface LayoutMemory {
  restore(): Promise<Restored>;
  /** Something the layout keeps may have changed (a pane's session, its end). */
  changed(): void;
  onModuleEvent(event: ModuleEvent): void;
  /** What waits is written now (the page goes). */
  flush(): void;
  dispose(): void;
}

export const startLayoutMemory = (deps: LayoutMemoryDeps): LayoutMemory => {
  const { module, sessions, store } = deps;
  const warn = deps.warn ?? (() => undefined);
  /** Each pane's last title (`pane-title`), and the layout's titles until the panes say theirs. */
  const titles = new Map<number, string>();
  let workspace: string | null = null;
  /** Keeping starts once the opening is done. */
  let ready = false;
  let disposed = false;
  let timer: unknown = null;
  /** The layout last written (or brought back), as a key; null: unknown. */
  let lastKey: string | null = null;

  const paneNode = (pane: number): LayoutNode => {
    const binding = sessions.binding(pane);
    return {
      pane,
      session: binding?.session ?? null,
      title: titles.get(pane) ?? binding?.title ?? null,
      // Step 25: an optional field, the layout's version stays.
      ...(deps.muted?.of(pane) && { muted: true }),
    };
  };
  const node = (from: ModuleNode): LayoutNode =>
    'pane' in from
      ? paneNode(from.pane)
      : { split: from.split, ratio: from.ratio, first: node(from.first), second: node(from.second) };

  /** The layout now, without its time; null: the workspace is empty. */
  const snapshot = (id: string): Omit<TerminalLayout, 'savedMs'> | null => {
    const dumped = module.layoutDump();
    if (dumped.tabs.length === 0) return null;
    return {
      version: 1,
      workspace: id,
      activeTab: dumped.activeTab,
      tabs: dumped.tabs.map(tab => ({
        manualTitle: tab.manualTitle,
        root: node(tab.root),
        focusedPane: tab.focusedPane,
        zoomedPane: tab.zoomedPane,
      })),
    };
  };

  const save = async (): Promise<void> => {
    timer = null;
    if (disposed || !ready || workspace === null || deps.position() === null) return;
    let shot: Omit<TerminalLayout, 'savedMs'> | null;
    try {
      shot = snapshot(workspace);
    } catch (error) {
      warn('read the layout', error);
      return;
    }
    const key = JSON.stringify(shot);
    if (key === lastKey) return;
    lastKey = key;
    try {
      if (shot) await store.save({ ...shot, savedMs: deps.clock() });
      else await store.remove(workspace);
    } catch (error) {
      lastKey = null;
      warn('keep the layout', error);
    }
  };

  const changed = (): void => {
    if (!ready || disposed) return;
    if (timer !== null) deps.timers.clearTimeout(timer);
    timer = deps.timers.setTimeout(() => void save(), LAYOUT_SAVE_DELAY_MS);
  };

  const sessionIn = (state: TerminalState, id: string | null): TerminalSession | undefined =>
    id === null ? undefined : state.sessions.find(s => s.session === id);

  /**
   * Free: the page's sessions closed tabs left are ended (in `allow`), their layouts go — all but `keep`, the one the
   * workspace takes over with new shells.
   */
  const endClosedTabs = async (
    state: TerminalState,
    own: TerminalLayout | null,
    keep: string | null,
  ): Promise<Restored['closedTab']> => {
    const loose = await store.detached();
    if (loose.length === 0) return null;
    const ours = new Set(own ? panesOf(own).map(p => p.session) : []);
    const left = new Map<string, TerminalSession>();
    for (const layout of loose)
      for (const { session } of panesOf(layout)) {
        const found = sessionIn(state, session);
        // A session someone views now (another tab shows it) is not this closed tab's to end.
        if (worthBack(found) && found.origin === 'page' && found.viewers === 0 && !ours.has(found.session))
          left.set(found.session, found);
      }
    const running = [...left.values()].filter(s => s.state === 'running').length;
    let ended = 0;
    if (deps.position() === 'allow')
      for (const session of left.values()) {
        try {
          // An exited one's record goes too (its last screen could not be shown again either).
          const answer = await deps.backend.end(session.session);
          if (answer.ended && session.state === 'running') ended++;
        } catch (error) {
          warn('end a session a closed tab left', error);
        }
      }
    for (const layout of loose) if (layout.workspace !== keep) await store.remove(layout.workspace);
    if (left.size > 0) await sessions.refresh();
    return running > 0 ? { ended } : null;
  };

  /** The running sessions the layouts of other open pages show (each once). */
  const othersOf = async (state: TerminalState, id: string): Promise<TerminalSession[]> => {
    const found = new Map<string, TerminalSession>();
    for (const layout of (await store.held?.()) ?? []) {
      if (layout.workspace === id) continue;
      for (const { session } of panesOf(layout)) {
        const live = sessionIn(state, session);
        if (live?.state === 'running') found.set(live.session, live);
      }
    }
    return [...found.values()];
  };

  /** The newest detached layout with a session worth bringing back, taken over. */
  const adoptOne = async (state: TerminalState, id: string): Promise<TerminalLayout | null> => {
    const loose = await store.detached();
    const back = loose.find(layout => panesOf(layout).some(p => worthBack(sessionIn(state, p.session))));
    return back ? store.adopt(back.workspace, id) : null;
  };

  const restore = async (): Promise<Restored> => {
    const none: Restored = { from: null, closedTab: null, panes: null };
    const id = await deps.workspace;
    workspace = id;
    if (disposed || deps.position() === null) return none;
    const state = await sessions.refresh();
    // Without the sessions nothing can be told apart: nothing comes back, and nothing is written this visit.
    if (!state || disposed) return none;
    try {
      const own = await store.load(id);
      const withPro = deps.edition().terminalRestoreAfterClose;
      // Without Pro, a shape to bring back: the newest closed tab's layout, its sessions ended with the others'.
      const shaped = !withPro && !own && deps.shape ? ((await store.detached())[0] ?? null) : null;
      const closedTab = withPro ? null : await endClosedTabs(state, own, shaped?.workspace ?? null);
      const layout =
        own ?? (withPro ? await adoptOne(state, id) : shaped ? await store.adopt(shaped.workspace, id) : null);
      const from = own ? 'own' : layout ? (withPro ? 'detached' : 'shape') : null;
      const policy = from === 'shape' && deps.shape ? deps.shape : deps.policy;
      const plan = layout && !disposed ? policy(layout, state) : null;
      if (!layout || !plan) {
        const otherTab = deps.others ? await othersOf(state, id) : [];
        return { ...none, closedTab, ...(otherTab.length > 0 && { otherTab }) };
      }
      let panes: number[];
      try {
        panes = module.layoutLoad(plan.layout).panes;
      } catch (error) {
        // The module refused it: the record goes, the workspace starts as on a first visit.
        warn('bring the layout back', error);
        await store.remove(id);
        return { ...none, closedTab };
      }
      const loaded = new Set(panes);
      for (const pane of plan.panes) if (pane.title) titles.set(pane.pane, pane.title);
      sessions.restore(plan.panes.filter(pane => loaded.has(pane.pane)));
      // Step 25: the panes that were muted stay muted.
      deps.muted?.restore(panesOf(layout).flatMap(node => (node.muted && loaded.has(node.pane) ? [node.pane] : [])));
      lastKey = JSON.stringify({ ...layout, savedMs: undefined });
      return { from, closedTab, panes };
    } catch (error) {
      warn('read the layouts', error);
      return none;
    } finally {
      ready = !disposed;
    }
  };

  return {
    restore,
    changed,
    onModuleEvent(event) {
      switch (event.name) {
        case 'pane-title':
          titles.set(event.detail.pane, event.detail.title);
          changed();
          return;
        case 'pane-closed':
          titles.delete(event.detail.pane);
          changed();
          return;
        case 'layout-changed':
          changed();
          return;
        default:
          return;
      }
    },
    flush() {
      if (timer === null) return;
      deps.timers.clearTimeout(timer);
      void save();
    },
    dispose() {
      disposed = true;
      if (timer !== null) deps.timers.clearTimeout(timer);
      timer = null;
    },
  };
};
