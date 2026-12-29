/**
 * The names the editor module hears keys by: a letter of a layout without Latin letters, pressed with Ctrl or ⌘, comes
 * as the Latin one of its place, goes up under the same name, and is the browser's own event all the same; what types
 * is left alone.
 */
import { nameForModule, nameKeys } from './keyNames';
import { beforeEach, describe, expect, it } from 'vitest';

const press = (key: string, code: string, init: KeyboardEventInit = {}, type = 'keydown'): KeyboardEvent =>
  new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true, ...init });
const CTRL = { ctrlKey: true };

describe('nameForModule', () => {
  it.each([
    ['ф', 'KeyA', 'a'],
    ['с', 'KeyC', 'c'],
    ['ч', 'KeyX', 'x'],
    ['я', 'KeyZ', 'z'],
    ['а', 'KeyF', 'f'],
    ['р', 'KeyH', 'h'],
    ['ъ', 'BracketRight', ']'],
    // Greek, Hebrew (its brackets are mirrored).
    ['ψ', 'KeyC', 'c'],
    ['ב', 'KeyC', 'c'],
    [']', 'BracketLeft', '['],
  ])('Ctrl+«%s» on %s is %s', (key, code, name) => {
    expect(nameForModule(press(key, code, CTRL))).toBe(name);
    // ⌃ on a Mac, where the system gives no Latin letter; ⌘ in case it does not either.
    expect(nameForModule(press(key, code, { metaKey: true }))).toBe(name);
  });

  it('with Shift: what Shift writes in that place', () => {
    expect(nameForModule(press('Я', 'KeyZ', { ...CTRL, shiftKey: true }))).toBe('Z');
    expect(nameForModule(press('Ъ', 'BracketRight', { ...CTRL, shiftKey: true }))).toBe('}');
  });

  it('a Latin layout’s own key stands: a US one, a German Z, a shifted sign', () => {
    expect(nameForModule(press('h', 'KeyH', CTRL))).toBeNull();
    expect(nameForModule(press('H', 'KeyH', CTRL))).toBeNull();
    expect(nameForModule(press('z', 'KeyY', CTRL))).toBeNull();
    expect(nameForModule(press('!', 'Digit1', { ...CTRL, shiftKey: true }))).toBeNull();
    expect(nameForModule(press('Enter', 'Enter', CTRL))).toBeNull();
    expect(nameForModule(press('ArrowLeft', 'ArrowLeft', CTRL))).toBeNull();
  });

  it('what types is left alone: no modifier, Alt and AltGr, a dead key, an input method', () => {
    expect(nameForModule(press('р', 'KeyH'))).toBeNull();
    expect(nameForModule(press('Р', 'KeyH', { shiftKey: true }))).toBeNull();
    expect(nameForModule(press('€', 'KeyE', { ...CTRL, altKey: true }))).toBeNull();
    expect(nameForModule(press('€', 'KeyE', { ...CTRL, modifierAltGraph: true }))).toBeNull();
    expect(nameForModule(press('Dead', 'BracketLeft', CTRL))).toBeNull();
    expect(nameForModule(press('Process', 'KeyH', CTRL))).toBeNull();
    expect(nameForModule(press('р', 'KeyH', { ...CTRL, isComposing: true }))).toBeNull();
  });
});

describe('nameKeys', () => {
  let page: Window & typeof globalThis;
  let heard: string[];
  /** Presses a key on the page's text field, as gpui's hears it. */
  const send = (event: KeyboardEvent): boolean => page.document.querySelector('textarea')!.dispatchEvent(event);

  beforeEach(() => {
    document.body.innerHTML = '<iframe></iframe>';
    page = document.querySelector('iframe')!.contentWindow as Window & typeof globalThis;
    page.document.body.innerHTML = '<textarea></textarea>';
    nameKeys(page);
    heard = [];
    const field = page.document.querySelector('textarea')!;
    for (const type of ['keydown', 'keyup'] as const)
      field.addEventListener(type, event => {
        heard.push(`${type === 'keydown' ? '↓' : '↑'}${event.key}${event.repeat ? ' again' : ''}`);
        if (event.key === 'h') event.preventDefault();
      });
  });

  it('the module hears the Latin name of the same event; what it cancels is cancelled', () => {
    const event = press('р', 'KeyH', CTRL);
    expect(send(event)).toBe(false);
    expect(event.defaultPrevented).toBe(true);
    expect(event.code).toBe('KeyH');
    // Not cancelled by the module: the browser's paste goes on.
    expect(send(press('м', 'KeyV', CTRL))).toBe(true);
    expect(heard).toEqual(['↓h', '↓v']);
  });

  it('a key held down repeats, and comes up, under one name — also when Ctrl is let go first', () => {
    send(press('я', 'KeyZ', CTRL));
    send(press('я', 'KeyZ', { ...CTRL, repeat: true }));
    send(press('я', 'KeyZ', {}, 'keyup'));
    // Typed after it: its own letter, down and up.
    send(press('я', 'KeyZ'));
    send(press('я', 'KeyZ', CTRL, 'keyup'));
    expect(heard).toEqual(['↓z', '↓z again', '↑z', '↓я', '↑я']);
  });

  it('a key whose release never came (⌘ on a Mac) does not name the next press of it', () => {
    send(press('я', 'KeyZ', { metaKey: true }));
    send(press('я', 'KeyZ'));
    send(press('я', 'KeyZ', {}, 'keyup'));
    expect(heard).toEqual(['↓z', '↓я', '↑я']);
  });
});
