import type {
  BlamePayload,
  Caret,
  CodeFontArgs,
  CommandStanding,
  CompareRequest,
  CompletionOptions,
  CompletionRequest,
  DeclarationRequest,
  DiffPayload,
  DiffShown,
  EditorCommand,
  EditorSettings,
  EditorCaret,
  EditorStanding,
  FileRequest,
  NavigationOptions,
  ReviewEvent,
  ReviewModule,
  RunOptions,
  SelectedLines,
  Side,
  SideRequest,
  SideShown,
  ViewMode,
} from './types';

export interface ThemeArgs {
  dark: boolean;
  name?: string;
  json?: string;
}

export interface ReviewController {
  /**
   * Two texts → the module compares and shows them; the result comes back as a `shown` event. Before the first frame
   * the request waits (the editor refuses texts until its window is open).
   */
  compare: (request: CompareRequest) => void;
  /** Hunks computed elsewhere (the companion, in the Projects section), shown as given; waits the same way. */
  showDiff: (payload: DiffPayload) => void;
  /** One file alone (the new side), editable unless `readOnly`; a full replacement, waits the same way. */
  showFile: (request: FileRequest) => void;
  /** The file alone or the diff of its edits; the texts stay. */
  setMode: (mode: ViewMode) => void;
  /** Bring a 0-based line of the new side into view: the caret at the column, or the line selected without one. */
  revealLine: (line: number, column?: number) => void;
  /** Bring a hunk of what is shown into view, its lines selected; an index past the hunks is refused (`onError`). */
  revealHunk: (index: number) => void;
  /**
   * How a side's editor (both without `side`) indents and shows its text from now on; what `settings` leaves out
   * stays. Waits like the rest; a replacing request carries its own (`editor`), so one sent before it is dropped.
   */
  setEditorSettings: (settings: EditorSettings, side?: Side) => void;
  /** One side's new text, compared with the other side as it is now; waits after a waiting `compare`. */
  setSide: (request: SideRequest) => void;
  /** Highlight both sides as another language. */
  setLanguage: (language: string) => void;
  /** The sides trade places. */
  swap: () => void;
  /** Let the user edit a side, or make it read-only again; with `focus`, the keyboard goes to it. */
  setEditable: (side: Side, editable: boolean, focus?: boolean) => void;
  /** The page saved `text` for the side: it is not modified any more. */
  markSaved: (side: Side, text: string) => void;
  /** Give a side the keyboard. */
  focusSide: (side: Side) => void;
  /** A side's text as the editor holds it now. Throws before the first frame or when the module refuses. */
  sideText: (side: Side) => string;
  /**
   * Runs one of the editor's commands on a side as its key would (the side's editor takes the keyboard). Synchronous:
   * what Copy or Cut writes to the clipboard is written before this returns. Throws before the first frame or when the
   * module refuses (a read-only side for a command that edits).
   */
  runCommand: (side: Side, command: EditorCommand) => void;
  /** Pastes the page's clipboard text into a side, over its selection, as one edit. Throws like `runCommand`. */
  pasteText: (side: Side, text: string) => void;
  /** The side that has the keyboard, in its text or in its find bar; null before the first frame or with neither. */
  focusedSide: () => Side | null;
  setTheme: (theme: ThemeArgs) => void;
  /**
   * The code font of both editors from now on (D94): safe at any time after `run()`, like the theme; a family the
   * module neither has nor gets bytes of is refused (`onError`) and the font in force stays.
   */
  setCodeFont: (font: CodeFontArgs) => void;
  /** The page's root font size changed (the interface text size): the module's rem follows. */
  setRootFontSize: (size: number) => void;
  /**
   * Whether and how both editors complete what is typed (D66), from now on. Unlike the other calls it is a setting,
   * not part of what is shown: one given before the first frame is kept through a replacement and applied first.
   */
  setCompletion: (options: CompletionOptions) => void;
  /** The page's names for a `completion-request` (level 2); an answer to a stale question is dropped by the module. */
  answerCompletion: (id: number, names: readonly string[]) => void;
  /**
   * Whether both editors offer the jump to a declaration (D64), from now on. A setting like completion's: one given
   * before the first frame is kept through a replacement and applied first.
   */
  setNavigation: (options: NavigationOptions) => void;
  /**
   * Follows the name at a side's caret, as the page's key «Go to declaration» (the side's editor takes the keyboard);
   * a `declaration-request` comes back if a name stands there. Throws before the first frame or while navigation is off.
   */
  goToDeclaration: (side: Side) => void;
  /**
   * Blame beside the file shown alone (D71), or none (`null`). Part of what is shown: it waits like the rest, after the
   * file it is for; a new file or comparison takes it away in the module.
   */
  setBlame: (blame: BlamePayload | null) => void;
  /** The 0-based lines a side's selection covers. Throws before the first frame or when the module refuses. */
  selectedLines: (side: Side) => SelectedLines;
  /** Feed of the module's `__reviewEvent` calls. */
  onModuleEvent: (name: string, detail: string) => void;
  readonly ready: boolean;
}

export interface ControllerHooks {
  onEvent?: (event: ReviewEvent) => void;
  /** A call the module refused (it throws): a broken payload, an unknown option or variant. Never thrown on. */
  onError?: (error: unknown) => void;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const isShown = (value: unknown): value is Partial<DiffShown> & Pick<DiffShown, 'path' | 'changes'> =>
  isObject(value) &&
  typeof value.path === 'string' &&
  typeof value.changes === 'number' &&
  typeof value.added === 'number' &&
  typeof value.removed === 'number';

const sideOf = (value: unknown): SideShown => ({
  editable: isObject(value) && value.editable === true,
  modified: isObject(value) && value.modified === true,
  empty: isObject(value) && value.empty === true,
});

const parseShown = (detail: string): DiffShown | null => {
  try {
    const value: unknown = JSON.parse(detail);
    if (!isShown(value)) return null;
    const sides: Record<string, unknown> = isObject(value.sides) ? value.sides : {};
    return {
      path: value.path,
      changes: value.changes,
      added: value.added ?? 0,
      removed: value.removed ?? 0,
      lineDiffer: value.lineDiffer ?? null,
      compareMs: value.compareMs ?? null,
      updateMs: value.updateMs ?? null,
      cause: value.cause === 'edit' ? 'edit' : 'request',
      sides: { old: sideOf(sides.old), new: sideOf(sides.new) },
      mode: value.mode === 'file' ? 'file' : 'diff',
    };
  } catch {
    return null;
  }
};

const standingOf = (value: unknown): CommandStanding => ({
  editable: isObject(value) && value.editable === true,
  empty: isObject(value) && value.empty === true,
  selection: isObject(value) && value.selection === true,
});

const count = (value: unknown, least: number): number =>
  typeof value === 'number' && Number.isInteger(value) && value >= least ? value : least;

const caretOf = (value: Record<string, unknown>): Caret => ({
  line: count(value.line, 1),
  column: count(value.column, 1),
  selectedChars: count(value.selectedChars, 0),
  selectedLines: count(value.selectedLines, 0),
  cursors: count(value.cursors, 1),
});

/** The `caret` event's detail; null when it is not one. */
export const parseCaret = (detail: string): EditorCaret | null => {
  try {
    const value: unknown = JSON.parse(detail);
    if (!isObject(value) || !isObject(value.old) || !isObject(value.new)) return null;
    return { old: caretOf(value.old), new: caretOf(value.new) };
  } catch {
    return null;
  }
};

const parseStanding = (detail: string): EditorStanding | null => {
  try {
    const value: unknown = JSON.parse(detail);
    if (!isObject(value) || !isObject(value.old) || !isObject(value.new)) return null;
    return { old: standingOf(value.old), new: standingOf(value.new) };
  } catch {
    return null;
  }
};

const sideOrNull = (name: string | undefined): Side | null => (name === 'old' || name === 'new' ? name : null);

const parseCompletionRequest = (detail: string): CompletionRequest | null => {
  try {
    const value: unknown = JSON.parse(detail);
    if (!isObject(value)) return null;
    const side = sideOrNull(typeof value.side === 'string' ? value.side : undefined);
    const { id, kind, prefix, line, column, language } = value;
    if (
      side === null ||
      (kind !== 'names' && kind !== 'paths') ||
      typeof id !== 'number' ||
      typeof prefix !== 'string' ||
      typeof line !== 'number' ||
      typeof column !== 'number' ||
      typeof language !== 'string'
    )
      return null;
    return { id, side, kind, prefix, line, column, language };
  } catch {
    return null;
  }
};

const parseDeclarationRequest = (detail: string): DeclarationRequest | null => {
  try {
    const value: unknown = JSON.parse(detail);
    if (!isObject(value)) return null;
    const side = sideOrNull(typeof value.side === 'string' ? value.side : undefined);
    const { name, line, column, language } = value;
    if (
      side === null ||
      typeof name !== 'string' ||
      !name ||
      typeof line !== 'number' ||
      typeof column !== 'number' ||
      typeof language !== 'string'
    )
      return null;
    return { side, name, line, column, language };
  } catch {
    return null;
  }
};

const parseBlameId = (detail: string): string | null => {
  try {
    const value: unknown = JSON.parse(detail);
    return isObject(value) && typeof value.id === 'string' && value.id ? value.id : null;
  } catch {
    return null;
  }
};

const parseId = (detail: string): number | null => {
  try {
    const value: unknown = JSON.parse(detail);
    return isObject(value) && typeof value.id === 'number' ? value.id : null;
  } catch {
    return null;
  }
};

/**
 * Starts the module: the code font first (kept by the module until its first frame, so the editor never draws another),
 * then `run()` with the rest as JSON. A code font the module refuses goes to `onError`; the editor starts all the same.
 */
export const runModule = (
  module: Pick<ReviewModule, 'run' | 'set_code_font'>,
  options: RunOptions,
  hooks: ControllerHooks = {},
): void => {
  const { codeFont, ...rest } = options;
  if (codeFont)
    try {
      module.set_code_font(codeFont.family, codeFont.bytes, codeFont.ligatures, codeFont.size);
    } catch (error) {
      hooks.onError?.(error);
    }
  module.run(JSON.stringify(rest));
};

/**
 * The editor's lifecycle without the wasm (testable): `run()` opens a window and draws an empty view; only after the
 * first frame does the module take texts (spikes/extension-e2e, finding 11). Until then the calls wait in order — a
 * full `compare`, `showDiff` or `showFile` drops whatever waited before it, as it would only be painted over — and a
 * theme change goes straight through (`set_theme` is safe at any time after `run()`).
 */
export const createReviewController = (module: ReviewModule, hooks: ControllerHooks = {}): ReviewController => {
  let ready = false;
  let waiting: Array<() => void> = [];
  // Completion's options given before the first frame: a setting, so no replacement drops it.
  let completion: CompletionOptions | null = null;
  // Navigation's options given before the first frame, kept the same way.
  let navigation: NavigationOptions | null = null;

  const call = (send: () => void): void => {
    try {
      send();
    } catch (error) {
      hooks.onError?.(error);
    }
  };
  // How many full replacements (compare, showDiff) have gone to the module.
  let replaced = 0;
  const whenReady = (send: () => void, replaces = false): void => {
    if (!ready) {
      waiting = replaces ? [send] : [...waiting, send];
      return;
    }
    if (replaces) replaced++;
    call(send);
  };
  const requireReady = (name: string): void => {
    if (!ready) throw new Error(`${name}: the editor has not drawn its first frame yet`);
  };

  return {
    get ready() {
      return ready;
    },
    compare(request) {
      whenReady(() => module.compare_texts(JSON.stringify(request)), true);
    },
    showDiff(payload) {
      whenReady(() => module.show_diff(JSON.stringify(payload)), true);
    },
    showFile(request) {
      whenReady(() => module.show_file(JSON.stringify(request)), true);
    },
    setMode(mode) {
      whenReady(() => module.set_mode(mode));
    },
    revealLine(line, column) {
      whenReady(() => module.reveal_line(line, column ?? null));
    },
    revealHunk(index) {
      whenReady(() => module.reveal_hunk(index));
    },
    setEditorSettings(settings, side) {
      whenReady(() => module.set_editor_settings(JSON.stringify(settings), side));
    },
    setSide(request) {
      whenReady(() => module.set_side(JSON.stringify(request)));
    },
    setLanguage(language) {
      whenReady(() => module.set_language(language));
    },
    swap() {
      whenReady(() => module.swap_sides());
    },
    setEditable(side, editable, focus = false) {
      whenReady(() => module.set_editable(side, editable, focus));
    },
    markSaved(side, text) {
      whenReady(() => module.mark_saved(side, text));
    },
    focusSide(side) {
      whenReady(() => module.focus_side(side));
    },
    sideText(side) {
      requireReady('side_text');
      return module.side_text(side);
    },
    runCommand(side, command) {
      requireReady('run_command');
      module.run_command(side, command);
    },
    pasteText(side, text) {
      requireReady('paste_text');
      module.paste_text(side, text);
    },
    focusedSide() {
      if (!ready) return null;
      try {
        return sideOrNull(module.focused_side());
      } catch {
        return null;
      }
    },
    setTheme({ dark, name, json }) {
      call(() => module.set_theme(dark, name, json));
    },
    setCodeFont({ family, bytes, ligatures, size }) {
      call(() => module.set_code_font(family, bytes, ligatures, size));
    },
    setRootFontSize(size) {
      call(() => module.set_root_font_size(size));
    },
    setCompletion(options) {
      if (!ready) completion = options;
      else call(() => module.set_completion(JSON.stringify(options)));
    },
    answerCompletion(id, names) {
      if (ready) call(() => module.completion_answer(id, JSON.stringify(names)));
    },
    setNavigation(options) {
      if (!ready) navigation = options;
      else call(() => module.set_navigation(JSON.stringify(options)));
    },
    goToDeclaration(side) {
      requireReady('go_to_declaration');
      module.go_to_declaration(side);
    },
    setBlame(blame) {
      whenReady(() => module.set_blame(JSON.stringify(blame)));
    },
    selectedLines(side) {
      requireReady('selected_lines');
      const value: unknown = JSON.parse(module.selected_lines(side));
      if (!isObject(value) || typeof value.start !== 'number' || typeof value.end !== 'number')
        throw new Error(`selected_lines: an unreadable answer`);
      return { start: value.start, end: value.end };
    },
    onModuleEvent(name, detail) {
      if (name === 'first-frame') {
        if (ready) return;
        ready = true;
        // A replacement made while the event is reported (from onEvent) is newer than what waited, and goes straight
        // through; what waited is then dropped, as it would only paint over it.
        const queued = waiting;
        waiting = [];
        if (completion) {
          const options = completion;
          completion = null;
          call(() => module.set_completion(JSON.stringify(options)));
        }
        if (navigation) {
          const options = navigation;
          navigation = null;
          call(() => module.set_navigation(JSON.stringify(options)));
        }
        const before = replaced;
        hooks.onEvent?.({ name });
        if (replaced === before) for (const send of queued) call(send);
      } else if (name === 'shown') {
        const shown = parseShown(detail);
        if (shown) hooks.onEvent?.({ name, shown });
        else hooks.onError?.(new Error(`the editor reported an unreadable result: ${detail}`));
      } else if (name === 'standing') {
        const standing = parseStanding(detail);
        if (standing) hooks.onEvent?.({ name, standing });
        else hooks.onError?.(new Error(`the editor reported an unreadable standing: ${detail}`));
      } else if (name === 'caret') {
        const caret = parseCaret(detail);
        if (caret) hooks.onEvent?.({ name, caret });
        else hooks.onError?.(new Error(`the editor reported an unreadable caret: ${detail}`));
      } else if (name === 'error') {
        hooks.onEvent?.({ name, message: detail });
      } else if (name === 'completion-request') {
        const request = parseCompletionRequest(detail);
        if (request) hooks.onEvent?.({ name, request });
        else hooks.onError?.(new Error(`the editor asked an unreadable completion question: ${detail}`));
      } else if (name === 'completion-cancel') {
        const id = parseId(detail);
        if (id !== null) hooks.onEvent?.({ name, id });
      } else if (name === 'declaration-request') {
        const request = parseDeclarationRequest(detail);
        if (request) hooks.onEvent?.({ name, request });
        else hooks.onError?.(new Error(`the editor followed an unreadable name: ${detail}`));
      } else if (name === 'blame-commit') {
        const id = parseBlameId(detail);
        if (id !== null) hooks.onEvent?.({ name, id });
      }
    },
  };
};
