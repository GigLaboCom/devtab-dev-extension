/**
 * Seam `ShortcutAction` — what a keyboard shortcut of our pages can be bound to, as a list of definitions, the way the
 * start page's parts and «Compare code»'s actions are. Built from the places (shared/destinations.ts), so every tool
 * gets an entry by itself, and the list names none of them: the palette ("Find a tool or section"), the start page,
 * each section, Settings, each tool. The shortcuts are the application's, handled inside our pages (D16: the owner
 * chose them over Chrome's browser-wide commands).
 *
 * Defaults are part of the definitions too: an action may carry one, the same on every platform or one per platform
 * where they must differ, and a tool may suggest one in its own definition (`ToolDescription.shortcut`; most have
 * none). A default is only a starting value — bindings.ts decides what holds when the person has keys of their own or
 * two defaults meet — and every default must pass the rules a recorded key passes, on macOS and elsewhere
 * (shortcuts.test.ts proves it for every definition). Why each key: docs/research/hotkeys.md §7.
 *
 * A definition says what runs; the page that caught the key says how (`ShortcutContext`): the shell opens its palette,
 * the start page focuses its field, both go to a route.
 *
 * Besides the places there are the commands (`command`): the shell's «Toggle sidebar» (offered while the shell is
 * drawn, not on the start page), and those of a section (a new scratch file, the open scratch's download, rename,
 * language and delete, the Projects section's panels, quick open and changes — D38): such an action has a target only
 * while a part of the page offers it (the shell's `ShortcutTargets`, shortcuts/targets.ts) — a project
 * open, a scratch open, an edition with scratch files; the indent indicator of an open editor (D39); Commit while the
 * keyboard is in an open project's Commit view, Undo last commit while it is offered, Add project on the list of projects. Without one the action does not take its key: the key goes on to
 * the page, and the editor is not asked to hand it up. Why each default: docs/research/hotkeys.md §9.
 *
 * The terminal's actions (src/terminal/keys/actions.ts) are commands of the Terminal section (`scope: 'terminal'`):
 * each has a direct key per platform and, most of them, a key after the prefix (`afterPrefixDefault`). The terminal's
 * page routes their keys itself while the keyboard is in its workspace; here they are listed, recorded and offered to
 * the palette like the other commands.
 */
import { SHORTCUTS_TEXT } from './text';
import { FIND_SHORTCUT } from '@src/shared/keys';
import { DOUBLE_SHIFT } from '@src/shared/taps';
import { TERMINAL_ACTIONS, terminalActionTitle } from '@src/terminal/keys/actions';
import type { Destination } from '@src/shared/destinations';
import type { KeyChord } from '@src/shared/keys';
import type { TerminalActionDefinition } from '@src/terminal/keys/actions';

/** What the page that caught a shortcut can do. */
export interface ShortcutContext {
  /** Goes to one of our places (a route hash). */
  go(hash: string): void;
  /** The search: the shell's palette, or the start page's field. */
  find(): void;
  /** Whether a part of the page offers this command of a section now (`ShortcutAction.command`). */
  offers(id: string): boolean;
  /** Runs a command of a section on the part that offers it; false when none does. */
  command(id: string): boolean;
}

/** One combination for every platform, or one per platform where they must differ (null: none there). */
export type DefaultKey = KeyChord | { mac: KeyChord | null; other: KeyChord | null };

export interface ShortcutAction {
  /** Stable: what the stored shortcuts are keyed by (`find`, `start`, `open:tools/json`). */
  id: string;
  /** What the options call it. */
  title: string;
  /** The group it is listed under in the options. */
  group: string;
  /** The key it starts with until the person changes it; null: none. */
  defaultKey: DefaultKey | null;
  /**
   * A command of a section rather than a place: it acts only while a part of the page offers it
   * (`context.offers(id)`), and takes its key only then. The palette lists it while it is offered.
   */
  command?: boolean;
  /** More words the palette finds a command by. */
  keywords?: readonly string[];
  /** A terminal action's key after the prefix until the person changes it; null or absent: none. */
  afterPrefixDefault?: KeyChord | null;
  /** The part whose keyboard the action belongs to: the terminal's workspace (group «Terminal»). */
  scope?: 'terminal';
  run(context: ShortcutContext): void;
}

/** Whether the action has something to act on now: a place always; a command while a part of the page offers it. */
export const isAvailable = (action: Pick<ShortcutAction, 'id' | 'command'>, context: ShortcutContext): boolean =>
  !action.command || context.offers(action.id);

/** The action's default on this platform, or null. */
export const defaultFor = (action: Pick<ShortcutAction, 'defaultKey'>, mac: boolean): KeyChord | null => {
  const d = action.defaultKey;
  if (!d) return null;
  return 'mac' in d ? (mac ? d.mac : d.other) : d;
};

const shifted = (code: string, key: string, alt = false): KeyChord => ({
  key,
  code,
  mod: true,
  shift: true,
  ...(alt ? { alt: true } : {}),
});
/** With the command modifier, without Shift. */
const plain = (code: string, key: string): KeyChord => ({ key, code, mod: true, shift: false });

/**
 * The defaults of the places a person jumps to all the time, by the place's id (`start` is the start page's action).
 * ⇧ with the command modifier keeps clear of Chrome's own ⌘ letters; each was checked against Chrome's menus and the
 * system's on both platforms (docs/research/hotkeys.md §7). History differs on a Mac: ⇧⌘H is Chrome's Home there.
 */
export const PLACE_DEFAULTS: Readonly<Record<string, DefaultKey>> = {
  start: shifted('KeyK', 'k'),
  compare: shifted('KeyE', 'e'),
  tools: shifted('KeyX', 'x'),
  history: { mac: shifted('KeyH', 'h', true), other: shifted('KeyH', 'h') },
  settings: shifted('Comma', ','),
  // L — the list of projects (and back to it from a project or a scratch). Ctrl+Shift+P is Chrome's printing through
  // the system dialog on Windows and Linux, so P is not one family on both; ⇧⌘L is a macOS service, hence ⌥ there.
  projects: { mac: shifted('KeyL', 'l', true), other: shifted('KeyL', 'l') },
  // The Terminal section: T with ⌥⇧⌘ on a Mac (⇧⌘T is Chrome's reopen); Ctrl+Shift+T is Chrome's elsewhere, so the
  // key terminals' own toggles use there, Ctrl+Shift+`.
  terminal: { mac: shifted('KeyT', 't', true), other: shifted('Backquote', '`') },
};

/** The commands of a section (D38), in the order the options list them. */
interface CommandDefinition {
  id: string;
  title: string;
  group: string;
  keywords: readonly string[];
}

type CommandWords = {
  [K in keyof typeof SHORTCUTS_TEXT.commands]: (typeof SHORTCUTS_TEXT.commands)[K] extends string ? K : never;
}[keyof typeof SHORTCUTS_TEXT.commands];
type GroupWords = keyof typeof SHORTCUTS_TEXT.groups;

/** A command: its name and group from the catalogue, read at each use (the page's language may change). */
const command = (
  id: string,
  words: CommandWords,
  group: GroupWords,
  keywords: readonly string[],
): CommandDefinition => ({
  id,
  get title() {
    return SHORTCUTS_TEXT.commands[words];
  },
  get group() {
    return SHORTCUTS_TEXT.groups[group];
  },
  keywords,
});

export const COMMANDS: readonly CommandDefinition[] = [
  // The tool palette: the tools for code in a modal over the Terminal and Projects sections, offered there only
  // (app/toolPalette/ToolPalette.tsx). Its default is a gesture, not a chord: Shift pressed twice (shared/taps.ts).
  command('tools:palette', 'toolPalette', 'search', [
    'tools',
    'modal',
    'double shift',
    'uuid',
    'hash',
    'jwt',
    'base64',
  ]),
  // The shell's own: the sidebar collapsed to its strip of icons and back (Settings → Appearance holds the same).
  command('sidebar:toggle', 'sidebarToggle', 'view', ['sidebar', 'collapse', 'expand', 'hide', 'show', 'navigation']),
  command('scratch:new', 'scratchNew', 'scratch', ['scratch', 'new file', 'note']),
  command('scratch:download', 'scratchDownload', 'scratch', ['save as', 'export']),
  command('scratch:rename', 'scratchRename', 'scratch', ['name', 'file name']),
  command('scratch:language', 'scratchLanguage', 'scratch', ['highlighting']),
  command('scratch:delete', 'scratchDelete', 'scratch', ['remove']),
  command('projects:files', 'projectsFiles', 'projects', ['tree', 'explorer', 'project']),
  command('projects:commit', 'projectsCommit', 'projects', ['changes', 'git', 'stage']),
  command('projects:history', 'projectsHistory', 'projects', ['local history']),
  // D71: the git history's view; no default key — IntelliJ's ⌘9 opens its Git window, and ⌥⇧⌘9 is History's here.
  command('projects:log', 'projectsLog', 'projects', ['git log', 'commits', 'blame', 'branch']),
  // A label in the project's local history (history-labels §8.1); no default key, as IntelliJ's «Put Label…». In both
  // editions: where no label can be put, it says why in the History panel.
  command('projects:put-label', 'projectsPutLabel', 'projects', ['label', 'mark', 'history']),
  command('projects:find', 'projectsFind', 'projects', ['search', 'grep']),
  // The project's terminal in the bottom panel (specs/project-panels.md); no default key — IntelliJ's ⌥F12 is the
  // terminal's, which the page cannot take from Chrome on every system.
  command('projects:terminal', 'projectsTerminal', 'projects', ['terminal', 'shell', 'console', 'command line']),
  command('projects:go-to-file', 'projectsGoToFile', 'projects', ['quick open', 'open file']),
  // A diff's changes, in the Projects section and in «Compare code» alike (the buttons of app/editor/ChangeNav.tsx): the
  // ids stay those of the Projects section's keys, so a key the person recorded holds.
  command('projects:next-change', 'projectsNextChange', 'editor', ['diff', 'hunk', 'compare']),
  command('projects:previous-change', 'projectsPreviousChange', 'editor', ['diff', 'hunk', 'compare']),
  command('projects:view', 'projectsView', 'projects', ['diff', 'mode']),
  // Research local-history §9 item 14: a point compared with the previous one, stepped older or newer. No default key —
  // IntelliJ's ⌥⌘← / ⌥⌘→ switch Chrome's tabs on a Mac, its Ctrl+Alt elsewhere is AltGr; offered while that comparison
  // is shown and the step is there.
  command('projects:history-older', 'projectsHistoryOlder', 'projects', ['local history', 'diff', 'previous']),
  command('projects:history-newer', 'projectsHistoryNewer', 'projects', ['local history', 'diff', 'previous']),
  // Stages 4–6 of the companion: what a person does often enough to want a key for it.
  command('projects:commit-checked', 'projectsCommitChecked', 'projects', ['git', 'commit checked']),
  command('projects:undo-commit', 'projectsUndoCommit', 'projects', ['git', 'reset', 'revert']),
  command('projects:add-project', 'projectsAddProject', 'projects', ['repository', 'folder', 'open']),
  // The project switcher on an open project's bar, and the project this tab showed before (specs/project-switching.md).
  command('projects:switch', 'projectsSwitch', 'projects', ['open recent', 'recent projects', 'switch', 'repository']),
  command('projects:previous-project', 'projectsPreviousProject', 'projects', [
    'last project',
    'switch back',
    'recent',
  ]),
  // The open project's links (project-links): its list of other sites' pages. No default key: neither IDE has such a
  // list to take a key from, and the person records one.
  command('projects:links', 'projectsLinks', 'projects', ['links', 'bookmarks', 'tracker', 'issue', 'url', 'address']),
  // Reopen the open project (project-tab-group §4.16): its page from its memory and its links, at once in its tab group,
  // without opening again what is open. No default key: neither IDE has one, and the person records one.
  command('projects:reopen', 'projectsReopen', 'projects', [
    'reopen',
    'restore',
    'session',
    'links',
    'tabs',
    'tab group',
  ]),
  // A new project made in this browser (project-entity): offered from every page, as «New scratch file» is. No default
  // key, as «Previous project»: neither IDE has one to take, and the person records one.
  command('projects:new', 'projectsNew', 'projects', ['new project', 'create', 'tabs', 'links', 'empty project']),
  // The open project's own settings (project-settings §4.4): the popover of its menu «⋯». No default key: neither IDE
  // has one to take, and the person records one.
  command('projects:settings', 'projectsSettings', 'projects', [
    'project settings',
    'tab group',
    'reopen',
    'links',
    'window',
    'folder memory',
  ]),
  // The folder button of a project with several folders (project-parts §4.3): its menu opens. No default key, as «New
  // project…»: neither IDE has one to take.
  command('projects:switch-folder', 'projectsSwitchFolder', 'projects', ['folder', 'root', 'repository', 'switch']),
  // The quick switch between one folder at a time and all folders in one tree (project-folders-tree §4.1), kept for the
  // project; no default key, as the folder button has none.
  command('projects:folder-view', 'projectsFolderView', 'projects', ['folders', 'tree', 'one folder', 'view', 'roots']),
  // D39: the indent indicator of the editor that has the keyboard (or was used last); no default key — neither IDE
  // has one for its indicator.
  command('editor:indentation', 'editorIndentation', 'editor', ['indent', 'tabs', 'spaces', 'tab size']),
  // D64: the jump from a name to where it is declared, the way back, and the list of what the open file declares —
  // offered at a project's file while «Code navigation» is not Off.
  command('editor:go-to-declaration', 'editorGoToDeclaration', 'editor', ['definition', 'jump', 'navigate', 'symbol']),
  command('editor:back', 'editorBack', 'editor', ['navigate back', 'return', 'previous place']),
  command('editor:file-structure', 'editorFileStructure', 'editor', ['outline', 'symbols', 'members', 'go to symbol']),
  // D94: Settings → Editor's «Code font size» a step at a time, from any section; no default keys — ⌘+ / ⌘− and ⌘0
  // are Chrome's zoom, and the page's own zoom is the interface text size.
  command('editor:font-bigger', 'editorFontBigger', 'editor', ['font size', 'zoom in', 'larger', 'text size']),
  command('editor:font-smaller', 'editorFontSmaller', 'editor', ['font size', 'zoom out', 'text size']),
  command('editor:font-reset', 'editorFontReset', 'editor', ['font size', 'default size', 'actual size']),
  // The product's links (src/shared/productLinks.ts, an input of the build), each opened in a new tab: offered by the
  // shell only while the build has the link (app/Shell.tsx), and left out of the shell's list without it
  // (src/shell/behaviors.ts). No default key: neither IDE has one for its site.
  command('product:site', 'productSite', 'help', ['website', 'site', 'home page', 'documentation', 'about']),
  command('product:source', 'productSource', 'help', ['github', 'source', 'code', 'repository']),
  command('product:issues', 'productIssues', 'help', ['bug', 'issue', 'feedback', 'support', 'problem']),
];

/** Which link of the build each of the product's commands opens: without that link the command is not there. */
export const PRODUCT_LINK_COMMANDS = {
  'product:site': 'site',
  'product:source': 'source',
  'product:issues': 'issues',
} as const;

/**
 * The commands' defaults (docs/research/hotkeys.md §9): the IDEs' key where Chrome and the system leave it to the
 * page; otherwise on a Mac that key with ⌥ added, as History has (⌥⇧⌘), and on Windows and Linux Ctrl+Shift with
 * the same key where it is free — never Ctrl+Alt there (AltGr). None where neither IDE has a key or nothing near is
 * free: the action is listed in the options and the palette, and the person records one.
 */
export const COMMAND_DEFAULTS: Readonly<Record<string, DefaultKey>> = {
  // JetBrains' Search Everywhere: Shift pressed twice alone. A program in the terminal never sees a modifier alone and
  // the editor gives it no meaning, so it takes nothing; Settings → Shortcuts turns it off or picks another gesture.
  'tools:palette': DOUBLE_SHIFT,
  // Notion's ⌘\ / Ctrl+\: ⌘B (VS Code's) is «Go to declaration» here, as IntelliJ has it, and ⇧⌘B is Chrome's
  // bookmarks bar. Free in Chrome, the system and the editor on both; the terminal keeps Ctrl+\ (SIGQUIT).
  'sidebar:toggle': plain('Backslash', '\\'),
  // ⇧⌘N (IntelliJ) is Chrome's incognito window; IntelliJ's Ctrl+Alt+Shift+Insert without Alt elsewhere.
  'scratch:new': { mac: shifted('KeyN', 'n', true), other: shifted('Insert', 'insert') },
  // "Save as": ⇧⌘S and Ctrl+Shift+S are «Compare code»'s own.
  'scratch:download': { mac: shifted('KeyS', 's', true), other: null },
  // ⇧F6 (IntelliJ) has no command modifier; ⇧⌘R / Ctrl+Shift+R reload.
  'scratch:rename': { mac: shifted('KeyR', 'r', true), other: shifted('F6', 'f6') },
  // ⇧⌘⌫ is Chrome's "Clear browsing data" on a Mac, Ctrl+Shift+Delete elsewhere.
  'scratch:delete': { mac: shifted('Backspace', 'backspace', true), other: shifted('Backspace', 'backspace') },
  // IntelliJ's tool windows ⌘1 / Alt+1, ⌘9 / Alt+9 with ⇧ (⌘1–⌘9 are the tab numbers); Commit (⌘0 / Alt+0) is 2,
  // the side panel's second view: Ctrl+Shift+0 is the keyboard-layout switch of Windows.
  'projects:files': shifted('Digit1', '1'),
  'projects:commit': shifted('Digit2', '2'),
  'projects:history': shifted('Digit9', '9'),
  // ⇧⌘F is Chrome's full-screen toolbar on a Mac; Ctrl+Shift+F is the IDEs' own key elsewhere.
  'projects:find': { mac: shifted('KeyF', 'f', true), other: shifted('KeyF', 'f') },
  // ⇧⌘O (IntelliJ) is Chrome's bookmark manager; Ctrl+Shift+N (IntelliJ) and Ctrl+P (VS Code) are Chrome's.
  'projects:go-to-file': { mac: shifted('KeyO', 'o', true), other: shifted('KeyY', 'y') },
  // IntelliJ's ⌃⌥⇧↓ with ⌘ for ⌃ on a Mac; elsewhere its Ctrl+Alt+Shift+↓ has Ctrl+Alt, Ctrl+Shift+↓ selects text,
  // so the diff viewers' F7 / ⇧F7 with Ctrl.
  'projects:next-change': { mac: shifted('ArrowDown', 'arrowdown', true), other: plain('F7', 'f7') },
  'projects:previous-change': { mac: shifted('ArrowUp', 'arrowup', true), other: shifted('F7', 'f7') },
  // IntelliJ's ⌘D (show diff); ⇧⌘D and Ctrl+Shift+D bookmark all tabs.
  'projects:view': { mac: shifted('KeyD', 'd', true), other: null },
  // IntelliJ's Commit in its commit window, ⌘Enter / Ctrl+Enter (VS Code's too, in the message box): free in Chrome and
  // in the editor, and offered only while the keyboard is in the Commit view. Undo last commit and Add project have no
  // key in either IDE: none here.
  'projects:commit-checked': { key: 'enter', code: 'Enter', mod: true, shift: false },
  // Switch project: Zed's «Open Recent» ⌥⌘O on a Mac — free in Chrome, the system and the editor (VS Code's ⌃R has no
  // command modifier, IntelliJ's ⌘` is the system's window cycling); elsewhere Zed's Ctrl+Alt+O is AltGr and
  // Ctrl+Shift+O Chrome's bookmark manager: none. Previous project: IntelliJ's ⌥⇧⌘` / Ctrl+Alt+[ are the system's
  // and AltGr: none.
  'projects:switch': { mac: { key: 'o', code: 'KeyO', mod: true, shift: false, alt: true }, other: null },
  // D64. Go to declaration: IntelliJ's ⌘B / Ctrl+B — free in Chrome and in the editor on both. VS Code's F12 has no
  // command modifier (a key without one is never bound, and it is the DevTools' key on Windows and Linux).
  'editor:go-to-declaration': plain('KeyB', 'b'),
  // Back: IntelliJ's ⌘[ is the editor's Outdent and the browser's Back on a Mac — with ⌥ there; elsewhere IntelliJ's
  // Ctrl+Alt+← is Ctrl+Alt (AltGr), VS Code's Alt+← is the browser's Back and Ctrl+Shift+← selects by word: none.
  'editor:back': { mac: { key: '[', code: 'BracketLeft', mod: true, shift: false, alt: true }, other: null },
  // File structure: IntelliJ's ⌘F12 / Ctrl+F12, free on both (VS Code's ⇧⌘O is Chrome's bookmark manager).
  'editor:file-structure': plain('F12', 'f12'),
};

/** A terminal action as an entry of the registry: a command of the Terminal section. */
const terminalAction = (definition: TerminalActionDefinition): ShortcutAction => ({
  id: definition.id,
  get title() {
    return terminalActionTitle(definition);
  },
  get group() {
    return SHORTCUTS_TEXT.groups.terminal;
  },
  keywords: ['terminal'],
  command: true,
  scope: 'terminal',
  defaultKey: definition.direct.mac || definition.direct.other ? definition.direct : null,
  afterPrefixDefault: definition.afterPrefix,
  run: context => void context.command(definition.id),
});

export const shortcutActions = (
  destinations: readonly Destination[],
  /** The keys tools suggest, by tool id (`ToolDescription.shortcut`). */
  suggested: Readonly<Record<string, DefaultKey | undefined>> = {},
  defaults: Readonly<Record<string, DefaultKey>> = PLACE_DEFAULTS,
  commandDefaults: Readonly<Record<string, DefaultKey>> = COMMAND_DEFAULTS,
  terminal: readonly TerminalActionDefinition[] = TERMINAL_ACTIONS,
): readonly ShortcutAction[] => {
  const parent = (d: Destination): Destination | undefined => destinations.find(p => p.id === d.parent);
  return [
    {
      id: 'find',
      get title() {
        return SHORTCUTS_TEXT.find;
      },
      get group() {
        return SHORTCUTS_TEXT.groups.search;
      },
      defaultKey: FIND_SHORTCUT,
      run: context => context.find(),
    },
    {
      id: 'start',
      get title() {
        return SHORTCUTS_TEXT.start;
      },
      get group() {
        return SHORTCUTS_TEXT.groups.goTo;
      },
      defaultKey: defaults.start ?? null,
      run: context => context.go('#/start'),
    },
    ...destinations.map(d => ({
      id: `open:${d.id}`,
      // Read at each use: the place's name follows the page's language.
      get title() {
        return d.title;
      },
      get group() {
        return parent(d)?.title ?? SHORTCUTS_TEXT.groups.goTo;
      },
      defaultKey: defaults[d.id] ?? (d.kind === 'tool' ? suggested[d.id.replace(/^tools\//, '')] : undefined) ?? null,
      run: (context: ShortcutContext) => context.go(d.hash),
    })),
    // The terminal's commands before the other sections' (listed in that order in Settings → Shortcuts).
    ...terminal.map(terminalAction),
    ...COMMANDS.map(c => ({
      id: c.id,
      get title() {
        return c.title;
      },
      get group() {
        return c.group;
      },
      keywords: c.keywords,
      command: true,
      defaultKey: commandDefaults[c.id] ?? null,
      run: (context: ShortcutContext) => void context.command(c.id),
    })),
  ];
};

/** The keys the tools suggest, by tool id, from their definitions. */
export const suggestedKeys = (
  tools: ReadonlyArray<{ id: string; shortcut?: DefaultKey }>,
): Record<string, DefaultKey | undefined> => Object.fromEntries(tools.map(t => [t.id, t.shortcut]));
