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
  /** The pane's menu: the selection copied made one line (after Copy). */
  menuCopyOneLine: string;
  menuPaste: string;
  menuSelectAll: string;
  menuClearScrollback: string;
  typingOff: string;
  endedExit: string;
  endedRestart: string;
  endedEnded: string;
  endedOff: string;
  watchPerson: string;
  // Step 21: a link's items of the menu (`menuShowInFileManager` with the system's file manager filled in).
  menuOpenLink: string;
  menuCopyLink: string;
  menuOpenInEditor: string;
  menuOpenImage: string;
  menuOpenWithDefaultApp: string;
  menuShowInFileManager: string;
  menuCopyPath: string;
  /** D102: a path's folder in the Projects section, and why it is disabled for a path in no project. */
  menuShowInProjects: string;
  menuNotInProject: string;
  /** The pane's menu: notifications about its session off, and on again (step 25). */
  menuMute: string;
  menuUnmute: string;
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
  /** The page's items of a pane's menu, after the module's own (choosing one is `menu-command`). */
  menu?: PageMenuItem[];
  /** The strip's right end the page keeps for its toolbar, CSS pixels: no tab and no `+` there. */
  stripEnd?: number;
}

/**
 * An item the page adds to a pane's menu: its words, the key drawn at its right, a mark before the key (`Pro`), drawn
 * muted, a line above it, `▸` for one that opens more. The module does not know what it does.
 */
export interface PageMenuItem {
  id: string;
  label: string;
  key?: string;
  mark?: string;
  muted?: boolean;
  line?: boolean;
  more?: boolean;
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
  /** `shape: 'one-line'`: the text made one line, as the menu's «Copy as one line» copies it. */
  | { action: 'takeSelection'; pane?: number; clear: boolean; shape?: 'one-line' }
  | { action: 'scroll'; pane?: number; lines: number }
  | { action: 'scrollToBottom'; pane?: number }
  | { action: 'menuMove'; delta: 1 | -1 }
  | { action: 'menuChoose' }
  | { action: 'menuClose' }
  /** D102: the pane's menu at its text cursor (a selection that is one link: that link's items), from the keys. */
  | { action: 'menuOpen'; pane?: number };

export interface WorkspaceTab {
  tab: number;
  title: string;
  manualTitle: string | null;
  panes: number[];
  activity: boolean;
  bell: boolean;
  zoomed: number | null;
  /** Step 25: the attention mark the tab shows from its panes' marks (a failure first), and whether one is muted. */
  attention?: PaneMarks['attention'];
  muted?: boolean;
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

/** What `stats()` reports: frames painted, the module's paint time, the last frame's work, the wasm memory, the core.
 * The module's events go to `on_event` (the terminal page passes them on: extension/src/terminal/moduleEvents.ts). */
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
  | { name: 'clipboard-write'; detail: { pane: number; text: string; reason: 'copy' | 'select' | 'link' } }
  /** `input-line` (the right button on the input line, D102): what does not paste opens the menu. */
  | { name: 'paste-request'; detail: { pane: number; reason: 'menu' | 'right-button' | 'input-line' } }
  | { name: 'layout-changed'; detail: Record<string, never> }
  | { name: 'focus-changed'; detail: { pane: number } }
  | { name: 'bell'; detail: { pane: number; tab: number } }
  | { name: 'menu'; detail: { open: boolean } }
  /** The page's item of a pane's menu chosen: its id, and its right edge and top on the canvas (CSS pixels). */
  | { name: 'menu-command'; detail: { pane: number; id: string; x: number; y: number } }
  // Step 21: a path under the pointer to ask the companion about; a link opened by the gesture or the menu.
  | { name: 'link-probe'; detail: LinkProbe }
  | {
      name: 'link-open';
      detail: {
        pane: number;
        kind: 'address' | 'path';
        target: string;
        /** `project` (D102): the Projects section, with the path's `place`. */
        action: 'open' | 'editor' | 'reveal' | 'system' | 'project';
        /** The base folder a path was found in (a window's probe with `bases`); absent for any other. */
        base?: string;
        /** D102: where the path is among the companion's projects (only with `project`). */
        place?: ProjectPlace;
      };
    }
  // Step 25: what a program or the shell said in a pane's output (never while `pane_replay` is on), and the pane's menu
  // asking to mute or unmute it.
  | { name: 'pane-signal'; detail: { pane: number; tab: number; signal: PaneSignal } }
  | { name: 'pane-mute-request'; detail: { pane: number } };

/** `set_links` (step 21): which links the module finds and what the gesture does with a path. */
export interface LinkOptions {
  /** «Find links in text»; false — only the hyperlinks programs declare (OSC 8). */
  plainText: boolean;
  /** `confirm` — paths are asked about (`link-probe`) and opened (`allow`); `copy-only` — only «Copy path» (`watch`). */
  paths: 'confirm' | 'copy-only';
  /** «Clicking a file path»: the gesture's action; the second gesture (⌥ / Alt) does another. */
  pathClick: 'editor' | 'reveal' | 'system';
}

/**
 * `link-probe` (step 21): a path's text to ask about (`terminal.resolvePath`), or — a path that may have blanks — the
 * rows under the pointer as one text with where a path may start in it (`terminal.findPath`; offsets in Unicode
 * scalars, passed through untouched) and stage 0's path under the pointer (`fallback`) for a companion without
 * `terminal.findPath`.
 */
export type LinkProbe =
  | { pane: number; request: number; text: string; hover?: undefined }
  | {
      pane: number;
      request: number;
      text: string;
      hover: number;
      starts: { at: number; kind: 'root' | 'quoted' | 'line' | 'word' | 'style' }[];
      bases: string[];
      views: ('plain' | 'unescaped' | 'percent')[];
      fallback: string | null;
    };

/** Where a path is among the companion's added projects (D102): the folder's id and the path inside it (`""`: the
 * folder itself). */
export interface ProjectPlace {
  project: string;
  path: string;
}

/** `pane_link_resolved` (step 21): the companion's answer to a probe, as the page passes it on. */
export interface PathAnswer {
  found: boolean;
  kind?: 'file' | 'folder';
  /** A file whose first bytes are an image (step 22): its first item is «Open image». */
  image?: boolean;
  line?: number | null;
  column?: number | null;
  inProject?: boolean;
  /** D102: the added project the path is in and the path inside it (null: in none). */
  place?: ProjectPlace | null;
  /** A window's probe: the path's characters `start..end` of the window, the view it was read in, its base's place. */
  start?: number;
  end?: number;
  view?: 'plain' | 'unescaped' | 'percent';
  base?: number | null;
}

// ---- A program wants attention (step 25) ----------------------------------------------------------------------------

/** Where a notification of OSC 99 asks to be shown: always, only when the window has no focus, only when not seen. */
export type SignalWhen = 'always' | 'unfocused' | 'invisible';
/** What a program waits for (OSC 7501 `kind`). */
export type SignalNeed = 'permission' | 'question' | 'auth';
export type ProgressState = 'set' | 'error' | 'indeterminate' | 'paused';

/**
 * What the module read in a pane's output, before the core (crates/terminal-core/src/signals.rs, `SignalReader`) — the
 * same on either core. Texts are cleaned (no control characters, no marks of direction, white space joined) and cut to
 * 64 (titles) and 240 (bodies) characters with «…».
 *
 *   notify    a program asks for a notification: OSC 9, OSC 777 `notify`, OSC 99 (its parts gathered)
 *   prompt    the shell's prompt starts (OSC 133 A); a program's status (OSC 7501) ends with it
 *   running   a command starts (OSC 133 C) at the page's clock
 *   finished  the command ended (OSC 133 D): whole seconds since its start (null: it started in a replay) and its code
 *   status    a program's state (OSC 7501); `clear` takes it away
 *   progress  OSC 9;4 (`remove` takes it away)
 */
export type PaneSignal =
  | { kind: 'notify'; source: 'osc9' | 'osc777' | 'osc99'; title: string; body: string; when: SignalWhen }
  | { kind: 'prompt' }
  | { kind: 'running'; sinceMs: number | null }
  | { kind: 'finished'; seconds: number | null; code: number | null }
  | {
      kind: 'status';
      state: 'idle' | 'working' | 'done' | 'blocked' | 'error' | 'clear';
      need: SignalNeed | null;
      app: string;
      title: string;
      message: string;
      progress: number | null;
    }
  | { kind: 'progress'; state: ProgressState | 'remove'; percent: number | null };

/** What the page asks the module to draw for a pane and its tab (`pane_marks`; null: nothing). */
export interface PaneMarks {
  /** The mark of an event the person has not seen yet. */
  attention: 'waiting' | 'finished' | 'failed' | 'message' | null;
  /** The sign of the program's state now (OSC 7501). */
  status: 'working' | 'waiting' | null;
  progress: { state: ProgressState; percent: number | null } | null;
  /** The line over the pane's grid: the page's words, at most 120 characters. */
  line: string | null;
  /** Notifications of the pane's session are off: a crossed bell on its tab, «Unmute» in its menu. */
  muted: boolean;
}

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
