/**
 * The names of the keys the editor module hears. gpui's web platform names a key by `KeyboardEvent.key` alone, so under
 * a layout without Latin letters on Windows and Linux Ctrl+H reaches the module as Ctrl+«р», which no command has (on a
 * Mac ⌘ makes the system give the Latin letter itself; ⌃ does not). Here, before the module's own listeners, such an
 * event gets the name of the key it means — the shortcuts' rule (@workspace/ui/keys) — and goes on as it is.
 *
 * The event stays the browser's own: only its `key` is said anew, so what a page may do on a person's press (writing the
 * clipboard for Copy and Cut), the browser's paste of Ctrl+V, a key held down and `preventDefault` work as under a
 * Latin layout. What types is left alone: a key without ⌘ or Ctrl, AltGr, a dead key, an input method's.
 */
import { keyMeant, physicalCharacter } from '@workspace/ui/keys';

type Pressed = Pick<
  KeyboardEvent,
  'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey' | 'isComposing' | 'getModifierState'
>;

/** The name the module should hear a key by instead of its own, or null: its own is right. */
export const nameForModule = (event: Pressed): string | null => {
  const { key, code, shiftKey: shift } = event;
  if (!(event.ctrlKey || event.metaKey) || event.altKey || event.getModifierState('AltGraph')) return null;
  // One character, so neither a named key («Enter») nor «Dead» nor an input method's «Process».
  if (event.isComposing || [...key].length !== 1) return null;
  // With Shift the module expects what Shift writes («!»); an ASCII character says it already.
  if (shift) return key > '~' ? physicalCharacter(code, true) : null;
  const meant = keyMeant({ key: key.toLowerCase(), code, shift });
  return meant.length === 1 && meant !== key.toLowerCase() ? meant : null;
};

/** Names the keys of the page for the module, from now on. */
export const nameKeys = (win: Pick<Window, 'addEventListener'>): void => {
  /** The keys held down under another name, by place: each comes up under the name it went down with. */
  const down = new Map<string, string>();
  const name = (event: KeyboardEvent, key: string): void => {
    Object.defineProperty(event, 'key', { value: key, configurable: true });
  };
  win.addEventListener(
    'keydown',
    event => {
      const key = nameForModule(event);
      if (key === null) down.delete(event.code);
      else {
        down.set(event.code, key);
        name(event, key);
      }
    },
    true,
  );
  win.addEventListener(
    'keyup',
    event => {
      const key = down.get(event.code);
      down.delete(event.code);
      if (key !== undefined) name(event, key);
    },
    true,
  );
};
