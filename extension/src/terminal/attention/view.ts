/**
 * Seam `AttentionView` (AGENTS.md, "Replaceable Behavior") — what «in view» means for a pane of the terminal (step 25,
 * §5.4). The default, `shownVisibleFocused`: all of
 *
 *   1. the Terminal section is shown in its Chrome tab (the main page says so: `terminal/shown`);
 *   2. the page is seen: `document.visibilityState === 'visible'` (its Chrome tab selected, the window not minimised);
 *   3. the window has the focus: `window.top.document.hasFocus()`;
 *   4. the pane's tab is the workspace's active one, and no other pane of it is zoomed over it.
 *
 * The other variant, `shownAndVisible`, leaves the window's focus out. The companion knows none of this (the page tells
 * it nothing); whether the screen is locked or the person idle is not read in this step.
 */
import type { WorkspaceState } from '@extension/terminal-wasm';

/** What the page knows of where it is. */
export interface AttentionSurroundings {
  /** The Terminal section is shown in its Chrome tab (a page opened by its address: always). */
  shown: boolean;
  /** `document.visibilityState === 'visible'`. */
  visible: boolean;
  /** The top window has the focus. */
  focused: boolean;
}

export interface AttentionView {
  /** Whether the person sees the pane now. */
  inView(pane: number, around: AttentionSurroundings, workspace: WorkspaceState): boolean;
}

/** Whether the pane is in the workspace's active tab and not hidden by another pane's zoom. */
export const paneShown = (pane: number, workspace: WorkspaceState): boolean => {
  // `activeTab` is the active tab's index (`tab` is its id).
  const tab = workspace.tabs[workspace.activeTab];
  return !!tab && tab.panes.includes(pane) && (tab.zoomed === null || tab.zoomed === pane);
};

/** The default: the section shown, the page seen, the window focused, the pane's tab selected. */
export const shownVisibleFocused: AttentionView = {
  inView: (pane, around, workspace) => around.shown && around.visible && around.focused && paneShown(pane, workspace),
};

/** Without the window's focus: the section shown, the page seen, the pane's tab selected. */
export const shownAndVisible: AttentionView = {
  inView: (pane, around, workspace) => around.shown && around.visible && paneShown(pane, workspace),
};
