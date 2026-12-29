/**
 * What one `keydown` on the terminal's page does: a terminal action, the prefix and the key after it, a key of the
 * page around (handed up, as the editor's page does), the browser's own, or bytes for the program. Pure: the page
 * keeps the state (whether the prefix waits, whether the module's menu is open) and does what the answer says.
 *
 * The order: a modifier alone is nobody's; an open menu takes every key; while the prefix waits the key names an
 * action (Escape cancels, the prefix again sends it to the program, anything else cancels and sends nothing, as tmux
 * does); a direct key of a terminal action; a key of the page around, except the program's keys (Ctrl or Alt with a
 * letter, and Ctrl+\ — SIGQUIT, though «Toggle sidebar» has it outside the terminal on Windows and Linux); the same
 * two again for the sign the key makes with Shift (../../shared/keys.ts, `signChord`); the browser's paste and tab
 * numbers; then the encoder; and a key it has no bytes for may still be the one of its place (`placeChord`).
 */
import { afterAction } from './after';
import { xtermKeys } from './encode';
import { chordOf, heldBy, placeChord, sameChord, signChord } from '../../shared/keys';
import { chordKey, keyMeant } from '@workspace/ui/keys';
import type { KeyChord } from '../../shared/keys';
import type { EncodeOptions, KeyEncoder, KeyLike } from './encode';

export type Route =
  | { kind: 'action'; id: string }
  | { kind: 'prefix' }
  | { kind: 'cancel' }
  | { kind: 'page'; chord: KeyChord }
  | { kind: 'program'; bytes: string }
  | { kind: 'browser' }
  | { kind: 'menu'; delta?: 1 | -1; choose?: boolean; close?: boolean; open?: boolean };

export interface RouteContext {
  mac: boolean;
  prefixPending: boolean;
  menuOpen: boolean;
  /** The direct keys of the terminal actions now. */
  direct: ReadonlyMap<string, KeyChord>;
  /** The keys after the prefix. */
  after: ReadonlyMap<string, KeyChord>;
  /** The keys of the page around (`FrameKeys`). */
  pageKeys: readonly KeyChord[];
  encode: EncodeOptions;
  /** Seam `KeyEncoder`; the xterm one when absent. */
  encoder?: KeyEncoder;
}

export const PREFIX_ID = 'terminal:prefix';

const MODIFIER_KEYS = new Set([
  'Shift',
  'Control',
  'Alt',
  'Meta',
  'AltGraph',
  'OS',
  'Hyper',
  'Super',
  'Fn',
  'CapsLock',
]);

export const isModifierKey = (key: string): boolean => MODIFIER_KEYS.has(key);

/** The key the event means, on its keyboard layout. */
const meantBy = (event: KeyLike, mac: boolean): string =>
  keyMeant({
    key: chordKey(event, mac),
    code: event.code,
    shift: event.shiftKey,
    alt: event.altKey,
    altGraph: !mac && event.altGraph,
  });

/** Ctrl + \ alone: SIGQUIT, a signal as ⌃C and ⌃Z are, which terminals give to the program. */
const isQuitKey = (event: KeyLike, meant: string): boolean =>
  meant === '\\' && event.ctrlKey && !event.shiftKey && !event.metaKey && !event.altKey;

/** Ctrl + a letter, or Alt / Option + a letter, without Shift and without ⌘, and Ctrl + \: always the program's. */
export const isProgramKey = (event: KeyLike): boolean => {
  // Only whether it is a letter counts here, and it is one on either platform.
  const meant = meantBy(event, false);
  return (
    (/^[a-z]$/.test(meant) && !event.shiftKey && !event.metaKey && (event.ctrlKey || event.altKey)) ||
    isQuitKey(event, meant)
  );
};

const isBrowserKey = (event: KeyLike, mac: boolean): boolean => {
  const meant = meantBy(event, mac);
  if (event.key === 'Insert' && event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) return true;
  if (mac) return event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey && /^[v1-9]$/.test(meant);
  return event.ctrlKey && event.shiftKey && !event.altKey && !event.metaKey && meant === 'v';
};

export const routeKey = (event: KeyLike & { location?: number }, context: RouteContext): Route => {
  const { mac } = context;
  if (isModifierKey(event.key)) return { kind: 'browser' };
  if (context.menuOpen) {
    if (event.key === 'ArrowUp') return { kind: 'menu', delta: -1 };
    if (event.key === 'ArrowDown') return { kind: 'menu', delta: 1 };
    if (event.key === 'Enter') return { kind: 'menu', choose: true };
    return { kind: 'menu', close: true };
  }
  const pressed = chordOf(event, mac);
  if (context.prefixPending) {
    if (event.key === 'Escape') return { kind: 'cancel' };
    const prefix = context.direct.get(PREFIX_ID);
    if (prefix && sameChord(prefix, pressed)) return { kind: 'program', bytes: '\x00' };
    const id = afterAction(event, context.after, mac);
    return id ? { kind: 'action', id } : { kind: 'cancel' };
  }
  // D102: the menu key and Shift+F10 open the pane's menu, as menus open on Windows and Linux; fixed, like Escape in
  // the menu (Shift+F10 no longer reaches the program; `terminal:open-menu` takes another key from Settings).
  const bare = !event.ctrlKey && !event.altKey && !event.metaKey;
  if (bare && ((event.key === 'ContextMenu' && !event.shiftKey) || (event.key === 'F10' && event.shiftKey)))
    return { kind: 'menu', open: true };
  /** Who has this chord, one of the pressed key's: a terminal action, or the page around, which reads the press itself. */
  const holder = (chord: KeyChord | null): Route | null => {
    const [direct] = chord ? heldBy(context.direct, chord) : [];
    if (direct) return direct === PREFIX_ID ? { kind: 'prefix' } : { kind: 'action', id: direct };
    const quit = !mac && chord !== pressed && chord?.key === '\\';
    return chord && !quit && !isProgramKey(event) && context.pageKeys.some(key => sameChord(key, chord))
      ? { kind: 'page', chord: pressed }
      : null;
  };
  const held = holder(pressed) ?? holder(signChord(pressed));
  if (held) return held;
  if (isBrowserKey(event, mac)) return { kind: 'browser' };
  const bytes = (context.encoder ?? xtermKeys).encodeKey(event, context.encode);
  return bytes === null ? (holder(placeChord(pressed)) ?? { kind: 'browser' }) : { kind: 'program', bytes };
};
