/**
 * What one keydown on the terminal's page does (`routeKey`): an open menu first, then the prefix and its key, a
 * terminal action's direct key, a key of the page around except the program's, the browser's keys, the encoder — with
 * the registry's keys in force, as the page resolves them.
 */
import { afterAction, sameAfter } from './after';
import { isProgramKey, routeKey } from './router';
import { chordOf, FIND_SHORTCUT, sameChord } from '../../shared/keys';
import { shortcutActions } from '../../shortcuts/actions';
import { DEFAULT_SHORTCUTS, resolveBindings, withKey } from '../../shortcuts/bindings';
import { typeLetter } from '@src/test/typeLetter';
import { followLayout } from '@workspace/ui/keys';
import { describe, expect, it } from 'vitest';
import type { ShortcutSettings } from '../../shortcuts/bindings';
import type { KeyLike } from './encode';
import type { RouteContext } from './router';

const ACTIONS = shortcutActions([]);
const terminal = (map: ReadonlyMap<string, unknown>) =>
  new Map([...map].filter(([id]) => id.startsWith('terminal:'))) as RouteContext['direct'];

/** The context the page builds from the registry: the terminal's keys in force and the page's keys (FrameKeys). */
const contextOf = (mac: boolean, state: Partial<RouteContext> = {}, settings: ShortcutSettings = DEFAULT_SHORTCUTS) => {
  const resolved = resolveBindings(ACTIONS, settings, mac);
  return {
    mac,
    prefixPending: false,
    menuOpen: false,
    direct: terminal(resolved.bindings),
    after: terminal(resolved.after),
    pageKeys: [...resolved.bindings].filter(([id]) => !id.startsWith('terminal:')).map(([, chord]) => chord),
    encode: { appCursor: false, kittyFlags: 0, optionAsMeta: 'left', mac, lastAltLocation: 0 },
    ...state,
  } satisfies RouteContext;
};

type Mods = Partial<Omit<KeyLike, 'key' | 'code'>>;
const key = (k: string, code: string, mods: Mods = {}): KeyLike => ({
  key: k,
  code,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  isComposing: false,
  ...mods,
});

describe('route_order', () => {
  const pending = { prefixPending: true };
  const cases: Array<[string, KeyLike, RouteContext, ReturnType<typeof routeKey>]> = [
    ['menu open + ↓', key('ArrowDown', 'ArrowDown'), contextOf(true, { menuOpen: true }), { kind: 'menu', delta: 1 }],
    ['prefix + c', key('c', 'KeyC'), contextOf(true, pending), { kind: 'action', id: 'terminal:new-tab' }],
    [
      'prefix + «с» on a Russian layout',
      key('с', 'KeyC'),
      contextOf(false, pending),
      { kind: 'action', id: 'terminal:new-tab' },
    ],
    ['prefix + Escape', key('Escape', 'Escape'), contextOf(true, pending), { kind: 'cancel' }],
    ['prefix + q (no action)', key('q', 'KeyQ'), contextOf(true, pending), { kind: 'cancel' }],
    [
      'prefix twice',
      key(' ', 'Space', { ctrlKey: true, shiftKey: true }),
      contextOf(true, pending),
      { kind: 'program', bytes: '\x00' },
    ],
    [
      '⌥⌘T on a Mac',
      key('†', 'KeyT', { metaKey: true, altKey: true }),
      contextOf(true),
      { kind: 'action', id: 'terminal:new-tab' },
    ],
    ['⌘K in a pane', key('k', 'KeyK', { metaKey: true }), contextOf(true), { kind: 'action', id: 'terminal:clear' }],
    [
      '⌘K with terminal:clear cleared',
      key('k', 'KeyK', { metaKey: true }),
      contextOf(true, {}, withKey(DEFAULT_SHORTCUTS, 'terminal:clear', null)),
      { kind: 'page', chord: FIND_SHORTCUT },
    ],
    [
      'Ctrl+K on Windows: the program’s',
      key('k', 'KeyK', { ctrlKey: true }),
      contextOf(false),
      { kind: 'program', bytes: '\x0b' },
    ],
    ['⌘V', key('v', 'KeyV', { metaKey: true }), contextOf(true), { kind: 'browser' }],
    ['Ctrl+W', key('w', 'KeyW', { ctrlKey: true }), contextOf(false), { kind: 'program', bytes: '\x17' }],
  ];

  it('has the 12 cases', () => expect(cases).toHaveLength(12));

  it.each(cases)('%s', (_name, event, context, route) => {
    expect(routeKey(event, context)).toEqual(route);
  });
});

describe('the rest of the order', () => {
  it('a modifier alone is nobody’s, and does not cancel the prefix', () => {
    expect(routeKey(key('Shift', 'ShiftLeft', { shiftKey: true }), contextOf(true, { prefixPending: true }))).toEqual({
      kind: 'browser',
    });
  });

  it('an open menu: ↑, Enter, any other key closes it and goes nowhere else', () => {
    const menu = contextOf(false, { menuOpen: true });
    expect(routeKey(key('ArrowUp', 'ArrowUp'), menu)).toEqual({ kind: 'menu', delta: -1 });
    expect(routeKey(key('Enter', 'Enter'), menu)).toEqual({ kind: 'menu', choose: true });
    expect(routeKey(key('Escape', 'Escape'), menu)).toEqual({ kind: 'menu', close: true });
    expect(routeKey(key('c', 'KeyC', { ctrlKey: true }), menu)).toEqual({ kind: 'menu', close: true });
  });

  it('the prefix waits: its direct key on both systems', () => {
    expect(routeKey(key(' ', 'Space', { ctrlKey: true, shiftKey: true }), contextOf(true))).toEqual({ kind: 'prefix' });
    expect(routeKey(key(' ', 'Space', { ctrlKey: true, shiftKey: true }), contextOf(false))).toEqual({
      kind: 'prefix',
    });
  });

  it('after the prefix: X is not x, & and % by their characters, Shift+arrows, Space, Alt+5 (also on a Mac, «∞»)', () => {
    const pending = contextOf(true, { prefixPending: true });
    const route = (event: KeyLike) => routeKey(event, pending);
    expect(route(key('x', 'KeyX'))).toEqual({ kind: 'action', id: 'terminal:close-pane' });
    expect(route(key('X', 'KeyX', { shiftKey: true }))).toEqual({ kind: 'action', id: 'terminal:end-pane' });
    expect(route(key('&', 'Digit7', { shiftKey: true }))).toEqual({ kind: 'action', id: 'terminal:close-tab' });
    // A French layout: & is on the 1 key without Shift.
    expect(route(key('&', 'Digit1'))).toEqual({ kind: 'action', id: 'terminal:close-tab' });
    expect(route(key('%', 'Digit5', { shiftKey: true }))).toEqual({ kind: 'action', id: 'terminal:split-right' });
    expect(route(key('ArrowLeft', 'ArrowLeft'))).toEqual({ kind: 'action', id: 'terminal:focus-left' });
    expect(route(key('ArrowLeft', 'ArrowLeft', { shiftKey: true }))).toEqual({
      kind: 'action',
      id: 'terminal:resize-left',
    });
    expect(route(key(' ', 'Space'))).toEqual({ kind: 'action', id: 'terminal:layout-next' });
    expect(route(key('∞', 'Digit5', { altKey: true }))).toEqual({ kind: 'action', id: 'terminal:layout-tiled' });
    expect(route(key('5', 'Digit5'))).toEqual({ kind: 'action', id: 'terminal:tab-5' });
  });

  it('a key of the page around goes up; the program’s keys never do', () => {
    // ⇧⌘K is the start page's place on a Mac.
    expect(routeKey(key('K', 'KeyK', { metaKey: true, shiftKey: true }), contextOf(true))).toMatchObject({
      kind: 'page',
    });
    expect(isProgramKey(key('k', 'KeyK', { ctrlKey: true }))).toBe(true);
    expect(isProgramKey(key('k', 'KeyK', { altKey: true }))).toBe(true);
    expect(isProgramKey(key('K', 'KeyK', { ctrlKey: true, shiftKey: true }))).toBe(false);
    expect(isProgramKey(key('k', 'KeyK', { metaKey: true, ctrlKey: true }))).toBe(false);
  });

  it('Ctrl+\\ is SIGQUIT for the program, though «Toggle sidebar» has it on the page around off a Mac; ⌘\\ goes up', () => {
    const quit = key('\\', 'Backslash', { ctrlKey: true });
    expect(contextOf(false).pageKeys.some(c => c.code === 'Backslash' && c.mod)).toBe(true);
    expect(isProgramKey(quit)).toBe(true);
    expect(routeKey(quit, contextOf(false))).toEqual({ kind: 'program', bytes: '\x1c' });
    expect(routeKey(quit, contextOf(true))).toEqual({ kind: 'program', bytes: '\x1c' });
    expect(routeKey(key('\\', 'Backslash', { metaKey: true }), contextOf(true))).toMatchObject({ kind: 'page' });
    // With another modifier it is no signal: Ctrl+Shift+\ is not the program's by this rule.
    expect(isProgramKey(key('|', 'Backslash', { ctrlKey: true, shiftKey: true }))).toBe(false);
  });

  it('Ctrl+Shift+V and Shift+Insert, ⌘1 on a Mac: the browser’s', () => {
    expect(routeKey(key('V', 'KeyV', { ctrlKey: true, shiftKey: true }), contextOf(false))).toEqual({
      kind: 'browser',
    });
    expect(routeKey(key('Insert', 'Insert', { shiftKey: true }), contextOf(false))).toEqual({ kind: 'browser' });
    expect(routeKey(key('1', 'Digit1', { metaKey: true }), contextOf(true))).toEqual({ kind: 'browser' });
  });

  it('text goes to the program; a dead key to nobody', () => {
    expect(routeKey(key('a', 'KeyA'), contextOf(true))).toEqual({ kind: 'program', bytes: 'a' });
    expect(routeKey(key('Dead', 'Quote'), contextOf(true))).toEqual({ kind: 'browser' });
  });

  it('a person’s own key after the prefix replaces the default; one recorded on a Russian layout matches by key', () => {
    const own = resolveBindings(
      ACTIONS,
      { ...DEFAULT_SHORTCUTS, after: { 'terminal:new-tab': { key: 'т', code: 'KeyN', mod: false, shift: false } } },
      false,
    ).after;
    expect(afterAction(key('т', 'KeyN'), own, false)).toBe('terminal:new-tab');
    // The typed character first: on a US layout N is still «next tab».
    expect(afterAction(key('n', 'KeyN'), own, false)).toBe('terminal:next-tab');
    expect(afterAction(key('c', 'KeyC'), own, false)).toBeUndefined();
    expect(sameAfter({ key: 'x', mod: false, shift: true }, { key: 'x', code: 'KeyX', mod: false, shift: false })).toBe(
      false,
    );
  });
});

describe('on another keyboard layout', () => {
  it('Ctrl and the letter written on the key is the program’s, wherever the key is', () => {
    expect(routeKey(key('z', 'KeyY', { ctrlKey: true }), contextOf(false))).toEqual({ kind: 'program', bytes: '\x1a' });
    expect(routeKey(key('c', 'KeyI', { ctrlKey: true }), contextOf(false))).toEqual({ kind: 'program', bytes: '\x03' });
    // The French M stands where a US layout has a sign.
    expect(isProgramKey(key('m', 'Semicolon', { ctrlKey: true }))).toBe(true);
    expect(isProgramKey(key('с', 'KeyC', { ctrlKey: true }))).toBe(true);
    // The British \\ is a key a US keyboard has not.
    typeLetter('a');
    expect(routeKey(key('\\', 'IntlBackslash', { ctrlKey: true }), contextOf(false))).toEqual({
      kind: 'program',
      bytes: '\x1c',
    });
  });

  it('a direct key is the letter it is shown by: Ctrl+Shift+C, ⌘D, the font’s size', () => {
    const shifted = { ctrlKey: true, shiftKey: true };
    const action = (id: string) => ({ kind: 'action', id });
    expect(routeKey(key('C', 'KeyI', shifted), contextOf(false))).toEqual(action('terminal:copy'));
    expect(routeKey(key('С', 'KeyC', shifted), contextOf(false))).toEqual(action('terminal:copy'));
    expect(routeKey(key('Z', 'KeyY', shifted), contextOf(false))).toEqual(action('terminal:zoom'));
    expect(routeKey(key('d', 'KeyH', { metaKey: true }), contextOf(true))).toEqual(action('terminal:split-right'));
    // The German «-» stands where a US layout has the «/» of the help.
    typeLetter('a');
    expect(routeKey(key('-', 'Slash', { ctrlKey: true }), contextOf(false))).toEqual(action('terminal:font-smaller'));
    // A Russian layout writes «.» on «/», and the help stays there.
    typeLetter('ф');
    expect(routeKey(key('.', 'Slash', { ctrlKey: true }), contextOf(false))).toEqual(action('terminal:help'));
  });

  it('paste and the tab numbers stay the browser’s', () => {
    const browser = { kind: 'browser' };
    expect(routeKey(key('v', 'Period', { metaKey: true }), contextOf(true))).toEqual(browser);
    expect(routeKey(key('V', 'Period', { ctrlKey: true, shiftKey: true }), contextOf(false))).toEqual(browser);
    expect(routeKey(key('М', 'KeyV', { ctrlKey: true, shiftKey: true }), contextOf(false))).toEqual(browser);
    expect(routeKey(key('&', 'Digit1', { metaKey: true }), contextOf(true))).toEqual(browser);
  });

  it('after the prefix a letter is itself, never the action of its place', () => {
    const { after } = contextOf(false);
    expect(afterAction(key('c', 'KeyI'), after, false)).toBe('terminal:new-tab');
    // The Dvorak J stands on the US C: no action has J.
    expect(afterAction(key('j', 'KeyC'), after, false)).toBeUndefined();
    expect(afterAction(key('é', 'Digit2'), after, false)).toBe('terminal:tab-2');
    expect(afterAction(key('Ч', 'KeyX', { shiftKey: true }), after, false)).toBe('terminal:end-pane');
    expect(afterAction(key('№', 'Digit3', { shiftKey: true }), after, false)).toBeUndefined();
  });
});

describe('a sign that has no key of its own on the layout', () => {
  const ctrl = { ctrlKey: true };
  const shifted = { ctrlKey: true, shiftKey: true };
  const action = (id: string) => ({ kind: 'action', id });
  const SIGNS = [...'!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~'];
  const PLACES = 'Backquote Minus Equal BracketLeft BracketRight Backslash Semicolon Quote Comma Period Slash'.split(
    ' ',
  );

  it('is met by the key that makes it with Shift: the French «/», the German «=»', () => {
    typeLetter('a');
    expect(routeKey(key('/', 'Period', shifted), contextOf(false))).toEqual(action('terminal:help'));
    expect(routeKey(key('=', 'Digit0', shifted), contextOf(false))).toEqual(action('terminal:font-bigger'));
    // The German «/» is on the 7, and Ctrl+Shift+7 is the seventh tab; with that key given back it is the help.
    const seventh = key('/', 'Digit7', shifted);
    expect(routeKey(seventh, contextOf(false))).toEqual(action('terminal:tab-7'));
    const free = { ...DEFAULT_SHORTCUTS, keys: { 'terminal:tab-7': null } };
    expect(routeKey(seventh, contextOf(false, {}, free))).toEqual(action('terminal:help'));
    // The «-» is the smaller text wherever it is, and never the help of its place.
    expect(routeKey(key('-', 'Slash', ctrl), contextOf(false))).toEqual(action('terminal:font-smaller'));
    // Without Latin letters Ctrl+Shift+\\ stays the program's: the help has the key of its place.
    typeLetter('ф');
    expect(routeKey(key('/', 'Backslash', shifted), contextOf(false))).toEqual({ kind: 'program', bytes: '\x1c' });
  });

  it('is met on a Mac once it was typed there, for ⌘ hides it', () => {
    const stop = followLayout(window, true);
    typeLetter('a');
    const seventh = key('7', 'Digit7', { metaKey: true, shiftKey: true });
    expect(routeKey(seventh, contextOf(true))).toEqual({ kind: 'browser' });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '/', code: 'Digit7', shiftKey: true }));
    expect(routeKey(seventh, contextOf(true))).toEqual(action('terminal:help'));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '&', code: 'Digit7', shiftKey: true }));
    expect(routeKey(seventh, contextOf(true))).toEqual({ kind: 'browser' });
    stop();
  });

  it('is met by its place when the key there does nothing: not the program’s, not the browser’s', () => {
    typeLetter('a');
    // «Toggle sidebar», ⌘\\: the German «#». Off a Mac Ctrl+\\ is the program's here, and Ctrl+# stays nobody's.
    const hash = key('#', 'Backslash', { metaKey: true });
    expect(routeKey(hash, contextOf(true))).toMatchObject({ kind: 'page', chord: { key: '#', means: '#' } });
    expect(routeKey(key('#', 'Backslash', ctrl), contextOf(false))).toEqual({ kind: 'browser' });
    // The French «!» stands on the US /, the «)» on the -.
    expect(routeKey(key('!', 'Slash', ctrl), contextOf(false))).toEqual(action('terminal:help'));
    expect(routeKey(key(')', 'Minus', ctrl), contextOf(false))).toEqual(action('terminal:font-smaller'));
    // A program that asked for every key (kitty's protocol) gets it.
    const kitty = contextOf(false);
    kitty.encode.kittyFlags = 1;
    expect(routeKey(key('!', 'Slash', ctrl), kitty)).toEqual({ kind: 'program', bytes: '\x1b[33;5u' });
    // Zoom stays zoom on the German «+», where a US layout has the ].
    expect(routeKey(key('+', 'BracketRight', { metaKey: true }), contextOf(true))).toEqual({ kind: 'browser' });
  });

  it('takes nothing: any sign on any sign’s key, on both systems', () => {
    typeLetter('a');
    for (const mac of [true, false]) {
      const context = contextOf(mac);
      const none = contextOf(mac, { direct: new Map(), pageKeys: [] });
      for (const code of PLACES)
        for (const sign of SIGNS) {
          const pressed = key(sign, code, mac ? { metaKey: true } : ctrl);
          const route = routeKey(pressed, context);
          // What it does with no shortcut at all: the program's bytes, or nothing.
          const bare = routeKey(pressed, none);
          const chord = chordOf(pressed, mac);
          const own = [...context.direct.values(), ...context.pageKeys].some(c => sameChord(c, chord));
          if (own || route.kind === 'browser') continue;
          if (bare.kind === 'program') expect([code, sign, route]).toEqual([code, sign, bare]);
          else expect('+-=?[],.:;/`').not.toContain(sign);
        }
    }
  });

  it('AltGr’s \\ with Ctrl is SIGQUIT’s key too, never the sidebar’s', () => {
    typeLetter('a');
    const pressed = key('\\', 'Digit8', { ...ctrl, altGraph: true });
    expect(isProgramKey(pressed)).toBe(true);
    expect(routeKey(pressed, contextOf(false)).kind).toBe('program');
  });
});

describe('the pane’s menu from the keys (D102)', () => {
  it('the menu key and Shift+F10 open it; with the menu open they close it', () => {
    for (const mac of [true, false]) {
      expect(routeKey(key('ContextMenu', 'ContextMenu'), contextOf(mac))).toEqual({ kind: 'menu', open: true });
      expect(routeKey(key('F10', 'F10', { shiftKey: true }), contextOf(mac))).toEqual({ kind: 'menu', open: true });
      const open = contextOf(mac, { menuOpen: true });
      expect(routeKey(key('ContextMenu', 'ContextMenu'), open)).toEqual({ kind: 'menu', close: true });
    }
    // With a modifier the menu key is not the menu's; F10 alone stays the program's.
    expect(routeKey(key('ContextMenu', 'ContextMenu', { ctrlKey: true }), contextOf(false)).kind).not.toBe('menu');
    expect(routeKey(key('F10', 'F10'), contextOf(false))).toEqual({ kind: 'program', bytes: '\x1b[21~' });
  });

  it('`terminal:open-menu` has no key of its own; one given in Settings → Shortcuts runs it', () => {
    expect(contextOf(false).direct.has('terminal:open-menu')).toBe(false);
    const chord = { key: 'm', code: 'KeyM', mod: true, shift: true, alt: true };
    const settings = withKey(DEFAULT_SHORTCUTS, 'terminal:open-menu', chord);
    expect(
      routeKey(key('m', 'KeyM', { ctrlKey: true, shiftKey: true, altKey: true }), contextOf(false, {}, settings)),
    ).toEqual({
      kind: 'action',
      id: 'terminal:open-menu',
    });
  });
});
