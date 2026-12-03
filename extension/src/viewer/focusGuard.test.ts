/**
 * The editor page's focus guard: behind a modal of the main page (its frame element inert there) the page refuses to
 * focus itself — `element.focus()`, `window.focus()`, and a focus that arrives anyway; once the modal is gone, focus
 * works again. And never by the module's own doing: the editor takes the keyboard only while its frame holds it in the
 * main page, while a press lands in it, or while the main page asks.
 */
import { behindModal, guardFocus, holdsKeyboard, mayTakeKeyboard, pressing } from './focusGuard';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('behindModal', () => {
  it('reads the frame’s element in the main page: inert itself or under an inert ancestor', () => {
    const shell = document.createElement('div');
    const frame = document.createElement('iframe');
    shell.append(frame);
    document.body.append(shell);
    const win = frame.contentWindow!;
    const blocked = behindModal(win);
    expect(blocked()).toBe(false);
    shell.setAttribute('inert', '');
    expect(blocked()).toBe(true);
    shell.removeAttribute('inert');
    expect(blocked()).toBe(false);
    // The main page itself has no frame element.
    expect(behindModal(window)()).toBe(false);
  });
});

describe('guardFocus', () => {
  it('refuses element and window focus while blocked, and puts down a focus that arrives anyway', () => {
    document.body.innerHTML = '<textarea id="t"></textarea><button id="b"></button>';
    const t = document.getElementById('t') as HTMLTextAreaElement;
    let blocked = true;
    const stop = guardFocus(window, () => blocked);
    t.focus();
    expect(document.activeElement).not.toBe(t);
    window.focus();
    // A focus the browser gives by itself (here: an event dispatched as the browser would) is put down at once.
    blocked = false;
    t.focus();
    expect(document.activeElement).toBe(t);
    blocked = true;
    t.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(document.activeElement).not.toBe(t);
    // Once the modal is gone, the editor focuses as before.
    blocked = false;
    t.focus();
    expect(document.activeElement).toBe(t);
    stop();
    blocked = true;
    (document.getElementById('b') as HTMLButtonElement).focus();
    expect(document.activeElement?.id).toBe('b');
  });
});

describe('mayTakeKeyboard', () => {
  it('holdsKeyboard: the frame’s element is the main page’s focused element; a page that is no frame holds its own', () => {
    document.body.innerHTML = '<button id="b"></button>';
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const holds = holdsKeyboard(frame.contentWindow!);
    (document.getElementById('b') as HTMLButtonElement).focus();
    expect(holds()).toBe(false);
    frame.focus();
    expect(holds()).toBe(true);
    expect(holdsKeyboard(window)()).toBe(true);
  });

  it('pressing: only while a press is being dispatched', () => {
    const seen: Record<string, boolean> = {};
    const now = pressing(window);
    for (const type of ['pointerdown', 'mousedown', 'keydown', 'pointermove']) {
      const listener = (): void => {
        seen[type] = now();
      };
      window.addEventListener(type, listener);
      window.dispatchEvent(new Event(type));
      window.removeEventListener(type, listener);
    }
    expect(seen).toEqual({ pointerdown: true, mousedown: true, keydown: false, pointermove: false });
    expect(now()).toBe(false);
  });

  it('refuses the focus the editor takes by itself while the main page has the keyboard; asked, pressed or holding it, it takes it', () => {
    document.body.innerHTML = '<button id="b"></button><textarea id="t"></textarea>';
    const b = document.getElementById('b') as HTMLButtonElement;
    const t = document.getElementById('t') as HTMLTextAreaElement;
    // The page as a frame of a main page where something else has the keyboard (in the browser: a menu, a field).
    const frame = { ownerDocument: { activeElement: null as unknown } };
    const win = { frameElement: frame as unknown as Element, event: undefined as Event | undefined };
    let asked = false;
    const may = mayTakeKeyboard(win, () => asked);
    b.focus();
    const stop = guardFocus(window, () => !may());
    // gpui-web focuses its text input as it makes the window, and when a focused side becomes editable.
    t.focus();
    expect(document.activeElement).toBe(b);
    // The main page asks.
    asked = true;
    t.focus();
    asked = false;
    expect(document.activeElement).toBe(t);
    b.focus();
    // A press in the editor.
    win.event = new Event('pointerdown');
    t.focus();
    win.event = undefined;
    expect(document.activeElement).toBe(t);
    b.focus();
    // The frame holds the keyboard in the main page (a Tab into it, a focus asked before).
    frame.ownerDocument.activeElement = frame;
    t.focus();
    expect(document.activeElement).toBe(t);
    stop();
  });
});
