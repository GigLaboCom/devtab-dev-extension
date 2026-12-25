/**
 * The terminal's keys in Firefox (./actions.ts, extension/build/firefox.ts): Chrome's table but for the palette, whose
 * ⇧⌘P / Ctrl+Shift+P opens a private window there and never reaches a page. On a Mac it gets ⌥ besides, as the other
 * keys the browser has taken do; elsewhere Ctrl+Alt is AltGr, so there it is the prefix and `:`, tmux's own command
 * prompt — on both.
 */
import { TERMINAL_ACTIONS as ACTIONS } from './actions';
import type { TerminalActionDefinition } from './actions';

export type { LayoutPreset, ModuleAction, TerminalActionDefinition, TerminalOperation } from './actions';
export { isLayoutAction, terminalActionTitle } from './actions';

export const TERMINAL_ACTIONS: readonly TerminalActionDefinition[] = ACTIONS.map(action =>
  action.id === 'terminal:palette'
    ? {
        ...action,
        direct: { mac: { key: 'p', code: 'KeyP', mod: true, shift: true, alt: true }, other: null },
        afterPrefix: { key: ':', code: 'Semicolon', mod: false, shift: true },
      }
    : action,
);
