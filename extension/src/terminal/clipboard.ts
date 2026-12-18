/**
 * The terminal page's clipboard: the only place the page touches it — the module never does (a copy is its
 * `clipboard-write` event, a paste its `paste-request`). No permission in the manifest (D3, D79).
 *
 * - **Copy with the keys** (`terminal:copy`: ⌘C, Ctrl+Shift+C) copies at once, a mouse button held or not: the module
 *   ends a drag under way, hands over the focused pane's selection and drops it unless the setting `afterCopy` says
 *   keep (`takeSelection`); the text is written in the same key handler, inside the gesture. Nothing selected over a
 *   program that took the mouse — a line says that the drag went to the program and how to select in the terminal;
 *   otherwise nothing (the key is the terminal's, never the program's: Ctrl+C is another key). The page's log gets
 *   whether it copied, the length and whether a drag ended — never the text.
 * - **Copy as one line** (`terminal:copy-one-line`, no key by default) is the same copy with the text made one line by
 *   the module (`takeSelection` with `shape: 'one-line'`, seam `LineJoiner` in Rust); `afterCopy` applies as above.
 * - **A copy the module asks for** (`clipboard-write`: the menu's Copy and Copy as one line, the right button, the
 *   release in `copy-on-select`) is written as it comes; the selection is the module's to keep or drop. A refused
 *   write — a line.
 * - **Paste with the keys** (⌘V; Ctrl+Shift+V, Shift+Insert) is the browser's `paste` event, which needs no permission:
 *   the keyboard lets those keys through (./keys/router.ts), and this listener — in the capture phase on the window,
 *   before gpui-web's input mirror — sends the text to the focused pane, wrapped when the program asked for bracketed
 *   paste (mode 2004), and takes the event so nothing pastes twice. A pane that may not type gets nothing.
 * - **Paste from the menu** (`paste-request`: the menu's Paste, the right button in `copy-on-select`) reads the
 *   clipboard through seam `ClipboardReader`, which Chrome asks about (seam `ClipboardPermission`). Blocked — no read,
 *   a line with what is wrong, the way back and the keys that paste without any permission. Neither the text nor its
 *   length goes to the log. The right button on the input line (`paste-request {reason: 'input-line'}`, D102) pastes
 *   the same way — Chrome asks in that press —, and where nothing is pasted (blocked, refused, no text, a pane that may
 *   not type) the pane's menu opens instead, its Paste there to show the way back.
 * - **The browser's context menu** never opens on the terminal page (D65: the right button is our menu): gpui cancels
 *   it on its canvas, this listener everywhere else but in a field one types into.
 */
import { encodePaste } from './keys/encode';
import { TERMINAL_TEXT } from './text';
import { MODE_BRACKETED_PASTE, MODE_MOUSE } from '@extension/terminal-wasm';
import type { ClipboardPermission } from './clipboardPermission';
import type { ClipboardReader } from './clipboardReader';
import type { KeyEncoder } from './keys/encode';
import type { ModuleAction, ModuleEvent, WorkspaceState } from '@extension/terminal-wasm';

/** What the page's log gets of a copy with the keys: never the text. */
export interface CopyRecord {
  copied: boolean;
  length: number;
  endedDrag: boolean;
}

export interface ClipboardDeps {
  win: Window;
  mac: boolean;
  module: {
    act(action: ModuleAction): unknown;
    state(): WorkspaceState;
    paneModes(pane: number): number;
  };
  /** What a copy does to the selection (the setting `afterCopy`). */
  afterCopy(): 'clear' | 'keep';
  /** Whether the pane may type now (a session of the page bound with input, not ended, the terminal allowed). */
  canType(pane: number): boolean;
  /** Bytes for the pane's program, through its input queue. */
  type(pane: number, bytes: string): void;
  /** The page's clipboard writer. */
  write(text: string): Promise<void>;
  /** Seam `ClipboardReader`; without one the menu's Paste reads nothing and says it is blocked. */
  reader?: ClipboardReader;
  /** Seam `ClipboardPermission`; without one the state is `unknown`. */
  permission?: ClipboardPermission;
  /** A line over the workspace. */
  notice(text: string): void;
  /** Whether the event is aimed at the page's own controls (the section's DOM, the question). */
  ours(target: EventTarget | null): boolean;
  /** The page's log (debug): a copy with the keys. */
  log?: (record: CopyRecord) => void;
  /** Seam `KeyEncoder`'s paste; the xterm one when absent. */
  encoder?: Pick<KeyEncoder, 'encodePaste'>;
  warn?: (what: string, error: unknown) => void;
}

export interface TerminalClipboard {
  /**
   * The actions `terminal:copy` and, with `one-line`, `terminal:copy-one-line`: synchronous, so the write is inside the
   * key's gesture.
   */
  copy(shape?: 'one-line'): void;
  /** `clipboard-write` and `paste-request`; other events are not the clipboard's. */
  onModuleEvent(event: ModuleEvent): void;
  dispose(): void;
}

const refused = (): Promise<string> =>
  Promise.reject(Object.assign(new Error('no clipboard reader'), { name: 'NotAllowedError' }));

export const startTerminalClipboard = (deps: ClipboardDeps): TerminalClipboard => {
  const warn = deps.warn ?? (() => undefined);
  const encode = deps.encoder?.encodePaste ?? encodePaste;
  let disposed = false;

  const modesOf = (pane: number): number => {
    try {
      return deps.module.paneModes(pane);
    } catch {
      return 0;
    }
  };
  const focusedPane = (): number | null => {
    try {
      return deps.module.state().focusedPane;
    } catch (error) {
      warn('read the workspace', error);
      return null;
    }
  };

  /** The module's answer to `takeSelection` (`{text, wasDragging}`), or null when it refused. */
  const takeSelection = (pane: number, shape?: 'one-line'): { text?: unknown; wasDragging?: unknown } | null => {
    try {
      const answer = deps.module.act({
        action: 'takeSelection',
        pane,
        clear: deps.afterCopy() === 'clear',
        ...(shape && { shape }),
      });
      return typeof answer === 'object' && answer !== null
        ? (answer as { text?: unknown; wasDragging?: unknown })
        : null;
    } catch (error) {
      warn('take the selection', error);
      return null;
    }
  };

  const write = (text: string): void => {
    let writing: Promise<void>;
    try {
      writing = deps.write(text);
    } catch (error) {
      writing = Promise.reject(error);
    }
    writing.catch(error => {
      warn('write the clipboard', error);
      if (!disposed) deps.notice(TERMINAL_TEXT.clipboard.copyFailed);
    });
  };

  /** D102: the pane's menu at its text cursor, where the right button on the input line could not paste. */
  const openMenu = (pane: number): void => {
    try {
      deps.module.act({ action: 'menuOpen', pane });
    } catch (error) {
      warn('open the menu', error);
    }
  };

  const paste = (pane: number, text: string): void => {
    if (!deps.canType(pane)) return;
    deps.type(pane, encode(text, (modesOf(pane) & MODE_BRACKETED_PASTE) !== 0));
  };

  const blocked = (): void =>
    deps.notice(
      TERMINAL_TEXT.clipboard.pasteBlocked(deps.mac ? TERMINAL_TEXT.pasteKeys.mac : TERMINAL_TEXT.pasteKeys.other),
    );

  /**
   * `instead` (the right button on the input line, D102) runs wherever nothing is pasted — the pane may not type,
   * reading is blocked or fails, the clipboard holds no text — in place of the line or of nothing.
   */
  const pasteFromMenu = async (pane: number, instead?: () => void): Promise<void> => {
    // A pane that may not type takes no paste: nothing is read for it (and Chrome is not asked).
    if (!deps.canType(pane)) {
      instead?.();
      return;
    }
    const state = deps.permission ? await deps.permission.state() : 'unknown';
    if (disposed) return;
    if (state === 'denied') {
      (instead ?? blocked)();
      return;
    }
    let text: string;
    try {
      text = await (deps.reader ? deps.reader.readText() : refused());
    } catch (error) {
      if (disposed) return;
      warn('read the clipboard', (error as { name?: unknown } | null)?.name ?? error);
      (instead ?? blocked)();
      return;
    }
    if (disposed) return;
    if (instead && text === '') instead();
    else paste(pane, text);
  };

  const onPaste = (event: ClipboardEvent): void => {
    if (deps.ours(event.target)) return;
    const pane = focusedPane();
    if (pane === null) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    paste(pane, event.clipboardData?.getData('text/plain') ?? '');
  };
  deps.win.addEventListener('paste', onPaste, true);

  return {
    copy(shape) {
      const pane = focusedPane();
      if (pane === null) return;
      const taken = takeSelection(pane, shape);
      const text = typeof taken?.text === 'string' ? taken.text : '';
      const endedDrag = taken?.wasDragging === true;
      deps.log?.({ copied: text !== '', length: text.length, endedDrag });
      if (text !== '') write(text);
      else if ((modesOf(pane) & MODE_MOUSE) !== 0) deps.notice(TERMINAL_TEXT.clipboard.nothingSelected(deps.mac));
    },
    onModuleEvent(event) {
      if (disposed) return;
      if (event.name === 'clipboard-write') write(event.detail.text);
      else if (event.name === 'paste-request') {
        const { pane, reason } = event.detail;
        void pasteFromMenu(pane, reason === 'input-line' ? () => openMenu(pane) : undefined);
      }
    },
    dispose() {
      disposed = true;
      deps.win.removeEventListener('paste', onPaste, true);
    },
  };
};

/** A field one types into: the browser's own menu stays there (cut, copy, paste, spelling). */
const isField = (target: EventTarget | null): boolean => {
  const element = target as Element | null;
  if (!element || typeof element.closest !== 'function') return false;
  return element.closest('input, textarea, [contenteditable]:not([contenteditable="false"])') !== null;
};

/** The browser's context menu cancelled on the whole page but in fields (D65). Returns the undo. */
export const cancelContextMenus = (win: Window): (() => void) => {
  const onMenu = (event: MouseEvent): void => {
    if (!isField(event.target)) event.preventDefault();
  };
  win.addEventListener('contextmenu', onMenu, true);
  return () => win.removeEventListener('contextmenu', onMenu, true);
};
