/**
 * Seam `KeyEncoder` — a key the page caught → the bytes a terminal sends to its program, and a paste → the bytes of the
 * paste (docs/replaceable-behaviors.md). The default is xterm's encoding, plus the kitty keyboard protocol's flag 1
 * ("disambiguate") when the program turned it on; flags 2, 4, 8 and 16 are encoded as flag 1 (a known limit). Other
 * variants would be the full kitty protocol or xterm's modifyOtherKeys. Pure: no DOM, no state — the page hands in
 * the terminal's modes on every key (the module's `pane_modes`). The module encodes only the mouse; keys are here.
 *
 * Ctrl and Alt / Option as Meta go by the key that is meant (@workspace/ui/keys): Ctrl+Z on a German layout is Ctrl+Z
 * wherever its Z is, Ctrl+С on a Russian one is Ctrl+C by its place, and ⌥B is ESC b, not "∫". Printable text goes by
 * `key`. ⌘ is never the program's: it is the browser's and the page's. A dead key or an input method's composition is
 * not encoded here — the composed text arrives with `compositionend`.
 */
import { chordKey, keyMeant, physicalCharacter } from '@workspace/ui/keys';

export interface EncodeOptions {
  /** The program asked for application cursor keys (DECCKM). */
  appCursor: boolean;
  /** The kitty keyboard protocol's flags the program pushed: `(modes >> 8) & 31`; 0 — the legacy encoding. */
  kittyFlags: number;
  /** On a Mac, which Option is Meta (a setting); on Windows and Linux Alt is always Meta. */
  optionAsMeta: 'left' | 'both' | 'off';
  mac: boolean;
  /** `event.location` of the Alt key pressed last: 1 the left one, 2 the right one, 0 not known. */
  lastAltLocation: 1 | 2 | 0;
}

export type KeyLike = Pick<
  KeyboardEvent,
  'key' | 'code' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey' | 'isComposing'
> & {
  /** `getModifierState('AltGraph')`. */
  altGraph?: boolean;
};

export interface KeyEncoder {
  /** The bytes a terminal sends for a keydown, or null: not the program's (⌘, IME, a dead key, a paste). */
  encodeKey(event: KeyLike, options: EncodeOptions): string | null;
  /** A paste: line ends → \r; bracketed (mode 2004) — wrapped, its own end marker dropped. */
  encodePaste(text: string, bracketed: boolean): string;
}

const ESC = '\x1b';
const CSI = `${ESC}[`;
const PASTE_START = `${CSI}200~`;
const PASTE_END = `${CSI}201~`;

const CURSOR: Readonly<Record<string, string>> = {
  ArrowUp: 'A',
  ArrowDown: 'B',
  ArrowRight: 'C',
  ArrowLeft: 'D',
  Home: 'H',
  End: 'F',
};
const TILDE: Readonly<Record<string, number>> = {
  Insert: 2,
  Delete: 3,
  PageUp: 5,
  PageDown: 6,
  F5: 15,
  F6: 17,
  F7: 18,
  F8: 19,
  F9: 20,
  F10: 21,
  F11: 23,
  F12: 24,
};
const SS3: Readonly<Record<string, string>> = { F1: 'P', F2: 'Q', F3: 'R', F4: 'S' };
/** The keys kitty's flag 1 encodes as `CSI <number>;<m> u` when a modifier is held. */
const KITTY_FUNCTIONAL: Readonly<Record<string, number>> = { Enter: 13, Tab: 9, Backspace: 127 };

/** Ctrl + the key meant → a C0 control byte, or null. */
const control = (meant: string): string | null => {
  if (/^[a-z]$/.test(meant)) return String.fromCharCode(meant.charCodeAt(0) - 96);
  switch (meant) {
    case ' ':
    case '2':
      return '\x00';
    case '[':
    case '3':
      return ESC;
    case '\\':
    case '4':
      return '\x1c';
    case ']':
    case '5':
      return '\x1d';
    case '6':
      return '\x1e';
    case '-':
    case '/':
    case '7':
      return '\x1f';
    case '8':
      return '\x7f';
    default:
      return null;
  }
};

const single = (key: string): boolean => key.length > 0 && [...key].length === 1;
/** Text, not a named key (`ArrowUp`, `F5`, `Dead`, `Shift`): one character, or a cluster an input method produced. */
const printable = (key: string): boolean => key.length > 0 && !/^[A-Z][A-Za-z0-9]+$/.test(key);

/** Whether Option / Alt is Meta for this key. */
const altIsMeta = (options: EncodeOptions): boolean =>
  !options.mac || options.optionAsMeta === 'both' || (options.optionAsMeta === 'left' && options.lastAltLocation === 1);

export const encodeKey = (event: KeyLike, options: EncodeOptions): string | null => {
  const { key } = event;
  const code = event.code ?? '';
  if (event.metaKey) return null;
  if (event.isComposing || key === 'Dead' || key === 'Process' || key === 'Unidentified') return null;
  const ctrl = event.ctrlKey;
  const shift = event.shiftKey;
  // AltGr (Windows, Linux) arrives as Ctrl+Alt with the character it makes: text. On a Mac Ctrl+Option is never AltGr.
  const usKey = physicalCharacter(code, false);
  const meant = keyMeant({ key: chordKey(event, options.mac), code, shift, alt: event.altKey });
  const made =
    single(key) && usKey !== null && !/^[a-z]$/i.test(key) && key !== usKey && key !== physicalCharacter(code, true);
  const altGraph = !!event.altGraph || (!options.mac && ctrl && event.altKey && made);
  // Option that is not Meta (a Mac setting) is a key for characters, not a modifier.
  const alt = event.altKey && !altGraph && altIsMeta(options);
  const characterAlt = event.altKey && !altGraph && !alt;
  const control4 = ctrl && !altGraph;
  const modifiers = 1 + (shift ? 1 : 0) + (alt ? 2 : 0) + (control4 ? 4 : 0);
  const kitty = (options.kittyFlags & 31) !== 0;
  const meta = alt ? ESC : '';

  const cursor = CURSOR[key];
  if (cursor) {
    if (modifiers > 1) return `${CSI}1;${modifiers}${cursor}`;
    return options.appCursor ? `${ESC}O${cursor}` : `${CSI}${cursor}`;
  }
  const tilde = TILDE[key];
  if (tilde !== undefined) return modifiers > 1 ? `${CSI}${tilde};${modifiers}~` : `${CSI}${tilde}~`;
  const ss3 = SS3[key];
  if (ss3) return modifiers > 1 ? `${CSI}1;${modifiers}${ss3}` : `${ESC}O${ss3}`;

  if (key === 'Escape') {
    if (kitty) return modifiers > 1 ? `${CSI}27;${modifiers}u` : `${CSI}27u`;
    return `${meta}${ESC}`;
  }
  const functional = KITTY_FUNCTIONAL[key];
  if (functional !== undefined) {
    if (kitty && modifiers > 1) return `${CSI}${functional};${modifiers}u`;
    switch (key) {
      case 'Enter':
        // Shift+Enter as ESC CR: what the common programs' terminal setups bind for a new line.
        return shift && !alt ? `${ESC}\r` : `${meta}\r`;
      case 'Backspace':
        return `${meta}${control4 ? '\x08' : '\x7f'}`;
      default:
        return shift ? `${CSI}Z` : `${meta}\t`;
    }
  }

  // A text key from here on.
  if (altGraph || characterAlt) return printable(key) ? key : null;
  if (kitty && (control4 || alt)) {
    const base = usKey === null ? (single(key) ? key.toLowerCase() : null) : meant;
    return base === null ? null : `${CSI}${base.codePointAt(0)};${modifiers}u`;
  }
  if (control4) {
    const byte = control(meant);
    return byte === null ? null : `${meta}${byte}`;
  }
  if (alt) {
    const character = /^[a-z]$/.test(meant)
      ? shift
        ? meant.toUpperCase()
        : meant
      : (physicalCharacter(code, shift) ?? (single(key) && key.charCodeAt(0) < 128 ? key : null));
    return character === null ? null : `${ESC}${character}`;
  }
  return printable(key) ? key : null;
};

/**
 * Removes every end marker, also one that removing another would form (`ESC[20` + marker + `1~`): one pass, each code
 * unit pushed once and popped at most once.
 */
const withoutEndMarker = (text: string): string => {
  const out: string[] = [];
  const last = PASTE_END.length;
  for (const unit of text) {
    out.push(unit);
    if (unit === '~' && out.length >= last && out.slice(-last).join('') === PASTE_END) out.length -= last;
  }
  return out.join('');
};

export const encodePaste = (text: string, bracketed: boolean): string => {
  const lines = text.replace(/\r?\n/g, '\r');
  return bracketed ? `${PASTE_START}${withoutEndMarker(lines)}${PASTE_END}` : lines;
};

/** The default `KeyEncoder`: xterm's encoding and kitty's flag 1. */
export const xtermKeys: KeyEncoder = { encodeKey, encodePaste };
