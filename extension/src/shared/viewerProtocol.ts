/**
 * Messages between the main page and the editor page in its iframe (same origin: the extension's). The editor owns
 * the two texts once they are in it: the main page sends texts (both, or one side), asks it to swap, to change the
 * language, to let the user edit a side, and reads a side back when it needs the text (copy, save). The Projects
 * section also sends two texts with their hunks (the companion's), one file alone (read-only or editable), switches
 * between the file and the diff of its edits, and asks for a line or a hunk to be brought into view. The editor
 * compares — on a request, and by itself after the user's edits — and answers with what it showed. Every request that
 * changes what is shown carries an id that comes back with its result, so the main page takes only the answer to its
 * latest request; a result of the user's edit carries none (`cause: 'edit'`). The theme does not travel here — both
 * pages follow chrome.storage themselves (D9). How each editor indents and shows its text (D39) does: the main page
 * resolves it (src/editorSettings/) and sends it inside a request that replaces what is shown (`editor`), and as
 * `viewer/set-editor-settings` for a change while it is open.
 *
 * The editor page also hands up what happens on its canvas that belongs to the main page: a drag of files entering it
 * (the main page then covers the editor with its drop targets), a drop that reached it anyway, the main page's
 * keyboard shortcuts, and Tab leaving the editor.
 *
 * The strip of the editor's buttons (src/app/editor/EditorStrip.tsx) runs the editor's own commands on a side
 * (`viewer/command`: undo, cut, find, …, and paste with the text the page read from the clipboard); each answers
 * `viewer/done` with its id — with `copied`, the text a Copy or Cut took, which the page puts on the clipboard (its
 * click is the activation) — or `viewer/error`. What the sides offer those commands comes up whenever it changes
 * (`viewer/standing`): flags, never text. Where each caret stands — line, column, what the selections hold — comes up
 * whenever it moves (`viewer/caret`), for the status bar under the editor (src/app/editor/EditorStatus.tsx): numbers,
 * never text.
 *
 * Completion (D66) is told as data, `viewer/set-completion` — Off or the words of the texts — whenever the page's
 * setting changes; the editor completes by itself (level 1). Level 2 — only where the options say `host`: a project's
 * file, with a companion that lists its completion methods — is the editor asking the page, after a pause in the typing
 * (`viewer/completion-request`: a project's names, or the paths that continue one typed in a string); the page answers
 * with `viewer/completion-answer`, or not at all when it has nothing. A question the editor no longer wants (a newer
 * keystroke) comes up as `viewer/completion-cancel`: the page stops asking for it, and an answer sent anyway is dropped.
 *
 * Navigation (D64, «by name») is told as data too, `viewer/set-navigation` — whether the editors offer the jump from a
 * name to where it is declared: only at a project's file, with a companion that lists the index's methods, the setting
 * not Off. On, a ⌘-click (Ctrl-click) on a name comes up as `viewer/declaration-request`, and so does the page's key,
 * sent down as `viewer/go-to-declaration` for the name at a side's caret; the page finds the declarations and shows
 * them (a jump, a list, a quiet line). Nothing answers the request.
 *
 * Blame (D71) goes down as data, `viewer/set-blame` — who last changed each line of the file shown alone, in the
 * page's words, or `null` for none; it waits behind the file it is for, and a new text takes it away in the editor. A
 * click on a line of its column comes up as `viewer/blame-commit` with the id the page gave that line's commit. The
 * history of a block of lines asks which lines the selection covers: `viewer/read-selection`, answered by
 * `viewer/selection` (or `viewer/error` with the same id).
 */
import type { KeyChord } from './keys';
import type {
  BlamePayload,
  CompareRequest,
  CompletionOptions,
  CompletionRequest,
  DeclarationRequest,
  DiffPayload,
  DiffShown,
  EditorCaret,
  EditorCommand,
  EditorSettings,
  EditorStanding,
  FileRequest,
  NavigationOptions,
  Side,
  SideRequest,
  ViewMode,
} from '@extension/review-wasm';

export type { KeyChord };
export { chordOf, isAmong, isMac, sameChord } from './keys';

/** One dropped item, as the page that saw the drop collected it during the event (compare/files.ts). */
export interface DroppedEntry {
  name: string;
  /** null for a folder, or for text dragged from elsewhere. */
  file: File | null;
  /** The file's handle (File System Access) when the browser gave one: Save can write back to it. */
  handle: FileSystemFileHandle | null;
  directory: boolean;
  /** Text dragged from elsewhere (not a file). */
  text: string | null;
}

/** Main page → editor page. */
export type ToViewer =
  | { type: 'viewer/compare'; id: number; request: CompareRequest }
  | { type: 'viewer/set-side'; id: number; request: SideRequest }
  | { type: 'viewer/set-language'; id: number; language: string }
  | { type: 'viewer/swap'; id: number }
  | { type: 'viewer/mark-saved'; id: number; side: Side; text: string }
  | { type: 'viewer/set-editable'; side: Side; editable: boolean; focus: boolean }
  | { type: 'viewer/focus'; side: Side }
  | { type: 'viewer/read'; id: number; side: Side }
  | { type: 'viewer/keys'; keys: KeyChord[] }
  | { type: 'viewer/show-diff'; id: number; payload: DiffPayload }
  | { type: 'viewer/show-file'; id: number; request: FileRequest }
  | { type: 'viewer/set-mode'; id: number; mode: ViewMode }
  | { type: 'viewer/reveal-line'; line: number; column?: number }
  | { type: 'viewer/reveal-hunk'; index: number }
  /** How a side's editor (both without `side`) indents and shows its text from now on; no answer. */
  | { type: 'viewer/set-editor-settings'; side?: Side; settings: EditorSettings }
  /** One of the editor's commands on a side, as its key runs it; Paste carries the page's clipboard text. */
  | { type: 'viewer/command'; id: number; side: Side; command: ViewerCommand; text?: string }
  /**
   * Whether and how both editors complete what is typed (D66), from now on; no answer. A setting, not part of what is
   * shown: a replacing request that waits does not drop it (`keepsThroughReplacement`).
   */
  | { type: 'viewer/set-completion'; options: CompletionOptions }
  /** The page's answer to `viewer/completion-request` `id` (level 2): names, for paths a folder's with `/` after it. */
  | { type: 'viewer/completion-answer'; id: number; names: string[] }
  /**
   * Whether both editors offer the jump to a declaration (D64), from now on; no answer. A setting like completion's:
   * a replacing request that waits does not drop it.
   */
  | { type: 'viewer/set-navigation'; options: NavigationOptions }
  /** The page's key «Go to declaration»: the name at the side's caret comes up as `viewer/declaration-request`. */
  | { type: 'viewer/go-to-declaration'; side: Side }
  /** Blame beside the file shown alone (D71), or none; no answer. */
  | { type: 'viewer/set-blame'; blame: BlamePayload | null }
  /** Which lines a side's selection covers: answered by `viewer/selection` with the same id. */
  | { type: 'viewer/read-selection'; id: number; side: Side };

/** A message that waits for the editor with a replacing request after it, instead of being dropped by it. */
export const keepsThroughReplacement = (message: ToViewer): boolean =>
  message.type === 'viewer/set-completion' || message.type === 'viewer/set-navigation';

/** What `viewer/command` may run: the editor's own commands, and Paste with the page's text. */
export type ViewerCommand = EditorCommand | 'paste';

export const VIEWER_COMMANDS: readonly ViewerCommand[] = [
  'undo',
  'redo',
  'cut',
  'copy',
  'paste',
  'selectAll',
  'indent',
  'outdent',
  'find',
  'replace',
];

/** Editor page → main page. `id` is the request's; an error without one is the editor's own (it could not start). */
export type FromViewer =
  | { type: 'viewer/ready' }
  | { type: 'viewer/shown'; id?: number; shown: DiffShown }
  | { type: 'viewer/error'; id?: number; message: string }
  | { type: 'viewer/text'; id: number; side: Side; text: string }
  | { type: 'viewer/drag' }
  | { type: 'viewer/drop'; side: Side; entries: DroppedEntry[] }
  | { type: 'viewer/key'; chord: KeyChord; side: Side | null }
  | { type: 'viewer/leave'; backwards: boolean }
  /** What both sides offer the editor's commands, whenever it changes. */
  | { type: 'viewer/standing'; standing: EditorStanding }
  /** Where each side's caret stands and what its selections hold, whenever it moves (the status bar's numbers). */
  | { type: 'viewer/caret'; caret: EditorCaret }
  /** The side that took the keyboard, whenever it is another one (the status bar's numbers are that side's). */
  | { type: 'viewer/focused'; side: Side }
  /** A command ran; `copied`: what a Copy or Cut took, for the page to put on the clipboard. */
  | { type: 'viewer/done'; id: number; copied?: string }
  /** Level 2 of completion: the editor asks the page (only while its options say `host`). */
  | { type: 'viewer/completion-request'; request: CompletionRequest }
  /** The editor no longer wants the answer to that question. */
  | { type: 'viewer/completion-cancel'; id: number }
  /** A name followed with ⌘-click (Ctrl-click) or the key (only while navigation is on): where is it declared. */
  | { type: 'viewer/declaration-request'; request: DeclarationRequest }
  /** A line of the blame's column clicked: the id the page gave its commit. */
  | { type: 'viewer/blame-commit'; id: string }
  /** The lines a side's selection covers (0-based, both included), for `viewer/read-selection`. */
  | { type: 'viewer/selection'; id: number; side: Side; start: number; end: number }
  | GrammarNote;

/**
 * A grammar file of the mixed highlighter build (src/viewer/grammars.ts): it arrived — and whether the open text was
 * highlighted again with it — or it could not be used, and texts in that language stay plain. A note, never an error
 * of the editor; `language` `*` is the package's index of grammar files.
 */
export type GrammarNote =
  | { type: 'viewer/grammar'; language: string; state: 'loaded'; repainted: boolean; ms: number }
  | { type: 'viewer/grammar'; language: string; state: 'failed'; message: string };

const isObject = (data: unknown): data is Record<string, unknown> => typeof data === 'object' && data !== null;
const isSide = (value: unknown): value is Side => value === 'old' || value === 'new';
const isId = (value: unknown): value is number => typeof value === 'number';
const isIndex = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;
/** Settings the module may be given: an object, if present (the module checks its fields and bounds). */
const isSettings = (value: unknown): boolean => value === undefined || isObject(value);
const isSideSettings = (value: unknown): boolean =>
  value === undefined || (isObject(value) && isSettings(value.old) && isSettings(value.new));
const isFlags = (value: unknown): boolean =>
  isObject(value) &&
  typeof value.editable === 'boolean' &&
  typeof value.empty === 'boolean' &&
  typeof value.selection === 'boolean';
const isCaret = (value: unknown): boolean =>
  isObject(value) && ['line', 'column', 'selectedChars', 'selectedLines', 'cursors'].every(key => isIndex(value[key]));
const isCommand = (value: unknown): value is ViewerCommand => VIEWER_COMMANDS.includes(value as ViewerCommand);
const isChord = (value: unknown): value is KeyChord =>
  isObject(value) &&
  typeof value.key === 'string' &&
  typeof value.mod === 'boolean' &&
  typeof value.shift === 'boolean';

export const isToViewer = (data: unknown): data is ToViewer => {
  if (!isObject(data)) return false;
  switch (data.type) {
    case 'viewer/compare':
      return (
        isId(data.id) &&
        isObject(data.request) &&
        typeof data.request.oldText === 'string' &&
        typeof data.request.newText === 'string' &&
        isSideSettings(data.request.editor)
      );
    case 'viewer/set-side':
      return (
        isId(data.id) && isObject(data.request) && isSide(data.request.side) && typeof data.request.text === 'string'
      );
    case 'viewer/set-language':
      return isId(data.id) && typeof data.language === 'string';
    case 'viewer/swap':
      return isId(data.id);
    case 'viewer/mark-saved':
      return isId(data.id) && isSide(data.side) && typeof data.text === 'string';
    case 'viewer/set-editable':
      return isSide(data.side) && typeof data.editable === 'boolean' && typeof data.focus === 'boolean';
    case 'viewer/focus':
      return isSide(data.side);
    case 'viewer/read':
      return isId(data.id) && isSide(data.side);
    case 'viewer/keys':
      return Array.isArray(data.keys) && data.keys.every(isChord);
    case 'viewer/show-diff':
      return (
        isId(data.id) &&
        isObject(data.payload) &&
        typeof data.payload.oldText === 'string' &&
        typeof data.payload.newText === 'string' &&
        Array.isArray(data.payload.hunks) &&
        isSideSettings(data.payload.editor)
      );
    case 'viewer/show-file':
      return (
        isId(data.id) &&
        isObject(data.request) &&
        typeof data.request.path === 'string' &&
        typeof data.request.text === 'string' &&
        typeof data.request.readOnly === 'boolean' &&
        isSettings(data.request.editor)
      );
    case 'viewer/set-mode':
      return isId(data.id) && (data.mode === 'file' || data.mode === 'diff');
    case 'viewer/reveal-line':
      return isIndex(data.line) && (data.column === undefined || isIndex(data.column));
    case 'viewer/reveal-hunk':
      return isIndex(data.index);
    case 'viewer/set-editor-settings':
      return (data.side === undefined || isSide(data.side)) && isObject(data.settings);
    case 'viewer/set-completion':
      return isObject(data.options) && typeof data.options.level === 'string';
    case 'viewer/completion-answer':
      return isId(data.id) && Array.isArray(data.names) && data.names.every(name => typeof name === 'string');
    case 'viewer/set-navigation':
      return isObject(data.options) && typeof data.options.declarations === 'boolean';
    case 'viewer/go-to-declaration':
      return isSide(data.side);
    case 'viewer/set-blame':
      return (
        data.blame === null ||
        (isObject(data.blame) &&
          typeof data.blame.text === 'string' &&
          Array.isArray(data.blame.commits) &&
          Array.isArray(data.blame.lines))
      );
    case 'viewer/read-selection':
      return isId(data.id) && isSide(data.side);
    case 'viewer/command':
      return (
        isId(data.id) &&
        isSide(data.side) &&
        isCommand(data.command) &&
        // The text belongs to Paste alone, and Paste needs it.
        (data.command === 'paste' ? typeof data.text === 'string' : data.text === undefined)
      );
    default:
      return false;
  }
};

export const isFromViewer = (data: unknown): data is FromViewer => {
  if (!isObject(data)) return false;
  switch (data.type) {
    case 'viewer/ready':
    case 'viewer/drag':
      return true;
    case 'viewer/shown':
      return (data.id === undefined || isId(data.id)) && isObject(data.shown);
    case 'viewer/error':
      return typeof data.message === 'string' && (data.id === undefined || isId(data.id));
    case 'viewer/text':
      return isId(data.id) && isSide(data.side) && typeof data.text === 'string';
    case 'viewer/drop':
      return isSide(data.side) && Array.isArray(data.entries);
    case 'viewer/key':
      return isChord(data.chord) && (data.side === null || isSide(data.side));
    case 'viewer/leave':
      return typeof data.backwards === 'boolean';
    case 'viewer/standing':
      return isObject(data.standing) && isFlags(data.standing.old) && isFlags(data.standing.new);
    case 'viewer/focused':
      return isSide(data.side);
    case 'viewer/caret':
      return isObject(data.caret) && isCaret(data.caret.old) && isCaret(data.caret.new);
    case 'viewer/done':
      return isId(data.id) && (data.copied === undefined || typeof data.copied === 'string');
    case 'viewer/completion-request':
      return (
        isObject(data.request) &&
        isId(data.request.id) &&
        isSide(data.request.side) &&
        (data.request.kind === 'names' || data.request.kind === 'paths') &&
        typeof data.request.prefix === 'string' &&
        typeof data.request.language === 'string'
      );
    case 'viewer/completion-cancel':
      return isId(data.id);
    case 'viewer/declaration-request':
      return (
        isObject(data.request) &&
        isSide(data.request.side) &&
        typeof data.request.name === 'string' &&
        data.request.name !== '' &&
        isIndex(data.request.line) &&
        isIndex(data.request.column) &&
        typeof data.request.language === 'string'
      );
    case 'viewer/blame-commit':
      return typeof data.id === 'string' && data.id !== '';
    case 'viewer/selection':
      return isId(data.id) && isSide(data.side) && isIndex(data.start) && isIndex(data.end);
    case 'viewer/grammar':
      return (
        typeof data.language === 'string' &&
        ((data.state === 'loaded' && typeof data.repainted === 'boolean' && typeof data.ms === 'number') ||
          (data.state === 'failed' && typeof data.message === 'string'))
      );
    default:
      return false;
  }
};
