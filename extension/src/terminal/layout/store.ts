/**
 * Seam `TerminalLayoutStore` (AGENTS.md, "Replaceable Behavior") — where the terminal page keeps its workspace's layout
 * between visits: the tabs, their trees and ratios, the manual names, and each pane's session and last title (never
 * the output: the screens come back from the companion's buffer). The default, `chromeStorageLayouts`, is
 * chrome.storage.local, key `terminalLayouts`: one layout per workspace (the terminal of one Chrome tab, ./holders.ts)
 * and the ids of the detached ones — layouts no open page holds, their Chrome tab gone — newest first; past
 * MAX_DETACHED_LAYOUTS the oldest go. A record of another version or shape is dropped whole, a layout of a bad shape
 * alone; the workspace then starts as on a first visit. The record's changes go one page at a time
 * (`WorkspaceHolders.serially`): a read, a change, a write.
 */
import { isWorkspace, pageHolders } from './holders';
import type { WorkspaceHolders } from './holders';

/** The record's version. */
export const LAYOUT_VERSION = 1;
/** Detached layouts kept. */
export const MAX_DETACHED_LAYOUTS = 8;
/** chrome.storage.local key. */
export const TERMINAL_LAYOUTS_KEY = 'terminalLayouts';

/** A pane (its session and last title: shown before it is attached) or a split of two. `muted` is step 25's. */
export type LayoutNode =
  | { pane: number; session: string | null; title: string | null; muted?: boolean }
  | { split: 'right' | 'down'; ratio: number; first: LayoutNode; second: LayoutNode };

export interface LayoutTab {
  manualTitle: string | null;
  root: LayoutNode;
  focusedPane: number;
  zoomedPane: number | null;
}

export interface TerminalLayout {
  version: typeof LAYOUT_VERSION;
  /** `w_` and ten base32 characters. */
  workspace: string;
  savedMs: number;
  activeTab: number;
  tabs: LayoutTab[];
}

export interface StoredLayouts {
  version: typeof LAYOUT_VERSION;
  layouts: Record<string, TerminalLayout>;
  detached: string[];
}

export interface TerminalLayoutStore {
  load(workspace: string): Promise<TerminalLayout | null>;
  save(layout: TerminalLayout): Promise<void>;
  /** Layouts whose Chrome tab is gone, newest first. */
  detached(): Promise<TerminalLayout[]>;
  /** Takes a detached layout over as this workspace's (moves it under the new id). */
  adopt(from: string, to: string): Promise<TerminalLayout | null>;
  remove(workspace: string): Promise<void>;
  /** The layouts open pages hold (other Chrome tabs' workspaces, and this one's); absent: not told. */
  held?(): Promise<TerminalLayout[]>;
}

/** Deeper than the module's panes allow is no layout of ours. */
const MAX_DEPTH = 32;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isPane = (value: unknown): value is number => Number.isInteger(value) && (value as number) > 0;
const isText = (value: unknown): value is string | null => value === null || typeof value === 'string';

const nodeOk = (node: unknown, panes: Set<number>, depth: number): boolean => {
  if (!isObject(node) || depth > MAX_DEPTH) return false;
  if ('pane' in node) {
    if (!isPane(node['pane']) || panes.has(node['pane'])) return false;
    panes.add(node['pane']);
    return (
      isText(node['session']) &&
      isText(node['title']) &&
      (node['muted'] === undefined || typeof node['muted'] === 'boolean')
    );
  }
  const ratio = node['ratio'];
  return (
    (node['split'] === 'right' || node['split'] === 'down') &&
    typeof ratio === 'number' &&
    ratio > 0 &&
    ratio < 1 &&
    nodeOk(node['first'], panes, depth + 1) &&
    nodeOk(node['second'], panes, depth + 1)
  );
};

/** Whether a stored value is a layout of this version, its panes once each. */
export const isLayout = (value: unknown): value is TerminalLayout => {
  if (!isObject(value) || value['version'] !== LAYOUT_VERSION || !isWorkspace(value['workspace'])) return false;
  const { savedMs, activeTab, tabs } = value;
  if (typeof savedMs !== 'number' || !Number.isFinite(savedMs)) return false;
  if (!Number.isInteger(activeTab) || (activeTab as number) < 0 || !Array.isArray(tabs)) return false;
  const panes = new Set<number>();
  return tabs.every(
    tab =>
      isObject(tab) &&
      isText(tab['manualTitle']) &&
      isPane(tab['focusedPane']) &&
      (tab['zoomedPane'] === null || isPane(tab['zoomedPane'])) &&
      nodeOk(tab['root'], panes, 0),
  );
};

const empty = (): StoredLayouts => ({ version: LAYOUT_VERSION, layouts: {}, detached: [] });

/** The stored record as this version reads it; null: of another version or shape (dropped whole). */
export const storedOf = (raw: unknown): StoredLayouts | null => {
  if (raw === undefined) return empty();
  if (!isObject(raw) || raw['version'] !== LAYOUT_VERSION || !isObject(raw['layouts'])) return null;
  if (!Array.isArray(raw['detached'])) return null;
  const layouts: Record<string, TerminalLayout> = {};
  for (const [workspace, layout] of Object.entries(raw['layouts']))
    if (isLayout(layout) && layout.workspace === workspace) layouts[workspace] = layout;
  const detached = raw['detached'].filter((id): id is string => typeof id === 'string' && id in layouts);
  return { version: LAYOUT_VERSION, layouts, detached };
};

const newestFirst = (a: TerminalLayout, b: TerminalLayout): number =>
  b.savedMs - a.savedMs || (a.workspace < b.workspace ? -1 : 1);

export interface LayoutStoreDeps {
  area: Pick<chrome.storage.StorageArea, 'get' | 'set' | 'remove'>;
  holders: Pick<WorkspaceHolders, 'held' | 'serially'>;
  /** The record's key: `terminalLayouts` (the Terminal section) when absent; a project's terminal panel has its own. */
  key?: string;
}

/** The record of a project's terminal panel (the Projects section): its layouts apart from the Terminal section's. */
export const projectLayoutsKey = (project: string): string => `${TERMINAL_LAYOUTS_KEY}.${project}`;

export const layoutStore = ({ area, holders, key = TERMINAL_LAYOUTS_KEY }: LayoutStoreDeps): TerminalLayoutStore => {
  /** The record, a bad one dropped from the storage. */
  const read = async (): Promise<StoredLayouts> => {
    const raw: unknown = (await area.get(key))[key];
    const stored = storedOf(raw);
    if (stored) return stored;
    await area.remove(key);
    return empty();
  };
  const write = (stored: StoredLayouts): Promise<void> => area.set({ [key]: stored });
  /** One change of the record, one page at a time. */
  const change = <T>(work: (stored: StoredLayouts) => T): Promise<T> =>
    holders.serially(async () => {
      const stored = await read();
      const before = JSON.stringify(stored);
      const result = work(stored);
      if (JSON.stringify(stored) !== before) await write(stored);
      return result;
    });
  const drop = (stored: StoredLayouts, workspace: string): void => {
    delete stored.layouts[workspace];
    stored.detached = stored.detached.filter(id => id !== workspace);
  };

  return {
    load: workspace => change(stored => stored.layouts[workspace] ?? null),
    save: layout =>
      change(stored => {
        drop(stored, layout.workspace);
        stored.layouts[layout.workspace] = layout;
      }),
    async detached() {
      const held = await holders.held();
      return change(stored => {
        const loose = Object.values(stored.layouts)
          .filter(layout => !held.has(layout.workspace))
          .sort(newestFirst);
        for (const old of loose.slice(MAX_DETACHED_LAYOUTS)) drop(stored, old.workspace);
        const kept = loose.slice(0, MAX_DETACHED_LAYOUTS);
        stored.detached = kept.map(layout => layout.workspace);
        return kept;
      });
    },
    adopt: (from, to) =>
      change(stored => {
        const layout = stored.layouts[from];
        if (!layout) return null;
        drop(stored, from);
        drop(stored, to);
        const adopted = { ...layout, workspace: to };
        stored.layouts[to] = adopted;
        return adopted;
      }),
    remove: workspace => change(stored => drop(stored, workspace)),
    async held() {
      const held = await holders.held();
      return change(stored => Object.values(stored.layouts).filter(layout => held.has(layout.workspace)));
    },
  };
};

/** chrome.storage.local under `key`, the page's holders (both read at the first use). */
const chromeStorageAt = (key: string): TerminalLayoutStore => {
  let pageStore: TerminalLayoutStore | null = null;
  const page = (): TerminalLayoutStore =>
    (pageStore ??= layoutStore({ area: chrome.storage.local, holders: pageHolders, key }));
  return {
    load: workspace => page().load(workspace),
    save: layout => page().save(layout),
    detached: () => page().detached(),
    adopt: (from, to) => page().adopt(from, to),
    remove: workspace => page().remove(workspace),
    held: () => page().held?.() ?? Promise.resolve([]),
  };
};

/** The default: chrome.storage.local, `terminalLayouts`. */
export const chromeStorageLayouts: TerminalLayoutStore = chromeStorageAt(TERMINAL_LAYOUTS_KEY);

/**
 * A project's terminal panel: chrome.storage.local, `terminalLayouts.<project>` — its detached layouts are only that
 * project's to take over, and the Terminal section never takes one of them.
 */
export const chromeStorageProjectLayouts = (project: string): TerminalLayoutStore =>
  chromeStorageAt(projectLayoutsKey(project));
