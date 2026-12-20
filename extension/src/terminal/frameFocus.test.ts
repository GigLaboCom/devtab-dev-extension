/**
 * The terminal page in a frame keeps the page's focus where it is until the frame is given it: a focus asked in the
 * frame before then (the module's hidden text field as it is made) waits and is done when the frame gets the focus.
 */
import { holdFocusUntilGiven } from './frameFocus';
import { afterEach, describe, expect, it, vi } from 'vitest';

const own = HTMLElement.prototype.focus;
let undo: (() => void) | null = null;

const setup = () => {
  const focused = { now: false };
  // jsdom's events are never trusted: here the person's press is the one that bubbles, as the browser's does.
  undo = holdFocusUntilGiven({ win: window, hasFocus: () => focused.now, byPerson: event => event.bubbles });
  const field = document.createElement('textarea');
  const button = document.createElement('button');
  document.body.append(field, button);
  /** The frame given the focus: its document has it, its window hears `focus`. */
  const give = () => {
    focused.now = true;
    window.dispatchEvent(new Event('focus'));
  };
  return { field, button, give, focused };
};

afterEach(() => {
  undo?.();
  undo = null;
  (document.activeElement as HTMLElement | null)?.blur();
  document.body.replaceChildren();
});

describe('the terminal page in a frame takes the focus only when it is given it', () => {
  it('a field focusing itself before the frame has the focus waits, and has it once the frame is given it', () => {
    const { field, give } = setup();
    field.focus();
    expect(document.activeElement).toBe(document.body);
    give();
    expect(document.activeElement).toBe(field);
  });

  it('once the frame has the focus, a focus is done at once', () => {
    const { field, focused } = setup();
    focused.now = true;
    field.focus();
    expect(document.activeElement).toBe(field);
  });

  it('what the frame was given the focus for keeps it: the waiting field does not take it', () => {
    const { field, button, give, focused } = setup();
    field.focus();
    focused.now = true;
    button.focus();
    window.dispatchEvent(new Event('focus'));
    expect(document.activeElement).toBe(button);
    focused.now = false;
    give();
    expect(document.activeElement).toBe(button);
  });

  it('a field gone from the page meanwhile is not focused', () => {
    const { field, give } = setup();
    field.focus();
    field.remove();
    give();
    expect(document.activeElement).toBe(document.body);
  });

  it('a press in the frame is the person’s: the focus it asks for is done at once, though the frame had none', () => {
    vi.useFakeTimers();
    try {
      const { field } = setup();
      // gpui-web: the press cancelled (no focus moved by the browser), its field focused in the press's handler.
      field.addEventListener('pointerdown', () => field.focus(), { once: true });
      field.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      expect(document.activeElement).toBe(field);
      // After the press, a focus asked by the frame on its own waits again.
      (document.activeElement as HTMLElement).blur();
      vi.runAllTimers();
      field.focus();
      expect(document.activeElement).toBe(document.body);
    } finally {
      vi.useRealTimers();
    }
  });

  it('a press the page makes up (not the person’s) gives no focus', () => {
    const { field } = setup();
    field.addEventListener('pointerdown', () => field.focus(), { once: true });
    field.dispatchEvent(new Event('pointerdown'));
    expect(document.activeElement).toBe(document.body);
  });

  it('undone, focus is the browser’s own again', () => {
    setup();
    undo?.();
    undo = null;
    expect(HTMLElement.prototype.focus).toBe(own);
  });
});
