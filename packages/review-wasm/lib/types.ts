/**
 * The editor module's data contract (crates/review-wasm/src/lib.rs over crates/review-view). Three routes into the
 * view: `compare_texts` takes two texts and the module compares them (the comparison lives in Rust, D13);
 * `show_diff` takes hunks computed elsewhere — the companion's in the Projects section (D8, D29); `show_file` shows one
 * file alone, read-only or editable (`set_mode` switches between it and the diff of its edits). How each editor indents
 * and shows its text is `EditorSettings` — inside a replacing request, and `set_editor_settings` while it is open.
 */

export type HunkKind = 'added' | 'modified' | 'deleted';

/**
 * One block of changed lines; 0-based editor lines (a trailing newline opens one more, empty line). For an empty
 * side (`lines` or `oldLines` is 0) the start is the index of the line that follows the gap on that side.
 */
export interface LineHunk {
  kind: HunkKind;
  /** First line in the new text. */
  start: number;
  /** Lines in the new text (0 for a pure deletion). */
  lines: number;
  oldStart: number;
  oldLines: number;
  /** The removed lines, each followed by "\n". */
  oldText: string;
}

/** LSP positions on the new side: 0-based line, UTF-16 column. */
export interface DiagnosticPayload {
  start: { line: number; character: number };
  end: { line: number; character: number };
  message: string;
  severity?: 'error' | 'warning' | 'info' | 'hint';
}

/** The two texts of a comparison and how to show them. */
export interface Texts {
  /** What the editor's status line names: a file name or anything else. */
  path: string;
  /** A highlighter name (`rust`, `typescript`, …); empty or `text` = no highlighting. */
  language: string;
  oldText: string;
  newText: string;
}

/**
 * Built-in variants of the comparison's seams, by name (docs/replaceable-behaviors.md). Data, not code: a name the
 * module does not know is refused, never replaced by the default. Left out = the module's default.
 */
export interface CompareOptions {
  /** Which lines changed: `histogram` (default) or `myers`. */
  lineDiffer?: string;
}

/**
 * How an editor indents and shows its text (crates/review-view/src/editor_settings.rs). Every field is optional: one
 * left out leaves the editor as it is. The module keeps the indent size within 1…16 and the font size within 8…32 px
 * whatever it is sent.
 */
export interface EditorSettings {
  /** What Tab inserts and what one indent level is: spaces, or one tab character. */
  indentStyle?: 'space' | 'tab';
  /** Spaces per level, and the width a tab is drawn at (one number: gpui-kit has no separate tab width). */
  indentSize?: number;
  /** Long lines wrap — one file alone only; side by side the rows stay level and nothing wraps. */
  softWrap?: boolean;
  /** Spaces and tabs drawn visibly. */
  whitespace?: boolean;
  indentGuides?: boolean;
  lineNumbers?: boolean;
  /** The code font size in px for the whole view; null: the theme's. */
  fontSize?: number | null;
}

/** Each side's settings in a request with two texts: each text has its own indentation. */
export interface SideEditorSettings {
  old?: EditorSettings;
  new?: EditorSettings;
}

/** `compare_texts(request_json)`: the module compares the two texts. */
export interface CompareRequest extends Texts {
  options?: CompareOptions;
  /** Put into the editors before the texts: each text opens with its indentation. */
  editor?: SideEditorSettings;
}

/** `show_diff(payload_json)`: hunks computed elsewhere, shown as given. */
export interface DiffPayload extends Texts {
  hunks: LineHunk[];
  diagnostics?: DiagnosticPayload[];
  /** Put into the editors before the texts. */
  editor?: SideEditorSettings;
}

/** `show_file(request_json)`: one file alone — the new side, editable unless `readOnly`. */
export interface FileRequest {
  /** What the editor's status line names. */
  path: string;
  /** A highlighter name; empty or `text` = no highlighting. */
  language: string;
  text: string;
  readOnly: boolean;
  /** Put into both editors before the text (the old side holds the same text). */
  editor?: EditorSettings;
}

/** How the view lays its texts out: `file` — the new side alone; `diff` — both sides compared. */
export type ViewMode = 'file' | 'diff';

/** A side of the view: `old` — the original, on the left; `new` — the changed text, on the right. */
export type Side = 'old' | 'new';

/** One side as the view reports it. */
export interface SideShown {
  /** The user may edit it (read-only otherwise, the default). */
  editable: boolean;
  /** Its text differs from what was loaded into it or last saved (`mark_saved`). */
  modified: boolean;
  empty: boolean;
}

/** `set_side(request_json)`: one side's new text, compared with the other side as it is now. */
export interface SideRequest {
  side: Side;
  text: string;
  /** What the editor's status line names from now on. */
  path?: string;
}

/** What the editor now shows: the `shown` event's detail. */
export interface DiffShown {
  path: string;
  /** Hunks. */
  changes: number;
  /** Lines on the new side that are added or modified. */
  added: number;
  /** Lines on the old side that are removed or modified. */
  removed: number;
  /** The differ that computed the hunks; null when they came with `show_diff`. */
  lineDiffer: string | null;
  /** How long the differ took inside the module; null for `show_diff`. */
  compareMs: number | null;
  /** The whole comparison inside the module: reading both sides, the differ, the new hunks in the view. */
  updateMs: number | null;
  /** `request`: a call of the page; `edit`: the user's edit, compared once the typing paused. */
  cause: 'request' | 'edit';
  sides: Record<Side, SideShown>;
  /** How the texts are laid out now. */
  mode: ViewMode;
}

/**
 * One of the editor's own commands (crates/review-view/src/editor_commands.rs), run on a side as its key runs it:
 * `run_command(side, command)` focuses the side's editor and dispatches gpui-kit's action. Paste is not among them: the
 * page reads the clipboard and hands the text in (`paste_text`). The keys are one table, `EDITOR_KEYS` (./editorKeys.ts).
 */
export type EditorCommand = 'undo' | 'redo' | 'cut' | 'copy' | 'selectAll' | 'indent' | 'outdent' | 'find' | 'replace';

/** What one side offers the editor's commands now: flags, never text. */
export interface CommandStanding {
  /** The user may edit it. */
  editable: boolean;
  empty: boolean;
  /** Something is selected. */
  selection: boolean;
}

/** The `standing` event's detail: both sides, whenever one of them changes. */
export type EditorStanding = Record<Side, CommandStanding>;

/**
 * Where one side's caret stands and what its selections hold (crates/review-view/src/caret.rs): the status bar's
 * numbers. `line` and `column` are 1-based, of the active selection's caret; the column is visual (a tab to the next
 * stop of the tab size, any other character one). `selectedChars`: every selection's characters together, a line end
 * one; `selectedLines`: the lines they cover, 0 unless one spans lines; `cursors`: how many selections.
 */
export interface Caret {
  line: number;
  column: number;
  selectedChars: number;
  selectedLines: number;
  cursors: number;
}

/** The `caret` event's detail: both sides, whenever one of them moves. */
export type EditorCaret = Record<Side, Caret>;

/**
 * `set_completion(options_json)` (crates/review-view/src/completion.rs, decision D66): whether and how both editors
 * complete what is typed. `off` — no list, nothing computed (the module starts so); `words` — the words of the texts and
 * the language's keywords (level 1, in the module itself). `host` lets the module ask the page (level 2, through the
 * companion) with `completion-request`: a project's names for the word being typed, or — the caret inside a string that
 * looks like a path — the files and folders that continue it; the page answers with `completion_answer`.
 */
export type CompletionLevel = 'off' | 'words';

/** The small grey word beside each kind of candidate in the list, in the page's language; a kind left out has none. */
export interface CompletionLabels {
  word?: string;
  keyword?: string;
  otherSide?: string;
  /** A project's names (level 2). */
  host?: string;
  /** A file or folder that continues a path typed in a string (level 2). */
  path?: string;
}

export interface CompletionOptions {
  level: CompletionLevel;
  host?: boolean;
  labels?: CompletionLabels;
}

/** What the module asks the page for: a project's names, or the entries that continue a path typed in a string. */
export type CompletionAsk = 'names' | 'paths';

/**
 * The module's question for level 2 (only while the options say `host`), after a pause in the typing, at the caret
 * (0-based line, UTF-16 column) of a side: `names` — names that start with `prefix` (in CSS with the class's `.` or the
 * id's `#`); `paths` — `prefix` is the path typed so far in a string, and the answer is the names of the entries of the
 * folder before its last `/` that start with what follows it, a folder's with `/` after it.
 */
export interface CompletionRequest {
  id: number;
  side: Side;
  kind: CompletionAsk;
  prefix: string;
  line: number;
  column: number;
  language: string;
}

/**
 * `set_navigation(options_json)` (crates/review-view/src/navigation.rs, decision D64, «by name»): whether both editors
 * offer the jump from a name to where it is declared. `declarations` — the name under the pointer held with ⌘ (Ctrl
 * elsewhere) is underlined, and a click on it (or `go_to_declaration`, the page's key, for the name at the caret) tells
 * the page `declaration-request`. The module starts without it: no underline, no click, no key.
 */
export interface NavigationOptions {
  declarations: boolean;
}

/**
 * The name the person followed (⌘-click, Ctrl-click or the key), where it starts in a side's text: 0-based line, UTF-16
 * column; the page finds its declarations.
 */
export interface DeclarationRequest {
  side: Side;
  name: string;
  line: number;
  column: number;
  language: string;
}

/**
 * `set_blame(blame_json)` (crates/review-view/src/blame.rs, decision D71): who last changed each line of the file shown
 * alone, drawn in a column on its left. `text` is the text the page asked about (edits made since are carried over: a
 * line typed since belongs to no commit); `commits` are in the page's words — `label` beside their lines, `tip` (lines
 * by `\n`) on a card while the pointer is over them, `age` 0 for the newest to 1 for the oldest (the strength of the
 * mark), `id` what a click hands back (`blame-commit`); `lines` one a line of `text`, an index into `commits` or null
 * (not committed yet). A new text (a file, a comparison) takes the blame away.
 */
export interface BlamePayload {
  text: string;
  commits: { id: string; label: string; tip: string; age: number }[];
  lines: (number | null)[];
}

/** `selected_lines(side)`: the 0-based lines a side's selection covers, both included. */
export interface SelectedLines {
  start: number;
  end: number;
}

/**
 * The code font of both editors (D94; `set_code_font`): a family the module has inside (JetBrains Mono), or one whose
 * TTF / OTF `bytes` come with it (loaded once per family); whether its ligatures draw; `size` — the code size where the
 * editor's settings leave it to the theme (13 without it).
 */
export interface CodeFontArgs {
  family: string;
  bytes?: Uint8Array;
  ligatures: boolean;
  size?: number;
}

/** `run(options_json)`, and the code font given just before it. */
export interface RunOptions {
  dark: boolean;
  /** gpui-kit's theme name; with no `themeJson` the editor looks it up among its built-in themes. */
  themeName?: string;
  /** A gpui-kit theme file (`ThemeSet`) as text. */
  themeJson?: string;
  /** The page's root font size; becomes the window's rem. */
  fontSize?: number;
  /** `webgpu`, `webgl`, or nothing for "WebGPU, then WebGL2". */
  backend?: 'webgpu' | 'webgl';
  /** The code font from the first frame on (`set_code_font` before `run`: not part of the JSON). */
  codeFont?: CodeFontArgs;
}

/** What the module calls back through `globalThis.__reviewEvent(name, detail)`. */
export type ReviewEventName =
  | 'first-frame'
  | 'shown'
  | 'standing'
  | 'caret'
  | 'error'
  | 'completion-request'
  | 'completion-cancel'
  | 'declaration-request'
  | 'blame-commit';

/** The module's events as the controller passes them on. */
export type ReviewEvent =
  | { name: 'first-frame' }
  | { name: 'shown'; shown: DiffShown }
  | { name: 'standing'; standing: EditorStanding }
  | { name: 'caret'; caret: EditorCaret }
  | { name: 'error'; message: string }
  /** Level 2 of completion: a question for the page, answered with `answerCompletion`. */
  | { name: 'completion-request'; request: CompletionRequest }
  /** The question is stale (a newer keystroke): its answer would be dropped; the page may stop asking. */
  | { name: 'completion-cancel'; id: number }
  /** A name followed (only while navigation's options say `declarations`): the page finds where it is declared. */
  | { name: 'declaration-request'; request: DeclarationRequest }
  /** A line of the blame's column clicked: the id the page gave its commit (D71). */
  | { name: 'blame-commit'; id: string };

/** The exports, as the host wrapper calls them. A refused call throws. */
export interface ReviewModule {
  run: (optionsJson: string) => void;
  set_theme: (dark: boolean, name: string | undefined, sourceJson: string | undefined) => void;
  compare_texts: (requestJson: string) => void;
  show_diff: (payloadJson: string) => void;
  set_side: (requestJson: string) => void;
  set_language: (language: string) => void;
  swap_sides: () => void;
  set_editable: (side: Side, editable: boolean, focus: boolean) => void;
  side_text: (side: Side) => string;
  mark_saved: (side: Side, text: string) => void;
  focused_side: () => string | undefined;
  focus_side: (side: Side) => void;
  show_file: (requestJson: string) => void;
  set_mode: (mode: ViewMode) => void;
  reveal_line: (line: number, column?: number | null) => void;
  reveal_hunk: (index: number) => void;
  set_editor_settings: (settingsJson: string, side: Side | undefined) => void;
  run_command: (side: Side, command: EditorCommand) => void;
  paste_text: (side: Side, text: string) => void;
  set_completion: (optionsJson: string) => void;
  completion_answer: (id: number, namesJson: string) => void;
  set_navigation: (optionsJson: string) => void;
  go_to_declaration: (side: Side) => void;
  set_blame: (blameJson: string) => void;
  selected_lines: (side: Side) => string;
  set_code_font: (family: string, bytes: Uint8Array | undefined, ligatures: boolean, size: number | undefined) => void;
  set_root_font_size: (size: number) => void;
}

/**
 * The grammar files of the mixed highlighter build: `grammars/index.json` of the package, written by
 * crates/review-wasm/grammars/build.mjs from the table crates/review-wasm/grammars.json.
 */
export interface GrammarIndex {
  format: 1;
  /** The tree-sitter runtime the grammars were built for and the ABI versions it takes. */
  runtime: { crate: string; version: string; abi: AbiRange };
  /** Every language id and alias of the table → its id. */
  languages: Record<string, string>;
  /** Ids compiled into the module. */
  builtIn: string[];
  /** Ids with no grammar: plain text. */
  none: string[];
  /** Ids that are grammar files. */
  grammars: Record<string, GrammarEntry>;
}

export interface AbiRange {
  min: number;
  max: number;
}

/** One grammar file. Two ids may share a file (one grammar, other queries). */
export interface GrammarEntry {
  /** Its name under `grammars/`. */
  file: string;
  size: number;
  sha256: string;
  /** The ABI version it was generated with. */
  abi: number;
  /** The export that returns its language. */
  symbol: string;
  /** Languages it injects. */
  injects: string[];
  /** The queries, as gpui-kit's highlighter takes them. */
  highlights: string;
  injections: string;
  locals: string;
}

/** What the mixed highlighter build's module offers for grammar files. */
export interface GrammarHost {
  /** The ABI versions the module's tree-sitter takes. */
  abi: AbiRange;
  /** Instantiates a grammar file over the module's memory and table; the address of its language. */
  link: (bytes: Uint8Array<ArrayBuffer>, symbol: string) => Promise<number>;
  /**
   * Registers a linked language under `entry.id` with the entry's queries; the module highlights the open text again
   * when it is shown in that language. Whether it did. Throws when the module refuses the grammar.
   */
  register: (entry: GrammarEntry & { id: string }, language: number) => boolean;
}
