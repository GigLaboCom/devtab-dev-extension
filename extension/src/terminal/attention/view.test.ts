import { paneShown, shownAndVisible, shownVisibleFocused } from './view';
import { describe, expect, it } from 'vitest';
import type { AttentionSurroundings } from './view';
import type { WorkspaceState } from '@extension/terminal-wasm';

const workspace = (activeTab: number, zoomed: number | null = null): WorkspaceState => ({
  tabs: [
    { tab: 7, title: 'a', manualTitle: null, panes: [1], activity: false, bell: false, zoomed: null },
    { tab: 9, title: 'b', manualTitle: null, panes: [2, 3], activity: false, bell: false, zoomed },
  ],
  activeTab,
  focusedPane: null,
  menuOpen: false,
});
const ALL: AttentionSurroundings = { shown: true, visible: true, focused: true };

describe('AttentionView (in_view_rules)', () => {
  it('sees a pane of the selected tab while the section is shown, the page seen and the window focused', () => {
    expect(shownVisibleFocused.inView(2, ALL, workspace(1))).toBe(true);
  });

  it('each of these puts the pane out of view: its tab not selected, the page hidden, no focus, another zoomed', () => {
    expect(shownVisibleFocused.inView(2, ALL, workspace(0))).toBe(false);
    expect(shownVisibleFocused.inView(2, { ...ALL, visible: false }, workspace(1))).toBe(false);
    expect(shownVisibleFocused.inView(2, { ...ALL, focused: false }, workspace(1))).toBe(false);
    expect(shownVisibleFocused.inView(2, ALL, workspace(1, 3))).toBe(false);
    expect(shownVisibleFocused.inView(2, { ...ALL, shown: false }, workspace(1))).toBe(false);
  });

  it('reads `activeTab` as the index, not the tab’s id', () => {
    expect(paneShown(2, workspace(1))).toBe(true);
    expect(paneShown(1, workspace(0))).toBe(true);
    expect(paneShown(3, workspace(1, 3))).toBe(true);
  });

  it('the variant without the focus still needs the section shown and the page seen', () => {
    expect(shownAndVisible.inView(2, { ...ALL, focused: false }, workspace(1))).toBe(true);
    expect(shownAndVisible.inView(2, { ...ALL, visible: false }, workspace(1))).toBe(false);
  });
});
