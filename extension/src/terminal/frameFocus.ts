/**
 * The terminal page in a frame takes the keyboard only when it is given it: a click in the frame, or the page's
 * `terminal/focus` (the Terminal section as it loads; a project's terminal panel only by a click — `takesKeyboard`).
 * Something in the frame that focuses itself before then pulls the page's focus into the frame, and a menu, a popover
 * or a field the person is in on the page closes: the module's window focuses its hidden text field as it is made
 * (gpui-web's IME mirror), each time the frame loads. So while the frame does not have the focus, a focus asked in it
 * waits; the last one asked is done when the frame gets the focus, unless something in the frame has taken it by then.
 * A press in the frame is the person's: the focus it asks for is done at once — gpui-web cancels the press (so the
 * browser moves no focus) and focuses its field itself, on the press of a mouse or the release of a tap.
 */

interface FrameFocusDeps {
  win: Window & typeof globalThis;
  /** Whether the frame has the focus (the document's `hasFocus()`). */
  hasFocus?: () => boolean;
  /** Whether an event is the person's (the browser's `isTrusted`). */
  byPerson?: (event: Event) => boolean;
}

/** The events of a press in the frame, while they are handled: the press of a mouse, the release of a tap. */
const PRESS_EVENTS = ['pointerdown', 'pointerup'] as const;

/** Holds the frame's own focus until the frame is given it; gives `HTMLElement.prototype.focus` back when called. */
export const holdFocusUntilGiven = ({
  win,
  hasFocus = () => win.document.hasFocus(),
  byPerson = event => event.isTrusted,
}: FrameFocusDeps): (() => void) => {
  const proto = win.HTMLElement.prototype;
  const own = proto.focus;
  let waiting: HTMLElement | null = null;
  let pressing = false;
  const pressed = (event: Event): void => {
    if (!byPerson(event)) return;
    pressing = true;
    win.setTimeout(() => {
      pressing = false;
    }, 0);
  };
  const ask = (element: HTMLElement, options?: FocusOptions): void => {
    if (pressing || hasFocus()) {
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
  for (const type of PRESS_EVENTS) win.addEventListener(type, pressed, true);
  return () => {
    proto.focus = own;
    win.removeEventListener('focus', given);
    for (const type of PRESS_EVENTS) win.removeEventListener(type, pressed, true);
  };
};
