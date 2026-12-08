/**
 * A modifier pressed twice alone — double Shift, the way JetBrains opens Search Everywhere — as a chord of keys.ts
 * (`double: true`). A press counts as a tap only when nothing else happens between its keydown and its keyup: no other
 * key, no other modifier held, not a repeat. Shift with a letter (a capital) or with an arrow (a selection) is not a
 * tap, and any other key between two taps starts over. Two taps of one modifier within `TAP_WINDOW` ms make the
 * gesture. The modifier is named in the portable form: ⌘ on a Mac and Ctrl elsewhere are `mod`, ⌃ on a Mac and the
 * Windows / Super key elsewhere are `other` (never bound: shortcuts/bindings.ts).
 *
 * Pure apart from the events it is given: the shell's page, «Compare code»'s and Projects' editor frame
 * (viewer/main.ts) and the terminal's page (terminal/keyboard.ts) each feed it their own keydown and keyup. A
 * modifier alone never reaches a program in the terminal (terminal/keys/router.ts), so the gesture takes nothing from
 * one.
 */
import type { KeyChord } from './keys';

/** The longest time between two taps of one gesture, in ms (JetBrains' default is 300 too). */
export const TAP_WINDOW = 300;

/** The modifiers a double tap may name. */
export const TAP_KEYS = ['shift', 'mod', 'alt'] as const;

export const isTapKey = (key: string): boolean => (TAP_KEYS as readonly string[]).includes(key);

/** The gesture of a modifier pressed twice. */
export const doubleTap = (key: string): KeyChord => ({ key, mod: false, shift: false, double: true });

/** The default gesture of the tool palette. */
export const DOUBLE_SHIFT: KeyChord = doubleTap('shift');

type TapEvent = Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'repeat' | 'timeStamp'>;

/** The portable name of a modifier key, or null for any other key. */
export const tapNameOf = (key: string, mac: boolean): string | null => {
  switch (key) {
    case 'Shift':
      return 'shift';
    case 'Alt':
      return 'alt';
    case 'Meta':
      return mac ? 'mod' : 'other';
    case 'Control':
      return mac ? 'other' : 'mod';
    default:
      return null;
  }
};

/** Whether another modifier than the one pressed is held. */
const othersHeld = (event: TapEvent): boolean =>
  (event.key !== 'Shift' && event.shiftKey) ||
  (event.key !== 'Alt' && event.altKey) ||
  (event.key !== 'Meta' && event.metaKey) ||
  (event.key !== 'Control' && event.ctrlKey);

export interface TapDetector {
  down(event: TapEvent): void;
  /** The gesture, when this keyup ends one; null otherwise. */
  up(event: TapEvent): KeyChord | null;
  /** Forgets everything (the window lost focus). */
  reset(): void;
}

export const createTaps = (mac: boolean, within = TAP_WINDOW): TapDetector => {
  let pressed: string | null = null;
  let last: { name: string; at: number } | null = null;
  return {
    down(event) {
      if (event.repeat) return;
      const name = tapNameOf(event.key, mac);
      if (name && !othersHeld(event)) {
        if (last && last.name !== name) last = null;
        pressed = name;
        return;
      }
      pressed = null;
      last = null;
    },
    up(event) {
      const name = tapNameOf(event.key, mac);
      if (!name || name !== pressed) {
        pressed = null;
        return null;
      }
      pressed = null;
      if (last && last.name === name && event.timeStamp - last.at <= within) {
        last = null;
        return doubleTap(name);
      }
      last = { name, at: event.timeStamp };
      return null;
    },
    reset() {
      pressed = null;
      last = null;
    },
  };
};

/**
 * Listens on a window for double taps and hands each to `onDouble`. Capture phase, so a page's own listener that stops
 * the event (the editor's, the terminal's) does not hide it. Returns the undo.
 */
export const listenTaps = (
  win: Pick<Window, 'addEventListener' | 'removeEventListener'>,
  mac: boolean,
  onDouble: (chord: KeyChord) => void,
): (() => void) => {
  const taps = createTaps(mac);
  const down = (event: KeyboardEvent): void => taps.down(event);
  const up = (event: KeyboardEvent): void => {
    const chord = taps.up(event);
    if (chord) onDouble(chord);
  };
  const reset = (): void => taps.reset();
  win.addEventListener('keydown', down, true);
  win.addEventListener('keyup', up, true);
  win.addEventListener('blur', reset);
  return () => {
    win.removeEventListener('keydown', down, true);
    win.removeEventListener('keyup', up, true);
    win.removeEventListener('blur', reset);
  };
};
