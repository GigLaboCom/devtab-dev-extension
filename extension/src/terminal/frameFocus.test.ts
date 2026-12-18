/**
 * The terminal page in a frame keeps the page's focus where it is until the frame is given it: a focus asked in the
 * frame before then (the module's hidden text field as it is made) waits and is done when the frame gets the focus.
 */
import { holdFocusUntilGiven } from './frameFocus';
import { afterEach, describe, expect, it } from 'vitest';

const own = HTMLElement.prototype.focus;
let undo: (() => void) | null = null;

const setup = () => {
  const focused = { now: false };
  undo = holdFocusUntilGiven({ win: window, hasFocus: () => focused.now });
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

  it('undone, focus is the browser’s own again', () => {
    setup();
    undo?.();
    undo = null;
    expect(HTMLElement.prototype.focus).toBe(own);
  });
});
