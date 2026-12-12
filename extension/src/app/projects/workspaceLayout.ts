/**
 * The seam `WorkspaceLayout` (D35; AGENTS.md, "Replaceable Behavior"): how an open project's parts are arranged on the
 * page. The parts — the tree, the Commit window, the editor, the history, find in files — are the same whatever the
 * arrangement; the companion's specification (§8.4) names other arrangements of them (the Commit window as a column
 * of its own, or in the centre with the tree behind «Go to file»). The section's composition root
 * (src/projects/behaviors.ts) names the one in use and where it remembers its panels (`LayoutMemory`); the page
 * imports this interface only.
 */
import type { PanelView } from '@src/projects/layout';
import type { LayoutMemory } from '@src/projects/layoutMemory';
import type { TilesMemory } from '@src/projects/tilesMemory';
import type { ComponentType, ReactNode } from 'react';

export interface WorkspaceParts {
  files: ReactNode;
  commit: ReactNode;
  editor: ReactNode;
  history: ReactNode;
  /** The git history (D71): the Commits view; absent, the panel has no such view. */
  log?: ReactNode;
  find: ReactNode;
  /**
   * The project's terminal (specs/project-panels.md): drawn with whether it is on screen and a new number each time it
   * should take the keyboard; absent, the panel has no such view.
   */
  terminal?: (view: { shown: boolean; focus: number }) => ReactNode;
}

export interface WorkspaceLayoutProps {
  parts: WorkspaceParts;
  /** How many files have changes (the Commit view's count); null before the project's status is read. */
  changes: number | null;
  memory: LayoutMemory;
  /** The open project's id: its bottom panel's tiles are its own. */
  project?: string;
  /** Where each project's tiles are remembered; absent: for the page's life only. */
  tilesMemory?: TilesMemory;
  /** A view asked for from outside the panels (a search started, a file's history asked for); a new `n` each time. */
  reveal: { view: PanelView; n: number } | null;
  /**
   * A view's key pressed (D38), a new `n` each time: as an IDE's tool-window key — hidden, the view shows and takes the
   * keyboard; showing while the keyboard is elsewhere, it takes the keyboard; holding the keyboard, its panel hides.
   */
  activate?: { view: PanelView; n: number } | null;
  /** A view switch's tooltip with the view's key now. */
  hintOf?: (view: PanelView, title: string) => { title: string; 'aria-keyshortcuts'?: string };
}

export type WorkspaceLayout = ComponentType<WorkspaceLayoutProps> & { readonly id: string };
