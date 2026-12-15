/**
 * The terminal's actions in the shortcuts' registry: stored version 3 with the keys after the prefix, the rules of a
 * terminal action's direct key (the program's keys, Chrome's, what it may take in the terminal, ⌃ on a Mac), the
 * rules of a key after the prefix, the defaults that meet (only the pairs allowed to), and the table as the
 * registry lists it.
 */
import { PLACE_DEFAULTS, defaultFor, shortcutActions, suggestedKeys } from './actions';
import {
  DEFAULT_SHORTCUTS,
  SHARED_CHORDS,
  TERMINAL_MAY_TAKE,
  actionFor,
  afterCollisions,
  browserNeeds,
  defaultCollisions,
  normalizeShortcuts,
  refusalOf,
  refusalOfAfter,
  resolveBindings,
  sharedDefaults,
  withAfter,
} from './bindings';
import { DESTINATIONS } from '@src/shared/destinations';
import { keyLabel } from '@src/shared/keyLabels';
import { FIND_SHORTCUT, sameChord } from '@src/shared/keys';
import { TERMINAL_ACTIONS } from '@src/terminal/keys/actions';
import { TOOLS } from '@src/tools/registry';
import { describe, expect, it } from 'vitest';
import type { KeyChord } from '@src/shared/keys';

const ACTIONS = shortcutActions(DESTINATIONS, suggestedKeys(TOOLS));
const TERMINAL = ACTIONS.filter(a => a.scope === 'terminal');
const k = (code: string, mods: Partial<KeyChord> = {}): KeyChord => ({
  key: code.replace(/^(?:Key|Digit)/, '').toLowerCase(),
  code,
  mod: false,
  shift: false,
  ...mods,
});
const rules = (mac: boolean) => ({ actions: ACTIONS, bindings: new Map<string, KeyChord>(), mac });

describe('migrate_2_to_3', () => {
  it('version 2 with two keys of the person’s own and one cleared: version 3, the same keys, nothing after the prefix', () => {
    const keys = {
      'open:tools/json': { key: 'u', code: 'KeyU', mod: true, shift: true },
      start: { key: 'j', code: 'KeyJ', mod: true, shift: false, alt: true },
      find: null,
    };
    expect(normalizeShortcuts({ version: 2, keys })).toEqual({ version: 3, keys, after: {} });
  });

  it('version 3 keeps its keys after the prefix: own, cleared; anything else is dropped', () => {
    const stored = {
      version: 3,
      keys: {},
      after: {
        'terminal:new-tab': { key: 't', code: 'KeyT', mod: false, shift: false },
        'terminal:zoom': null,
        bad: 1,
      },
    };
    expect(normalizeShortcuts(stored).after).toEqual({
      'terminal:new-tab': { key: 't', code: 'KeyT', mod: false, shift: false },
      'terminal:zoom': null,
    });
  });

  it('a chord with ⌃ on a Mac is stored with it (the prefix, ⌃⌘ and an arrow)', () => {
    const prefix = { key: ' ', code: 'Space', mod: false, shift: true, other: true };
    expect(normalizeShortcuts({ version: 3, keys: { 'terminal:prefix': prefix }, after: {} }).keys).toEqual({
      'terminal:prefix': prefix,
    });
  });
});

describe('terminal_refusals', () => {
  it('for terminal:new-tab: Ctrl+W elsewhere is the program’s; ⌘T Chrome’s; ⌘D on a Mac allowed — for start the browser’s', () => {
    expect(refusalOf(k('KeyW', { mod: true }), 'terminal:new-tab', rules(false))).toEqual({ kind: 'program' });
    expect(refusalOf(k('KeyT', { mod: true }), 'terminal:new-tab', rules(true))).toEqual({ kind: 'chrome' });
    expect(refusalOf(k('KeyD', { mod: true }), 'terminal:new-tab', rules(true))).toBeNull();
    expect(refusalOf(k('KeyD', { mod: true }), 'start', rules(true))).toEqual({ kind: 'browser' });
  });

  it('Alt with a letter and ⌃ with a letter on a Mac are the program’s; with Shift they are not', () => {
    expect(refusalOf(k('KeyB', { alt: true }), 'terminal:zoom', rules(false))).toEqual({ kind: 'program' });
    expect(refusalOf(k('KeyB', { alt: true }), 'terminal:zoom', rules(true))).toEqual({ kind: 'program' });
    expect(refusalOf(k('KeyB', { other: true }), 'terminal:prefix', rules(true))).toEqual({ kind: 'program' });
    expect(refusalOf(k('KeyK', { mod: true, shift: true }), 'terminal:zoom', rules(false))).toBeNull();
  });

  it('what the terminal may take is lifted for it alone: another action is still refused what the browser needs', () => {
    for (const mac of [true, false]) {
      for (const chord of TERMINAL_MAY_TAKE[mac ? 'mac' : 'other']) {
        expect(refusalOf(chord, 'terminal:zoom', rules(mac))).toBeNull();
        if (browserNeeds(mac).some(c => sameChord(c, chord)))
          expect(refusalOf(chord, 'open:tools/json', rules(mac))).toEqual({ kind: 'browser' });
      }
    }
    // ⌘L (the address bar) is not in the list: the terminal may not take it either.
    expect(refusalOf(k('KeyL', { mod: true }), 'terminal:zoom', rules(true))).toEqual({ kind: 'browser' });
  });

  it('no terminal action is given a key Chrome keeps, whatever the person records', () => {
    expect(refusalOf(k('KeyW', { mod: true }), 'terminal:close-pane', rules(true))).toEqual({ kind: 'chrome' });
    expect(refusalOf(k('Tab', { mod: true }), 'terminal:next-tab', rules(false))).toEqual({ kind: 'chrome' });
  });
});

describe('mac_control_rules', () => {
  it('⌃⌘← for resize-left and ⌃⇧Space for the prefix are allowed; ⌃⇧Space for zoom is not', () => {
    const resize = k('ArrowLeft', { key: 'arrowleft', mod: true, other: true });
    const prefix = k('Space', { key: ' ', shift: true, other: true });
    expect(refusalOf(resize, 'terminal:resize-left', rules(true))).toBeNull();
    expect(refusalOf(prefix, 'terminal:prefix', rules(true))).toBeNull();
    expect(refusalOf(prefix, 'terminal:zoom', rules(true))).toEqual({ kind: 'other-modifier' });
  });

  it('the Windows key stays refused to the terminal, as to everything', () => {
    expect(refusalOf(k('Space', { key: ' ', shift: true, other: true }), 'terminal:prefix', rules(false))).toEqual({
      kind: 'other-modifier',
    });
  });
});

describe('after_key_rules', () => {
  const after = resolveBindings(ACTIONS, DEFAULT_SHORTCUTS, true).after;
  const context = { actions: ACTIONS, after };

  it('Escape is reserved; c for another action while new-tab has it is a conflict; c while ⌘C is copy’s is not', () => {
    expect(refusalOfAfter(k('Escape', { key: 'escape' }), 'terminal:zoom', context)).toEqual({ kind: 'reserved' });
    expect(refusalOfAfter(k('KeyC'), 'terminal:zoom', context)).toEqual({ kind: 'conflict', with: 'New terminal tab' });
    // With new-tab's c given up, c after the prefix is free for copy: its direct ⌘C is another space.
    const free = new Map([...after].filter(([id]) => id !== 'terminal:new-tab'));
    expect(refusalOfAfter(k('KeyC'), 'terminal:copy', { ...context, after: free })).toBeNull();
  });

  it('a key without a modifier may be one; X is not x; its own key is no conflict', () => {
    expect(refusalOfAfter(k('KeyQ'), 'terminal:zoom', context)).toBeNull();
    expect(refusalOfAfter(k('KeyX', { shift: true }), 'terminal:close-pane', context)).toEqual({
      kind: 'conflict',
      with: 'End session and close pane',
    });
    expect(refusalOfAfter(k('KeyX'), 'terminal:close-pane', context)).toBeNull();
    expect(refusalOfAfter(k('ShiftLeft', { key: 'shift', shift: true }), 'terminal:zoom', context)).toEqual({
      kind: 'reserved',
    });
  });

  it('a key after the prefix of the person’s own holds over a default; cleared stays cleared; reset brings it back', () => {
    const mine = withAfter(withAfter(DEFAULT_SHORTCUTS, 'terminal:zoom', k('KeyC')), 'terminal:mute', null);
    const resolved = resolveBindings(ACTIONS, mine, false);
    expect(resolved.after.get('terminal:zoom')?.code).toBe('KeyC');
    expect(resolved.afterOrigin.get('terminal:zoom')).toBe('own');
    expect(resolved.after.has('terminal:new-tab')).toBe(false);
    expect(resolved.afterBlocked.get('terminal:new-tab')?.by).toBe('terminal:zoom');
    expect(resolved.after.has('terminal:mute')).toBe(false);
    expect(
      resolveBindings(ACTIONS, withAfter(mine, 'terminal:mute', undefined), false).after.get('terminal:mute')?.key,
    ).toBe('m');
  });
});

describe('defaults_have_no_collisions', () => {
  it.each([
    ['macOS', true, [['find', 'terminal:clear']]],
    // Windows / Linux: a terminal tab's number and a panel of the Projects section (each acts in its own place).
    [
      'Windows / Linux',
      false,
      [
        ['terminal:tab-1', 'projects:files'],
        ['terminal:tab-2', 'projects:commit'],
        ['terminal:tab-9', 'projects:history'],
      ],
    ],
  ] as const)(
    '%s: no collision but the allowed pairs; the keys after the prefix meet nowhere',
    (_name, mac, shared) => {
      expect(defaultCollisions(ACTIONS, mac)).toEqual([]);
      expect(sharedDefaults(ACTIONS, mac)).toEqual(shared);
      expect(afterCollisions(ACTIONS)).toEqual([]);
      const resolved = resolveBindings(ACTIONS, DEFAULT_SHORTCUTS, mac);
      expect([...resolved.blocked]).toEqual([]);
      expect([...resolved.afterBlocked]).toEqual([]);
      for (const action of TERMINAL) {
        const chord = defaultFor(action, mac);
        if (chord) expect(resolved.bindings.get(action.id)).toEqual(chord);
      }
    },
  );

  it('every shared pair names actions of the registry, one of them the terminal’s', () => {
    for (const pair of SHARED_CHORDS) {
      expect(pair.every(id => ACTIONS.some(a => a.id === id))).toBe(true);
      expect(pair.filter(id => id.startsWith('terminal:'))).toHaveLength(1);
    }
  });

  it('⌘K: the palette outside the workspace, clear inside — the shell runs whichever is offered', () => {
    const { bindings } = resolveBindings(ACTIONS, DEFAULT_SHORTCUTS, true);
    expect(actionFor(FIND_SHORTCUT, bindings, ACTIONS, false)?.id).toBe('find');
    expect(actionFor(FIND_SHORTCUT, bindings, ACTIONS, false, a => a.id !== 'find')?.id).toBe('terminal:clear');
    const panel = defaultFor(
      ACTIONS.find(a => a.id === 'terminal:tab-1')!,
      false,
    )!;
    const other = resolveBindings(ACTIONS, DEFAULT_SHORTCUTS, false).bindings;
    expect(actionFor(panel, other, ACTIONS, false, a => a.id === 'terminal:tab-1')?.id).toBe('terminal:tab-1');
    expect(actionFor(panel, other, ACTIONS, false, a => a.id === 'projects:files')?.id).toBe('projects:files');
  });
});

describe('the terminal’s table in the registry', () => {
  it('48 actions under «Terminal», the prefix first, commands of the Terminal section, before the other sections', () => {
    expect(TERMINAL.map(a => a.id)).toEqual(TERMINAL_ACTIONS.map(a => a.id));
    // The overview's table: the prefix, 9 tabs and 36 more, 6 of them the layouts; then the help (its task). Copying
    // as one line (its task) follows copy.
    expect(TERMINAL).toHaveLength(48);
    expect(TERMINAL.map(a => a.id).indexOf('terminal:copy-one-line')).toBe(
      TERMINAL.map(a => a.id).indexOf('terminal:copy') + 1,
    );
    expect(TERMINAL.at(-1)!.id).toBe('terminal:help');
    expect(TERMINAL.filter(a => /^terminal:tab-\d$/.test(a.id))).toHaveLength(9);
    expect(TERMINAL.filter(a => a.id.startsWith('terminal:layout-'))).toHaveLength(6);
    expect(TERMINAL[0]!.id).toBe('terminal:prefix');
    expect(new Set(TERMINAL.map(a => a.group))).toEqual(new Set(['Terminal']));
    for (const a of TERMINAL) expect(a.command).toBe(true);
    const groups = [...new Set(ACTIONS.map(a => a.group))];
    expect(groups.indexOf('Terminal')).toBeLessThan(groups.indexOf('Scratch files'));
    expect(TERMINAL.find(a => a.id === 'terminal:tab-7')!.title).toBe('Terminal tab 7');
  });

  it('the keys, as the overview’s table has them', () => {
    const shown = (mac: boolean) =>
      Object.fromEntries(
        TERMINAL.map(a => {
          const chord = defaultFor(a, mac);
          return [a.id.slice('terminal:'.length), chord ? keyLabel(chord, mac) : null];
        }),
      );
    expect(shown(true)).toMatchObject({
      prefix: '⌃⇧Space',
      'new-tab': '⌥⌘T',
      'close-pane': '⌥⌘W',
      'end-pane': null,
      'close-tab': '⌥⇧⌘W',
      'next-tab': '⌥⇧⌘]',
      'previous-tab': '⌥⇧⌘[',
      'tab-1': '⌥⌘1',
      'tab-9': '⌥⌘9',
      'split-right': '⌘D',
      'split-down': '⇧⌘D',
      'focus-left': null,
      'focus-up': '⌥⌘↑',
      'next-pane': '⌘]',
      'previous-pane': '⌘[',
      'resize-left': '⌃⌘←',
      'resize-down': '⌃⌘↓',
      zoom: '⇧⌘Enter',
      'layout-next': null,
      'layout-tiled': null,
      'rename-tab': '⇧⌘I',
      clear: '⌘K',
      copy: '⌘C',
      'copy-one-line': null,
      'font-bigger': '⌘=',
      'font-smaller': '⌘-',
      'font-reset': '⌘0',
      palette: '⇧⌘P',
      help: '⌘/',
    });
    expect(shown(false)).toMatchObject({
      prefix: 'Ctrl+Shift+Space',
      'new-tab': null,
      'next-tab': 'Ctrl+Shift+→',
      'previous-tab': 'Ctrl+Shift+←',
      'tab-1': 'Ctrl+Shift+1',
      'split-right': 'Alt+Shift+=',
      'split-down': 'Alt+Shift+-',
      'focus-left': 'Alt+←',
      'focus-down': 'Alt+↓',
      'next-pane': null,
      'resize-right': 'Alt+Shift+→',
      zoom: 'Ctrl+Shift+Z',
      clear: null,
      copy: 'Ctrl+Shift+C',
      'copy-one-line': null,
      'font-reset': 'Ctrl+0',
      palette: 'Ctrl+Shift+P',
      help: 'Ctrl+/',
    });
    const after = Object.fromEntries(
      TERMINAL.map(a => [a.id.slice('terminal:'.length), a.afterPrefixDefault?.key ?? null]),
    );
    expect(after).toMatchObject({
      prefix: null,
      'new-tab': 'c',
      'close-pane': 'x',
      'reopen-closed': 'u',
      sessions: 's',
      'close-tab': '&',
      'next-tab': 'n',
      'previous-tab': 'p',
      'tab-3': '3',
      'split-right': '%',
      'split-down': '"',
      'focus-left': 'arrowleft',
      'next-pane': 'o',
      'previous-pane': null,
      zoom: 'z',
      'layout-next': ' ',
      'layout-even-horizontal': '1',
      'layout-tiled': '5',
      'rename-tab': ',',
      mute: 'm',
      'detach-pane': 'd',
      clear: 'k',
      copy: null,
      palette: null,
      help: '?',
    });
    expect(TERMINAL.find(a => a.id === 'terminal:end-pane')!.afterPrefixDefault).toMatchObject({
      key: 'x',
      shift: true,
    });
    expect(TERMINAL.find(a => a.id === 'terminal:layout-tiled')!.afterPrefixDefault).toMatchObject({ alt: true });
  });

  it('the place «Terminal» has its key, waiting for the place (⌥⇧⌘T, Ctrl+Shift+`)', () => {
    const place = { defaultKey: PLACE_DEFAULTS.terminal! };
    expect(keyLabel(defaultFor(place, true)!, true)).toBe('⌥⇧⌘T');
    expect(keyLabel(defaultFor(place, false)!, false)).toBe('Ctrl+Shift+`');
    for (const mac of [true, false]) expect(refusalOf(defaultFor(place, mac)!, 'open:terminal', rules(mac))).toBeNull();
  });
});
