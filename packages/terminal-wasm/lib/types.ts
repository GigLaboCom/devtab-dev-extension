/**
 * The terminal module's interface to the page (the overview's §9): data crosses as JSON and bytes, never code. One
 * interface for either core — the page does not know which is inside (`stats().core` names it).
 */

/** `#rrggbb` everywhere; `selection` is painted over the background already, opaque. */
export interface TerminalPalette {
  foreground: string;
  background: string;
  cursor: string;
  selection: string;
  /** Exactly 16. */
  ansi: string[];
  tabBar: string;
  tabActive: string;
  tabForeground: string;
  tabActiveForeground: string;
  border: string;
  accent: string;
  muted: string;
  cursorText: string;
  selectionForeground: string;
  dimForeground: string;
}

/** The words the module draws, in the page's language. */
export interface ModuleTexts {
  newTab: string;
  closeTab: string;
  closePane: string;
  menuCopy: string;
  menuPaste: string;
  menuSelectAll: string;
  menuClearScrollback: string;
  typingOff: string;
  endedExit: string;
  endedRestart: string;
  endedEnded: string;
  endedOff: string;
  watchPerson: string;
}

export interface ModuleOptions {
  /** CSS pixels. */
  fontSize: number;
  palette: TerminalPalette;
  /** Any object in this step: the module keeps the words for the steps that draw them. */
  texts: ModuleTexts | Record<string, string>;
  rightButton: 'menu' | 'copy-or-menu' | 'copy-on-select';
  /** Option for the mouse: Shift and Option keep the mouse with the terminal on a Mac. */
  mac: boolean;
  historyBudgetBytes: number;
  /** 1 — off; 3, 4.5 or 7. */
  minimumContrast: number;
  /** Bold 0–7 drawn as the bright 8–15. */
  boldIsBright: boolean;
  backend?: 'auto' | 'webgpu' | 'webgl';
}

/** What `set_options` takes: a part of the options (the graphics stay as the window started). */
export type OptionsUpdate = Partial<Omit<ModuleOptions, 'backend'>>;

export interface PaneBinding {
  session: string;
  origin: 'page' | 'person';
  input: boolean;
  lead: boolean;
  title?: string;
}

export interface PaneEnded {
  kind: 'exit' | 'restart' | 'ended' | 'off';
  code?: number | null;
}

export type ModuleAction =
  | { action: 'newTab' }
  | { action: 'closeTab'; tab?: number }
  | { action: 'closePane'; pane?: number }
  | { action: 'selectTab'; index: number }
  | { action: 'stepTab'; delta: 1 | -1 }
  | { action: 'split'; direction: 'right' | 'down' }
  | { action: 'focus'; direction: 'left' | 'right' | 'up' | 'down' }
  | { action: 'stepPane'; delta: 1 | -1 }
  | { action: 'focusPane'; pane: number }
  | { action: 'resize'; direction: 'left' | 'right' | 'up' | 'down' }
  | { action: 'zoom' }
  | { action: 'renameTab'; title: string | null }
  | {
      action: 'layout';
      preset: 'main-vertical' | 'main-horizontal' | 'even-horizontal' | 'even-vertical' | 'tiled' | 'next';
    }
  | { action: 'clear'; pane?: number }
  | { action: 'selectAll'; pane?: number }
  | { action: 'takeSelection'; pane?: number; clear: boolean }
  | { action: 'scroll'; pane?: number; lines: number }
  | { action: 'scrollToBottom'; pane?: number }
  | { action: 'menuMove'; delta: 1 | -1 }
  | { action: 'menuChoose' }
  | { action: 'menuClose' };

export interface WorkspaceTab {
  tab: number;
  title: string;
  manualTitle: string | null;
  panes: number[];
  activity: boolean;
  bell: boolean;
  zoomed: number | null;
}

export interface WorkspaceState {
  tabs: WorkspaceTab[];
  activeTab: number;
  focusedPane: number | null;
  menuOpen: boolean;
}

export type ModuleNode =
  { pane: number } | { split: 'right' | 'down'; ratio: number; first: ModuleNode; second: ModuleNode };

export interface ModuleLayout {
  activeTab: number;
  tabs: { manualTitle: string | null; root: ModuleNode; focusedPane: number; zoomedPane: number | null }[];
}

/** What `stats()` reports: frames painted, the module's paint time, the last frame's work, the wasm memory, the core,
 * the events sent. */
export interface ModuleStats {
  frames: number;
  paintMsMean: number;
  paintMsWorst: number;
  /** The focused pane's grid as the last frame measured it, and a cell's width and a line's height in CSS pixels. */
  grid: { columns: number; lines: number; cell: number; line: number };
  /** The last frame's work, counted: text runs, lines shaped, background rectangles, characters drawn by code,
   * colours raised for contrast (not found in the module's cache), panes painted. */
  lastFrame: { runs: number; shaped: number; rects: number; glyphs: number; raises: number; panes: number };
  wasmMemoryBytes: number;
  core: 'ghostty' | 'alacritty';
  /** The events the module sent: how many of each, and the last ones (for the checks). */
  events: { counts: Record<string, number>; recent: { name: string; detail: unknown }[] };
}

/** How `glyph_report` says a character is drawn: by the module's code, its font, the browser's fonts through gpui's
 * canvas fallback (emoji, CJK), or not at all (an empty box). */
export interface GlyphReportItem {
  char: string;
  via: 'code' | 'font' | 'fallback' | 'missing';
}

/** The module's events (`on_event(name, detailJson)`), the detail parsed. */
export type ModuleEvent =
  | { name: 'ready'; detail: Record<string, never> }
  | {
      name: 'pane-opened';
      detail: {
        pane: number;
        tab: number;
        columns: number;
        lines: number;
        start: { kind: 'home' } | { kind: 'like'; pane: number };
      };
    }
  | { name: 'pane-resize'; detail: { pane: number; columns: number; lines: number } }
  | { name: 'pane-close-request'; detail: { pane: number; reason: 'button' | 'action' } }
  | { name: 'tab-close-request'; detail: { tab: number } }
  | { name: 'pane-closed'; detail: { pane: number; session: string | null } }
  | { name: 'pane-title'; detail: { pane: number; title: string } }
  | { name: 'pane-input'; detail: { pane: number; bytes: string } }
  | { name: 'pane-restart'; detail: { pane: number } }
  | { name: 'tab-rename-request'; detail: { tab: number; title: string; x: number; y: number; width: number } }
  | { name: 'clipboard-write'; detail: { pane: number; text: string; reason: 'copy' | 'select' } }
  | { name: 'paste-request'; detail: { pane: number; reason: 'menu' | 'right-button' } }
  | { name: 'layout-changed'; detail: Record<string, never> }
  | { name: 'focus-changed'; detail: { pane: number } }
  | { name: 'bell'; detail: { pane: number; tab: number } }
  | { name: 'menu'; detail: { open: boolean } };

/** The bits of `pane_modes`. */
export const MODE_APP_CURSOR = 1;
export const MODE_BRACKETED_PASTE = 2;
export const MODE_ALT_SCREEN = 4;
/** Any of 1000 / 1002 / 1003. */
export const MODE_MOUSE = 8;
export const MODE_FOCUS_EVENTS = 16;
export const MODE_APP_KEYPAD = 32;
/** The kitty keyboard flags: `(modes >> MODE_KITTY_SHIFT) & 31`. */
export const MODE_KITTY_SHIFT = 8;
