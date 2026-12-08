/**
 * The terminal page's keyboard (`startKeyboard`) fed the `keydown` events Chrome sends, one by one, modifiers
 * included: the prefix and the ready-made layouts after it (Alt+1 … Alt+5, Space).
 *
 * The Mac's values are what Chrome on macOS reported for real key presses (Chrome 158 and Chrome for Testing 159 on
 * macOS 27, events posted to the browser's process with `CGEventPostToPid`, US and Russian – PC layouts): Option is
 * `altKey` and never `getModifierState('AltGraph')` — Chromium's macOS event builder maps Option to Alt only
 * (components/input/web_input_event_builders_mac.mm) — and `key` is the character Option makes on the layout (`¡`
 * on a US layout, `!` on Russian – PC). AltGr on Windows and Linux arrives as Ctrl+Alt with
 * `getModifierState('AltGraph')`.
 */
import { startKeyboard } from './keyboard';
import { shortcutActions } from '../shortcuts/actions';
import { DEFAULT_SHORTCUTS, resolveBindings } from '../shortcuts/bindings';
import { describe, expect, it } from 'vitest';
import type { KeyChord } from '../shared/keys';
import type { KeyboardDeps } from './keyboard';
import type { WorkspaceState } from '@extension/terminal-wasm';

interface Press {
  key: string;
  code: string;
  location?: number;
  ctrlKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  metaKey?: boolean;
  altGraph?: boolean;
}

const terminalKeys = (mac: boolean) => {
  const resolved = resolveBindings(shortcutActions([]), DEFAULT_SHORTCUTS, mac);
  const terminal = (map: ReadonlyMap<string, KeyChord>) =>
    new Map([...map].filter(([id]) => id.startsWith('terminal:')));
  return { direct: terminal(resolved.bindings), after: terminal(resolved.after) };
};

/** A page with one focused pane; what the keyboard did: the actions run and the bytes typed. */
const pageOf = (mac: boolean, optionAsMeta: 'left' | 'both' | 'off' = 'left') => {
  const listeners: Array<(event: KeyboardEvent) => void> = [];
  const win = {
    addEventListener: (type: string, listener: (event: KeyboardEvent) => void) => {
      if (type === 'keydown') listeners.push(listener);
    },
    removeEventListener: () => undefined,
  } as unknown as Window;
  const actions: string[] = [];
  const typed: string[] = [];
  const taken: boolean[] = [];
  const keys = terminalKeys(mac);
  const deps: KeyboardDeps = {
    win,
    mac,
    keys: () => keys,
    pageKeys: () => [],
    module: {
      state: () => ({ focusedPane: 1, menuOpen: false }) as unknown as WorkspaceState,
      paneModes: () => 0,
      act: () => undefined,
    },
    active: () => true,
    ours: () => false,
    optionAsMeta: () => optionAsMeta,
    runAction: id => actions.push(id),
    handUp: () => undefined,
    type: (_pane, bytes) => typed.push(bytes),
    endedKey: () => false,
  };
  const keyboard = startKeyboard(deps);
  /** One `keydown` as Chrome sends it. */
  const press = (p: Press): void => {
    let prevented = false;
    const event = {
      type: 'keydown',
      key: p.key,
      code: p.code,
      location: p.location ?? 0,
      ctrlKey: !!p.ctrlKey,
      altKey: !!p.altKey,
      shiftKey: !!p.shiftKey,
      metaKey: !!p.metaKey,
      isComposing: false,
      target: null,
      getModifierState: (name: string) => name === 'AltGraph' && !!p.altGraph,
      preventDefault: () => {
        prevented = true;
      },
      stopPropagation: () => undefined,
    } as unknown as KeyboardEvent;
    for (const listener of listeners) listener(event);
    taken.push(prevented);
  };
  return { press, actions, typed, taken, keyboard };
};

/** The prefix ⌃⇧Space (Ctrl+Shift+Space on Windows and Linux), as Chrome sends it: Control, Shift, then Space. */
const prefix = (press: (p: Press) => void): void => {
  press({ key: 'Control', code: 'ControlLeft', location: 1, ctrlKey: true });
  press({ key: 'Shift', code: 'ShiftLeft', location: 1, ctrlKey: true, shiftKey: true });
  press({ key: ' ', code: 'Space', ctrlKey: true, shiftKey: true });
};
/** Left Option (Alt) held, then a key with it. */
const withOption = (press: (p: Press) => void, key: string, code: string, extra: Partial<Press> = {}): void => {
  press({ key: 'Alt', code: 'AltLeft', location: 1, altKey: true, ...extra });
  press({ key, code, altKey: true, ...extra });
};

const LAYOUTS = [
  'terminal:layout-even-horizontal',
  'terminal:layout-even-vertical',
  'terminal:layout-main-horizontal',
  'terminal:layout-main-vertical',
  'terminal:layout-tiled',
];
/** What Option+1 … Option+5 make on a Mac (`key`), Chrome's real values. */
const MAC_OPTION_DIGITS: Record<string, readonly string[]> = {
  US: ['¡', '™', '£', '¢', '∞'],
  'Russian – PC': ['!', '@', '#', '$', '©'],
};

describe('the ready-made layouts by keys on a Mac', () => {
  it.each(Object.entries(MAC_OPTION_DIGITS))(
    'prefix ⌃⇧Space, then ⌥1 … ⌥5 on a %s layout: the five layouts, nothing to the shell',
    (_layout, characters) => {
      const page = pageOf(true);
      characters.forEach((key, i) => {
        prefix(page.press);
        expect(page.keyboard.prefixPending()).toBe(true);
        withOption(page.press, key, `Digit${i + 1}`);
        expect(page.keyboard.prefixPending()).toBe(false);
      });
      expect(page.actions).toEqual(LAYOUTS);
      expect(page.typed).toEqual([]);
    },
  );

  it('prefix, then Space: the next layout', () => {
    const page = pageOf(true);
    prefix(page.press);
    page.press({ key: ' ', code: 'Space' });
    expect(page.actions).toEqual(['terminal:layout-next']);
    expect(page.typed).toEqual([]);
  });

  it('prefix, then 1 without Option: tab 1, not a layout', () => {
    const page = pageOf(true);
    prefix(page.press);
    page.press({ key: '1', code: 'Digit1' });
    expect(page.actions).toEqual(['terminal:tab-1']);
  });

  it('⌥1 without the prefix is the shell’s: Meta-1 with the left Option as Meta, «¡» with Option for characters', () => {
    const meta = pageOf(true, 'left');
    withOption(meta.press, '¡', 'Digit1');
    expect(meta.actions).toEqual([]);
    expect(meta.typed).toEqual(['\x1b1']);

    const characters = pageOf(true, 'off');
    withOption(characters.press, '¡', 'Digit1');
    expect(characters.actions).toEqual([]);
    expect(characters.typed).toEqual(['¡']);
  });
});

describe('AltGr on Windows and Linux is not Alt', () => {
  /** AltGr as Chrome sends it on Windows: Ctrl+Alt with `AltGraph`, the character it makes. */
  const altGr = (key: string, code: string): Press => ({ key, code, ctrlKey: true, altKey: true, altGraph: true });

  it('prefix, then Alt+1: even-horizontal', () => {
    const page = pageOf(false);
    prefix(page.press);
    withOption(page.press, '1', 'Digit1');
    expect(page.actions).toEqual(['terminal:layout-even-horizontal']);
  });

  it('prefix, then AltGr+2 («²» on a German layout): no layout', () => {
    const page = pageOf(false);
    prefix(page.press);
    page.press({ key: 'AltGraph', code: 'AltRight', location: 2, ctrlKey: true, altKey: true, altGraph: true });
    page.press(altGr('²', 'Digit2'));
    expect(page.actions.filter(id => id.startsWith('terminal:layout-'))).toEqual([]);
  });

  it('AltGr+Q («@» on a German layout) without the prefix types «@»', () => {
    const page = pageOf(false);
    page.press(altGr('@', 'KeyQ'));
    expect(page.actions).toEqual([]);
    expect(page.typed).toEqual(['@']);
  });
});

describe('double Shift in the terminal', () => {
  it('hands the gesture up when the main page has bound it; nothing goes to the program', () => {
    const listeners: Record<string, Array<(event: KeyboardEvent) => void>> = {};
    const win = {
      addEventListener: (type: string, listener: (event: KeyboardEvent) => void) =>
        (listeners[type] ??= []).push(listener),
      removeEventListener: () => undefined,
    } as unknown as Window;
    const handed: unknown[] = [];
    const typed: string[] = [];
    let bound = false;
    const gesture = { key: 'shift', mod: false, shift: false, double: true };
    const keyboard = startKeyboard({
      win,
      mac: true,
      keys: () => ({ direct: new Map(), after: new Map() }),
      pageKeys: () => (bound ? [gesture] : []),
      module: {
        state: () => ({ focusedPane: 1, menuOpen: false }) as unknown as WorkspaceState,
        paneModes: () => 0,
        act: () => undefined,
      },
      active: () => true,
      ours: () => false,
      optionAsMeta: () => 'off',
      runAction: () => undefined,
      handUp: chord => handed.push(chord),
      type: (_pane, bytes) => typed.push(bytes),
      endedKey: () => false,
    });
    let at = 0;
    const send = (type: string, shiftKey: boolean): void => {
      const event = {
        type,
        key: 'Shift',
        code: 'ShiftLeft',
        location: 1,
        ctrlKey: false,
        altKey: false,
        metaKey: false,
        shiftKey,
        repeat: false,
        isComposing: false,
        timeStamp: (at += 50),
        target: null,
        getModifierState: () => false,
        preventDefault: () => undefined,
        stopPropagation: () => undefined,
      } as unknown as KeyboardEvent;
      for (const listener of listeners[type] ?? []) listener(event);
    };
    const tapTwice = (): void => {
      for (let i = 0; i < 2; i++) {
        send('keydown', true);
        send('keyup', false);
      }
    };
    tapTwice();
    expect(handed).toEqual([]);
    bound = true;
    tapTwice();
    expect(handed).toEqual([gesture]);
    expect(typed).toEqual([]);
    keyboard.dispose();
  });
});
