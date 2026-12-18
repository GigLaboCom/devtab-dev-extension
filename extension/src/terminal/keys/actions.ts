/**
 * The terminal's actions and their keys — seam `TerminalKeymap`'s table (docs/replaceable-behaviors.md): the direct
 * key on a Mac and on Windows / Linux (what a Chrome tab hands to the page on that system), the key after the prefix
 * (it works the same everywhere: a tab keeps ⌘T, ⌘W, Ctrl+T, Ctrl+W, Ctrl+Tab for the browser), and what the action
 * does. The shortcuts' registry lists them under «Terminal» (shortcuts/actions.ts), so each key is the person's to
 * change in Settings → Shortcuts; the page asks the registry for the keys in force and runs `run` (./run.tsx).
 *
 * The keys after the prefix are tmux's where tmux has one. The ready-made layouts have no direct key: no convention is
 * free in a browser tab (kitty's Ctrl+Shift+L is not, tmux has only the prefix); after the prefix Space and Alt+1…5 are
 * free, and Alt+digit does not reach the program there — the prefix already waits for its key.
 *
 * Only relative imports: scripts/defaults.mjs loads the shortcuts' actions, and this table with them, outside the app.
 */
import { SHORTCUTS_TEXT } from '../../shortcuts/text';
import type { KeyChord } from '../../shared/keys';

/** What the terminal module's `act` takes (its step's contract, repeated): one action as JSON. */
export type ModuleAction =
  | { action: 'newTab' }
  | { action: 'closeTab'; tab?: number }
  | { action: 'closePane'; pane?: number }
  | { action: 'selectTab'; index: number }
  | { action: 'stepTab'; delta: 1 | -1 }
  | { action: 'split'; direction: 'right' | 'down' }
  | { action: 'focus'; direction: Direction }
  | { action: 'stepPane'; delta: 1 | -1 }
  | { action: 'focusPane'; pane: number }
  | { action: 'resize'; direction: Direction }
  | { action: 'zoom' }
  | { action: 'renameTab'; title: string | null }
  | { action: 'layout'; preset: LayoutPreset | 'next' }
  | { action: 'clear'; pane?: number }
  | { action: 'selectAll'; pane?: number }
  | { action: 'takeSelection'; pane?: number; clear: boolean; shape?: 'one-line' }
  | { action: 'scroll'; pane?: number; lines: number }
  | { action: 'scrollToBottom'; pane?: number }
  | { action: 'menuMove'; delta: 1 | -1 }
  | { action: 'menuChoose' }
  | { action: 'menuClose' }
  /** D102: the pane's menu at its text cursor (a selection that is one link: that link's items). */
  | { action: 'menuOpen'; pane?: number };

type Direction = 'left' | 'right' | 'up' | 'down';
/** tmux's ready-made layouts, in its order (after the prefix Alt+1 … Alt+5). */
export type LayoutPreset = 'even-horizontal' | 'even-vertical' | 'main-horizontal' | 'main-vertical' | 'tiled';

/** What an action does: an action of the module, or an operation the page carries out itself. */
export type TerminalOperation =
  | { kind: 'module'; action: ModuleAction }
  /** The page asks first when a program runs (closing the sessions), then acts. */
  | { kind: 'close-pane' }
  | { kind: 'close-tab' }
  | { kind: 'detach-pane' }
  | { kind: 'rename-tab' }
  | { kind: 'end-pane' }
  | { kind: 'reopen-closed' }
  | { kind: 'sessions' }
  /** The pane's session notifications off and on again. */
  | { kind: 'mute' }
  /** The focused pane's selection to the clipboard; `one-line`: made one line by the module (seam `LineJoiner`). */
  | { kind: 'copy'; shape?: 'one-line' }
  | { kind: 'font'; step: 1 | -1 | 0 }
  | { kind: 'palette' }
  /** The prefix itself to the program (0x00, as Ctrl+Space): the prefix pressed twice, or run as a command. */
  | { kind: 'send-prefix' }
  /** The terminal's help: its keys, from this registry, over the workspace (../help/). */
  | { kind: 'help' };

type CommandWords = {
  [K in keyof typeof SHORTCUTS_TEXT.commands]: (typeof SHORTCUTS_TEXT.commands)[K] extends string ? K : never;
}[keyof typeof SHORTCUTS_TEXT.commands];

export interface TerminalActionDefinition {
  /** `terminal:<name>`: what the stored shortcuts are keyed by. */
  id: string;
  /** Its name's key in the catalogue `shortcuts` (`commands.…`). */
  words: CommandWords | 'terminalTab';
  direct: { mac: KeyChord | null; other: KeyChord | null };
  afterPrefix: KeyChord | null;
  run: TerminalOperation;
}

// ---- The keys ---------------------------------------------------------------------------------------------------------
type Mods = Partial<Omit<KeyChord, 'key' | 'code'>>;
const NAMES: Readonly<Record<string, string>> = {
  Space: ' ',
  Enter: 'enter',
  Equal: '=',
  Minus: '-',
  BracketLeft: '[',
  BracketRight: ']',
  Comma: ',',
  Quote: "'",
  Backquote: '`',
  Slash: '/',
};
const keyOf = (code: string): string =>
  NAMES[code] ?? (/^(?:Key|Digit)/.test(code) ? code.replace(/^(?:Key|Digit)/, '').toLowerCase() : code.toLowerCase());
/** A chord by its physical key. */
const chord = (code: string, mods: Mods = {}): KeyChord => ({
  key: keyOf(code),
  code,
  mod: false,
  shift: false,
  ...mods,
});
const cmd = (code: string, mods: Mods = {}): KeyChord => chord(code, { mod: true, ...mods });
/** A key after the prefix that names a character: compared by the character, then by the physical key. */
const typed = (key: string, code: string, shift = false): KeyChord => ({ key, code, mod: false, shift });

const none = { mac: null, other: null };
const ARROWS = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' } as const;

const action = (
  name: string,
  words: CommandWords,
  direct: TerminalActionDefinition['direct'],
  afterPrefix: KeyChord | null,
  run: TerminalOperation,
): TerminalActionDefinition => ({ id: `terminal:${name}`, words, direct, afterPrefix, run });
const inModule = (moduleAction: ModuleAction): TerminalOperation => ({ kind: 'module', action: moduleAction });

const LAYOUTS: ReadonlyArray<[LayoutPreset, CommandWords]> = [
  ['even-horizontal', 'terminalLayoutEvenHorizontal'],
  ['even-vertical', 'terminalLayoutEvenVertical'],
  ['main-horizontal', 'terminalLayoutMainHorizontal'],
  ['main-vertical', 'terminalLayoutMainVertical'],
  ['tiled', 'terminalLayoutTiled'],
];

/** The table, in the order Settings → Shortcuts lists it: the prefix first. */
export const TERMINAL_ACTIONS: readonly TerminalActionDefinition[] = [
  action(
    'prefix',
    'terminalPrefix',
    { mac: chord('Space', { shift: true, other: true }), other: cmd('Space', { shift: true }) },
    null,
    { kind: 'send-prefix' },
  ),
  action(
    'new-tab',
    'terminalNewTab',
    { mac: cmd('KeyT', { alt: true }), other: null },
    typed('c', 'KeyC'),
    inModule({ action: 'newTab' }),
  ),
  action('close-pane', 'terminalClosePane', { mac: cmd('KeyW', { alt: true }), other: null }, typed('x', 'KeyX'), {
    kind: 'close-pane',
  }),
  action('end-pane', 'terminalEndPane', none, typed('x', 'KeyX', true), { kind: 'end-pane' }),
  action('reopen-closed', 'terminalReopenClosed', none, typed('u', 'KeyU'), { kind: 'reopen-closed' }),
  action('sessions', 'terminalSessions', none, typed('s', 'KeyS'), { kind: 'sessions' }),
  action(
    'close-tab',
    'terminalCloseTab',
    { mac: cmd('KeyW', { alt: true, shift: true }), other: null },
    typed('&', 'Digit7', true),
    {
      kind: 'close-tab',
    },
  ),
  action(
    'next-tab',
    'terminalNextTab',
    { mac: cmd('BracketRight', { alt: true, shift: true }), other: cmd('ArrowRight', { shift: true }) },
    typed('n', 'KeyN'),
    inModule({ action: 'stepTab', delta: 1 }),
  ),
  action(
    'previous-tab',
    'terminalPreviousTab',
    { mac: cmd('BracketLeft', { alt: true, shift: true }), other: cmd('ArrowLeft', { shift: true }) },
    typed('p', 'KeyP'),
    inModule({ action: 'stepTab', delta: -1 }),
  ),
  ...Array.from({ length: 9 }, (_, i): TerminalActionDefinition => ({
    id: `terminal:tab-${i + 1}`,
    words: 'terminalTab',
    direct: { mac: cmd(`Digit${i + 1}`, { alt: true }), other: cmd(`Digit${i + 1}`, { shift: true }) },
    afterPrefix: typed(String(i + 1), `Digit${i + 1}`),
    run: inModule({ action: 'selectTab', index: i }),
  })),
  action(
    'split-right',
    'terminalSplitRight',
    { mac: cmd('KeyD'), other: chord('Equal', { alt: true, shift: true }) },
    typed('%', 'Digit5', true),
    inModule({ action: 'split', direction: 'right' }),
  ),
  action(
    'split-down',
    'terminalSplitDown',
    { mac: cmd('KeyD', { shift: true }), other: chord('Minus', { alt: true, shift: true }) },
    typed('"', 'Quote', true),
    inModule({ action: 'split', direction: 'down' }),
  ),
  action(
    'focus-left',
    'terminalFocusLeft',
    { mac: null, other: chord(ARROWS.left, { alt: true }) },
    chord(ARROWS.left),
    inModule({ action: 'focus', direction: 'left' }),
  ),
  action(
    'focus-right',
    'terminalFocusRight',
    { mac: null, other: chord(ARROWS.right, { alt: true }) },
    chord(ARROWS.right),
    inModule({ action: 'focus', direction: 'right' }),
  ),
  action(
    'focus-up',
    'terminalFocusUp',
    { mac: cmd(ARROWS.up, { alt: true }), other: chord(ARROWS.up, { alt: true }) },
    chord(ARROWS.up),
    inModule({ action: 'focus', direction: 'up' }),
  ),
  action(
    'focus-down',
    'terminalFocusDown',
    { mac: cmd(ARROWS.down, { alt: true }), other: chord(ARROWS.down, { alt: true }) },
    chord(ARROWS.down),
    inModule({ action: 'focus', direction: 'down' }),
  ),
  action(
    'next-pane',
    'terminalNextPane',
    { mac: cmd('BracketRight'), other: null },
    typed('o', 'KeyO'),
    inModule({ action: 'stepPane', delta: 1 }),
  ),
  action(
    'previous-pane',
    'terminalPreviousPane',
    { mac: cmd('BracketLeft'), other: null },
    null,
    inModule({ action: 'stepPane', delta: -1 }),
  ),
  ...(Object.entries(ARROWS) as Array<[Direction, string]>).map(([direction, code]) =>
    action(
      `resize-${direction}`,
      `terminalResize${direction[0]!.toUpperCase()}${direction.slice(1)}` as CommandWords,
      { mac: cmd(code, { other: true }), other: chord(code, { alt: true, shift: true }) },
      chord(code, { shift: true }),
      inModule({ action: 'resize', direction }),
    ),
  ),
  action(
    'zoom',
    'terminalZoom',
    { mac: cmd('Enter', { shift: true }), other: cmd('KeyZ', { shift: true }) },
    typed('z', 'KeyZ'),
    inModule({ action: 'zoom' }),
  ),
  action(
    'layout-next',
    'terminalLayoutNext',
    none,
    typed(' ', 'Space'),
    inModule({ action: 'layout', preset: 'next' }),
  ),
  ...LAYOUTS.map(([preset, words], i) =>
    action(
      `layout-${preset}`,
      words,
      none,
      chord(`Digit${i + 1}`, { alt: true }),
      inModule({ action: 'layout', preset }),
    ),
  ),
  action('rename-tab', 'terminalRenameTab', { mac: cmd('KeyI', { shift: true }), other: null }, typed(',', 'Comma'), {
    kind: 'rename-tab',
  }),
  action('mute', 'terminalMute', none, typed('m', 'KeyM'), { kind: 'mute' }),
  action('detach-pane', 'terminalDetachPane', none, typed('d', 'KeyD'), { kind: 'detach-pane' }),
  action(
    'clear',
    'terminalClear',
    { mac: cmd('KeyK'), other: null },
    typed('k', 'KeyK'),
    inModule({ action: 'clear' }),
  ),
  action('copy', 'terminalCopy', { mac: cmd('KeyC'), other: cmd('KeyC', { shift: true }) }, null, { kind: 'copy' }),
  // A command broken over lines copied as one line: no key of its own (no terminal has one to follow); the pane's menu
  // has it after Copy, and the person may give it a key in Settings → Shortcuts.
  action('copy-one-line', 'terminalCopyOneLine', none, null, { kind: 'copy', shape: 'one-line' }),
  // D102: the pane's menu from the keys, at the text cursor. Shift+F10 and the menu key open it, fixed (./router.ts),
  // as menus open on Windows and Linux: a terminal action's key needs ⌘ / Ctrl or Alt (the rest is the program's), so
  // the registry keeps no default; the person may give it one in Settings → Shortcuts.
  action('open-menu', 'terminalOpenMenu', none, null, inModule({ action: 'menuOpen' })),
  action('font-bigger', 'terminalFontBigger', { mac: cmd('Equal'), other: cmd('Equal') }, null, {
    kind: 'font',
    step: 1,
  }),
  action('font-smaller', 'terminalFontSmaller', { mac: cmd('Minus'), other: cmd('Minus') }, null, {
    kind: 'font',
    step: -1,
  }),
  action('font-reset', 'terminalFontReset', { mac: cmd('Digit0'), other: cmd('Digit0') }, null, {
    kind: 'font',
    step: 0,
  }),
  action(
    'palette',
    'terminalPalette',
    { mac: cmd('KeyP', { shift: true }), other: cmd('KeyP', { shift: true }) },
    null,
    {
      kind: 'palette',
    },
  ),
  // The terminal's help (its cheat sheet): ⌘/ / Ctrl+/ — the editor's comment elsewhere, the terminal's while the
  // keyboard is in it (bindings.ts `TERMINAL_MAY_TAKE`), as Slack's and Warp's list of keys — and `?` after the prefix,
  // as tmux's `list-keys`.
  action('help', 'terminalHelp', { mac: cmd('Slash'), other: cmd('Slash') }, typed('?', 'Slash', true), {
    kind: 'help',
  }),
];

/** The name of a terminal action in the page's language (read at each use). */
export const terminalActionTitle = (definition: TerminalActionDefinition): string => {
  const { run } = definition;
  if (definition.words === 'terminalTab')
    return SHORTCUTS_TEXT.commands.terminalTab(
      run.kind === 'module' && run.action.action === 'selectTab' ? run.action.index + 1 : 0,
    );
  return SHORTCUTS_TEXT.commands[definition.words];
};

/** Whether the action applies one of the ready-made layouts (Pro: the edition's `terminalLayoutPresets`). */
export const isLayoutAction = (definition: Pick<TerminalActionDefinition, 'run'>): boolean =>
  definition.run.kind === 'module' && definition.run.action.action === 'layout';
