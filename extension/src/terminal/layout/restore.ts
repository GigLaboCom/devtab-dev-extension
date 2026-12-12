/**
 * Seam `RestorePolicy` (AGENTS.md, "Replaceable Behavior") — what of a stored layout comes back when the terminal
 * opens: the layout the module takes (`ModuleLayout`: the stored one without sessions and titles) and, pane by pane,
 * what the pane gets. The default, `layoutAndLiveSessions`: the whole layout; a pane whose session the companion still
 * has — running, or exited with a code (its last screen, then the line «exited … while this terminal was closed») — is
 * attached again from the oldest byte kept; a pane whose session is gone (ended, or the companion started again) shows
 * «This session is no longer running», and Enter there starts a new shell; a pane that had no session gets what a new
 * pane gets. No command runs by itself.
 *
 * `layoutWithNewShells` — a project's terminal panel without Pro, after a closed tab (specs/project-switching.md
 * §6.2): the whole layout, every pane as a new one (a new shell in the project's folder), whatever its session was.
 */
import type { TerminalSession, TerminalState } from '../backend/types';
import type { LayoutNode, TerminalLayout } from './store';
import type { ModuleLayout, ModuleNode } from '@extension/terminal-wasm';

/** What one pane of the layout gets; `title` is the pane's last title, shown until the program says its own. */
export type PaneRestore = { pane: number; title: string | null } & (
  { kind: 'attach'; session: TerminalSession } | { kind: 'gone'; session: string } | { kind: 'fresh' }
);

export interface RestorePlan {
  layout: ModuleLayout;
  panes: PaneRestore[];
}

/** Seam `RestorePolicy`: what of a stored layout comes back (null: nothing — the workspace starts as on a first visit). */
export type RestorePolicy = (layout: TerminalLayout, state: TerminalState) => RestorePlan | null;

/** A session worth bringing back: running, or exited with a code (one ended without a code is not). */
export const worthBack = (session: TerminalSession | undefined): session is TerminalSession =>
  session !== undefined && (session.state === 'running' || typeof session.code === 'number');

const moduleNode = (node: LayoutNode): ModuleNode =>
  'pane' in node
    ? { pane: node.pane }
    : { split: node.split, ratio: node.ratio, first: moduleNode(node.first), second: moduleNode(node.second) };

/** The stored layout as the module takes it. */
export const moduleLayoutOf = (layout: TerminalLayout): ModuleLayout => ({
  activeTab: layout.activeTab,
  tabs: layout.tabs.map(tab => ({
    manualTitle: tab.manualTitle,
    root: moduleNode(tab.root),
    focusedPane: tab.focusedPane,
    zoomedPane: tab.zoomedPane,
  })),
});

/** The layout's panes, in the order of its tabs and trees. */
export const panesOf = (layout: TerminalLayout): Array<Extract<LayoutNode, { pane: number }>> => {
  const panes: Array<Extract<LayoutNode, { pane: number }>> = [];
  const walk = (node: LayoutNode): void => {
    if ('pane' in node) panes.push(node);
    else {
      walk(node.first);
      walk(node.second);
    }
  };
  for (const tab of layout.tabs) walk(tab.root);
  return panes;
};

/** The default: the layout and the sessions the companion still has. */
export const layoutAndLiveSessions: RestorePolicy = (layout, state) => ({
  layout: moduleLayoutOf(layout),
  panes: panesOf(layout).map(({ pane, session, title }): PaneRestore => {
    if (session === null) return { pane, title, kind: 'fresh' };
    const found = state.sessions.find(s => s.session === session);
    return worthBack(found) ? { pane, title, kind: 'attach', session: found } : { pane, title, kind: 'gone', session };
  }),
});

/** A closed tab's layout without its sessions: the tabs, tiles and names, each pane a new shell (Free, a project's panel). */
export const layoutWithNewShells: RestorePolicy = layout => ({
  layout: moduleLayoutOf(layout),
  panes: panesOf(layout).map(({ pane, title }): PaneRestore => ({ pane, title, kind: 'fresh' })),
});
