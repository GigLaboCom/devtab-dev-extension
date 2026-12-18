/**
 * The terminal page's keyboard: one `keydown` listener in the capture phase on the page's window, before gpui-web's,
 * that asks `routeKey` (./keys/router.ts) and does what it says — a terminal action (./keys/run.tsx), the prefix and the
 * key after it, the module's menu, a key of the main page handed up (`terminal/shortcut`), the program's bytes for the
 * focused pane — and takes the event (`preventDefault`, `stopPropagation`); the browser's own keys pass. The encoding
 * follows the focused pane's modes on every press (`pane_modes`: application cursor keys, the kitty flags), the setting
 * `optionAsMeta` and which Alt was pressed last. A pane whose session is over takes Enter and Esc for its line. Text an
 * input method composed arrives as `compositionend` on gpui-web's hidden text area: it goes to the focused pane.
 *
 * Keys aimed at the page's own controls (the section's strip and list, the question) are theirs.
 */
import { routeKey } from './keys/router';
import { sameChord } from '../shared/keys';
import { listenTaps } from '../shared/taps';
import { MODE_APP_CURSOR, MODE_KITTY_SHIFT } from '@extension/terminal-wasm';
import type { KeyChord } from '../shared/keys';
import type { KeyEncoder, KeyLike } from './keys/encode';
import type { ModuleAction, WorkspaceState } from '@extension/terminal-wasm';

export interface KeyboardDeps {
  win: Window;
  mac: boolean;
  /** The terminal actions' keys in force: the direct ones and those after the prefix. */
  keys(): { direct: ReadonlyMap<string, KeyChord>; after: ReadonlyMap<string, KeyChord> };
  /** The main page's keys this page hands up (`terminal/keys`). */
  pageKeys(): readonly KeyChord[];
  module: {
    state(): WorkspaceState;
    paneModes(pane: number): number;
    act(action: ModuleAction): unknown;
  };
  /** Whether the workspace takes the keyboard now (it is shown; no question is open). */
  active(): boolean;
  /** Whether the event is aimed at the page's own controls. */
  ours(target: EventTarget | null): boolean;
  optionAsMeta(): 'left' | 'both' | 'off';
  runAction(id: string): void;
  handUp(chord: KeyChord): void;
  type(pane: number, bytes: string): void;
  /** A key on a pane whose session is over; true when the pane is such. */
  endedKey(pane: number, key: string): boolean;
  /** Seam `KeyEncoder`; the xterm one when absent. */
  encoder?: KeyEncoder;
  warn?: (what: string, error: unknown) => void;
}

export interface TerminalKeyboard {
  prefixPending(): boolean;
  dispose(): void;
}

export const startKeyboard = (deps: KeyboardDeps): TerminalKeyboard => {
  const warn = deps.warn ?? (() => undefined);
  let prefixPending = false;
  let lastAltLocation: 1 | 2 | 0 = 0;

  const modesOf = (pane: number | null): number => {
    if (pane === null) return 0;
    try {
      return deps.module.paneModes(pane);
    } catch {
      return 0;
    }
  };

  const onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Alt') lastAltLocation = event.location === 2 ? 2 : event.location === 1 ? 1 : 0;
    if (!deps.active() || event.isComposing || event.key === 'Process' || deps.ours(event.target)) return;
    let state: WorkspaceState;
    try {
      state = deps.module.state();
    } catch (error) {
      warn('read the workspace', error);
      return;
    }
    const pane = state.focusedPane;
    const modes = modesOf(pane);
    const { direct, after } = deps.keys();
    const key: KeyLike & { location: number } = {
      key: event.key,
      code: event.code,
      ctrlKey: event.ctrlKey,
      altKey: event.altKey,
      shiftKey: event.shiftKey,
      metaKey: event.metaKey,
      isComposing: event.isComposing,
      altGraph: event.getModifierState?.('AltGraph') ?? false,
      location: event.location,
    };
    const route = routeKey(key, {
      mac: deps.mac,
      prefixPending,
      menuOpen: state.menuOpen,
      direct,
      after,
      pageKeys: deps.pageKeys(),
      encode: {
        appCursor: (modes & MODE_APP_CURSOR) !== 0,
        kittyFlags: (modes >> MODE_KITTY_SHIFT) & 31,
        optionAsMeta: deps.optionAsMeta(),
        mac: deps.mac,
        lastAltLocation,
      },
      ...(deps.encoder && { encoder: deps.encoder }),
    });
    if (route.kind === 'browser') return;
    event.preventDefault();
    event.stopPropagation();
    switch (route.kind) {
      case 'prefix':
        prefixPending = true;
        return;
      case 'cancel':
        prefixPending = false;
        return;
      case 'action':
        prefixPending = false;
        deps.runAction(route.id);
        return;
      case 'menu':
        try {
          deps.module.act(
            route.open
              ? { action: 'menuOpen' }
              : route.choose
                ? { action: 'menuChoose' }
                : route.delta !== undefined
                  ? { action: 'menuMove', delta: route.delta }
                  : { action: 'menuClose' },
          );
        } catch (error) {
          warn('move in the menu', error);
        }
        return;
      case 'page':
        prefixPending = false;
        deps.handUp(route.chord);
        return;
      case 'program':
        prefixPending = false;
        if (pane !== null && !deps.endedKey(pane, event.key)) deps.type(pane, route.bytes);
    }
  };

  const onComposed = (event: CompositionEvent): void => {
    if (!deps.active() || !event.data || deps.ours(event.target)) return;
    let pane: number | null = null;
    try {
      pane = deps.module.state().focusedPane;
    } catch (error) {
      warn('read the workspace', error);
    }
    if (pane !== null && !deps.endedKey(pane, '')) deps.type(pane, event.data);
  };

  deps.win.addEventListener('keydown', onKey, true);
  deps.win.addEventListener('compositionend', onComposed, true);
  // A modifier pressed twice alone (double Shift: ../shared/taps.ts) that the main page has bound goes up as its chord;
  // a modifier alone never reaches the program (./keys/router.ts), so the program loses nothing.
  const stopTaps = listenTaps(deps.win, deps.mac, chord => {
    if (deps.active() && deps.pageKeys().some(key => sameChord(key, chord))) deps.handUp(chord);
  });
  return {
    prefixPending: () => prefixPending,
    dispose() {
      stopTaps();
      deps.win.removeEventListener('keydown', onKey, true);
      deps.win.removeEventListener('compositionend', onComposed, true);
    },
  };
};
