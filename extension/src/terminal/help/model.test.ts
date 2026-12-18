/**
 * The terminal's help as data: the cheat sheet is built from the registry and the keys in force (a key the person
 * changed is the key shown, a key after the prefix as it is typed), every action of the registry has its line in the
 * sheet and a way with the mouse, the marks Pro stand by the edition's conditions — dimmed and with the quiet line in
 * the free edition, not dimmed and without it in Pro — and the menus carry the registry's keys.
 */
import { afterKeyLabel, joinedKeys } from './keys';
import {
  actionsInMenus,
  actionsInSheet,
  actionsMenu,
  helpSheet,
  layoutItems,
  menuKey,
  paneMenu,
  rowKeys,
} from './model';
import { DESTINATIONS } from '@src/shared/destinations';
import { keyLabel } from '@src/shared/keyLabels';
import { shortcutActions, suggestedKeys } from '@src/shortcuts/actions';
import { DEFAULT_SHORTCUTS, resolveBindings, withAfter } from '@src/shortcuts/bindings';
import { TERMINAL_ACTIONS } from '@src/terminal/keys/actions';
import { TOOLS } from '@src/tools/registry';
import { describe, expect, it } from 'vitest';
import type { TerminalEdition } from '../section';
import type { HelpInput, HelpKeys, HelpRow } from './model';
import type { KeyChord } from '@src/shared/keys';
import type { ShortcutSettings } from '@src/shortcuts/bindings';

const ACTIONS = shortcutActions(DESTINATIONS, suggestedKeys(TOOLS));
const PRO: TerminalEdition = {
  terminalLayoutPresets: true,
  terminalKeepOnClose: true,
  terminalRestoreAfterClose: true,
  terminalAttention: true,
};
const FREE: TerminalEdition = {
  terminalLayoutPresets: false,
  terminalKeepOnClose: false,
  terminalRestoreAfterClose: false,
  terminalAttention: false,
};

/** The terminal's keys as the page resolves them (terminal/main.ts). */
const keysOf = (stored: ShortcutSettings, mac: boolean): HelpKeys => {
  const resolved = resolveBindings(ACTIONS, stored, mac);
  const terminal = <T>(map: ReadonlyMap<string, T>) => new Map([...map].filter(([id]) => id.startsWith('terminal:')));
  return { direct: terminal(resolved.bindings), after: terminal(resolved.after) };
};
const input = (over: Partial<HelpInput> = {}): HelpInput => ({
  keys: keysOf(DEFAULT_SHORTCUTS, true),
  edition: PRO,
  whenClosed: 'keep',
  mac: true,
  ...over,
});
const rowOf = (sheet: ReturnType<typeof helpSheet>, id: string): HelpRow => {
  const found = sheet.groups.flatMap(g => g.rows).find(r => r.id === id);
  if (!found) throw new Error(`no row ${id}`);
  return found;
};

/**
 * The ways with the mouse to the actions no menu of the help lists (the sweep of «nothing only on a key»): each named,
 * so a new action of the registry without a way fails here until it gets one.
 */
const ELSEWHERE: Readonly<Record<string, string>> = {
  'terminal:prefix': 'none needed: the prefix is a key for keys (the sheet says what it is)',
  'terminal:next-tab': 'a press on the tab',
  'terminal:previous-tab': 'a press on the tab',
  ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`terminal:tab-${i + 1}`, 'a press on the tab'])),
  'terminal:focus-left': 'a press in the pane',
  'terminal:focus-right': 'a press in the pane',
  'terminal:focus-up': 'a press in the pane',
  'terminal:focus-down': 'a press in the pane',
  'terminal:next-pane': 'a press in the pane',
  'terminal:previous-pane': 'a press in the pane',
  'terminal:resize-left': 'dragging the divider',
  'terminal:resize-right': 'dragging the divider',
  'terminal:resize-up': 'dragging the divider',
  'terminal:resize-down': 'dragging the divider',
  'terminal:copy': 'a pane’s menu: Copy (the module’s own item)',
  'terminal:copy-one-line': 'a pane’s menu: Copy as one line (the module’s own item)',
  'terminal:open-menu':
    'the right button (by its setting), a Control-click on a Mac the same: the pane’s menu itself (D102)',
  'terminal:palette': 'the main page’s palette button',
};

describe('the cheat sheet', () => {
  it('help_sheet_registry: every action of the registry has its line; every one a way with the mouse', () => {
    const sheet = helpSheet(input());
    const ids = TERMINAL_ACTIONS.map(a => a.id);
    expect(ids).toHaveLength(49);
    expect(ids.filter(id => !actionsInSheet(sheet).has(id))).toEqual([]);
    const reached = actionsInMenus(input());
    expect(ids.filter(id => !reached.has(id) && !(id in ELSEWHERE))).toEqual([]);
    // What a menu reaches is not named as reached elsewhere.
    expect(Object.keys(ELSEWHERE).filter(id => reached.has(id))).toEqual([]);
    expect(sheet.groups.map(g => g.id)).toEqual([
      'prefix',
      'panes',
      'tabs',
      'layouts',
      'sessions',
      'clipboard',
      'font',
      'help',
    ]);
  });

  it('help_sheet_keys: the direct key first, then «prefix, then …» as typed; several said once', () => {
    const sheet = helpSheet(input());
    expect(rowOf(sheet, 'terminal:split-right').keys).toEqual(['⌘D', 'prefix, then %']);
    expect(rowOf(sheet, 'terminal:end-pane').keys).toEqual(['prefix, then X']);
    expect(rowOf(sheet, 'terminal:layout-next').keys).toEqual(['prefix, then Space']);
    expect(rowOf(sheet, 'terminal:help').keys).toEqual(['⌘/', 'prefix, then ?']);
    // A Mac has no direct key for focus left and right: the two it has, then the four after the prefix.
    expect(rowOf(sheet, 'terminal:focus-left').keys).toEqual(['⌥⌘↑/↓', 'prefix, then ←/→/↑/↓']);
    expect(rowOf(sheet, 'terminal:tab-1').keys).toEqual(['⌥⌘1…9', 'prefix, then 1…9']);
    expect(rowOf(sheet, 'terminal:layout-tiled').keys).toEqual(['prefix, then ⌥5']);
    const other = helpSheet(input({ keys: keysOf(DEFAULT_SHORTCUTS, false), mac: false }));
    expect(rowOf(other, 'terminal:tab-1').keys).toEqual(['Ctrl+Shift+1…9', 'prefix, then 1…9']);
    expect(rowOf(other, 'terminal:help').keys).toEqual(['Ctrl+/', 'prefix, then ?']);
    expect(rowOf(other, 'terminal:new-tab').keys).toEqual(['prefix, then c']);
    // The paste keys are the browser's paste event's, the page's own words.
    expect(rowOf(other, 'paste').keys).toEqual(['Ctrl+Shift+V']);
    // The links' gesture of each system (steps 21 and 22), as Settings → Terminal → Links says it.
    expect(rowOf(sheet, 'note:links').words).toBe(
      '⌘-click opens a web address or a file path; an image opens in a Projects tab; ⌘⌥⇧-click shows a path in Projects. Every action is in the menu on a link.',
    );
    expect(rowOf(other, 'note:links').words.startsWith('Ctrl-click opens')).toBe(true);
  });

  it('help_sheet_override: a key the person changed in Settings → Shortcuts is the key the sheet shows', () => {
    const own = keysOf(
      withAfter(
        {
          ...DEFAULT_SHORTCUTS,
          keys: { 'terminal:split-right': { key: 'e', code: 'KeyE', mod: true, shift: false, alt: true } },
        },
        'terminal:split-right',
        { key: 'v', code: 'KeyV', mod: false, shift: false },
      ),
      true,
    );
    const sheet = helpSheet(input({ keys: own }));
    expect(rowOf(sheet, 'terminal:split-right').keys).toEqual(['⌥⌘E', 'prefix, then v']);
    expect(menuKey('terminal:split-right', own, true)).toBe('⌥⌘E');
    // Cleared: no key, the line stays.
    const cleared = keysOf({ ...DEFAULT_SHORTCUTS, keys: { 'terminal:help': null } }, true);
    expect(rowOf(helpSheet(input({ keys: cleared })), 'terminal:help').keys).toEqual(['prefix, then ?']);
  });

  it('help_copy_one_line: no key by default — a sentence after Copy says where it is; given a key, its row', () => {
    const clipboard = (sheet: ReturnType<typeof helpSheet>) =>
      sheet.groups.find(g => g.id === 'clipboard')!.rows.map(r => r.id);
    const sheet = helpSheet(input());
    expect(clipboard(sheet).slice(0, 3)).toEqual(['terminal:copy', 'terminal:copy-one-line', 'paste']);
    expect(rowOf(sheet, 'terminal:copy-one-line')).toMatchObject({
      words: 'Copy as one line, in a pane’s menu, joins a command printed over several lines.',
      keys: [],
      pro: null,
      out: false,
    });
    const own = keysOf(
      { ...DEFAULT_SHORTCUTS, keys: { 'terminal:copy-one-line': { key: 'l', code: 'KeyL', mod: true, shift: true } } },
      true,
    );
    expect(rowOf(helpSheet(input({ keys: own })), 'terminal:copy-one-line')).toMatchObject({
      words: 'Copy as one line',
      keys: ['⇧⌘L'],
    });
    // In every edition.
    expect(rowOf(helpSheet(input({ edition: FREE })), 'terminal:copy-one-line').out).toBe(false);
  });

  it('help_pro_marks: the free edition — the marks, dimmed, the quiet line; Pro — the marks, not dimmed, no line', () => {
    const free = helpSheet(input({ edition: FREE }));
    const marked = (sheet: typeof free) =>
      sheet.groups
        .flatMap(g => g.rows)
        .filter(r => r.pro !== null)
        .map(r => [r.id, r.pro, r.out] as const);
    expect(marked(free)).toEqual([
      ['terminal:layout-even-horizontal', 'terminalLayoutPresets', true],
      ['terminal:layout-even-vertical', 'terminalLayoutPresets', true],
      ['terminal:layout-main-horizontal', 'terminalLayoutPresets', true],
      ['terminal:layout-main-vertical', 'terminalLayoutPresets', true],
      ['terminal:layout-tiled', 'terminalLayoutPresets', true],
      ['terminal:layout-next', 'terminalLayoutPresets', true],
      ['note:keep', 'terminalKeepOnClose', true],
      ['terminal:reopen-closed', 'terminalKeepOnClose', true],
      ['terminal:detach-pane', 'terminalKeepOnClose', true],
      ['note:restore', 'terminalRestoreAfterClose', true],
      ['note:attention', 'terminalAttention', true],
      ['terminal:mute', 'terminalAttention', true],
    ]);
    expect(free.someOut).toBe(true);
    // Free ends a closed pane's session whatever is stored.
    expect(rowOf(free, 'note:closing').words).toBe('Closing a pane or a tab ends its session.');
    const pro = helpSheet(input());
    expect(marked(pro).map(([id, condition, out]) => [id, condition, out])).toEqual([
      ['terminal:layout-even-horizontal', 'terminalLayoutPresets', false],
      ['terminal:layout-even-vertical', 'terminalLayoutPresets', false],
      ['terminal:layout-main-horizontal', 'terminalLayoutPresets', false],
      ['terminal:layout-main-vertical', 'terminalLayoutPresets', false],
      ['terminal:layout-tiled', 'terminalLayoutPresets', false],
      ['terminal:layout-next', 'terminalLayoutPresets', false],
      ['note:closing', 'terminalKeepOnClose', false],
      ['terminal:reopen-closed', 'terminalKeepOnClose', false],
      ['terminal:detach-pane', 'terminalKeepOnClose', false],
      ['note:restore', 'terminalRestoreAfterClose', false],
      ['note:attention', 'terminalAttention', false],
      ['terminal:mute', 'terminalAttention', false],
    ]);
    expect(pro.someOut).toBe(false);
    expect(rowOf(pro, 'note:closing').words).toBe(
      'Closing a pane or a tab keeps its session running in the companion.',
    );
    // Pro with «End the session»: what closing does, and keeping as the choice it has.
    const ends = helpSheet(input({ whenClosed: 'end' }));
    expect(rowOf(ends, 'note:closing')).toMatchObject({ pro: null, out: false });
    expect(rowOf(ends, 'note:keep')).toMatchObject({ pro: 'terminalKeepOnClose', out: false });
  });

  it('the layouts carry their schemas; `exit` is a command', () => {
    const sheet = helpSheet(input());
    expect(sheet.groups.find(g => g.id === 'layouts')!.rows.map(r => r.schema)).toEqual([
      'even-horizontal',
      'even-vertical',
      'main-horizontal',
      'main-vertical',
      'tiled',
      'next',
    ]);
    expect(rowOf(sheet, 'note:exit')).toMatchObject({
      command: 'exit',
      words: 'Typing {command} in the shell closes its pane.',
    });
  });
});

describe('the menus', () => {
  it('help_actions_menu: the spec’s items in order, each with its key; Pro items dimmed in the free edition', () => {
    const items = actionsMenu({ keys: keysOf(DEFAULT_SHORTCUTS, true), edition: FREE, mac: true });
    expect(items.map(i => i.id)).toEqual([
      'terminal:new-tab',
      'terminal:split-right',
      'terminal:split-down',
      'terminal:close-pane',
      'terminal:end-pane',
      'terminal:close-tab',
      'terminal:zoom',
      'layouts',
      'terminal:reopen-closed',
      'terminal:detach-pane',
      'terminal:mute',
      'terminal:sessions',
      'terminal:rename-tab',
      'terminal:clear',
      'terminal:font-bigger',
      'terminal:font-smaller',
      'terminal:font-reset',
      'terminal:help',
      'link:settings',
      'link:shortcuts',
    ]);
    const by = (id: string) => items.find(i => i.id === id)!;
    expect(by('terminal:split-right')).toMatchObject({ words: 'Split right', key: '⌘D', out: false });
    // No direct key on a Mac: the prefix and the key after it.
    expect(by('terminal:sessions')).toMatchObject({ words: 'Sessions', key: '⌃⇧Space s' });
    expect(by('layouts')).toMatchObject({ more: true, pro: 'terminalLayoutPresets', out: true, line: true });
    expect(by('terminal:reopen-closed')).toMatchObject({ pro: 'terminalKeepOnClose', out: true });
    // Step 25: muting the focused pane, in the module's menu's words.
    expect(by('terminal:mute')).toMatchObject({
      words: 'Mute notifications',
      key: '⌃⇧Space m',
      pro: 'terminalAttention',
      out: true,
    });
    const pro = actionsMenu({ keys: keysOf(DEFAULT_SHORTCUTS, true), edition: PRO, mac: true });
    expect(pro.filter(i => i.out)).toEqual([]);
    expect(pro.filter(i => i.pro).map(i => i.id)).toEqual([
      'layouts',
      'terminal:reopen-closed',
      'terminal:detach-pane',
      'terminal:mute',
    ]);
    // The focused pane muted: the item unmutes it.
    const muted = actionsMenu({ keys: keysOf(DEFAULT_SHORTCUTS, true), edition: PRO, mac: true, muted: true });
    expect(muted.find(i => i.id === 'terminal:mute')!.words).toBe('Unmute notifications');
  });

  it('the layouts’ submenu: five with their schemas, then «Next layout» after a line', () => {
    const items = layoutItems({ keys: keysOf(DEFAULT_SHORTCUTS, false), edition: FREE, mac: false });
    expect(items.map(i => [i.words, i.schema, i.out, !!i.line])).toEqual([
      ['Even columns', 'even-horizontal', true, false],
      ['Even rows', 'even-vertical', true, false],
      ['Main pane on top', 'main-horizontal', true, false],
      ['Main pane on the left', 'main-vertical', true, false],
      ['Grid', 'tiled', true, false],
      ['Next layout', 'next', true, true],
    ]);
    expect(items[0]!.key).toBe('Ctrl+Shift+Space Alt+1');
  });

  it('a pane’s menu: split right and down, the layouts, close, a line, the help', () => {
    const items = paneMenu({ keys: keysOf(DEFAULT_SHORTCUTS, true), edition: FREE, mac: true });
    expect(items.map(i => [i.id, i.key, !!i.line, !!i.more, i.out])).toEqual([
      ['terminal:split-right', '⌘D', false, false, false],
      ['terminal:split-down', '⇧⌘D', false, false, false],
      ['layouts', '', false, true, true],
      ['terminal:close-pane', '⌥⌘W', false, false, false],
      ['terminal:help', '⌘/', true, false, false],
    ]);
  });
});

describe('the keys’ words', () => {
  const k = (key: string, code: string, mods: object = {}): KeyChord => ({
    key,
    code,
    mod: false,
    shift: false,
    ...mods,
  });
  it('a key after the prefix as it is typed', () => {
    expect(afterKeyLabel(k('%', 'Digit5', { shift: true }), true)).toBe('%');
    expect(afterKeyLabel(k('x', 'KeyX', { shift: true }), true)).toBe('X');
    expect(afterKeyLabel(k(' ', 'Space'), false)).toBe('Space');
    expect(afterKeyLabel(k('arrowleft', 'ArrowLeft'), false)).toBe('←');
    expect(afterKeyLabel(k('1', 'Digit1', { alt: true }), true)).toBe('⌥1');
  });

  it('several keys said once only when they share the modifiers', () => {
    const label = (c: KeyChord) => keyLabel(c, true);
    expect(joinedKeys([k('1', 'Digit1', { mod: true }), k('2', 'Digit2', { mod: true })], label)).toBe('⌘1/2');
    expect(joinedKeys([k('1', 'Digit1', { mod: true }), k('2', 'Digit2', { alt: true })], label)).toBe('⌘1 ⌥2');
    expect(joinedKeys([undefined, undefined], label)).toBeNull();
    expect(rowKeys(['terminal:copy'], keysOf(DEFAULT_SHORTCUTS, true), true)).toEqual(['⌘C']);
  });
});
