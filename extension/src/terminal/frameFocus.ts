/**
 * The terminal page in a frame takes the keyboard only when it is given it: a click in the frame, or the page's
 * `terminal/focus` (the Terminal section as it loads; a project's terminal panel only by a click — `takesKeyboard`).
 * Something in the frame that focuses itself before then pulls the page's focus into the frame, and a menu, a popover
 * or a field the person is in on the page closes: the module's window focuses its hidden text field as it is made
 * (gpui-web's IME mirror), each time the frame loads. So while the frame does not have the focus, a focus asked in it
 * waits; the last one asked is done when the frame gets the focus, unless something in the frame has taken it by then.
 */

interface FrameFocusDeps {
  win: Window & typeof globalThis;
  /** Whether the frame has the focus (the document's `hasFocus()`). */
  hasFocus?: () => boolean;
}

/** Holds the frame's own focus until the frame is given it; gives `HTMLElement.prototype.focus` back when called. */
export const holdFocusUntilGiven = ({
  win,
  hasFocus = () => win.document.hasFocus(),
}: FrameFocusDeps): (() => void) => {
  const proto = win.HTMLElement.prototype;
  const own = proto.focus;
  let waiting: HTMLElement | null = null;
  const ask = (element: HTMLElement, options?: FocusOptions): void => {
    if (hasFocus()) {
      waiting = null;
      own.call(element, options);
      return;
    }
    waiting = element;
  };
  proto.focus = function focus(this: HTMLElement, options?: FocusOptions): void {
    ask(this, options);
  };
  const given = (): void => {
    const element = waiting;
    waiting = null;
    const active = win.document.activeElement;
    if (element?.isConnected && (active === null || active === win.document.body)) own.call(element);
  };
  win.addEventListener('focus', given);
  return () => {
    proto.focus = own;
    win.removeEventListener('focus', given);
  };
};
